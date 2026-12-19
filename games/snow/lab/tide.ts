import type {WaterSplash} from './splash';
import {abs,clamp,cos,ease,floor,mix,noise,round,sin,TAU} from './math';

import {seaDistance,delta,onPier} from './coast';
export {shore} from './coast';
export function swash(x:number,t:number,storm=0){
  const wave=10*sin(t*1.6+x*.012)+5*sin(t*2.35-x*.019)+2*sin(t*3.3+x*.058);
  return wave*(1.15+storm*.67)+storm*(7+11*sin(t*1.93+x*.016+sin(x*.037)));
}
export function depth(x:number,y:number,t:number,storm=0){
  if(onPier(x,y))return 0;
  const d=seaDistance(x,y);
  return Math.max(0,d+swash(x,t,storm)*ease(76,0,d)+storm*ease(0,25,d)*swell(x,d,t)*2.5)*.43;
}
export function swell(x:number,d:number,t:number){
  return sin(d*.129+t*2.05+x*.012)*1.8+1.15*sin(d*.094+t*1.56-x*.022);
}

// Finite differences on a two-pixel grid. It follows the swimmer in blocks,
// retaining the overlapping wave field. Damping at the edge absorbs reflections.
const N=152,cell=2;
export class Ripples {
  x=-N;y=-N;
  h=new Float32Array(N*N);
  v=new Float32Array(N*N);
  wet=new Float32Array(N*N);
  private solid=new Uint8Array(N*N);
  private mapped=false;
  constructor(private reef:Reef){}
  ticks=0;
  center(x:number,y:number,t:number){
    const left=round(x/48)*48-N,top=round(y/48)*48-N;
    const dx=(left-this.x)/cell,dy=(top-this.y)/cell;
    if(dx||dy){
      for(const field of [this.h,this.v]){
        const prev=field.slice();
        for(let j=0;j<N;j++)for(let i=0;i<N;i++){
          field[i+j*N]=i+dx<0||i+dx>=N||j+dy<0||j+dy>=N?0:prev[i+dx+(j+dy)*N];
        }
      }
      this.x=left; this.y=top;
    }
    if(!this.mapped||dx||dy){
      // Rasterise the same submerged contours used for the visible whitewater.
      // Rebuild only when the moving grid shifts, never per substep.
      this.mapped=true;
      this.solid.fill(0);
      for(const p of this.reef.patches){
        if(p.x>left+N*cell||p.x+p.size<left||p.y>top+N*cell||p.y+p.size<top)continue;
        for(let j=0;j<N;j++)for(let i=0;i<N;i++){
          if(Reef.load(p,left+i*cell,top+j*cell)<0)this.solid[i+j*N]=1;
        }
      }
    }
    if(dx||dy||this.ticks++%5===0){
      for(let i=0;i<N;i++){
        const sx=left+i*cell,wash=swash(sx,t);
        for(let j=0;j<N;j++){
          const d=seaDistance(sx,top+j*cell)+wash;
          this.wet[i+j*N]=d>0&&!this.solid[i+j*N]?.11+.24*clamp(d/30):0;
        }
      }
    }
  }
  impulse(x:number,y:number,energy:number){
    const a=round((x-this.x)/cell),b=round((y-this.y)/cell);
    if(a<3||a>=N-3||b<3||b>=N-3)return;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)this.v[a+i+(b+j)*N]+=energy*(1-(i*i+j*j)*.22);
  }
  step(x:number,y:number,t:number){
    this.center(x,y,t);
    const {h,v,wet,solid}=this;
    for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
      const k=j*N+i;
      if(!wet[k]){h[k]=v[k]=0;continue}
      // Zero normal velocity at rock faces reflects ripples into the water.
      const laplace=(solid[k-1]?h[k]:h[k-1])+(solid[k+1]?h[k]:h[k+1])
        +(solid[k-N]?h[k]:h[k-N])+(solid[k+N]?h[k]:h[k+N])-4*h[k];
      const edge=i<8||j<8||i>N-9||j>N-9;
      v[k]=(v[k]+wet[k]*laplace)*(edge?.74:.963);
    }
    for(let k=N;k<N*N-N;k++)h[k]=(h[k]+v[k])*.994;
  }
  at(x:number,y:number){
    const i=floor((x-this.x)/cell),j=floor((y-this.y)/cell);
    return i<1||j<1||i>=N-1||j>=N-1?0:this.h[i+j*N];
  }
}

