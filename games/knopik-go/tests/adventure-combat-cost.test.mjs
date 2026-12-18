import test from 'node:test';
import assert from 'node:assert/strict';
import {dungeonGame,tickDungeon} from './helpers/dungeon-fixtures.mjs';

test('a manually aimed shotgun uses the muzzle check without doing melee visibility searches',()=>{
 const e=dungeonGame(11,{immortal:true});
 assert.equal(e.selectWeapon('shotgun'),true);
 const room=e.levelData.rooms[0];
 Object.assign(e.player,{x:room.x+room.w/2,y:room.y+325,angle:-Math.PI/2});
 e.enemies.forEach(n=>n.hp=0);
 const target=e.enemies.find(n=>n.room===0&&n.awake!==false);
 Object.assign(target,{hp:12,maxHp:12,role:'grunt',mode:'recover',timer:10,x:e.player.x,y:e.player.y-125});
 e.setAim(target.x,target.y);
 const original=e.lineClear.bind(e);
 let rayCount=0;
 e.lineClear=(...args)=>{rayCount++;return original(...args);};
 e.setInput(0,0,true);tickDungeon(e,1/60);e.setInput(0,0,false);
 assert.equal(e.bullets.filter(b=>b.active&&b.kind==='pellet').length,5);
 assert.equal(rayCount,0);
 tickDungeon(e,.22);
 assert.ok(target.hp<12,'removing the unused query must not change actual projectile hits');
});
