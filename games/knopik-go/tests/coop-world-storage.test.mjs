import test from 'node:test';
import assert from 'node:assert/strict';
import {CoopEngine} from '../app/coop-engine.ts';
import {COOP_PROTOCOL,defaultCoopSetup} from '../app/coop-protocol.ts';
import {coopWorldKey,prepareHostWorld,pruneLegacyCoopWorld,retireClosedCoopWorld} from '../app/coop-world-storage.ts';
const owner='synthetic-host-a',other='synthetic-host-b';
const room=(patch={})=>({...defaultCoopSetup(),id:'a1234567-0123-4123-8123-0123456789ab',code:'ABC234',host_id:owner,guest_id:'synthetic-guest',host_name:'Host',guest_name:'Guest',host_ready:true,guest_ready:true,host_protocol:COOP_PROTOCOL,guest_protocol:COOP_PROTOCOL,status:'playing',seed:123,round:1,expires_at:'2099-01-01T00:00:00Z',...patch});
const engine=r=>new CoopEngine(r.seed,r.round,()=>{},r);
function local(){
 const data=new Map(),storage={fail:false,denyMeta:false,readback:false,get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:k=>storage.readback&&k.startsWith('knopik-go:coop-world:')?'corrupt':data.get(k)??null,setItem(k,v){if(storage.fail||storage.denyMeta&&k.startsWith('knopik-go:coop-world-writer:'))throw Error('quota');data.set(k,String(v));},removeItem:k=>data.delete(k),data};return storage;
}
function atomic(){
 const data=new Map();let queue=Promise.resolve();const m={fail:false,denyRead:false,failReadback:false,data,backend(owner,decide){
  const run=async()=>{if(m.denyRead)throw Error('denied');const d=decide(structuredClone(data.get(owner)));
   if(d.write!==undefined){if(m.fail||m.failReadback)throw Error('transaction aborted');if(d.write===null)data.delete(owner);else data.set(owner,structuredClone(d.write));}
   return d.value;};
  const next=queue.then(run,run);queue=next.catch(()=>{});return next;
 }};return m;
}
const prep=(r,e,legacy,backend,writerId,mustRestore=false,extra={})=>prepareHostWorld({owner:r.host_id,room:r,engine:e,legacy,backend,writerId,mustRestore,...extra});
test('new explicit round creates one account-owned checkpoint and saves monotonically',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 const a=await prep(r,e,l,db.backend,'first');assert.equal(a.kind,'ready');assert.equal(a.restored,false);assert.equal(a.status,'durable');assert.equal(db.data.size,1);
 e.applySnapshot(a.state);e.advance(.04);const s=e.snapshot();assert.equal(await a.writer.save(s),'durable');assert.equal(db.data.get(owner).seq,s.seq);assert.equal(db.data.get(owner).raw,JSON.stringify(s));assert.equal(l.getItem(coopWorldKey(r)),JSON.stringify(s));
 assert.equal(await a.writer.save(s),null);
});
test('fresh host join without exact local checkpoint is fail-closed and creates nothing',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 const a=await prep(r,e,l,db.backend,'new-device',true);assert.deepEqual(a,{kind:'missing'});assert.equal(db.data.size,0);assert.equal(l.length,0);
 const old=engine(room({seed:456})).snapshot();l.setItem(coopWorldKey(r),JSON.stringify(old));
 assert.deepEqual(await prep(r,e,l,db.backend,'invalid',true),{kind:'missing'});
 assert.equal(db.data.size,0);assert.equal(l.getItem(coopWorldKey(r)),JSON.stringify(old));
});
test('durable exact same-account checkpoint resumes from a new tab; previous writer cannot overwrite',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 const a=await prep(r,e,l,db.backend,'first');e.applySnapshot(a.state);e.advance(.1);const snapshot=e.snapshot();
 await a.writer.save(snapshot);
 const otherTab=local(),resumed=await prep(r,engine(r),otherTab,db.backend,'second',true);
 assert.equal(resumed.kind,'ready');assert.equal(resumed.restored,true);assert.equal(resumed.state.seq,snapshot.seq);assert.deepEqual(resumed.state,snapshot);
 assert.equal(db.data.get(owner).writer,'second');
 assert.equal(await a.writer.save(e.snapshot()),'superseded');
 assert.equal(db.data.get(owner).raw,JSON.stringify(snapshot));
});
test('concurrent host claims serialize; late async old-round claim cannot overwrite newer round',async()=>{
 const r=room(),e=engine(r),db=atomic(),l=local();
 const first=await prep(r,e,l,db.backend,'first');
 const [a,b]=await Promise.all([prep(r,engine(r),local(),db.backend,'second',true),prep(r,engine(r),local(),db.backend,'third',true)]);
 assert.equal(a.kind,'ready');assert.equal(b.kind,'ready');assert.equal(db.data.get(owner).writer,'third');
 e.applySnapshot(first.state);assert.equal(await first.writer.save(e.snapshot()),'superseded');
 const e2=engine(room({round:2,seed:456,level_id:2})),n=await prep(room({round:2,seed:456,level_id:2}),e2,l,db.backend,'next');
 assert.equal(n.kind,'ready');assert.equal(db.data.get(owner).round,2);
 assert.deepEqual(await prep(r,engine(r),l,db.backend,'stale',true),{kind:'superseded'});
 assert.equal(db.data.get(owner).writer,'next');
});
test('legacy same-tab checkpoint migrates, IDB denial falls back only to a valid exact prior session copy',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 e.advance(.06);const snap=e.snapshot();l.setItem(coopWorldKey(r),JSON.stringify(snap));
 db.denyRead=true;
 const a=await prep(r,engine(r),l,db.backend,'legacy',true);assert.equal(a.kind,'ready');assert.equal(a.restored,true);assert.equal(a.status,'session-only');assert.equal(a.state.seq,snap.seq);
 const miss=await prep(r,engine(r),local(),db.backend,'fresh',true);assert.equal(miss.kind,'missing');
 db.denyRead=false;
 const b=await prep(r,engine(r),l,db.backend,'migration',true);assert.equal(b.kind,'ready');assert.equal(b.status,'durable');assert.equal(db.data.get(owner).raw,JSON.stringify(snap));
});
test('failed durable readback preserves previous exact copy; no fresh-host simulation without prior session fallback',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 const a=await prep(r,e,l,db.backend,'first');e.applySnapshot(a.state);const before=structuredClone(db.data.get(owner));
 db.failReadback=true;
 const bad=await prep(r,engine(r),local(),db.backend,'no-session',true);assert.equal(bad.kind,'missing');assert.deepEqual(db.data.get(owner),before);
 e.advance(.05);const s=e.snapshot();assert.equal(await a.writer.save(s),'session-only');assert.deepEqual(db.data.get(owner),before);
 // Exact previous same-tab fallback, not an arbitrary uncommitted record.
 const b=await prep(r,engine(r),l,db.backend,'session-only',true);assert.equal(b.kind,'ready');assert.equal(b.status,'session-only');assert.equal(b.state.seq,s.seq);assert.deepEqual(db.data.get(owner),before);
});
test('denied storage or failed legacy readback cannot claim durability or destroy old rounds',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();db.denyRead=true;l.fail=true;
 const a=await prep(r,e,l,db.backend,'normal');assert.equal(a.kind,'ready');assert.equal(a.status,'unavailable');
 e.applySnapshot(a.state);assert.equal(await a.writer.save(e.snapshot()),'unavailable');
 const r2=room({round:2}),fallback=local();fallback.setItem(coopWorldKey(r),"old");
 fallback.readback=true;const bad=await prep(r2,engine(r2),fallback,db.backend,'normal-next');assert.equal(bad.kind,'ready');assert.equal(bad.status,'unavailable');assert.equal(fallback.data.get(coopWorldKey(r)),"old");
});
test('if primary and same-writer newer valid compatibility checkpoint differ, restore the latest exact copy only',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 const a=await prep(r,e,l,db.backend,'first');e.applySnapshot(a.state);
 db.fail=true;const newer=e.snapshot();await a.writer.save(newer);db.fail=false;
 const b=await prep(r,engine(r),l,db.backend,'new',true);assert.equal(b.kind,'ready');assert.equal(b.state.seq,newer.seq);assert.equal(db.data.get(owner).raw,JSON.stringify(newer));
});
test('bounded account record and cleanup only confirmed closed own room; failed cleanup preserves copies',async()=>{
 const r=room(),db=atomic(),l=local();const a=await prep(r,engine(r),l,db.backend,'first');
 const otherR=room({id:'b1234567-0123-4123-8123-0123456789ab',host_id:other}),otherLegacy=local();await prep(otherR,engine(otherR),otherLegacy,db.backend,'other');assert.equal(db.data.size,2);
 const previousKey=coopWorldKey(r);
 const next=room({round:2,seed:42});await prep(next,engine(next),l,db.backend,'next');
 assert.equal(db.data.size,2);assert.equal(db.data.get(owner).round,2);assert.equal(l.getItem(previousKey),null);
 await retireClosedCoopWorld(owner,{...r,status:'closed'},db.backend);assert.equal(db.data.get(owner).round,2,'stale cleanup must not remove new round');
 db.fail=true;await retireClosedCoopWorld(owner,{...next,status:'closed'},db.backend);assert.equal(db.data.size,2);
 db.fail=false;await retireClosedCoopWorld(owner,{...next,status:'closed'},db.backend);assert.equal(db.data.size,1);assert.ok(db.data.has(other));
 l.setItem(coopWorldKey(room({round:3})),"keep future");l.setItem(coopWorldKey(otherR),"other");pruneLegacyCoopWorld(next,true,l);
 assert.equal(l.getItem(coopWorldKey(room({round:3}))),"keep future");assert.equal(l.getItem(coopWorldKey(otherR)),"other");
 a.writer.dispose();
});
test('cancelled asynchronous entry cannot claim or replace another ready world',async()=>{
 const r=room(),db=atomic(),e=engine(r);const a=await prep(r,e,local(),db.backend,'first');
 const before=structuredClone(db.data.get(owner));
 const stop=await prep(r,engine(r),local(),db.backend,'cancelled',true,{stillCurrent:()=>false});
 assert.deepEqual(stop,{kind:'superseded'});assert.deepEqual(db.data.get(owner),before);a.writer.dispose();
});

