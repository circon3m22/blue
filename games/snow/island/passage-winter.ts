import {dot,disk,stroke,poly,halo,type C} from './pixels';
import {sin,cos,ease,hash,round,rng,noise} from '../lab/math';
import {plate,heavens,flurry,spruce,mountains,gradient} from './sky';
import type {Player} from './passage-actor';

function bus(g:C,x:number,y:number,t:number){
 g.save();g.translate(round(x),y);
 for(let i=0;i<2;i++){
   disk(g,'#182138',-18-i*43,0,7);disk(g,'#556380',-18-i*43,0,4);
 }
 dot(g,'#241e36',-79,-31,83,30);dot(g,'#cc4534',-78,-30,81,24);
 dot(g,'#f7ac5f',-78,-16,81,4);dot(g,'#fff5dc',-78,-31,80,3);
 dot(g,'#18243c',-77,-26,79,12);
 for(let i=0;i<6;i++){
   dot(g,'#715462',-75+i*10,-25,8,10);dot(g,'#ffbb66',-74+i*10,-25,7,6);
   dot(g,'#fff0a4',-73+i*10,-25,5,2);disk(g,'#31263b',-71+i*10,-16,2,3);
 }
 dot(g,'#36506a',-14,-25,15,10);stroke(g,'#7493a5',-12,-16,-4,-24,2);
 dot(g,'#172038',-12,-11,11,7);dot(g,'#ffdeb1',-11,-9,8);
 for(const a of [-14,1]){
   dot(g,'#fffabe',a,-11,4,4);
   halo(g,a+2,-9,24,'#ff9c4ad9');
 }
 poly(g,'#ffedac4a',[3,-11],[105,6],[35,7],[2,-6]);
 dot(g,'#ff6d44',-80,-9,2,5);
 for(let i=0;i<42;i++){
   const q=(hash(i,5)+t*.9)%1;
   dot(g,'#dcecff8c',-62-q*42,2-q*hash(i,8)*13,3+q*5,2);
 }
 g.restore();
}
function river(g:C,t:number,front:C,player:Player){
 const {width:W,height:H}=g.canvas,Y=round(H*.45),a=ease(0,6,t);
 heavens(g,0,t,Y,W*.69);
 const back=plate('valley',W+40,H,b=>{
   const R=rng(904);
   mountains(b,Y,'#584c78','#b0758b','#ffc699',22);
   mountains(b,Y+31,'#3b4168','#625778','#b387a8',98);
   for(let j=0;j<2;j++)for(let x=0;x<W+45;x+=3+R()*6)spruce(b,x,Y-7+j*10,9+R()*(j?28:17));
   dot(b,'#c0b6d1',0,Y,W+40,9);dot(b,'#5e6081',0,Y+5,W+40,4);
   gradient(b,Y+9,H,['#fdc8a6','#9296c5','#536996','#252d55']);
   for(let i=0;i<W*4;i++){
     const y=R()**2*(H-Y-8),x=R()*W;
     dot(b,i%2?'#40376533':'#ffe6bc58',x,Y+10+y,3+R()*14);
   }
   for(let i=0;i<24;i++){
     let x=R()*W,y=Y+20+R()*(H-Y);
     for(let j=0;j<9;j++){
       const u=x+R()*17,v=y+R()*16-8;
       stroke(b,'#d5effe8c',x,y+1,u,v+1);stroke(b,'#2534568b',x,y,u,v);x=u;y=v;
     }
   }
 });
 g.drawImage(back,-round(12*a),0);
 for(let j=0;j<46;j++){
   const x=round(W*.69+sin(j*1.4+t)*j*.87);
   dot(g,'#ffdea060',x,Y+12+j,3+hash(1,j)*15);
 }
 const bx=W*(.1+.68*a)+20+(H>W?47-33*a:0);
 bus(g,bx,Y+3,t);
 for(let x=0;x<W;x+=49){
   const u=x-round(a*17);
   dot(g,'#352845',u,Y-34,2,39);dot(g,'#503952',u-4,Y-32,10,2);
   for(let i=0;i<49;i++)dot(g,'#413452',u+i,Y-33+sin(i/49*Math.PI)*5);
 }
 const X=W*.41+W*.18*a;
 const bank=round(Y+H*.25);
 for(let j=0;j<9;j++){
   const x=Math.floor(X/10)*10-j*10,y=bank+j*2+(j%2)*3;
   disk(g,'#38467099',x,y,4,2);dot(g,'#ffcba4',x-2,y+2,4);
 }
 disk(g,'#2426457d',X-7,bank,20,4);
 player('walk',round(X),bank,.58+a*.12,t,W*.18*a/.64);
 g=front;
 g.drawImage(plate('banks',W+90,H,b=>{
   const R=rng(113);
   for(let i=0;i<W+90;i++){
     const p=Math.abs((i-42)/W-.5)*2,top=bank+42-67*p**3+noise(i/24,2)*10;
     dot(b,'#253257',i,top,1,H-top);dot(b,'#a9b8de',i,top,1,13+R()*4);
   }
   for(let i=0;i<11;i++){
     const x=i%2?W+38-R()*W*.14:44+R()*W*.15;
     spruce(b,x,bank+25,42+R()*Math.min(186,H*.58),true);
   }
 }),-round(22+a*37),0);
 flurry(g,t,23);
}
function journey(g:C,t:number,front:C,player:Player){
 const {width:W,height:H}=g.canvas,Y=round(H*.5),portrait=H>W;
 heavens(g,1,t,Y,.68*W);
 g.drawImage(plate('ridge',W+90,H,b=>{
   mountains(b,Y+13,'#333952','#53547c','#958ca5',84);
   dot(b,'#7485aa',0,Y+13,W+90,H);
 }),-round(t*10),0);
 for(let i=0;i<2;i++){
   const forest=plate('pines'+i,W,H,b=>{
     const R=rng(i+3283);
     for(let x=0;x<W;x+=R()*11+6)spruce(b,x,Y+23+i*26,R()*(35+i*57)+16,true);
     dot(b,i?'#b3c4d9':'#889abc',0,Y+21+i*26,W,H);
   });
   const dx=round(t*(40+i*83))%W;
   g.drawImage(forest,dx-W,0);g.drawImage(forest,dx,0);
 }
 const pole=round((t*184)%(W+110))-50;
 dot(g,'#22253f',pole,0,7,H);
 dot(g,'#ffc668',pole-16,33,23,4);halo(g,pole-6,36,64,'#ffb85caa');
 g.drawImage(plate('ice',W,H,b=>{
   const R=rng(582);
   for(let i=0;i<W*H/38;i++){
     const x=R()*W,y=R()*H;
     dot(b,'#d6ebff59',x,y,1,1+R()*2);
     if(R()>.87)stroke(b,'#a9d1e74a',x,y,x-2,y+12);
   }
   for(let i=0;i<W;i++){
     const n=noise(i/18,52)*27+R()*6;
     dot(b,'#c6daf1ad',i,Y+51-n,1,n);
     dot(b,'#bfe2fa75',i,H*.14,1,n);
   }
   for(let j=0;j<4;j++)poly(b,'#fff0ca13',[W*.45+30*j,0],[W*.55+30*j,0],[W*.1+30*j,H],[30*j,H]);
 }),0,0);
 const y=Y+49;
 dot(g,'#14162d',0,0,W,H*.14);dot(g,'#221e36',0,y,W,H);
 for(let i=0;i<5;i++){
   const col=['#141529','#594355','#b06a52','#e9975d','#5b3c48'][i];
   dot(g,col,0,H*.14+i*3,W,3);dot(g,col,0,y+3*i,W,3);
   dot(g,col,W-24+i*3,0,4,H);
 }
 const X=round(W*(portrait?.39:.32)+t*2),s=Math.min(2.2,H/161);
 const bounce=round(sin(t*8)+cos(t*15)*.6);
 g.save();g.translate(X,round(Y+51)+bounce);
 for(let j=0;j<4;j++){
   const col=['#110f24','#603046','#86353b','#b65438'][j];
   disk(g,col,-62,-42,51-j*3,34-j*3);dot(g,col,-113+j*3,-42,100-j*6,H);
 }
 g.restore();
 // Piping and pleats on the bench in the foreground.
 const seat=Y+51+bounce;
 for(const [i,col] of ['#130f26','#822d32','#c35635','#ff9957'].entries()){
   disk(g,col,X-6,seat+22,86-i,23-i*2);
   dot(g,col,X-92+i,seat+22,173-2*i,H);
 }
 dot(g,'#87373a',X-88,seat+23,165,H);
 for(let u=-75;u<76;u+=23){
   stroke(g,'#502939',X+u,seat+24,X+u,seat+130,2);
   stroke(g,'#b24a36',X+u+2,seat+24,X+u+2,seat+130);
 }
 disk(g,'#501e33',X,seat+8,47,8);
 player('call',X,seat+4,s*1.07,t);
 g=front;
 halo(g,X+35,Y-41,56,'#63cfff50');
 halo(g,pole,Y,135,'#ffc75a47');
 // A foreground seat drifting against the window as the camera tracks.
 const u=round(W*.81+t*4);
 disk(g,'#140f23',u+69,Y+46,74,47);dot(g,'#140f23',u-5,Y+46,W,H);
 disk(g,'#482337',u+69,Y+46,71,45);dot(g,'#482337',u-2,Y+46,W,H);
 disk(g,'#23192c',u+69,Y+48,68,44);dot(g,'#23192c',u+1,Y+48,W,H);
}
export function drawPassageWinter(g:C,i:number,t:number,front:C,player:Player){
 if(i===0)river(g,t,front,player);else journey(g,t,front,player);
}
