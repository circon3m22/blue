// Local physical response for the existing Korda geography. Travel permission
// belongs exclusively to moveOnIsland. All of these arrays are ephemeral.
import {coastHeight,coastPhase,tideHeight,coastBeat,coastDampness} from './coast-art';
import {districtAt,terrainAt} from './world-geo.mjs';
import {swimWaterAt,createSwimState} from './swim-geo.mjs';
import {clamp,hash,mix} from '../lab/math';
import {rearBuggyContacts,type BuggyMotion,type BuggyTyrePose} from './korda-buggy';

type XY={x:number;y:number};
type RidingTyres=BuggyTyrePose&Pick<BuggyMotion,'riding'|'speed'|'slip'|'brake'>;
type State={time?:number;swim?:ReturnType<typeof createSwimState>;buggy?:RidingTyres};
type Ground='water'|'sand'|'none';
type Material={kind:Ground;depth:number;soft:number;height:number;phase:number};
const inert:Material={kind:'none',depth:0,soft:0,height:100,phase:0};
function material(x:number,y:number,state:State,t:number):Material{
 const tile=terrainAt(x,y,state);
 if(tile==='bridge'||tile==='water'&&!swimWaterAt(state?.swim,x,y,state))return inert;
 if(tile==='trail'&& !['landing','floating','shoal','pier'].includes(districtAt(x,y)))return inert;
 // Authored paths have hardened bedding. Never immerse a player on a road
 // that the navigation map uses as a dry crossing over open water.
 if(tile==='trail')return {kind:'sand',depth:0,soft:.18,height:100,phase:0};
 const h=coastHeight(x,y);if(tile!=='sand'&&tile!=='shallow'&&tile!=='water'&&h>15)return inert;
 const phase=coastPhase(x,y),depth=clamp(-(h+tideHeight(phase,t))/48);
 if(depth>.025)return {kind:'water',depth,soft:0,height:h,phase};
 return {kind:'sand',depth:0,soft:mix(.43,.88,clamp((h+4)/47)),height:h,phase};
}
export function surfaceTravelScale(x:number,y:number,state:State,riding=false){
 const m=material(x,y,state,state?.time??0);
 if(!riding&&state?.swim?.swimming&&m.depth>.025)
  return mix(.92,.56,clamp((m.depth-.025)/.78));
 return 1-(m.kind==='water'?(.045+.20*m.depth)*(riding?.62:1):m.soft*(riding?.035:.055));
}