test('session-only successive rejoins retain verified durable lineage when IndexedDB returns',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();
 const first=await prep(r,e,l,db.backend,'first');e.applySnapshot(first.state);e.advance(.05);await first.writer.save(e.snapshot());
 const old=structuredClone(db.data.get(owner));first.writer.dispose();db.denyRead=true;
 const deniedEngine=engine(r),denied=await prep(r,deniedEngine,l,db.backend,'session1',true);assert.equal(denied.kind,'ready');deniedEngine.applySnapshot(denied.state);deniedEngine.advance(.1);await denied.writer.save(deniedEngine.snapshot());denied.writer.dispose();
 const deniedEngine2=engine(r),denied2=await prep(r,deniedEngine2,l,db.backend,'session2',true);assert.equal(denied2.kind,'ready');deniedEngine2.applySnapshot(denied2.state);deniedEngine2.advance(.1);const latest=deniedEngine2.snapshot();await denied2.writer.save(latest);denied2.writer.dispose();assert.deepEqual(db.data.get(owner),old);
 db.denyRead=false;const restored=await prep(r,engine(r),l,db.backend,'returned',true);assert.equal(restored.kind,'ready');assert.deepEqual(restored.state,latest);assert.equal(db.data.get(owner).raw,JSON.stringify(latest));assert.equal(db.data.get(owner).writer,'returned');
});
test('unproven newer or equal-sequence conflicting session copy is not overwritten or auto-selected',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();const first=await prep(r,e,l,db.backend,'first');e.applySnapshot(first.state);e.advance(.05);const old=e.snapshot();await first.writer.save(old);first.writer.dispose();const rec=structuredClone(db.data.get(owner));
 const key=coopWorldKey(r),metaKey=key.replace('coop-world:','coop-world-writer:');
 e.advance(.1);const newer=e.snapshot(),raw=JSON.stringify(newer);l.setItem(key,raw);l.setItem(metaKey,JSON.stringify({writer:'unrelated',seq:newer.seq}));
 assert.deepEqual(await prep(r,engine(r),l,db.backend,'next',true),{kind:'conflict'});assert.deepEqual(db.data.get(owner),rec);assert.equal(l.getItem(key),raw);
 const equalRaw=JSON.stringify({...old,time:old.time+.01});l.setItem(key,equalRaw);l.setItem(metaKey,JSON.stringify({writer:rec.writer,seq:old.seq}));
 assert.deepEqual(await prep(r,engine(r),l,db.backend,'next',true),{kind:'conflict'});assert.deepEqual(db.data.get(owner),rec);assert.equal(l.getItem(key),equalRaw);
});
test('malformed legacy metadata preserves a valid legacy copy but never establishes lineage',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();const old=e.snapshot(),key=coopWorldKey(r),mk=key.replace('coop-world:','coop-world-writer:');l.setItem(key,JSON.stringify(old));l.setItem(mk,'bad JSON');
 const a=await prep(r,engine(r),l,db.backend,'migrate',true);assert.equal(a.kind,'ready');assert.deepEqual(a.state,old);
});

