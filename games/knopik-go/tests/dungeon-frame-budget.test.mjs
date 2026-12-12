import test from 'node:test';
import assert from 'node:assert/strict';
import {DungeonFrameBudget} from '../app/dungeon-frame-budget.ts';
import {setGraphicsQuality,setSceneQualityCap,getGraphicsQuality} from '../app/graphics-quality.ts';
test('mobile starts at medium and sustained 10 FPS falls to low',()=>{
 const caps=[],b=new DungeonFrameBudget(true,c=>caps.push(c));b.start();
 for(let i=0;i<30;i++)b.sample(i*100,60);
 assert.deepEqual(caps,['medium','low']);
});
test('healthy 60 FPS and selected 30 FPS do not trigger a downgrade',()=>{
 for(const fps of [30,60]){const caps=[],b=new DungeonFrameBudget(true,c=>caps.push(c));b.start();for(let i=0;i<300;i++)b.sample(i*1000/fps,fps);assert.deepEqual(caps,['medium']);}
});
test('desktop starts uncapped, falls back on repeated slow windows; reset ignores a pause',()=>{
 const caps=[],b=new DungeonFrameBudget(false,c=>caps.push(c));b.start();b.sample(0,60);b.reset();b.sample(100000,60);
 for(let i=1;i<110;i++)b.sample(100000+i*25,60);
 assert.deepEqual(caps,[null,'medium']);
});
test('temporary caps preserve the latest requested preset and other owners',()=>{
 const a=Symbol(),b=Symbol();try{
 setGraphicsQuality('ultra');setSceneQualityCap(a,'medium');assert.equal(getGraphicsQuality(),'medium');
 setSceneQualityCap(b,'low');setGraphicsQuality('high');assert.equal(getGraphicsQuality(),'low');
 setSceneQualityCap(a,null);assert.equal(getGraphicsQuality(),'low');setSceneQualityCap(b,null);assert.equal(getGraphicsQuality(),'high');
 }finally{setSceneQualityCap(a,null);setSceneQualityCap(b,null);setGraphicsQuality('medium');}
});
