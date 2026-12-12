import {projectAdventureY} from '../go/app/adventure-projection';
import {AVALANCHE_BANKS, AVALANCHE_BREAK, AVALANCHE_CREST, AVALANCHE_DURATION} from './gorge-avalanche';
import {clamp, ease} from './snow-route';
import {sloughProgress,sloughX,sloughY,SLOUGH_END,SLOUGH_RELEASE} from './snow-slope-snow';
import type {AtmosphereFrame} from './snow-atmosphere';
import type {SnowEngine} from './snow-engine';

type View={x:number;y:number;w:number;h:number};
type SlopePoint={x:number;y:number;width:number};
const TOP=projectAdventureY(AVALANCHE_CREST.y)-AVALANCHE_CREST.above;
const CREST=AVALANCHE_CREST.x;

function grit(x:number,y:number,seed:number){
  const v=Math.imul(x+seed*3,374761393)^Math.imul(y+seed*7,668265263);
  return ((v^(v>>>15))>>>0)/4294967296;
}

const snap=(n:number)=>Math.round(n/2)*2;
const powderColors=[[119,146,170],[156,181,201],[182,203,214],[206,221,226],[225,235,234],[240,244,236]];
function massTexture(seed:number,isDust:boolean){
  const bitmap=document.createElement('canvas');
  const w=30,h=23;
  bitmap.width=w;
  bitmap.height=h;
  const c=bitmap.getContext('2d')!,image=new ImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x-w*.5)/(w*.5),v=(y-h*.49)/(h*.49);
    const noise=grit(x,y,seed),patch=grit(x>>2,y>>2,seed+21);
    const ripple=.19*Math.sin(x*.81+y*.36+seed)+.12*Math.sin(x*.31-y*.62+seed*.8);
    const shell=u*u+v*v+ripple+(patch-.5)*.24;
    if(shell>.98)continue;
    const value=clamp(Math.round(3.1-v*1.72+(patch-.5)*1.6+noise*.56-shell*.42),0,powderColors.length-1);
    const [r,g,b]=powderColors[value],idx=(y*w+x)*4;
    image.data[idx]=r;
    image.data[idx+1]=g;
    image.data[idx+2]=b;
    image.data[idx+3]=isDust?(noise>.72?143:noise>.28?94:49):shell>.78?181:255;
  }
  c.putImageData(image,0,0);
  return bitmap;
}

function runout(t:number){
  if(t<=0)return 0;
  if(t<.86)return .69*(t/.86)**1.51;
  const floor=clamp((t-.86)/.96,0,1);
  return .69+.31*(1-(1-floor)**1.80);
}

export class SnowAvalanchePainter {
  private slope:SlopePoint[]|null=null;
  private powder:HTMLCanvasElement[]|null=null;
  private volume:HTMLCanvasElement[]|null=null;

  constructor(private readonly reduced:boolean){}

  paint(c:CanvasRenderingContext2D,engine:SnowEngine,view:View,fit:number,air:AtmosphereFrame){
    const age=engine.avalancheAge,x=CREST-view.x,y=TOP-view.y;
    const light=1-air.darkness*.29;
    const gorge=age<AVALANCHE_DURATION&&x>=-75&&x<=view.w+290&&y>=-277&&y<=view.h+46;
    const slides=engine.downhillSlides.filter(slide=>{
      const t=engine.time-slide.at,sy=projectAdventureY(slide.y)-view.y;
      return t>=0&&t<SLOUGH_END&&Math.abs(slide.x-view.x-view.w*.5)<view.w*.5+280&&sy>-250&&sy<view.h+170;
    });
    if(!gorge&&!slides.length)return;
    c.save();
    c.translate(-view.x*fit,-view.y*fit);
    c.scale(fit,fit);
    c.imageSmoothingEnabled=false;
    if(gorge){
      this.slope??=this.slopeProfile(engine);
      this.drawCornice(c,age,light);
      if(age>=0){
        this.drawSlough(c,age,light);
        this.drawCloud(c,age,air,light);
      }
    }
    for(const slide of slides)this.drawHillside(c,engine,slide,air,light);
    c.restore();
  }

