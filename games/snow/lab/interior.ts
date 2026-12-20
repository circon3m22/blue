import {box,line,oval,type Ctx} from './ground';
import {rng,round,abs,sin,cos} from './math';
import type {Room,Furnishing} from './buildings';
import type {World} from './world';

const ink='#211c30',dark='#482639',wood='#874336',oak='#c57240',sun='#efab58',ivory='#ffdf98';
const fabrics=['#d04636','#16858b','#3e7389','#559357','#ba553a','#367493','#1e746e','#b94655','#6a9749','#c34435','#237f90','#f49533'];

function cabinet(c:Ctx,x:number,y:number,w:number,h:number){
 box(c,ink,x-1,y-h-2,w+2,h+4);
 box(c,wood,x,y-h,w,h);box(c,oak,x+2,y-h+2,w-5,h-3);
 for(let i=3;i<w-3;i+=7)box(c,'#7b37377a',x+i,y-h+1,1,h-2);
 box(c,sun,x-2,y-h-2,w+4,3);
 box(c,ivory,x-1,y-h-2,w+2);
 box(c,dark,x,y-3,w,3);
}
function pot(c:Ctx,x:number,y:number){
 oval(c,ink,x,y,10,3);box(c,'#a54536',x-7,y-12,14,12);box(c,'#ef7842',x-6,y-11,6,10);
 box(c,'#ffb561',x-9,y-12,18,3);
 for(let i=-5;i<=5;i++){
   const h=14+cos(i*4)*6;
   line(c,'#32523b',x,y-12,x+i*3,y-20-h,2);
   for(let j=0;j<10;j++){
     const a=sin(j*.32)*4;
     box(c,i%2?'#3d844e':'#217464',x+i*3+j*i*.13-a,y-20-h+j,2*a+1,2);
     box(c,'#8fc64b',x+i*3+j*i*.13-a,y-20-h+j,a,1);
   }
 }
}
function lamp(c:Ctx,x:number,y:number){
 box(c,dark,x-5,y-7,11,16);box(c,sun,x-4,y-5,8,11);box(c,'#ffffb4',x-2,y-4,5,8);
 box(c,ink,x-6,y-8,13,3);box(c,ink,x-6,y+6,13,3);
 const glow=c.createRadialGradient(x,y,1,x,y,44);
 glow.addColorStop(0,'#ffce658a');glow.addColorStop(1,'#ff941500');
 c.fillStyle=glow;c.fillRect(x-44,y-44,88,88);
}
function windowView(c:Ctx,x:number,y:number,t:number,wide=false,night=false){
 const r=wide?36:20;
 box(c,ink,x-r-5,y-5,2*r+10,56);box(c,sun,x-r-3,y-3,2*r+6,50);
 box(c,night?'#302952':'#85def1',x-r,y,r*2,43);box(c,night?'#de6a69':'#ffe8b6',x-r,y+17,r*2,5);
 if(night)for(let i=0;i<9;i++)box(c,i%2?'#b395cf':'#fbe2b1',x-r+((i*37+abs(x))%(r*2)),y+1+(i*11)%15,1);
 box(c,night?'#143551':'#2785ac',x-r,y+22,r*2,21);
 for(let i=0;i<20;i++)box(c,night?i%3?'#226487':'#ce8286':i%3?'#49c7ce':'#a7f8e4',x+sin(i*12+t*.28)*(r-5)-4,y+24+(i*7)%17,7,1);
 for(const side of [-1,1]){
   box(c,wood,x+side*r-2,y-2,4,48);box(c,ivory,x+side*r-2,y-2,1,48);
 }
 box(c,wood,x-1,y,3,44);box(c,wood,x-r,y+19,r*2,2);
 box(c,ivory,x-r-6,y+44,r*2+12,3);
}
function decor(c:Ctx,p:Furnishing,k:number,t:number,lit:boolean){
 const {item,x,y,rx}=p,col=fabrics[k],R=rng(x*43+y+k);
 c.save();c.translate(x,y);
 oval(c,'#37162d66',3,5,rx+6,9);
 if(item==='plant')pot(c,0,4);
 if(item==='bed'){
   cabinet(c,-33,9,66,21);cabinet(c,-34,-10,7,27);
   box(c,ivory,-30,-24,61,24);box(c,'#ffedcd',-28,-21,14,17);box(c,'#cd986d',-14,-19,2,18);
   box(c,col,-11,-24,43,29);box(c,'#28244466',-11,-2,43,7);
   for(let j=0;j<3;j++)box(c,ivory,-9+j*4,-24,2,29);
   for(let i=0;i<3;i++)for(let j=0;j<2;j++)oval(c,'#fce9a766',9+i*9,-17+j*10,3,2);
 }
 if(item==='desk'||item==='bench'||item==='chart'){
   for(const i of [-29,23])cabinet(c,i,7,6,21);
   cabinet(c,-33,-7,66,17);
   box(c,'#d58a48',-32,-23,64,11);
   if(item==='desk'||item==='chart'){
     box(c,ivory,-19,-24,32,14);box(c,'#63acaa',-17,-23,28,12);
     for(let i=0;i<6;i++)oval(c,'#f6d37b',-5+sin(i)*6,-18+cos(i)*2,4,3);
     box(c,'#c54336',-4,-20,2,2);box(c,ink,-27,-25,6,6);
     line(c,ivory,-24,-25,-19,-35,2);lamp(c,22,-30);
   }else{
     for(let i=-2;i<=2;i++){
       oval(c,ink,i*11,-17,4,3);oval(c,'#bbdee2',i*11,-19,4,3);
       oval(c,k===4?'#fb8b36':'#6aa994',i*11,-19,3,2);
     }
   }
 }
 if(item==='chest'){
   cabinet(c,-19,6,38,23);box(c,dark,-19,-9,38,2);
   for(const i of [-14,10])box(c,'#513444',i,-18,4,24);
   box(c,ivory,-3,-12,7,6);box(c,dark,0,-10,1,3);
 }
 if(item==='shelf'||item==='rack'){
   cabinet(c,-28,3,56,56);
   for(let j=0;j<3;j++){
     box(c,dark,-25,-49+j*16,50,13);
     for(let i=0;i<8;i++){
       const h=5+R()*7;
       box(c,fabrics[(i+j*3+k)%11],-23+i*6,-36+j*16-h,5,h);
       box(c,ivory,-23+i*6,-35+j*16-h,4,1);
     }
     box(c,sun,-26,-35+j*16,52,2);
   }
   if(item==='rack'){
     for(let i=0;i<3;i++)line(c,sun,14+i*4,4,27+i*3,-64,2);
     for(let i=0;i<4;i++)oval(c,[ink,ivory,'#d44933',dark][i],-15,-22,14-i*3,14-i*3);
     box(c,ivory,-17,-36,4,8);box(c,ivory,-17,-15,4,7);
   }
 }
 if(item==='loom'){
   cabinet(c,-28,6,56,11);
   for(const i of [-27,22])cabinet(c,i,3,6,53);
   box(c,sun,-29,-48,59,5);
   for(let i=0;i<18;i++)box(c,i%3?ivory:col,i*2.5-22,-43,2,38);
   for(let j=0;j<6;j++)box(c,j%2?col:'#eb994b',-22,-27+j*4,45,3);
 }
 if(item==='stove'){
   box(c,ink,-8,-72,17,51);box(c,'#606078',-6,-72,4,50);
   box(c,ink,-24,-32,48,38);box(c,'#595468',-22,-29,44,31);
   box(c,dark,-14,-21,28,19);
   for(let i=0;i<6;i++)oval(c,i%2?'#ff8b38':'#ffce60',-10+i*4,-9,3,4+sin(t*3+i)*3);
   oval(c,ink,0,-36,14,8);box(c,'#798391',-9,-42,13,3);box(c,ink,-3,-47,6,4);
 }
 if(item==='radio'){
   cabinet(c,-26,4,52,24);box(c,ink,-21,-41,42,22);box(c,'#4e5867',-19,-39,38,18);
   box(c,'#80e7ae',-16,-36,19,6);box(c,ink,-6,-36,1,6);
   for(let i=0;i<3;i++)oval(c,sun,8+i*4,-27,1,1);
   line(c,ink,14,-41,21,-61,2);box(c,'#fa5f35',19,-62,5,3);
 }
 if(item==='stairs'){
   for(let j=0;j<9;j++){
     const x=-18+j*2,y=5-j*7;
     cabinet(c,x-13,y,39,7);box(c,ivory,x-13,y-8,39,1);
     if(j%2===0)box(c,dark,x-11,y-24,3,21);
   }
   line(c,sun,-30,-20,-12,-81,4);
 }
 if(item==='lens'){
   for(let i=0;i<6;i++)oval(c,i%2?dark:'#b05b39',0,4-i*5,31-i,10);
   box(c,ink,-24,-83,49,60);
   for(let j=0;j<13;j++){
     box(c,lit?(j%2?'#ffca50':'#ff9441'):(j%2?'#354866':'#425d80'),-22,-79+4*j,44,4);
     box(c,lit?'#fff5b3':'#8cb9c9',-6+sin(t*1.7)*11,-79+4*j,13,3);
   }
   for(let i=0;i<4;i++)oval(c,i%2?ink:'#ba4934',0,-82-i*4,27-i*4,7);
   const dx=cos(t*1.7);
   for(let i=0;lit&&i<116;i++){
     c.globalAlpha=.44*(1-i/116);box(c,'#fff598',dx*i,-60-i*.14,2,13+i*.28);
   }
   c.globalAlpha=1;
 }
 c.restore();
}
export function paintRoom(c:Ctx,f:Ctx,w:World,room:Room){
 const t=w.time,k=room.plan,col=fabrics[k],R=rng(k*871+245);
 const tower=room.home.tower;
 box(c,'#151826',-2048,-2048,4096,4096);
 box(c,ink,-182,-149,364,240);
 for(let j=0;j<14;j++){
   const y=-142+j*6;
   box(c,tower?'#4b5365':wood,-172,y,344,6);
   for(let x=-172;x<171;x+=36){
     const u=Math.min(35,171-x);
     box(c,tower?j%3?'#737982':'#84888c':R()>.56?'#a65537':'#b66138',x,y,u,5);
     box(c,'#fbd99155',x,y,u);
   }
 }
 for(let i=-1;i<=1;i++){
   const x=i*112;
   if(i||tower)windowView(c,x,-133,t,!!tower,!!w.watch?.dusk);
   else{
     box(c,dark,-36,-135,72,48);box(c,ivory,-32,-132,64,40);box(c,'#388ba4',-29,-129,58,34);
     for(let j=0;j<8;j++)oval(c,'#8bb555',R()*32-16,R()*14-120,7,5);
     line(c,'#fbd98a',-25,-100,24,-124);
   }
 }
 for(const i of [-3,-1,1,3]){
   const x=i*56-4;
   cabinet(c,x,-58,9,86);if(abs(i)===1)lamp(c,x+4,-107);
 }
 for(let j=0;j<19;j++){
   const y=-66+j*8;
   box(c,dark,-174,y,348,8);
   for(let x=-174;x<174;){
     const len=Math.min(174-x,round(46+R()*59));
     box(c,['#b86a41','#c7824d','#d99053','#cc7645'][Math.floor(R()*4)],x,y,len-1,7);
     box(c,'#ffe8a844',x,y,len-1);box(c,wood,x+2,y+3);
     for(let q=0;q<4;q++)box(c,'#78382e38',x+R()*len*.6,y+1+R()*4,len*.28);
     x+=len;
   }
 }
 for(let i=0;i<4;i++)box(c,[dark,ivory,col,'#7b3537'][i],-71+i*4,-19+i*4,142-i*8,76-i*8);
 for(let j=0;j<4;j++)for(let i=0;i<11;i++){
   const x=-52+i*10,y=-2+14*j;
   for(let h=-4;h<=4;h++)box(c,(j+i)%2?col:'#e9ae69',x-4+abs(h),y+h,9-2*abs(h));
 }
 for(const s of [-1,1]){
   box(c,wood,s*171-5,-140,11,224);box(c,sun,s*171-5,-140,3,224);
   if(tower)for(let j=0;j<65;j++)for(const d of [-1,1]){
     const a=round(j*.85);
     box(c,ink,s<0?-180:171-a,14+d*j,a+10);
     box(c,oak,s*(165-a)-3,14+d*j,6);
   }
 }
 for(const p of room.items)decor(p.y>w.y+3?f:c,p,k,t,!w.watch?.active||!!w.watch.lensView);
 oval(c,'#331e3055',w.x+3,w.y+2,13,4);
 if(room.upper){cabinet(f,-176,88,352,14);return}
 for(const x of [-176,27])cabinet(f,x,88,149,14);
 for(let j=0;j<3;j++)box(c,j%2?oak:sun,-27,79+4*j,54,4);

}