type Print=XY & {ux:number;uy:number;born:number;life:number;phase:number;height:number;wear:number;tire:boolean;wet:number;skid?:number};
type Grain=XY & {z:number;vx:number;vy:number;vz:number;life:number;water:boolean;t:number;q:number};
// A small moving finite-difference patch, not a set of rings playing on a timer.
// Gradients from successive contacts can collide, cancel and reflect at dry cells.
// Fixed 30Hz integration is based on the original lab's Laplacian and damping.
const N=35,NN=N*N,CELL=4;
class Wake {
 x=Infinity;y=Infinity;active=0;acc=0;
 h=new Float32Array(NN);v=new Float32Array(NN);
 private spareH=new Float32Array(NN);private spareV=new Float32Array(NN);
 bed=new Float32Array(NN);phase=new Uint8Array(NN);wet=new Float32Array(NN);private beat=-1;
 center(x:number,y:number,t:number){
  const left=Math.round(x/32)*32-68,top=Math.round(y/32)*32-68;
  if(this.x!==left||this.y!==top){
   const di=(left-this.x)/CELL,dj=(top-this.y)/CELL;
   const a=this.spareH,b=this.spareV;a.fill(0);b.fill(0);
   if(Math.abs(di)<N&&Math.abs(dj)<N)for(let j=Math.max(0,-dj);j<Math.min(N,N-dj);j++){
    for(let i=Math.max(0,-di);i<Math.min(N,N-di);i++){const k=i+j*N;a[k]=this.h[k+di+dj*N];b[k]=this.v[k+di+dj*N];}
   }
   this.spareH=this.h;this.spareV=this.v;this.h=a;this.v=b;this.x=left;this.y=top;this.beat=-1;
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=i+N*j,px=left+i*CELL,py=top+j*CELL;
    this.bed[k]=coastHeight(px,py);this.phase[k]=coastPhase(px,py);}
  }
  const beat=coastBeat(t);if(this.beat!==beat){this.beat=beat;
   for(let k=0;k<NN;k++){const d=-(this.bed[k]+tideHeight(this.phase[k],t));
    this.wet[k]=d>0?.15+.19*clamp(d/30):0;if(!this.wet[k])this.h[k]=this.v[k]=0;}
  }
 }
 impulse(x:number,y:number,e:number,edge=false){
  let i=Math.round((x-this.x)/CELL),j=Math.round((y-this.y)/CELL);
  if(i<4||j<4||i>N-5||j>N-5)return;
  // A thin advancing sheet can be narrower than the 4px solver cell. Put
  // contact energy into its nearest wet cell, not a dot on the dry beach.
  if(edge&&!this.wet[i+j*N]){
   let score=10,di=0,dj=0;for(let v=-3;v<=3;v++)for(let u=-3;u<=3;u++){
    const d=u*u+v*v;if(d>=score||!this.wet[i+u+(j+v)*N])continue;score=d;di=u;dj=v;
   }
   if(score===10)return;i+=di;j+=dj;
  }
  let hit=false;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const k=i+dx+(j+dy)*N;if(this.wet[k]){hit=true;this.v[k]+=e*(1-(dx*dx+dy*dy)*.34);}
  }
  if(hit)this.active=2;
 }

 step(x:number,y:number,dt:number,t:number){
  if(this.active<=0)return;this.active-=dt;
  if(this.active<=0){this.h.fill(0);this.v.fill(0);this.acc=0;return;}
  this.acc+=dt;if(this.acc<1/30)return;
  this.center(x,y,t);const {h,v,wet}=this;
  while(this.acc+1e-8>=1/30){this.acc-=1/30;
   for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=i+j*N,d=wet[k];if(!d)continue;
    // Shared face coefficient carries waves through variable-depth water;
    // a dry face reflects rather than deleting the crest at the shore.
    const here=h[k],a=wet[k-1],b=wet[k+1],c=wet[k-N],e=wet[k+N];
    const lap=(h[k-1]-here)*(a?Math.min(a,d):0)+(h[k+1]-here)*(b?Math.min(b,d):0)+
      (h[k-N]-here)*(c?Math.min(c,d):0)+(h[k+N]-here)*(e?Math.min(e,d):0);
    v[k]=(v[k]+lap)*(i<4||j<4||i>N-5||j>N-5?.72:.955);
   }
   for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){const k=i+j*N;h[k]=(h[k]+v[k])*.986;}
  }
 }
}
export function createSurfaceMotion(){
 return {immersion:0,sink:0,contacts:0,contactKind:'none' as Ground,
  prints:[] as Print[],grains:[] as Grain[],wake:new Wake(),stride:0,side:1,wetFeet:0,wasWet:false,lastT:0,headingX:0,headingY:1,splashes:0};
}
export type SurfaceMotion=ReturnType<typeof createSurfaceMotion>;
function spray(fx:SurfaceMotion,x:number,y:number,ux:number,uy:number,water:boolean,size:number){
 const n=water?Math.round(4+size*5):2+Math.floor(size*3);
 for(let i=0;i<n;i++){
  const h=hash(fx.contacts*13+i*11,i*23),v=hash(fx.contacts+i,i+101);
  const a=(h+i*.38)*Math.PI*2,f=(7+20*v)*(1+size*.7);
  fx.grains.push({x,y,z:1,vx:Math.cos(a)*f-ux*7,vy:Math.sin(a)*f*.64-uy*7,
    vz:(water?18:8)+(water?32:17)*h,life:water?.65:.5,water,t:0,q:v});
 }
 if(fx.grains.length>72)fx.grains.splice(0,fx.grains.length-72);
}
function contact(fx:SurfaceMotion,x:number,y:number,ux:number,uy:number,m:Material,t:number,riding:boolean,state:State){
 fx.contacts++;fx.contactKind=m.kind;fx.side=-fx.side;
 const buggy=riding&&state.buggy?.riding?state.buggy:null;
 if(m.kind==='none'&&!buggy)return;
 const hx=buggy?Math.cos(buggy.yaw):ux,hy=buggy?Math.sin(buggy.yaw):uy;
 const track=(p:Print)=>{fx.prints.push(p);if(fx.prints.length>164)fx.prints.shift();};
 const mark=(px:number,py:number)=>{
  if(buggy){
   const tile=terrainAt(px,py,state);
   if(tile==='bridge')return; // do not paint sand or blacktop marks on timber
   if(tile==='trail'||tile==='stone'){
    // Beach threshold is .28 of the 40-unit side-slip range. A moving
    // hard brake can leave a shorter mark even when the wheel runs straight.
    const skid=buggy.speed>42?Math.max(clamp((buggy.slip-11.2)/28.8),buggy.brake?clamp((buggy.speed-60)/115)*.62:0):0;
    if(skid>.025)track({x:px,y:py,ux:hx,uy:hy,born:t,life:6,phase:0,height:100,wear:1,tire:true,wet:0,skid});
    return;
   }
  }
  let under=material(px,py,state,t);
  // Keep the planted contact when the raster paw straddles the collision
  // edge. It may send a splash seaward, but it never leaves a mark in the
  // blocked ocean or converts deep water to passable water.
  if(under.kind==='none'){if(buggy||m.kind!=='water')return;px=x;py=y;under=m;}
  if(under.kind==='water'){
   // Both rear contacts fit inside one patch centered on the car.
   // Keep its grid anchored there rather than rebuilding it between tyres.
   fx.wake.center(buggy?x:px,buggy?y:py,t);fx.wake.impulse(px,py,(riding?1.87:1.75)+under.depth*1.1,true);
   spray(fx,px,py,ux,uy,true,under.depth+(riding?.26:0)+(!riding&&state?.swim?.swimming ? .19 : 0));fx.wetFeet=1;fx.splashes++;
  }else{
   const {height,phase}=under;track({x:px,y:py,ux:hx,uy:hy,born:t,life:buggy?9:riding?26:38,phase,height,
    wear:1,tire:riding,wet:Math.max(fx.wetFeet,coastDampness(height,phase,t)*.86)});
   if(under.soft>.25&&(!buggy||buggy.speed>64))spray(fx,px,py,ux,uy,false,under.soft);
  }
 };
 if(buggy){for(const p of rearBuggyContacts(buggy,x,y))mark(p.x,p.y);}
 else if(riding){mark(x+uy*10,y-ux*10);mark(x-uy*10,y+ux*10);}
 else mark(x-uy*fx.side*3.7,y+ux*fx.side*3.7);
}

