import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AdventureEngine,canPrepareAfterDefeat,ADVENTURE_STEP} from '../app/adventure-engine.ts';
import {LAB_MATERIALS,LAB_SOURCES,labRecipe} from '../app/laboratory-engine.ts';
import {dungeonGame,quietEvents} from './helpers/dungeon-fixtures.mjs';
const {CampaignPreparation}=await import('../app/campaign-preparation.tsx');
const {DungeonCampaignMenu}=await import('../app/dungeon-menu.tsx');
const {DistrictMap,DistrictIngredientLegend,DISTRICT_INGREDIENT_SYMBOLS}=await import('../app/neighborhood-map-art.tsx');
const h=React.createElement;

test('safe post-prologue defeat return never settles unpaid loot or calls death twice, and retry retains all chest rolls across apartment/street remount',()=>{
 let wallet=100,vault=20,death=0,rolls=0,paid=0,loot=0,progress=0,ingredients=0;
 const session={pending:null};
 const events={...quietEvents,death:()=>{death++;const n=wallet;wallet=0;return n;},collect:n=>{paid+=n;wallet+=n;},aura:()=>loot++,lootBuff:()=>{loot++;return true;},laboratoryChest:()=>ingredients++,levelComplete:()=>progress++,checkpoint:()=>progress++};
 const e=dungeonGame(2,{campaignRetry:session,random:()=>{rolls++;return .2;}},events);
 // Isolated engine fixture: a legitimate claimed chest and a distinct unpaid active drop.
 const claimed=e.chests[0];e.cleared[0]=true;e.player.x=claimed.x;e.player.y=claimed.y+30;assert.equal(e.openChest(),true);e.collectChestDrop(claimed);assert.equal(claimed.drop.claimed,true);
 const unpaid=e.chests[1];unpaid.opened=true;unpaid.openedAt=e.time;unpaid.drop.active=true;unpaid.drop.claimed=false;
 e.coins[0].active=true;e.coins[0].x=e.player.x+200;e.coins[0].y=e.player.y;
 const former={paid,loot,progress,ingredients,rolls};assert.equal(canPrepareAfterDefeat(e.view()),false);assert.equal(e.leaveDefeatedCampaign(),false);
 e.player.hp=1;e.invincible=0;e.hurt();assert.equal(e.phase,'dead');assert.equal(death,1);assert.equal(wallet,0);assert.equal(canPrepareAfterDefeat(e.view()),true);
 const previous=structuredClone(e.chests);assert.equal(e.leaveDefeatedCampaign(),true);assert.equal(e.leaveDefeatedCampaign(),false);assert.equal(e.area,'apartment');assert.equal(e.phase,'playing');assert.equal(e.completedLevel,1);assert.equal(e.checkpoint,3);assert.equal(e.player.hp,3);assert.equal(e.chests.length,0);assert.equal(e.coins.some(c=>c.active),false);assert.deepEqual({paid,loot,progress,ingredients,rolls},former);assert.equal(wallet,0);assert.equal(vault,20);assert.equal(death,1);
 assert.equal(session.pending.level,2);assert.deepEqual(session.pending.chests,previous);assert.equal(e.selectLevel(1),false);
 // New engine instance when the player returns from the street, shared only in-memory session.
 const home=new AdventureEngine(3,events,{campaignRetry:session,completedLevel:1,random:()=>{rolls++;return .9;}});home.enterHomeFromStreet();assert.equal(home.selectLevel(3),false);assert.equal(home.selectLevel(2),true);assert.equal(home.phase,'playing');assert.equal(home.chests[0].drop.claimed,true);assert.equal(home.chests[1].drop.active,true);assert.deepEqual(home.chests.map(c=>c.loot),previous.map(c=>c.loot));assert.equal(rolls,former.rolls);assert.equal(session.pending,null);assert.ok(home.chests[0].openedAt<=home.time);
 home.cleared[0]=true;home.player.x=home.chests[0].x;home.player.y=home.chests[0].y+30;assert.equal(home.openChest(),false);assert.deepEqual({paid,loot,progress,ingredients,rolls},former);assert.equal(wallet,0);assert.equal(death,1);
 // The ordinary native retry still preserves the exact same rolls.
 home.player.hp=1;home.invincible=0;home.hurt();assert.equal(death,2);home.restart();assert.deepEqual(home.chests.map(c=>c.loot),previous.map(c=>c.loot));assert.equal(home.chests[0].drop.claimed,true);assert.equal(home.chests[1].drop.active,true);assert.equal(home.player.hp,3);assert.equal(rolls,former.rolls);
});

