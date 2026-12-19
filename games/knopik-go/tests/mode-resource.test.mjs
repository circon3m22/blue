import {test} from 'node:test';
import assert from 'node:assert/strict';
import {modeResource,modeRequest} from '../app/mode-resource.ts';

const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test('cold mode stays pending, only one import runs and a warm reopen is synchronous',async()=>{
  const queued=deferred();let loads=0;const mod=modeResource(()=>{loads++;return queued.promise;});
  const states=[],events=[],request=modeRequest(pending=>states.push(pending));
  assert.equal(mod.get(),undefined);
  request.enter(mod,()=>events.push('entered'),()=>events.push('error'));
  assert.deepEqual(states,[true]);assert.deepEqual(events,[]);
  assert.equal(mod.load(),mod.load());
  queued.resolve('component');await turn();
  assert.equal(loads,1);assert.equal(mod.get(),'component');assert.deepEqual(states,[true,false]);assert.deepEqual(events,['entered']);
  request.enter(mod,()=>events.push('warm'),()=>events.push('error'));
  assert.deepEqual(states,[true,false]);assert.deepEqual(events,['entered','warm']);
});

test('failed chunk remains on the current view, retries once requested and does not cache rejection',async()=>{
  let loads=0;const mod=modeResource(async()=>{if(++loads===1)throw Error('interrupted');return 'component';});
  const actions=[];const request=modeRequest(()=>{});
  request.enter(mod,()=>actions.push('entered'),()=>actions.push('error'));await turn();
  assert.deepEqual(actions,['error']);assert.equal(mod.get(),undefined);
  request.enter(mod,()=>actions.push('entered'),()=>actions.push('error'));await turn();
  assert.equal(loads,2);assert.deepEqual(actions,['error','entered']);
});

test('last action wins, and an expired or cancelled load cannot reopen a mode later',async()=>{
  const first=deferred(),second=deferred();const a=modeResource(()=>first.promise),b=modeResource(()=>second.promise);
  const actions=[];const request=modeRequest(()=>{},15);let release;
  const expiry=new Promise(r=>release=r);
  request.enter(a,()=>actions.push('stale'),()=>actions.push('wrong'),()=>actions.push('cancelled'));
  request.enter(b,()=>actions.push('late'),()=>{actions.push('bounded error');release();});
  await expiry;
  first.resolve('cached a');second.resolve('cached b');await turn();
  assert.deepEqual(actions,['cancelled','bounded error']);
  assert.equal(a.get(),'cached a');assert.equal(b.get(),'cached b');
  request.enter(b,()=>actions.push('new choice'),()=>actions.push('wrong'));
  assert.deepEqual(actions,['cancelled','bounded error','new choice']);
});
