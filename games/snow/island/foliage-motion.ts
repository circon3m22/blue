// Korda uses the beach's 112/13 damped spring, nonlinear tree fall and brush
// squash. Only decorative plants participate: no map geometry, mission data,
// save slots, or movement coordinates are modified by this system.
import {box,line,oval,type Ctx} from '../lab/ground';
import {rng} from '../lab/math';

type XY={x:number;y:number};
export type IslandPlant=XY&{kind:string;s:number;v:number;gate?:string};
type Input={paw:boolean;roll:boolean;riding:boolean};
type Bounds={top:number;left:number;right:number;bottom:number};
export type FoliagePose={
 plant:IslandPlant;wood:boolean;hp:number;max:number;bend:number;speed:number;squash:number;
 load:number;pressure:number;contact:boolean;dir:number;fall:number;cutAge:number;quiet:number;seed:number;
};
type Chip=XY&{vx:number;vy:number;z:number;vz:number;leaf:boolean;life:number;end:number;color:string;tint:string;phase:number};
const clamp=(v:number,lo=0,hi=1)=>Math.max(lo,Math.min(v,hi));
const smooth=(t:number)=>t*t*(3-2*t);
const wood=(p:IslandPlant)=>p.kind==='palm'||p.kind==='roots';
export const isFoliage=(p:IslandPlant)=>!p.gate&&(wood(p)||p.kind==='green'||p.kind==='fern');
const eligible=(p:IslandPlant)=>isFoliage(p)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.s>0&&Number.isFinite(p.s);
const ids=new WeakMap<IslandPlant,string>();
function id(p:IslandPlant){let k=ids.get(p);if(!k){k=p.kind+'/'+Math.round(p.x*16)+'/'+Math.round(p.y*16);ids.set(p,k);}return k;}
const seedOf=(p:IslandPlant)=>(Math.imul(Math.round(p.x*8),73856093)^Math.imul(Math.round(p.y*8),19349663)^Math.imul(p.v+5,83492791))>>>0;
const cap=192,chipCap=100;
const respawn=(p:FoliagePose)=>p.wood?360:24;
const germination=(p:FoliagePose)=>p.wood?12:3.2;
const height=(p:IslandPlant)=>p.kind==='roots'?58:p.kind==='palm'?74+p.v%4*6:12;

