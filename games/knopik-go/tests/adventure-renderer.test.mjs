import {setGraphicsQuality} from "../app/graphics-quality.ts";
import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const { AdventureScene, AdventureRenderer } = await import('../app/adventure-artwork.tsx');
import {ADVENTURE_LEVELS} from '../app/adventure-levels.ts';
import { AdventureEngine } from '../app/adventure-engine.ts';
import { adventureFacing, projectAdventureY } from '../app/adventure-projection.ts';
import { parseAdventureSvg } from './helpers/adventure-svg-dom.mjs';
import { resetSvgMetrics, svgMetrics } from './helpers/runner-svg-dom.mjs';
import { THEMES } from '../app/cosmetic-engine.ts';

const events = { change() {}, checkpoint() {}, sound() {}, run() {}, bar() {} };
test('every owned background has its own apartment; night, sky, hammam and bath render distinct interiors', () => {
  const outputs = [];
  for (const theme of Object.keys(THEMES)) {
    const markup = renderToStaticMarkup(React.createElement(AdventureScene, { area: 'apartment', theme }));
    assert.ok(markup.includes(`data-apartment-theme="${theme}"`)); assert.ok(markup.includes('data-home-big-window')); assert.ok(markup.includes('БАР КНОПИКА')); outputs.push(markup);
  }
  assert.equal(new Set(outputs).size, Object.keys(THEMES).length);
});
function scene(reducedMotion = true) { const engine = new AdventureEngine(2, events), svg = parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene, { area: 'sewer' }))); const renderer = new AdventureRenderer(svg, reducedMotion); renderer.resize(390, 530); return { engine, svg, renderer }; }
test('both characters show backs moving up, faces moving down, and mirrored side profiles', () => {
  const { engine: e, svg, renderer } = scene();
  const body = svg.querySelector('[data-player-body]'), enemy = svg.querySelector('[data-enemy-body]');
  const rig=enemy.querySelector('[data-sahur-rig]'),surface=rig.querySelector('[data-rig-part="body"]');
  for (const [angle, pose] of [[-Math.PI / 2, 'back'], [Math.PI / 2, 'front'], [0, 'side'], [Math.PI, 'side']]) {
    e.player.angle = e.enemies[0].angle = angle; renderer.paint(e, true);
    assert.ok(surface.getAttribute('href').endsWith('-'+pose+'-body'));assert.equal(rig.querySelector('[data-rig-mirror]').getAttribute('transform'),angle===Math.PI?'scale(-1 1)':'scale(1 1)');
    for (const actor of [body, enemy]) { for (const frame of actor.querySelectorAll('[data-direction]')) assert.equal(frame.getAttribute('display'), frame.getAttribute('data-direction') === pose ? 'inline' : 'none'); }
    assert.equal(body.getAttribute('transform'), 'translate(0 0)');
    if(pose==='side')assert.equal(body.querySelector('[data-direction="side"]').getAttribute('transform'), angle === Math.PI ? 'scale(-1 1)' : 'scale(1 1)');
  }
  assert.equal(adventureFacing(-Math.PI / 4), 'back-right'); assert.equal(adventureFacing(Math.PI / 4), 'front-right');
  for (const angle of [Math.PI / 4, -Math.PI / 4, Math.PI * 3 / 4, -Math.PI * 3 / 4]) {
    e.player.angle = e.enemies[0].angle = angle; renderer.paint(e, true);
    const facing = adventureFacing(angle), pose = facing.startsWith('front') ? 'front-diagonal' : 'back-diagonal';
    assert.ok(surface.getAttribute('href').endsWith((pose==='front-diagonal'?'-quarter':'-away')+'-body'));
    for (const actor of [body, enemy]) for (const frame of actor.querySelectorAll('[data-direction]')) assert.equal(frame.getAttribute('display'), frame.getAttribute('data-direction') === pose ? 'inline' : 'none');
  }
});
test('perspective uses one projection for scenery, actors and bullets, and sorts sprites by their feet', () => {
  const { engine: e, svg, renderer } = scene(); e.player.y = 1100; e.enemies[0].y = 1050; e.enemies[1].y = 1150;
  Object.assign(e.bullets[0], { active: true, x: 230, y: 1000, vx: 100, vy: 0 }); renderer.paint(e, true);
  assert.equal(svg.querySelector('[data-environment]').getAttribute('transform'), 'scale(1 0.82)');
  assert.equal(svg.querySelector('[data-player]').getAttribute('transform'), `translate(${e.player.x.toFixed(2)} ${projectAdventureY(1100).toFixed(2)})`);
  assert.match(svg.querySelector('[data-bullet="0"]').getAttribute('transform'), /translate\(230 820\)/);
  const actors = svg.querySelector('[data-actors]').children; assert.ok(actors.indexOf(svg.querySelector('[data-enemy="0"]')) < actors.indexOf(svg.querySelector('[data-player]'))); assert.ok(actors.indexOf(svg.querySelector('[data-player]')) < actors.indexOf(svg.querySelector('[data-enemy="1"]')));
});
test('long rendering reuses sprite and bullet nodes, including rotation, room changes and resize', () => {
  const { engine: e, svg, renderer } = scene(); resetSvgMetrics();
  for (let i = 0; i < 600; i++) { e.player.angle = i / 10; e.player.y = 100 + i * 2; renderer.paint(e); if (i % 100 === 0) renderer.resize(i % 200 ? 320 : 844, i % 200 ? 568 : 390); }
  assert.equal(svgMetrics.created, 0); assert.equal(svg.querySelectorAll('[data-enemy]').length, ADVENTURE_LEVELS[0].enemies.length); assert.equal(svg.querySelectorAll('[data-bullet]').length, 64);
  assert.equal(svg.querySelectorAll('[data-coin]').length, 40);
  const viewBox = svg.getAttribute('viewBox').split(' ').map(Number); assert.ok(viewBox.every(Number.isFinite)); assert.ok(viewBox[1] >= 0);
});
test('Knopik and the warden retain detailed diagonal hands and clubs around their own joints', () => {
  const e=new AdventureEngine(3,events,{completedLevel:4});e.selectLevel(5);
  const svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'sewer',level:5}))),renderer=new AdventureRenderer(svg,false),boss=e.enemies.find(n=>n.boss);
  const body = svg.querySelector('[data-player-body]'), enemy = svg.querySelector(`[data-enemy="${boss.id}"]`);
  const rig=enemy.querySelector('[data-sahur-rig="boss"]');assert.equal(boss.kind,'bat');boss.awake=true;
  for (const angle of [Math.PI / 4, -Math.PI / 4, Math.PI * 3 / 4, -Math.PI * 3 / 4]) {
    e.player.angle = boss.angle = angle;
    const facing = adventureFacing(angle), pose = facing.startsWith('front') ? 'front-diagonal' : 'back-diagonal';
    const frame = body.querySelector(`[data-direction="${pose}"]`);
    const weapon = rig.querySelector('[data-rig-joint="weapon"]');
    e.punchTime=0;boss.mode='chase';boss.attackRecovery=false;boss.moving=false;renderer.paint(e,true);
    const rest=weapon.getAttribute('transform');assert.equal(frame.getAttribute('transform'),facing.endsWith('-left')?'scale(-1 1)':'scale(1 1)');
    boss.mode='windup';boss.attackAngle=angle;boss.windupDuration=.9;boss.timer=.1;renderer.paint(e,true);
    const prep=weapon.getAttribute('transform');assert.notEqual(prep,rest);
    boss.mode='recover';boss.attackRecovery=true;boss.recoveryDuration=.95;boss.timer=.94;renderer.paint(e,true);
    const impact=weapon.getAttribute('transform');assert.notEqual(impact,rest);assert.notEqual(impact,prep);
    boss.mode='chase';boss.attackRecovery=false;renderer.paint(e,true);assert.equal(weapon.getAttribute('transform'),rest);
  }
});
test('native Knopik legs articulate their knees and settle without moving when the player stops',()=>{
  const {engine:e,svg,renderer}=scene(false);e.player.angle=Math.PI/4;e.moving=true;e.walkDistance=9;
  const rig=svg.querySelector('[data-knopik-rig="front-diagonal"]'),foot=rig.querySelector('[data-knopik-foot]');renderer.paint(e,true);const running=foot.getAttribute('transform');
  e.walkDistance=24;renderer.paint(e);assert.notEqual(foot.getAttribute('transform'),running);assert.ok(rig.querySelector('[data-leg-edge]').getAttribute('d').length>20);
  e.moving=false;renderer.paint(e);const rest=foot.getAttribute('transform');e.time+=1;renderer.paint(e);assert.equal(foot.getAttribute('transform'),rest);
  e.moving=true;new AdventureRenderer(svg,true).paint(e);assert.equal(foot.getAttribute('transform'),rest);
});
test('the apartment camera zooms gently, follows the player, and stays within room edges',()=>{
  const e=new AdventureEngine(3,events),svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'apartment'}))),r=new AdventureRenderer(svg,false);r.resize(390,280);
  e.player.x=60;e.player.y=170;r.paint(e,true);const left=svg.getAttribute('viewBox').split(' ').map(Number);assert.equal(left[2],420);assert.equal(left[0],16);assert.equal(left[1],0);
  e.player.x=1380;e.player.y=1100;r.paint(e);const moving=svg.getAttribute('viewBox').split(' ').map(Number);assert.ok(moving[0]>16&&moving[0]<968);assert.ok(moving[1]>0);
  for(let i=0;i<120;i++)r.paint(e);const end=svg.getAttribute('viewBox').split(' ').map(Number);assert.ok(end[0]<=948);assert.ok(end[1]+end[3]<=943.01);assert.ok(end[0]+end[2]<=1368);
});
test('all new level scenes expose the matching gates and mechanics, while bath furniture includes flame and steam layers',()=>{
  const bath=renderToStaticMarkup(React.createElement(AdventureScene,{area:'apartment',theme:'bath'}));assert.ok(bath.includes('home-stove-flame-back'));assert.ok(bath.includes('home-stove-flame-front'));assert.ok(bath.includes('home-steam-puff'));
  for(const id of [1,6,11,16,21,25]){const svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'sewer',level:id})));assert.equal(svg.querySelectorAll('[data-gate]').length,ADVENTURE_LEVELS[id-1].gates.length);assert.ok(svg.querySelector(`[data-level-scenery="${id}"]`));}
});