test('newer fallback must identify the exact durable predecessor, not merely its writer and seq',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic();const first=await prep(r,e,l,db.backend,'first');e.applySnapshot(first.state);
 const key=coopWorldKey(r),mk=key.replace('coop-world:','coop-world-writer:');e.advance(.05);await first.writer.save(e.snapshot());const predecessor=structuredClone(db.data.get(owner));
 db.fail=true;e.advance(.1);await first.writer.save(e.snapshot());db.fail=false;const original=JSON.parse(l.getItem(mk)),raw=l.getItem(key);assert.equal(original.raw,raw);assert.equal(original.baseRaw,predecessor.raw);
 l.setItem(mk,JSON.stringify({...original,raw:JSON.stringify({...JSON.parse(raw),time:999})}));assert.deepEqual(await prep(r,engine(r),l,db.backend,'bad-payload',true),{kind:'conflict'});assert.deepEqual(db.data.get(owner),predecessor);
 l.setItem(mk,JSON.stringify({...original,baseRaw:JSON.stringify({...JSON.parse(predecessor.raw),time:999})}));assert.deepEqual(await prep(r,engine(r),l,db.backend,'bad-anchor',true),{kind:'conflict'});assert.equal(l.getItem(key),raw);assert.deepEqual(db.data.get(owner),predecessor);
 l.setItem(mk,JSON.stringify(original));const ok=await prep(r,engine(r),l,db.backend,'good',true);assert.equal(ok.kind,'ready');assert.equal(db.data.get(owner).raw,raw);
});
test('failed ownership claim after reading a newer durable copy cannot silently fall back to an older tab',async()=>{
 const r=room(),e=engine(r),l=local(),db=atomic(),oldTab=local();const first=await prep(r,e,l,db.backend,'first');e.applySnapshot(first.state);
 const key=coopWorldKey(r),mk=key.replace('coop-world:','coop-world-writer:');oldTab.setItem(key,l.getItem(key));oldTab.setItem(mk,l.getItem(mk));e.advance(.2);await first.writer.save(e.snapshot());first.writer.dispose();const before=structuredClone(db.data.get(owner)),old=oldTab.getItem(key);
 db.failReadback=true;assert.deepEqual(await prep(r,engine(r),oldTab,db.backend,'bad-claim',true),{kind:'conflict'});assert.deepEqual(db.data.get(owner),before);assert.equal(oldTab.getItem(key),old);
});