export class FoliageMotion {
 private active=new Map<string,FoliagePose>();
 private chips:Chip[]=[];
 private prev:XY|null=null;private paw=false;private salt=0;
 get counts(){return {plants:this.active.size,debris:this.chips.length};}
 pose(p:IslandPlant){return isFoliage(p)?this.active.get(id(p)):undefined;}
 shadowScale(p:IslandPlant){const n=this.pose(p);if(!n||n.fall<0)return 1;
   if(n.fall<1)return 1-.86*smooth(n.fall);return .14+.86*smooth(clamp((n.cutAge-respawn(n))/germination(n)));}
 private node(p:IslandPlant){
  const key=id(p);let n=this.active.get(key);if(n)return n;
  if(this.active.size>=cap){
   // Evict the oldest resting plant, never an adjacent plant already in contact.
   let oldest='',age=-1;
   for(const [k,q] of this.active)if(!q.contact){const score=q.quiet+q.cutAge+(q.hp===q.max?45:0);if(score>age){oldest=k;age=score;}}
   if(!oldest)return undefined;this.active.delete(oldest);
  }
  const thick=wood(p),max=thick?(p.kind==='palm'?5:6):3;
  n={plant:p,wood:thick,hp:max,max,bend:0,speed:0,squash:0,load:0,pressure:0,contact:false,dir:1,fall:-1,cutAge:0,quiet:0,seed:seedOf(p)};
  this.active.set(key,n);return n;
 }
 // A hard collision can snap a decorative trunk, while brush is still soft.
 impact(p:IslandPlant,power:number,dx:number,sound?:(id:string,x:number,y:number)=>void){
  if(!eligible(p)||!wood(p)||!Number.isFinite(power))return false;
  const n=this.node(p);if(!n)return false;if(n.fall>=0)return true;
  n.dir=dx>=0?1:-1;n.speed+=n.dir*5;n.hp=Math.max(0,n.hp-clamp(power,0,12));
  this.spray(n,5,false,p.x,p.y,8);sound?.('wood',p.x,p.y);
  if(n.hp>0)return false;
  n.fall=.001;n.load=n.pressure=0;return true;
 }
 private spray(n:FoliagePose,amount:number,leaf:boolean,x=n.plant.x,y=n.plant.y,lift=5){
  const r=rng((n.seed+Math.imul(++this.salt, 1103515245))>>>0),s=clamp(n.plant.s,.65,1.65);
  for(let i=0;i<amount;i++){
   const a=r()*Math.PI*2,v=(leaf?14:23)+r()*(leaf?42:49),end=(leaf?.66:.43)+r()*.57;
   if(this.chips.length>=chipCap)this.chips.shift();
   const colors=leaf?['#597632','#82a640','#375934','#a6b858']:['#b97f4b','#845538','#cf9456','#eab16d'];
   this.chips.push({x:x+(r()-.5)*8*s,y:y+(r()-.5)*6*s,z:lift*s,vx:Math.cos(a)*v+n.dir*(leaf?7:13),vy:Math.sin(a)*v*.72,
    vz:(leaf?21:34)+r()*43,leaf,life:0,end,color:colors[Math.floor(r()*colors.length)],tint:leaf?'#acc374':'#f3c57c',phase:r()*6.28});
  }
 }
 step(dt:number,player:Readonly<XY>,facing:Readonly<XY>,input:Input,near:readonly IslandPlant[], sound?:(id:string,x:number,y:number)=>void){
  if(!(dt>0)||!Number.isFinite(dt))return;
  dt=Math.min(.1,dt);
  const old=this.prev,stepLen=old?Math.hypot(player.x-old.x,player.y-old.y):0;
  // A mission warp must never simulate a foot sweeping across the island.
  const continuous=old&&stepLen<80,dx=continuous?(player.x-old.x)/dt:0,dy=continuous?(player.y-old.y)/dt:0;
  this.prev={x:player.x,y:player.y};
  const strike=input.paw&&!this.paw&&!input.riding;this.paw=input.paw;
  const fx=facing.x||0,fy=facing.y||0,len=Math.hypot(fx,fy)||1;
  let target:IslandPlant|undefined,best=Infinity;
  for(const n of this.active.values()){n.load=n.pressure=0;n.contact=false;}
  for(const p of near){
   if(!eligible(p))continue;
   const ex=p.x-player.x,ey=p.y-player.y,thick=wood(p);
   const radius=(thick?9:17)*p.s+(input.riding?17:8),d=Math.hypot(ex,ey/.86);
   if(d<radius){
    const n=this.node(p);if(n&&n.fall<0){
     const weight=smooth(clamp((radius-d)/(radius-2)));
     const side=ex/10+dx/180;
     const dir=clamp(side+(1-clamp(Math.abs(side)))*(.23*clamp(ey/10+dy/180,-1,1)+fx*.16),-1,1);
     n.contact=true;n.quiet=0;n.load=weight*dir*(thick?.20:input.riding?1:input.roll?.96:.61);
     n.pressure=weight*(thick?.10:input.riding?.94:input.roll?.80:.55);
     // A body passing through a tuft releases a few leaves once, not every tick.
     if(!thick&&n.squash<.14&&n.pressure>.24&&Math.hypot(dx,dy)>25&&n.speed*dir<1){
      n.dir=dir<0?-1:1;n.speed+=n.dir*2.7;this.spray(n,2,true,p.x,p.y,5);sound?.('leaf',p.x,p.y);
     }
    }
   }
   if(!strike)continue;
   const dist=Math.hypot(ex,ey),along=(ex*fx+ey*fy)/len,allowed=34+(thick?4:7)*p.s;
   if(dist>allowed||(dist>4&&(along/dist<.53)))continue;
   const state=this.pose(p);if(state&&state.fall>=0)continue;
   const score=dist*.48+Math.abs(ex*fy-ey*fx)/len*1.7;
   if(score<best){best=score;target=p;}
  }
  if(target){const n=this.node(target);if(n){
    n.dir=Math.abs(fx)>.12?Math.sign(fx):Math.sign(target.x-player.x||n.dir);
    n.hp=Math.max(0,n.hp-2);n.quiet=0;n.speed+=n.dir*(n.wood?8:9);n.squash=Math.max(n.squash,.43);
    this.spray(n,n.wood?7:8,!n.wood,target.x,target.y,n.wood?9:6);
    sound?.(n.wood?'wood':'leaf',target.x,target.y);
    if(n.wood)this.spray(n,4,true,target.x,target.y,height(target)*.68);
    if(!n.hp){n.fall=.001;n.load=n.pressure=0;if(!n.wood)this.spray(n,5,true);}
  }}
  // Substeps also keep the spring and ballistic chips stable after a slow frame.
  const steps=Math.ceil(dt*120-1e-8),h=dt/Math.max(1,steps);
  for(let i=0;i<steps;i++){
   for(const [k,n] of this.active){
    if(n.fall<0){
     n.speed+=((n.load-n.bend)*112-n.speed*13)*h;n.bend=clamp(n.bend+n.speed*h,-1,1);
     n.squash+=(n.pressure-n.squash)*Math.min(1,h*(n.contact?18:6));n.quiet+=h;
     if(!n.contact&&n.hp===n.max&&n.quiet>1.8&&Math.abs(n.bend)+n.squash<.012)this.active.delete(k);
    }else if(n.fall<1){
     const duration=n.wood?clamp(.46+height(n.plant)*n.plant.s*.0034,.60,1.35):.24;
     n.fall=Math.min(1,n.fall+h/duration);
     if(n.fall===1&&n.wood){const x=n.plant.x+n.dir*height(n.plant)*n.plant.s*.81;
       this.spray(n,12,true,x,n.plant.y,4);this.spray(n,5,false,n.plant.x,n.plant.y,2);sound?.('break',n.plant.x,n.plant.y);
       // The crown brushes nearby plants apart on landing. A falling tree never
       // chains through quest scenery or inflicts damage on the player.
       for(const p of near){if(!eligible(p)||wood(p)||Math.hypot(p.x-x,p.y-n.plant.y)>31*n.plant.s)continue;
        const b=this.node(p);if(b&&b.fall<0){b.squash=.86;b.speed+=n.dir*7;b.quiet=0;}}
     }
    }else if((n.cutAge+=h)>respawn(n)+germination(n))this.active.delete(k);
   }
   for(let j=this.chips.length-1;j>=0;j--){const a=this.chips[j];a.life+=h;
    if(a.life>=a.end){this.chips.splice(j,1);continue;}
    a.x+=a.vx*h;a.y+=a.vy*h;a.vx*=1-(a.leaf?1.5:2.5)*h;a.vy*=1-2*h;
    a.vz-=(a.leaf?109:218)*h;a.z+=a.vz*h;
    if(a.z<0){a.z=0;a.vz=Math.abs(a.vz)*(a.leaf?.06:.22);a.vx*=.8;a.vy*=.8;}
   }
  }
 }
 drawDebris(c:Ctx,v:Bounds){
  for(const a of this.chips){const sy=a.y-a.z/.72;
   if(a.x<v.left-5||a.x>v.right+5||sy<v.top-5||sy>v.bottom+5)continue;
   const size=a.life>a.end-.12?1:2,wind=Math.cos(a.phase+a.life*12);
   box(c,a.color,a.x,sy,size+(a.leaf?2:1),size);
   if(size>1){box(c,a.color,a.x+(wind>0?2:-1),sy-1,2,1);box(c,a.tint,a.x+1,sy,1,1);}
  }
 }
}