export function stepSurfaceMotion(fx:SurfaceMotion,from:XY,to:XY,dt:number,t:number,state:State,riding=false){
 if(!Number.isFinite(t)||!Number.isFinite(dt)||dt<=0||![from.x,from.y,to.x,to.y].every(Number.isFinite))return;
 dt=Math.min(.10,dt);const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy),teleport=len>Math.max(24,dt*450+2)||t<fx.lastT;
 if(teleport||t-fx.lastT>1){fx.stride=0;fx.wasWet=false;fx.wetFeet=0;fx.wake.active=0;fx.wake.acc=0;fx.wake.h.fill(0);fx.wake.v.fill(0);fx.grains.length=0;fx.immersion=fx.sink=0;}
 fx.lastT=t;const m=material(to.x,to.y,state,t);
 fx.immersion=mix(fx.immersion,m.depth,1-Math.exp(-dt*12));fx.sink=mix(fx.sink,m.soft,1-Math.exp(-dt*11));fx.wetFeet=Math.max(0,fx.wetFeet-dt*.24);
 if(!teleport&&len>.0001){
  const ux=fx.headingX=dx/len,uy=fx.headingY=dy/len,stride=riding?(state.buggy?.riding?8:14):18;
  // Emit by distance, not browser frame. Clamp cadence state when changing vehicle.
  fx.stride=Math.min(fx.stride,stride-.001);let advanced=stride-fx.stride;
  while(advanced<=len){const x=from.x+ux*advanced,y=from.y+uy*advanced;
   contact(fx,x,y,ux,uy,material(x,y,state,t),t,riding,state);advanced+=stride;}
  fx.stride=stride-(advanced-len);
 }
 if(!teleport&&!fx.wasWet&&m.depth>.020&&!(riding&&state.buggy?.riding)){
  // The surf can reach a stationary player. React once per advance even
  // without a movement frame, and discharge visibly back into the water.
  fx.wake.center(to.x,to.y,t);fx.wake.impulse(to.x,to.y,len>.0001?2.45:1.8,true);
  spray(fx,to.x,to.y,fx.headingX,fx.headingY,true,len>.0001?.85:.57);
  fx.wetFeet=1;fx.splashes++;
 }
 if(m.depth>.020)fx.wasWet=true;else if(m.depth<.006)fx.wasWet=false;
 fx.wake.step(to.x,to.y,dt,t);
 for(let k=fx.grains.length-1;k>=0;k--){const g=fx.grains[k];g.t+=dt;g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;g.vz-=dt*(g.water?154:112);
  if(g.z<0||g.t>g.life){if(g.water&&g.q>.7&&fx.wake.active>0)fx.wake.impulse(g.x,g.y,.39);fx.grains.splice(k,1);}
 }
 // Keep prints on dry sand but let the crest erode a footprint on its way up
 // the beach (only the cheap precomputed phase, never polygon queries).
 if(fx.prints.length&&Math.floor(t*12)!==Math.floor((t-dt)*12)){
  for(let i=fx.prints.length-1;i>=0;i--){const p=fx.prints[i];p.wear=shorePrintWear(p.wear,p.height+tideHeight(p.phase,t));p.wet=Math.max(p.wet*.992,coastDampness(p.height,p.phase,t)*.86);
   if(p.wear<=0||t-p.born>=p.life)fx.prints.splice(i,1);}
 }
}
export const shorePrintExposure=(waterline:number)=>clamp((waterline-.45)/3.2);
export const shorePrintWear=(wear:number,waterline:number)=>waterline<-.18?Math.max(0,wear-Math.min(.33,.032-waterline*.026)):wear;
type C=CanvasRenderingContext2D;
export function drawSurfaceMotion(c:C,fx:SurfaceMotion,t:number){
 c.save();const pixel=(x:number,y:number,w:number,h:number)=>c.fillRect(Math.round(x),Math.round(y),w,h);
 for(const p of fx.prints){const alpha=clamp((p.life-(t-p.born))*.45)*p.wear*shorePrintExposure(p.height+tideHeight(p.phase,t));
  if(alpha<.025)continue;c.globalAlpha=alpha*(.60+p.wet*.31);
  const {x,y,ux,uy}=p,nx=-uy,ny=ux;
  // Centers follow the travel heading; blocky sprite pixels stay on the
  // world grid even on a diagonal, like the sandy depressions in #beach.
  if(p.skid){
   c.fillStyle='#252434';c.globalAlpha=alpha*(.22+p.skid*.42);
   for(let j=-3;j<=3;j+=2)pixel(x+ux*j,y+uy*j,3,2);
   continue;
  }
  if(p.tire){c.fillStyle='#b79869';for(let j=-3;j<=3;j+=2)pixel(x+ux*j,y+uy*j,3,2);
   c.fillStyle='#f0daac';pixel(x-ux*3+nx,y-uy*3+ny+1,3,1);continue;}
  c.fillStyle=p.wet>.35?'#a79371':'#c39263';pixel(x-ux*2-2,y-uy*2-1,4,3);pixel(x+ux-2,y+uy-2,5,4);
  c.fillStyle=p.wet>.35?'#c2af8a':'#dcb886';pixel(x-ux*2-1,y-uy*2,3,2);pixel(x+ux-1,y+uy,3,2);
  c.fillStyle='#f5dfb3';pixel(x-ux*2-1,y-uy*2+2,3,1);
  c.fillStyle=p.wet>.35?'#a39375':'#b38758';for(let i=-1;i<=1;i++)pixel(x+ux*(4-Math.abs(i))+nx*i*2,y+uy*(4-Math.abs(i))+ny*i*2,1,1);
 }
 const w=fx.wake;
 if(w.active>0)for(let j=2;j<N-2;j++)for(let i=2;i<N-2;i++){
  const k=j*N+i;if(!w.wet[k])continue;
  const slope=w.h[k-N]-w.h[k+N]+.32*(w.h[k-1]-w.h[k+1]),amp=Math.abs(slope);
  const px=w.x+i*CELL,py=w.y+j*CELL,grain=hash(px>>2,py>>2);
  if(amp<.16+grain*.13)continue;
  c.globalAlpha=clamp(amp*.42,0,.78);c.fillStyle=slope>0?(amp>1.3?'#fbfff0':'#c2fff0'):'#247e95';
  pixel(px-1+(grain>.73?1:0),py+(grain<.37?1:0),amp>.8?3:2,amp>1.3&&grain>.35?2:1);
 }
 for(const g of fx.grains){c.globalAlpha=clamp((g.life-g.t)*9);
  c.fillStyle=g.water?'#4cabb7':'#ba8d5b';pixel(g.x,g.y-g.z+1,g.q>.46?2:1,2);
  c.fillStyle=g.water?(g.q>.6?'#ffffff':'#befaf1'):'#f2d69f';pixel(g.x,g.y-g.z,g.q>.46?2:1,1);
 }
 c.restore();
}
