import {SnowBudget, shelterWind} from './snow-wind.js';
import {projectAdventureY} from '../go/app/adventure-projection';
import {CABIN_WALL_HEIGHT,ridgeY} from './snow-map';

const depth = projectAdventureY(1);
const layers = [
  {perspective:.31, width:.82, storm:'#aec3cf', snow:'#edf6fa', night:'#adc8e0', alpha:.65},
  {perspective:.77, width:1.35, storm:'#fafcfa', snow:'#fffcf2', night:'#d8ebff', alpha:.86},
  {perspective:1.38, width:2.1, storm:'#ffffff', snow:'#fffdf3', night:'#f1f8ff', alpha:.92},
];

function fogTexture(rgb,aroundPlayer,whiteout=false) {
  const image=document.createElement('canvas');
  image.width=96;
  image.height=aroundPlayer?96:32;
  const c=image.getContext('2d');
  c.scale(image.width/2,image.height/2);
  if(aroundPlayer){
    const gradient=c.createRadialGradient(1,1,0,1,1,1);
    const stops=whiteout?[[0,0],[.13,.09],[.30,.55],[.55,.93],[1,1]]
      :[[0,0],[.20,.015],[.42,.25],[.67,.75],[1,.97]];
    for(const [offset,opacity] of stops){
      gradient.addColorStop(offset,'rgba('+rgb+','+opacity+')');
    }
    c.fillStyle=gradient;
    c.fillRect(0,0,2,2);
  }else{
    // Irregular streamers cut through a larger cloud instead of moving a
    // featureless oval across the screen.
    const texture=new ImageData(image.width,image.height);
    const [red,green,blue]=rgb.split(',').map(Number);
    for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
      const u=x/image.width,v=y/image.height;
      const lift=.12*Math.sin(u*6.28)+.045*Math.sin(u*17.3);
      const gap=v-.53-lift;
      const falloff=Math.max(0,1-Math.abs(gap)*2.65);
      const streak=.53+.22*Math.sin(gap*24+u*5)+.17*Math.cos(gap*44-u*10);
      const broken=.80+.18*Math.sin(u*23+v*14+Math.cos(u*13));
      const alpha=Math.min(1,Math.sin(u*Math.PI)**.66*falloff**1.7*streak*broken);
      const offset=(y*image.width+x)*4;
      texture.data[offset]=red;
      texture.data[offset+1]=green;
      texture.data[offset+2]=blue;
      texture.data[offset+3]=Math.round(alpha*255);
    }
    c.putImageData(texture,0,0);
  }
  return image;
}

function beaconTexture(){
  const image=document.createElement('canvas');
  image.width=image.height=32;
  const c=image.getContext('2d');
  const bloom=c.createRadialGradient(16,16,0,16,16,16);
  bloom.addColorStop(0,'rgba(255,215,153,.89)');
  bloom.addColorStop(.28,'rgba(248,180,112,.53)');
  bloom.addColorStop(1,'rgba(239,162,94,0)');
  c.fillStyle=bloom;
  c.fillRect(0,0,32,32);
  return image;
}

