import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {terrainAt,moveOnIsland} from '../island/world-geo.mjs';
const src="export * from './island/surface-motion';export {coastHeight,coastPhase,tideHeight} from './island/coast-art';";
const {outputFiles}=await build({stdin:{contents:src,resolveDir:new URL('../',import.meta.url).pathname},bundle:true,format:'esm',write:false});
const {createSurfaceMotion,stepSurfaceMotion,drawSurfaceMotion,surfaceTravelScale,coastHeight,coastPhase,tideHeight}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const state=t=>({time:t,hud:{chapter:'arrival'}});
function travel(p,x,y,seconds,fx=createSurfaceMotion(),hz=120,t=0,riding=false){
 let pos={...p};for(let i=1;i<=Math.round(seconds*hz);i++){
  const now=t+i/hz,target={x:p.x+x*i/hz,y:p.y+y*i/hz};
  stepSurfaceMotion(fx,pos,target,1/hz,now,state(now),riding);pos=target;
 }return fx;
}
const ext=f=>{let min=Infinity,max=-Infinity;for(const x of f){min=Math.min(min,x);max=Math.max(max,x);}return [min,max];};
test('authored shallow creek and eastern shoal have rendered water depth, ankle drag and bounded navigation',()=>{
 for(const [x,y] of [[810,3700],[5500,2630]]){
  assert.equal(terrainAt(x,y,state(0)),'shallow');assert(coastHeight(x,y)<-20);
  assert(surfaceTravelScale(x,y,state(0))<.86);assert(surfaceTravelScale(x,y,state(0))>.73);
  assert(surfaceTravelScale(x,y,state(0),true)>surfaceTravelScale(x,y,state(0)));
 }
 assert.equal(surfaceTravelScale(1535,3060,state(0)),1); // existing boardwalk
 assert.equal(terrainAt(3000,3500,state(0)),'water');
 assert.deepEqual(moveOnIsland(3000,3500,20,20,state(0)),{x:3000,y:3500});
});
test('same travelled path at 30 and 120 fps leaves the same ten alternating prints; blocked movement leaves none',()=>{
 const p={x:850,y:3965};const a=travel(p,100,0,1.8),b=travel(p,100,0,1.8,createSurfaceMotion(),30);
 assert.equal(a.prints.length,10);assert.equal(a.prints.length,b.prints.length);
 assert.deepEqual(a.prints.map(q=>[Math.round(q.x),Math.round(q.y)]),b.prints.map(q=>[Math.round(q.x),Math.round(q.y)]));
 assert.equal(new Set(a.prints.map(p=>p.y)).size,2);assert.equal(a.contactKind,'sand');assert(a.sink>.7&&a.immersion<.01);
 const stopped=travel(p,0,0,1);assert.equal(stopped.contacts,0);assert.equal(stopped.grains.length,0);
 const wheel=travel(p,100,0,1.8,createSurfaceMotion(),120,0,true);assert(wheel.prints.length>=12&&wheel.prints.every(q=>q.tire));
});
test('one shallow transit creates propagating signed waves, falls back to calm, never leaks onto dry cells',()=>{
 const a=travel({x:796,y:3700},39,0,.8);assert(a.immersion>.8);assert.equal(a.contactKind,'water');
 assert(a.grains.some(g=>g.water&&g.z>0));assert(a.wake.active>0);
 const {h,wet}=a.wake,[lo,hi]=ext(h);assert(hi-lo>.1);
 const nonzero=h.reduce((n,x)=>n+(Math.abs(x)>.01),0);assert(nonzero>20,'must propagate beyond the 3x3 impulse');
 for(let i=0;i<h.length;i++)if(!wet[i])assert.equal(h[i],0);
 travel({x:827.2,y:3700},0,0,3.8,a,120,.8);assert(a.wake.active<=0);assert.deepEqual(ext(h),[0,0]);assert.equal(a.grains.length,0);
});
test('moving tide inundates and washes an exposed print but inland marks survive; warp never paints a line',()=>{
 const phase=coastPhase(676,3670),base=coastHeight(676,3670);assert( base+tideHeight(phase,1)<0&&base+tideHeight(phase,2)>0);
 const a=createSurfaceMotion();a.lastT=2;a.stride=17.99;
 stepSurfaceMotion(a,{x:675,y:3673.7},{x:676,y:3673.7},.01,2.01,state(2.01));
 assert.equal(a.prints.length,1);const mark=a.prints[0];assert(Math.abs(mark.height)<6);
 travel({x:676,y:3673.7},0,0,2.2,a,120,2.01);assert.equal(a.prints.length,0);
 const b=travel({x:855,y:3965},80,0,.5);assert(b.prints.length>0);const n=b.prints.length;
 stepSurfaceMotion(b,{x:895,y:3965},{x:5500,y:2630},1/60,.52,state(.52));assert.equal(b.prints.length,n);
 travel({x:5500,y:2630},0,0,2,b,120,.52);assert.equal(b.prints.length,n);assert.equal(b.wake.active,0);
});
test('render produces native whole-pixel marks and changing wake highlights, preserving canvas state',()=>{
 const fx=travel({x:796,y:3700},62,0,.65),ops=[],c={save(){ops.push('save')},restore(){ops.push('restore')},
  fillRect(...p){assert(p.every(Number.isFinite)&&p.every(Number.isInteger));ops.push([this.fillStyle,...p]);}};
 drawSurfaceMotion(c,fx,.65);assert.equal(ops[0],'save');assert.equal(ops.at(-1),'restore');
 const paints=new Set(ops.map(o=>o[0]));assert(paints.has('#247e95'));assert(paints.has('#c2fff0')||paints.has('#fbfff0'));assert(ops.length>30);
});
