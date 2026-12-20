import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptAdventureHold } from '../app/game-input-guard.ts';
import { AdventureEngine, ADVENTURE_STEP } from '../app/adventure-engine.ts';
const { AdventureDodgeButton } = await import('../app/adventure-dodge-button.tsx');
function game() { return new AdventureEngine(3, { change() {}, checkpoint() {}, sound() {}, run() {}, bar() {} }); }
function tick(e, seconds) { for (let i=0;i<Math.ceil(seconds*60);i++) e.advance(ADVENTURE_STEP); }

test('a held direction or attack cannot restart after death clears the controls',()=>{
  const keys=new Set();
  for(const key of ['ArrowUp','KeyJ']){
    assert.equal(acceptAdventureHold(keys,key,false),true);
    assert.equal(acceptAdventureHold(keys,key,true),true);
  }
  keys.clear(); // game transition, while the physical keys can still be down
  for(const key of ['ArrowUp','KeyJ'])assert.equal(acceptAdventureHold(keys,key,true),false);
  assert.equal(keys.size,0);
  assert.equal(acceptAdventureHold(keys,'ArrowUp',false),true);
  assert.equal(acceptAdventureHold(keys,'KeyJ',false),true);
  assert.deepEqual([...keys],['ArrowUp','KeyJ']);
});

test('a secondary touch starts dodge immediately while joystick movement stays held',()=>{
  const e=game();e.player.x=150;e.player.y=435;e.setInput(1,0,false);tick(e,.05);
  const before=e.player.x;let prevented=0;
  const button=AdventureDodgeButton({disabled:false,ready:true,onDodge:()=>e.dodge()});
  button.props.onPointerDown({pointerId:12,pointerType:'touch',isPrimary:false,button:0,preventDefault(){prevented++;}});
  assert.ok(e.dodgeTime>0);assert.equal(prevented,1);assert.ok(e.invincible>0);
  tick(e,.2);assert.ok(e.player.x-before>80);assert.equal(e.player.y,435);
  tick(e,.06);const after=e.player.x;tick(e,.02);assert.ok(e.player.x>after);
});
test('a touch click cannot trigger another dash after recharge, while keyboard click remains supported',()=>{
  const e=game();e.player.x=150;e.player.y=435;e.setInput(1,0,false);
  const button=AdventureDodgeButton({disabled:false,ready:true,onDodge:()=>e.dodge()});
  button.props.onPointerDown({button:0,preventDefault(){}});tick(e,1);assert.equal(e.dodgeTime,0);
  button.props.onClick({detail:1});assert.equal(e.dodgeTime,0);
  button.props.onClick({detail:0});assert.ok(e.dodgeTime>0);
});
test('paused or recharging dodge controls ignore touch and keyboard activation',()=>{
  let uses=0;const button=AdventureDodgeButton({disabled:true,ready:false,onDodge:()=>uses++});
  button.props.onPointerDown({button:0,preventDefault(){}});button.props.onClick({detail:0});assert.equal(uses,0);
  const enabled=AdventureDodgeButton({disabled:false,ready:true,onDodge:()=>uses++});
  enabled.props.onPointerDown({button:2,preventDefault(){}});assert.equal(uses,0);
});

test('a short attack press between fixed steps fires exactly once, without an extra simulation step',()=>{
  const e=game(),time=e.time;
  e.setInput(0,0,true);e.requestAttack();e.setInput(0,0,false);
  assert.equal(e.time,time);assert.equal(e.punchSerial,0);
  e.advance(ADVENTURE_STEP/2);assert.equal(e.punchSerial,0);
  e.advance(ADVENTURE_STEP/2);assert.equal(e.punchSerial,1);
  tick(e,2);assert.equal(e.punchSerial,1);
});
test('cooldown and dodge still gate quick taps; held attacks repeat at the normal cadence',()=>{
  const e=game();e.requestAttack();e.setInput(0,0,true);tick(e,2);assert.ok(e.punchSerial>=2);
  e.setInput(0,0,false);const strikes=e.punchSerial;assert.ok(e.punchCooldown>ADVENTURE_STEP);
  e.requestAttack();tick(e,2);assert.equal(e.punchSerial,strikes,'do not replay a tap after cooldown');
  e.setInput(1,0,false);e.dodge();assert.ok(e.dodgeTime>0);e.requestAttack();tick(e,1);
  assert.equal(e.punchSerial,strikes,'do not replay a tap after dodge');
});
test('cancelled and interrupted attacks cannot fire on a later step or after resume',()=>{
  const e=game();e.requestAttack();e.cancelAttackRequest();e.advance(ADVENTURE_STEP);
  assert.equal(e.punchSerial,0);
  e.requestAttack();e.pause();e.requestAttack();e.resume();e.advance(ADVENTURE_STEP);
  assert.equal(e.punchSerial,0);
  e.requestAttack();e.advance(ADVENTURE_STEP);assert.equal(e.punchSerial,1);
});

test('a pending apartment attack is discarded at real campaign entry',()=>{
  const e=new AdventureEngine(3,{change(){},checkpoint(){},sound(){},run(){},bar(){}},{completedLevel:1});
  e.requestAttack();assert.equal(e.selectLevel(2),true);assert.equal(e.area,'sewer');
  tick(e,.2);assert.equal(e.punchSerial,0);
  e.requestAttack();tick(e,.05);assert.equal(e.punchSerial,1);
});
