import {box,line,oval,type Ctx} from './ground';
import {sin,cos,round,clamp,ease,hash} from './math';
import {thursday} from '../island/thursday';
import {halo} from '../island/pixels';
import {road} from './rescue';
import {breaker} from './breaker';
import type {World} from './world';

const ink='#211e38',steel='#797d99',gold='#ffb745',cream='#fff4c5',red='#fe443b',mint='#6ffff0';
function cutter(c:Ctx,w:World){
 const {x,y,speed}=w.rescue!.ship,t=w.time;
 if(Math.abs(x-w.x)>760||Math.abs(y-w.y)>550)return;
 const swell=w.rescue!.storm;
 const bob=sin(t*2.1)*(1.3+swell*3.8)+sin(t*3.7)*(.6+swell*1.6);
 c.save();c.translate(round(x),round(y));c.scale(1.53,1.53);
 oval(c,'#06244775',4,2,86,10);
 // Bands of reflected paint separate and fade in the disturbed surface.
 for(let i=0;i<33;i++){
   const width=(83-i)*(.4+.6*hash(i,6));
   box(c,i%2?'#0b345875':'#1c324469',sin(i*2+t*4)*6-width,5+i,2*width);
   box(c,i%4?'#ff934855':'#fff0a678',sin(i+t*3)*8-20,i+6,4+hash(i,11)*16);
 }
 for(let i=0;i<120;i++){
   const k=(hash(i,5)+t*.56)%1;
   const u=62+k*166,v=(i%2?1:-1)*k*(12+hash(i,4)*16);
   c.globalAlpha=(1-k)*speed;
   box(c,i%4?'#a9faf0':'#ffffff',u,v+sin(t*4+i)*3,6+k*7,2);
 }
 c.globalAlpha=1;
 c.save();c.translate(0,round(bob));c.rotate(sin(t*1.7)*(.014+swell*.047)-speed*.026);c.scale(.94,.94);
 thursday(c,t,true);c.restore();
 for(let i=0;i<75;i++){
   const k=(t*.83+hash(i,0))%1;
   const u=-79+k*161,v=sin(i+t*4)*2+k*3;
   box(c,i%3?'#cefafbb0':'#73cfdb',u,v,2+hash(i,1)*7);
   if(i%2&&speed>.1)box(c,cream,-82+k*25,3-42*k*(1-k)*speed*hash(i,1),3);
 }
 c.restore();
 const alongside=w.rescue!.stage==='done'?1:w.rescue!.stage==='arrival'?ease(10,11.8,w.rescue!.elapsed):0;
 if(alongside){
   for(const side of [-1,1]){
     const ax=x+side*64,ay=y-16+bob;
     const bx=ax+(side<0?-8:-54)*alongside,by=ay+(-818-ay)*alongside;
     for(let i=0;i<15;i++){
       const q=i/14;
       box(c,'#f3d9a1',ax+(bx-ax)*q,ay+(by-ay)*q+q*(1-q)*20,3,3);
     }
   }
 }
}

