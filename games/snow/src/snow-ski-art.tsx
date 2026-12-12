import {projectAdventureY} from '../go/app/adventure-projection';
import {SKIS} from './snow-map';
import {creekCenter,creekCrossSection,RIVER_Y,SKI_START} from './snow-ski-course';
import {ease} from './snow-route';
import {SnowRiverPainter} from './snow-river-art';
import type {SnowEngine} from './snow-engine';

const BOARD=[
  ['#5b3738','M-5-41H4v3h3v11H5v23H4v21h2v15H4v9H1v5H-3v-4h-3V31h-1V17h2V-4h-1v-24h-1v-9h2Z'],
  ['#b6554e','M-4-38H4v3h2v11H4V0H3v17h2v15H3v9h-5V32h-3V17h1V-4h-1v-25h-1v-6h2Z'],
  ['#e08463','M-4-36h3v26h-2v12h-2v-31h1Zm0 58h2v13h1v7h-3v-9h-1V22Z'],
  ['#963c40','M3-34h2v7H3v24H2v22h2v13H2v8H0v-8h1V16H0V-4h2v-24h1Z'],
  ['#efbb83','M-3-31h5v5h-5Zm0 2h2v17h-2Zm0 60h5v3h-5Z'],
  ['#453e42','M-6-8H6v5H4v8h2v4H-6V5h2v-8h-2Z'],
  ['#a19a91','M-5-7H4v3h-9ZM-5 5H5v2H-5Z'],
] as const;
const POLE=[
  ['#514852','M-2-9h5V1H2v17H1v37h-2V35h-1v-33h-1v-7h1Z'],
  ['#aeaa99','M-1 6h2v13H0v34h-1Z'],
  ['#9e654b','M-3-7h5v4H1v9h-4Z'],
  ['#e3ac78','M-3-7H2v3h-5Z'],
  ['#6b8190','M-7 47h12v3H3v2h-8v-2h-2Z'],
  ['#e0e7e1','M-5 47h8v2h-8Z'],
] as const;

export function SkiBoardArt(){
  return <g data-knopik-ski-board="" display="none" shapeRendering="crispEdges">
    {BOARD.map(([fill,d])=><path key={fill} fill={fill} d={d}/>)}
  </g>;
}
export function SkiPoleArt(){
  return <g data-knopik-ski-pole="" display="none" shapeRendering="crispEdges">
    {POLE.map(([fill,d])=><path key={fill} fill={fill} d={d}/>)}
  </g>;
}

type View={x:number;y:number;w:number;h:number};
const px=(n:number)=>Math.round(n/2)*2;
const inView=(x:number,y:number,v:View,pad:number)=>x>=v.x-pad&&x<=v.x+v.w+pad&&y>=v.y-pad&&y<=v.y+v.h+pad;
const hash=(x:number,y:number)=>(Math.imul(x^49213,1597334677)^Math.imul(y^6151,3812015801))>>>0;
const CREEK_TILE=256,CREEK_HEIGHT=210,CREEK_TOP=Math.floor(projectAdventureY(creekCenter(SKI_START.x))-114);

export class SnowSkiDetails {
  private gearPaths:readonly (readonly (readonly [string,Path2D])[])[]|null=null;
  private readonly river=new SnowRiverPainter();
  private readonly creekTiles=new Map<number,HTMLCanvasElement>();
  constructor(private calm:boolean){}

  private gear(c:CanvasRenderingContext2D,x:number,y:number,angle:number,upright:boolean,snow:number){
    this.gearPaths??=[BOARD,POLE].map(parts=>parts.map(([color,d])=>[color,new Path2D(d)] as const));
    c.save();
    c.translate(px(x),px(y));
    c.fillStyle='#758b9b5c';c.fillRect(-18,-3,36,7);c.fillRect(-14,4,25,3);
    c.rotate(angle);
    c.scale(.64,.64);
    for(const side of [-1,1]){
      c.save();
      c.translate(side*8,upright?-41+side*2:side*5);
      c.rotate(side*(upright?.065:.10));
      for(const [color,path] of this.gearPaths[0]){c.fillStyle=color;c.fill(path);}
      c.translate(side*11,-10);
      c.rotate(side*.23);
      for(const [color,path] of this.gearPaths[1]){c.fillStyle=color;c.fill(path);}
      c.restore();
    }
    if(snow>.01){
      c.globalAlpha=snow;
      const base=upright?-6:34;
      c.fillStyle='#9fb7c2';
      c.fillRect(-17,base-23,11,20);c.fillRect(4,base-19,13,22);
      c.fillRect(-21,base-56,11,8);c.fillRect(5,base-66,12,10);
      c.fillStyle='#e7efeb';
      c.fillRect(-17,base-25,10,7);c.fillRect(4,base-21,13,9);
      c.fillRect(-22,base-58,12,5);c.fillRect(4,base-67,14,5);
    }
    c.restore();
  }

