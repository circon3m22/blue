import {pixels,type Pixels} from './winter-pixels';
import type {Prop} from './snow-map';
import type {SnowEngine} from './snow-engine';
import type {AtmosphereFrame} from './snow-atmosphere';

const ice='#a4c0d0',snow='#e4f0f3',light='#fffdf2',bark='#493942';
const cache=new Map<string,Pixels>();
function cap(p:Pixels,x:number,y:number,size:number){
  const {oval,r,dice}=p;
  oval('#7296ac',x+1,y+1,size,1);
  oval(ice,x,y,size,2);
  oval(snow,x-1,y-1,size-1,2);
  r(light,x-size+1,y-2,size);
  r(snow,x+dice(size),y,2,2);
}
function berries(p:Pixels,x:number,y:number){
  const {r,dice}=p;
  for(let i=0;i<5;i++){
    const u=x+dice(6)-3,v=y+dice(5);
    r('#703040',u,v,2,3);
    r(i%2?'#cf4439':'#f66b3a',u,v,2,2);
    r('#ffbf72',u,v);
  }
  if(dice(3))r(snow,x-3,y-1,5,2);
}
// Young spruce have the same blue undersides and pale snow shelves as
// the large firs. Work from the lowest bough up so the tips overlap.
function spruce(p:Pixels,variant:number){
  const {r,line,dice,poly,oval}=p;
  const [height,span,lean,load]=[[44,16,2,3],[37,18,-2,4],[49,14,-3,2],[41,19,1,3]][variant];
  const axis=(y:number)=>Math.round(lean*(y/height)**2);
  const deep='#223e48',pine='#34555c',tip='#638481',shade='#7190a6';
  line(bark,0,0,0,-13,3);line('#996858',-1,0,-1,-13);
  line(deep,0,-12,lean,-height,2);
  for(let i=0;i<5;i++){
    const level=Math.round(-13-(height-18)*i/4);
    const root=axis(level);
    for(const s of [-1,1]){
      const y=level+dice(4)-2;
      const w=Math.round((span-dice(4))*(1-i*.17));
      const fall=3+dice(4)+Math.floor(w*.20);
      const x=root+s*w,ty=y+fall;
      poly(deep,[root,y-2],[x,ty],[x-s*2,ty+3],[root,y+5],[root-s*3,y+1]);
      line(pine,root,y+1,x,ty,3);
      for(let j=1;j<=w;j+=2){
        const u=root+s*j,v=y+Math.round(j*fall/w);
        const droop=2+dice(4);
        line(deep,u,v,u+s,v+droop,2);
        line(j%3?pine:tip,u,v,u+s*2,v+droop-1);
      }
      // Separate pillows of snow with an icy lip and intermittent drips.
      for(let j=w;j>=0;j--){
        const u=root+s*j,v=y+Math.round(fall*(j/w)**.79);
        const h=load+Math.round(Math.sin((j+variant)*.71)+Math.sin(j*.37))-(j===w?2:0);
        r(shade,u,v-h,1,h+2+dice(2));
        r(ice,u,v-h-1,1,h+2);
        if(h>0)r(s<0?'#edf6f6':'#cedfe9',u,v-h-1,1,h);
        if(s<0&&j<w&&dice(4))r(light,u,v-h-1);
      }
      if(i<3||dice(2)){
        line(pine,x-s,ty+1,x+s*2,ty-1,2);
        r(tip,x+s*2,ty-3,1,3);r(snow,x,ty-2,2);
      }
    }
    const offset=dice(4)-2;
    for(const s of [-1,1])line(pine,root,level,root+offset+s*3,level+6,3);
    oval(shade,root+offset,level+3,3,2);
    oval(ice,root+offset,level+1,3,2);
    oval(snow,root+offset-1,level,2,2);
  }
  poly(pine,[lean,-height-1],[lean+4,-height+7],[lean-4,-height+8]);
  line(ice,lean,-height,lean+2,6-height,3);
  line(snow,lean,-height-1,lean-2,5-height,3);
  r(light,lean-1,-height-2,2,3);
}
function shrub(p:Pixels,variant:number){
  const t=variant%6;
  const {r,oval,line,dice}=p;
  oval('#44678966',4,0,t===2?10:17,3);
  if(t===0||t===5){
    // Blue juniper or a broad, dark mat of crowberry.
    const dark=t?'#283f41':'#254152',mid=t?'#426153':'#326370',top=t?'#728462':'#58928e';
    for(let i=0;i<17;i++){
      const x=dice(39)-19,y=-4-dice(t?9:14)+Math.floor(Math.abs(x)*.25);
      line(dark,0,0,x,y,3);
      oval(dark,x,y,5,3);
      for(let j=0;j<8;j++){
        const u=x+dice(10)-5,v=y+dice(4);
        line(j%3?mid:top,u,v,u+Math.sign(x)*2,v-dice(4)-1,2);
        if(dice(7)===1)r('#98b5a5',u,v-3,2);
      }
      if(!dice(2))cap(p,x,y-3,4+dice(4));
      if(t&&dice(4)===1)berries(p,x-2,y-2);
    }
  }else if(t===4){
    spruce(p,Math.floor(variant/6));
  }else{
    const grass=t===2;
    for(let i=0;i<(grass?16:9);i++){
      const x=dice(grass?27:40)-(grass?13:20),y=-(grass?5+dice(10):9+dice(20));
      const color=grass?['#a57552','#bd9260','#6c5660'][dice(3)]:t===1?'#753d3e':'#50404d';
      line(color,dice(10)-5,0,x*.58,y*.72,grass?1:2);
      line(color,x*.58,y*.72,x,y);
      if(grass){
        if(!dice(3))r('#f2d594',x-1,y-2,2,4);
        continue;
      }
      const u=x+(dice(2)?-5:5);
      line('#9d6d5f',x*.55,y*.65,u,y+1);
      r(ice,u-1,y,3);r(light,x-1,y-1,3);
      if(t===1&&dice(3))berries(p,x,y);
      else if(dice(3))cap(p,u,y+1,3+dice(3));
    }
  }
  oval(ice,0,0,9,2);oval(snow,-2,-1,8,1);
  r(light,-6,-2,6);
}
function rowan(p:Pixels){
  const {line,oval,r,dice}=p;
  for(const [x,y,a,b,w] of [[0,0,-6,-21,6],[-6,-21,-1,-50,5],[-3,-36,-24,-48,3],[-1,-41,18,-57,4],[2,-43,26,-37,3],[-1,-46,3,-70,3]]){
    line(bark,x,y,a,b,w);line('#996450',x-1,y,a-1,b,w-2);line('#d0997d',x-2,y,a-2,b);
    for(let j=0;j<6;j++){
      const u=a+dice(32)-15,v=b-6-dice(14);
      line('#573e49',a,b,u,v,2);
      line('#6c4450',u,v,u+5,v-4);
      cap(p,u,v-2,4+dice(4));
      berries(p,u+2,v);
    }
  }
  oval(ice,2,0,17,4);cap(p,-3,-3,11);
}
function lantern(p:Pixels,side:number){
  const {r,line,oval,bloom}=p;
  oval('#37507088',4,1,13,3);
  r('#372c32',-2,-52,5,53);
  r('#956049',-1,-50,3,50);r('#d19a61',-1,-46,1,39);
  line('#4f3432',0,-34,side*12,-48,3);
  r('#452d30',-4*(side>0?1:4),-50,21,5);
  r('#b1754c',-4*(side>0?1:4),-49,21,2);
  cap(p,side*6,-51,11);
  const x=side*13;
  r('#2c2531',x-1,-46,2,7);r('#302635',x-6,-37,13,16);
  r('#cd733d',x-5,-35,11,12);r('#ffb743',x-4,-35,9,10);
  r('#fff4ab',x-3,-33,7,8);r('#fffef3',x-1,-32,3,6);
  r('#733d2f',x-5,-28,11);r('#714033',x,-35,1,11);
  r('#302635',x-7,-23,15,2);r('#302635',x-7,-38,15,3);
  r('#302635',x-4,-40,9,2);cap(p,x,-40,7);
  cap(p,0,-1,7);bloom(x,-30,29,'#ffb53780');
}
export function drawPlant(c:CanvasRenderingContext2D,prop:Prop,engine:SnowEngine,air:AtmosphereFrame){
  const {kind,variant,x,y}=prop;
  if(kind==='wind'){windStation(c,engine.time,air);return}
  const key=kind+variant;
  let p=cache.get(key);
  if(!p){
    p=pixels(110,110,55,100,977+variant*17);
    if(kind==='lamp')lantern(p,variant?-1:1);
    else if(kind==='rowan')rowan(p);
    else shrub(p,variant);
    cache.set(key,p);
  }
  if(kind!=='lamp'){
    const dx=engine.player.x-x,dy=engine.player.y-y;
    const touch=Math.max(0,1-Math.hypot(dx,dy)/39);
    const sway=Math.sin(engine.time*2+x*.15)+.45*Math.sin(engine.time*4+y);
    const wind=(.78+sway*.68)*air.wind.x/225;
    const flex=kind==='rowan'?.055:variant%6===2?.22:.11;
    const push=touch*Math.sign(dx)*(engine.moving?.4:.23);
    c.transform(1,0,-flex*wind+push,1-touch*.19,0,-Math.min(kind==='rowan'?4:12,engine.field.height(x,y)*.29));
    if(dy<0&&Math.abs(dx)<32&&dy>-68)c.globalAlpha=.72;
  }
  p.draw(c);
}