test('sewer camera follows both expanded wings smoothly and clamps to the new world bounds',()=>{
  setGraphicsQuality('high');
  const e=new AdventureEngine(3,events,{completedLevel:2});e.selectLevel(3);
  const svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'sewer',level:3}))),r=new AdventureRenderer(svg,false),room=e.levelData.rooms[0];r.resize(390,530);
  e.player.x=room.x+room.w/2;r.paint(e,true);const start=Number(svg.getAttribute('viewBox').split(' ')[0]);
  e.player.x=room.x+35;r.paint(e);assert.ok(Number(svg.getAttribute('viewBox').split(' ')[0])<start);
  for(let i=0;i<100;i++)r.paint(e);const left=Number(svg.getAttribute('viewBox').split(' ')[0]);assert.ok(left>=e.levelData.bounds.x&&left<start);
  e.player.x=room.x+room.w-35;for(let i=0;i<100;i++)r.paint(e);const right=Number(svg.getAttribute('viewBox').split(' ')[0]);assert.ok(right>left&&right+480<=e.levelData.bounds.x+e.levelData.bounds.w);
  assert.equal(svg.querySelectorAll('[data-room-scenery]').length,e.levelData.rooms.length);assert.equal(svg.querySelectorAll('[data-cover-kind]').length,e.levelData.solids.length);setGraphicsQuality('medium');
});