  drawGear(c:CanvasRenderingContext2D,view:View,fit:number,engine:SnowEngine,front:boolean){
    const run=engine.skiRun;
    c.save();
    c.scale(fit,fit);
    c.translate(-view.x,-view.y);
    const {x,y}=SKIS,py=projectAdventureY(y)-engine.field.height(x,y);
    if(engine.skisByCabin&&front===(y>engine.player.y)&&inView(x,py,view,90)){
      this.gear(c,x,py,-.28,true,engine.chapter==='equip'?0:1-engine.cleaningSkis);
      const clean=engine.cleaningSkis;
      if(clean>.03&&clean<1){
        c.fillStyle='#ecf0e9';
        for(let i=0;i<13;i++){
          const t=(clean*2.7+i*.17)%1,s=Math.sin(i*12.7),d=Math.cos(i*13.8);
          c.fillRect(px(x+s*(13+t*44)),px(py-40+t*t*52+d*(t*20+7)),t<.75?4:2,2);
        }
      }
    }
    const crest=projectAdventureY(SKI_START.y);
    if(engine.stage==='free'&&inView(SKI_START.x,crest,view,130)){
      for(const side of [-1,1]){
        const endX=SKI_START.x+side*57,worldY=SKI_START.y+side*6;
        if(front!==(worldY>engine.player.y))continue;
        const top=px(projectAdventureY(worldY)-engine.field.height(endX,worldY));
        const left=px(endX);
        c.fillStyle='#7d92a054';c.fillRect(left-8,top-5,28,5);
        c.fillStyle='#60514e';c.fillRect(left-3,top-65,6,65);
        c.fillStyle='#c39870';c.fillRect(left-2,top-64,2,57);
        c.fillStyle='#943e47';c.fillRect(left+2,top-62,28,15);
        c.fillStyle='#cc6456';c.fillRect(left+3,top-61,27,5);
        c.fillStyle='#e5c8a0';c.fillRect(left+5,top-55,14,2);
        c.fillStyle='#e8f1ef';c.fillRect(left-4,top-66,8,2);
      }
    }
    const fall=run?.spill,parked=run?.parked;
    if(fall&&run){
      const t=ease(0,.71,run.seconds-fall.at);
      const x=fall.originX+(fall.x-fall.originX)*t,y=fall.originY+(fall.y-fall.originY)*t;
      const projected=projectAdventureY(y)-engine.field.height(x,y)-Math.sin(t*Math.PI)*(this.calm?16:46);
      if(front===(y>engine.player.y)&&inView(x,projected,view,88)){
        this.gear(c,x,projected,fall.angle-Math.PI/2+.68+Math.sin(t*Math.PI)*2.1,false,0);
      }
    }else if(parked&&front===(parked.y>engine.player.y)){
      const y=projectAdventureY(parked.y)-engine.field.height(parked.x,parked.y);
      if(inView(parked.x,y,view,75))this.gear(c,parked.x,y,parked.angle-Math.PI/2,false,0);
    }
    c.restore();
  }

  drawSpray(c:CanvasRenderingContext2D,view:View,fit:number,engine:SnowEngine){
    const run=engine.skiRun;
    if(!run||!run.sprays.length)return;
    c.save();
    c.scale(fit,fit);
    c.translate(-view.x,-view.y);
    for(const spray of run.sprays){
      const age=run.seconds-spray.at;
      const splash=spray.kind==='splash',crash=spray.kind==='fall',brush=spray.kind==='shrub';
      const glide=spray.kind==='glide',ice=spray.kind==='ice'||spray.kind==='crust',pole=spray.kind==='pole',grit=spray.kind==='grit';
      const lifetime=splash?.68:ice||grit?.61:pole?.45:.92;
      if(age>=lifetime||!inView(spray.x,projectAdventureY(spray.y),view,132))continue;
      const speed=Math.hypot(spray.vx,spray.vy);
      const ux=speed>1?spray.vx/speed:0,uy=speed>1?spray.vy/speed:1;
      const moving=!pole&&!brush&&speed>30;
      const flow=glide||ice?.29:pole?.018:splash?.13:.10;
      const intensity=spray.power;
      const count=this.calm?4:crash?19:splash?13:brush?13:pole?5:8+Math.round(intensity*5);
      c.globalAlpha=Math.round((1-age/lifetime)*7)/8*(.63+.37*intensity);
      c.beginPath();
      const floor=projectAdventureY(spray.y)-(splash?2:engine.field.height(spray.x,spray.y));
      c.fillStyle=splash?'#afd4df':grit?'#a1a39f':ice?'#d9e7eb':brush?'#dae7e8':'#edf2e8';
      for(let i=0;i<count;i++){
        const seed=i*2.39+spray.x*.04+spray.at*.73;
        const elapsed=age-(i%3)*.016;
        if(elapsed<0)continue;
        const sign=Math.abs(spray.edge)>.25&&i%4!==0?-Math.sign(spray.edge):i%2?1:-1;
        const spread=sign*(19+(i%7)*7)*(crash?1.8:.64+intensity*.71);
        const backwards=age*flow*speed+(moving?9:0);
        const kick=(splash?82:crash?108:ice||grit?44:glide?37:69)*(intensity*.72+.52)*(.50+(i%5)*.11);
        const flight=Math.max(0,(kick-(ice||grit?112:129)*elapsed)*elapsed);
        const x=spray.x+(uy*spread+Math.cos(seed)*19)*elapsed-ux*backwards;
        const y=floor+projectAdventureY((-ux*spread+Math.sin(seed)*15)*elapsed-uy*backwards)-flight;
        const chip=ice||grit;
        c.rect(px(x),px(y),chip&&i%4===0?6:i%4===0?4:2,!chip&&i%5===0?4:2);
      }
      c.fill();
    }
    c.restore();
  }

