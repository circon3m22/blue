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
  const a=.285*z+.094*x+1.79*t+.46*sin(.17*x-.51*t);
  return .93*sin(a)+.21*sin(2*a-1.08)+.43*sin(.27*x-.22*z-1.95*t)
    +.19*sin(.58*z+.37*x+t*2.7)+.09*sin(1.34*x-.94*z-3.85*t);
}
export const leg=67,halfWidth=10;
export class Lifeboat{
  speed=0;lift=0;pitch=0;roll=0;yaw=0;spray=0;
  wake:{x:number;z:number;at:number;power:number}[]=[];
  private slamWait=0;
  private rise=0;private pitching=0;private rolling=0;
  private float(w:World,k:Input,dt:number){
    const t=w.time,z=this.distance*leg,x=this.x*halfWidth;
    const dx=sin(this.yaw),dz=Math.cos(this.yaw);
    const sample=(u:number,v:number)=>swell(x+u*dz+v*dx,z+v*dz-u*dx,t);
    // Six immersed stations. The boat can lift free of a crest, then each
    // side re-enters separately. Damping acts relative to the moving surface.
    let lift=0,pitch=0,roll=0,current=0;
    for(const v of [-2,0,2])for(const u of [-1,1]){
      const h=sample(u,v);
      const depth=h-this.lift-v*this.pitch+u*this.roll;
      const rate=this.rise+v*this.pitching-u*this.rolling;
      const pressure=clamp(1+depth*3.1-rate*.66,0,6);
      lift+=pressure/6;pitch+=pressure*v/12;roll-=pressure*u/6;
      current-=h*u/6;
    }
    this.rise+=(lift-1)*9.81*dt;this.lift+=this.rise*dt;
    this.slamWait-=dt;
    if(lift>1.55&&this.rise< -1.65&&this.slamWait<=0){
      this.slamWait=.49;w.emit('splash',x*4,0,clamp((lift-1)*.52,.25,.83),.9);
    }
    this.spray=Math.max(this.spray-dt*1.72,clamp((lift-1.16)*.86));
    const turn=this.velocity*this.speed;
    this.pitching+=(pitch*8+this.speed*.17-3*this.pitch-1.9*this.pitching)*dt;
    this.rolling+=(roll*12-1.04*turn-6*this.roll-2.4*this.rolling)*dt;
    this.pitch=clamp(this.pitch+this.pitching*dt,-.49,.53);
    this.roll=clamp(this.roll+this.rolling*dt,-.55,.55);
    this.yaw=mix(this.yaw,Math.atan2(this.velocity*halfWidth,Math.max(5,this.speed)),dt*6);
    const slope=this.pitch-.007*this.speed,load=lift;
    const throttle=this.alongside||this.impact>.34?0:8.55-3.1*clamp(k.y,-1,1);
    this.speed+=dt*((throttle-this.speed)*2.65-4*slope-.8*Math.abs(this.velocity))*clamp(load,.16,1);
    this.speed=clamp(this.speed,0,13);
    const last=this.wake[this.wake.length-1];
    if(!last||t-last.at>.042){
      this.wake.push({x:this.x-.23*dx,z:z-2.3*dz,at:t,power:this.speed/10});
      while(this.wake.length&&t-this.wake[0].at>2.6)this.wake.shift();
    }
    return current*.23;
  }
  x=0;distance=0;velocity=0;rescued=0;rope=0;impact=0;
  hull=3;aim?:number;
  private grace=0;
  get swimmer(){return swimmers[this.rescued]}
  get alongside(){return this.rescued<3&&this.distance>=this.rescued+1}
  restore(count:number){
    this.rescued=this.distance=count;this.wake.length=0;this.slamWait=0;this.x=courseAt(count);
    this.speed=this.rise=this.lift=this.pitch=this.roll=this.yaw=this.rolling=this.pitching=0;
    this.hull=3;this.aim=undefined;this.velocity=this.rope=0;
  }
  move(w:World,k:Input,dt:number){
    this.impact=Math.max(0,this.impact-dt);
    this.grace=Math.max(0,this.grace-dt);
    const drift=this.float(w,k,dt);
    if(this.impact>.42){
      this.x=clamp(this.x+this.velocity*dt,-1,1);
      this.velocity*=Math.exp(-dt*5);
      return;
    }
    const manual=abs(k.x)>.08;
    if(manual)this.aim=undefined;
    const steer=this.aim===undefined?clamp(k.x,-1,1)*.98:clamp((this.aim-this.x)*4.7,-1,1);
    const current=this.alongside?0:drift+sin(this.distance*13)*.065;
    const thrust=clamp(this.speed/6,.56,1);
    this.velocity=mix(this.velocity,steer*thrust+current,dt*5.6);
    if(abs(this.x)>=1&&this.velocity*this.x>0)this.velocity=0;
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
    const previous=this.distance;
    this.distance=Math.min(this.rescued+1,previous+dt*this.speed/leg);
    for(const reef of reefs){
      const offset=this.x-reef.x,clearance=reef.gap-.102;
      if(abs(this.distance-reef.at)>.046||abs(offset)<clearance)continue;
      // Slide along the near face until the bow clears the shoulder.
      // A glancing hit after passing the tip must not drag the stern
      // backwards across the entire reef.
      if(previous<reef.at)this.distance=previous;
      const side=Math.sign(offset);
      this.velocity=-side*Math.max(.35,-side*this.velocity);
      if(this.grace)continue;
      this.speed*=.19;this.rolling=this.x>reef.x?3:-3;this.impact=.63;this.grace=1.38;
      w.emit('thump',this.x*110,0,.88,.72);w.emit('splash',this.x*110,0,.8,.83);
      if(--this.hull===0)this.restore(this.rescued);
      else{this.velocity=-side*.76;this.aim=reef.x+side*(clearance-.15)}
      break;
    }
  }
}
