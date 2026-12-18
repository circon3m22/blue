import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {shore,lagoon,landAt,terrainAt,moveOnIsland,roadAt,routes} from '../island/world-geo.mjs';
import {createSwimState,resetSwim,moveIslandSwimmer,swimWaterAt,SWIM_SEA_DEPTH,SWIM_LAGOON_DEPTH} from '../island/swim-geo.mjs';
const {outputFiles}=await build({entryPoints:[new URL('../island/surface-motion.ts',import.meta.url).pathname],bundle:true,format:'esm',write:false});
const {stepSurfaceMotion,createSurfaceMotion,surfaceTravelScale}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const state=(chapter='arrival')=>({time:0,hud:{chapter},swim:createSwimState()});
function section(poly,i,d){
 const [a,b]=[poly[i],poly[(i+1)%poly.length]],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 let nx=(b[1]-a[1])/length,ny=-(b[0]-a[0])/length;
 if(!landAt(x+7*nx,y+7*ny)){nx=-nx;ny=-ny;}
 return {p:{x:x+d*nx,y:y+d*ny},nx,ny,x,y};
}
const grow=(s,p,dx,dy,n,fn=moveIslandSwimmer)=>{
 for(let j=0;j<n;j++){s.time+=1/120;p=fn(s.swim,p.x,p.y,dx,dy,s);}
 return p;
};
test('feet can enter and leave at all 360 ocean edges; legacy actors still cannot walk into water',t=>{
 for(let i=0;i<shore.length;i++){
  const s=state(),{p,nx,ny}=section(shore,i,17);
  const old=grow(s,p,-nx*2,-ny*2,36,(_swim,x,y,dx,dy,ctx)=>moveOnIsland(x,y,dx,dy,ctx));
  assert.notEqual(terrainAt(old.x,old.y,s),'water');
  const q=grow(s,p,-nx*2,-ny*2,36);
  assert.equal(terrainAt(q.x,q.y,s),'water','shore '+i);
  assert(s.swim.swimming&&swimWaterAt(s.swim,q.x,q.y,s),'cannot really enter '+i);
  const exit=grow(s,q,nx*2,ny*2,36);
  assert(landAt(exit.x,exit.y)&&!s.swim.swimming,'cannot return to bank '+i);
 }
 t.diagnostic('entry and same-bank exit at all 360 midpoints, retaining source collision for buggy/NPC');
});
test('Knopik is supported by the water at west, north, east and south; wakes follow his strokes and the darker sea stays out of reach',()=>{
 for(const i of [11,119,188,302]){
  const s=state(),fx=createSurfaceMotion(),{p,nx,ny,x,y}=section(shore,i,26);
  let u=p;for(let j=0;j<175;j++){
   s.time+=1/120;const scale=surfaceTravelScale(u.x,u.y,s),q=moveIslandSwimmer(s.swim,u.x,u.y,-nx*2*scale,-ny*2*scale,s);
   stepSurfaceMotion(fx,u,q,1/120,s.time,s);
   u=q;
  }
  assert(s.swim.swimming&&fx.immersion>.86&&terrainAt(u.x,u.y,s)==='water','not submerged at '+i);
  assert(fx.splashes>=4&&fx.wake.active>0&&fx.wake.h.some(h=>Math.abs(h)>.02),'no stroke wake at '+i);
  assert(surfaceTravelScale(u.x,u.y,s)<.70);
  const end=grow(s,u,-nx*2,-ny*2,120);
  assert(Math.hypot(end.x-x,end.y-y)<SWIM_SEA_DEPTH+4,'deep sea reachable at '+i);
  assert(swimWaterAt(s.swim,end.x,end.y,s));
 }
});
test('the northeast inlet has overlapping swim bands but cannot be crossed on the direct diagonal',()=>{
 const s=state(),a=section(shore,126,0),b=section(shore,134,0),d=Math.hypot(b.x-a.x,b.y-a.y);
 assert(d<SWIM_SEA_DEPTH*2);
 const dx=(b.x-a.x)/d,dy=(b.y-a.y)/d,seed={x:a.x-12*dx,y:a.y-12*dy};
 assert(landAt(seed.x,seed.y));
 const p=grow(s,seed,2*dx,2*dy,196);
 assert(s.swim.swimming&&terrainAt(p.x,p.y,s)==='water');
 assert(Math.hypot(p.x-b.x,p.y-b.y)>42,'swimming got to the other bank');
 const back=grow(s,p,-2*dx,-2*dy,196);
 assert(landAt(back.x,back.y)&&!s.swim.swimming);
});
test('lagoon is locked before the lighthouse repair, and closed or raised paths are never extra swim entrances',()=>{
 const locked=state('lighthouse_sled'),open=state('lights_out'),{p,nx,ny,x,y}=section(lagoon,45,32);
 const nope=grow(locked,p,-nx*2,-ny*2,72);
 assert(!locked.swim.swimming&&landAt(nope.x,nope.y));
 const yes=grow(open,p,-nx*2,-ny*2,72);
 assert(open.swim.swimming&&terrainAt(yes.x,yes.y,open)==='water'&&Math.hypot(yes.x-x,yes.y-y)<SWIM_LAGOON_DEPTH+3);
 const back=grow(open,yes,nx*2,ny*2,72);assert(landAt(back.x,back.y)&&!open.swim.swimming);
 const cut=routes.find(r=>r.id==='lagoon-cut'),[bx,by]=cut.pts.find(([x,y])=>!landAt(x,y));
 assert.equal(roadAt(bx,by,locked),null);assert.equal(roadAt(bx,by,open)?.id,'lagoon-cut');
 const p2=grow(open,{x:bx,y:by},0,3,25);
 assert.equal(terrainAt(p2.x,p2.y,open),'bridge');assert(!open.swim.swimming,'bridge let player step into lagoon');
 const noNote=routes.find(r=>r.requiresNote),[sx,sy]=noNote.pts.find(([x,y])=>!landAt(x,y));
 assert.equal(roadAt(sx,sy,open)?.id===noNote.id,false);
 resetSwim(open.swim);assert(!swimWaterAt(open.swim,yes.x,yes.y,open));
});

test('swimming follows the same coast past the old wall and around open turns',()=>{
 for(const [poly,chapter,start,depth,count,dir,min] of [[shore,'arrival',6,34,14,1,700],[shore,'arrival',188,34,10,1,450],[shore,'arrival',352,34,14,1,650],[shore,'arrival',6,5,360,1,16000],[shore,'arrival',6,5,360,-1,16000],[lagoon,'lights_out',44,20,7,1,350]]){
  const s=state(chapter);let p=section(poly,start,12).p,travel=0;
  for(let n=0;n<=count;n++){
   const target=section(poly,(start+n*dir+poly.length)%poly.length,-depth).p;
   for(let j=0;j<200;j++){
    const dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy);if(d<.1)break;
    const q=moveIslandSwimmer(s.swim,p.x,p.y,dx*Math.min(1,2/d),dy*Math.min(1,2/d),s);
    travel+=Math.hypot(q.x-p.x,q.y-p.y);p=q;
    if(n>0)assert(s.swim.swimming,`left water at ${start}/${n}/${dir}`);
   }
   assert(Math.hypot(p.x-target.x,p.y-target.y)<.11&&s.swim.swimming,`swim wall at ${start}/${n}/${dir}`);
  }
  assert(travel>min);
  const target=section(poly,(start+count*dir+poly.length)%poly.length,16).p;
  p=moveIslandSwimmer(s.swim,p.x,p.y,target.x-p.x,target.y-p.y,s);
  assert(landAt(p.x,p.y)&&!s.swim.swimming);
 }
});