  drawClumps(c:CanvasRenderingContext2D,view:View,fit:number,engine:SnowEngine,front:boolean){
    const clumps=engine.slopeClumps.moving;
    if(!clumps.length)return;
    c.save();
    c.scale(fit,fit);
    c.translate(-view.x,-view.y);
    for(const clump of clumps){
      const {x,y,radius,phase}=clump,screenY=projectAdventureY(y);
      if(front!==(y>engine.player.y)||!inView(x,screenY,view,152))continue;
      const floor=screenY-engine.field.height(x,y),broke=engine.time-clump.brokenAt;
      if(broke>=0){
        c.fillStyle='#e2edef';
        c.globalAlpha=1-ease(.19,.68,broke);
        for(let i=0;i<(this.calm?4:9);i++){
          const direction=i*2.39+phase,travel=broke*(radius*3+i*4);
          const height=Math.max(0,broke*(43+i*5-broke*131));
          c.fillRect(px(x+Math.cos(direction)*travel),px(floor+Math.sin(direction)*travel*.54-height),i%4?2:4,2);
        }
        c.globalAlpha=1;
        continue;
      }
      const hop=Math.max(0,Math.sin(phase*1.07))*Math.min(11,Math.hypot(clump.vx,clump.vy)*.055);
      const left=px(x-radius),top=px(floor-radius*1.64-(this.calm?0:hop));
      const wide=px(radius*2),high=px(radius*1.70);
      c.fillStyle='#58738c58';c.fillRect(left+3,px(floor),wide-2,4);
      c.fillStyle='#91aabd';c.fillRect(left,top+4,wide,high-8);
      c.fillRect(left+4,top,wide-8,high);
      c.fillStyle='#c1d5df';c.fillRect(left+2,top+4,wide-4,high-10);
      c.fillStyle='#ebf2ed';c.fillRect(left+4,top+2,wide-9,Math.max(3,high*.35));
      c.fillStyle='#a1bdcc';
      c.fillRect(left+px(4+(Math.cos(phase)*.5+.5)*(wide-10)),top+px(high*.54),4,3);
      c.fillRect(left+px(3+(Math.sin(phase)*.5+.5)*(wide-9)),top+px(high*.71),4,2);
    }
    c.restore();
  }