test('offscreen water does not animate, returns when approached, and stays off when drained',()=>{
  const e=new AdventureEngine(3,events,{completedLevel:16});
  assert.equal(e.selectLevel(17),true);
  while(e.phase==='dialogue')e.nextDialogue();
  const svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'sewer',level:17,layout:e.levelData})));
  const renderer=new AdventureRenderer(svg,false);
  renderer.resize(390,640);
  const currents=svg.querySelectorAll('[data-current-bed]');
  const frame=(x,y)=>{e.player.x=x;e.player.y=y;renderer.paint(e,true);};
  const start=e.levelData.rooms[0];
  frame(start.x+start.w/2,start.y+start.h/2);
  assert.equal(currents.length,6);
  assert.ok(currents.some(n=>n.getAttribute('display')==='inline'));
  assert.ok(currents.some(n=>n.getAttribute('display')==='none'));
  for(const [i,c] of e.levelData.currents.entries()){
    if(currents[i].getAttribute('display')!=='none'||c.disabledBy===undefined)continue;
    const task=e.dungeon.tasks[c.disabledBy];
    assert.equal(task.done,false);
    frame(c.x+c.w/2,c.y+c.h/2);
    assert.equal(currents[i].getAttribute('display'),'inline');
    task.done=true;
    renderer.paint(e,true);
    assert.equal(currents[i].getAttribute('display'),'none');
    return;
  }
  assert.fail('Fixture needs an offscreen drainable current');
});

