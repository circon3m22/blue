import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {AdventureEngine,ADVENTURE_STEP} from '../app/adventure-engine.ts';
import {sahurAnimationFrame} from '../app/sahur-animation.ts';
const events={change(){},checkpoint(){},sound(){},run(){},bar(){}};
test('gun animation flashes exactly when a bullet is fired and walks through six frames from real travel',()=>{
  const e=new AdventureEngine(3,events);e.selectLevel(2);while(e.phase==='dialogue')e.nextDialogue();const n=e.enemies.find(n=>n.kind==='gun');e.room=n.room;e.enemies.forEach(other=>{if(other!==n)other.hp=0;});const r=e.levelData.rooms[e.room];
  n.x=r.x+r.w/2;n.y=r.y+220;e.player.x=n.x;e.player.y=n.y+175;n.mode='windup';n.attackAngle=Math.PI/2;n.timer=ADVENTURE_STEP;n.windupDuration=.8;
  assert.equal(sahurAnimationFrame(n,'front').column,2);e.advance(ADVENTURE_STEP);assert.ok(e.bullets.some(b=>b.active&&b.owner==='enemy'));assert.equal(sahurAnimationFrame(n,'front').column,3);
  const seen=[];for(let i=0;i<22;i++){const f=sahurAnimationFrame(n,'front');if(seen.at(-1)!==f.column)seen.push(f.column);e.advance(ADVENTURE_STEP);}assert.deepEqual(seen,[3,4,5,0]);
  n.mode='chase';n.attackRecovery=false;n.moving=true;for(let frame=0;frame<6;frame++){n.walkDistance=frame*5;assert.deepEqual(sahurAnimationFrame(n,'back-left'),{row:7,column:frame});}
});

test('the modular sidearm and long gun flash only on the shot, then visibly recoil; the thrower releases a charge, not a muzzle flash',async()=>{
 const {SahurRig,SahurRigAnimator}=await import('../app/sahur-sprite.tsx');
 const {createElement:h}=await import('react'),{renderToStaticMarkup:render}=await import('react-dom/server');
 const {parseAdventureSvg}=await import('./helpers/adventure-svg-dom.mjs');
 for(const kind of ['gunner','marksman','demolisher']){
  const rig=parseAdventureSvg(render(h(SahurRig,{prefix:'qa',kind}))),a=new SahurRigAnimator(rig),pose=action=>{
   a.paint('right',action,2,true);return rig.querySelector('[data-rig-joint="weapon"]').getAttribute('transform');
  },flash=rig.querySelector('[data-rig-part="flash"]'),charge=rig.querySelector('[data-rig-part="payload"]');
  const aim=pose('windup');
  if(flash)assert.equal(flash.getAttribute('display'),'none');
  if(charge)assert.equal(charge.getAttribute('display'),'inline');
  const fire=pose('strike');assert.notEqual(fire,aim);
  if(kind==='demolisher'){assert.equal(flash,null);assert.equal(charge.getAttribute('display'),'none');}
  else {assert.equal(flash.getAttribute('display'),'inline');a.paint('right','strike',2,false);assert.equal(flash.getAttribute('display'),'none');}
  assert.notEqual(pose('recoil'),fire);if(flash)assert.equal(flash.getAttribute('display'),'none');
 }
});
