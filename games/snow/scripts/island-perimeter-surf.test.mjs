import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {shore,lagoon,landAt,terrainAt,moveOnIsland} from '../island/world-geo.mjs';
const src="export * from './island/surface-motion';export * from './island/coast-art';";
const {outputFiles}=await build({stdin:{contents:src,resolveDir:new URL('../',import.meta.url).pathname},bundle:true,format:'esm',write:false});
const {coastalSample,coastHeight,coastPhase,tideHeight,stepSurfaceMotion,createSurfaceMotion,coastDampness,shorePrintExposure,shorePrintWear,drawSurfaceMotion}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const cycle=Array.from({length:32},(_,i)=>i/11+.002);
const asXY=([x,y])=>({x,y});
function section(pts,i){
 const [a,b]=[pts[i],pts[(i+1)%pts.length]],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 let nx=(b[1]-a[1])/length,ny=-(b[0]-a[0])/length;
 if(!landAt(x+nx*7,y+ny*7)){nx=-nx;ny=-ny;}
 return {nx,ny,at:d=>[x+nx*d,y+ny*d]};
}
const maxIndex=values=>values.reduce((best,n,j)=>n>values[best]?j:best,0);
const levels=(x,y)=>{const d=coastHeight(x,y),p=coastPhase(x,y);return cycle.map(t=>d+tideHeight(p,t));};
const state=()=>({time:0,hud:{chapter:'arrival'}});
test('all 360 outer sections have shoreward-travelling crests, not simultaneous blinking ribbons',t=>{
 assert.equal(shore.length,360);
 let min=32,max=0;
 for(let i=0;i<shore.length;i++){
  const {at}=section(shore,i);
  const peak=u=>maxIndex(cycle.map(t=>coastalSample(...at(u),t).incoming));
  const lead=(peak(-18)-peak(-37)+32)%32;min=Math.min(min,lead);max=Math.max(max,lead);
  assert(lead>=1&&lead<=13,'crest must approach from the sea at section '+i+' '+at(0)+' at '+lead+' beats');
 }
 t.diagnostic('360/360; an offshore crest leads its inshore successor by '+min+'–'+max+' frames of the 11 Hz surf clock');
});
test('standing Knopik and moving tyres displace water on every outer section; deep ocean stays impassable',t=>{
 const count=Array(8).fill(0);
 for(let i=0;i<shore.length;i++){
  const {at,nx,ny}=section(shore,i),p=asXY(at(2.2)),s=state();
  assert.notEqual(terrainAt(p.x,p.y,s),'water');
  const sea=at(-16);assert.equal(terrainAt(...sea,s),'water');
  const rejected=moveOnIsland(p.x,p.y,-nx*20,-ny*20,s);
  assert.notEqual(terrainAt(rejected.x,rejected.y,s),'water','crossed outer edge '+i);
  const sample=levels(p.x,p.y),peak=cycle[maxIndex(sample.map(v=>-v))];
  assert(Math.min(...sample)<-.96);
  const still=createSurfaceMotion(),tyres=createSurfaceMotion();let q=asXY(at(4));
  for(let n=1;n<=12;n++){
   s.time=peak+n/120;
   stepSurfaceMotion(still,p,p,1/120,s.time,s);
   const v=moveOnIsland(q.x,q.y,-nx*.38-ny*.92,-ny*.38+nx*.92,s);
   stepSurfaceMotion(tyres,q,v,1/120,s.time,s,true);q=v;
  }
  assert(still.splashes>0&&still.wake.h.some(h=>Math.abs(h)>.02),'still no displacing splash at '+i+' '+at(0));
  assert(tyres.splashes>0&&tyres.wake.h.some(h=>Math.abs(h)>.02),'buggy passed without a live ripple at '+i+' '+at(0));
  count[Math.floor(i/45)]++;
 }
 t.diagnostic('independent approach sectors: '+count.join(', '));
});
test('eastern shelves run up a real inner bank; secondary lagoon coves respond without flooding bridge decks',t=>{
 const s=state();let shoal=0,wetBanks=0,protectedBanks=0;
 for(let i=0;i<shore.length;i++){
  const {at}=section(shore,i),z=at(2.2);
  if(terrainAt(...z,s)!=='shallow'||coastHeight(...z)>-15)continue;
  shoal++;
  // These permanently wadeable edges have no dry sand in their outermost
  // two pixels; find the real inner tide line on the signed profile instead.
  for(let d=5;d<600;d+=3){
   const z=at(d),ground=terrainAt(...z,s);if(ground==='water')continue;
   const bed=coastHeight(...z);
   if(bed>-3&&bed<7){
    const sample=levels(...z);if(Math.min(...sample)>=-1||Math.max(...sample)<=1)continue;
    if(ground==='bridge'||ground==='trail'){
     const p=asXY(z),fx=createSurfaceMotion(),time=cycle[maxIndex(sample.map(v=>-v))];s.time=time;
     stepSurfaceMotion(fx,p,p,1/120,time,s);assert.equal(fx.splashes,0);protectedBanks++;
    }else wetBanks++;
    break;
   }
  }
 }
 assert(shoal>=30&&wetBanks>=25&&wetBanks+protectedBanks===shoal,'missing wet/dry inner shores '+wetBanks+'+'+protectedBanks+'/'+shoal);
 let cove=0,deck=0;
 for(let i=0;i<lagoon.length;i++){
  const {at}=section(lagoon,i),p=asXY(at(2.2)),s=state(),tile=terrainAt(p.x,p.y,s),samples=levels(p.x,p.y);
  const t=cycle[maxIndex(samples.map(v=>-v))],fx=createSurfaceMotion();
  for(let n=1;n<=12;n++){s.time=t+n/120;stepSurfaceMotion(fx,p,p,1/120,s.time,s);}
  if(tile==='bridge'||tile==='trail'){assert.equal(fx.splashes,0,'deck flooded at '+i);deck++;}
  else {assert(fx.splashes&&fx.wake.h.some(h=>Math.abs(h)>.01),'quiet cove '+i+' '+at(0));cove++;}
 }
 assert(cove>=140&&deck>0);
 t.diagnostic('inner swash '+wetBanks+'/'+shoal+' shoal cross-sections ('+protectedBanks+' engineered crossings dry); '+cove+'/'+lagoon.length+' lagoon coves reacted; '+deck+' paths stayed dry');
});

