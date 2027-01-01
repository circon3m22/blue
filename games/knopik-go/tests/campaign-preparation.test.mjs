import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AdventureEngine,canPrepareAfterDefeat,ADVENTURE_STEP} from '../app/adventure-engine.ts';
import {LAB_MATERIALS,LAB_SOURCES,labRecipe} from '../app/laboratory-engine.ts';
import {dungeonGame,quietEvents} from './helpers/dungeon-fixtures.mjs';
const {CampaignPreparation,DefeatPreparationPanel}=await import('../app/campaign-preparation.tsx');
const {DungeonCampaignMenu}=await import('../app/dungeon-menu.tsx');
const {DistrictMap,DistrictIngredientLegend,DISTRICT_INGREDIENT_SYMBOLS}=await import('../app/neighborhood-map-art.tsx');
const h=React.createElement;
const {defaultLaboratory,labSourceStatus,labSourceRemainingMs,LAB_RESPAWN_MS,canHarvest,harvestLaboratory,canBuyLabDrink}=await import('../app/laboratory-engine.ts');
const {NeighborhoodEngine}=await import('../app/neighborhood-engine.ts');
const {labSourceStatusText}=await import('../app/laboratory-source-status.tsx');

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

test('optional preparation appears for every legitimate next campaign route and reflects actual recipe/stock/buy readiness',()=>{
 const laboratory=defaultLaboratory();const stock={healCount:2,surgeCount:1,shieldCount:0,shieldReady:true,laboratory,walletCoins:300};
 for(const completed of [0,1,2,25,34,35]){
  const e=new AdventureEngine(completed?3:2,quietEvents,{completedLevel:completed});const html=renderToStaticMarkup(h(DungeonCampaignMenu,{view:e.view(),zone:1,onZone(){},onLevel(){},onClose(){},preparation:stock}));
  assert.equal(html.includes(`aria-label="Припасы перед уровнем ${completed+1}"`),completed>=1&&completed<35);if(completed>=1&&completed<35)assert.match(html,new RegExp(`data-route-state="next" data-level="${completed+1}"`));
 }
 const previous=structuredClone(stock);const html=renderToStaticMarkup(h(CampaignPreparation,{stock,level:2}));
 for(const id of ['zhivchik','heal','pepsi']){assert.ok(html.includes(`data-preparation-recipe="${id}"`));const r=labRecipe(id);for(const [k,n] of Object.entries(r.cost)){assert.ok(html.includes(LAB_MATERIALS[k].name));assert.ok(html.includes(`aria-label="0 из ${n}"`));}if(r.requires)assert.ok(html.includes(`Сначала: ${labRecipe(r.requires).name}`));}
 assert.match(html,/aria-label="В запасе 2 из 3"/);assert.match(html,/aria-label="В запасе 1 из 25"/);assert.match(html,/aria-label="В запасе 0 из 3"/);assert.match(html,/Активен/);assert.match(html,/Возвращайся через люк/);assert.match(html,/без рецепта/);assert.match(html,/Можно купить/);assert.match(html,/Не хватает активных KC/);assert.doesNotMatch(html,/пополнять запас в баре/);assert.deepEqual(stock,previous);
 const full=renderToStaticMarkup(h(CampaignPreparation,{stock:{...stock,healCount:3,shieldCount:3,surgeCount:25},level:35}));assert.equal((full.match(/Запас полон/g)||[]).length,6);assert.doesNotMatch(full,/data-buy-ready="true"/);
 const defeat=renderToStaticMarkup(h(DefeatPreparationPanel,{stock,level:35,onBack(){},onHome(){}}));assert.match(defeat,/Подготовка после поражения/);assert.match(defeat,/К поражению/);assert.match(defeat,/В квартиру/);assert.match(defeat,/Припасы перед уровнем 35/);assert.deepEqual(stock,previous);
});

test('map legend uses real ingredient sources and matching high-visibility marker symbols without moving world coordinates',()=>{
 const legend=renderToStaticMarkup(h(DistrictIngredientLegend,{progress:defaultLaboratory()}));
 for(const source of LAB_SOURCES){assert.ok(legend.includes(LAB_MATERIALS[source.material].name));assert.ok(legend.includes(DISTRICT_INGREDIENT_SYMBOLS[source.material]));assert.ok(legend.includes(`data-lab-source="${source.id}"`));assert.ok(legend.includes(`Готово · +${source.amount}`));}
 for(const sector of ['all','west','east']){const html=renderToStaticMarkup(h(DistrictMap,{night:false,sector,goal:null,player:{x:410,y:655}}));for(const source of LAB_SOURCES){assert.ok(html.includes(`data-map-ingredient="${source.id}" transform="translate(${source.x} ${source.y}) scale(${sector==='all'?3.6:2.6})"`));assert.ok(html.includes(`>${DISTRICT_INGREDIENT_SYMBOLS[source.material]}</text>`));}assert.ok(html.includes('data-map-player'));}
});


