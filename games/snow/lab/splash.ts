import {abs,clamp,cos,ease,hash,max,noise,rng,round,sin,sqrt,TAU} from './math';
import {box,line,type Ctx} from './ground';
import {depth} from './tide';
import type {World} from './world';

type Stream={dx:number;dy:number;height:number;start:number;life:number;width:number;phase:number};
type Drop=Stream & {wet:boolean};
const rise=(p:number)=>4*p*(1-p);
const drift=(p:number)=>p*(1.55-.55*p);
const white='#fffff6',mint='#bafff6',blue='#419db9';

// A sheet of water stretches into separate lobes. Each one leaves the
// surface, thins at its neck and sheds beads following the same arc.
export class WaterSplash{
  age=0;
  readonly streams:Stream[]=[];
  readonly drops:Drop[]=[];
  readonly scale:number;
  readonly collapse:number;
  constructor(public x:number,public y:number,public seed:number,water:number){
    const r=rng(seed),deep=ease(1,28,water);
    this.scale=.64+.36*deep;
    this.collapse=.73*sqrt(this.scale);
    const add=(angle:number,reach:number,height:number,width:number,delay:number)=>{
      const h=height*this.scale;
      const s={dx:cos(angle)*reach,dy:sin(angle)*reach*.56,height:h,
        life:sqrt(h/128),start:delay,width,phase:r()*90};
      this.streams.push(s);
      // Spray breaks away in families instead of an even radial distribution.
      for(let j=0;j<12;j++){
        const a=angle+(r()-.5)*.75,d=reach*(.78+r()*.6)+10+r()*36;
        const z=h*(.55+r()*.82);
        this.drops.push({dx:d*cos(a),dy:d*sin(a)*.56,height:z,life:sqrt(z/128),
          width:j<3?2+r()*1.4:.75+r()*1.22,phase:r(),start:delay+r()*.12,wet:false});
      }
    };
    // Uprushing core, leaning fingers and a lower, fast outward skirt.
    for(let i=0;i<8;i++){
      const side=i%2?Math.PI:0;
      add(side+r()*.9-.45,11+i*6,110-i*6+r()*14,10-i*.7,.02+r()*.065);
    }
    for(let i=0;i<12;i++)add((i+r()*.65)*TAU/12,50+r()*42,34+r()*45,4+r()*4,r()*.065);
    for(let i=0;i<11;i++)add((i+r()*.7)*TAU/11,65+r()*30,10+r()*19,3+r()*2,r()*.04);
    // A smaller crown catches the falling column.
    for(let i=0;i<8;i++)add(i*TAU/8,22+r()*21,6+r()*11,this.scale*5,this.collapse+r()*.1);
    this.streams.sort((a,b)=>a.dy-b.dy);
  }
  step(w:World,dt:number){
    const prev=this.age,t=this.age+=dt;
    if(prev<this.collapse&&t>=this.collapse){
      w.emit('splash',this.x,this.y,.67,.91);
      w.ripples.impulse(this.x,this.y,5);
    }
    for(const d of this.drops){
      const end=d.start+d.life;
      if(prev>=end||t<end)continue;
      const x=this.x+d.dx,y=this.y+d.dy;
      d.wet=depth(x,y,w.time)>0&&w.reef.distance(x,y)>0;
      if(d.wet&&d.width>=2)w.ripples.impulse(x,y,.38*d.width);
    }
    return t<2.35;
  }
  surface(c:Ctx){
    for(const d of this.drops){
      const t=this.age-d.start-d.life;
      if(!d.wet||t<0||t>.32||d.width<1.6)continue;
      const x=this.x+d.dx,y=this.y+d.dy,p=t/.32;
      const r=1+p*3*d.width;
      c.globalAlpha=ease(1,.15,p);
      for(let i=0;i<13;i++){
        const a=i/13*TAU+d.phase;
        if(i%5===0)continue;
        box(c,i<6?mint:white,x+r*cos(a),y+r*.4*sin(a),2,1);
      }
      if(p<.44){
        const lift=d.width*1.6*rise(p/.44);
        box(c,white,x-1,y-lift,2,lift);box(c,mint,x+2,y-lift-2);
      }
    }
    c.globalAlpha=1;
  }
  paint(c:Ctx){
    const t=this.age;
    if(t>1.45)return;
    const x=round(this.x),y=round(this.y);
    // Warm light is visible for a moment between the base and the spray.
    if(t<.14){
      c.globalAlpha=ease(.14,.02,t);
      for(let j=-10;j<=10;j++){
        const w=round(30*sqrt(1-j*j/105));
        box(c,'#fff199ad',x-w,y+j-4,2*w);
        box(c,'#fffde2',x-w*.6,y+j-5,1.2*w);
      }
      c.globalAlpha=1;
    }
    if(t<1.23)paintStreams(c,x,y,this.streams,t);
    for(const d of this.drops){
      const p=(t-d.start)/d.life;
      if(p<0||p>=1)continue;
      const u=drift(p),xx=x+d.dx*u,yy=y+d.dy*u-d.height*rise(p);
      const tail=max(0,p-.007*d.width/d.life),v=drift(tail);
      const tx=x+d.dx*v,ty=y+d.dy*v-d.height*rise(tail);
      if(d.width>1.8){
        line(c,blue,xx,yy+1,tx,ty+1,d.width);
        line(c,mint,xx,yy,tx,ty,d.width);
        line(c,white,xx,yy,tx,ty,1);
        box(c,blue,xx-1,yy+1,d.width+1,d.width);box(c,mint,xx-1,yy,d.width+1,d.width);box(c,white,xx-1,yy-1,2,2);
      }else if(d.width>1.15)line(c,d.phase<.27?mint:white,xx,yy,tx,ty);
      else box(c,white,xx,yy,1,1+d.phase);
    }
  }
}

