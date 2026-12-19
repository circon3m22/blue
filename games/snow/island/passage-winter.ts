import {dot,disk,stroke,poly,halo,type C} from './pixels';
import {sin,cos,ease,hash,round,rng} from '../lab/math';
import {plate,heavens,flurry,spruce,mountains,gradient} from './sky';
import {busStop} from './shelter';
import type {Player} from './passage-actor';

const ink='#141831',lit='#ffe8a8';
function coach(g:C,x:number,y:number,s:number,t:number,door:number,speed:number){
 g.save();g.translate(round(x),round(y));g.scale(s,s);
 disk(g,'#18163885',-66,4,89,6);
 for(const u of [-115,-26]){
   disk(g,ink,u,-3,11);disk(g,'#556380',u,-3,7);disk(g,'#22263b',u,-3,5);
   disk(g,'#dea66a',u,-3,2);
   for(let j=0;j<5;j++)dot(g,'#b3b7c8',u+4*cos(j*1.257+speed*t*5),-3+4*sin(j*1.257+speed*t*5),1,1);
 }
 g.translate(0,round(speed*sin(t*14)*.72));
 poly(g,ink,[-144,-9],[-144,-53],[-137,-61],[-7,-61],[1,-56],[6,-17],[5,-5],[-144,-5]);
 dot(g,'#98283a',-142,-53,145,45);dot(g,'#e04532',-141,-41,143,26);
 dot(g,'#ffb35f',-141,-28,144,6);dot(g,lit,-141,-27,144,2);
 dot(g,'#ffd3a1',-140,-56,138,4);dot(g,'#351f34',-140,-51,141,24);
 for(let j=0;j<7;j++){
   const u=-137+15*j;
   dot(g,'#cc7053',u,-49,13,20);dot(g,'#ffbe64',u+1,-49,12,16);
   dot(g,'#fff2a1',u+2,-48,10,2);
   if(j%3){disk(g,'#53303e',u+8,-35,4,5);disk(g,'#3c2941',u+7,-30,6,3)}
   stroke(g,'#fff3c04a',u+2,-39,u+11,-48,2);
   dot(g,ink,u,-42,13);dot(g,'#75253c',u+13,-51,2,24);
 }
 for(let j=0;j<7;j++)dot(g,'#581f32',-139+j*2,-20,1,7);
 dot(g,ink,-32,-53,20,47);dot(g,'#ffb84e',-30,-51,16,42);
 for(let i=0;i<3;i++){dot(g,ink,-30,-9-i*3,16);dot(g,'#ffdb85',-30,-10-i*3,16)}
 const w=round(8*(1-door));
 if(w)for(const u of [-30,-14-w]){
   dot(g,ink,u,-51,w,42);dot(g,'#863041',u+1,-49,w-1,39);
   dot(g,'#c68660',u+1,-47,w-1,21);
 }
 dot(g,'#38607a',-10,-49,11,19);stroke(g,'#97b3cd',-9,-35,0,-46,2);
 dot(g,ink,-9,-56,10,5);dot(g,lit,-7,-55,6,2);
 for(let j=0;j<4;j++)dot(g,ink,-7,-21+j*2,11);
 dot(g,'#95acc1',-142,-9,148,2);dot(g,'#fffadc',-141,-59,140,3);
 for(let j=0;j<23;j++)disk(g,'#f9f4ed',-136+j*6,-59,5,1+hash(j,8)*3);
 dot(g,ink,-2,-50,12);dot(g,ink,8,-51,3,7);
 dot(g,'#ff5337',-144,-18,4,6);halo(g,-144,-15,21,'#ff3028c9');
 poly(g,'#ffdda856',[3,-22],[167,0],[112,12],[3,-16]);
 dot(g,'#fffceb',0,-22,5,5);halo(g,4,-20,32,'#ffba46ed');
 if(door)halo(g,-21,-8,18,'#ffb64aab');
 for(let i=0;i<57;i++){
   const q=(hash(i,5)+t*.91)%1;
   g.globalAlpha=(1-q)*speed;
   disk(g,'#dde4ff',-110-q*74,4-q*hash(i,8)*17,3+q*7,1+q*2);
 }
 g.restore();
}
export function drawPassageWinter(g:C,i:number,t:number,f:C,player:Player){
 const {width:W,height:H}=g.canvas,travel=i===1,Y=round(H*(travel?.44:.42));
 const y=round(H*.63),distance=travel?t*81:0,pan=travel?distance*.09:0;
 heavens(g,i,t,Y,W*.73);
 g.drawImage(plate('north',W+72,H,b=>{
   mountains(b,Y-22,'#61507a','#ab7895','#ffc699',27);
   mountains(b,Y+3,'#33446a','#666592','#b0c1dc',74);
   gradient(b,Y+4,H,['#c7cfee','#9facca','#50678f','#28395f']);
   const r=rng(90);
   for(let n=0;n<4600;n++)dot(b,n%2?'#f7edff48':'#49557934',r()*(W+72),Y+r()*(H-Y),2+r()*13,1);
   if(travel)for(let u=0;u<W+75;u+=10){
     const h=4+r()*17;
     dot(b,ink,u,Y-h,12,h+3);
     for(let j=0;j<5;j++)dot(b,lit,u+r()*10,Y-h+r()*h,2);
     dot(b,'#ffc36588',u,Y+6,1,r()*10);
   }
 }),-round(pan),0);
 for(let k=0;k<2;k++){
   const pitch=k?37:11,off=distance*(k?.81:.27);
   for(let n=Math.floor(off/pitch)-2;n*pitch-off<W+66;n++){
     const x=n*pitch-off,h=(k?58:21)*(.45+hash(n,k));
     if(travel&&n%11<7)continue;
     spruce(g,x,y-(k?10:21),h,!!k);
   }
 }
 dot(g,'#566285',0,y-6,W,39);dot(g,'#a4b8d1',0,y+1,W,7);dot(g,'#d0d6ed',0,y+23,W,8);
 for(let j=0;j<W*2;j++){
   const x=(hash(j,4)*W-distance%W+W)%W;
   dot(g,j%3?'#dce4f46e':'#101a3840',x,y+hash(j,5)*27,3+hash(j,3)*10);
 }
 if(travel){
   const x=W*(.28+.5*ease(0,5,t));
   coach(g,x,y+6,.68,t,0,1);
   for(let k=0;k<5;k++){
     const u=k*218-distance*1.37;
     stroke(f,ink,u,y+24,u-3,y-85,4);
     for(let j=0;j<218;j+=2)dot(f,ink,u-3+j,y-80+sin(j*Math.PI/218)*16,3,1);
     dot(f,ink,u-12,y-77,21,3);dot(f,lit,u-10,y-73,7,2);halo(f,u-7,y-71,34,'#ffad4b9e');
   }
   for(let j=0;j<9;j++)spruce(f,j*154-distance*1.74,H+35,85+hash(j,3)*74,true);
 }else{
   const s=Math.min(1.48,W/184),arrive=1-(1-Math.min(1,t/2.95))**2,depart=ease(4.85,7.23,t);
   const x=W*.65-W*.82*(1-arrive)+(W+130)*depart;
   const door=ease(2.84,3.16,t)*ease(4.81,4.55,t);
   busStop(g,W*.18,y-7,.85);
   coach(g,x,y+4,s,t,door,1-arrive+depart);
   const q=ease(3.13,4.48,t),px=W*.32*(1-q)+(x-s*22)*q,py=y+21-q*(19+s*6);
   disk(g,'#24294771',px,py,(1-q)*16,3);
   player(q>0?'walk':'wait',px,py,.74-.23*q,t,q*102);
   if(q>.83){f.globalAlpha=ease(.83,1,q);f.drawImage(g.canvas,0,0);f.globalAlpha=1}
 }
 flurry(f,t,travel?-143:-26);
}
