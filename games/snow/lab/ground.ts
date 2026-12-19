import {seaDistance,beachDistance,delta,trail,height,pier} from './coast';
import {abs,clamp,cos,floor,hash,ease,max,min,mix,noise,round,sin} from './math';
import {sea,wake} from './tide';
import type {World} from './world';

const tileSize=128;
function tile(a:number,b:number){
  const pixels=new Uint32Array(tileSize**2);
  for(let i=0;i<tileSize;i++){
    const x=a+i;
    for(let j=0;j<tileSize;j++){
      const y=b+j,grain=hash(x,y),n=noise(x/9,y/5),m=noise(x/27,y/18);
      const dist=-seaDistance(x,y);
      const mud=delta(x,y),path=trail(x,y);
      const grove=min(beachDistance(x,y)-81,-y-257+clamp((abs(x)-960)/300)*420+42*(noise(x/96,y/82)-.5));
      const edge=grove+(m-.5)*53+(n-.5)*21;
      let red,g,blue;
      if(edge>0||mud>.1||path<38&&y<-170){
        const lift=height(x,y);
        const canopy=noise(x/99,y/71);
        const shade=round(8*(.55*m+.28*n+.4*canopy))*5-21;
        const light=shade+grain*6+(grain>.973?17:0)+(grain<.024?-13:0);
        const soil=clamp((edge-4)/21);
        const patch=noise(x/48,y/39), erosion=noise(x/17+y*.011,y/14);
        const worn=path+(patch-.5)*16+(n-.5)*6+(grain-.5)*5;
        const rut=ease(8,1,abs(path-16-(erosion-.5)*6));
        const wheel=rut*(.54+.46*patch);
        const road=soil*ease(44,17,worn)*clamp(.65+m*.53+wheel*.4-ease(10,0,path)*patch*.57);
        const clay=light*1.14-27*wheel+14*erosion+(grain>.91?9:0);
        const v=light+min(lift,56)*.27;
        red=mix(248+light,89+v*1.6,soil);
        g=mix(233+light,153+v,soil);
        blue=mix(184+light,83+v*.63,soil);
        if(lift>.1){
          const dx=(height(x+5,y)-height(x-5,y))*.1;
          const dy=(height(x,y+5)-height(x,y-5))*.1;
          const steep=Math.sqrt(dx*dx+dy*dy);
          const face=ease(.38,.93,steep);
          const sun=clamp((dx*.65+dy*.82+.83)/Math.sqrt(1+steep*steep),-.7,1.3);
          const shade=clamp((height(x-50,y-35)-lift-12)/38);
          const rock=clamp(ease(3,78,lift)*(.86+canopy*.21)+face);
          // Bedded rock, broken vertical joints and sunlit lips follow
          // the contour lines rather than the rectangular ground tiles.
          const ledge=lift+noise(x/32,y/47)*9+n*2;
          const band=ledge%18;
          const crack=noise((x+y*.22+ledge*.16)/8,y/57);
          const joint=noise((x+lift*.28)/19,(y-lift*.45)/83);
          const slabs=(floor(crack*6)-3)*9+(band<1.9?-24:band>15?20:0)+(joint<.29?-28:joint>.66?16:0);
          const grit=light*.8+sun*38-shade*44+face*(slabs-26)+(grain<.07?-9:0);
          red=mix(red,122+grit+sun*19,rock);
          g=mix(g,113+grit+sun*11,rock);
          blue=mix(blue,112+grit*.84+face*6,rock);
        }
        red=mix(red,201+clay,road);
        g=mix(g,156+clay,road);
        blue=mix(blue,100+clay*.87+min(35,lift*.22),road);
        if(mud){
          const wet=clamp((39-dist+shade)/43);
          red=mix(red,91+light+wet*17,mud);
          g=mix(g,135+light-39*wet,mud);
          blue=mix(blue,77+light-9*wet,mud);
        }
        pixels[j*tileSize+i]=0xff000000|clamp(blue,0,255)<<16|clamp(g,0,255)<<8|clamp(red,0,255);
        continue;
      }
      const choppy=dist+(n-.5)*8+6*m;
      const dune=noise(x*.026-y*.012,y*.09)*.3+n*.12+m*.58;
      const level=round((dune-.5)*7)*4;
      const high=choppy>41?1:choppy>33?.77:choppy>29?.55:choppy>23?.32:0;
      const v=level+(grain-.5)*6+(grain<.018?-19:grain>.93?10:0);
      red=mix(225,255,high)+v*.52;g=mix(198,246,high)+v;blue=mix(151,215,high)+v*1.35;
      if(choppy<16){red=208+v;g=187+v;blue=148+v}
      if(choppy<9&&n>.46){red=208+v;g=199+v;blue=165+v}
      if(choppy<23&&grain>.974){red=255;g=253;blue=228}
      pixels[j*tileSize+i]=0xff000000|clamp(blue,0,255)<<16|clamp(g,0,255)<<8|clamp(red,0,255);
    }
  }
  return pixels;
}

