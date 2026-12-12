import {projectAdventureY} from '../go/app/adventure-projection';
import {ridgeY} from './snow-map';

const TILE=448,PIXEL=2,MARGIN=78;
type View={x:number;y:number;w:number;h:number};
type Strip={top:number;canvas:HTMLCanvasElement};

function random(seed:number){
  const n=Math.imul(seed^941, 0x45d9f3b);
  return ((n^(n>>>16))>>>0)/4294967296;
}

export class SnowTimberline {
  private readonly strips=new Map<number,Strip>();

  private readonly band=document.createElement('canvas');
  private bandFirst=0;
  private bandLast=-1;
  private bandTop=0;

  draw(c:CanvasRenderingContext2D,view:View,fit:number,opacity:number){
    if(opacity<.02)return;
    const first=Math.floor(view.x/TILE),last=Math.floor((view.x+view.w)/TILE);
    if(first!==this.bandFirst||last!==this.bandLast)this.assemble(first,last);
    if(this.bandTop+this.band.height*PIXEL<view.y||this.bandTop>view.y+view.h)return;
    c.globalAlpha=opacity;
    c.drawImage(this.band,(first*TILE-view.x)*fit,(this.bandTop-view.y)*fit,
      this.band.width*PIXEL*fit,this.band.height*PIXEL*fit);
    c.globalAlpha=1;
  }

  private assemble(first:number,last:number){
    let top=Infinity,bottom=-Infinity;
    const visible:Strip[]=[];
    for(let i=first;i<=last;i++){
      let strip=this.strips.get(i);
      if(!strip){
        strip=this.paint(i);
        this.strips.set(i,strip);
        if(this.strips.size>12)this.strips.delete(this.strips.keys().next().value!);
      }
      visible.push(strip);
      top=Math.min(top,strip.top);
      bottom=Math.max(bottom,strip.top+strip.canvas.height*PIXEL);
    }
    const width=(last-first+1)*TILE/PIXEL,height=Math.ceil((bottom-top)/PIXEL);
    if(this.band.width!==width)this.band.width=width;
    if(this.band.height!==height)this.band.height=height;
    const c=this.band.getContext('2d')!;
    c.clearRect(0,0,width,height);
    visible.forEach((strip,i)=>c.drawImage(strip.canvas,i*TILE/PIXEL,(strip.top-top)/PIXEL));
    this.bandFirst=first;
    this.bandLast=last;
    this.bandTop=top;
  }

  private paint(index:number):Strip{
    const x0=index*TILE;
    let top=Infinity,bottom=-Infinity;
    for(let x=x0-22;x<=x0+TILE+22;x+=16){
      const floor=projectAdventureY(ridgeY(x));
      top=Math.min(top,floor-MARGIN);
      bottom=Math.max(bottom,floor+31);
    }
    top=Math.floor(top/PIXEL)*PIXEL;
    const sheet=document.createElement('canvas');
    sheet.width=TILE/PIXEL;
    sheet.height=Math.ceil((bottom-top)/PIXEL);
    const c=sheet.getContext('2d')!;
    // Bracket the tile by a tree on each side so the canopy crosses its
    // edges without a seam while the camera pans.
    const spacing=19;
    const first=Math.floor((x0-23)/spacing),last=Math.ceil((x0+TILE+23)/spacing);
    for(let layer=0;layer<2;layer++){
      for(let i=first;i<=last;i++){
        const seed=i*11+layer*407;
        if(random(seed+33)<.11+layer*.15)continue;
        const x=i*spacing+(random(seed+34)-.5)*18;
        const h=Math.round((layer===0?19:16)+random(seed+36)*(layer===0?38:29));
        const slender=2+random(seed+39)*2.1;
        const y=projectAdventureY(ridgeY(x))+(layer===0?-8:6)+(random(seed+49)-.5)*8-top;
        const width=Math.round(h/slender);
        this.pine(c,Math.floor((x-x0)/PIXEL),Math.floor(y/PIXEL),h/PIXEL,width/PIXEL,layer,seed);
      }
    }
    return {top,canvas:sheet};
  }

  private pine(c:CanvasRenderingContext2D,x:number,base:number,height:number,width:number,layer:number,seed:number){
    c.fillStyle=layer===0?'#889fab':'#698997';
    const lean=(random(seed+52)-.5)*5;
    for(let y=0;y<height;y++){
      const step=y/height;
      const bough=(.70+.30*Math.sin(step*24+seed*.14))*width*step;
      c.fillRect(Math.floor(x+lean*(1-step)-bough*.5),Math.round(base-height+y),Math.max(1,Math.ceil(bough)),1);
    }
    c.fillStyle=layer===0?'#a2b3b8':'#87a2ac';
    for(let i=1;i<4;i++){
      const y=Math.round(base-height+height*i*.23);
      const w=Math.max(1,Math.round(width*i*.14));
      c.fillRect(x-w,y,w,1);
    }
  }
}