  private drawHillside(c:CanvasRenderingContext2D,engine:SnowEngine,slide:SnowEngine['downhillSlides'][number],air:AtmosphereFrame,light:number){
    const t=engine.time-slide.at;
    if(t<.67){
      const top=projectAdventureY(slide.y)-engine.field.height(slide.x,slide.y);
      c.globalAlpha=ease(0,.14,t)*(1-ease(.39,.67,t))*light*.79;
      c.fillStyle='#7791a6';
      for(let i=0;i<8;i++)c.fillRect(snap(slide.x+(i-4)*6),snap(top-Math.abs(i-4)*.85-(i%3)*2),6,2);
    }
    if(t<SLOUGH_RELEASE)return;
    this.volume??=Array.from({length:5},(_,i)=>massTexture(i*49+12,false));
    this.powder??=Array.from({length:4},(_,i)=>massTexture(i*53+7,true));
    const particles=this.reduced?11:21;
    for(let i=0;i<particles;i++){
      const n=(i+.5)/particles,age=t-n*.6;
      if(age<SLOUGH_RELEASE||age>3.1)continue;
      const head=sloughProgress(age);
      const dust=i%3===0;
      const x=sloughX(slide,head)+(grit(i,1,7)-.5)*(12+head*84)*slide.strength+(dust?air.wind.x*age*.11:0);
      const y=sloughY(slide,head)+Math.sin(age*3+i)*8;
      const size=(32+head*40+n*18+(dust?age*19:0))*slide.strength;
      const top=projectAdventureY(y)-engine.field.height(x,y)-(dust?Math.min(33,age*21):7);
      c.globalAlpha=ease(SLOUGH_RELEASE,SLOUGH_RELEASE+.15,age)*(1-ease(1.38,dust?3.1:2.33,age))*(dust?.80:1)*light;
      const images=dust?this.powder:this.volume;
      c.drawImage(images[i%images.length],snap(x-size*.5),snap(top-size*.53),snap(size),snap(size*.65));
    }
    c.globalAlpha=(1-ease(1,2.52,t))*light*.79;
    c.fillStyle='#e7efeb';
    c.beginPath();
    for(let i=0;i<(this.reduced?9:22);i++){
      const age=t-i*.025;
      if(age<=SLOUGH_RELEASE+.05||age>2.42)continue;
      const motion=sloughProgress(age);
      const x=sloughX(slide,motion)+Math.sin(i*12.7)*motion*43;
      const y=projectAdventureY(sloughY(slide,motion))-((i%5+1)*Math.sin(motion*Math.PI)*4)-16;
      c.rect(snap(x),snap(y),i%4===0?4:2,2);
    }
    c.fill();
  }

  private slopeProfile(engine:SnowEngine):SlopePoint[]{
    const floor=AVALANCHE_BANKS.map((bank,i)=>({
      x:bank.x+(i===0?13:0),y:projectAdventureY(bank.y)-engine.field.height(bank.x,bank.y),
      width:54+i*11,
    }));
    return [
      {x:CREST-17,y:TOP+7,width:22},
      {x:CREST-37,y:TOP+36,width:29},
      {x:CREST-48,y:TOP+62,width:36},
      {x:CREST-63,y:TOP+100,width:42},
      {x:CREST-81,y:TOP+123,width:48},
      ...floor,
    ];
  }