export type Ctx=CanvasRenderingContext2D;
export function box(c:Ctx,col:string,x:number,y:number,w=1,h=1){
  c.fillStyle=col;c.fillRect(round(x),round(y),round(w),round(h));
}
export function oval(c:Ctx,col:string,x:number,y:number,r:number,h:number){
  c.fillStyle=col;
  for(let j=-floor(h);j<=floor(h);j++){
    const w=round(r*Math.sqrt(1-j*j/(h+.36)**2));
    c.fillRect(round(x)-w,round(y)+j,2*w+1,1);
  }
}
export function line(c:Ctx,col:string,x:number,y:number,xx:number,yy:number,w=1){
  const steps=max(1,Math.ceil(max(abs(xx-x),abs(yy-y))));
  c.fillStyle=col;
  for(let i=0;i<=steps;i++)c.fillRect(round(mix(x,xx,i/steps)),round(mix(y,yy,i/steps)),w,w);
}
function scatter(c:Ctx,x:number,y:number,a:number){
  const dist=-seaDistance(x,y);
  if(dist<15)return;
  if(y<-236||abs(x)>1060){
    if(dist<83)return;
    const track=trail(x,y),z=height(x,y);
    if(track<32||z>32){
      if(a<.42||track<20&&a<.83||z>10&&abs(height(x,y-6)-z)>3)return;
      for(let j=0;j<4;j++){
        const px=x+hash(x,j)*14-7,py=y+hash(y,j)*6;
        box(c,'#472e3e55',px,py,2+j%3,2);
        box(c,z>32?'#e7d2ab':'#ffd788',px-1,py-1,2+j%3,1);
      }
      return;
    }
    for(let i=0;i<5;i++){
      const dx=x+hash(x+i,y)*10-5,h=1+hash(y,x+i)*4;
      line(c,'#204e4040',dx,y,dx+2,y-h);
      line(c,a>.45?'#e1ee7980':'#b0d166ab',dx-1,y-1,dx+1,y-h-1);
      if(a<.055)box(c,i%2?'#ffcf51':'#ffecd1',dx+1,y-h-1,2,2);
    }
    return;
  }
  if(y<-165)return;
  const stain=dist<31?'#ba8d5a99':'#d9ae78a0';
  if(a<.055){
    // A five-point star, with a row of ossicles on each ray.
    for(let i=0;i<5;i++){
      const dx=cos(i*1.257+a*50)*6,dy=sin(i*1.257+a*50)*4;
      line(c,'#bb6941',x,y,x+dx,y+dy,2);
      line(c,'#fe9550',x,y-1,x+dx,y+dy-1,2);
      box(c,'#ffcc7c',x+dx*.6,y+dy*.6);
    }
    box(c,'#fff2a1',x,y,2,1);
  }else if(a<.19){
    oval(c,'#c38f68',x+1,y+1,3,1);oval(c,a<.14?'#df9277':'#bd98a1',x,y,3,2);
    box(c,'#fff0cc',x-2,y-2,4,2);box(c,'#fff',x-2,y-1,1,2);box(c,'#ffdfbf',x,y,2,2);
    box(c,'#fff7dd',x+2,y,1);
  }else{
    box(c,stain,x,y,2);box(c,'#fff',x,y-1,2);
    box(c,stain,x+3,y-1);box(c,stain,x-3,y+1);
    if(a>.7){box(c,stain,x+4,y,3,2);box(c,'#fff',x+4,y,2)}
  }
}

