import type {SnowField} from './snow-engine';
import {canStand} from './snow-map';
import {snowRandom} from './snow-random';
import {inSkiCreek,riverEdge,skiSlope,type SkiWind} from './snow-ski-course';
import type {SnowSkiRun} from './snow-ski-run';

type Point={x:number;y:number};
type Clump=Point & {vx:number;vy:number;at:number;radius:number;phase:number;brokenAt:number};

export class SlopeClumps {
  readonly moving:Clump[]=[];
  private readonly random:()=>number;
  private nextGust=0;
  private lastBrush=-Infinity;

  constructor(seed:number){this.random=snowRandom(seed^0x62c46819);}

  step(time:number,dt:number,player:Point,run:SnowSkiRun,wind:SkiWind|null,field:SnowField){
    const {x,y}=player;
    if(run.onSkis&&!run.finished&&run.speed>58&&riverEdge(x)-y>790){
      const brush=run.sprays.find(p=>p.kind==='shrub'&&p.at>this.lastBrush);
      if(brush){
        this.lastBrush=brush.at;
        const side=Math.sign(brush.edge||brush.vx)||1;
        this.release(time,brush.x-side*17,brush.y+13,-side*(36+this.random()*47),47+run.speed*.31,6+this.random()*5);
      }
      if(time>=this.nextGust){
        this.nextGust=time+1.65+this.random()*2.2;
        if(wind&&wind.strength>.48&&this.random()<wind.strength){
          const direction=Math.sign(wind.x)||1;
          for(let i=0;i<3;i++){
            const startX=x-direction*(102+this.random()*123),startY=y+160+Math.min(170,run.speed*.35)+i*31;
            if(inSkiCreek(startX,startY)||field.height(startX,startY)<11)continue;
            this.release(time,startX,startY,direction*(67+Math.abs(wind.x)*.44),62+this.random()*59,8+this.random()*8);
            break;
          }
        }
      }
    }
    for(let i=this.moving.length-1;i>=0;i--){
      const clump=this.moving[i];
      if(time-clump.brokenAt>.68){this.moving.splice(i,1);continue;}
      if(clump.brokenAt!==Infinity)continue;
      const age=time-clump.at;
      const {grade,crossfall}=skiSlope(clump.x,clump.y);
      clump.vx+=(crossfall*51+(wind?.x??0)*.20-clump.vx*.48)*dt;
      clump.vy+=(grade*132-clump.vy*.45)*dt;
      clump.x+=clump.vx*dt;
      clump.y+=clump.vy*dt;
      clump.phase+=Math.hypot(clump.vx,clump.vy)*dt/clump.radius;
      const close=Math.hypot(clump.x-x,clump.y-y);
      const hit=age>.23&&run.onSkis&&!run.finished&&run.lift<clump.radius+4&&close<clump.radius+12;
      const water=inSkiCreek(clump.x,clump.y);
      if(hit||age>2.65+clump.radius*.105||water||!canStand(clump.x,clump.y,4)){
        clump.brokenAt=time;
        if(hit){run.vx*=.96;run.vy*=.96;run.speed*=.96;}
        if(!water&&close<420)field.deposit(clump.x,clump.y,clump.radius*1.6,clump.radius*1.1,clump.radius*.19);
      }
    }
  }

  private release(at:number,x:number,y:number,vx:number,vy:number,radius:number){
    if(this.moving.length>=7)return;
    this.moving.push({x,y,vx,vy,at,radius,phase:this.random()*6.28,brokenAt:Infinity});
  }
}