test('dungeon effects outside the viewport skip SVG updates but keep their lifetime',()=>{
  setGraphicsQuality('high');
  try {
    const e=new AdventureEngine(3,events,{completedLevel:16});
    assert.equal(e.selectLevel(17),true);
    while(e.phase==='dialogue')e.nextDialogue();
    const svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'sewer',level:17,layout:e.levelData})));
    const renderer=new AdventureRenderer(svg,false);
    renderer.resize(390,640);
    renderer.paint(e,true);
    const fx=svg.querySelector('[data-dungeon-effect="0"]');
    const y=e.player.y;
    Object.assign(e.effects.pool[0],{active:true,kind:'blast',x:e.player.x+2000,y,age:.2,radius:90});
    renderer.paint(e,true);
    assert.equal(fx.getAttribute('display'),'none');
    assert.equal(fx.getAttribute('transform'),null);
    e.effects.step(.05);
    assert.equal(e.effects.pool[0].age,.25);
    e.effects.pool[0].x=e.player.x;
    renderer.paint(e,true);
    assert.equal(fx.getAttribute('display'),'inline');
    assert.equal(fx.getAttribute('transform'),`translate(${e.player.x} ${projectAdventureY(y)})`);
    e.effects.step(1);
    renderer.paint(e,true);
    assert.equal(fx.getAttribute('display'),'none');
  } finally {setGraphicsQuality('medium');}
});


test("distant actors and projectiles stop painting until the camera returns",()=>{
  const e=new AdventureEngine(3,events,{completedLevel:16});e.selectLevel(17);
  const svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:"sewer",level:17,layout:e.levelData}))),r=new AdventureRenderer(svg,false);r.resize(390,640);
  const start=e.levelData.rooms[0],far=e.levelData.rooms.find(room=>Math.abs(room.x-start.x)>1100);assert.ok(far);
  const x=start.x+start.w/2,y=start.y+start.h/2,fx=far.x+far.w/2,fy=far.y+far.h/2;
  Object.assign(e.player,{x,y});Object.assign(e.enemies[0],{x:fx,y:fy,awake:true,mode:"chase"});Object.assign(e.bullets[0],{active:true,x:fx,y:fy,vx:100,vy:0});Object.assign(e.coins[0],{active:true,x:fx,y:fy,age:0});
  r.paint(e,true);const nodes=["enemy","bullet","coin"].map(kind=>svg.querySelector(`[data-${kind}="0"]`));
  for(const n of nodes)assert.equal(n.getAttribute("display"),"none");
  const transforms=nodes.map(n=>n.getAttribute("transform"));e.enemies[0].x+=12;e.bullets[0].x+=12;e.coins[0].x+=12;r.paint(e);assert.deepEqual(nodes.map(n=>n.getAttribute("transform")),transforms);
  Object.assign(e.player,{x:fx,y:fy});r.paint(e,true);for(const n of nodes)assert.equal(n.getAttribute("display"),"inline");
});
