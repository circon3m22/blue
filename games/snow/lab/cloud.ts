import {abs,clamp,cos,DEPTH,ease,floor,hash,hypot,max,mix,noise,rng,round,sin,TAU,type XY} from './math';
import {box,oval,type Ctx} from './ground';
import {depth} from './tide';
import type {World} from './world';

type Patch=XY & {size:number;phase:number;delay:number;done:boolean};
export class Cloud{
  age=0;
  private patches:Patch[]=[];
  constructor(public x:number,public y:number,public seed:number,public smoke:boolean){
    const r=rng(seed);
    for(let i=0;i<36;i++){
      const a=i*2.4,d=Math.sqrt(i/36)*34;
      this.patches.push({x:x+d*cos(a),y:y+d*sin(a)*.58,size:4+r()*5,
        phase:r()*TAU,delay:d*.006,done:false});
    }
    this.patches.sort((a,b)=>a.y-b.y);
  }
  get radius(){return 52*ease(0,.64,this.age)*ease(6,4.55,this.age)}
  blocks(a:XY,b:XY){
    if(!this.smoke)return false;
    const dx=b.x-a.x,dy=(b.y-a.y)/DEPTH;
    const x=this.x-a.x,y=(this.y-a.y)/DEPTH;
    const p=clamp((x*dx+y*dy)/(dx*dx+dy*dy||1));
    return hypot(x-dx*p,y-dy*p)<this.radius;
  }
  step(w:World,dt:number){
    const tick=floor(this.age*2);
    this.age+=dt;
    if(this.smoke){this.x+=w.wind*dt*6;return this.age<6}
    if(w.ticks%6===0&&!w.winter){
      for(const p of this.patches)if(!p.done&&depth(p.x,p.y,w.time)>1)p.done=true;
    }
    if(floor(this.age*2)!==tick){
      w.emit('cracky',this.x,this.y,.14,.95);
      for(const crab of w.targets){
        if(crab.hp&&this.patches.some(p=>!p.done&&hypot(p.x-crab.x,p.y-crab.y)<12))crab.hit(w,1,0,0);
      }
    }
    return this.age<3.6;
  }
  paint(c:Ctx){
    const t=this.age;
    if(this.smoke){
      const size=this.radius,opacity=ease(0,.32,t)*ease(6,4.55,t);
      if(size<1)return;
      const tones=['#5e6277','#7c8093','#9699ab','#acafbe','#c9ccd7','#e8e7e8'];
      c.globalAlpha=opacity*.92;
      for(let j=-1.64*size;j<size*.54;j+=2){
        for(let i=-1.35*size;i<size*1.35;i+=2){
          const u=i/size,v=(j/size+.52)*1.24;
          const a=noise(u*3+this.seed-t*.45,v*3+t*.52);
          const b=noise(u*7+a*2,v*7+t*1.4);
          const d=1-u*u-v*v+(a-.5)*.84+(b-.5)*.44;
          if(d<0)continue;
          const lit=clamp(.42-.15*u-.24*v+.38*(a-.5)+.46*(b-.5)+.15*d);
          box(c,tones[round(lit*5)],this.x+i,this.y+j,2,2);
        }
      }
      c.globalAlpha=1;
      return;
    }
    for(const p of this.patches){
      const v=t-p.delay;if(v<0||p.done)continue;
      const power=ease(0,.09,v)*ease(3.28+sin(p.phase)*.24,2.38,v);
      const h=round(power*p.size*(2.45+.84*sin(t*12+p.phase)+.53*cos(t*22+p.phase)));
      if(h<1)continue;
      oval(c,'#f4561a87',p.x,p.y,p.size*1.4*power,p.size*.55*power);
      for(let i=0;i<h;i++){
        const f=i/h,x=p.x+f*(3+3*sin(i*.27-t*13+p.phase)),y=p.y-i;
        const r=p.size*power*(1-f)*(.59+.45*noise(f*5,t*12+p.phase));
        box(c,'#db3d28',x-r,y,r*2+1);
        box(c,'#ff9128',x-r*.8,y,r*1.6);
        if(f<.62)box(c,f<.25?'#fff5b2':'#ffdc50',x-r*.52,y,r);
      }
      const lift=(t*2+p.phase)%1;
      if(lift<.78)box(c,'#ffb321',p.x+lift*9,p.y-h-lift*19,1,2);
    }
  }
}
