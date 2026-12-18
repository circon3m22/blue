import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {districtAt,districts,terrainAt,moveOnIsland,localDiscovery,discoveries,routes,roadAt,landAt,unlocked,routeOpen} from '../island/world-geo.mjs';
const manifest=JSON.parse(fs.readFileSync(new URL('../docs/campaign-route.json',import.meta.url)));
const entry={hud:{chapter:'arrival'}},done={hud:{chapter:'free_roam',done:true}};
test('named places and every story entry, exit, berth and transport checkpoint are on navigable ground',()=>{
 for(const d of manifest.island.districts){
  assert.equal(districtAt(...d.anchor),d.id);
  assert.notEqual(terrainAt(...d.anchor,entry),'water',d.id);
 }
 for(const p of [...manifest.chapters.flatMap(c=>[c.entry,c.exit,...(c.approaches??[]).map(b=>b.anchor)]).filter(Boolean),manifest.island.cityExitAnchor,[4590,1110],[4900,1880],[4975,2020],[5290,3300],[5485,3880],[5120,3950],[3950,1210],[1480,3190]])
  assert.notEqual(terrainAt(...p,entry),'water',JSON.stringify(p));
});
test('route continuity: traverse each path in both directions in sub-frame-sized character steps',()=>{
 for(const r of routes)for(const pts of [r.pts,[...r.pts].reverse()]){
  let [x,y]=pts[0];
  for(const [tx,ty] of pts.slice(1)){
   while(Math.hypot(tx-x,ty-y)>.01){
    const dx=tx-x,dy=ty-y,n=Math.min(1,7/Math.hypot(dx,dy));
    const q=moveOnIsland(x,y,dx*n,dy*n,r.requiresNote?{...entry,notes:new Set([r.requiresNote])}:r.gate?done:entry);
    assert.ok(Math.hypot(q.x-x,q.y-y)>.0001,r.id+' stalled');
    x=q.x;y=q.y;
   }
  }
 }
});
test('story repairs unlock physical routes, not just map labels; lagoon cannot be walked before repair',()=>{
 const cut=routes.find(r=>r.id==='lagoon-cut');
 const p=cut.pts.find(([x,y])=>!landAt(x,y));assert(p);
 assert.equal(terrainAt(...p,entry),'water');assert.equal(roadAt(...p,done)?.id,cut.id);
 for(const [chapter,expected] of [['arrival',0],['dry_channel',0],['lighthouse_sled',1],['lights_out',2],['return_ticket',3],['free_roam',3]]){
  assert.equal(routes.filter(r=>r.gate&&unlocked(r.gate,{hud:{chapter}})).length,expected);
 }
 const from={x:2500,y:4200};const to=moveOnIsland(from.x,from.y,0,500,entry);assert.ok(to.y<4700);
});
test('every side discovery is walkable and the last ticket is not available before the ending',()=>{
 for(const d of discoveries){
  assert.notEqual(terrainAt(d.x,d.y,done),'water',d.id);assert.equal(localDiscovery(d.x,d.y,done)?.id,d.id);
  if(d.gate)assert.equal(localDiscovery(d.x,d.y,entry),null);
 }
 assert.equal(localDiscovery(0,0,done),null);
});
import {fieldNoteHint,stepFieldNotes,fieldNoteEntries,fieldVisual,FIELD_NOTE_COUNT,nestingCount} from '../island/world-fieldnotes.mjs';
import {solidAt} from '../island/world-geo.mjs';
test('each district has a distinct hands-on field note with reachable targets, timing cues and a persistent reward',()=>{
 const s={player:{},notes:new Set(),time:0,hud:done.hud,say(){},saves:0,save(){this.saves++;}};
 const actions={door:[0,1],bench:[2,0,1],rungs:[0,1],wheel:[0,1],cairn:[0,2,1],shadows:[1],waves:[0],thread:[0,1],rookery:[0],ticket:[0,1]};
 assert.deepEqual(new Set(discoveries.map(d=>districtAt(d.x,d.y))),new Set(districts.map(d=>d.id)));
 for(const d of discoveries){
  const origin=s.time; s.player={x:d.x,y:d.y};
  assert.ok(fieldNoteHint(s).includes(d.title)); stepFieldNotes(s,{},true);assert(!s.notes.has(d.id));
  for(const [j,n] of actions[d.id].entries()){
   const v=fieldVisual(s,d);assert.equal(v.active,n,d.id);
   s.player=v.points[n];assert.notEqual(terrainAt(s.player.x,s.player.y,s),'water',d.id);assert(!solidAt(s.player.x,s.player.y),d.id+' landmark is blocked');
   if(d.id==='rookery'){stepFieldNotes(s,{},false);s.time+=3.1;}
   const timing=d.id==='waves'||d.id==='shadows'||d.id==='wheel'&&j===1;
   if(timing){s.time=origin+.04;stepFieldNotes(s,{},true);assert(!s.notes.has(d.id));s.time=origin+(d.id==='waves'?4.12:d.id==='shadows'?1.5:.57);}
   stepFieldNotes(s,{},true);
  }
  assert(s.notes.has(d.id),d.id);assert.equal(fieldVisual(s,d),null);s.time+=10;
 }
 assert.equal(s.saves,FIELD_NOTE_COUNT);assert.equal(fieldNoteEntries(s.notes).length,FIELD_NOTE_COUNT);
});

test('the optional pontoon repair opens real walkable water but no story gates; outcome survives re-entry',()=>{
 const r=routes.find(r=>r.id==='thread-crossing'),s={hud:entry.hud,player:{x:2330,y:3125},time:0,notes:new Set(),say(){},save(){}};
 const p=r.pts.find(pt=>!landAt(...pt));assert.ok(p);
 assert.equal(terrainAt(...p,s),'water');assert.equal(routeOpen(r,s),false);
 stepFieldNotes(s,{},true);s.player={x:2358,y:3117};stepFieldNotes(s,{},true);assert.equal(routeOpen(r,s),false,'cannot skip releasing the stop');
 for(const point of [[2300,3133],[2358,3117]]){s.player={x:point[0],y:point[1]};stepFieldNotes(s,{},true);}
 const reloaded={hud:entry.hud,notes:new Set([...s.notes])};
 assert.equal(terrainAt(...p,reloaded),'bridge');assert.equal(routeOpen(routes.find(v=>v.id==='lagoon-cut'),reloaded),false);
});
test('bird blind requires staying still nearby, resets when leaving, and never requires a timed button',()=>{
 const s={hud:entry.hud,notes:new Set(),player:{x:3830,y:945},time:0,moving:false,say(){},save(){}};
 stepFieldNotes(s,{},true);s.player={x:3816,y:956};stepFieldNotes(s,{},false);s.time=2.2;
 assert.equal(nestingCount(s),2);s.player.x+=45;stepFieldNotes(s,{},false);assert.equal(nestingCount(s),0);
 s.player.x-=45;s.moving=true;s.time=20;stepFieldNotes(s,{},true);assert(!s.notes.has('rookery'));
 s.moving=false;stepFieldNotes(s,{},false);s.time=80;assert.equal(nestingCount(s),3);
 stepFieldNotes(s,{},true);assert(s.notes.has('rookery'));
 assert.equal(nestingCount({notes:new Set(['rookery'])}),3);
});
