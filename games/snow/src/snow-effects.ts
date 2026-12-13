import {projectAdventureY} from '../go/app/adventure-projection';
import {CABIN_CHIMNEY,CABIN_FURNITURE,HUT} from './snow-map';
import {ease} from './snow-route';
import type {SnowEngine, SnowPrint} from './snow-engine';
import type {AtmosphereFrame} from './snow-atmosphere';

type View={x:number;y:number;w:number;h:number};
type Breath={x:number;y:number;at:number;vx:number;vy:number};
type Spray=Breath & {power:number;seed:number};

function plume(warm:boolean){
  const bitmap=document.createElement('canvas');
  bitmap.width=36;
  bitmap.height=25;
  const c=bitmap.getContext('2d')!;
  c.fillStyle=warm?'rgba(246,236,215,.19)':'rgba(187,207,222,.20)';
  c.fillRect(2,10,31,9);
  c.fillRect(6,5,21,17);
  c.fillRect(12,2,13,22);
  c.fillStyle=warm?'rgba(232,226,218,.35)':'rgba(208,222,228,.32)';
  c.fillRect(5,12,25,5);
  c.fillRect(10,8,16,11);
  c.fillStyle=warm?'rgba(244,239,222,.37)':'rgba(229,234,232,.31)';
  c.fillRect(12,10,14,5);
  c.fillRect(15,6,6,4);
  return bitmap;
}

function cabinLight(){
  const image=document.createElement('canvas');
  image.width=image.height=48;
  const c=image.getContext('2d')!;
  const glow=c.createRadialGradient(24,24,1,24,24,24);
  glow.addColorStop(0,'rgba(255,199,124,.49)');
  glow.addColorStop(.47,'rgba(250,160,91,.19)');
  glow.addColorStop(1,'rgba(226,134,85,0)');
  c.fillStyle=glow;
  c.fillRect(0,0,48,48);
  return image;
}

export class SnowEffects {
  private breath:Breath[]=[];
  private spray:Spray[]=[];
  private nextBreath=0;
  private lastLanding:SnowEngine['lastLanding']=null;
  private lastPaw:SnowPrint|null=null;
  private lastPlow:SnowEngine['lastPlow']=null;
  private nearCloud:HTMLCanvasElement|null=null;
  private warmCloud:HTMLCanvasElement|null=null;
  private cabinGlow:HTMLCanvasElement|null=null;

  constructor(private readonly reduced:boolean){}

  drawAir(c:CanvasRenderingContext2D,engine:SnowEngine,view:View,fit:number,sinkOffset:number,air:AtmosphereFrame){
    const t=engine.time,{x,y,angle}=engine.player,wind=air.wind;
    if(engine.inside){
      this.breath.length=0;
      this.spray.length=0;
      this.lastPaw=engine.lastPaw;
      return;
    }
    const east=Math.cos(angle),south=Math.sin(angle);
    const foot=projectAdventureY(y)-sinkOffset;
    if(t>=this.nextBreath&&!engine.airborne){
      const vx=21*east+wind.x*.16,vy=9*south+wind.y*.10-12;
      this.breath.push({x:x+east*23,y:foot-81+south*5,at:t,vx,vy});
      if(this.breath.length>2)this.breath.shift();
      this.nextBreath=t+(engine.moving?1.38:2.55)+(Math.sin(t*1.25)+1)*.19;
    }
    const paw=engine.lastPaw;
    if(paw!==this.lastPaw){
      this.lastPaw=paw;
      if(paw&&engine.snowDepth>9&&t-paw.time<.14){
        const power=Math.min(1,engine.snowDepth/44)*(1-.55*engine.field.firmness(paw.x,paw.y));
        const vx=-east*36+wind.x*.13,vy=-south*16+wind.y*.05;
        const surface=projectAdventureY(paw.y)-engine.field.height(paw.x,paw.y);
        this.spray.push({x:paw.x,y:surface,at:paw.time,vx,vy,power,seed:paw.x*.27+paw.y*.19});
        if(this.spray.length>4)this.spray.shift();
      }
    }
    const plow=engine.lastPlow;
    if(plow&&plow!==this.lastPlow&&t-plow.time<.14&&plow.power>.04){
      const {x,y,angle,power,time}=plow;
      const c=Math.cos(angle),s=Math.sin(angle);
      for(const side of [-1,1]){
        const px=x-side*s*13,py=y+side*c*13;
        this.spray.push({x:px,y:projectAdventureY(py)-engine.field.height(px,py),
          at:time,vx:wind.x*.12-side*s*66*power-c*28,vy:wind.y*.09+side*c*42*power-s*20,
          power,seed:px+side*3.1});
      }
      this.lastPlow=plow;
      if(this.spray.length>12)this.spray.splice(0,this.spray.length-12);
    }
    const landing=engine.lastLanding;
    if(landing&&landing!==this.lastLanding&&t-landing.time<.14&&landing.depth>3){
      const power=Math.min(1,.32+landing.depth/38);
      for(const sign of [-1,1])this.spray.push({
        x:landing.x+sign*7,y:projectAdventureY(landing.y)-engine.field.height(landing.x,landing.y),
        at:landing.time,vx:sign*44+wind.x*.11,vy:wind.y*.09,power,seed:landing.x+sign*5.7,
      });
    }
    this.lastLanding=landing;
    while(this.breath.length&&t-this.breath[0].at>1.18)this.breath.shift();
    while(this.spray.length&&t-this.spray[0].at>.71)this.spray.shift();
    if(this.breath.length){
      this.nearCloud??=plume(false);
      for(const puff of this.breath){
        const age=t-puff.at;
        const opacity=ease(0,.14,age)*(1-ease(.25,1.18,age));
        const width=15+age*28,height=10+age*17;
        c.globalAlpha=opacity*(.55+air.darkness*.18);
        c.drawImage(this.nearCloud,Math.round((puff.x-view.x+age*puff.vx-width/2)*fit),
          Math.round((puff.y-view.y+age*puff.vy-height/2)*fit),width*fit,height*fit);
      }
    }
    if(this.spray.length){
      c.fillStyle=air.darkness>.65?'#b4c9d8':'#edf3ed';
      for(const puff of this.spray){
        const age=t-puff.at;
        c.globalAlpha=(1-age/.71)*(.57+puff.power*.23);
        c.beginPath();
        for(let i=0;i<(this.reduced?5:10);i++){
          const a=puff.seed+i*2.39;
          const dt=Math.max(0,age-i%3*.024);
          const px=puff.x-view.x+(puff.vx+Math.cos(a)*(21+i*4))*dt;
          const py=puff.y-view.y+(puff.vy-33-puff.power*(16+i*4))*dt+dt*dt*105;
          const size=Math.max(1.5,(i%3+2)*(1-dt));
          if(py>puff.y-view.y+5)continue;
          c.rect(Math.round(px*fit),Math.round(py*fit),size*fit,size*fit);
        }
        c.fill();
      }
    }
    c.globalAlpha=1;
  }

