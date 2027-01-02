import assert from "node:assert/strict";
import test from "node:test";
import { BranchJournal, acquireWriterLease, accountLockName } from "../app/branch-journal.ts";
class StorageMock {
  data = new Map(); deny = false; quota = Infinity; failKey = null;
  get length() { this.check(); return this.data.size; }
  key(i) { this.check(); return [...this.data.keys()][i] ?? null; }
  check() { if (this.deny) throw Error("not available"); }
  getItem(k) { this.check(); return this.data.get(k) ?? null; }
  setItem(k,v) { this.check(); if (this.failKey && k.startsWith(this.failKey))throw Error("quota");
    let bytes = [...this.data].reduce((n,[x,y])=>n+x.length+y.length,0)-(this.data.has(k)?k.length+this.data.get(k).length:0)+k.length+v.length;
    if(bytes>this.quota)throw Error("quota");this.data.set(k,v);
  }
  removeItem(k) { this.check();this.data.delete(k); }
}
let serial=0;
const decode = p => p && typeof p==="object" && Number.isSafeInteger(p.baseRevision) &&
 p.baseRevision>=0 && p.save?.version===1 && Number.isSafeInteger(p.save.coins) ? p : null;
const data=(coins,base=12,more={})=>({save:{version:1,coins},baseRevision:base,savedAt:1,...more});
const journal=(s,writer,user="A",game="tap")=>new BranchJournal(()=>s,game,user,writer,decode,()=>String(++serial));
const views=j=>j.scan().leaves.map(x=>x.pending?.save.coins).sort((a,b)=>a-b);
test("forked ordinary unsynced copies survive both tabs; writes/ACK do not delete sibling",()=>{
 const s=new StorageMock(), a=journal(s,"one"), b=journal(s,"two");
 const aa=a.write(data(5));const bb=b.write(data(9));assert.deepEqual(views(a),[5,9]);
 assert.equal(a.readOwn().pending.save.coins,5);assert.equal(b.readOwn().pending.save.coins,9);
 assert.equal(a.acknowledge(aa),true);assert.deepEqual(views(b),[9]);assert.equal(b.readOwn().raw,bb.raw);
});
test("identical snapshots of independent writers remain independent, no automatic coalescing",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2");a.write(data(5));b.write(data(5));
 assert.equal(a.scan().leaves.length,2);
});
test("late ACK and receipt update cannot erase newer local progress",()=>{
 const s=new StorageMock(),a=journal(s,"1");const old=a.write(data(5)),newer=a.write(data(8));
 assert.equal(a.update(old,data(5,13)),null);assert.equal(a.acknowledge(old),false);assert.equal(a.readOwn().raw,newer.raw);
});
test("nonlocking recovery creates durable descendant, preserves exact parent and all lost-ACK metadata",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2"),c=journal(s,"3");
 const p=data(7,12,{attempts:[{sourceId:"old",submitted:data(5).save}]});const parent=a.write(p);assert.ok(parent);
 const bb=b.recover(parent,p);assert.ok(bb);assert.equal(a.readOwn().raw,parent.raw);assert.deepEqual(views(c),[7]);
 assert.deepEqual(bb.pending.attempts,p.attempts);
 const cc=c.recover(parent,data(9));assert.deepEqual(views(a),[7,9]);assert.ok(cc);
 assert.equal(b.acknowledge(bb),true);assert.deepEqual(views(a),[9]);assert.equal(c.readOwn().raw,cc.raw);
});
test("old active writer changes parent after recovery, changed version is not swallowed or removed",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2");const inherited=a.write(data(5));const bb=b.recover(inherited,data(5));const later=a.write(data(12));
 assert.deepEqual(views(a),[5,12]);assert.equal(b.acknowledge(bb),true);assert.equal(a.readOwn().raw,later.raw);
});
test("legacy pending kept until durable successor ACK, concurrent old bundle write survives",()=>{
 const s=new StorageMock(),a=journal(s,"1");s.setItem(a.legacyKey,JSON.stringify(data(8)));
 const legacy=a.scan().leaves[0];assert.equal(legacy.legacy,true);const adopted=a.recover(legacy,data(8,13));assert.ok(adopted);assert.equal(s.getItem(a.legacyKey),legacy.raw);
 s.setItem(a.legacyKey,JSON.stringify(data(11)));assert.deepEqual(views(a),[8,11]);
 assert.equal(a.acknowledge(adopted),true);assert.equal(JSON.parse(s.getItem(a.legacyKey)).save.coins,11);
});
test("legacy mutable raw retained for safe exact retirement, new reader hides only that raw",()=>{
 const s=new StorageMock(),a=journal(s,"1");s.setItem(a.legacyKey,JSON.stringify(data(8)));const legacy=a.scan().leaves[0];
 const adopted=a.recover(legacy,data(8));assert.ok(adopted);assert.equal(JSON.parse(s.getItem(a.legacyKey)).save.coins,8);
 assert.equal(a.acknowledge(adopted),true);assert.equal(s.getItem(a.legacyKey),legacy.raw);assert.equal(a.scan().all.length,0);assert.equal(s.length,2);
});
test("archiving failure or quota never deletes original branch; successful archive must be rechecked",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2");a.write(data(2));b.write(data(9));const entries=a.scan().all;
 s.failKey=a.archivePrefix;assert.equal(a.archive(entries),null);assert.deepEqual(views(a),[2,9]);
 s.failKey=null;const rec=a.archive(entries);assert.ok(rec);const newer=b.write(data(10));assert.equal(a.removeArchived(rec),false);assert.deepEqual(views(a),[2,10]);assert.equal(b.readOwn().raw,newer.raw);
 const exact=a.archive(a.scan().all);assert.ok(exact);assert.equal(a.removeArchived(exact),true);assert.deepEqual(views(a),[]);assert.ok(exact.every(x=>s.getItem(x.key)===x.raw));
});
test("denied/quota write keeps prior durable bytes and does not report successful save",()=>{
 const s=new StorageMock(),a=journal(s,"1");const old=a.write(data(2));s.quota=1;assert.equal(a.write(data(3)),null);assert.equal(a.readOwn().raw,old.raw);
 s.deny=true;assert.equal(a.write(data(4)),null);assert.equal(a.scan().unavailable,true);s.deny=false;assert.equal(a.readOwn().raw,old.raw);
});
test("future unknown/malformed snapshot kept, fails closed, no empty conversion",()=>{
 const s=new StorageMock(),a=journal(s,"1");s.setItem(a.legacyKey,JSON.stringify({save:{version:999},baseRevision:12}));
 const bad=a.scan();assert.equal(bad.invalid,true);assert.equal(bad.leaves.length,1);assert.equal(a.recover(bad.leaves[0],data(2)),null);
 assert.ok(s.getItem(a.legacyKey));assert.equal(a.write(data(3,12,{save:{version:999}})),null);
});
test("game/account namespaces and foreign ref deletion are isolated",()=>{
 const s=new StorageMock(),a=journal(s,"1","A","tap"),b=journal(s,"1","B","tap"),g=journal(s,"1","A","go");
 const aa=a.write(data(2)),bb=b.write(data(9)),gg=g.write(data(17));assert.deepEqual(views(a),[2]);assert.equal(a.acknowledge(bb),false);assert.equal(a.acknowledge(gg),false);
 assert.equal(a.acknowledge(aa),true);assert.deepEqual(views(b),[9]);assert.deepEqual(views(g),[17]);
 assert.notEqual(accountLockName("tap","A"),accountLockName("tap","B"));assert.notEqual(accountLockName("tap","A"),accountLockName("go","A"));
});
test("many acknowledged saves do not accumulate pending versions; succession cleanup exact",()=>{
 const s=new StorageMock();let a=journal(s,"1");let p=a.write(data(2));
 for(let k=2;k<32;k++){const next=journal(s,String(k));p=next.recover(p,data(k));assert.ok(p);a=next;assert.equal(a.scan().leaves.length,1);}
 assert.equal(a.acknowledge(p),true);assert.equal(a.scan().all.length,0);
 for(let i=0;i<100;i++){const e=a.write(data(i,i));assert.ok(e);assert.equal(a.acknowledge(e),true);}
 assert.equal(s.length,0);
});
test("real lock semantics: second same-account busy, distinct identity independent, release then retry",async()=>{
 const active=new Set();const locks={request:async(n,opt,cb)=>{assert.equal(opt.ifAvailable,true);if(active.has(n))return cb(null);active.add(n);try{return await cb({n});}finally{active.delete(n);}}};
 const one=await acquireWriterLease(accountLockName("tap","A"),locks);assert.equal(one.state,"held");
 const two=await acquireWriterLease(accountLockName("tap","A"),locks);assert.equal(two.state,"busy");
 const b=await acquireWriterLease(accountLockName("tap","B"),locks);assert.equal(b.state,"held");b.release();
 one.release();await Promise.resolve();const retry=await acquireWriterLease(accountLockName("tap","A"),locks);assert.equal(retry.state,"held");retry.release();
 assert.equal((await acquireWriterLease("n")).state,"unsupported");
});
test("an unresolved conflicted copy continues requiring explicit selection even after sibling archived/removed",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2"),c=journal(s,"cold");const aa=a.write(data(5));const bb=b.write(data(8));
 const flagged=a.requireChoice(aa);assert.ok(flagged.requiresChoice);const once=flagged.raw;assert.equal(a.requireChoice(flagged).raw,once);
 const updated=a.write(data(6));assert.ok(updated.requiresChoice);const rb=b.requireChoice(bb);assert.ok(rb.requiresChoice);
 const arc=b.archive([rb]);assert.equal(b.removeArchived(arc),true);
 assert.equal(c.scan().leaves.length,1);assert.equal(c.scan().leaves[0].requiresChoice,true);
 const recovered=c.recover(updated,data(6,13));assert.equal(recovered.requiresChoice,true);
});
test("foreign explicit removal cannot turn a reprotected memory copy into automatic recovery",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2");const old=a.write(data(5));const receipt=b.archive([old]);assert.equal(b.removeArchived(receipt),true);
 const reprotected=a.write(data(6),true);assert.ok(reprotected.requiresChoice);assert.equal(b.scan().leaves[0].requiresChoice,true);
});
test("partial archive retry reuses exact finished archive; forged receipt cannot delete another entry",()=>{
 const s=new StorageMock(),a=journal(s,"1"),b=journal(s,"2");a.write(data(5));b.write(data(8));const all=a.scan().all;
 const first=a.archive([all[0]]);assert.ok(first);const count=s.length;
 s.failKey=a.archivePrefix;assert.equal(a.archive(all),null);assert.equal(s.length,count);
 s.failKey=null;const both=a.archive(all);assert.ok(both);assert.equal(both[0].key,first[0].key);
 assert.equal(s.length,count+1);assert.equal(a.removeArchived([{...both[0],entry:all[1]}]),false);assert.equal(a.scan().all.length,2);
 assert.equal(a.removeArchived(both),true);assert.equal(a.scan().all.length,0);
});


