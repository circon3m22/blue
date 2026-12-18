import {road,width,cliff,paving,offshore} from './coast';
import {abs,clamp,cos,floor,hash,max,min,mix,noise,round,sin} from './math';
import {sea,shore,wake} from './tide';
import type {World} from './world';

const tileSize=128;
function tile(a:number,b:number){
  const pixels=new Uint32Array(tileSize**2);
  for(let i=0;i<tileSize;i++){
    const x=a+i,edge=shore(x),center=road(x),r=width(x),lip=cliff(x);
    for(let j=0;j<tileSize;j++){
      const y=b+j,grain=hash(x,y),n=noise(x/9,y/5),m=noise(x/27,y/18);
      if(y<-185+40*(m-.5)+13*n){
        pixels[j*tileSize+i]=paving(x,y,y-center,r,lip,grain,n,m);
        continue;
      }
      let red,g,blue;
      const dist=edge-y;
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
  if(y<-165||y>shore(x)-16)return;
  const stain=y>shore(x)-31?'#ba8d5a99':'#d9ae78a0';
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
    sea(out,W,H,x,y,w.time,w.ripples);
    offshore(out,W,H,x,y,w.time);
    for(const splash of w.bursts.splashes)wake(out,W,H,x,y,w.time,splash);
    w.reef.breaks(out,W,H,x,y,w.time);
    c.putImageData(this.data,0,0);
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