const size=512;
const tile=new Float32Array(size*size),lace=new Float32Array(size*size);
// Periodic, stretched cellular caustics. The smallest cells are flecks of foam.
let causticsReady=false;
function bakeCaustics(){
 causticsReady=true;
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const k=i+j*size;
  const x=i/16,y=j/8;
  let a=10,b=10;
  for(let m=floor(y)-1;m<=floor(y)+1;m++)for(let n=floor(x)-1;n<=floor(x)+1;n++){
    const u=n+.1+.8*noise(n&31,m&63)-x,v=m+.1+.8*noise((n&31)+84,m&63)-y;
    const d=u*u+v*v;
    if(d<a){b=a;a=d}else if(d<b)b=d;
  }
  tile[k]=clamp(1-(b-a)*6)**2;
  lace[k]=noise(i/6,j/3)*.65+noise(i/2,j/1.6)*.35;
}
}
const rgb=(r:number,g:number,b:number)=>255<<24|clamp(b,0,255)<<16|clamp(g,0,255)<<8|clamp(r,0,255);
const palette=[[0,207,236,211],[14,154,229,205],[33,77,215,200],[57,27,193,195],[92,14,164,188],[150,13,127,178],[228,19,86,149],[312,18,66,125],[1024,16,56,105]];
const water=Array.from({length:1000},(_,i)=>{
  let j=1;while(palette[j][0]<i)j++;
  const b=palette[j],a=palette[j-1];
  return a.map((n,k)=>mix(n,b[k],(i-a[0])/(b[0]-a[0])));
});

// The shore curls into irregular tongues. The breakers slow down in the
// shallows and leave holes in the foam as the preceding wave recedes.
export function sea(pixels:Uint32Array,w:number,h:number,left:number,top:number,t:number,ripples:Ripples,storm=0){
  if(!causticsReady)bakeCaustics();
  const u=round(t*4),v=round(t*7),phase=t*2.05,drift=round(t*2);
  for(let i=0;i<w;i++){
    const x=left+i,wash=swash(x,t,storm);
    const wiggle=sin(x*.068+t*1.36)*2+sin(x*.135+t*2.3);
    const slope=wiggle-wash;
    const swellX=x*.012+phase+sin(x*.046+t)*.36;
    const washX=sin(x*.016-t*.4);
    for(let j=0;j<h;j++){
      const y=top+j,k=i+j*w;
      const n=lace[(x&511)+((y&511)<<9)];
      const mean=seaDistance(x,y),d=mean-slope+(n-.5)*5;
      if(d<0)continue;

      const drag=ease(0,58,d);
      const n2=lace[((x+u)&511)+(((y+v)&511)<<9)];
      const r=ripples.at(x,y);
      const a=sin(mean*.129+swellX+(n-.5)*.52+r*.13);
      const cross=sin(mean*.094+t*1.56-x*.022+washX*.2);
      const H=a*.64+cross*.36;
      const seafloor=water[clamp(floor(mix(d,mean,drag)+H*7+6*n-3),0,999)];
      const wx=x+round(a*4+cross*3+r),wy=y+round(cross*2+sin(x*.05+t)*2+r*.6);
      const net=tile[((wx+drift)&511)+(((wy+u)&511)<<9)];
      const sun=tile[((wx-u)&511)+(((wy-drift)&511)<<9)];
      const caustic=(net+sun*.6)*ease(145,20,mean);
      const peak=clamp((a-.74)*4.4)*ease(12,28,mean)*ease(96,34,mean);
      const wind=sin(y*.76+x*.087+phase*1.66+n2*4);
      const glitter=(wind*.5+.5)*(.5*n+.5*n2);
      const bright=glitter>.76||glitter>.66&&H>.47;
      let lum=H*9+(n-.5)*12+caustic*32+(wind>0?.5:0)*6+clamp(r,-4,4)*10;
      let foam=clamp((3.5-d)*.37+(n2-.36)*1.8)
        +clamp(1-d/17)*(.21+.86*net+n*n2)
        +peak*(.48+n2*.71+net*.36)+clamp((abs(r)-.75)*.32);
      // Wind-driven whitecaps travel shoreward in groups. Only the steep
      // windward slopes break. Advection makes the trailing foam disperse.
      if(storm){
        const breaker=clamp((a-.45)*2)*ease(0,20,d)*ease(126,46,d);
        lum+=storm*(breaker*66-18+27*cross);
        foam+=storm*(breaker*(.4+n2+.48*net)+ease(21,1,d)*.38);
      }
      if(storm&&mean>9){
        const windSea=storm*ease(9,50,mean);
        const group=sin(mean*.054+t*1.84+y*.024-x*.017+n*.28);
        const chop=sin(y*.17+x*.062+t*3.1+group*1.7+n2*.75);
        const crest=group*.61+a*.24+chop*.15;
        lum+=windSea*(crest*32+chop*8-12);
        foam+=windSea*clamp((crest-.49)*3.4)*(.14+.72*n2+.53*sun+.3*chop);
      }
      if(mean>75&&a>.85&&n>.58)lum+=19;
      if(bright)foam+=.28+(glitter-.66)*5;
      const marsh=delta(x,y);
      if(marsh){
        // A suspension of silt absorbs the caustics. Short broken
        // strips on the surface reflect the sky and passing ripples.
        const silt=lace[((x+round(t*2))&511)+(((y>>1)&511)<<9)];
        const streak=lace[(((x>>2)+round(t*3))&511)+(((y*2+round(r*2))&511)<<9)];
        const shallows=ease(66,0,d);
        const glint=streak>.71&&wind>.18?26:streak<.34?-8:0;
        const shade=H*4+clamp(r,-4,4)*10+silt*16+glint+shallows*14;
        const white=clamp(foam)*ease(.95,.12,marsh);
        pixels[k]=rgb(mix(mix(seafloor[1]+lum,248,white),50+shade+shallows*48,marsh),
          mix(mix(seafloor[2]+lum*.77,255,white),74+shade+shallows*22,marsh),
          mix(mix(seafloor[3]+lum*.58,254,white),58+shade-shallows*8,marsh));
        continue;
      }
      if(foam>.84){pixels[k]=0xfffaffff;continue}
      foam=foam>.55?.77:foam>.33?.45:foam*.3;
      pixels[k]=rgb(mix(seafloor[1]+lum,248,foam),mix(seafloor[2]+lum*.77,255,foam),mix(seafloor[3]+lum*.58,254,foam));
    }
  }
}