// One reusable pixel buffer, painted back to front. The moving texture is
// indexed by distance along a stream so highlights rise with the water.
const W=232,H=218,base=158;
let canvas:Ctx,field:ImageData,rgba:Uint32Array;
const shades=[0xe7a4752b,0xf1c6a738,0xf9dbca5c,0xffe6ed96,0xfff5ffcb,0xfffbffff];
function paintStreams(c:Ctx,x:number,y:number,streams:Stream[],t:number){
  if(!canvas){
    const sheet=document.createElement('canvas');
    sheet.width=W;sheet.height=H;
    canvas=sheet.getContext('2d')!;field=canvas.createImageData(W,H);
    rgba=new Uint32Array(field.data.buffer);
  }
  rgba.fill(0);
  for(const s of streams){
    const p=(t-s.start)/s.life;
    if(p<=0||p>=1)continue;
    const length=drift(p),z=s.height*rise(p);
    const thin=ease(.87,.23,p),breakup=1-thin;
    const steps=round(max(8,abs(s.dx*length),abs(s.dy*length-z),z));
    const radius=s.width*ease(0,.14,p)*(.07+.93*thin);
    for(let j=0;j<=steps;j++){
      const q=j/steps,lane=s.phase+q*7;
      const bulge=noise(lane,p*2.8);
      const r=radius*(1.46-1.22*q+bulge*.72+ease(.89,1,q)*.34);
      if(r<.62||bulge+q*.13<breakup*.77)continue;
      const u=length*(.18+.82*q*q),foam=ease(.58,1,q);
      const cx=round(W/2+s.dx*u+(bulge-.5)*r*1.28);
      const cy=round(base+s.dy*u-z*q-9*p*q*(1-q));
      const size=round(r);
      for(let k=-size;k<=size;k++){
        if(cy+k<0||cy+k>=H)continue;
        const width=round(sqrt(max(0,(r+.25)**2-k*k)));
        const offset=(cy+k)*W+cx;
        for(let i=-width;i<=width;i++){
          const side=i/r;
          const grain=hash(cx+i,cy+k+round(t*49)+round(s.phase));
          const edge=abs(side)>.81||k/r<-.68;
          const light=1.92-side*1.48+foam*2.05+(edge?1.45:0)+(bulge-.5)*1.55+(grain-.5)*1.05;
          rgba[offset+i]=shades[clamp(round(light),0,5)];
        }
      }
    }
  }
  canvas.putImageData(field,0,0);
  c.drawImage(canvas.canvas,x-W/2,y-base);
}
