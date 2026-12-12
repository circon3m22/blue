import {SnowRiverEffects} from './snow-river-effects';
import type {SnowRiverCrossing} from './snow-river-crossing';
import {projectAdventureY} from '../go/app/adventure-projection';
import {RIVER_Y,riverEdge,riverFarBank} from './snow-ski-course';
import {clamp,ease} from './snow-route';

type View={x:number;y:number;w:number;h:number};
const PIXEL=2,TILE_W=384,TILE_H=256,SHORE_W=256,SHORE_H=184;
const RIVER_TOP=Math.floor(projectAdventureY(RIVER_Y)/PIXEL)*PIXEL;
const SHORE_TOP=RIVER_TOP-88;
const snap=(n:number)=>Math.round(n/PIXEL)*PIXEL;

function hash(x:number,y:number){
  const n=Math.imul(x^7043,1597334677)^Math.imul(y^3541,3812015801);
  return ((n^(n>>>17))>>>0)/4294967296;
}

function noise(x:number,y:number){
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
  const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),a=hash(ix,iy),b=hash(ix,iy+1);
  return (a+(hash(ix+1,iy)-a)*u)*(1-v)+(b+(hash(ix+1,iy+1)-b)*u)*v;
}

const tones=[[47,83,104],[69,111,131],[92,138,156],[121,162,177],[149,186,197],[183,212,214],[219,233,229]];
const iceRamp=Uint32Array.from({length:64},(_,i)=>{
  const t=i*(tones.length-1)/63,index=Math.floor(t),a=tones[index],b=tones[Math.min(index+1,tones.length-1)];
  const blend=(k:number)=>Math.round(a[k]+(b[k]-a[k])*(t-index));
  return (255<<24)|(blend(2)<<16)|(blend(1)<<8)|blend(0);
});

function cache<K>(tiles:Map<K,HTMLCanvasElement>,key:K,create:()=>HTMLCanvasElement,limit:number){
  const existing=tiles.get(key);
  if(existing)return existing;
  const tile=create();
  tiles.set(key,tile);
  if(tiles.size>limit)tiles.delete(tiles.keys().next().value!);
  return tile;
}

export class SnowRiverPainter {
  readonly effects=new SnowRiverEffects((c,v)=>this.drawSheet(c,v));
  private readonly ice=new Map<string,HTMLCanvasElement>();
  private readonly shore=new Map<number,HTMLCanvasElement>();
  private warmStep=0;
  private warmedColumn=-Infinity;

  warm(x:number,y:number){
    const distance=riverEdge(x)-y;
    if(distance<280||distance>1080)return;
    const center=Math.floor(x/TILE_W);
    if(center!==this.warmedColumn){
      this.warmedColumn=center;
      this.warmStep=0;
    }
    const step=this.warmStep++;
    if(step>=24||step%4!==0)return;
    const index=step/4,offset=index%3===0?0:index%3===1?1:-1;
    this.iceTile(center+offset,Math.floor(index/3));
    if(index<3)this.shoreTile(Math.floor(x/SHORE_W)+offset);
  }

  draw(c:CanvasRenderingContext2D,view:View,time:number,calm:boolean,run:SnowRiverCrossing|null=null){
    const {x,y,w,h}=view;
    if(y+h<RIVER_TOP-82||y>projectAdventureY(RIVER_Y+3560))return;
    const left=Math.floor(x/4)*4,right=Math.ceil((x+w)/4)*4+4;
    c.save();
    c.beginPath();
    c.moveTo(left,y+h+16);
    for(let col=left;col<=right;col+=4)c.lineTo(col,snap(projectAdventureY(riverEdge(col))));
    for(let col=right;col>=left;col-=4)c.lineTo(col,snap(projectAdventureY(riverFarBank(col))));
    c.closePath();c.clip();
    this.drawSheet(c,view);
    if(!calm)this.glints(c,view,time);
    if(run)this.effects.paint(c,view,run,calm);
    c.restore();

    if(y+h>projectAdventureY(RIVER_Y+3100)){
      for(let col=left;col<right;col+=4){
        const bank=snap(projectAdventureY(riverFarBank(col)));
        if(bank<y-25||bank>y+h+25)continue;
        c.fillStyle='#6e9dae';c.fillRect(col,bank-8,4,11);
        c.fillStyle='#b8d1d8';c.fillRect(col,bank-5,4,9);
        c.fillStyle='#e7eeed';c.fillRect(col,bank-1,4,5+Math.floor(hash(col,7)*8));
      }
    }
    if(y>RIVER_TOP+100)return;
    const shoreFirst=Math.floor(x/SHORE_W),shoreLast=Math.floor((x+w)/SHORE_W);
    for(let i=shoreFirst;i<=shoreLast;i++){
      c.drawImage(this.shoreTile(i),i*SHORE_W,SHORE_TOP,SHORE_W,SHORE_H);
    }
  }

