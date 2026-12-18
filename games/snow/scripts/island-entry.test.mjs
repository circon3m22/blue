import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export * from './island/save';
 export * from './island/controls';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {campaignStore,islandKey,islandRoute,IslandControls}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));

test('separate entry routes preserve sandbox and winter; a direct island URL is locked on a fresh save',()=>{
 for(const route of ['','#beach','#snow','#island','#unknown'])for(const saved of [false,true])for(const crossed of [false,true])for(const session of [false,true]){
  const expected=route==='#snow'||route==='#beach'?false:saved||route==='#island'&&(crossed||session);
  assert.equal(islandRoute(route,saved,crossed,session),expected,JSON.stringify([route,saved,crossed,session]));
 }
});
const validation=m=>typeof m?.stage==='string';
const state=stage=>({stage});
const fake=(initial={})=>{
 const all=new Map(Object.entries(initial));let writes=0;
 const provider=()=>({getItem:k=>all.get(k)??null,setItem:(k,v)=>{writes++;all.set(k,v);}});
 return {all,provider,writes:()=>writes};
};

test('campaign saves do not overwrite winter checkpoints, preferences or second-tab edits',()=>{
 const db=fake({'knopik-snow-journey-v1':'crossed','knopik-snow-preferences':'{}'});
 const a=campaignStore(db.provider,validation),b=campaignStore(db.provider,validation);
 assert.equal(a.initial,null);
 assert.equal(a.write(state('land'),null,[]),true);
 assert.equal(a.write(state('land'),null,[]),true);
 assert.equal(db.writes(),1,'identical saves are not written twice');
 assert.equal(a.write(state('meet'),null,['note']),true);
 assert.equal(b.write(state('other'),null,[]),false);
 assert.match(b.warning,/Другая вкладка/);
 assert.equal(JSON.parse(db.all.get(islandKey)).mission.stage,'meet');
 assert.equal(db.all.get('knopik-snow-journey-v1'),'crossed');
 assert.equal(db.all.get('knopik-snow-preferences'),'{}');
 assert.deepEqual(campaignStore(db.provider,validation).initial.notes,['note']);
});

test('bad or unavailable storage cannot overwrite unrelated data or break a running campaign',()=>{
 for(const raw of ['{','null','"hello"',JSON.stringify({schemaVersion:2,mission:state('land')})]){
  const db=fake({[islandKey]:raw});
  const s=campaignStore(db.provider,validation);
  assert.equal(s.initial,null);assert.equal(s.write(state('land'),null,[]),false);assert.equal(db.all.get(islandKey),raw);
 }
 const s=campaignStore(()=>{throw Error('Storage unavailable');},validation);
 assert.equal(s.initial,null);assert.equal(s.write(state('land'),null,[]),false);assert.match(s.warning,/недоступно/);
});
test('direction is bounded, attack edges are consumed once, and lifting the attack finger does not stop walking',()=>{
 const input=new IslandControls();
 input.stick(100,.65,-.70,true);input.stick(101,-1,0,true);
 input.release(101);input.key('KeyE',true);input.key('KeyE',true,true);
 const initial=input.sample();assert(initial.interact&&initial.dx>0&&initial.dy<0);
 assert(Math.hypot(initial.dx,initial.dy)<=1);assert.equal(input.sample().interact,false);
 input.release(100);assert.equal(input.sample().dx,0);
 input.key('KeyR',true);input.key('KeyD',true);input.clear();
 const after=input.sample();assert.equal(after.dx,0);assert.equal(after.pulse,false);
});