  private creekTile(index:number){
    const saved=this.creekTiles.get(index);
    if(saved)return saved;
    const bitmap=document.createElement('canvas');
    bitmap.width=CREEK_TILE/2;bitmap.height=CREEK_HEIGHT/2;
    const c=bitmap.getContext('2d')!;
    const first=index*CREEK_TILE;
    c.scale(.5,.5);
    c.translate(-first,-CREEK_TOP);
    for(let x=first;x<first+CREEK_TILE;x+=2){
      if(x<=9300)continue;
      const section=creekCrossSection(x+1);
      if(section.bridge>=.57)continue;
      const center=px(projectAdventureY(section.center));
      const half=Math.max(5,px(projectAdventureY(section.half)));
      const upper=center-half,lower=center+half;
      const north=Math.max(2,px(projectAdventureY(section.iceNorth)));
      const south=Math.max(2,px(projectAdventureY(section.iceSouth)));
      const grain=hash(Math.floor(x/6),37)&15;
      c.fillStyle=grain<5?'#8aa5b7':'#9ab2c0';
      c.fillRect(x,upper-6,2,lower-upper+10);
      c.fillStyle=grain%4===0?'#436680':'#466e87';
      c.fillRect(x,upper,2,half*2);
      c.fillStyle='#618aa0';c.fillRect(x,center-2,2,Math.max(2,half-south));
      if(grain<8){c.fillStyle='#527b92';c.fillRect(x,center-4,2,3);}

      c.fillStyle='#536f8c';c.fillRect(x,upper+north-2,2,3);
      c.fillStyle=grain<5?'#97bbc9':'#a6c5d0';c.fillRect(x,upper-1,2,north+1);
      c.fillStyle=grain>11?'#b8d2dc':'#cfe1e4';c.fillRect(x,upper-2,2,3);
      c.fillStyle='#89b1c3';c.fillRect(x,lower-south,2,south+1);
      c.fillStyle='#c2dae1';c.fillRect(x,lower-south+1,2,2);
      c.fillStyle=grain<4?'#d6e5e9':'#e6efee';c.fillRect(x,upper-5-(grain&2),2,3);
      if(grain<4&&north>3){c.fillStyle='#7198ac';c.fillRect(x,upper+2,2,2);}
      if(grain===11){c.fillStyle='#7b8086';c.fillRect(x,lower+2,2,2);}
    }
    this.creekTiles.set(index,bitmap);
    if(this.creekTiles.size>12)this.creekTiles.delete(this.creekTiles.keys().next().value!);
    return bitmap;
  }

  private drawCurrent(c:CanvasRenderingContext2D,view:View,engine:SnowEngine){
    const time=this.calm?0:engine.time;
    const first=Math.floor((view.x-56)/38),last=Math.ceil((view.x+view.w+44)/38);
    c.fillStyle='#b8d5dc';
    for(let i=first;i<=last;i++){
      const seed=hash(i,711),pace=24+seed%26;
      const progress=(seed%38+time*pace)%38;
      const fade=ease(0,7,progress)*(1-ease(30,38,progress));
      if(fade<.08)continue;
      const x0=i*38+progress;
      const lane=((seed>>>11)%13-6)*.102;
      c.beginPath();
      for(let span=0;span<10+seed%12;span+=4){
        const x=x0+span;
        if(x<9300)continue;
        const {center,bridge,half,iceNorth,iceSouth}=creekCrossSection(x);
        if(bridge>=.57||Math.abs(lane*half)>half-Math.max(iceNorth,iceSouth)-1)continue;
        c.rect(px(x),px(projectAdventureY(center+lane*half)),4,2);
      }
      c.globalAlpha=fade*.59;
      c.fill();
    }
    c.globalAlpha=1;

    const run=engine.skiRun;
    if(!run||this.calm)return;
    for(const spray of run.sprays){
      const age=run.seconds-spray.at;
      if(spray.kind!=='splash'||age>.51||spray.x<view.x-50||spray.x>view.x+view.w+50)continue;
      c.globalAlpha=(1-age/.51)*.65;
      c.fillStyle='#d5e8e9';
      for(let offset=-10-age*32;offset<10+age*32;offset+=4){
        const x=spray.x+offset+age*38;
        const {center,bridge,half}=creekCrossSection(x);
        const wake=half*(.29+age*.73)*Math.sin(offset*.14);
        if(bridge<.57)c.fillRect(px(x),px(projectAdventureY(center+wake)),4,2);
      }
    }
    c.globalAlpha=1;
  }

  drawRiverSpray(c:CanvasRenderingContext2D,view:View,fit:number,engine:SnowEngine){
    if(engine.riverRun)this.river.effects.splash(c,view,fit,engine.riverRun,this.calm);
  }

  drawWater(c:CanvasRenderingContext2D,view:View,fit:number,engine:SnowEngine){
    const {x,y,w,h}=view;
    const creek=projectAdventureY(creekCenter(SKI_START.x));
    const river=projectAdventureY(RIVER_Y);
    if(engine.skiRun?.onSkis)this.river.warm(engine.player.x,engine.player.y);
    if(x+w<8400||(y+h<river-82&&(y+h<creek-95||y>creek+95)))return;
    c.save();
    c.scale(fit,fit);
    c.translate(-x,-y);
    this.river.draw(c,view,engine.time,this.calm,engine.riverRun);
    if(y<creek+95&&y+h>creek-95&&x+w>9300){
      for(let index=Math.floor(Math.max(x,9300)/CREEK_TILE);index*CREEK_TILE<x+w;index++){
        c.drawImage(this.creekTile(index),index*CREEK_TILE,CREEK_TOP,CREEK_TILE,CREEK_HEIGHT);
      }
      this.drawCurrent(c,view,engine);
    }
    c.restore();
  }
}