  private drawSheet(c:CanvasRenderingContext2D,view:View){
    const {x,y,w,h}=view;
    const first=Math.floor(x/TILE_W),last=Math.floor((x+w)/TILE_W);
    const top=Math.max(0,Math.floor((y-SHORE_TOP)/TILE_H)),bottom=Math.floor((y+h-SHORE_TOP)/TILE_H);
    for(let row=top;row<=bottom;row++)for(let col=first;col<=last;col++){
      c.drawImage(this.iceTile(col,row),col*TILE_W,SHORE_TOP+row*TILE_H,TILE_W+.5,TILE_H+.5);
    }
  }

  private iceTile(column:number,row:number){
    return cache(this.ice,column+'/'+row,()=>{
      const tile=document.createElement('canvas');
      const width=TILE_W/PIXEL,height=TILE_H/PIXEL;
      tile.width=width;tile.height=height;
      const c=tile.getContext('2d',{alpha:false})!;
      const texels=new ImageData(width,height);
      const data=new Uint32Array(texels.data.buffer);
      const gx=column*width,gy=row*height;
      for(let j=0;j<height;j++){
        const y=gy+j,haze=ease(90,390,y);
        for(let i=0;i<width;i++){
          const x=gx+i;
          const cloud=noise(x/59,y/39),layers=noise(x/21-y/110,y/15+x/125);
          const grain=hash(x,y),veins=Math.sin(x*.024+y*.091+cloud*5.7+layers*.75);
          const seam=veins>.83?3.9*(veins-.83)/.17:veins<-.9?-2.1:0;
          const tone=11+cloud*(29-haze*12)+layers*7+grain*3.1+seam+haze*5.2;
          data[j*width+i]=iceRamp[clamp(Math.round(tone),0,63)];
        }
      }
      c.putImageData(texels,0,0);
      this.plates(c,gx,gy,width,height);
      return tile;
    },22);
  }

  private plates(c:CanvasRenderingContext2D,gx:number,gy:number,w:number,h:number){
    const cell=104;
    const x0=Math.floor(gx/cell)-1,x1=Math.floor((gx+w)/cell)+1;
    const y0=Math.floor(gy/cell)-1,y1=Math.floor((gy+h)/cell)+1;
    for(let row=y0;row<=y1;row++)for(let col=x0;col<=x1;col++){
      const n=hash(col+21,row-77);
      const x=Math.floor(col*cell+hash(col,row+8)*cell)-gx;
      const y=Math.floor(row*cell+hash(col+36,row)*cell)-gy;
      if(n>.22){
        const direction=hash(col+2,row+4)<.5?-1:1;
        const length=24+Math.floor(n*n*89);
        let lastX=x,lastY=y;
        for(let i=0;i<length;i+=3){
          const u=i/length,xx=x+i,yy=Math.round(y+direction*i*(.18+n*.18)+Math.sin(u*5.6+n*18)*5);
          c.fillStyle=n>.67?'#598595a8':'#7ba3b164';
          c.fillRect(lastX,Math.min(lastY,yy),xx-lastX+1,Math.abs(yy-lastY)+1);
          c.fillStyle=i%12===0?'#c9e2dd':'#a7c7cfaa';
          c.fillRect(xx,yy-1,4,1);
          if(i===18||i===33){
            for(let j=0;j<10;j+=2){
              c.fillStyle=j%4?'#a1c5ce':'#6d9bb1';
              c.fillRect(xx+j,yy-direction*Math.round(j*.82),3,1);
            }
          }
          lastX=xx;lastY=yy;
        }
      }
      const bubbles=3+Math.floor(hash(col+7,row+90)*7);
      for(let i=0;i<bubbles;i++){
        const dx=Math.round((hash(col+i*7,row+13)-.52)*51);
        const dy=Math.round(hash(col+i*11,row+720)*23);
        c.fillStyle=i%3?'#a9c5cc72':'#d7e8e4b7';
        c.fillRect(x+dx,y+dy,i%3?2:3,1);
        if(i%4===0)c.fillRect(x+dx+1,y+dy-1,1,1);
      }
    }
  }