export class BlizzardPainter {
  constructor(canvas, hut, reduced = false) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:true});
    this.hut=hut;
    this.reduced=reduced;
    this.budget=new SnowBudget(matchMedia('(pointer: coarse)').matches,reduced);
    this.lastTime=-1;
    this.lastFrame=-1;
    this.lastDrawCost=0;
    this.previousView=null;
    this.lastCount=0;
    this.lastNight=null;
    this.wasInside=false;
    let seed=9847;
    const random=()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
    this.particles=Array.from({length:1280},()=>({
      u:random(),v:random(),x:0,y:0,vx:0,vy:0,
      speed:.58+random()*.84,wave:random()*Math.PI*2,
    }));
    const mix=(a,b,t)=>a.map((value,i)=>Math.round(value+(b[i]-value)*t)).join(',');
    this.whiteoutHalo=null;
    this.beacon=null;
    this.palettes=Array.from({length:9},(_,i)=>{
      const t=i/8;
      return {
        tint:'rgb('+mix([234,243,247],[114,140,165],t)+')',
        haloColour:mix([228,239,247],[141,166,193],t),
        ribbonColour:mix([246,244,240],[174,195,220],t),
      };
    });
  }

  resize(cssW,cssH) {
    // Composited with the pixel scene at its native density instead of DPR.
    const scale=Math.min(1,(this.budget.compact?480:920)/Math.max(cssW,cssH,1));
    const w=Math.max(1,Math.ceil(cssW*scale)),h=Math.max(1,Math.ceil(cssH*scale));
    if(this.canvas.width!==w||this.canvas.height!==h){
      this.canvas.width=w;
      this.canvas.height=h;
    }
  }

  paint(engine,view,air,force=false) {
    const now=performance.now(),time=engine.time;
    if(this.lastFrame>0&&!engine.paused)this.budget.observe((now-this.lastFrame)/1000,this.lastDrawCost);
    this.lastFrame=now;
    const changed=this.lastNight!==air.night||this.wasInside!==engine.inside;
    if(!force&&!changed&&time-this.lastTime<1/this.budget.frequency-.001)return;
    const dt=this.lastTime<0?0:Math.min(.11,Math.max(0,time-this.lastTime));
    this.lastTime=time;
    this.lastNight=air.night;
    this.wasInside=engine.inside;
    const {x,y,w,h}=view;
    const c=this.ctx,canvas=this.canvas,previous=this.previousView;
    const reset=force||!previous||Math.abs(previous.x-x)>w||Math.abs(previous.y-y)>h;
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    c.clearRect(0,0,w,h);
    c.save();
    if(engine.inside){
      c.beginPath();
      c.rect(0,0,w,h);
      const top=projectAdventureY(this.hut.y-this.hut.d)-CABIN_WALL_HEIGHT-y-16;
      c.rect(this.hut.x-this.hut.w/2-x-12,top,this.hut.w+24,projectAdventureY(this.hut.d)+CABIN_WALL_HEIGHT+34);
      c.clip('evenodd');
    }
    const palette=this.palettes[Math.round(air.darkness*8)];
    this.paintFog(c,view,engine,palette,air);
    const run=engine.skiRun;
    const rush=!this.reduced&&run?.onSkis&&!run.finished?Math.min(1,Math.max(0,(run.speed-144)/205)):0;
    this.paintFlakes(c,view,previous,air,time,dt,reset,rush*(run?.vx??0),rush*(run?.vy??0));
    if(air.spindrift>.11){
      palette.ribbon??=fogTexture(palette.ribbonColour,false);
      this.drawSpindrift(c,engine.field,view,air,time,palette.ribbon);
    }
    if(engine.inside){
      c.globalAlpha=.54;
      c.fillStyle='#19273e';
      c.fillRect(0,0,w,h);
    }
    c.restore();
    this.previousView=view;
    this.lastDrawCost=performance.now()-now;
  }

  paintFog(c,view,engine,palette,air) {
    const {x,y,w,h}=view,{storm,wind,whiteout=0}=air;
    const distance=Math.hypot(engine.player.x-this.hut.x,engine.player.y-this.hut.y);
    const yard=engine.inside?0:Math.min(1,Math.max(0,(480-distance)/250));
    c.globalAlpha=.012+storm*(.043+.15*wind.strength*wind.strength);
    c.fillStyle=palette.tint;
    c.fillRect(0,0,w,h);
    if(whiteout>.01){
      c.globalAlpha=whiteout*.20*(1-.5*yard);
      c.fillStyle='#d3e2ed';
      c.fillRect(0,0,w,h);
    }
    if(storm<.01)return;
    // The snow close to Knopik is translucent. Beyond it the air gains
    // opacity steadily, leaving foreground silhouettes legible in a gust.
    const cx=Math.max(.24*w,Math.min(.76*w,engine.player.x-x));
    const cy=Math.max(.26*h,Math.min(.78*h,projectAdventureY(engine.player.y)-y-14));
    c.globalAlpha=storm*(.56+.31*wind.strength)*(1-yard*.39);
    palette.halo??=fogTexture(palette.haloColour,true);
    c.drawImage(palette.halo,cx-w,cy-h*.86,w*2,h*1.72);
    if(whiteout>.01){
      this.whiteoutHalo??=fogTexture('216,231,241',true,true);
      c.globalAlpha=whiteout*.75*(1-yard*.64);
      c.drawImage(this.whiteoutHalo,cx-w,cy-h,w*2,h*2);
    }

    // Each plume occupies a strip of the world. The camera can pass
    // through a plume while its snow continues downwind.
    palette.ribbon??=fogTexture(palette.ribbonColour,false);
    const spacing=this.reduced?215:143,period=1024,now=engine.time;
    const firstLane=Math.floor((y-112)/spacing),lastLane=Math.ceil((y+h+30)/spacing);
    const density=storm*(.35+.63*wind.strength)*(1+whiteout*.39)*(1-.26*yard);
    for(let i=firstLane;i<=lastLane;i++){
      const seed=Math.imul(i+12047,19549663)>>>0;
      const span=610+seed%258;
      const speed=(72+seed%99)*(1+whiteout*.63);
      const drift=now*speed+Math.sin(now*.72+i)*38+seed%period;
      const x0=drift+Math.floor((x-span-drift)/period)*period;
      const top=i*spacing-y+seed%39+Math.sin(now*.74+i*.91)*24;
      const alpha=density*(.77+.22*Math.sin(now*1.1+i*2.7));
      c.globalAlpha=alpha;
      for(let left=x0;left<x+w;left+=period){
        if(left+span>x)c.drawImage(palette.ribbon,left-x,top,span,112+seed%84);
      }
    }
    if(yard>0){
      this.beacon??=beaconTexture();
      const front=projectAdventureY(this.hut.y)-y,center=this.hut.x-x;
      c.globalAlpha=yard*storm*(.74+.05*Math.sin(now*3));
      for(const s of [-1,1]){
        c.drawImage(this.beacon,center+s*102-61,front-128,122,104);
        c.drawImage(this.beacon,center+s*165-42,front-82,84,84);
      }
      c.drawImage(this.beacon,center-40,front-240,80,80);
    }
  }

  paintFlakes(c,view,previous,air,time,dt,reset,skiX,skiY) {
    const {x,y,w,h}=view,{storm,night,wind,whiteout=0}=air;
    const target=this.budget.count(w*h,storm,whiteout);
    const count=Math.min(this.particles.length,Math.floor(target*(1.09+.32*(1-storm+wind.strength))));
    const step=Math.min(1,dt*4.8);
    const breeze=1-storm;
    const widthScale=reset?1:w/previous.w,heightScale=reset?1:h/previous.h;
    const deltaX=reset?0:previous.x-x,deltaY=reset?0:previous.y-y;
    const nearHut=x+w>=this.hut.x-this.hut.w/2&&x<=this.hut.x+this.hut.w/2+235
      && y/depth<this.hut.y+235&&(y+h)/depth>this.hut.y-this.hut.d-235;
    for(let layer=0;layer<layers.length;layer++){
      const profile=layers[layer];
      const {perspective}=profile;
      const trail=((this.reduced?.004:.010)+layer*.003+whiteout*.0025)*storm;
      const fallTrail=trail+.009*breeze;
      const rush=(layer+1)*(.008+layer*.005),flowX=skiX*rush,flowY=skiY*rush*depth;
      const color=night&&whiteout<.46?profile.night:(storm>.32?profile.storm:profile.snow);
      c.fillStyle=color;
      c.beginPath();
      for(let i=layer;i<count;i+=layers.length){
        const p=this.particles[i];
        if(reset||i>=this.lastCount){
          p.x=p.u*w;
          p.y=p.v*h;
          p.vx=wind.x*perspective*p.speed;
          p.vy=22+wind.y*perspective;
        }else{
          p.x=p.x*widthScale+deltaX*perspective;
          p.y=p.y*heightScale+deltaY*perspective;
        }
        const worldX=x+p.x, worldY=(y+p.y+10)/depth;
        const lee=nearHut&&storm>.12&&layer!==0?shelterWind(worldX,worldY,this.hut,wind):1;
        // A shared moving air current makes neighbouring crystals turn
        // together. The smaller eddies lift snow at the edge of a gust.
        const current=Math.sin(worldY*.031+Math.sin(worldX*.011-time*1.7)*1.8+time*.73);
        const lift=Math.cos(worldX*.018-time*3.2+worldY*.013);
        const flutter=Math.sin(time*(1.7+p.speed)+p.wave+worldX*.006);
        const desiredX=(wind.x*lee*(1+current*.22)+flutter*(6+storm*(14+27*(1-lee))))*perspective*p.speed;
        const desiredY=(16+layer*11+wind.y*lee+flutter*(6+storm*(11+24*(1-lee)))+
          lift*current*(17+wind.strength*57))*p.speed;
        p.vx+=(desiredX-p.vx)*step;
        p.vy+=(desiredY-p.vy)*step;
        p.x+=p.vx*dt;
        p.y+=p.vy*dt;
        p.x-=Math.floor(p.x/w)*w;
        p.y-=Math.floor(p.y/h)*h;
        const px=Math.floor(p.x),py=Math.floor(p.y);
        const length=.33+p.v*.86;
        const streakX=Math.round((p.vx*trail-flowX)*length);
        const streakY=Math.round((p.vy*fallTrail-flowY)*length);
        const size=profile.width*(.75+p.u*.48);
        const glint=Math.sin(p.wave+time*(1.9+p.u));
        c.globalAlpha=profile.alpha*(.72+glint*.21);
        if(layer===2&&i%7===2&&glint>-.56&&!this.reduced){
          c.fillRect(px-2,py,6,2);
          c.fillRect(px,py-2,2,6);
          if(glint>.44)c.fillRect(px+2,py-1,1,1);
        }else c.fillRect(px,py,size,size);
        if(streakX||streakY){
          c.moveTo(px+size*.5,py+size*.5);
          c.lineTo(px-streakX,py-streakY);
        }
      }
      c.lineWidth=profile.width*.72;
      c.globalAlpha=profile.alpha*(.39+wind.strength*.17);
      c.strokeStyle=color;
      c.stroke();
    }
    this.lastCount=count;
  }

  drawSpindrift(c,field,view,air,time,texture) {
    const {wind,spindrift}=air;
    const hut=this.hut;
    const cell=this.budget.compact||this.reduced?166:130;
    const minX=Math.floor((view.x-160)/cell);
    const maxX=Math.ceil((view.x+view.w)/cell);
    const minY=Math.floor(view.y/depth/cell);
    const maxY=Math.ceil((view.y+view.h+100)/depth/cell);
    for(let j=minY;j<=maxY;j++)for(let i=minX;i<=maxX;i++){
      const hash=(Math.imul(i+881,73856093)^Math.imul(j+77,19349663))>>>0;
      if(hash%3===0)continue;
      const x=(i+.18+(hash%53)/83)*cell,y=(j+.12+(hash%31)/52)*cell;
      if(y<ridgeY(x)||x>view.x+view.w+20||y*depth>view.y+view.h+110)continue;
      const loose=field.height(x,y);
      if(loose<9)continue;
      const nearHut=Math.abs(x-hut.x)<hut.w*.5+240&&Math.abs(y-hut.y)<hut.d+200;
      const pressure=wind.strength*(nearHut?shelterWind(x,y,hut,wind):1);
      if(pressure<.17)continue;
      const age=(time*(.17+pressure*.17)+(hash%131)/131)%1;
      const theX=x-view.x+age*wind.x*.64;
      const theY=y*depth-view.y-loose-5-age*(10+pressure*12);
      const envelope=Math.sin(age*Math.PI),length=(44+age*118)*(.57+pressure);
      c.globalAlpha=envelope*Math.min(.53,loose/88)*pressure*spindrift*this.budget.scale;
      c.drawImage(texture,theX-length*.4,theY-9,length,12+age*16);
      c.fillStyle='#f7f7f2';
      // Loose powder travels in little braids across the ground. The
      // launch point and the amount that lifts depend on the snow grid.
      const grains=this.reduced?3:this.budget.compact?6:11;
      const packed=field.firmness(x,y);
      const alpha=envelope*pressure*spindrift*(1-packed*.72)*this.budget.scale;
      for(let k=0;k<grains;k++){
        const phase=(hash%97)*.47+k*2.39+age*7;
        const wx=theX+(k/grains-.5)*length*.72;
        const wy=theY+Math.sin(phase)*(2+age*9)+Math.cos(phase*.4)*3;
        c.globalAlpha=alpha*(.22+.33*Math.abs(Math.cos(phase)));
        c.fillRect(Math.round(wx),Math.round(wy),1+(k%4===0?4:1),1+(k%5===0?1:0));
      }
    }
  }
}
