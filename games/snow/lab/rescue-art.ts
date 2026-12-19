import {box,line,oval,type Ctx} from './ground';
import {sin,cos,round,clamp,ease,hash} from './math';
import {drawKordaStructure} from '../island/structure-art';
import type {World} from './world';

const ink='#211e38',steel='#797d99',gold='#ffb745',cream='#fff4c5',red='#fe443b',mint='#6ffff0';
function cutter(c:Ctx,t:number){
 const progress=ease(0,4.5,t);
 c.save();c.translate(round(1710+172*(1-progress)),round(-838+sin(t*3)*2));
 for(let i=0;i<60;i++){
   const x=i*19%113-37,y=i*11%15;
   box(c,i%4?'#ccfbf881':'#fffef6',x,7+y+sin(t*4+i),2+i%9);
   if(t<4.5)box(c,cream,42+(i*5+t*32)%64,3+sin(i)*11,7);
 }
 c.scale(.83,.83);
 drawKordaStructure(c,'ferry',0,t);
 c.restore();
}

export function rescueArt(c:Ctx,f:Ctx,w:World){
 const m=w.rescue;
 if(!m)return;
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
   const a=Math.atan2(m.target.y-w.y,m.target.x-w.x);
   for(let j=0;j<3;j++){
     const r=47+j*9,x=w.x+r*cos(a),y=w.y+r*sin(a);
     for(const d of [-1,1]){
       const u=x-5*cos(a)+d*5*sin(a),v=y-5*sin(a)-d*5*cos(a);
       line(c,'#613647bb',x-1,y,u-1,v,3);line(c,j===Math.floor(t*5)%3?cream:gold,x,y,u,v,2);
     }
   }
 }
 if(m.crest){
   // The breaking front is centred on the same moving line as the impact.
   f.save();
   for(let j=-63;j<=63;j++){
     const edge=ease(63,24,Math.abs(j));
     f.globalAlpha=edge*ease(1410,1450,m.crest);
     const y=-800+j,x=m.crest+(1-edge)*22+sin(j*.28+t*7)*2+sin(j*.12-t*6)*4;
     const h=hash(j,round(t*10));
     box(f,'#0b455b67',x-6,y,32+h*14);
     for(let i=0;i<5;i++){
       const v=hash(i+j,round(t*7));
       box(f,'#b9fafa75',x+15+v*39,y,1+h*6);
       if(v>.6)box(f,'#ffffffae',x-9*v,y-10*v,1+v,2);
     }
     box(f,'#1a93a8bb',x-3,y,20+h*6);
     box(f,'#5cdede',x,y,10+h*5);box(f,'#dcfffa',x-h*3,y,4+h*6);
     box(f,'#ffffffaa',x+h*17,y,3);
     if(h>.5)box(f,cream,x-14*h,y-5*h,2,2);
   }
   f.restore();
 }
 if(m.stage!=='signal'&&m.stage!=='arrival'&&m.stage!=='done')return;
 const arrival=m.stage!=='signal',x=1692,y=-811;
 if(arrival)cutter(f,m.stage==='done'?w.time+6:m.elapsed);
 box(f,ink,x-7,y-6,15,8);box(f,steel,x-5,y-6,11,3);
 box(f,ink,x-3,y-26,7,21);box(f,red,x-2,y-24,4,17);
 box(f,ink,x-7,y-36,15,14);box(f,arrival?mint:gold,x-5,y-34,11,10);
 box(f,cream,x-3,y-34,3,8);
 oval(f,arrival?'#49ffe943':'#ffd14345',x,y-30,16+sin(t*6)*3,14);
 if(m.stage==='arrival'){
   f.save();f.globalCompositeOperation='lighter';
   for(let j=0;j<3;j++){
     const age=m.elapsed-j*.64;
     if(age<0||age>5)continue;
     const k=clamp(age/.85),u=x+(j-1)*55*k,v=y-30-69*k;
     if(k<1)line(f,cream,u,v,u-(j-1)*4,v+9,2);
     for(let i=0;i<72;i++){
       const a=i*2.4,r=(1-Math.exp(-3*Math.max(0,age-.85)))*(12+i%35);
       f.globalAlpha=clamp(2.8-age+i%8*.15);
       box(f,[mint,cream,gold][j],u+cos(a)*r,v+sin(a)*r+8*age*age,2,2);
     }
   }
   f.restore();
 }
}

export function weather(c:Ctx,w:World,x:number,y:number,W:number,H:number){
 const t=w.time,intensity=w.rescue!.storm;
 c.save();
 const sky=c.createLinearGradient(0,y,0,y+H);
 sky.addColorStop(0,'#14245097');sky.addColorStop(.67,'#23235253');sky.addColorStop(1,'#25477480');
 c.globalAlpha=intensity;c.fillStyle=sky;c.fillRect(x,y,W,H);
 const phase=t%7.5;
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