  private shoreTile(index:number){
    return cache(this.shore,index,()=>{
      const bitmap=document.createElement('canvas');
      bitmap.width=SHORE_W/PIXEL;bitmap.height=SHORE_H/PIXEL;
      const c=bitmap.getContext('2d')!,first=index*SHORE_W;
      for(let i=0;i<bitmap.width;i++){
        const x=first+i*PIXEL;
        const lip=Math.round((projectAdventureY(riverEdge(x))-SHORE_TOP)/PIXEL);
        const scallop=noise(x/47,3),shard=hash(Math.floor(x/6),24);
        const edge=Math.floor(scallop*8+shard*2);
        // Old ice runs out from under the snow in narrow translucent ledges.
        c.fillStyle='#5e8a9b70';c.fillRect(i,lip+2,1,18+edge);
        c.fillStyle='#87afba';c.fillRect(i,lip+3,1,5+edge);
        c.fillStyle='#a5c8cf';c.fillRect(i,lip+6+edge,1,2);
        c.fillStyle='#638d9a';c.fillRect(i,lip+edge-1,1,2);
        if(shard>.75){
          c.fillStyle='#d5e4df';c.fillRect(i,lip+8+edge,1,1);
          c.fillStyle='#75969b90';c.fillRect(i,lip+11+edge,1,3);
        }
        // The near bank illuminates the snow lip above its darker underside.
        c.fillStyle=shard>.57?'#839ead':'#6c8c9f';
        c.fillRect(i,lip-6,1,8);
        c.fillStyle=shard>.61?'#c5dae0':'#b0cbd5';
        c.fillRect(i,lip-8-edge,1,7+edge);
        c.fillStyle=scallop>.50?'#e7efec':'#dceae9';
        c.fillRect(i,lip-7-edge,1,2+Math.floor(scallop*3));
      }
      this.shoreDetails(c,first);
      return bitmap;
    },16);
  }

  private shoreDetails(c:CanvasRenderingContext2D,left:number){
    const step=49;
    for(let i=Math.floor((left-30)/step);i*step<left+SHORE_W+31;i++){
      const n=hash(i,181);
      if(n<.37)continue;
      const x=i*step+Math.floor(hash(i,27)*42);
      const lip=projectAdventureY(riverEdge(x));
      const px=Math.floor((x-left)/PIXEL),py=Math.floor((lip-SHORE_TOP)/PIXEL);
      if(n>.73){
        // Reeds cast a blue contact shadow and lean toward the frozen channel.
        const base=py-7-Math.floor(hash(i,2)*9);
        c.fillStyle='#7798a44d';c.fillRect(px-6,base+1,20,2);
        for(let stem=0;stem<4;stem++){
          const dx=stem*3-5,length=4+Math.floor(hash(i+stem,67)*11);
          const lean=stem-1;
          for(let y=0;y<length;y++){
            const lit=(y+stem)%5===0;
            c.fillStyle=lit?'#b4b093':'#686f67';
            c.fillRect(px+dx+Math.round(y*lean*.21),base-y,1,1);
          }
          c.fillStyle='#d5dfd6';c.fillRect(px+dx-1,base,3,1);
        }
      }else{
        const base=py-4-Math.floor(hash(i,53)*7);
        const size=2+Math.floor(n*13);
        c.fillStyle='#6e8996';c.fillRect(px-size/2+1,base-3,size,5);
        c.fillStyle='#91a8ad';c.fillRect(px-size/2+2,base-4,size-2,3);
        c.fillStyle='#d1dfdf';c.fillRect(px-size/2+2,base-5,size-3,2);
      }
    }
  }

  private glints(c:CanvasRenderingContext2D,view:View,time:number){
    const width=146,first=Math.floor((view.x-40)/width),last=Math.ceil((view.x+view.w+40)/width);
    c.fillStyle='#e7e9d8';
    for(let i=first;i<=last;i++){
      const phase=(time*(.21+hash(i,8)*.21)+hash(i,6))%1;
      const alpha=Math.sin(phase*Math.PI)**6*.61;
      if(alpha<.04)continue;
      c.globalAlpha=alpha;
      const x=i*width+phase*width,y=projectAdventureY(riverEdge(x))+31+hash(i,13)*140;
      if(y>view.y+view.h+5||y<view.y-6)continue;
      c.fillRect(snap(x),snap(y),8+Math.floor(hash(i,4)*10)*2,2);
      c.fillRect(snap(x+14),snap(y+2),6,2);
    }
    c.globalAlpha=1;
  }
}
