import {abs,clamp,cos,DEPTH,ease,floor,hypot,max,min,mix,noise,PI,rng,round,sin,TAU,type XY} from './math';
import {depth} from './tide';
import {Cloud} from './cloud';
import {WaterSplash} from './splash';
import {box,line,oval,type Ctx} from './ground';
import type {World} from './world';

export type Payload='lemon'|'fire'|'smoke';
type Flight=XY & {payload:Payload;x0:number;y0:number;z0:number;arc:number;duration:number;age:number};
type Flash=XY & {age:number;seed:number};
const trajectory=(f:Flight,p:number)=>({
  x:mix(f.x0,f.x,p),y:mix(f.y0,f.y,p),z:f.z0*(1-p)+4*p*(1-p)*f.arc,
});
export function throwPath(w:World,offset:XY):Flight{
  const dist=hypot(offset.x,offset.y/DEPTH),ratio=clamp(dist,12,175)/(dist||1);
  const x=w.x+offset.x*ratio,y=w.y+offset.y*ratio;
  const length=hypot(x-w.x,y-w.y);
  return {x,y,payload:w.bursts.payload,x0:w.x+cos(w.angle)*9,y0:w.y+sin(w.angle)*7,z0:20+w.z,
    arc:14+length*.21,duration:.32+length*.0027,age:0};
}