export class Ground {
  tiles=new Map<string,Uint32Array>();
  data?:ImageData;
  paint(c:Ctx,w:World,x:number,y:number,W:number,H:number){
    const firstX=floor(x/tileSize),firstY=floor(y/tileSize);
    if(!this.data||this.data.width!==W||this.data.height!==H)this.data=c.createImageData(W,H);
    const out=new Uint32Array(this.data.data.buffer);
    for(let col=firstX;col*tileSize<x+W;col++)for(let row=firstY;row*tileSize<y+H;row++){
      const key=col+':'+row;
      let p=this.tiles.get(key);
      if(!p){
        p=tile(col*tileSize,row*tileSize);
        if(this.tiles.size>=160)this.tiles.delete(this.tiles.keys().next().value!);
        this.tiles.set(key,p);
      }
      const dx=col*tileSize-x,dy=row*tileSize-y;
      const lo=max(0,-dx),hi=min(tileSize,W-dx);
      for(let j=max(0,-dy);j<min(tileSize,H-dy);j++)
        out.set(p.subarray(j*tileSize+lo,j*tileSize+hi),(dy+j)*W+dx+lo);
    }
    sea(out,W,H,x,y,w.time,w.ripples,w.rescue?.storm);

    for(const splash of w.bursts.splashes)wake(out,W,H,x,y,w.time,splash);
    w.reef.breaks(out,W,H,x,y,w.time);
    c.putImageData(this.data,0,0);
    if(x+W>pier.x&&x<pier.end+12&&y+H>pier.y-40&&y<pier.y+42)drawPier(c,w.time,w.rescue?.storm??0);

    for(let i=floor((x-20)/24);i<=(x+W+16)/24;i++)for(let j=floor((y-10)/18);j<=(y+H+12)/18;j++){
      const seed=hash(i+33,j+8);
      if(seed>.66)continue;
      scatter(c,round((i+hash(i,j))*24),round((j+hash(i+22,j))*18),hash(i,j+14));
    }
    for(const f of w.prints){
      if(f.x<x-15||f.x>x+W+15||f.y<y-8||f.y>y+H+8)continue;
      const s=f.size;
      c.globalAlpha=clamp(f.life*.5)*(.62+f.deep*.35);
      oval(c,'#fff1c1',f.x,f.y+1,s+1,s*.6+1);
      oval(c,'#c89761',f.x,f.y,s+1,s*.62);
      oval(c,'#e0b981',f.x,f.y+.7,s,s*.48);
      for(let i=-1;i<=1;i++)box(c,'#b7875c',f.x+cos(f.angle+i*.65)*s,f.y+sin(f.angle+i*.65)*s*.78);
    }
    c.globalAlpha=1;
  }
}

function drawPier(c:Ctx,t:number,storm:number){
 const {x,y,end}=pier;
 box(c,'#17445766',x+6,y-9,end-x,37);
 box(c,'#573736',x,y-18,end-x,40);
 for(let i=x;i<end;i+=7){
   const j=y-18+round(hash(i,y)*2);
   box(c,['#c1824e','#daa362','#edb76c','#bd804b'][floor(hash(i,0)*4)],i,j,6,36);
   box(c,'#ffe19b',i,j,6,2);
   box(c,'#73423e77',i+4,j+hash(i,8)*14,1,16);
   for(let n=0;n<8;n++){
     const a=i+floor(hash(i,n)*5),b=j+3+floor(hash(n,i)*29);
     box(c,n%2?'#69343548':'#ffdea249',a,b,1,1+hash(i,n+17)*4);
   }
   if(hash(24,i)>.64){
     const b=j+8+hash(i,33)*15;
     oval(c,'#743e336b',i+3,b,1,3);box(c,'#fadd9b88',i+1,b,1,3);
   }
   box(c,'#3b253270',i,j+34,6,3);
   if(storm>0){
     c.globalAlpha=storm;
     box(c,'#29243e53',i,j,6,36);
     box(c,'#bde0e956',i,j+7+sin(i*.06+t*2)*5,5,1);
     c.globalAlpha=1;
   }
   for(const a of [-13,13])box(c,'#784a38',i+3,y+a,2,2);
 }
 for(let i=x;i<=end;i+=43)for(const s of [-1,1]){
   const j=y+s*18;
   box(c,'#513335',i,j-10,7,15);box(c,'#976043',i+1,j-10,3,14);
   oval(c,'#482835',i+3,j-11,4,2);oval(c,'#fcce82',i+3,j-12,3,1);
   box(c,'#ffdea2',i-1,j-8,9,2);
   box(c,'#693640',i-1,j-6,9);
   if(i<=1530)continue;
   for(let k=0;k<9;k++){
     const q=(t*.57+hash(i,k))%1;
     const u=i+3+(6+q*7)*cos(k*2.4+t*.6),v=j+s*(4+q*3)+sin(k+t*3)*2;
     box(c,k%2?'#ebfffabd':'#94dbe3b5',u,v,2+3*q);
   }
 }
}
