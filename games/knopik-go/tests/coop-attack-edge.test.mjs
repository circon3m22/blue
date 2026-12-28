import test from 'node:test';
import assert from 'node:assert/strict';
import {CoopEngine} from '../app/coop-engine.ts';
import {idleCoopControls,readCoopControls,CoopInputInbox} from '../app/coop-protocol.ts';

const tick=(e,n=1)=>{for(let i=0;i<n;i++)e.advance(1/60)};
const make=()=>{
 const e=new CoopEngine(123);
 e.enemies.forEach(v=>{v.hp=0;});
 return e;
};

test('a short co-op attack that ends before a physics tick or guest packet is consumed once',()=>{
 const e=make();
 for(const slot of [0,1]){
  const inbox=new CoopInputInbox(), short={...idleCoopControls(),weapon:'fist',attack:false,attackPress:1};
  assert.ok(inbox.accept(2,short,50)); // first packet with button already released
  e.setControls(slot,inbox.controls);tick(e);
  assert.equal(e.actors[slot].punchSerial,1);
  assert.ok(inbox.accept(3,short,100));e.setControls(slot,inbox.controls);tick(e,60);
  assert.equal(e.actors[slot].punchSerial,1,'no playback of old edge after cooldown');
  e.setControls(slot,{...short,attack:true,attackPress:2});tick(e,90);
  assert.ok(e.actors[slot].punchSerial>=3,'holding still repeats normally');
  e.setControls(slot,idleCoopControls());
 }
});
test('attack taps on cooldown, while down, and before reconnect are not banked',()=>{
 const e=make(),c=(n)=>({...idleCoopControls(),weapon:'fist',attackPress:n});
 e.setControls(1,c(1));tick(e);e.setControls(1,c(2));tick(e,60);
 assert.equal(e.actors[1].punchSerial,1);
 e.actors[1].player.hp=0;e.setControls(1,c(3));tick(e);e.actors[1].player.hp=2;tick(e);
 assert.equal(e.actors[1].punchSerial,1);
 e.syncAttackPress(1,c(9));e.setControls(1,c(9));tick(e);assert.equal(e.actors[1].punchSerial,1);
 e.syncAttackPress(1,c(0));e.setControls(1,c(1));tick(e);assert.equal(e.actors[1].punchSerial,2);
});
test('older protocol 7 controls without a tap counter still work',()=>{
 const old={...idleCoopControls(),attack:true}; delete old.attackPress;
 const parsed=readCoopControls(old);assert.ok(parsed);
 const e=make();e.setControls(1,parsed);tick(e);assert.equal(e.actors[1].punchSerial,1);
 assert.equal(readCoopControls({...old,attackPress:-1}),null);
});
test('hunter armor extends the protected interval for either partner, not their teammate',()=>{
 for(const slot of [0,1]){
  const e=make();e.actors[slot].equipment.accessory='hunter-armor';
  for(const s of [0,1])e.forPlayer(s,()=>e.hurt());
  tick(e,75); // ordinary grace period 1.1s, hunter armor 1.76s
  for(const s of [0,1])e.forPlayer(s,()=>e.hurt());
  assert.equal(e.actors[slot].player.hp,2);assert.equal(e.actors[1-slot].player.hp,1);
 }
});
