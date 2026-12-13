import {abs,clamp,cos,ease,hypot,max,mix,rng,round,sin} from './math';
import {box,line,oval,type Ctx} from './ground';
import type {World,Prop} from './world';
import type {Atlas,Batch} from './batch';

import {treeCrown,type Sprite} from '../src/alpine-props';

const crowns=Array.from({length:18},(_,i)=>treeCrown(i<9?'fir':'tree',i%9));
const images=new Map<Sprite,HTMLImageElement>();
export const layers=(variant:number)=>crowns[variant].limbs;
export async function prepareTrees(){
  await Promise.all(crowns.flatMap(tree=>[tree.core,tree.rest,tree.top,...tree.limbs.map(l=>l.sprite)]).map(async sprite=>{
    const image=new Image();
    image.src=sprite.src;
    await image.decode();
    images.set(sprite,image);
  }));
}

export function firArt(a:Atlas){
  // The prologue's resting sprite is submitted once. Only disturbed trees
  // are split into their hinges.
  function add(name:string,sprite:Sprite){
    a.add(name,sprite.w/2,sprite.h/2,-sprite.x/2,-sprite.y/2,c=>
      c.drawImage(images.get(sprite)!,sprite.x/2,sprite.y/2));
  }
  crowns.forEach((tree,i)=>{
    const id='fir'+i;
    add(id,tree.rest);add(id+'core',tree.core);add(id+'top',tree.top);
    tree.limbs.forEach((l,k)=>add(id+'b'+k,l.sprite));
  });
  a.add('fir-shadow',108,67,13,16,c=>{
    for(let i=0;i<35;i++){
      const x=round(i*2.08),y=round(i*.88);
      const n=(1-i*.023)*(11+4*sin(i*1.8));
      line(c,'#2b5687',x,y,x+8,y-n,2);
      line(c,'#2b5687',x,y,x-5,y+n,2);
      oval(c,'#2b5687',x,y,n*.66,n*.77);
    }
  });
  a.add('glow',114,114,57,57,c=>{
    const g=c.createRadialGradient(0,0,0,0,0,56);
    g.addColorStop(0,'#ffec8ebf');g.addColorStop(.24,'#ffc05666');g.addColorStop(.56,'#ffa65424');g.addColorStop(1,'#ffac3600');
    c.fillStyle=g;c.fillRect(-57,-57,114,114);
  });
}

// The trunk drives the base of each loaded spring. A tip brushing the body
// receives a velocity impulse. As snow falls away the natural frequency rises.

export function bendTrees(w:World,dt:number){
  for(const p of w.objects){
    if(p.kind!=='fir'&&p.kind!=='palm')continue;
    const dx=w.x-p.x,dy=w.y-p.y;
    if(abs(dx)>420||abs(dy)>400)continue;
    const wind=w.wind*(sin(w.time*1.4+p.phase)+.56*sin(w.time*3+p.x*.018));
    p.speed+=((wind*1.5-p.bend)*26-4*p.speed)*dt;
    p.bend+=p.speed*dt;
    if(!p.limbs.length)continue;
    const local=abs(dx)<65*p.scale&&abs(dy)<48*p.scale;
    if(!local&&abs(p.speed)<9&&abs(dx)>172)continue;
    for(const l of p.limbs){
      const x=l.x*p.scale,y=l.depth*p.scale;
      const height=l.height*p.scale;
      const overlap=local&&height>w.z&&height<w.z+(w.roll?16:47)?ease(19,3,hypot(dx-x,dy-y)):0;
      const k=l.stiffness/(.8+l.snow*.58);
      const gust=sin(w.time*3+l.phase)*w.wind*2.7;
      const target=overlap*(-8+w.vy*.08)+wind+gust+p.speed*.18*l.sign;
      l.speed+=((target-l.offset)*k-l.speed*7.2)*dt;
      l.offset+=l.speed*dt;
      if(l.snow>.4&&(abs(l.speed)>25||overlap>.59&&w.gait>.31||wind>.89&&l.phase>6.25)&&w.particles.length<400){
        const xx=p.x+x,yy=p.y+y;
        w.burst(xx,yy,height,'powder',8,44);
        if(l.snow>.8&&w.random()<.14)w.emit('snow',xx,yy,.45,.64);
        l.snow=.04;
        if(hypot(w.x-xx,w.y-yy)<13)w.coat=clamp(w.coat+.24);
      }else l.snow=clamp(l.snow+dt*.016);
    }
  }
}

export function fir(b:Batch,w:World,p:Prop,over:boolean){
  const dx=abs(w.x-p.x),dy=p.y-w.y,s=p.scale;
  const near=over?ease(2,34*s,dx+max(0,dy-93*s)*.58):1;
  const id='fir'+p.variant,sprites=b.atlas.entries;
  const tilt=p.bend*.01+(p.fall?p.fallDir*p.fall*p.fall*1.55:0);
  const draw=(name:string,x=p.x,y=p.y,rot=tilt)=>b.draw(sprites.get(name)!,x,y,s,mix(.21,1,near),rot,1,over);
  if(p.fall||near<1||dx>65*s||abs(dy)>50*s){
    draw(id);return;
  }
  draw(id+'core');
  const shapes=layers(p.variant);
  for(let i=0;i<p.limbs.length;i++){
    const l=p.limbs[i],a=tilt+l.sign*clamp(l.offset*.023,-.54,.54);
    const x=shapes[i].root[0]*s*.5,y=shapes[i].root[1]*s*.5;
    draw(id+'b'+i,p.x+(cos(tilt)-cos(a))*x-(sin(tilt)-sin(a))*y,
        p.y+(sin(tilt)-sin(a))*x+(cos(tilt)-cos(a))*y,a);
  }
  draw(id+'top');
}
export function flurries(c:Ctx,w:World,left:number,top:number,W:number,H:number){
  const count=round(W*H*.0022);
  for(let i=0;i<count;i++){
    const layer=i%5,speed=11+layer*7;
    const x=(i*173.35+(w.time*24-8*cos(w.time*1.3)+sin(i+w.time)*7)*speed*.034-left*(1+layer*.05))%(W+8);
    const y=(i*67.7+w.time*speed-top*(1+layer*.05))%(H+8);
    const len=layer===4?2:1;
    c.globalAlpha=.48+.31*sin(i+w.time*1.5);
    box(c,'#fff',left+(x+W+8)%(W+8)-4,top+(y+H+8)%(H+8)-4,len,len);
  }
  c.globalAlpha=1;
}
