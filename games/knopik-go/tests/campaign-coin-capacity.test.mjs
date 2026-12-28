import test from 'node:test';
import assert from 'node:assert/strict';
import {playDungeonLevel} from './helpers/dungeon-autoplay.mjs';
import {dungeonGame} from './helpers/dungeon-fixtures.mjs';

const bounty = enemy => enemy.boss ? 15 : enemy.kind === 'gun' ? 5 : 3;

test('every defeated enemy pays its normal bounty on a real final-floor campaign run', () => {
  let framesAtCapacity = 0;
  const {e, collected, completed} = playDungeonLevel(35, {maxFrames:16000,onFrame:engine=>{
    const earned = engine.enemies.reduce((n,enemy)=>n+(enemy.hp===0 ? bounty(enemy) : 0),0);
    const onGround = engine.coins.reduce((n,coin)=>n+Number(coin.active),0);
    assert.equal(engine.collectedCoins + onGround, earned, 'earned KC must be either on the ground or credited');
    if(onGround===40)framesAtCapacity++;
  }});
  assert.ok(framesAtCapacity>0, 'the full-capacity case was actually exercised');
  assert.deepEqual(completed,[35]);
  assert.equal(e.coins.length,40);
  assert.ok(e.coins.every(c=>!c.active));
  assert.equal(collected,e.enemies.reduce((n,enemy)=>n+(enemy.hp===0?bounty(enemy):0),0));
  assert.equal(e.finishLevel(),false);
  assert.equal(e.collectedCoins,collected);
});

test('a partly full pool keeps the boss drop at its source, reuses only the oldest slots and never pays twice', () => {
  const credits=[];
  const e=dungeonGame(5,{}, {collect:n=>credits.push(n)});
  const slots=[...e.coins];
  for(let i=0;i<36;i++)Object.assign(slots[i],{x:-900-i,y:-900,active:true,age:40-i});
  const boss=e.enemies.find(enemy=>enemy.boss);
  e.dropCoins(boss);
  assert.deepEqual(credits,[11]);
  assert.equal(e.coins.length,40);
  assert.ok(e.coins.every((c,i)=>c===slots[i]&&c.active));
  assert.equal(e.coins.filter(c=>Math.hypot(c.x-boss.x,c.y-boss.y)<20).length,15);
  assert.ok(slots.slice(0,11).every(c=>c.age===0));
  assert.ok(slots.slice(11,36).every(c=>c.age>0));
  e.pause();e.exitToApartment();
  assert.equal(credits.reduce((sum,n)=>sum+n,0),51);
  e.exitToApartment();assert.equal(credits.reduce((sum,n)=>sum+n,0),51);
});
