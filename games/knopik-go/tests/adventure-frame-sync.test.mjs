import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ADVENTURE_STEP} from '../app/adventure-engine.ts';
import {FramePaintLimiter} from '../app/render-preferences.ts';
import {startVisibleFrameLoop} from '../app/visible-frame-loop.ts';
import {getGraphicsQuality,setGraphicsQuality} from '../app/graphics-quality.ts';
import {EMPTY_EQUIPMENT} from '../app/knopik-equipment-state.ts';
import {dungeonGame} from './helpers/dungeon-fixtures.mjs';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';

const {AdventureRenderer,AdventureScene}=await import('../app/adventure-artwork.tsx');
const sceneBinding=e=>({...e.view(),legacyHome:!e.expandedHome});

test('Ultra arcade transition cannot paint the next world into the previous SVG',()=>{
 const previousQuality=getGraphicsQuality();setGraphicsQuality('ultra');
 try{
  const e=dungeonGame(6,{immortal:true});e.phase='levels';assert.equal(e.startArcade(),true);
  const oldWorld=e.levelData,oldScene=sceneBinding(e);
  const render=()=>parseAdventureSvg(renderToStaticMarkup(createElement(AdventureScene,{area:'sewer',level:e.level,layout:e.levelData})));
  const oldSvg=render(),oldRenderer=new AdventureRenderer(oldSvg,false);oldRenderer.resize(390,640);oldRenderer.paint(e,true);
  const oldTransform=oldSvg.querySelector('[data-player]').getAttribute('transform');
  assert.equal(e.matchesScene(oldScene),true);

  e.cleared.fill(true);e.enemies.forEach(n=>n.hp=0);
  Object.assign(e.player,{x:oldWorld.exit.x,y:oldWorld.exit.y+28});e.room=oldWorld.exit.room;
  e.advance(ADVENTURE_STEP);
  assert.equal(e.arcadeSegment,1);assert.notDeepEqual(e.levelData.floors,oldWorld.floors);
  assert.equal(e.matchesScene(oldScene),false);
  if(e.matchesScene(oldScene))oldRenderer.paint(e);
  assert.equal(oldSvg.querySelector('[data-player]').getAttribute('transform'),oldTransform);
  const freshSvg=render(),freshRenderer=new AdventureRenderer(freshSvg,false);
  assert.equal(e.matchesScene(sceneBinding(e)),true);freshRenderer.resize(390,640);freshRenderer.paint(e,true);
  assert.notEqual(freshSvg.querySelector('[data-player]').getAttribute('transform'),oldTransform);
  oldRenderer.dispose();freshRenderer.dispose();
 }finally{setGraphicsQuality(previousQuality);}
});

test('a late frame does not pay back skipped paints in a burst',()=>{
 for(const cap of [30,45,60,120]){
  const limiter=new FramePaintLimiter(),interval=1000/cap;
  assert.equal(limiter.due(100,cap),true);
  const late=100+interval*3.2;
  assert.equal(limiter.due(late,cap),true);
  assert.equal(limiter.due(late+interval*.25,cap),false);
  assert.equal(limiter.due(late+interval*.5,cap),false);
  assert.equal(limiter.due(late+interval,cap),true);
 }
});

test('visibility interruption and lost paints cannot desync wave, notice or energy cooldown',()=>{
 function run(cap){
  const e=dungeonGame(9,{immortal:true}),index=e.levelData.tasks.findIndex(t=>t.kind==='hold'),task=e.levelData.tasks[index];
  e.room=task.room;Object.assign(e.player,{x:task.x+64,y:task.y+60});
  assert.equal(e.dungeon.activate(index,e.time),true);e.setEquipment({...EMPTY_EQUIPMENT,accessory:'cape'});assert.equal(e.activateEnergyWave(),true);
  const doc=Object.assign(new EventTarget(),{hidden:false}),paintLimiter=new FramePaintLimiter(),queue=new Map();
  let id=0,previous=null,paints=0,now=100;
  const raf={requestAnimationFrame:cb=>{queue.set(++id,cb);return id;},cancelAnimationFrame:key=>queue.delete(key)};
  const state=()=>[e.time,e.dungeon.tasks[index].wave,e.dungeon.tasks[index].progress,e.energyCooldown,e.view().notice,e.view().energyReady,e.room];
  const stop=startVisibleFrameLoop(t=>{
   e.advance(previous===null?0:(t-previous)/1000);previous=t;if(e.phase==='playing'&&paintLimiter.due(t,cap))paints++;
  },()=>{previous=null;paintLimiter.reset();},doc,raf);
  const frame=(increment=1000/120)=>{now+=increment;const [k,fn]=queue.entries().next().value;queue.delete(k);fn(now);};
  for(let n=0;n<400;n++)frame(n%57===0?94:undefined);
  e.pause();doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));const paused=state();assert.equal(queue.size,0);
  now+=20000;doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  frame();assert.deepEqual(state(),paused);e.resume();
  for(let n=0;n<460;n++)frame(n%91===0?78:undefined);
  assert.equal(e.dungeon.tasks[index].wave,2);assert.ok(e.energyCooldown>0);stop();
  return {state:state(),paints};
 }
 const constrained=run(30),full=run(120);
 assert.deepEqual(constrained.state,full.state);
 assert.ok(full.paints>constrained.paints*2);
});