test("race: ancestor removal cannot erase a newly written immutable revision",()=>{
 const s=new StorageMock(),a=journal(s,"a"),b=journal(s,"b");
 const old=a.write(data(5)),adopted=b.recover(old,data(5));let later;
 const remove=s.removeItem.bind(s);let fired=false;
 s.removeItem=k=>{if(k===old.key&&!fired){fired=true;later=a.write(data(9));}return remove(k);};
 assert.equal(b.acknowledge(adopted),true);assert.ok(fired&&later&&later.key!==old.key);
 assert.equal(a.readOwn().raw,later.raw);assert.deepEqual(views(b),[9]);
});
test("legacy receipt race preserves new full raw even with equal wallet and same base",()=>{
 const s=new StorageMock(),a=journal(s,"a");const old=data(8,12,{attempt:"old"});s.setItem(a.legacyKey,JSON.stringify(old));
 const inherited=a.scan().leaves[0],adopted=a.recover(inherited,old);
 const set=s.setItem.bind(s);const next=JSON.stringify(data(8,12,{attempt:"different"}));let fired=false;
 s.setItem=(k,v)=>{if(k.startsWith(a.retirementPrefix)&&!fired){fired=true;set(a.legacyKey,next);}return set(k,v);};
 assert.equal(a.acknowledge(adopted),true);assert.ok(fired);assert.equal(s.getItem(a.legacyKey),next);assert.equal(a.scan().leaves[0].raw,next);
 s.setItem(a.legacyKey,inherited.raw);assert.equal(a.scan().leaves.length,0);
});
test("explicit decision atomically retires exact archives and flags concurrent new immutable successor",()=>{
 const s=new StorageMock(),a=journal(s,"a"),b=journal(s,"b"),c=journal(s,"chooser");
 const old=a.write(data(3)),other=b.write(data(6)),copies=c.archive(c.scan().all);let later;
 const set=s.setItem.bind(s);let fired=false;
 s.setItem=(k,v)=>{if(k.startsWith(c.retirementPrefix)&&!fired){fired=true;later=a.write(data(4));}return set(k,v);};
 assert.equal(c.removeArchived(copies),true);assert.ok(later&&later.key!==old.key);
 const after=c.scan();assert.equal(after.leaves.length,1);assert.equal(after.leaves[0].raw,later.raw);assert.equal(after.leaves[0].requiresChoice,true);
 assert.equal(a.write(data(5)).requiresChoice,true);assert.equal(c.scan().leaves[0].requiresChoice,true);
});
test("explicit decision manifest quota failure leaves every branch active and exact retry works",()=>{
 const s=new StorageMock(),a=journal(s,"a"),b=journal(s,"b"),c=journal(s,"chooser");a.write(data(3));b.write(data(6));
 const copies=c.archive(c.scan().all);s.failKey=c.retirementPrefix;assert.equal(c.removeArchived(copies),false);assert.deepEqual(views(c),[3,6]);
 s.failKey=null;assert.equal(c.removeArchived(copies),true);assert.deepEqual(views(c),[]);
 assert.ok(copies.every(x=>s.getItem(x.key)===x.raw));
});
test("unverified immutable readback does not append repeatedly, and exact recovery is bounded",()=>{
 const s=new StorageMock(),a=journal(s,"a");const one=a.write(data(3));
 const get=s.getItem.bind(s);let fault=true,attempted;
 const set=s.setItem.bind(s);s.setItem=(k,v)=>{if(k.startsWith(a.prefix)&&k!==one.key&&fault)attempted=k;return set(k,v);};
 s.getItem=k=>fault&&k===attempted?null:get(k);
 assert.equal(a.write(data(4)),null);const count=s.length;for(let i=0;i<5;i++)assert.equal(a.write(data(5+i)),null);assert.equal(s.length,count);
 fault=false;const recovered=a.write(data(11));assert.ok(recovered);assert.deepEqual(views(a),[11]);assert.equal(a.acknowledge(recovered),true);assert.equal(s.length,0);
});


