// Device-local monotone result facts are authoritative to current readers.
// A legacy build only understands the compatibility projection. Two old-only
// writers can still overwrite each other's previously unseen results; a new
// reader restores every verified fact it previously observed, not missing
// history for which no durable proof exists. This is not cloud save merging.
const assert=require('node:assert/strict');
const test=require('node:test');
const {create}=require('../games/blue-game/progress.js');
const account='00000000-0000-4000-8000-000000000001';
const scope=(id=account)=>`blue:save:${id}:blue-game:`;
const aggregate='blue-game-progress';
const fact=(level,time,id=account)=>scope(id)+aggregate+':fact:v1:'+level+':'+String(time);
const obj=x=>JSON.parse(JSON.stringify(x));
function memory(){
  const map=new Map();const hooks={};
  const store={get length(){hooks.index?.();return map.size;},key:i=>[...map.keys()][i]??null,
    getItem(key){hooks.read?.(key);return map.get(key)??null;},
    setItem(key,value){if(hooks.beforeSet?.(key,String(value))===false)return;map.set(key,String(value));hooks.afterSet?.(key,String(value));},
    removeItem(key){hooks.beforeRemove?.(key);map.delete(key);hooks.afterRemove?.(key);}};
  return {map,hooks,store,legacy(id=account){return {getItem:k=>store.getItem(scope(id)+k),setItem:(k,v)=>store.setItem(scope(id)+k,v)};}};
}
function writer(m,id=account){return create({storage:m.store,legacyStorage:m.legacy(id),account:id,count:10});}
const legacy=(m,id=account)=>JSON.parse(m.store.getItem(scope(id)+aggregate)||'{}');
const values=(m,id=account)=>writer(m,id).sync().values;
function legacyWrite(m,value,id=account){m.legacy(id).setItem(aggregate,JSON.stringify(value));}
function facts(m,id=account){return [...m.map.keys()].filter(k=>k.startsWith(scope(id)+aggregate+':fact:v1:')).sort();}