  drawShelter(c:CanvasRenderingContext2D,engine:SnowEngine,view:View,fit:number,air:AtmosphereFrame,inside:boolean){
    const x=HUT.x-view.x,y=projectAdventureY(HUT.y)-view.y;
    if(x<-280||x>view.w+240||y<-56||y>view.h+454)return;
    const t=engine.time;
    if(inside){
      if(y<-20||y>view.h+190)return;
      const stove=CABIN_FURNITURE[1];
      const desk=CABIN_FURNITURE[2];
      const stoveX=stove.x-view.x,stoveY=projectAdventureY(stove.y)-view.y;
      this.cabinGlow??=cabinLight();
      c.globalAlpha=.67+.09*Math.sin(t*7.9);
      c.drawImage(this.cabinGlow,(stoveX-72)*fit,(stoveY-59)*fit,144*fit,91*fit);
      c.globalAlpha=.65;
      c.drawImage(this.cabinGlow,(desk.x-view.x-78)*fit,(projectAdventureY(desk.y)-view.y-126)*fit,81*fit,78*fit);
      this.firelight(c,stoveX,stoveY,fit,t);
      if(!this.reduced){
        // The small plume starts at the kettle spout above the firebox.
        for(let i=0;i<8;i++){
          const age=(i/8+t*.54)%1;
          c.fillStyle='#fff3d3';c.globalAlpha=.45*(1-age);
          c.fillRect(Math.round((stoveX-28-Math.sin(age*7+t)*3)*fit),Math.round((stoveY-81-age*34)*fit),
            Math.ceil((2+age*7)*fit),Math.ceil((3+age*4)*fit));
        }
        c.globalAlpha=1;
      }
      return;
    }
    const baseX=x+CABIN_CHIMNEY.x,baseY=y+CABIN_CHIMNEY.y;
    if(baseY<-35||baseY>view.h+105)return;
    this.warmCloud??=plume(true);
    const flow=air.wind.x,drift=air.wind.y;
    const count=this.reduced?4:7;
    // The youngest cloud leaves the chimney vertically. It cools and catches
    // the gust farther out, with the older layers spreading into loose bands.
    for(let i=count-1;i>=0;i--){
      const age=(t*.76+i/count)%1,spread=age**1.36;
      const wobble=Math.sin(t*1.64+i*.91)*age;
      const wx=baseX+spread*(28+flow*.47)+wobble*13;
      const wy=baseY-11-age*62+spread*drift*.25+wobble*11;
      const w=17+age*63,h=13+age*27;
      c.globalAlpha=Math.sin(age*Math.PI)*(.60-air.storm*.13);
      c.drawImage(this.warmCloud,Math.round((wx-w/2)*fit),Math.round((wy-h/2)*fit),w*fit,h*fit);
    }
    c.globalAlpha=1;
  }

  private firelight(c:CanvasRenderingContext2D,x:number,y:number,fit:number,t:number){
    const flicker=.50+.24*Math.sin(t*8.6)+.16*Math.sin(t*15.3);
    const left=(x-11)*fit,top=(y-28)*fit;
    c.globalAlpha=.18+flicker*.10;
    c.fillStyle='#ffae63';
    c.fillRect(left,top,22*fit,9*fit);
    c.globalAlpha=.65+flicker*.18;
    c.fillStyle='#ef8246';
    c.fillRect(left+3*fit,top+3*fit,16*fit,5*fit);
    c.fillStyle='#ffd38f';
    for(let i=0;i<5;i++){
      const high=2+Math.floor((1+Math.sin(t*(7+i)+i*3))*2.2);
      c.fillRect(left+(4+i*3)*fit,top+(9-high)*fit,2*fit,high*fit);
    }
    c.globalAlpha=1;
  }
}
