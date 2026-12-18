import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {parseAdventureSvg} from './helpers/adventure-svg-dom.mjs';
const {SahurRig,SahurRigAnimator}=await import('../app/sahur-sprite.tsx');
const weapon='[data-rig-joint="weapon"]';
const part=name=>'[data-rig-part="'+name+'"]';

test('Sahur defaults to the exact front pose with straight legs and upright club; attack returns to that neutral pose',()=>{
 const puppet=parseAdventureSvg(render(h(SahurRig,{prefix:'ref',kind:'grunt'}))), rig=new SahurRigAnimator(puppet);
 const joint=puppet.querySelector(weapon),neutral=joint.getAttribute('transform');
 assert.equal(neutral,'translate(0 0) rotate(0 15 -52)');
 assert.equal(puppet.querySelector(part('legNear')).getAttribute('transform'),'translate(0 0)');
 assert.equal(puppet.querySelector(part('legFar')).getAttribute('transform'),'translate(0 0)');
 assert.ok(puppet.querySelector(part('body')).getAttribute('href').endsWith('-front-body'));
 const poses=new Set([neutral]);
 for(const [pose,step] of [['windup',2],['strike',3],['recoil',4],['reset',5]]) {
  rig.paint('front',pose,step,false);poses.add(joint.getAttribute('transform'));
  const faceInFront=pose==='strike'||pose==='recoil';
  assert.equal(puppet.querySelector('[data-rig-rear-body]').getAttribute('display'),faceInFront?'inline':'none');
 }
 assert.equal(poses.size,5);
 rig.paint('front','idle',0,false);assert.equal(joint.getAttribute('transform'),neutral);
});

test('front and side strides retain the leg hinges and alternate which foot lifts',()=>{
 for(const facing of ['front','right','back-left']){
  const puppet=parseAdventureSvg(render(h(SahurRig,{prefix:'ref',kind:'grunt',facing}))),rig=new SahurRigAnimator(puppet);
  const a=puppet.querySelector(part('legNear')),b=puppet.querySelector(part('legFar'));
  rig.paint(facing,'walk',2,false);
  assert.match(a.getAttribute('transform'),/^translate\(9 -22\) rotate\(-?\d+\) scale\(1 0\.77\) translate\(-9 22\)$/);
  assert.match(b.getAttribute('transform'),/^translate\(-9 -22\) rotate\(-?\d+\) scale\(1 1\.00\) translate\(9 22\)$/);
  rig.paint(facing,'walk',5,false);
  assert.ok(a.getAttribute('transform').includes('scale(1 1.00)'));
  assert.ok(b.getAttribute('transform').includes('scale(1 0.77)'));
 }
});

test('sidearm muzzle fires from the authored aim pose and only then recoils',()=>{
 const puppet=parseAdventureSvg(render(h(SahurRig,{prefix:'ref',kind:'gunner',facing:'right'}))),rig=new SahurRigAnimator(puppet),gun=puppet.querySelector(weapon),flash=puppet.querySelector(part('flash'));
 assert.equal(flash.getAttribute('display'),'none');
 rig.paint('right','strike',3,true);
 assert.equal(gun.getAttribute('transform'),'translate(0 0) rotate(0 15 -52)');
 assert.equal(flash.getAttribute('display'),'inline');
 rig.paint('right','recoil',4,true);
 assert.equal(gun.getAttribute('transform'),'translate(-3 0) rotate(-11 15 -52)');
 assert.equal(flash.getAttribute('display'),'none');
});
