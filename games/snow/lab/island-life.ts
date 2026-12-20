import {beacon,seaDistance,delta} from './coast';
import {box,line,oval,type Ctx} from './ground';
import {cos,floor,hash,sin,abs} from './math';
import type {World} from './world';

export function islandLife(c:Ctx,water:Ctx,w:World,x:number,y:number,width:number,h:number){
 const t=w.time,lx=beacon.x,ly=beacon.y-281;
 if(w.watch?.stage==='done'&&ly>y-65&&ly<y+h+60&&lx>x-380&&lx<x+width+380){
   const angle=t*.84+.4,k=cos(angle),s=sin(angle);
   const light=c.createRadialGradient(lx,ly,0,lx,ly,32);
   light.addColorStop(0,'#fffacd');light.addColorStop(.24,'#ffec6e99');light.addColorStop(1,'#ffba3a00');
   c.save();c.globalCompositeOperation='lighter';
   if(s>-.65){
     c.globalAlpha=.18+.16*s;
     for(let i=12;i<380;i+=2){
       const r=2+i*.065;
       c.globalAlpha=(.23+.16*s)*(1-i/380)*abs(k);
       box(c,'#fff3b1',lx+i*k,ly+i*s*.16-r,2,r*2);
     }
   }
   c.globalAlpha=.84;
   c.fillStyle=light;c.fillRect(lx-32,ly-32,64,64);c.restore();
   box(c,'#fffbd9',lx-3+4*k,ly-5,6,10);
 }
 for(let i=floor(x/118)-1;i<=(x+width)/118+1;i++)
 for(let j=floor(y/96)-1;j<=(y+h)/96+1;j++){
   const a=hash(i-8,j+51);
   if(a>.47)continue;
   const u=(i+hash(i,j))*118,v=(j+hash(i+1,j))*96,d=seaDistance(u,v);
   if(delta(u,v)>.45&&d>8){
     for(let k=0;k<6;k++){
       const px=u+sin(k*4)*10,py=v+cos(k*3.2)*7+sin(t+k);
       oval(water,'#0e5d50',px,py+1,4,2);oval(water,'#77ac4a',px,py,4,2);
       box(water,'#bed95d',px-3,py-1,4);
     }
     box(water,'#ff86a0',u-2,v-3,5,3);box(water,'#ffe9b6',u,v-4,2,2);
   }
   if(d>-95||v>-360||a>.23)continue;
   const px=u+28*sin(t*.74+i)+8*cos(t*2.7),py=v+19*cos(t+j)+6*sin(t*3);
   const flap=1+abs(sin(t*13+i))*2;
   for(const side of [-1,1])line(c,a>.12?'#fff790':'#61edff',px,py,px+side*flap,py-2,2);
   box(c,'#452634',px+1,py,1,3);
 }
 if(w.y<-2720||w.x>1200&&w.y>-1300){
   for(let j=0;j<4;j++){
     const px=(w.y<-2720?210:1500)+cos(t*.32+j*.52)*188;
     const py=(w.y<-2720?-3181:-926)+sin(t*.72+j)*55+15*sin(t*.3);
     const lift=3+sin(t*6+j)*3;
     for(const side of [-1,1]){
       line(c,'#263643',px,py,px+side*5,py-lift,2);
       line(c,'#fff9e0',px,py-1,px+side*5,py-lift-1,2);
       line(c,'#36435d',px+side*5,py-lift,px+side*9,py-lift+2);
     }
   }
 }
}