test('imports exact valid legacy records without changing their times and keeps only verified minima',()=>{
  const m=memory();legacyWrite(m,{0:16.4,1:23.2,2:25.7});const a=writer(m),r=a.sync();
  assert.deepEqual(r.values,{0:16.4,1:23.2,2:25.7});assert.equal(r.durable,true);assert.equal(r.mirrorOk,true);
  assert.equal(facts(m).length,3);assert.deepEqual(a.record(1,22.7).values,{0:16.4,1:22.7,2:25.7});
  assert.equal(m.store.getItem(fact(1,23.2)),null);assert.equal(m.store.getItem(fact(1,22.7)),'1');
  a.record(1,99.9);assert.equal(facts(m).length,3);assert.equal(legacy(m)[1],22.7);
});
test('two stale ordinary writers merge distinct completions and same-level minimum',()=>{
  const m=memory(),a=writer(m);a.record(0,16.4);const b=writer(m);b.sync();a.record(1,23.2);a.record(2,25.7);
  assert.deepEqual(b.record(1,22.7).values,{0:16.4,1:22.7,2:25.7});
  assert.deepEqual(values(m),{0:16.4,1:22.7,2:25.7});assert.deepEqual(legacy(m),values(m));
});
test('legacy overwrite cannot remove new facts and a cold reader imports an old unique completion',()=>{
  const m=memory(),a=writer(m);a.record(0,16.4);a.record(1,23.2);a.record(2,25.7);
  legacyWrite(m,{0:17,1:21,3:28.5});assert.equal(legacy(m)[2],undefined);
  const cold=writer(m).sync();assert.deepEqual(cold.values,{0:16.4,1:21,2:25.7,3:28.5});assert.equal(cold.durable,true);
  assert.deepEqual(legacy(m),cold.values);assert.equal(facts(m).length,4);
});
test('exact legacy event is captured even if another old writer already replaced its raw value',()=>{
  const m=memory(),a=writer(m);a.record(0,12);legacyWrite(m,{0:12,1:30});const event=m.store.getItem(scope()+aggregate);
  legacyWrite(m,{0:14,2:45});assert.deepEqual(a.sync(event).values,{0:12,1:30,2:45});assert.deepEqual(values(m),{0:12,1:30,2:45});
});
test('race after fresh legacy read: concurrent distinct fact survives even when stale projection wins',()=>{
  const m=memory(),a=writer(m),b=writer(m);a.record(0,15);b.sync();let injected=false;
  m.hooks.beforeSet=(key,value)=>{if(!injected&&key===scope()+aggregate&&JSON.parse(value)[1]===20){injected=true;b.record(2,30);}};
  a.record(1,20);assert.equal(injected,true);assert.equal(legacy(m)[2],undefined,'fixture actually overwrote projection');
  assert.equal(m.store.getItem(fact(2,30)),'1');m.hooks.beforeSet=null;
  assert.deepEqual(values(m),{0:15,1:20,2:30});assert.deepEqual(legacy(m),{0:15,1:20,2:30});
});
test('same-level concurrent improvement compacts a writer before its readback but never loses the winning time',()=>{
  const m=memory(),a=writer(m),b=writer(m);let injected=false;
  m.hooks.afterSet=(key)=>{if(!injected&&key===fact(0,30)){injected=true;assert.equal(b.record(0,19.5).durable,true);}};
  const r=a.record(0,30);assert.equal(injected,true);assert.equal(r.durable,true);assert.deepEqual(r.values,{0:19.5});
  assert.deepEqual(facts(m),[fact(0,19.5)]);assert.deepEqual(values(m),{0:19.5});
});
test('a better immutable fact may itself be compacted by a still better one during cleanup',()=>{
  const m=memory(),a=writer(m),b=writer(m);m.map.set(fact(0,30),'1');m.map.set(fact(0,20),'1');let injected=false;
  m.hooks.beforeRemove=key=>{if(!injected&&key===fact(0,30)){injected=true;b.record(0,10);}};
  a.sync();assert.equal(injected,true);assert.deepEqual(values(m),{0:10});assert.deepEqual(facts(m),[fact(0,10)]);
});
test('quota denies fact write: no false durability, old aggregate untouched, explicit retry succeeds once',()=>{
  const m=memory(),a=writer(m);a.record(0,12);m.hooks.beforeSet=key=>{if(key===fact(1,25))throw Error('quota');};
  const r=a.record(1,25);assert.equal(r.durable,false);assert.deepEqual(r.values,{0:12,1:25});assert.deepEqual(r.pending,{1:25});
  assert.deepEqual(legacy(m),{0:12});assert.deepEqual(writer(m).sync().values,{0:12});
  m.hooks.beforeSet=null;assert.equal(a.sync().durable,true);assert.deepEqual(values(m),{0:12,1:25});assert.equal(facts(m).length,2);
});
test('silent failed readback must not mark a result durable',()=>{
  const m=memory(),a=writer(m);m.hooks.beforeSet=key=>key===fact(0,33)?false:undefined;
  assert.equal(a.record(0,33).durable,false);assert.equal(m.store.getItem(fact(0,33)),null);assert.deepEqual(legacy(m),{});
  m.hooks.beforeSet=null;assert.equal(a.sync().durable,true);assert.deepEqual(values(m),{0:33});
});
test('verified fact survives failed legacy mirror and cold restart, then mirror retries',()=>{
  const m=memory(),a=writer(m);m.hooks.beforeSet=key=>{if(key===scope()+aggregate)throw Error('quota');};
  const r=a.record(0,28);assert.equal(r.durable,true);assert.equal(r.mirrorOk,false);assert.deepEqual(legacy(m),{});
  const cold=writer(m).sync();assert.deepEqual(cold.values,{0:28});assert.equal(cold.durable,true);assert.equal(cold.mirrorOk,false);
  m.hooks.beforeSet=null;assert.equal(writer(m).sync().mirrorOk,true);assert.deepEqual(legacy(m),{0:28});
});
test('fresh old write during mirror readback is retained until its own verified fact',()=>{
  const m=memory(),a=writer(m);let injected=false;
  m.hooks.afterSet=(key,val)=>{if(!injected&&key===scope()+aggregate&&JSON.parse(val)[0]===12){injected=true;legacyWrite(m,{1:43});}};
  const r=a.record(0,12);assert.equal(injected,true);assert.equal(r.durable,false);assert.deepEqual(r.pending,{1:43});
  assert.equal(m.store.getItem(fact(0,12)),'1');assert.deepEqual(legacy(m),{1:43});
  m.hooks.afterSet=null;assert.equal(a.sync().durable,true);assert.deepEqual(values(m),{0:12,1:43});
});
test('storage denied at read or enumeration gives an explicit unavailable state and preserves current session result',()=>{
  const m=memory(),a=writer(m);m.hooks.read=()=>{throw Error('denied');};m.hooks.index=()=>{throw Error('denied');};
  const r=a.record(0,13);assert.equal(r.durable,false);assert.equal(r.readable,false);assert.equal(r.mirrorOk,false);assert.deepEqual(r.pending,{0:13});
  m.hooks.read=null;m.hooks.index=null;assert.equal(a.sync().durable,true);assert.deepEqual(values(m),{0:13});
});
test('malformed or unsupported legacy raw is not silently discarded or normalized into an unverified projection',()=>{
  const m=memory(),raw='{"0":16.4,"bad":"metadata","2":-1}';m.legacy().setItem(aggregate,raw);const a=writer(m);a.sync();
  const r=a.record(1,20);assert.deepEqual(r.values,{0:16.4,1:20});assert.equal(r.mirrorOk,false);assert.equal(m.legacy().getItem(aggregate),raw);
  assert.equal(m.store.getItem(fact(0,16.4)),'1');assert.equal(m.store.getItem(fact(1,20)),'1');
});
test('account namespace is exact; unrelated accounts, games and standalone facts cannot be imported or compacted',()=>{
  const m=memory(),other='00000000-0000-4000-8000-000000000002',a=writer(m),b=writer(m,other);
  m.map.set('blue:save:'+account+':ottisk:'+aggregate+':fact:v1:9:1','1');m.map.set(aggregate+':fact:v1:8:1','1');
  a.record(0,20);b.record(1,25);assert.deepEqual(values(m),{0:20});assert.deepEqual(values(m,other),{1:25});
  assert.equal(a.relevant(fact(1,25,other)),false);assert.equal(a.relevant(scope(other)+aggregate),false);
  assert.equal(m.map.has('blue:save:'+account+':ottisk:'+aggregate+':fact:v1:9:1'),true);assert.equal(m.map.has(aggregate+':fact:v1:8:1'),true);
});
test('invalid account scope fails closed, invalid results do not become facts',()=>{
  const m=memory(),a=create({storage:m.store,legacyStorage:m.legacy(),account:'nested:namespace',count:10});
  assert.equal(a.record(0,20).durable,false);assert.equal(m.map.size,0);
  assert.throws(()=>a.record(10,4));assert.throws(()=>a.record(0,-1));assert.throws(()=>a.record(0,NaN));
});
test('normal repeated records compact to at most one proof per level, preserving decimal precision',()=>{
  const m=memory(),a=writer(m);for(let n=100;n>=5;n--)for(let i=0;i<10;i++)a.record(i,(n*10+i)/10);
  assert.equal(facts(m).length,10);const expected=Object.fromEntries(Array.from({length:10},(_,i)=>[i,(50+i)/10]));assert.deepEqual(values(m),expected);
});
test('cleanup refusal never deletes the last proof, later retry safely compacts',()=>{
  const m=memory(),a=writer(m);a.record(0,30);m.hooks.beforeRemove=()=>{throw Error('denied');};a.record(0,10);
  assert.equal(facts(m).length,2);assert.deepEqual(values(m),{0:10});m.hooks.beforeRemove=null;assert.deepEqual(values(m),{0:10});assert.deepEqual(facts(m),[fact(0,10)]);
});