test('defeat preparation is not available in the prologue, completed/replay routes, arcade, abyss, or while paused/won',()=>{
 const first=new AdventureEngine(2,quietEvents);first.phase='dead';assert.equal(first.leaveDefeatedCampaign(),false);first.restart();assert.equal(first.area,'sewer');assert.equal(first.player.hp,3);
 const story=dungeonGame(2);for(const phase of ['playing','paused','won','levels','homecoming']){story.phase=phase;assert.equal(story.leaveDefeatedCampaign(),false);}
 story.phase='dead';story.completedLevel=2;assert.equal(story.leaveDefeatedCampaign(),false);
 const arcade=new AdventureEngine(3,quietEvents,{completedLevel:1});arcade.phase='levels';assert.equal(arcade.startArcade(),true);arcade.phase='dead';assert.equal(arcade.leaveDefeatedCampaign(),false);
 const abyss=new AdventureEngine(3,quietEvents,{completedLevel:25});assert.equal(abyss.startEndless(true),true);abyss.phase='dead';assert.equal(abyss.leaveDefeatedCampaign(),false);
});

test('optional preparation appears only for the actual second-level route and reflects exact existing recipes and stock',()=>{
 const stock={healCount:2,surgeCount:1,shieldCount:0,shieldReady:true};
 for(const completed of [0,1,2,25,35]){
  const e=new AdventureEngine(completed?3:2,quietEvents,{completedLevel:completed});const html=renderToStaticMarkup(h(DungeonCampaignMenu,{view:e.view(),zone:1,onZone(){},onLevel(){},onClose(){},preparation:stock}));
  assert.equal(html.includes('aria-label="Подготовка ко второму уровню"'),completed===1);if(completed===1)assert.match(html,/data-route-state="next" data-level="2"/);
 }
 const html=renderToStaticMarkup(h(CampaignPreparation,{stock}));
 for(const id of ['zhivchik','heal','pepsi']){assert.ok(html.includes(`data-preparation-recipe="${id}"`));const r=labRecipe(id);for(const [k,n] of Object.entries(r.cost))assert.ok(html.includes(`${n} × ${LAB_MATERIALS[k].name}`));if(r.requires)assert.ok(html.includes(`Сначала: ${labRecipe(r.requires).name}`));}
 assert.match(html,/aria-label="В запасе 2"/);assert.match(html,/aria-label="В запасе 1"/);assert.match(html,/aria-label="В запасе 0"/);assert.match(html,/Активен/);assert.match(html,/Возвращайся через люк/);
});

test('map legend uses real ingredient sources and matching high-visibility marker symbols without moving world coordinates',()=>{
 const legend=renderToStaticMarkup(h(DistrictIngredientLegend));
 for(const source of LAB_SOURCES){assert.ok(legend.includes(LAB_MATERIALS[source.material].name));assert.ok(legend.includes(DISTRICT_INGREDIENT_SYMBOLS[source.material]));}
 for(const sector of ['all','west','east']){const html=renderToStaticMarkup(h(DistrictMap,{night:false,sector,goal:null,player:{x:410,y:655}}));for(const source of LAB_SOURCES){assert.ok(html.includes(`data-map-ingredient="${source.id}" transform="translate(${source.x} ${source.y}) scale(${sector==='all'?3.6:2.6})"`));assert.ok(html.includes(`>${DISTRICT_INGREDIENT_SYMBOLS[source.material]}</text>`));}assert.ok(html.includes('data-map-player'));}
});
