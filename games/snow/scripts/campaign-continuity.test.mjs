import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {SnowEngine} from './src/snow-engine';
 export {defaultNeighborhoodProgress} from './go/app/neighborhood-progress';
 export {loadSnowCheckpoint,saveSnowCheckpoint} from './src/snow-story';
 export {IslandSession} from './island/session';
 export {campaignStore,islandKey,islandRoute} from './island/save';
 export {validMissionSave,serializeMission,missionView} from './island/missions';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {SnowEngine,defaultNeighborhoodProgress,loadSnowCheckpoint,saveSnowCheckpoint,IslandSession,campaignStore,islandKey,islandRoute,validMissionSave,serializeMission,missionView}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));

test('a winter save at the actual river crosses with normal input and unlocks the island without rewriting the winter checkpoint',()=>{
 const db=new Map([['knopik-snow-journey-v1','river']]);
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
 try{
  assert.equal(islandRoute('#island',false,false),false);
  for(const seed of [1357,2468,31092]){
   saveSnowCheckpoint('river');let last='river';
   const events={change(){},progress(){},home(){},run(){},sound(){}};
   const e=new SnowEngine(defaultNeighborhoodProgress(),events,false,seed,loadSnowCheckpoint());
   for(let i=0;i<60*50&&e.chapter!=='crossed';i++){
    e.setInput(0,1);
    if(e.jumpReady&&i%23===0){e.beginAction('jump');e.endAction('jump',true);}
    e.advance(1/60);
    if(e.chapter!==last){last=e.chapter;saveSnowCheckpoint(last);}
   }
   assert.equal(e.chapter,'crossed','normal movement reached the far bank for seed '+seed);
   assert.equal(loadSnowCheckpoint(),'crossed');
  }
  assert.equal(islandRoute('#island',false,loadSnowCheckpoint()==='crossed'),true);
  const scene=new IslandSession(campaignStore(()=>storage,validMissionSave));
  scene.flush();
  assert.equal(scene.hud.chapter,'arrival');
  assert.equal(loadSnowCheckpoint(),'crossed');
 }finally{
  if(old===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',old);
 }
});
test('both endings from the first published build still resume with their dock and game achievement marks',()=>{
 for(const branch of ['float_market','salt_steps'])for(const ferryHome of [false,true]){
  const raw={schemaVersion:1,mission:{schema:1,stage:'free',branch,journal:'КОНЕЦ · Корда остаётся открытой.',ferryHome,route:'coast'},combat:{skills:['paw'],assist:false},notes:['door']};
  const values=new Map([[islandKey,JSON.stringify(raw)]]);
  const storage=()=>({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
  const s=new IslandSession(campaignStore(storage,validMissionSave));
  const hud=missionView(s.mission,s.player);
  assert(hud.done);assert.equal(hud.branch,branch);assert.equal(hud.milestones,3);
  assert.equal(s.notes.has('door'),true);assert.equal(s.mission.ferryHome,ferryHome);
  assert.equal(validMissionSave(serializeMission(s.mission)),true);
  s.flush();
  assert.equal(JSON.parse(values.get(islandKey)).mission.branch,branch);
 }
});