// Draw at the same local origin and pixel size as the original atlas sprites.
function fracture(c:Ctx,n:FoliagePose){
 const m=n.plant.kind==='roots',dir=n.dir,seed=n.seed%7,w=m?6:8,shade='#593f36',bark='#91603f',light='#cf8d51';
 for(let i=0;i<(m?6:4);i++){
  const side=i%2?1:-1,end=side*(8+(i*3+seed)%9);
  line(c,shade,side*3,-6,end,2+i%3,3);line(c,bark,side*3,-7,end,1+i%3,2);
 }
 box(c,shade,-w,-10,2*w+1,10);box(c,bark,-w+1,-9,w+5,8);
 line(c,light,-w+1,-6,0,-5,2);line(c,'#714634',-1,-3,w-1,-4);
 const h=10+seed%3;
 for(let i=0;i<7;i++){const x=-w+2+i*2,toY=-h-2-(i*5+seed)%7;
   line(c,shade,x,-h+1,x+dir,toY,2);line(c,'#efbb73',x,-h,x+dir,toY+1);}
 oval(c,'#774732',0,-h,w,3);oval(c,'#ecb36a',-1,-h,w-2,2);
 box(c,'#bd7943',-3,-h,5,1);box(c,'#ffdb87',-4,-h-1,3,1);
}
function sheared(c:Ctx,n:FoliagePose){
 const k=n.seed%3;
 for(let j=0;j<5;j++){const x=-6+j*3,y=(j+k)%3;
  line(c,'#425037',x,y,x+(j%2?1:-1),y-3-(j+k)%4,2);
  box(c,'#9eac5e',x+(j%2?1:-1),y-3-(j+k)%4,1,1);}
}
// Caller saves ctx, translates to the root and applies the same art scale as
// the beach, then runs this before drawing the original tree/brush sprite.
export function applyFoliagePose(c:Ctx,p:IslandPlant,motion?:FoliageMotion){
 const n=motion?.pose(p);if(!n)return true;
 if(n.fall>=0){
  if(n.wood)fracture(c,n);else sheared(c,n);
  if(n.fall===1){
   const growth=smooth(clamp((n.cutAge-respawn(n))/germination(n)));if(growth<.035)return false;
   c.scale(growth,growth);return true;
  }
  const u=n.fall;
  if(n.wood){c.rotate(n.dir*(1.55*u*u-.045*Math.sin(u*Math.PI*2)));c.beginPath();c.rect(-160,-240,320,233);c.clip();}
  else{c.transform(1+u*.16,0,-n.dir*u*.5,1-.94*u,0,0);}
 }else if(n.wood){c.rotate(clamp(n.bend,-1,1)*.19);c.scale(1,1-n.squash*.025);}
 else c.transform(1+.18*n.squash,0,-n.bend,1-.68*n.squash,0,0);
 return true;
}
// Draw a fresh notch over the base after the atlas, not underneath its pixels.
export function foliageCutMark(c:Ctx,p:IslandPlant,motion?:FoliageMotion){
 const n=motion?.pose(p);if(!n||!n.wood||n.hp===n.max||n.fall>=0)return;
 const d=n.dir,loss=1-n.hp/n.max,x=p.kind==='roots'?0:(p.v%2?-1:1),w=2+Math.round(loss*5);
 line(c,'#4e3431',x-4*d,-8,x+(w-3)*d,-7,3);line(c,'#efb775',x-4*d,-9,x+(w-3)*d,-8,2);
}
