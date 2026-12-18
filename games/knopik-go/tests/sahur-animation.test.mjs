import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AdventureEngine,ADVENTURE_STEP} from '../app/adventure-engine.ts';
import {stableSahurFacing,sahurAnimationFrame} from '../app/sahur-animation.ts';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
import {resetSvgMetrics,svgMetrics} from './helpers/runner-svg-dom.mjs';
const {AdventureScene,AdventureRenderer}=await import('../app/adventure-artwork.tsx');
const events={change(){},checkpoint(){},sound(){},run(){},bar(){}};
function engine(){const e=new AdventureEngine(2,events);e.begin();while(e.phase==='dialogue')e.nextDialogue();return e;}

test('gait follows actual movement at 30, 60 and 120 Hz, freezes on pause and settles when blocked',()=>{
  const run=fps=>{const e=engine(),r=e.levelData.rooms[0],n=e.enemies[0];e.enemies.forEach(other=>{if(other!==n)other.hp=0;});n.x=r.x+r.w/2;n.y=r.y+160;e.player.x=n.x;e.player.y=r.y+380;
    for(let i=0;i<fps*1.5;i++)e.advance(1/fps);return {e,n,pose:sahurAnimationFrame(n,'front')};};
  const results=[30,60,120].map(run);for(const result of results){assert.ok(result.n.walkDistance>60);assert.equal(result.n.moving,true);assert.equal(result.pose.row,2);}
  assert.deepEqual(results.map(r=>r.pose.column),[results[0].pose.column,results[0].pose.column,results[0].pose.column]);assert.ok(Math.abs(results[0].n.walkDistance-results[2].n.walkDistance)<1e-6);
  const {e,n}=results[0],before=n.walkDistance;e.pause();e.advance(30);assert.equal(n.walkDistance,before);e.resume();
  n.x=e.player.x;n.y=e.player.y-30;n.timer=0;e.advance(ADVENTURE_STEP);assert.equal(n.mode,'windup');assert.equal(n.moving,false);assert.equal(n.walkDistance,before);
});

test('the impact frame coincides with damage and all six strike frames are used in order',()=>{
  const e=engine(),n=e.enemies[0],r=e.levelData.rooms[0];e.enemies.forEach(other=>{if(other!==n)other.hp=0;});n.x=r.x+r.w/2;n.y=r.y+300;e.player.x=n.x;e.player.y=n.y+50;n.timer=0;
  const columns=[],sample=()=>{const c=sahurAnimationFrame(n,'front').column;if(columns.at(-1)!==c)columns.push(c);};
  let sawImpact=false;
  for(let i=0;i<80;i++){const hp=e.player.hp;e.advance(ADVENTURE_STEP);sample();if(e.player.hp<hp){assert.equal(n.mode,'recover');assert.equal(n.attackRecovery,true);assert.equal(sahurAnimationFrame(n,'front').column,3);sawImpact=true;}if(sawImpact&&columns.includes(5)&&columns.at(-1)===0)break;}
  assert.ok(sawImpact);assert.deepEqual(columns,[0,1,2,3,4,5,0]);
  n.attackRecovery=false;n.mode='recover';n.timer=.44;assert.equal(sahurAnimationFrame(n,'front').column,0,'being hit does not replay an attack');
});

test('facing hysteresis avoids boundary chatter and is continuous across -π and π',()=>{
  let facing='right';for(const degrees of [21,24,22,26,23,27]){facing=stableSahurFacing(degrees*Math.PI/180,facing);assert.equal(facing,'right');}
  facing=stableSahurFacing(30*Math.PI/180,facing);assert.equal(facing,'front-right');for(const degrees of [24,22,21,19])assert.equal(stableSahurFacing(degrees*Math.PI/180,facing),facing);
  assert.equal(stableSahurFacing(-179*Math.PI/180,'left'),'left');assert.equal(stableSahurFacing(NaN,'back'),'back');
});

test('animation keeps the same joints for 1000 updates and settles on the idle pose',()=>{
  const e=engine(),svg=parseAdventureSvg(renderToStaticMarkup(React.createElement(AdventureScene,{area:'sewer'}))),renderer=new AdventureRenderer(svg,false),n=e.enemies[0];
  const rig=svg.querySelector('[data-enemy="0"]').querySelector('[data-sahur-rig]');
  assert.equal(rig.getAttribute('data-sahur-rig'),'grunt');
  assert.equal(rig.querySelector('image'),null);
  const foot=rig.querySelector('[data-rig-part="legNear"]'),other=rig.querySelector('[data-rig-part="legFar"]'),weapon=rig.querySelector('[data-rig-joint="weapon"]');
  const strides=new Set();resetSvgMetrics();n.mode='chase';n.moving=true;
  for(let i=0;i<1000;i++){n.angle=i/25;n.walkDistance=i;renderer.paint(e,true);strides.add(foot.getAttribute('transform')+'/'+other.getAttribute('transform'));}
  assert.equal(svgMetrics.created,0);assert.ok(strides.size>=5);
  assert.equal(rig.querySelector('[data-rig-joint="weapon"]'),weapon);
  n.moving=false;renderer.paint(e,true);const idle=foot.getAttribute('transform');
  for(let i=0;i<20;i++){e.time+=.1;renderer.paint(e,true);assert.equal(foot.getAttribute('transform'),idle);}
  n.moving=true;n.walkDistance=10;new AdventureRenderer(svg,true).paint(e,true);assert.equal(foot.getAttribute('transform'),idle);
});