test('readiness and original gather gate agree at exact cooldown/cap; display never mutates inventory or grants',()=>{
 const now=1000000;let p=defaultLaboratory();for(const source of LAB_SOURCES){const id=source.id,material=source.material;
  const original=structuredClone(p);let st=labSourceStatus(p,id,now);assert.equal(st.state,'ready');assert.equal(st.amount,source.amount);assert.equal(canHarvest(p,id,now),true);assert.equal(labSourceRemainingMs(p,id,now),0);assert.deepEqual(p,original);
  const n=harvestLaboratory(p,id,now);assert.equal(n.materials[material],source.amount);assert.equal(n.harvested[id],now);assert.equal(harvestLaboratory(n,id,now),null);assert.equal(labSourceStatus(n,id,now).state,'cooldown');assert.equal(labSourceStatusText(labSourceStatus(n,id,now)),'Через 3:00');
  assert.equal(canHarvest(n,id,now+LAB_RESPAWN_MS-1),false);assert.equal(labSourceStatusText(labSourceStatus(n,id,now+LAB_RESPAWN_MS-1)),'Через 0:01');assert.equal(canHarvest(n,id,now+LAB_RESPAWN_MS),true);assert.equal(labSourceStatus(n,id,now+LAB_RESPAWN_MS).state,'ready');
  const near={...p,materials:{...p.materials,[material]:98}};assert.equal(labSourceStatus(near,id,now).amount,1);const full=harvestLaboratory(near,id,now);assert.equal(full.materials[material],99);assert.equal(labSourceStatus(full,id,now+LAB_RESPAWN_MS).state,'full');assert.equal(canHarvest(full,id,now+LAB_RESPAWN_MS),false);assert.equal(harvestLaboratory(full,id,now+LAB_RESPAWN_MS),null);
 }
 // Compare the unchanged authoritative formula exhaustively around cooldown and inventory boundaries.
 for(const source of LAB_SOURCES)for(const owned of [0,1,98,99])for(const harvested of [undefined,now-180000,now,now+300000])for(const delta of [-1,0,1,179999,180000,180001,400000]){
  const q={...p,materials:{...p.materials,[source.material]:owned},harvested:harvested===undefined?{}:{[source.id]:harvested}},t=now+delta;
  assert.equal(canHarvest(q,source.id,t),owned<99&&t-(harvested??-LAB_RESPAWN_MS)>=LAB_RESPAWN_MS);
 }
 for(const id of ['zhivchik','heal','pepsi'])assert.equal(canBuyLabDrink(p,id),true);assert.deepEqual(p,defaultLaboratory());
});

test('near-depleted notice is read-only and preserves normal action availability and actual gathering gate',()=>{
 const source=LAB_SOURCES.find(s=>s.id==='linden-leaves'),t=1000000;let now=t,lab=harvestLaboratory(defaultLaboratory(),source.id,t),gathers=0;const e=new NeighborhoodEngine({}, {change(){},progress(){},home(){},run(){},sound(){},canHarvest:id=>canHarvest(lab,id,now),gather:id=>{const next=harvestLaboratory(lab,id,now);if(!next)return false;lab=next;gathers++;return true;}});
 e.player.x=source.x;e.player.y=source.y;const previous=structuredClone(lab);assert.equal(e.view().unavailableSource,source.id);assert.equal(e.view().interaction,'');assert.equal(e.interact(),false);assert.equal(gathers,0);assert.deepEqual(lab,previous);
 now+=LAB_RESPAWN_MS;assert.equal(e.view().unavailableSource,null);assert.equal(e.view().point,source.id);assert.equal(e.interact(),true);assert.equal(gathers,0);for(let i=0;i<200;i++)e.advance(1/60);assert.equal(gathers,1);assert.equal(lab.materials.leaf,6);assert.equal(e.interact(),false);assert.equal(gathers,1);
});
