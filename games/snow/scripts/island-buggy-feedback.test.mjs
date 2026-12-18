import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {createKordaBuggy,rearBuggyContacts,KORDA_BUGGY_ART_UNIT} from './island/korda-buggy';
 export {createSurfaceMotion,stepSurfaceMotion} from './island/surface-motion';
 export {terrainAt} from './island/world-geo.mjs';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {createKordaBuggy,rearBuggyContacts,KORDA_BUGGY_ART_UNIT,createSurfaceMotion,stepSurfaceMotion,terrainAt}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const dt=1/120,close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
const driving=(x,y,yaw,settings={})=>{
 const buggy=Object.assign(createKordaBuggy({x,y},yaw),{speed:90,riding:true,...settings}),fx=createSurfaceMotion();
 const state={time:2,buggy};
 fx.lastT=state.time;
 return {buggy,fx,state,roll(dx=8,dy=0){
  const before={x:buggy.x,y:buggy.y};buggy.x+=dx;buggy.y+=dy;
  stepSurfaceMotion(fx,before,buggy,dt,state.time,state,true);
 }};
};

test('both rear tyre anchors follow native BuggyArt scale, axle rotation and reversed travel',()=>{
 const x=760,y=3900,unit=KORDA_BUGGY_ART_UNIT;
 for(const yaw of [0,.37,Math.PI/2,Math.PI,-Math.PI/2,2.4]){
  const b=createKordaBuggy({x,y},yaw),p=rearBuggyContacts(b,x,y);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  assert.equal(p.length,2);
  for(const [j,w] of b.wheels.filter(q=>q.f<0).entries()){
   const px=p[j].x-x,py=p[j].y-y;
   close(px*c+py*s,w.f*unit);close(-px*s+py*c,w.s*unit);
  }
  close(Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y),42*unit);
 }
 const a=driving(895,3965,0),b=driving(911,3965,0);
 a.roll();b.roll(-8);
 assert.deepEqual(a.fx.prints,b.fx.prints);
 for(const [i,p] of a.fx.prints.entries()){
  const actual=rearBuggyContacts(a.buggy,903,3965)[i];
  close(p.x,actual.x);close(p.y,actual.y);
  assert.equal(p.tire,true);
 }
});

test('one wet wheel splashes at its own contact while the dry wheel leaves one sand mark',()=>{
 const {buggy,fx,state,roll}=driving(760,3620,0);
 roll();
 const [dry,wet]=rearBuggyContacts(buggy,768,3620);
 assert.equal(terrainAt(dry.x,dry.y,state),'sand');
 assert.equal(terrainAt(wet.x,wet.y,state),'shallow');
 assert.equal(fx.splashes,1);assert.equal(fx.prints.length,1);
 close(fx.prints[0].x,dry.x);close(fx.prints[0].y,dry.y);
 const drops=fx.grains.filter(q=>q.water);assert.ok(drops.length>=4);
 assert.ok(drops.every(q=>Math.hypot(q.x-wet.x,q.y-wet.y)<1));
});

test('hard roads show measured side slip or high-speed braking, not dust at rest or marks on bridges',()=>{
 const onPavement=settings=>driving(4600,1100,0,settings);
 const smooth=onPavement({slip:7});smooth.roll();assert.equal(smooth.fx.prints.length,0);
 const slide=onPavement({slip:27});slide.roll();assert.equal(slide.fx.prints.length,2);
 assert.ok(slide.fx.prints.every(p=>p.skid>.4));assert.equal(slide.fx.grains.length,0);
 const brake=onPavement({brake:true,speed:122});brake.roll();assert.equal(brake.fx.prints.length,2);
 const parked=onPavement({brake:true,speed:0});parked.roll(0);assert.equal(parked.fx.prints.length,0);
 const bridge=driving(1480,3190,0,{slip:40,brake:true,speed:123});bridge.roll();
 assert.equal(bridge.fx.prints.length,0);assert.equal(bridge.fx.splashes,0);
});
