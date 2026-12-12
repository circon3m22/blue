import {projectAdventureY} from '../go/app/adventure-projection';
import {CABIN_WINDOWS,HUT,props,SPAWN} from './snow-map';
import {windAt} from './snow-wind.js';
import {clamp,ease,LOG} from './snow-route';
import type {SkiWind} from './snow-ski-course';

export type SnowWeather = {night:boolean; blizzard:boolean};
type View = {x:number;y:number;w:number;h:number};
const lamps=props.filter(prop=>prop.kind==='lamp');

function glowTexture(warm=true) {
  const image=document.createElement('canvas');
  image.width=image.height=64;
  const c=image.getContext('2d')!;
  const gradient=c.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,warm?'rgba(255,222,154,.81)':'rgba(34,54,78,.68)');
  gradient.addColorStop(.32,warm?'rgba(255,183,91,.59)':'rgba(42,65,88,.42)');
  gradient.addColorStop(.70,warm?'rgba(245,150,79,.16)':'rgba(51,76,98,.14)');
  gradient.addColorStop(1,warm?'rgba(244,156,82,0)':'rgba(51,76,98,0)');
  c.fillStyle=gradient;
  c.fillRect(0,0,64,64);
  return image;
}

function moonlight(){
  const image=document.createElement('canvas');
  image.width=image.height=68;
  const c=image.getContext('2d')!;
  const halo=c.createRadialGradient(34,34,4,34,34,34);
  halo.addColorStop(0,'rgba(248,238,211,.31)');
  halo.addColorStop(.31,'rgba(222,229,234,.23)');
  halo.addColorStop(1,'rgba(182,204,223,0)');
  c.fillStyle=halo;
  c.fillRect(0,0,68,68);
  for(let y=-7;y<=7;y++){
    const half=Math.floor(Math.sqrt(64-y*y));
    c.fillStyle=y<4?'#f7f0d7':'#dadfd5';
    c.fillRect(34-half,34+y,half*2,1);
  }
  c.fillStyle='#cccfc8';
  for(const [x,y,w,h] of [[30,28,5,2],[36,35,3,4],[32,36,3,2],[37,30,3,1],[28,33,4,2],[32,31,2,2]]){
    c.fillRect(x,y,w,h);
  }
  c.fillStyle='#f9ebce';
  c.fillRect(30,27,6,1);
  return image;
}

function skyBounce(){
  const image=document.createElement('canvas');
  image.width=image.height=48;
  const c=image.getContext('2d')!;
  const gradient=c.createRadialGradient(24,24,1,24,24,24);
  gradient.addColorStop(0,'rgba(255,233,193,.57)');
  gradient.addColorStop(.51,'rgba(241,225,199,.31)');
  gradient.addColorStop(1,'rgba(237,225,202,0)');
  c.fillStyle=gradient;
  c.fillRect(0,0,48,48);
  return image;
}

export class SnowAtmosphere {
  private lastTime:number|null=null;
  private storm=1;
  private whiteout=0;
  private darkness=0;
  private evening=false;
  private light:HTMLCanvasElement|null=null;
  private sunset:HTMLCanvasElement|null=null;
  private cliffShade:HTMLCanvasElement|null=null;
  private moon:HTMLCanvasElement|null=null;
  private daylight:HTMLCanvasElement|null=null;
  private skyTint='#eaf3f7';
  private lightBand=-1;
  private nightWash='';