test('ebb dampens only reached sand and drains on the same shoreline phase clock',()=>{
 let receded=0,neverReached=0;
 for(let phase=0;phase<256;phase+=4)for(let beat=0;beat<32;beat++){
  const t=(beat+.02)/11,h=2,last=h+tideHeight(phase,t-1/11),now=h+tideHeight(phase,t),damp=coastDampness(h,phase,t);
  assert.equal(coastDampness(18,phase,t),0);
  assert(Math.abs(damp-coastDampness(h,phase,t+32/11))<1e-8);
  if(now>0&&last<-1.5){
   receded++;assert(damp>.1);assert(Array.from({length:7},(_,i)=>coastDampness(h,phase,t+(i+1)/11)).some(level=>level<damp*.5));
  }
  if(Array.from({length:9},(_,i)=>h+tideHeight(phase,t-i/11)).every(level=>level>0)){
   neverReached++;assert.equal(damp,0);
  }
 }
 assert(receded>20&&neverReached>600);
});
test('a live wave hides the pixel mark in the renderer and depth controls erosion',()=>{
 const fx=createSurfaceMotion(),alpha=[],ctx={globalAlpha:1,fillStyle:'',save(){},restore(){},fillRect(){alpha.push(this.globalAlpha);}};
 fx.prints.push({x:7,y:8,ux:0,uy:1,born:0,life:38,phase:0,height:2,wear:1,tire:false,wet:.2});
 const beats=Array.from({length:32},(_,i)=>(i+.02)/11);
 drawSurfaceMotion(ctx,fx,beats.find(t=>2+tideHeight(0,t)<-2));assert.equal(alpha.length,0);
 drawSurfaceMotion(ctx,fx,beats.find(t=>2+tideHeight(0,t)>5));assert(alpha.length>0&&alpha.every(a=>a>.5));
 assert.equal(shorePrintExposure(0),0);assert(shorePrintExposure(1.5)>0&&shorePrintExposure(1.5)<1);
 assert.equal(shorePrintWear(.8,2),.8);assert(shorePrintWear(.8,-.25)>.73&&shorePrintWear(.8,-8)<.58);
});
