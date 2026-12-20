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
export class Lifeboat{
  x=0;distance=0;velocity=0;rescued=0;rope=0;impact=0;
  hull=3;aim?:number;
  private grace=0;
  get swimmer(){return swimmers[this.rescued]}
  get alongside(){return this.rescued<3&&this.distance>=this.rescued+1}
  restore(count:number){
    this.rescued=this.distance=count;this.x=courseAt(count);
    this.hull=3;this.aim=undefined;this.velocity=this.rope=0;
  }
  move(w:World,k:Input,dt:number){
    this.impact=Math.max(0,this.impact-dt);
    this.grace=Math.max(0,this.grace-dt);
    if(this.impact>.34)return;
    const manual=abs(k.x)>.08;
    if(manual)this.aim=undefined;
    const steer=this.aim===undefined?clamp(k.x,-1,1)*1.23:clamp((this.aim-this.x)*6,-1.34,1.34);
    const current=this.alongside?0:sin(this.distance*13)*.11;
    this.velocity=mix(this.velocity,steer+current,dt*11);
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
    this.distance=Math.min(this.rescued+1,this.distance+dt*(.124-.048*clamp(k.y,-1,1)));
    for(const reef of reefs){
      if(this.grace||abs(this.distance-reef.at)>.037||abs(this.x-reef.x)<reef.gap-.065)continue;
      this.impact=.63;this.grace=1.38;
      w.emit('thump',this.x*110,0,.88,.72);w.emit('splash',this.x*110,0,.8,.83);
      if(--this.hull===0)this.restore(this.rescued);
      else{this.x=reef.x;this.velocity=0;this.aim=undefined}
      break;
    }
  }
}