function item(c:Ctx,x:number,y:number,angle:number,type:Payload){
  c.save();c.translate(round(x),round(y));c.rotate(angle);
  if(type!=='lemon'){
    box(c,'#242333',-4,-4,9,10);box(c,'#29293c',-2,-8,5,4);
    box(c,type==='fire'?'#d94424':'#7893aa',-3,-3,7,8);
    box(c,type==='fire'?'#ffc03a':'#d7e7e8',-3,-1,7,3);box(c,'#fffada',-2,-3,1,6);
    if(type==='fire')box(c,'#ff9329',-1,-10,3,6);
    c.restore();return;
  }
  oval(c,'#222832',0,0,4.2,5);
  oval(c,'#597132',0,0,3.2,4.1);
  oval(c,'#97ab3a',-1,-1,2.1,2.8);
  box(c,'#f3d54c',-3,-2,7,2);box(c,'#feffac',-2,-3,2,2);
  box(c,'#222d33',-2,-6,5,2);box(c,'#80928b',-1,-6,3);
  c.restore();
}
export class Bursts{
  payload:Payload='lemon';
  clouds:Cloud[]=[];
  preview?:Flight;
  flights:Flight[]=[];
  flashes:Flash[]=[];
  splashes:WaterSplash[]=[];
  marks:Flash[]=[];
  wait=0;
  private buffered?:XY & {payload:Payload};
  cancel(){this.buffered=undefined;this.preview=undefined}
  step(w:World,dt:number){
    this.wait=max(0,this.wait-dt);
    if(w.swimming||w.revive)this.cancel();
    if(this.buffered&&!this.wait&&!w.roll){
      const target=this.buffered;
      this.buffered=undefined;
      this.release(w,{x:target.x-w.x,y:target.y-w.y},target.payload);
    }
    for(const f of this.flights){
      f.age+=dt;
      if(f.age>=f.duration)this.explode(w,f);
    }
    this.flights=this.flights.filter(f=>f.age<f.duration);
    this.flashes=this.flashes.filter(f=>(f.age+=dt)<1.9);
    if(this.clouds.length)this.clouds=this.clouds.filter(s=>s.step(w,dt));
    if(this.splashes.length)this.splashes=this.splashes.filter(s=>s.step(w,dt));
  }
  release(w:World,offset:XY,payload=this.payload){
    this.preview=undefined;
    if(w.swimming||w.revive)return;
    if(w.patrol?.active&&(!w.patrol.canThrow||payload!=='fire'||this.flights.length))return;
    const flight=throwPath(w,offset);flight.payload=payload;
    if(this.wait||w.roll){
      // Buffer one action, keeping the selected ground point while moving.
      this.buffered={x:flight.x,y:flight.y,payload};return;
    }
    this.flights.push(flight);this.wait=.65;
    w.emit('swing',w.x,w.y,.53,.8);
  }
  private explode(w:World,at:Flight){
    const {x,y}=at,water=w.winter?0:depth(x,y,w.time);
    const event={x,y,seed:w.serial++*35+101,age:0};
    const wet=water>1&&w.reef.distance(x,y)>0;
    if(at.payload!=='lemon'){
      const smoke=at.payload==='smoke';
      if(!smoke)w.patrol?.impact(w,at);
      if(wet){
        w.ripples.impulse(x,y,5);w.burst(x,y,2,'spray',30,95);
        w.emit('splash',x,y,.78,.85);
      }else w.emit(smoke?'tool':'cracky',x,y,.8,smoke?.7:1.55);
      if(!wet||smoke)this.clouds.push(new Cloud(x,y,event.seed,smoke));
      return;
    }
    if(wet){
      this.splashes.push(new WaterSplash(x,y,event.seed,water));
      w.ripples.impulse(x,y,11);
      w.emit('boom',x,y,.76,.68);
      w.emit('splash',x,y,1,.69);
    }else{
      this.flashes.push(event);
      w.emit('boom',x,y,1);
      if(w.winter)w.print(x,y,20);
      else if(water<=1)this.marks.push(event);
      if(this.marks.length>18)this.marks.shift();
      w.burst(x,y,3,w.winter?'powder':'sand',76,106);
    }
    const force=(p:XY)=>clamp(1-hypot(p.x-x,(p.y-y)/DEPTH)/81);
    w.shakeCam=1+3.1*force(w);
    for(const e of w.targets){
      const k=force(e);
      if(!e.hp||!k)continue;
      const a=Math.atan2(e.y-y,e.x-x);
      e.hit(w,Math.ceil(k*6),cos(a),sin(a));
    }
    for(const c of w.chairs){
      const amount=force(c);if(!amount)continue;
      const a=Math.atan2(c.y-y,c.x-x);
      c.hit(w,x,y,cos(a),sin(a),140+amount*192);
      for(const j of c.joints)j.stress+=amount*1.6;
    }
    for(const b of w.balls){
      const f=force(b),a=Math.atan2(b.y-y,b.x-x);
      b.vx+=cos(a)*f*241;b.vy+=sin(a)*f*199;b.vz+=f*177;
    }
    for(const f of w.prints)if(force(f)>.56)f.life=0;
    for(const p of w.objects){
      const k=force(p);
      if(k>.12)w.damage(p,Math.ceil(k*11),p.x-x);
    }
    w.objects=w.objects.filter(o=>{
      const k=force(o);
      if(!k)return true;
      if(o.kind==='green')o.speed+=Math.sign(o.x-x)*k*25;
      if(o.kind==='fir'||o.kind==='palm'){
        o.speed+=(o.x>x?1:-1)*k*82;
        for(const limb of o.limbs)limb.speed+=k*141*(limb.sign<0?1:-1);
        if(o.kind==='palm')w.burst(o.x,o.y,64,'leaf',14,54);
      }
      if(k>.25&&['parasol','board','cooler','green'].includes(o.kind)){
        w.burst(o.x,o.y,9,o.kind==='green'?'leaf':'chip',14,100);
        if(o.kind==='parasol')w.burst(o.x,o.y,38,'cloth',22,98);
        return false;
      }
      return true;
    });
  }
  ground(c:Ctx,w:World){
    for(const s of this.splashes)s.surface(c);
    for(const f of this.marks){
      if(!w.winter&&depth(f.x,f.y,w.time)>0)continue;
      const r=rng(f.seed);
      const rim=w.winter?'#f7ffff':'#fff3c9';
      for(let i=0;i<80;i++){
        const a=i/80*TAU,d=18+r()*12;
        oval(c,rim,f.x+cos(a)*d,f.y+sin(a)*d*.61,r()*3,1);
      }
      for(let i=0;i<22;i++){
        const x=f.x+r()*28-14,y=f.y+r()*13-6;
        oval(c,w.winter?'#4b729927':'#6d402126',x,y,8+r()*8,5+r()*4);
      }
      for(let i=0;i<28;i++)box(c,'#3b2b324d',f.x+r()*44-22,f.y+r()*18-9,1+r()*3,1);
    }
    for(const f of this.flights){
      const pos=trajectory(f,f.age/f.duration);
      oval(c,'#24192575',pos.x,pos.y,5,2);
    }
  }
  paint(c:Ctx,w:World){
    const f=this.preview;
    if(f){
      for(let i=0;i<44;i++){
        const angle=i*TAU/44+w.time;
        const x=f.x+cos(angle)*21,y=f.y+sin(angle)*13;
        box(c,'#452e2c',x-1,y-1,4,3);
        box(c,'#ffb541',x,y,3,2);
      }
      for(let i=1;i<=16;i++){
        const p=trajectory(f,(i+(w.time*8)%1-1)/16);
        box(c,'#5e3d31',p.x-1,p.y-p.z-1,4,4);
        box(c,'#fff4b1',p.x,p.y-p.z,2,2);
      }
      box(c,'#ff6435',f.x-5,f.y-1,11,3);box(c,'#ff6435',f.x-1,f.y-5,3,11);
    }
    for(const b of this.flights){
      for(let i=5;i>0;i--){
        const p=trajectory(b,clamp((b.age-i*.018)/b.duration));
        box(c,'#ffec9787',p.x,p.y-p.z,2,2);
      }
      const pos=trajectory(b,b.age/b.duration);
      item(c,pos.x,pos.y-pos.z,b.age*12,b.payload);
    }
    for(const s of this.clouds)s.paint(c);
    for(const b of this.flashes)explosion(c,b);
  }
}