// Two broken crests, one from the displacement and one from falling water.
// Use the surf's foam texture, shore mask and wet sand boundary.
export function wake(pixels:Uint32Array,w:number,h:number,left:number,top:number,time:number,s:WaterSplash){
  const t=s.age,returning=Math.max(0,t-s.collapse);
  const reach=92+28*s.scale;
  const radius=reach*(1-Math.exp(-t*2.7)),extent=radius+13;
  const second=returning?16+returning*49:0;
  const fade=ease(1.65,.36,t),tail=ease(2.35,.96,t);
  const cx=s.x-left,cy=s.y-top,scroll=round(t*10);
  const y0=Math.max(0,floor(cy-extent*.62)),y1=Math.min(h,cy+extent*.62);
  for(let i=Math.max(0,floor(cx-extent));i<Math.min(w,cx+extent);i++){
    const x=left+i,dx=i-cx,waterline=-swash(x,time)+
      sin(x*.068+time*1.36)*2+sin(x*.135+time*2.3);
    for(let j=y0;j<y1;j++){
      const y=top+j,dy=(j-cy)/.57;
      const grain=lace[(x&511)+((y&511)<<9)];
      if(seaDistance(x,y)-waterline+(grain-.5)*5<0)continue;
      const d=Math.sqrt(dx*dx+dy*dy);
      if(d>extent)continue;
      const k=((x+scroll)&511)+(((y-scroll)&511)<<9);
      const n=lace[k],bubbles=tile[k],rough=(n-.5)*7+(grain-.5)*5;
      const crest=radius-d+rough+3*(bubbles-.3);
      const initial=fade*ease(-2,1,crest)*ease(9+12*grain,1,crest);
      const backwash=second?ease(0,.14,returning)*ease(9,1,abs(second-d-rough)):0;
      const churn=ease(9,35,radius)*ease(44+18*t,8,d+rough)*ease(radius+7,radius,d);
      const froth=initial+tail*(churn+.82*backwash);
      const edge=fade*ease(7,1,abs(crest+3))*(.5+n);
      if(froth+edge<.02)continue;
      const texture=froth*(.06+grain*.72+n*.61+bubbles*.95);
      const a=texture>.79?1:texture>.52?.76:texture>.23?.42:texture*.54;
      const index=i+j*w,old=pixels[index],shade=1-edge*.22;
      pixels[index]=rgb(mix((old&255)*shade,248,a),mix((old>>8&255)*shade,255,a),mix((old>>16&255)*shade,254,a));
    }
  }
}

