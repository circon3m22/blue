import {abs,clamp,ease,mix,sin} from './math';
import type {World,Input} from './world';

// The water scrolls in chart coordinates. A full leg between two swimmers
// is one unit. Rocks, the searchlight and the hull all use this projection.
export const reefs=[
  {at:.32,x:.46,gap:.48},{at:.69,x:-.2,gap:.43},
  {at:1.35,x:-.15,gap:.41},{at:1.67,x:.59,gap:.38},
  {at:2.28,x:.12,gap:.37},{at:2.58,x:-.56,gap:.38},{at:2.81,x:-.15,gap:.36},
  {at:3.26,x:.56,gap:.38},{at:3.56,x:-.21,gap:.39},{at:3.78,x:-.4,gap:.42}
];
const swimmers=[-.61,.41,.29];
const knots=[[0,0],...reefs.map(r=>[r.at,r.x]),...swimmers.map((x,i)=>[i+1,x]),[4,0]].sort((a,b)=>a[0]-b[0]);
export function courseAt(a:number){
  for(let i=1;i<knots.length;i++){
    const [at,x]=knots[i],prev=knots[i-1];
    if(a<=at)return mix(prev[1],x,ease(prev[0],at,a));
  }
  return 0;
}
// World-space swell, crossed wind waves and short chop. Distances in metres.
// The second harmonic steepens the advancing face of a crest.
export function swell(x:number,z:number,t:number){
  const a=.39*z+.124*x+2.25*t+.4*sin(.21*x-.69*t);
  return 1.04*sin(a)+.21*sin(2*a-.9)+.53*sin(.37*x-.31*z-2.51*t)
    +.22*sin(.78*z+.49*x+t*3.47)+.095*sin(1.62*x-1.17*z-4.9*t);
}
export const leg=67,halfWidth=17;
export class Lifeboat{
  speed=0;lift=0;pitch=0;roll=0;yaw=0;spray=0;
  private rise=0;private pitching=0;private rolling=0;
  private float(w:World,k:Input,dt:number){
    const t=w.time,z=this.distance*leg,x=this.x*halfWidth;
    const dx=sin(this.yaw),dz=Math.cos(this.yaw);
    const sample=(u:number,v:number)=>swell(x+u*dz+v*dx,z+v*dz-u*dx,t);
    const bow=sample(0,2.4),stern=sample(0,-2.4),port=sample(-1.22,0),starboard=sample(1.22,0);
    const water=(bow+stern+port+starboard)*.25;
    const depth=water-this.lift;
    // Unloaded hulls leave the crest ballistically. Damp on re-entry only.
    const load=clamp(1+depth*2.7-this.rise*.38,0,5);
    this.rise+=(load-1)*12*dt;this.lift+=this.rise*dt;
    this.spray=Math.max(this.spray-dt*1.95,clamp((load-1.58)*.63));
    if(load>2.42&&this.rise< -2.2&&this.spray<.95){
      w.emit('splash',x*4,0,.54,.85);this.spray=1;
    }
    const slope=(bow-stern)/4.8;
    this.pitching+=(clamp(slope+.014*this.speed,-.42,.49)-this.pitch)*dt*55-this.pitching*dt*9;
    this.rolling+=(clamp((port-starboard)*.31-this.velocity*.24,-.56,.56)-this.roll)*dt*51-this.rolling*dt*8;
    this.pitch+=this.pitching*dt;this.roll+=this.rolling*dt;
    this.yaw=mix(this.yaw,this.velocity*.43,dt*5);
    const throttle=this.alongside||this.impact>.34?0:8.55-3.1*clamp(k.y,-1,1);
    this.speed+=dt*((throttle-this.speed)*2.65-4*slope-.8*Math.abs(this.velocity))*clamp(load,.16,1);
    this.speed=clamp(this.speed,0,13);
    return (port-starboard)*.13;
  }
  x=0;distance=0;velocity=0;rescued=0;rope=0;impact=0;
  hull=3;aim?:number;
  private grace=0;
  get swimmer(){return swimmers[this.rescued]}
  get alongside(){return this.rescued<3&&this.distance>=this.rescued+1}
  restore(count:number){
    this.rescued=this.distance=count;this.x=courseAt(count);
    this.speed=this.rise=this.lift=this.pitch=this.roll=this.yaw=this.rolling=this.pitching=0;
    this.hull=3;this.aim=undefined;this.velocity=this.rope=0;
  }
  move(w:World,k:Input,dt:number){
    this.impact=Math.max(0,this.impact-dt);
    this.grace=Math.max(0,this.grace-dt);
    const drift=this.float(w,k,dt);
    if(this.impact>.34)return;
    const manual=abs(k.x)>.08;
    if(manual)this.aim=undefined;
    const steer=this.aim===undefined?clamp(k.x,-1,1)*1.23:clamp((this.aim-this.x)*6,-1.34,1.34);
    const current=this.alongside?0:drift+sin(this.distance*13)*.065;
    this.velocity=mix(this.velocity,steer+current,dt*6.8);
    this.x=clamp(this.x+this.velocity*dt,-1,1);
    if(this.alongside){
      if(this.rope||abs(this.swimmer-this.x)<.22){
        if(!this.rope)w.emit('splash',this.x*90,0,.61,1.28);
        this.rope+=dt;
        this.x=mix(this.x,this.swimmer,dt*7);this.velocity=0;this.aim=undefined;
        if(this.rope>=1.12){
          this.rescued++;this.rope=0;this.hull=Math.min(3,this.hull+1);
          w.emit('signal',0,0,.82,.94+.15*this.rescued);
        }
      }
      return;
    }
    this.distance=Math.min(this.rescued+1,this.distance+dt*this.speed/leg);
    for(const reef of reefs){
      if(this.grace||abs(this.distance-reef.at)>.037||abs(this.x-reef.x)<reef.gap-.065)continue;
      this.speed*=.19;this.rolling=this.x>reef.x?3:-3;this.impact=.63;this.grace=1.38;
      w.emit('thump',this.x*110,0,.88,.72);w.emit('splash',this.x*110,0,.8,.83);
      if(--this.hull===0)this.restore(this.rescued);
      else{this.x=reef.x;this.velocity=0;this.aim=undefined}
      break;
    }
  }
}
