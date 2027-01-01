import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {setGraphicsQuality} from '../app/graphics-quality.ts';
import {generateEndlessDungeon} from '../app/endless-dungeon.ts';
import {AdventureEngine} from '../app/adventure-engine.ts';
import {ADVENTURE_DEPTH} from '../app/adventure-projection.ts';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
import {quietEvents} from './helpers/dungeon-fixtures.mjs';
const {AdventureScene}=await import('../app/adventure-artwork.tsx');
const {DungeonRenderer}=await import('../app/dungeon-renderer.ts');
const level=generateEndlessDungeon(246810,20);
const scene=(layout=level,opts={})=>parseAdventureSvg(render(h('div',{},h(AdventureScene,{area:'sewer',level:layout.id,layout,dungeonCameraLayers:true,...opts}))));
const count=(n,sel)=>n.querySelectorAll(sel).length;
function planes(root){return [root.querySelector('[data-dungeon-camera-water]'),root.querySelector('[data-dungeon-camera-scenery]'),root.querySelector('.adventure-scene')??root.children.at(-1)];}

test('wet solo mobile high keeps the original ground, dynamic water, static lighting, then live actor depth order',()=>{
 setGraphicsQuality('ultra');try{
  const root=scene(),[water,scenery,live]=planes(root),original=scene(level,{dungeonCameraLayers:false});
  assert.ok(water&&scenery&&live);assert.deepEqual(root.children,[water,scenery,live]);
  assert.equal(water.getAttribute('aria-hidden'),'true');assert.equal(scenery.getAttribute('aria-hidden'),'true');
  assert.equal(count(water,'[data-dungeon-gpu-ground]'),1);assert.equal(count(water,'[data-current-bed]'),level.currents.length);
  assert.equal(count(water,'[data-ultra-world]'),0);assert.equal(count(scenery,'[data-dungeon-gpu-ground]'),0);assert.equal(count(scenery,'[data-current-bed]'),0);
  assert.equal(count(scenery,'[data-ultra-world]'),1);assert.equal(count(scenery,'[data-ultra-source]'),level.rooms.length*8);assert.equal(count(live,'[data-current-bed]'),0);
  assert.equal(count(live,'[data-ultra-air-patch]'),level.rooms.length);assert.equal(count(live,'[data-enemy]'),level.enemies.length);
  for(const name of ['[data-dungeon-floor]','[data-current-bed]','[data-ultra-source]','[data-ultra-wall-return]','[data-ultra-fog-shaft]','[data-ultra-haze-patch]','[data-ultra-air-patch]','[data-dungeon-cover]','[data-enemy]'])assert.equal(count(root,name),count(original,name),name);
  const ids=new Map();for(const n of root.querySelectorAll('[id]'))ids.set(n.getAttribute('id'),(ids.get(n.getAttribute('id'))??0)+1);
  for(const n of root.querySelectorAll('[clip-path]')){const ref=n.getAttribute('clip-path').match(/^url\(#(.+)\)$/)?.[1];if(ref)assert.ok(ids.has(ref),ref);}
  for(const n of water.querySelectorAll('[data-current-bed]')){const fill=n.children[0].getAttribute('fill');assert.ok(ids.has(fill.slice(5,-1)),fill);}
  assert.equal([...ids.values()].filter(n=>n>1).length,0,'a definition is unique across siblings');
 }finally{setGraphicsQuality('medium');}
});

test('the separate water plane keeps runtime culling, pause phase and valve state; other render modes retain the previous route',()=>{
 setGraphicsQuality('ultra');try{
  const root=scene(),[water,scenery,live]=planes(root);
  const e=new AdventureEngine(3,quietEvents,{completedLevel:35,weaponTier:7,endlessProgress:{bestFloor:19,floorsCleared:19,runs:1,expedition:{seed:246810,floor:20,hp:3,perk:'power'}}});assert.equal(e.startEndless(),true);
  while(e.phase==='dialogue')e.nextDialogue();
  const r=new DungeonRenderer(live,false,scenery,water),beds=water.querySelectorAll('[data-current-bed]');
  const camera=i=>{const room=e.levelData.rooms[i];return {x:room.x+room.w/2-240,y:(room.y+room.h/2)*ADVENTURE_DEPTH-180,w:480,h:360};};
  r.paint(e,camera(0));assert.equal(water.getAttribute('data-game-phase'),'playing');assert.equal(beds[0].getAttribute('display'),'inline');assert.equal(beds[6].getAttribute('display'),'none');
  e.pause();r.paint(e,camera(0));assert.equal(water.getAttribute('data-game-phase'),'paused');e.resume();
  // Synthetic unit fixture: the real input pilot tests the actual valve.
  for(const t of e.dungeon.tasks)t.done=true;r.paint(e,camera(0));assert.ok(beds.every(n=>n.getAttribute('display')==='none'));assert.equal(water.getAttribute('data-game-phase'),'playing');
  for(const opts of [{desktop:true},{dungeonCameraLayers:false}]){const r=scene(level,opts);assert.equal(r.querySelector('[data-dungeon-camera-water]'),null);assert.equal(count(r,'[data-current-bed]'),8);}
  const dry=scene(generateEndlessDungeon(246810,21));assert.equal(dry.querySelector('[data-dungeon-camera-water]'),null);assert.ok(dry.querySelector('[data-dungeon-camera-scenery]'));
 }finally{setGraphicsQuality('medium');}
 for(const q of ['medium','low']){setGraphicsQuality(q);const r=scene();assert.equal(r.querySelector('[data-dungeon-camera-water]'),null);assert.equal(count(r,'[data-current-bed]'),8);}setGraphicsQuality('medium');
});
