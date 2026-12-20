import {cos,sin,DEPTH,hypot,clamp,max,PI,type XY} from './math';
import type {World} from './world';
import {pose} from './sahur-art';

type State='patrol'|'approach'|'aim'|'reload'|'windup'|'strike'|'rest'|'stun'|'down';
export const pattern=[-.22,-.11,0,.11,.22];
export type Round=XY & {dx:number;dy:number;life:number;impacts:Set<XY>};
export const distance=(a:XY,b:XY)=>hypot(a.x-b.x,(a.y-b.y)/DEPTH);

export class Sahur{
  clock=0;walk=0;stride=0;angle=PI/2;left=0;
  state:State='patrol';
  hp:number;
  aim:XY={x:0,y:0};
  private home:XY;
  private swing=false;
  private flank=0;

  // Crates can be shot away. Permanent cover requires a clear firing lane.
  private blocked(w:World,range:number){
    const dx=cos(this.angle),dy=sin(this.angle);
    for(const p of w.nearby(this.x,this.y,range+50)){
      if(!p.r||Number.isFinite(p.hp))continue;
      const x=p.x-this.x,y=(p.y-this.y)/DEPTH;
      const along=clamp(x*dx+y*dy,0,range);
      if(hypot(x-along*dx,y-along*dy)<p.r+2){
        if(!this.flank)this.flank=x*dy-y*dx>0?1:-1;
        return true;
      }
    }
    this.flank=0;
    return false;
  }
  exitTime=0;
  exit(dt:number){
    this.exitTime+=dt;
    const t=clamp((this.exitTime-1-(this.id*7%5)*.81)/1.52);
    if(!t)return;
    this.walk=.8;this.stride=t*9;this.angle=PI/2;this.y=this.home.y+41*t;
    if(t===1){this.inside=false;this.home.y=this.y}
  }
  get emerging(){return this.inside?clamp((this.y-this.home.y)/23):1}
  constructor(public id:number,public x:number,public y:number,public shooter:boolean,public inside=false){
    this.hp=shooter?3:2;
    this.home={x,y};
  }
  private enter(state:State,left=0){this.state=state;this.left=left}
  hit(w:World,power:number,dx:number,dy:number){
    if(!this.hp||this.inside)return;
    this.hp=max(0,this.hp-power);
    this.enter(this.hp?'stun':'down',this.hp?.29:.54);
    this.x+=dx*5;this.y+=dy*5*DEPTH;
    w.emit('cracky',this.x,this.y,.56,this.hp?1.19:.76);
    w.burst(this.x,this.y,23,'chip',this.hp?5:21,63);
  }
  private move(w:World,a:number,speed:number,dt:number){
    const step=dt*speed;
    this.x+=cos(a)*step;this.y+=sin(a)*step*DEPTH;
    this.stride+=step*.15;this.walk=clamp(this.walk+dt*9);
    const avoid=(p:XY,r:number)=>{
      const x=this.x-p.x,y=(this.y-p.y)/DEPTH,d=hypot(x,y);
      if(d<r&&d){this.x+=x*(r-d)/d;this.y+=y*DEPTH*(r-d)/d}
    };
    for(const e of w.patrol!.enemies)if(e.hp&&e!==this)avoid(e,25);
    for(const p of w.nearby(this.x,this.y,70))if(p.r)avoid(p,p.r+12);
    avoid(w,23);
  }
  step(w:World,dt:number,active:boolean,rounds:Round[],sabotage?:XY){
    this.clock+=dt;this.left=max(0,this.left-dt);this.walk=max(0,this.walk-dt*5);
    if(!this.hp)return;
    const car=w.buggy!;
    const {d,nx,ny}=car.contact(this.x,this.y);
    if(d<29){
      this.x+=nx*(29-d);this.y+=ny*(29-d)*DEPTH;
      if(car.driving&&car.speed>65&&this.state!=='stun'){this.hit(w,2,nx,ny);return}
    }
    const range=distance(this,w);
    if(this.state==='reload'&&this.left<.65&&this.left+dt>=.65)w.emit('action3',this.x,this.y,.27,.87);
    if(this.state==='stun'||this.state==='reload'||this.state==='rest'){
      if(this.left)return;
      this.enter('approach');
    }
    if(sabotage&&range>42&&this.state!=='strike'&&this.state!=='windup'){
      this.angle=Math.atan2((sabotage.y-this.y)/DEPTH,sabotage.x-this.x);
      if(distance(this,sabotage)>23)this.move(w,this.angle,38,dt);
      return;
    }
    const blind=w.bursts.clouds.some(s=>s.blocks(this,w));
    if(this.state==='aim'){
      if(blind){this.enter('rest',.55);return}
      if(this.left)return;
      const {muzzle}=pose(this),dx=this.aim.x-muzzle.x,dy=(this.aim.y-muzzle.y)/DEPTH;
      // Being pushed past the fixed aim point cancels the shot.
      if(dx*cos(this.angle)+dy*sin(this.angle)<1){this.enter('rest',.3);return}
      const length=hypot(dx,dy);
      const impacts=new Set<XY>();
      for(const spread of pattern){
        const angle=Math.atan2(dy,dx)+spread;
        rounds.push({...muzzle,dx:cos(angle),dy:sin(angle),life:.66,impacts});
      }
      this.enter('reload',1.52);
      w.particles.push({kind:'shell',x:muzzle.x-dx/length*11,y:muzzle.y+21-dy/length*8,z:21,
        vx:-dy/length*45,vy:dx/length*28,vz:55,life:1.35,age:0,seed:w.random()});
      w.emit('thump',this.x,this.y,.78,.87);return;
    }
    if(this.state==='windup'){
      if(!this.left){this.enter('strike',.34);this.swing=true;w.emit('swing',this.x,this.y,.47)}
      return;
    }
    if(this.state==='strike'){
      if(this.left>.22)this.move(w,this.angle,89,dt);
      else if(this.swing){
        this.swing=false;
        const x=cos(this.angle),y=sin(this.angle);
        if(!w.roll&&w.z<11&&range<49&&(w.x-this.x)*x+(w.y-this.y)*y/DEPTH>0)w.hurt(x,y);
      }
      if(!this.left)this.enter('rest',.94);
      return;
    }
    if(!active||blind||distance(w,this.home)>340){
      const x=this.home.x+sin(this.clock*.9+this.id)*18,y=this.home.y;
      if(distance(this,{x,y})>4){
        this.angle=Math.atan2((y-this.y)/DEPTH,x-this.x);this.move(w,this.angle,22,dt);
      }
      return;
    }
    this.angle=Math.atan2((w.y-this.y)/DEPTH,w.x-this.x);
    if(this.shooter&&range<149){
      if(range<55){
        this.move(w,this.angle+PI,53,dt);
        return;
      }
      if(this.blocked(w,range)){
        this.move(w,this.angle+this.flank*PI*.52,45,dt);
        return;
      }
      this.aim={x:w.x,y:w.y-15};
      this.enter('aim',1.25);
      w.emit('action1',this.x,this.y,.34,.8);
    }else if(!this.shooter&&range<40){
      this.enter('windup',.62);w.emit('tool',this.x,this.y,.32,.72);
    }else{
      // Steer around cover on the way to the player.
      let heading=this.angle;
      for(const p of w.nearby(this.x,this.y,65)){
        if(!p.r||distance(p,this)>p.r+32)continue;
        const dx=p.x-this.x,dy=(p.y-this.y)/DEPTH;
        if(dx*cos(heading)+dy*sin(heading)<0)continue;
        const cross=dx*sin(heading)-dy*cos(heading);
        if(Math.abs(cross)<p.r+13)heading+=cross>0?1.25:-1.25;
      }
      this.move(w,heading,this.shooter?37:52,dt);
    }
  }
}