export function rescueArt(c:Ctx,f:Ctx,w:World){
 const m=w.rescue;
 if(!m)return;
 cutter(c,w);
 if(m.stage==='done'&&(Math.abs(w.x-1710)>650||Math.abs(w.y+838)>550))return;
 const t=w.time;
 if(m.stage==='call'){
   oval(c,'#45204355',35,-5,12,4);
   box(c,ink,26,-24,14,18);box(c,gold,28,-22,10,14);box(c,ink,29,-21,8,5);
   box(c,mint,30,-20,5,2);box(c,ink,36,-33,2,10);
   for(let j=-14;j<-8;j+=2)box(c,ink,30,j,6);
   for(let i=0;i<3;i++){
     const r=4+(t*12+i*5)%15;
     for(let j=-6;j<=6;j++)box(c,cream,37+r*cos(j*.11),-33+r*sin(j*.11),2,2);
   }
   return;
 }
 if(m.stage==='pier'&&!w.buggy?.driving){
   const x=m.target.x,y=m.target.y-40+sin(5*t)*3;
   for(let i=0;i<6;i++)box(f,gold,x-5+i,y+i,11-2*i,2);
 }
 if(m.stage==='run'){
   for(let i=m.routeIndex;i<Math.min(road.length-1,m.routeIndex+24);i++){
     const a=road[i],b=road[i+1];
     const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
     const u=dx/d,v=dy/d;
     for(const side of [-1,1]){
       const x=a.x-u*6+v*side*5,y=a.y-v*6-u*side*5;
       line(c,'#362439bf',x-1,y-1,a.x-1,a.y-1,5);
       line(c,(i-Math.floor(t*5))%5===0?'#ffffff':'#ffce57',x,y,a.x,a.y,3);
     }
   }
   if(Math.hypot(w.x-road[m.routeIndex].x,w.y-road[m.routeIndex].y)>54){
     const a=Math.atan2(m.target.y-w.y,m.target.x-w.x);
     for(const side of [-1,1]){
       const u=w.x+60*cos(a),v=w.y+60*sin(a);
       line(c,cream,u,v,u-8*cos(a)+side*6*sin(a),v-8*sin(a)-side*6*cos(a),3);
     }
   }
 }
 if(m.crest&&m.surge)breaker(c,f,m.crest,t,m.cargo,m.surge);
 if(m.stage!=='signal'&&m.stage!=='arrival'&&m.stage!=='done')return;
 const arrival=m.stage!=='signal',x=1692,y=-811;

 box(f,ink,x-7,y-6,15,8);box(f,steel,x-5,y-6,11,3);
 box(f,ink,x-3,y-26,7,21);box(f,red,x-2,y-24,4,17);
 box(f,ink,x-7,y-36,15,14);box(f,arrival?mint:gold,x-5,y-34,11,10);
 box(f,cream,x-3,y-34,3,8);
 oval(f,arrival?'#49ffe943':'#ffd14345',x,y-30,16+sin(t*6)*3,14);
 if(m.flash>0){
   const q=m.flash/.82;
   f.save();f.globalCompositeOperation='lighter';f.globalAlpha=ease(0,.8,q);
   halo(f,x,y-30,138,'#ffb643c9');
   halo(f,x,y-30,58,'#ffef9aff');
   for(let i=0;i<18;i++){
     const a=i*2.4,r=(.56+hash(i,m.pulses)*.54)*(124-64*q);
     line(f,'#fff9cead',x,y-30,x+r*cos(a),y-30+r*sin(a)*.78,i%4?1:3);
   }
   line(f,cream,x-79,y-30,x+79,y-30,2);
   oval(f,'#fff',x,y-30,12*q+4,12*q+4);
   f.restore();
 }
}

export function weather(c:Ctx,w:World,x:number,y:number,W:number,H:number){
 const t=w.time,intensity=w.rescue!.storm;
 c.save();
 const sky=c.createLinearGradient(0,y,0,y+H);
 sky.addColorStop(0,'#14245097');sky.addColorStop(.67,'#23235253');sky.addColorStop(1,'#25477480');
 c.globalAlpha=intensity;c.fillStyle=sky;c.fillRect(x,y,W,H);
 const phase=(t+3.1)%7.5;
 if(phase<.28&&phase>.09){c.fillStyle='#bceaff36';c.fillRect(x,y,W,H)}
 const wrap=(v:number,n:number)=>((v%n)+n)%n;
 for(let i=0;i<W*H/470;i++){
   const speed=190+hash(i,6)*160;
   const u=x+wrap(hash(i,1)*2200-t*speed*.45-x,W),v=y+wrap(hash(i,5)*1950+t*speed-y,H);
   line(c,i%4?'#d3fbff45':'#ffffff85',u,v,u-3,v+6);
   if(i%3===0){
     const a=x+wrap(hash(i,7)*3000-x,W),b=y+wrap(hash(i,4)*2400-y,H);
     box(c,'#ddfafa78',a,b,2+3*sin(i+t*10));
   }
 }
 c.restore();
}