test("explicit cloud choice cannot auto-select a newer legacy writer raw, even after crash",()=>{
 const s=new StorageMock(),j=journal(s,"a"),older=data(8,12,{attempt:"old"});s.setItem(j.legacyKey,JSON.stringify(older));
 const archive=j.archive(j.scan().all);const set=s.setItem.bind(s);const next=JSON.stringify(data(8,12,{attempt:"new"}));let changed=false;
 s.setItem=(k,v)=>{if(k.startsWith(j.retirementPrefix)&&!changed){changed=true;set(j.legacyKey,next);}return set(k,v);};
 assert.equal(j.removeArchived(archive),true);assert.ok(changed);
 const cold=journal(s,"cold");assert.equal(cold.scan().leaves[0].raw,next);assert.equal(cold.scan().leaves[0].requiresChoice,true);
 assert.equal(cold.recover(cold.scan().leaves[0],data(8,13)).requiresChoice,true);
});


test("explicit choice racing foreign recovery cannot turn the new writer into an automatic branch",()=>{
 const s=new StorageMock(),a=journal(s,"a"),chooser=journal(s,"chooser"),b=journal(s,"recoverer");
 const inherited=a.write(data(5));const archived=chooser.archive([inherited]);
 const set=s.setItem.bind(s);let fired=false;
 s.setItem=(k,v)=>{if(k.startsWith(b.ownPrefix)&&!fired){fired=true;assert.equal(chooser.removeArchived(archived),true);}return set(k,v);};
 const successor=b.recover(inherited,data(7));assert.ok(successor&&fired);assert.equal(s.getItem(inherited.key),null);
 const cold=journal(s,"cold"),scan=cold.scan();assert.equal(scan.leaves.length,1);assert.equal(scan.leaves[0].raw,successor.raw);assert.equal(scan.leaves[0].requiresChoice,true);
 const later=b.write(data(8));assert.ok(later.requiresChoice);assert.equal(cold.scan().leaves[0].requiresChoice,true);
 const adopted=cold.recover(cold.scan().leaves[0],data(9));assert.ok(adopted.requiresChoice);
});
