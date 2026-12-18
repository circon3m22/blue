import test from 'node:test';
import assert from 'node:assert/strict';
import {AdventureEngine,ADVENTURE_STEP} from '../app/adventure-engine.ts';
import {ADVENTURE_LEVELS,DUNGEON_LEVEL_COUNT} from '../app/adventure-levels.ts';
import {OPENING_DURATION} from '../app/adventure-opening.ts';
import {HOMECOMING_DURATION} from '../app/adventure-homecoming.ts';
import {HOME_ROOMS} from '../app/apartment-world.ts';
import {purchaseShelfBuff} from '../app/buff-shelf-engine.ts';
import {pilotDungeon} from './helpers/dungeon-autoplay.mjs';
import {quietEvents} from './helpers/dungeon-fixtures.mjs';

test('a fresh campaign can enter from the apartment and unlock all routes in one uninterrupted run',()=>{
 const checkpoints=[],completed=[],weaponTiers=[];
 let heals=0,shields=0;
 const e=new AdventureEngine(0,{
  ...quietEvents,checkpoint:n=>checkpoints.push(n),levelComplete:n=>completed.push(n),unlockWeapon:n=>weaponTiers.push(n),
  consumeHeal(){if(!heals)return false;heals--;return true;},
  activateShield(){if(!shields)return false;shields--;return true;},
 },{random:()=>.5});
 const advanceTrack=(seconds,active)=>{
  for(let frame=0;frame<Math.ceil((seconds+1)/ADVENTURE_STEP)&&active();frame++)e.advance(ADVENTURE_STEP);
 };

 advanceTrack(OPENING_DURATION,()=>e.phase==='opening');
 for(const {id,exit,stage} of ADVENTURE_LEVELS){
  if(id===2){
   advanceTrack(HOMECOMING_DURATION,()=>e.phase==='homecoming');
   assert.equal(e.area,'apartment');
   assert.equal(e.view().homeRoom,'living');
   assert.equal(e.interactDestination('basement'),false,'no basement action before reaching the hall');
   const hall=HOME_ROOMS.find(room=>room.id==='hall');
   e.setInput(0,1,false);
   advanceTrack(3,()=>e.player.y<hall.y+24);
   e.setInput(0,0,false);
   assert.ok(e.player.y>=hall.y+24,'walked through the real living-room door');
   assert.equal(e.view().homeRoom,'hall');
   assert.equal(e.interactDestination('basement'),true);
  }
  if(id>1){
   assert.equal(e.phase,'levels');
   assert.equal(e.selectLevel(id-1),false,'completed route is not replayable');
   assert.equal(e.selectLevel(id+1),false,'no skipping ahead');
   // The pilot may use only standard consumables, stocked from a test budget.
   let wallet=24000;heals=0;shields=0;
   for(let n=0;n<3;n++){
    const purchase=purchaseShelfBuff('heal',heals,wallet,0);
    heals=purchase.count;wallet=purchase.walletCoins;
   }
   shields=purchaseShelfBuff('pepsi',shields,wallet,0).count;
   assert.equal(e.selectLevel(id),true);
   if(!e.shieldReady)assert.equal(e.activateShield(),true);
  }
  assert.equal(e.area,'sewer');
  assert.equal(e.phase,'playing');
  assert.equal(e.level,id);
  assert.equal(e.finishLevel(),false,'cannot leave before objectives and exit combat');
  pilotDungeon(e,{maxFrames:14000});
  assert.equal(e.dungeon.allDone,true);
  assert.equal(e.cleared[exit.room],true);
  if(stage===5){
   const boss=e.enemies.find(enemy=>enemy.boss);
   assert.equal(boss.hp,0);
   const reinforcements=e.enemies.filter(enemy=>enemy.trigger===-1);
   assert.equal(reinforcements.length,3);
   assert.ok(reinforcements.every(enemy=>enemy.awake&&enemy.hp===0));
  }
  assert.equal(e.player.hp>0,true);
  assert.equal(e.view().interaction,'Завершить уровень');
  e.interact();
  assert.equal(e.completedLevel,id);
  assert.equal(e.finishLevel(),false,'finish is not payable twice');
 }
 assert.deepEqual(checkpoints,[1,2,3]);
 assert.deepEqual(completed,ADVENTURE_LEVELS.map(level=>level.id));
 assert.deepEqual(weaponTiers,[1,2,3,4,5,6,7]);
 assert.equal(e.phase,'levels');
 assert.equal(e.selectLevel(DUNGEON_LEVEL_COUNT+1),false);
 e.closeLevels();
 assert.equal(e.phase,'playing');
 assert.equal(e.area,'apartment');
});
