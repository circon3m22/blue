import {limit,north,seaDistance,escarpment,grade,height,onTrail} from './coast';
import {abs,clamp,cos,DEPTH,hypot,max,min,mix,noise,sin,TAU} from './math';
import {depth} from './tide';
import type {World,Input} from './world';

type Wheel={f:number;s:number;z:number;spin:number};
type Track={x:number;y:number;age:number;yaw:number;slip:number};
const wheel=(f:number,s:number):Wheel=>({f,s,z:0,spin:0});
const wrap=(a:number)=>Math.atan2(sin(a),cos(a));
const bump=(x:number,y:number)=>3*(noise(x*.047,y*.056)-.5)+1.2*(noise(x*.13,y*.16)-.5);

// The chassis uses unprojected beach units. Only ground coordinates are
// foreshortened. Wheel travel and grip are sampled at the four contact points.
export class Buggy{
  x=13;y=-52;yaw=-Math.PI/2;
  vx=0;vy=0;turn=0;steer=0;
  heave=0;pitch=0;bank=0;
  spring=0;pitchRate=0;bankRate=0;
  driving=false;brake=false;speed=0;throttle=0;slip=0;
  wheels=[wheel(-24,-21),wheel(-24,21),wheel(24,-21),wheel(24,21)];
  tracks:Track[]=[];
  private trail=0;
  private reversing=false;
  private impact=0;
  nearby(w:World){
    return !w.swimming&&!w.revive&&!w.jump&&!w.roll&&hypot(this.x-w.x,(this.y-w.y)/DEPTH)<57;
  }
  toggle(w:World){
    if(!this.driving){
      if(!this.nearby(w))return false;
      this.driving=true;w.punch=w.z=w.gait=w.immersion=w.water=0;
      w.bursts.cancel();w.armed=false;w.x=this.x;w.y=this.y;
    }else{
      // Prefer the open side of the cab. Test both sides and then the ends.
      for(const offset of [1.57,-1.57,2.1,-2.1,1,-1,0,Math.PI]){
        const d=abs(cos(offset))>.7?52:39;
        const x=this.x+cos(this.yaw+offset)*d,y=this.y+sin(this.yaw+offset)*d*DEPTH;
        if(abs(x)>limit||y<north||y>480||depth(x,y,w.time,w.rescue?.storm)>12||
          w.nearby(x,y,128).some(o=>o.kind==='hut'||o.kind==='tower'?
            abs(o.x-x)<o.r+11&&y>o.y-69&&y<o.y+11:o.r&&hypot(o.x-x,(o.y-y)/DEPTH)<o.r+7)||
          w.chairs.some(o=>!o.broken&&abs(o.x-x)<15&&abs(o.y-y)<20))continue;
        w.x=x;w.y=y;w.angle=this.yaw+offset;
        this.driving=false;break;
      }
      if(this.driving)return false;
      this.steer=this.turn=this.vx=this.vy=this.speed=0;
      this.bank=this.pitch=this.heave=0;this.brake=this.reversing=false;
      for(const q of this.wheels)q.z=0;
    }
    w.vx=w.vy=0;this.throttle=this.slip=0;
    w.emit(this.driving?'starter':'tool',this.x,this.y,.58,.91);
    return true;
  }
  // Capsule contact against the body, used for both the parked car and props.
  contact(x:number,y:number){
    const c=cos(this.yaw),s=sin(this.yaw),u=x-this.x,v=(y-this.y)/DEPTH;
    const axis=clamp(c*u+s*v,-20,20);
    const dx=u-c*axis,dy=v-s*axis,d=hypot(dx,dy);
    return {d,nx:d?dx/d:-s,ny:d?dy/d:c};
  }
  step(w:World,k:Input,dt:number){
    if(this.tracks.length){
      for(const mark of this.tracks)mark.age+=dt;
      while(this.tracks.length&&this.tracks[0].age>9)this.tracks.shift();
    }
    if(!this.driving){
      if(abs(this.x-w.x)<54&&abs(this.y-w.y)<44){
        const {d,nx,ny}=this.contact(w.x,w.y);
        if(d<26){w.x+=nx*(26-d);w.y+=ny*(26-d)*DEPTH}
      }
      return;
    }
    const fast=clamp((this.speed-48)/167);
    let gas=-k.y,steering=k.x;
    const touch=k.stick||k.gas;
    if(touch){
      // Stick angle is a screen heading. Lead the wheel return by the
      // angular velocity so the driver does not have to countersteer.
      const reach=clamp((hypot(k.x,k.y)-.14)/.86);
      const angle=reach?wrap(Math.atan2(k.y/DEPTH,k.x)-this.yaw):0;
      if(!reach||k.brake)this.reversing=false;
      else if(this.speed<14&&abs(angle)>2.49)this.reversing=true;
      else if(abs(angle)<1.17)this.reversing=false;
      const error=this.reversing?wrap(angle-Math.sign(angle)*Math.PI):angle;
      const correction=error-this.turn*(.066+.038*fast);
      steering=reach?clamp(correction*(2.25-.82*fast),-1,1)*(this.reversing?-1:1):0;
      const power=k.gas?1:.73*reach;
      gas=power*(this.reversing?-.75:1)*(1-.49*clamp(abs(error)*.75));
    }else this.reversing=false;
    this.brake=k.brake;
    const lock=touch?.82-fast*.29:.77-fast*.36;
    const returning=abs(steering)<.04||this.steer*steering<0;
    this.steer=mix(this.steer,steering*lock,dt*(returning?29:touch?17:11));
    const packed=onTrail(this.x,this.y);
    const wet=clamp(depth(this.x,this.y,w.time,w.rescue?.storm)/13);
    const c=cos(this.yaw),s=sin(this.yaw);
    const velocity=c*this.vx+s*this.vy;
    const slip=-s*this.vx+c*this.vy;
    this.throttle=this.brake?0:abs(gas);
    this.slip=abs(slip);
    const power=gas*(gas*velocity<0?415:gas<0?178:packed?445:322);
    const resistance=this.brake?10:abs(gas)<.035?4.8:.66+fast*abs(steering)*.39;
    const ax=(this.brake?0:power)-velocity*(resistance+wet*3+.0038*abs(velocity));
    const slope=grade(this.x,this.y,c,s);
    const forward=abs(velocity)<.7&&!gas?0:velocity+(ax-slope*202*abs(gas))*dt;
    const lateral=slip*Math.exp(-dt*(this.brake?11:packed?17:13-4*wet));
    const yawTarget=forward*Math.tan(this.steer)/(36+fast*8);
    this.turn=mix(this.turn,clamp(yawTarget,-2.6,2.6),dt*(returning?24:15));
    this.yaw=wrap(this.yaw+this.turn*dt);
    this.vx=forward*c-lateral*s;this.vy=forward*s+lateral*c;
    const oldX=this.x,oldY=this.y;
    this.x+=this.vx*dt;this.y+=this.vy*DEPTH*dt;
    this.impact=max(0,this.impact-dt);
    // Settle normal impulses separately so that a glancing contact slides.
    const hit=(nx:number,ny:number,overlap:number)=>{
      this.x-=nx*overlap;this.y-=ny*overlap*DEPTH;
      const speed=max(0,this.vx*nx+this.vy*ny);
      this.vx-=nx*speed*1.24;this.vy-=ny*speed*1.24;
      if(speed>35&&!this.impact){
        this.impact=.22;this.spring+=speed*.36;
        w.emit('choppy',this.x,this.y,.65,.59);w.shakeCam=1.6;
      }
    };
    if(abs(this.x)>limit-29)hit(Math.sign(this.x),0,abs(this.x)-limit+29);
    if(this.y>450)hit(0,1,this.y-450);
    const wall=escarpment(this.x,this.y);
    if(wall){
      const sign=Math.sign(wall.x*this.vx+wall.y*this.vy);
      hit(sign*wall.x,sign*wall.y,abs(wall.x*this.vx+wall.y*this.vy)*dt);
    }
    const water=seaDistance(this.x,this.y);
    if(water>24){
      const dx=(seaDistance(this.x+2,this.y)-seaDistance(this.x-2,this.y))*.25;
      const dy=(seaDistance(this.x,this.y+2)-seaDistance(this.x,this.y-2))*.25*DEPTH;
      const n=hypot(dx,dy);
      if(n>.01)hit(dx/n,dy/n,min(8,(water-24)/n));
      else {this.x=oldX;this.y=oldY}
    }
    for(const o of w.nearby(this.x,this.y,164)){
      if(o.kind==='hut'||o.kind==='tower'){
        for(const offset of [-20,0,20]){
          const x=this.x+offset*c,y=this.y+offset*s*DEPTH;
          const dx=clamp(x,o.x-o.r,o.x+o.r)-x,dy=(clamp(y,o.y-58,o.y)-y)/DEPTH;
          const n=hypot(dx,dy);
          if(n>0&&n<20)hit(dx/n,dy/n,20-n);
        }
        continue;
      }
      if(abs(o.x-this.x)>90||abs(o.y-this.y)>74)continue;
      const {d,nx,ny}=this.contact(o.x,o.y);
      if(o.kind==='green'){
        if(d<29){o.bend=mix(o.bend,nx,dt*16);o.compression=mix(o.compression,.96,dt*18)}
        else o.compression*=1-7*dt;
      }else if(o.r&&!o.fall&&d<o.r+19){
        const normal=this.vx*nx+this.vy*ny;
        if((o.kind==='palm'||o.kind==='fir'||o.kind==='gear')&&normal>38){
          // Damage comes from closing speed, never from holding the throttle
          // while stationary or scraping along the side of the trunk.
          const impact=normal*normal/(1840*o.scale);
          const power=clamp(Math.round(impact),1,12);
          const side=abs(nx)>.15?nx:this.vx||1;
          w.damage(o,power,side);
          w.emit('cracky',o.x,o.y,.84,.64);
          this.spring+=normal*.24;this.turn-=.3*(c*ny-s*nx);
          if(o.fall||!o.r){
            this.vx*=.63;this.vy*=.63;
            w.shakeCam=2.7;
            w.burst(o.x,o.y,16,'chip',17,110);
            continue;
          }
        }
        hit(nx,ny,o.r+19-d);
      }
    }
    for(const ball of w.balls){
      const {d,nx,ny}=this.contact(ball.x,ball.y);
      if(d<27){
        ball.x+=nx*(27-d);ball.y+=ny*(27-d)*DEPTH;
        ball.vx=nx*this.speed;ball.vy=ny*this.speed;ball.vz=this.speed*.4;
      }
    }
    for(const chair of w.chairs){
      if(!chair.broken){
        const {d,nx,ny}=this.contact(chair.x,chair.y);
        if(d<31){
          if(abs(velocity)>56)chair.hit(w,this.x,this.y,nx,ny,abs(velocity)*1.7);
          if(!chair.broken)hit(nx,ny,31-d);
        }
      }
      chair.update(w,dt);
    }
    const distance=hypot(this.x-oldX,(this.y-oldY)/DEPTH);
    this.trail+=distance;this.speed=hypot(this.vx,this.vy);
    const track=this.trail>4;
    if(track)this.trail=0;
    let h=0,pitch=0,roll=0;
    const elevation=height(this.x,this.y);
    for(const q of this.wheels){
      const x=this.x+c*q.f-s*q.s,y=this.y+(s*q.f+c*q.s)*DEPTH;
      q.spin=(q.spin+dt*(forward-this.turn*q.s)/11)%TAU;
      const surface=clamp(height(x,y)-elevation,-8,8);
      q.z=bump(x,y)*(packed?.32:1);
      h+=q.z*.25;pitch+=(q.z+surface)*.25/q.f;roll+=(q.z+surface)*.25/q.s;
      if(!track||q.f>0)continue;
      const spray=depth(x,y,w.time,w.rescue?.storm)>1;
      if(spray){w.ripples.impulse(x,y,3);w.burst(x,y,2,'spray',5,74)}
      else{
        this.tracks.push({x,y,age:0,yaw:this.yaw,slip:clamp(abs(slip)/40)});
        if(!packed&&this.speed>64)w.burst(x,y,1,'sand',2,27+abs(slip)*.4);
      }
    }
    this.spring+=((h-this.heave)*177-this.spring*17)*dt;
    this.pitchRate+=((clamp(pitch,-.23,.23)+clamp(ax*.00014,-.095,.06)-this.pitch)*132-this.pitchRate*14)*dt;
    this.bankRate+=((clamp(roll,-.18,.18)+clamp(velocity*this.turn*.00028,-.11,.11)-this.bank)*142-this.bankRate*15)*dt;
    this.heave+=this.spring*dt;this.pitch+=this.pitchRate*dt;this.bank+=this.bankRate*dt;
    w.x=this.x;w.y=this.y;w.vx=this.vx;w.vy=this.vy;w.angle=this.yaw;
    if(w.ticks%3===0&&seaDistance(this.x,this.y)>-150)w.ripples.step(w.x,w.y,w.time);
  }
}