// A small wind rotor and fabric streamer share the local gust field.
function windStation(c:CanvasRenderingContext2D,time:number,air:AtmosphereFrame){
  c.save();c.scale(2,2);
  const r=(color:string,x:number,y:number,w=1,h=1)=>{
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);
  };
  r('#28283b',-3,-78,6,80);r('#c08457',-2,-78,3,78);r('#f1c48c',-2,-75,1,73);
  for(const s of [-1,1])for(let i=0;i<14;i++)r('#664537',s*i,-22+1.5*i,3,4);
  r(ice,-17,0,33,3);r(snow,-14,-2,25,3);
  const wind=air.wind.strength;
  const length=Math.round(32+wind*19);
  for(let i=0;i<length;i++){
    const t=i/length,half=Math.round(8-4*t);
    const y=-70+t*t*(18-19*wind)+t*4*Math.sin(time*6-t*6);
    const stripe=Math.floor(t*5)%2;
    r('#522639',i+6,y-half-1,2,half*2+3);
    r(stripe?'#adc4d2':'#bd2731',i+6,y-half,2,half*2+1);
    r(stripe?'#fffef1':'#ff5532',i+6,y-half,2,half+2);
    r(stripe?'#ffffff':'#ffae65',i+6,y-half+1,2,2);
  }
  for(let j=0;j<4;j++){
    const a=time*2.7+Math.sin(time*.7)*1.6+j*Math.PI/2;
    for(let i=2;i<15;i++){
      const x=Math.cos(a)*i,y=-71+Math.sin(a)*i;
      r('#302b3d',x-3,y-3,6,6);r(i>9?'#ff3e21':'#fff1c1',x-2,y-2,4,4);
    }
  }
  r('#36283b',-4,-75,8,8);r('#ffe482',-2,-73,4,4);
  c.restore();
}