const size=208;
const half=size/2;
let layer:Ctx;
let field:ImageData;
const hot=['302636','412d40','563242','713541','9b3333','cb3522','ee4717','ff6b15','ff9416','ffba28','ffdf45','ffef85','fff9c4','fffef2'];
const smoke=['282838','333143','403849','514251','634b54','825c60','a27567','c49373','e1b380'];
const colors=(codes:string[])=>codes.map(s=>{
  const u=parseInt(s,16);return (u>>16)|u&0xff00|(u&255)<<16;
});
const flame=colors(hot),soot=colors(smoke);
const density=new Float32Array(size*size),heat=new Float32Array(size*size);
function billows(c:Ctx,b:Flash,t:number){
  if(!layer){
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=size;layer=sheet.getContext('2d')!;field=layer.createImageData(size,size);
  }
  const pixels=new Uint32Array(field.data.buffer);
  pixels.fill(0);density.fill(0);heat.fill(0);
  const r=rng(b.seed);
  // Overlapping plumes contribute to the same density and temperature fields.
  // Advect the noise upward faster at the core than at the cooling rim.
  for(let i=0;i<34;i++){
    const a=TAU*r(),radius=10+r()*15,travel=9+r()*31;
    const start=r()*.125,life=.76+r()*.92,up=23+r()*48;
    const age=t-start;
    if(age<=0||age>=life)continue;
    const expansion=1-Math.exp(-age*12);
    const drift=12*age;
    const cx=round(half+cos(a)*travel*expansion+drift+sin(a+age*7)*4*age);
    const cy=round(143-10+sin(a)*travel*.62*expansion-up*age);
    const scale=radius*expansion*(1+.52*age)*ease(life,life*.46,age);
    const temperature=ease(.64,.09,age)*(.78+.46*sin(a*7));
    const ny=1.04;
    const w=round(scale*1.14),h=round(w*ny);
    for(let j=max(0,cy-h);j<=min(size-1,cy+h);j++){
      const v=((j-cy)/(scale*ny))**2;
      for(let x=max(0,cx-w);x<=min(size-1,cx+w);x++){
        const d=1-((x-cx)/scale)**2-v,k=j*size+x;
        if(d>0){
          density[k]=max(density[k],d)+min(density[k],d)*.085;
          heat[k]=max(heat[k],d*temperature);
        }
      }
    }
  }
  for(let j=1;j<size-1;j++)for(let i=1;i<size-1;i++){
    const k=j*size+i,vol=density[k];
    if(vol<.002)continue;
    const x=i+b.seed,y=j+t*55;
    const puff=noise(x*.105,y*.096)-.5;
    const grit=noise(x*.27+puff,y*.26+t*8)-.5;
    const turbulence=puff*.41+grit*.28+(noise(x*.55,y*.54)-.5)*.11;
    const vapor=vol+turbulence;
    if(vapor<.115)continue;
    const normal=(density[k+1]+density[k+size]-density[k-1]-density[k-size])*5;
    const value=heat[k]+turbulence*.98;
    const curl=clamp(normal*.2+vapor*.29+puff*.28+grit*.17+.16);
    const inner=ease(.43,.025,t)*ease(52,0,hypot(i-half,j-137));
    const temp=value+inner*.94;
    const alpha=round(255*ease(1.7,.74,t)*ease(.11,.18,vapor));
    let color=soot[round(curl*8)];
    if(t<.72&&temp>.20&&heat[k]>.018){
      color=flame[round(clamp((temp-.17)*1.17)*(flame.length-1))];
    }
    pixels[k]=color|alpha<<24;
  }
  layer.putImageData(field,0,0);
  c.drawImage(layer.canvas,round(b.x)-half,round(b.y)-143);
}
function explosion(c:Ctx,b:Flash){
  const t=b.age,r=rng(b.seed),{x,y}=b;
  if(t<.5){
    const d=88*(1-(1-t/.5)**3);
    for(let i=0;i<210;i++){
      const a=i*TAU/210,len=d+sin(i*1.4)*1.3;
      c.globalAlpha=ease(.5,.12,t)*(.34+r()*.6);
      box(c,'#fff6b8',x+cos(a)*len,y+sin(a)*len*.61,3,2);
    }
    c.globalAlpha=1;
  }
  if(t<.62){
    const glow=c.createRadialGradient(x,y-17,0,x,y-17,103);
    glow.addColorStop(0,'#fff487');glow.addColorStop(.58,'#ffb31699');
    glow.addColorStop(1,'#ffac3600');
    c.fillStyle=glow;c.globalAlpha=ease(.62,.07,t);c.fillRect(x-103,y-120,206,206);c.globalAlpha=1;
    const envelope=ease(.44,.07,t);
    for(let i=0;i<23;i++){
      const a=i/23*TAU+.12*r(),len=(46+r()*57)*envelope,dx=cos(a),dy=sin(a)*.78;
      for(let j=0;j<len;j++){
        const radius=(1-j/len)**1.35*9+1;
        const color=j/len>.62?'#ffe562':'#fff3a1';
        box(c,color,x+dx*j-radius,y-14+dy*j-radius,radius*2,radius*2);
      }
    }
  }
  // Trails rise with individual fragments, then lose heat as they fall.
  const trails=rng(b.seed+123);
  for(let i=0;i<14;i++){
    const a=trails()*TAU,v=44+trails()*126,vz=55+trails()*145;
    const age=t-trails()*.09;
    if(age<0||age>1.16)continue;
    for(let j=11;j>=0;j--){
      const u=age-j*.021,h=u*(vz-177*u);
      if(u<=0||h<0)continue;
      const d=v*(1-Math.exp(-u*2.7))*.67;
      const xx=x+d*cos(a)+j*age*2,yy=y+d*sin(a)*DEPTH-h;
      const r=1+j*.35+age*2;
      if(j===0){
        c.globalAlpha=ease(1.16,.63,age);
        box(c,'#472e35',xx-1,yy-1,4,3);
        box(c,age<.4?'#fff39c':'#d06939',xx,yy,2);
      }else{
        c.globalAlpha=(1-j/12)*ease(.9,.1,age)*.69;
        oval(c,j<4&&age<.39?'#ff8b32':j<8?'#533f4a':'#aa8981',xx,yy,r,r*.79);
      }
    }
  }
  c.globalAlpha=1;
  billows(c,b,t);
  const seed=rng(b.seed+511);
  for(let i=0;i<153;i++){
    const a=seed()*TAU,speed=seed()*147+48,delay=seed()*.24;
    const age=t-delay,duration=.24+seed()*.71;
    if(age<=0||age>duration)continue;
    const distance=(1-Math.exp(-age*3.1))*speed*.63;
    const xx=x+cos(a)*distance,yy=y-7+sin(a)*distance*.64-speed*age*.44+111*age*age;
    const white='#ffffa0';
    if(i%4===0){
      const len=(1-age/duration)*9;
      line(c,'#c94321',xx,yy,xx-cos(a)*len,yy-sin(a)*len,2);
      line(c,'#ffbf2c',xx,yy,xx-cos(a)*len,yy-sin(a)*len);
      box(c,white,xx,yy,2,2);
    }else{
      box(c,i%3===0?'#572d35':'#ff7617',xx,yy,2,2);
      box(c,white,xx,yy);
    }
  }
}
