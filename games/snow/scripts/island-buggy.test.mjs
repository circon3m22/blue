import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {createKordaBuggy,stepKordaBuggy,resetKordaBuggy,buggyExitPoint} from './island/korda-buggy';
 export {Buggy as BeachBuggy} from './lab/buggy';
 export {asphalt} from './lab/coast';
 export {depth} from './lab/tide';
 export {DEPTH,clamp} from './lab/math';
 export {terrainAt,moveOnIsland} from './island/world-geo.mjs';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {createKordaBuggy,stepKordaBuggy,resetKordaBuggy,buggyExitPoint,BeachBuggy,asphalt,depth,DEPTH,clamp,terrainAt,moveOnIsland}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const dt=1/120,idle={dx:0,dy:0};
const car=(p={x:0,y:0},yaw=0)=>{const b=createKordaBuggy(p,yaw);b.riding=true;return b;};
const flat={move:(x,y,dx,dy)=>({x:x+dx,y:y+dy}),terrain:()=>'sand'};
function ticks(b,n,k,env=flat,step=dt){for(let i=0;i<n;i++)stepKordaBuggy(b,k,step,env);return b;}

test('matches native beach acceleration, steering, braking and reverse component for component',()=>{
 const lab=new BeachBuggy();Object.assign(lab,{x:13,y:-52,yaw:.0,driving:true});
 const w={time:0,ticks:1,objects:[],balls:[],chairs:[],burst(){},emit(){},ripples:{impulse(){},step(){}}};
 const b=car({x:lab.x,y:lab.y/DEPTH},lab.yaw);
 const env={...flat,terrain:(x,y)=>({paved:asphalt(x,y*DEPTH),wet:clamp(depth(x,y*DEPTH,w.time)/13)})};
 const close=(a,n)=>assert.ok(Math.abs(a-n)<1e-8,a+' != '+n);
 for(const [x,y,brake,stick,gas,n] of [[.28,-1,false,false,false,130],[0,0,false,false,false,25],[0,0,true,false,false,75],
   [-1,0,false,true,true,50],[1,0,false,true,true,40],[0,0,true,false,false,55],[-.2,1,false,false,false,40]]){
  for(let i=0;i<n;i++){w.time+=dt;lab.step(w,{x,y,brake,stick,gas},dt);stepKordaBuggy(b,{dx:x,dy:y,brake,stick,gas},dt,env);
   for(const k of ['x','vx','vy','yaw','steer','turn','throttle','slip','speed'])close(b[k],lab[k]);
   close(b.y*DEPTH,lab.y);for(let q=0;q<4;q++)close(b.wheels[q].spin,lab.wheels[q].spin);
  }
 }
});

test('is a vehicle rather than a walking sprite: progressive throttle, wet grip, coasting, and active brakes',()=>{
 const sand=car(),hard=car(),wet=car(),forward={dx:0,dy:-1};
 ticks(sand,1,forward);assert.ok(sand.speed>0&&sand.speed<4);
 ticks(sand,119,forward);ticks(hard,120,forward,{...flat,terrain:()=>'bridge'});ticks(wet,120,forward,{...flat,terrain:()=>'shallow'});
 assert.ok(sand.x>95&&hard.x>sand.x*1.3&&wet.x<sand.x*.75,JSON.stringify([sand.x,hard.x,wet.x]));
 const off=ticks(structuredClone(sand),60,idle),brake=ticks(structuredClone(sand),60,{...idle,brake:true});
 assert.ok(off.x>sand.x+35&&brake.x<off.x-14&&brake.speed<off.speed*.2);
 assert.notEqual(sand.wheels[0].spin,0);
 assert.ok(new Set(sand.wheels.map(w=>w.z)).size>1&&Math.abs(sand.pitch)<1&&Math.abs(sand.bank)<1);
});

test('thumb aims without moving and gas chooses slow reverse only from rest',()=>{
 const b=car();ticks(b,120,{dx:0,dy:-1,stick:true});assert.equal(b.x,0);assert.equal(b.y,0);
 ticks(b,150,{dx:-1,dy:0,stick:true,gas:true});assert.equal(b.reversing,true);assert.ok(b.x< -60);
 const forward=ticks(car(),120,{...idle,gas:true});assert.equal(forward.reversing,false);assert.ok(forward.x>100);
 ticks(forward,12,{dx:-1,dy:0,stick:true,gas:true});assert.equal(forward.reversing,false,'turning at speed cannot shift to reverse');
 const up=ticks(car(),120,{dx:0,dy:-1,stick:true,gas:true});assert.ok(up.y< -45&&up.yaw< -.45);
});

test('cannot bypass a closed authored boardwalk or water, and can drive along the same route when unlocked',()=>{
 const p={x:2240,y:3000},yaw=Math.atan2(60,700),k={dx:0,dy:-1},early={hud:{chapter:'arrival'}},late={hud:{chapter:'lights_out'}};
 const go=world=>{
  let bumps=0,landCrossings=0;
  const b=ticks(car(p,yaw),465,k,{
   terrain:(x,y)=>terrainAt(x,y,world),
   move:(x,y,dx,dy)=>{const result=moveOnIsland(x,y,dx,dy,world);if(terrainAt(result.x,result.y,world)==='water')landCrossings++;return result;},
   impact:()=>bumps++
  });
  assert.equal(landCrossings,0);return {b,bumps};
 };
 const locked=go(early),open=go(late);assert.ok(locked.b.x<2730);assert.ok(locked.bumps>0);assert.ok(open.b.x>2940);
});

test('a rear wheel moves differently on a curve and a glancing collision removes normal speed, not the tangent',()=>{
 const a=ticks(car(),100,{dx:.8,dy:-1});assert.notEqual(a.wheels[0].spin,a.wheels[1].spin);
 const b=car({x:-.25,y:0});b.vx=100;b.vy=30;let n=0;
 ticks(b,1,idle,{...flat,move:(x,y,dx,dy)=>({x:Math.min(0,x+dx),y:y+dy}),impact:()=>n++});
 assert.equal(n,1);assert.ok(b.vx<0&&b.vy>20);
});

test('object impacts require the closing speed and seating resets momentum; exits cannot jump terrain barriers',()=>{
 const stump={x:35,y:0,r:8};
 const b=car(),calls=[];let destroyed=false;
 ticks(b,1,idle,{...flat,obstacles:()=>[stump],breakObstacle:(...a)=>calls.push(a)});
 assert.equal(calls.length,0);
 Object.assign(b,{x:0,y:0,vx:132,vy:0,speed:132});
 ticks(b,5,{dx:0,dy:-1},{...flat,obstacles:()=>destroyed?[]:[stump],breakObstacle:(o,power,dir)=>{assert.equal(o,stump);assert.ok(power>3&&dir>0);destroyed=true;return true;}});
 assert.equal(destroyed,true);
 resetKordaBuggy(b);assert.equal(b.speed,0);assert.equal(b.vx,0);assert.ok(b.wheels.every(q=>q.z===0));
 const outlet=buggyExitPoint(b,flat.move,(_x,y)=>y<0);
 assert.ok(outlet.y<0);
 assert.equal(buggyExitPoint(b,(x,y)=>({x,y}),()=>true),null);
});

test('a 30-frame-per-second renderer does not change the fixed-step simulation',()=>{
 const a=ticks(car(),120,{dx:.4,dy:-1}),b=ticks(car(),30,{dx:.4,dy:-1},flat,1/30);
 assert.deepEqual(a,b);
});
