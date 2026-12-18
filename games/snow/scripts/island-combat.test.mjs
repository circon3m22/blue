import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({entryPoints:[fileURLToPath(new URL('../island/combat.ts',import.meta.url))],bundle:true,format:'esm',platform:'node',write:false});
const {createCombat,stepCombat,combatView,combatSave,selectSkill,resetSkills,setAssist,drawCombat}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
// Rendering now caches real sprite canvases. Count their pixel paints separately
// from on-world draws in the existing encounter/telegraph recording context.
let paintedArt=0;
globalThis.document={createElement(type){
 assert.equal(type,'canvas');
 const context={fillRect(){paintedArt++;},translate(){},save(){},restore(){},scale(){}};
 return {width:0,height:0,getContext:()=>context};
}};

function arena(encounter=null, extra={}) {
 const c=createCombat(),p={x:1000,y:1000};let falls=0;
 const k={player:p,dx:1,dy:0,facing:{x:1,y:0},dt:1/120,time:0,attack:false,roll:false,pulse:false,encounter,milestones:3,
  say(){},save(){},warp(x,y){p.x=x;p.y=y},respawn(){falls++},move(dx,dy){Object.assign(p,k.worldMove(p.x,p.y,dx,dy));},
  worldMove:(x,y,dx,dy)=>({x:x+dx,y:y+dy}),...extra};
 const step=(n=1,keys={})=>{for(let i=0;i<n;i++){k.time+=k.dt;Object.assign(k,{attack:false,roll:false,pulse:false},i===0?keys:{});stepCombat(c,k);}};
 step();
 return {c,k,p,step,get falls(){return falls;}};
}
test('three story marks, no duplicates, gated branches and free respec',()=>{
 const a=arena(null,{milestones:1});const {c,k,step}=a;
 assert(!selectSkill(c,'clearNote'));assert(!selectSkill(c,'absent'));assert(selectSkill(c,'widePulse'));
 assert(!selectSkill(c,'widePulse'));assert(!selectSkill(c,'clearNote'));
 k.milestones=2;step();assert(selectSkill(c,'clearNote'));assert(!selectSkill(c,'trailSense'));
 k.milestones=3;step();assert(selectSkill(c,'trailSense'));assert.equal(combatView(c).points,0);
 const b=createCombat(combatSave(c));assert.deepEqual(new Set(b.learned),new Set(c.learned));assert.equal(b.hp,3);
 assert.deepEqual(createCombat({skills:['clearNote','afterStep','unlisted','trailSense','trailSense']}).learned,['trailSense']);
 assert(resetSkills(c));assert(!resetSkills(c));assert.equal(combatView(c).points,3);
});
test('input, time and physics independent of 30, 60 and 120 fps',()=>{
 function run(hz){const {c,k,p}=arena('drift_crab');k.dt=1/hz;
  for(let i=0;i<hz*5;i++){k.time=i/hz;k.roll=i===hz;k.pulse=i===3*hz;stepCombat(c,k);}
  return [c.hp,c.ticks,c.dodgeCd,c.echoCd,p.x,p.y,c.enemies.map(e=>[e.x,e.y,e.phase,e.left])];}
 const a=run(120);for(const hz of [30,60])assert.deepEqual(run(hz),a);
});
test('roll i-frames only from tick 7 through 37, blocked in deep water',()=>{
 for(const [age,safe] of [[6,false],[7,true],[36,true],[37,true],[38,false]]){
  const a=arena();a.step(1,{roll:true});a.step(age-1);assert.equal(combatView(a.c).invulnerable,safe,age);
 }
 const wet=arena(null,{deepWater:true});wet.step(1,{roll:true});assert.equal(wet.c.action,null);
 const a=arena();a.step(1,{roll:true});a.step(54);assert.equal(a.c.action,null);assert(a.c.dodgeCd>0);
});
test('locked pulse inflicts no damage; learned radius and cooldown work',()=>{
 const a=arena('sluice_crab',{milestones:0});let foe=a.c.enemies[0];foe.x=a.p.x+30;foe.y=a.p.y;
 a.step(1,{pulse:true});assert.equal(a.c.action,null);
 a.k.milestones=3;a.step();assert(selectSkill(a.c,'widePulse'));assert(selectSkill(a.c,'clearNote'));
 foe.x=a.p.x+98;foe.phase='wind';foe.left=120;foe.span=120;
 const hp=foe.hp;a.step(1,{pulse:true});a.step(23);assert.equal(foe.hp,hp);assert.equal(foe.phase,'stun');assert.equal(a.c.echoCd,384-23);
 a.step(54);assert.notEqual(foe.phase,'stun');
});
test('paw single hit; not through a wall or backward; shell blocking shows a reason',()=>{
 const a=arena('drift_crab');let e=a.c.enemies[0];const plant=(x)=>{e.phase='rest';e.span=e.left=148;e.x=a.p.x+x;e.y=a.p.y};
 plant(-18);a.step(47,{attack:true});assert.equal(e.hp,2);
 plant(18);a.k.worldMove=(x,y,dx,dy)=>({x:Math.min(x+dx,a.p.x+6),y:y+dy});a.step(47,{attack:true});assert.equal(e.hp,2);
 a.k.worldMove=(x,y,dx,dy)=>({x:x+dx,y:y+dy});plant(18);a.step(20,{attack:true});assert.equal(e.hp,2);a.step();assert.equal(e.hp,0);assert(combatView(a.c).cleared);
 const b=arena('bridge_crew'),shield=b.c.enemies.find(e=>e.kind==='bulwark');shield.x=b.p.x+20;shield.y=b.p.y;shield.vx=-1;shield.vy=0;shield.phase='wind';shield.left=100;b.c.enemies[0].x+=150;b.step(21,{attack:true});assert.equal(shield.hp,6);assert.match(combatView(b.c).prompt,/Щит/);
});
test('0 HP returns through one checkpoint callback; duplicate hits blocked',()=>{
 const a=arena('drift_crab'), e=a.c.enemies[0];
 function strike(){e.phase='strike';e.left=e.span=10;e.hit=false;e.x=a.p.x;e.y=a.p.y;e.vx=0;e.vy=0;a.step();}
 strike();assert.equal(a.c.hp,2);strike();assert.equal(a.c.hp,2);
 a.c.safe=0;strike();assert.equal(a.c.hp,1);a.c.safe=0;strike();assert.equal(a.falls,1);assert.equal(a.c.hp,3);assert.equal(a.c.encounter,null);
});
test('all six silhouettes available and draw side-effect free in every phase',()=>{
 let n=0,stamps=0;const g=new Proxy({drawImage(){stamps++;}},{get:(t,p)=>p in t?t[p]:()=>{n++}});
 const roles=new Set();for(const id of ['drift_crab','sluice_crab','bridge_crew','keeper']){
  const a=arena(id);for(const e of a.c.enemies)roles.add(e.kind);
  for(const phase of ['walk','wind','strike','open','rest','stun'])for(const pattern of ['ring','lane']){
   for(const e of a.c.enemies){e.phase=phase;e.pattern=pattern;e.hp-=.01;e.flash=4;e.left=33;e.span=120;}
   const snap=JSON.stringify(a.c);drawCombat(g,a.c,{left:0,top:0,right:2000,bottom:2000,time:0},{});assert.equal(JSON.stringify(a.c),snap);
  }
 }
 assert.equal(roles.size,6);assert(n>300);assert.equal(stamps,72);assert(paintedArt>300);
});
test('keeper yields each phase with starter paw, no skills or damage; final E left to mission',()=>{
 const a=arena('keeper',{milestones:0,hasResonator:true});const {c,k,p}=a;const e=c.enemies[0];const stages=new Set(),patterns=new Set();
 // A headless player uses only legal movement and press edges. Walk to the flank during a lane, the chalk mark during a ring, and close in during the opening.
 for(let i=0;i<120*180&&!c.cleared;i++){
  stages.add(e.stage);if(e.phase==='wind')patterns.add(e.stage+':'+e.pattern);
  const ang=e.phase==='wind'||e.phase==='strike'?(e.pattern==='ring'?e.gap:Math.atan2(e.vy,e.vx)+Math.PI/2):Math.atan2(p.y-e.y,p.x-e.x);
  const r=e.phase==='open'?22:33;
  const dx=e.x+r*Math.cos(ang)-p.x,dy=e.y+r*Math.sin(ang)-p.y,d=Math.hypot(dx,dy);
  if(d>.15)k.move(dx/d*Math.min(d,180/120),dy/d*Math.min(d,180/120));
  const len=Math.hypot(e.x-p.x,e.y-p.y)||1;k.facing={x:(e.x-p.x)/len,y:(e.y-p.y)/len};
  a.step(1,{attack:e.phase==='open'&&c.action===null});
 }
 assert(c.cleared);assert.equal(e.hp,0);assert.equal(a.falls,0);assert.equal(c.hp,3);assert.equal(c.learned.length,0);
 assert.deepEqual([...stages],[0,1,2]);for(const p of ['0:lane','1:ring','2:lane','2:ring'])assert(patterns.has(p));
 k.encounter=null;a.step();assert(!c.cleared);
});
test('assist adds a quarter second to every first warning',()=>{
 for(const id of ['drift_crab','sluice_crab','bridge_crew','keeper']){
  function sample(assist){const a=arena(id);setAssist(a.c,assist);const e=a.c.enemies[0];
    e.x=a.p.x+22;e.y=a.p.y;
    for(let i=0;i<400&&e.phase!=='wind';i++)a.step();assert.equal(e.phase,'wind');return e.span;}
  assert.equal(sample(true)-sample(false),30);
 }
});
test('off-path nests yield to story encounters, never ambush a buggy or respawn for loot',()=>{
 const a=arena(),{c,k,p}=a;Object.assign(p,{x:1075,y:3730});k.riding=true;a.step();assert.equal(c.encounter,null);
 k.riding=false;a.step();assert.equal(c.encounter,'shellPool');assert.equal(c.enemies.length,2);
 k.encounter='keeper';a.step();assert.equal(c.enemies.length,1);assert.equal(c.enemies[0].kind,'warden');
 k.encounter=null;a.step();assert.equal(c.encounter,'shellPool');for(const e of c.enemies)e.hp=0;a.step();assert(c.cleared);
 p.x+=400;a.step();assert.equal(c.encounter,null);p.x-=400;a.step();assert.equal(c.encounter,null);
 assert.equal(combatView(c).points,3);assert.deepEqual(combatSave(c),{skills:[],assist:false});
});
test('a roll absorbs exactly one whole sweep; accurate contact offers a no-talent Keeper counter',()=>{
 function setup(when){
  const a=arena('keeper',{milestones:0,hasResonator:false}),e=a.c.enemies[0];
  Object.assign(e,{x:a.p.x-22,y:a.p.y,vx:1,vy:0,pattern:'lane',phase:'wind',span:132,left:when-1,stage:2});
  a.step(when,{roll:true});return {...a,e};
 }
 const clean=setup(12);
 assert.equal(clean.c.action,'roll');assert.equal(clean.e.phase,'open');assert.equal(clean.e.left,212);
 assert.equal(clean.c.hp,3);assert.equal(clean.e.hp,24);assert.match(combatView(clean.c).prompt,/Точный перекат/);
 const early=setup(7);assert.equal(early.e.phase,'strike');assert.equal(early.e.hit,true);
 early.step(33);assert.equal(early.c.hp,3,'a long sweep may not hit again after the roll ended');
 assert.equal(early.e.phase,'strike');assert.notEqual(early.e.phase,'open');
 const late=setup(6);assert.equal(late.c.hp,2);assert.equal(late.e.phase,'strike');
});
test('clean roll must actually cross the contact; walking into paint or rolling safely outside cannot open a Keeper',()=>{
 for(const y of [0,20]){
  const a=arena('keeper'),e=a.c.enemies[0];
  Object.assign(e,{x:a.p.x-20,y:a.p.y+y,vx:1,vy:0,phase:'wind',left:11,span:132,stage:2});
  a.step(12,y?{roll:true}:{});assert.equal(e.phase,'strike');assert.equal(a.c.hp,y?3:2);
 }
 const ring=arena('keeper'),e=ring.c.enemies[0];
 Object.assign(e,{x:ring.p.x-46,y:ring.p.y,vx:1,vy:0,gap:Math.PI,phase:'strike',pattern:'ring',span:44,left:44});
 ring.k.dx=-1;ring.step(1,{roll:true});ring.step(22);
 assert.equal(ring.c.hp,3);assert.equal(e.phase,'open');assert.equal(e.hp,24);
});
test('paired encounters can be solved tactically: bait a charge, expose both, no free damage',()=>{
 for(const [id,kind] of [['bridge_crew','bulwark'],['sluice_crab','weaver']]){
  const a=arena(id),[charger,partner]=a.c.enemies;
  Object.assign(charger,{x:a.p.x-44,y:a.p.y,vx:1,vy:0,phase:'wind',left:2,span:100});
  Object.assign(partner,{x:a.p.x-18,y:a.p.y,vx:-1,vy:0,phase:'rest',left:100,span:100});
  a.step(12);assert.equal(partner.kind,kind);assert.equal(charger.phase,'stun');assert.equal(partner.phase,'stun');
  assert.equal(partner.hp,partner.max);assert.equal(charger.hp,charger.max);assert.equal(a.c.hp,3);
  assert.equal(a.c.action,null);assert(a.c.fx.some(f=>f.kind==='counter'));
  a.k.facing={x:-1,y:0};a.step(21,{attack:true});assert.equal(partner.hp,partner.max-2);
 }
});
test('teammates across a ledge or behind an already departing charge do not cause a free stagger',()=>{
 for(const blocked of [true,false]){
  const a=arena('bridge_crew'),[charger,partner]=a.c.enemies;
  Object.assign(charger,{x:970,y:1000,vx:blocked?1:-1,vy:0,phase:'strike',span:29,left:29});
  Object.assign(partner,{x:985,y:1000,phase:'rest',left:100,span:100});
  if(blocked)a.k.worldMove=(x,y,dx,dy)=>({x:x<=975&&x+dx>975?975:x+dx,y:y+dy});
  a.step(12);assert.equal(partner.phase,'rest');assert.equal(charger.phase,'strike');
 }
});
test('HUD only interrupts narrative while an actual warning or a counter is active',()=>{
 const a=arena('bridge_crew'),first=a.c.enemies[0];assert.match(combatView(a.c).prompt,/рывок/);assert(!combatView(a.c).urgentPrompt);
 Object.assign(first,{phase:'wind',left:52,span:86});assert(combatView(a.c).urgentPrompt);
 for(const e of a.c.enemies)e.hp=0;a.step();assert(combatView(a.c).cleared);assert(!combatView(a.c).urgentPrompt);
});
test('dash paint contracts towards the same far point; its radius is the body, not a narrow rectangle',()=>{
 const a=arena('bridge_crew'),e=a.c.enemies[0],partner=a.c.enemies[1];partner.hp=0;
 Object.assign(e,{vx:1,vy:0,phase:'strike',left:29,span:29,x:700,y:800});
 function lineEnd(){
  let last,cap;const calls=[];const target={beginPath:()=>{last=null;},moveTo(){},lineTo:(x,y)=>{last=[x,y];},stroke:()=>{if(g.lineWidth===36&&last){cap=g.lineCap;calls.push(last[0]);}}};
  const g=new Proxy(target,{get:(t,p)=>p in t?t[p]:()=>{}});
  drawCombat(g,a.c,{left:0,top:0,right:2000,bottom:2000,time:0});assert.equal(cap,'round');assert.equal(calls.length,1);return e.x+calls[0];
 }
 const before=lineEnd();a.step(10);assert(e.x>700);assert(Math.abs(lineEnd()-before)<1e-8);
});
