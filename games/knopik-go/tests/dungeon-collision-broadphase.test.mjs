import assert from 'node:assert/strict';
import test from 'node:test';
import { AdventureEngine } from '../app/adventure-engine.ts';
import { WorldCollisionIndex } from '../app/world-collision-index.ts';
import { CoopEngine } from '../app/coop-engine.ts';
import { dungeonGame, quietEvents } from './helpers/dungeon-fixtures.mjs';

const EPS=1e-7;
const inside=(x,y,r)=>x>=r.x-EPS&&x<=r.x+r.w+EPS&&y>=r.y-EPS&&y<=r.y+r.h+EPS;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function overlap(x,y,r,box){
  const limit=r-EPS;
  if(limit<=0||x<=box.x-limit||x>=box.x+box.w+limit||y<=box.y-limit||y>=box.y+box.h+limit)return false;
  const dx=x-clamp(x,box.x,box.x+box.w),dy=y-clamp(y,box.y,box.y+box.h);
  return dx*dx+dy*dy<limit*limit;
}
// A separate, flat, unindexed description of the same collision rules.
function brute(e,x,y,r){
  if(![x,y,r].every(Number.isFinite)||r<0)return false;
  const d=e.levelData;
  if(!d.floors.some(f=>x-r>=f.x-EPS&&x+r<=f.x+f.w+EPS&&y-r>=f.y-EPS&&y+r<=f.y+f.h+EPS)){
    for(let i=0;i<8;i++){
      const dx=Math.cos(i*Math.PI/4)*r,dy=Math.sin(i*Math.PI/4)*r;
      if(!d.floors.some(f=>inside(x+dx,y+dy,f)))return false;
    }
  }
  if(d.solids.some((s,i)=>!e.dungeon.destroyed[i]&&overlap(x,y,r,s)))return false;
  if(d.gates.some((g,i)=>overlap(x,y,r,g)&&!e.gateOpen(i)))return false;
  if(e.barrels.some(b=>b.active&&(b.x-x)**2+(b.y-y)**2<(r+12)**2))return false;
  if(e.chests.some(c=>overlap(x,y,r,{x:c.x-24,y:c.y-14,w:48,h:28})))return false;
  if(d.tasks.some((t,i)=>!((t.kind==='key'||t.kind==='charge')&&e.dungeon.tasks[i].done)&&overlap(x,y,r,{x:t.x-21,y:t.y-16,w:42,h:25})))return false;
  return !overlap(x,y,r,{x:d.exit.x-45,y:d.exit.y-12,w:90,h:22});
}
const radii=[0,2,3,13,35,63.99999,64,64.00001,81];
const taskRect=t=>({x:t.x-21,y:t.y-16,w:42,h:25});
function probe(e,points){
  let count=0;
  for(const [x,y,r] of points){
    const indexed=e.canStand(x,y,r),flat=brute(e,x,y,r);
    if(indexed!==flat)assert.equal(indexed,flat,JSON.stringify({name:e.levelData.name,x,y,r}));
    count++;
  }
  return count;
}
function edgePoints(rectangles){
  return rectangles.flatMap(r=>radii.flatMap(q=>[-1e-6,0,1e-6].flatMap(d=>[
    [r.x-q+d,r.y+r.h/2,q],[r.x+r.w+q+d,r.y+r.h/2,q],
    [r.x+r.w/2,r.y-q+d,q],[r.x+r.w/2,r.y+r.h+q+d,q],
    [r.x-q*.7+d,r.y-q*.7-d,q]
  ])));
}
function samples(e,seed){
 const d=e.levelData;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const points=edgePoints([...d.gates,...d.tasks.map(taskRect),...d.floors]);
 for(let i=0;i<500;i++){
   const x=d.bounds.x+rand()*d.bounds.w,y=rand()*d.height;
   const radius=radii[i%radii.length];
   points.push([x,y,radius],[Math.round(x/192)*192+EPS,y,radius],[x,Math.round(y/192)*192-EPS,radius]);
 }
 return points;
}
test('exact collision agrees at cell seams across all story levels and seeded Abyss floors',()=>{
 let compared=0;
 for(let id=1;id<=35;id++){
   const e=dungeonGame(id);
   const p=samples(e,17+id);
   compared+=probe(e,p);
   // The already-built index is reused while gates, covers and removable task
   // footprints change. Their live state must not be baked into the index.
   e.cleared.fill(true);
   e.dungeon.tasks.forEach(t=>{t.done=true;});
   e.levelData.solids.forEach((s,i)=>{if(s.breakable)e.dungeon.destroyed[i]=true;});
   compared+=probe(e,p);
 }
 for(const floor of [1,5,11,26,65]){
   const e=new AdventureEngine(3,quietEvents,{completedLevel:25,endlessProgress:{
     bestFloor:floor-1,floorsCleared:floor-1,runs:1,expedition:{seed:17171,floor,hp:3,perk:'none'}
   }});
   assert.ok(e.startEndless());
   compared+=probe(e,samples(e,77+floor));
 }
 assert.ok(compared>180000,compared);
});
test('neighbor cells retain gate and task shapes at the full indexed radius',()=>{
 const gate={x:192,y:-12,w:12,h:24}, task={x:-20,y:190};
 const grid=new WorldCollisionIndex([{x:-400,y:-400,w:800,h:800}],[],[gate],[task]);
 assert.equal(grid.at(128,0)?.gates[0]?.rect,gate);
 assert.deepEqual(grid.at(-20,126)?.tasks,[{index:0,rect:{x:-41,y:174,w:42,h:25}}]);
 assert.deepEqual(grid.at(-400,-400)?.tasks,[]);
});
test('co-op collision uses current completion after authoritative snapshots without changing geometry',()=>{
 const host=new CoopEngine(123),guest=new CoopEngine(123);
 const gate=host.levelData.gates[0],x=gate.x+gate.w/2,y=gate.y+gate.h/2;
 const p=[...edgePoints(host.levelData.gates),[x,y,13]];
 assert.equal(host.canStand(x,y),false);
 probe(guest,p);
 host.cleared[gate.from]=true;
 host.dungeon.tasks.forEach(t=>{t.done=true;});
 assert.equal(host.canStand(x,y),true);
 guest.applySnapshot(host.snapshot());
 assert.equal(guest.canStand(x,y),true);
 assert.equal(probe(guest,p),p.length);
 host.cleared.fill(false);
 host.dungeon.tasks.forEach(t=>{t.done=false;});
 guest.applySnapshot(host.snapshot());
 assert.equal(guest.canStand(x,y),false);
 assert.equal(probe(guest,p),p.length);
});
