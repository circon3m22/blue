import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {SnowEngine} from './src/snow-engine';
 export {defaultNeighborhoodProgress} from './go/app/neighborhood-progress';
 export {loadSnowCheckpoint,saveSnowCheckpoint} from './src/snow-story';
 export {World} from './lab/world';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {SnowEngine,defaultNeighborhoodProgress,loadSnowCheckpoint,saveSnowCheckpoint,World}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));

test('a winter save at the actual river crosses with normal input and unlocks the island without rewriting the winter checkpoint',()=>{
 const db=new Map([['knopik-snow-journey-v1','river']]);
 const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
 try{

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
  const island=new World(false);
  assert.ok(island.buggy);
  assert.equal(loadSnowCheckpoint(),'crossed');
 }finally{
  if(old===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',old);
 }
});