  private point(progress:number){
    const slope=this.slope!;
    const index=Math.min(slope.length-2,Math.floor(progress*(slope.length-1)));
    const t=progress*(slope.length-1)-index;
    const a=slope[index],b=slope[index+1];
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,width:a.width+(b.width-a.width)*t};
  }

  private drawCornice(c:CanvasRenderingContext2D,age:number,light:number){
    if(age>=AVALANCHE_BREAK)return;
    c.globalAlpha=light;
    c.fillStyle='#a5bdca';
    for(const [x,y,w,h] of [[-45,10,17,9],[-30,7,18,14],[-16,4,19,10],[-3,1,22,10]]){
      c.fillRect(snap(CREST+x),snap(TOP+y),w,h);
    }
    c.fillStyle='#e7efeb';
    for(const [x,y,w,h] of [[-46,8,16,5],[-31,5,15,7],[-17,2,15,6],[-5,-2,18,6],[9,0,10,5]]){
      c.fillRect(snap(CREST+x),snap(TOP+y),w,h);
    }
    if(age<.09)return;
    c.globalAlpha=light*ease(.08,AVALANCHE_BREAK,age)*.83;
    c.fillStyle='#6d889e';
    c.fillRect(CREST-13,TOP-1,7,2);
    c.fillRect(CREST-19,TOP+1,7,2);
    c.fillRect(CREST-25,TOP+3,7,2);
  }

  private drawSlough(c:CanvasRenderingContext2D,age:number,light:number){
    const t=age-AVALANCHE_BREAK;
    if(t<0||t>2.42)return;
    this.volume??=Array.from({length:5},(_,i)=>massTexture(i*49+12,false));
    const head=runout(t),tail=runout(t-.54);
    const density=ease(0,.15,t)*(1-ease(1.45,2.42,t))*light;
    const count=this.reduced?11:21;
    for(let i=0;i<count;i++){
      const n=(i+.5)/count;
      const progress=tail+(head-tail)*n;
      const {x,y,width}=this.point(progress);
      const eddy=Math.sin(t*(5.2+i*.14)+i*2.39);
      const lateral=width*eddy*(.07+.10*n);
      const weight=.69+.32*grit(i,1,7);
      const widthNow=width*weight*(.67+.40*n);
      const heightNow=widthNow*(progress<.67?.88:.51)+Math.sin(n*Math.PI)*8;
      c.globalAlpha=density*(.67+.28*n);
      c.drawImage(this.volume[(i+2)%this.volume.length],snap(x+lateral-widthNow*.55),
        snap(y-heightNow*.66),snap(widthNow),snap(heightNow));
    }
  }

  private drawCloud(c:CanvasRenderingContext2D,age:number,air:AtmosphereFrame,light:number){
    this.powder??=Array.from({length:4},(_,i)=>massTexture(i*53+7,true));
    const size=this.reduced?12:24;
    // The highest powder forms at the moving front. Ground plumes start
    // where it reaches each bank and drift away from the packed deposit.
    for(let i=0;i<size;i++){
      const lag=(i%8)*.047;
      const impact=i%3!==0;
      const bankIndex=(i>>1)%AVALANCHE_BANKS.length,bank=AVALANCHE_BANKS[bankIndex];
      const elapsed=age-(impact?bank.at:AVALANCHE_BREAK+.19)-lag;
      if(elapsed<0||elapsed>2.37)continue;
      const slope=this.slope!;
      const p=impact?slope[slope.length-AVALANCHE_BANKS.length+bankIndex]:this.point(runout(lag+.30));
      const tremor=Math.sin(elapsed*3.2+i*.59)*elapsed;
      const pull=air.wind.x*.106*elapsed*elapsed;
      const x=p.x+(grit(i,3,11)-.62)*(20+elapsed*75)-elapsed*19+pull;
      const y=p.y-(impact?8:4)-Math.sqrt(elapsed)*(impact?28:14)+tremor*12;
      const w=(25+(i*13)%31)+elapsed*(impact?45:33),h=w*(.60+i%3*.045);
      c.globalAlpha=ease(0,.20,elapsed)*(1-ease(.64,2.37,elapsed))*light*.79;
      c.drawImage(this.powder[i%this.powder.length],snap(x-w/2),snap(y-h*.72),snap(w),snap(h));
    }
    const t=age-.13;
    if(t<0||t>1.96)return;
    c.globalAlpha=(1-ease(1.11,1.96,t))*light*.71;
    c.fillStyle='#e7eff0';
    c.beginPath();
    for(let i=0;i<(this.reduced?14:32);i++){
      const flight=t-(i*11%31)*.023;
      if(flight<0)continue;
      const p=this.point(runout(flight-.23));
      const x=p.x+(grit(i,2,47)-.5)*(p.width+flight*45);
      const y=p.y+(grit(i,8,7)-1)*(15+flight*23);
      const pellet=i%4===0?4:2;
      c.rect(snap(x),snap(y),pellet,2);
    }
    c.fill();
  }
}