// Cross-sections of partially submerged rock groups. The signed distance
// and the wake (behind each cluster, looking against the swell) are static.
export class Reef {
  patches:{x:number;y:number;size:number;field:Float32Array;shadow:Float32Array}[]=[];
  constructor(rocks:{x:number;y:number;scale:number}[]){
    for(const rock of rocks){
      if(seaDistance(rock.x,rock.y)<-40)continue;
      let patch=this.patches.find(p=>abs(p.x+p.size/2-rock.x)<76&&abs(p.y+p.size/2-rock.y)<70);
      if(!patch){
        const size=256;
        patch={x:round(rock.x)-128,y:round(rock.y)-128,size,
          field:new Float32Array(size**2).fill(60),shadow:new Float32Array(size**2)};
        this.patches.push(patch);
      }
      const {x,y,size,field,shadow}=patch;
      // Beyond these bounds the distance is saturated and the wake is zero.
      const left=Math.max(0,floor(rock.x-x)-98),right=Math.min(size,round(rock.x-x)+100);
      const top=Math.max(0,floor(rock.y-y)-53),bottom=Math.min(size,round(rock.y-y)+54);
      for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
        const dx=x+i-rock.x,dy=y+j-rock.y;
        const d=Math.sqrt(dx*dx+dy*dy*1.95*1.95)-rock.scale*13;
        const n=j*size+i;
        field[n]=Math.min(field[n],d);
        if(dy<0)shadow[n]=Math.max(shadow[n],ease(0,-10,dy)*ease(-47,-8,dy)*ease(rock.scale*19,0,abs(dx-dy*.31)));
      }
    }
  }
  static load(p:{field:Float32Array;x:number;y:number;size:number},x:number,y:number){
    const i=round(x-p.x),j=round(y-p.y);
    return i<0||j<0||i>=p.size||j>=p.size?60:p.field[j*p.size+i];
  }
  distance(x:number,y:number){
    let d=60;
    for(const p of this.patches)d=Math.min(d,Reef.load(p,x,y));
    return d;
  }
  breaks(pixels:Uint32Array,w:number,h:number,left:number,top:number,t:number){
    for(const p of this.patches){
      const x0=left-p.x,y0=top-p.y;
      if(x0>=p.size||x0+w<=0||y0>=p.size||y0+h<=0)continue;
      for(let i=Math.max(x0,0);i<Math.min(p.size,x0+w);i++){
        const x=i+p.x,wash=swash(x,t);
        for(let j=Math.max(y0,0);j<Math.min(p.size,y0+h);j++){
          const y=j+p.y,k=i+j*p.size,d=p.field[k],cover=p.shadow[k];
          const mean=seaDistance(x,y);
          if(d>22&&!cover||mean+wash<1||d< -4)continue;
          const index=(j-y0)*w+i-x0,old=pixels[index];
          const n=lace[((x+round(t*3))&511)+(((y-round(t*6))&511)<<9)];
          const energy=sin((mean-d*.6)*.129+t*2.05+x*.012);
          const reflected=sin((mean-d)*.129+t*2.05+x*.012-d*.42+n);
          const froth=clamp(1-d/17);
          const splash=clamp((energy+.2)*.75+.36)*froth;
          const white=clamp((reflected*.52+.38+n-.44)*froth+splash*(n+.45)+ease(4,0,d));
          const dark=ease(10,0,d)*.58+cover*.54;
          const l=reflected*12*froth;
          pixels[index]=rgb(mix(mix(old&255,10,dark)+l,255,white),
            mix(mix(old>>8&255,123,dark)+l,255,white),mix(mix(old>>16&255,133,dark)+l,255,white));
        }
      }
    }
  }
}