  sample(time:number,x:number,y:number,settings:SnowWeather,chapter?:{storm:number;darkness:number;whiteout?:number},surge=0,slopeWind:SkiWind|null=null,cover=0) {
    const target=chapter?.storm??Number(settings.blizzard);
    const darkness=chapter?.darkness??Number(settings.night);
    const whiteout=chapter?.whiteout??0;
    const elapsed=this.lastTime===null?Infinity:Math.max(0,time-this.lastTime);
    this.storm+=(target-this.storm)*(1-Math.exp(-4.8*elapsed));
    this.darkness+=(darkness-this.darkness)*(1-Math.exp(-2.8*elapsed));
    this.whiteout+=(whiteout-this.whiteout)*(1-Math.exp(-3.9*elapsed));
    if(Math.abs(this.whiteout-whiteout)<.003)this.whiteout=whiteout;
    if(Math.abs(this.storm-target)<.003)this.storm=target;
    if(Math.abs(this.darkness-darkness)<.002)this.darkness=darkness;
    this.lastTime=time;
    this.evening=!!chapter;
    const band=Math.round(this.darkness*64);
    if(band!==this.lightBand){
      this.lightBand=band;
      const light=band/64;
      this.skyTint='rgb('+Math.round(227-92*light)+','+Math.round(235-77*light)+','+Math.round(244-54*light)+')';
      this.nightWash='rgba(16,25,52,'+(.73*light)+')';
    }
    const wind=windAt(time,x,y,this.storm);
    const gust=surge*(.29+this.storm*.71);
    wind.x=wind.x*(1+gust*.48+.74*this.whiteout)+125*this.whiteout;
    wind.y-=39*gust+35*this.whiteout*Math.sin(time*.91);
    wind.strength=Math.min(1,Math.max(wind.strength+.27*gust,.68*this.whiteout)+.23*this.whiteout);
    if(slopeWind){
      wind.x+=slopeWind.x*(1-this.storm*.68);
      wind.y+=slopeWind.y*(1-this.storm*.68);
      wind.strength=clamp(wind.strength+slopeWind.strength*.78,0,1);
    }
    const shelter=cover*(1-this.whiteout*.81);
    wind.x*=1-shelter*.31;
    wind.y*=1-shelter*.28;
    wind.strength*=1-shelter*.24;
    const spindrift=Math.max(this.storm,(slopeWind?.strength??0)*.62)*(1-shelter*.4);
    const directLight=(1-this.storm*.78)*(1-this.whiteout*.84)*(1-this.darkness*.73)*(1-cover*.69);
    return {time,night:this.darkness>.68,darkness:this.darkness,storm:this.storm,whiteout:this.whiteout,wind,spindrift,directLight,shelter};
  }

  horizon(c:CanvasRenderingContext2D,view:View,fit:number,frame:AtmosphereFrame) {
    const {storm,night,wind,darkness,whiteout}=frame,w=view.w*fit,h=view.h*fit;
    // At range, suspended powder converges on the colour of the air.
    // Foreground contrast is handled independently by the drifting cloud.
    if(storm>.01){
      c.globalAlpha=Math.min(1,storm*(.88+.095*wind.strength)+whiteout*.17);
      c.fillStyle=this.skyTint;
      c.fillRect(0,0,w,h);
      c.globalAlpha=1;
    }
    if(this.evening&&darkness<.65){
      if(!this.sunset){
        this.sunset=document.createElement('canvas');
        this.sunset.width=48;this.sunset.height=16;
        const glow=this.sunset.getContext('2d')!;
        const sky=glow.createRadialGradient(8,6,1,8,6,37);
        sky.addColorStop(0,'rgba(255,193,142,.97)');
        sky.addColorStop(.38,'rgba(239,149,139,.68)');
        sky.addColorStop(.72,'rgba(186,142,177,.29)');
        sky.addColorStop(1,'rgba(191,160,197,0)');
        glow.fillStyle=sky;glow.fillRect(0,0,48,16);
      }
      c.globalAlpha=1-ease(.22,.65,darkness);
      c.drawImage(this.sunset,0,0,w,h*.80);
      c.globalAlpha=1;
    }
    if(night&&!this.evening&&storm<.85){
      const offset=((view.x+view.w*.5)-SPAWN.x)*.036;
      const px=Math.round(w*.77-offset*fit);
      const py=Math.round(Math.min(w*.26,h*.16));
      const size=Math.max(60,Math.round(94*fit));
      this.moon??=moonlight();
      c.globalAlpha=(1-storm)**2;
      c.drawImage(this.moon,px-size/2,py-size/2,size,size);
      c.fillStyle='#e7e8e1';
      c.beginPath();
      for(let i=0;i<17;i++){
        const sx=(((i*67.3-offset)%(view.w+20)+(view.w+20))%(view.w+20)-10)*fit;
        const sy=Math.round(Math.min(h*.29,w*.51)*(.17+(i*19%89)/110));
        if(Math.abs(sx-px)<size*.16&&Math.abs(sy-py)<size*.16)continue;
        c.rect(Math.round(sx),sy,i%6===0?fit*1.6:Math.max(1,fit),Math.max(1,fit));
      }
      c.globalAlpha*=.58;
      c.fill();
      c.globalAlpha=1;
    }
  }

  groundLight(c:CanvasRenderingContext2D,view:View,fit:number,inside:boolean,frame:AtmosphereFrame) {
    const w=view.w*fit,h=view.h*fit;
    if(frame.darkness>.01){
      c.fillStyle=this.nightWash;
      c.fillRect(0,0,w,h);
    }
    if(!inside&&frame.directLight>.025){
      this.daylight??=skyBounce();
      c.globalAlpha=frame.directLight*.22;
      c.drawImage(this.daylight,-w*.49,-h*.76,w*1.86,h*2.08);
      c.globalAlpha=1;
    }
    if(frame.darkness<.12)return;
    const gorge=LOG.x-view.x;
    if(gorge>-180&&gorge<view.w+180){
      this.cliffShade??=glowTexture(false);
      const top=(projectAdventureY(1050)-view.y)*fit;
      c.globalAlpha=.49;
      c.drawImage(this.cliffShade,(gorge-314)*fit,top-209*fit,242*fit,438*fit);
      c.drawImage(this.cliffShade,(gorge+62)*fit,top-185*fit,251*fit,384*fit);
      c.globalAlpha=1;
    }
    this.light??=glowTexture();
    const glow=this.light;
    for(const lamp of lamps){
      const x=lamp.x-view.x,y=projectAdventureY(lamp.y)-view.y;
      if(x<-95||x>view.w+95||y<-35||y>view.h+35)continue;
      c.globalAlpha=.68+frame.darkness*.25;
      c.drawImage(glow,(x-87)*fit,(y-23)*fit,174*fit,51*fit);
    }
    const x=HUT.x-view.x,y=projectAdventureY(HUT.y)-view.y;
    if(x>-180&&x<view.w+180&&y>-110&&y<view.h+80){
      const flicker=.88+.05*Math.sin(frame.time*3.4)+.04*Math.sin(frame.time*7.7);
      c.globalAlpha=flicker*(inside?.58:.76);
      c.drawImage(glow,(x-169)*fit,(y-23)*fit,208*fit,86*fit);
      c.drawImage(glow,(x-3)*fit,(y-20)*fit,171*fit,81*fit);
      c.globalAlpha=inside?.31:.67;
      c.drawImage(glow,(x-96)*fit,(y-11)*fit,192*fit,124*fit);
    }
    c.globalAlpha=1;
  }

  characterLight(x:number,y:number,inside:boolean,frame:AtmosphereFrame){
    if(inside)return 1;
    const darkness=frame.darkness;
    if(darkness<.03)return 1-frame.shelter*.12;
    const door=Math.hypot((x-HUT.x)*1.12,(y-HUT.y-31)*1.36);
    let local=(1-ease(26,136,door))*.88;
    for(const lamp of lamps){
      const dx=x-lamp.x,dy=y-lamp.y;
      if(Math.abs(dx)>142||Math.abs(dy)>117)continue;
      local=Math.max(local,(1-ease(22,126,Math.hypot(dx,dy*1.52)))*.74);
    }
    return 1-darkness*.33+local*darkness*.32-frame.shelter*.11*(1-local);
  }

  windowGlow(c:CanvasRenderingContext2D,view:View,fit:number,inside:boolean,frame:AtmosphereFrame) {
    if(inside||frame.darkness<.15||!this.light)return;
    const x=HUT.x-view.x,y=projectAdventureY(HUT.y)-view.y+CABIN_WINDOWS.y;
    if(x<-168||x>view.w+168||y<-54||y>view.h+54)return;
    c.globalAlpha=(.28+.05*Math.sin(frame.time*3.4))*clamp(frame.darkness+.26,0,1);
    c.drawImage(this.light,(x+CABIN_WINDOWS.left-52)*fit,(y-39)*fit,104*fit,78*fit);
    c.drawImage(this.light,(x+CABIN_WINDOWS.right-45)*fit,(y-39)*fit,90*fit,78*fit);
    c.globalAlpha=1;
  }

}

export type AtmosphereFrame = ReturnType<SnowAtmosphere['sample']>;
