import {box,line,oval,type Ctx} from './ground';
import {abs,floor,rng,round,sin} from './math';

// Sprites are painted at twice the old density, referenced to the foot
// of the stairs. Each building gets its own stable wear and joinery.
const roofs=[
 ['#512942','#853538','#ac4030','#ce4f2c','#ee7032','#ff9950','#ffcf81'],
 ['#25354a','#225065','#206873','#228991','#35b2ab','#78d7bc','#cdf4cc'],
 ['#603038','#8b4934','#ae5b31','#cd7736','#e99a46','#ffbd5b','#ffe199'],
 ['#512538','#7c2834','#aa3632','#cc4630','#eb613e','#ff8d51','#ffbd75']
];
const boards=[
 ['#8d503c','#d48a4a','#f7b85f','#ffda8b'],
 ['#9b4642','#d36a49','#f48c5e','#ffb77a'],
 ['#29515a','#39847d','#58b7a3','#96dbb3'],
 ['#9c674b','#d8a76a','#f4d396','#fff0bb']
];
const dark='#342336',shade='#542d32',oak='#8c4933',cedar='#b66737',honey='#df9250',light='#ffcb74',ivory='#ffedb2';

export function cottage(c:Ctx,k:number,id:number){
 const R=rng(9817+id*173),pick=(n:number)=>floor(R()*n);
 const tile=roofs[k],wall=boards[k],trim=boards[[2,3,0,1][k]];
 const rect=(color:string,x:number,y:number,w=1,h=1)=>box(c,color,x,y,w,h);
 function timber(x:number,y:number,w:number,h:number){
   rect(dark,x,y,w,h);
   rect(oak,x+1,y+1,w-3,h-2);
   rect(honey,x+1,y+1,2,h-2);
   for(let j=0;j<h/3;j++)rect(R()<.5?'#52203a69':'#ffd97455',x+1+pick(w-3),y+1+pick(h-6),1,2+pick(4));
 }
 function plank(x:number,y:number,w:number,h:number){
   rect(dark,x,y,w,h);rect(oak,x+1,y+1,w-2,h-2);
   rect(cedar,x+1,y+1,w-2,h-3);rect(light,x+1,y+1,w-2);
   for(let i=0;i<w/4;i++)rect(i%2?honey:oak,x+2+pick(w-9),y+2+pick(h-3),1+pick(6));
   for(const a of [x+3,x+w-5])rect(shade,a,y+2,2,2);
 }
 function planter(x:number,y:number){
   rect(shade,x-13,y,26,7);rect(cedar,x-12,y+1,24,4);rect(light,x-13,y,26);
   for(let i=0;i<38;i++){
     const a=x-12+pick(24),b=y-pick(7)+2;
     rect('#21413b',a-2,b,5,3);rect(i%3?'#528533':'#97bd36',a-1,b-1,4,2);
   }
   for(let i=0;i<10;i++){
     const a=x+pick(25)-12,b=y-pick(8)+1;
     rect('#922643',a-1,b,4,3);rect(id%2?'#ff8b38':'#ff5160',a-1,b-1,3,3);rect('#fff798',a,b,2);
   }
 }
 // Foundation and the cross-bracing visible beneath the deck.
 for(const side of [-1,1]){
   for(const d of [-1,1]){
     const x=side*57-19*d,u=side*57+19*d;
     line(c,dark,x,-20,u,2,5);line(c,oak,x+1,-20,u+1,2,3);line(c,honey,x+1,-20,u+1,2);
   }
   for(const a of [36,82]){
     const x=side*a-5;
     timber(x,-30,11,38);
     rect(shade,x,-13,10,5);rect('#dfb56c',x+1,-6,9,2);rect('#c88148',x+1,-3,9);
   }
 }
 rect(dark,-92,-120,185,97);
 for(let y=-107;y<-28;y+=6){
   rect(wall[1],-90,y,181,6);rect(wall[2],-90,y,181,4);rect(wall[3],-90,y,181);
   for(let i=0;i<26;i++)rect(i%2?wall[1]:wall[3],pick(172)-89,y+1+pick(4),1+pick(8));
   for(const x of [-84,-24,24,84])rect(wall[0],x,y+3);
 }
 rect('#321b3b58',-90,-106,180,17);rect('#361b3550',-90,-104,180,10);
 // Recessed windows, glints on the glass, louvred shutters and deep sills.
 for(const side of [-1,1]){
   const x=side*55;
   rect('#48263e62',x-24,-84,53,43);
   for(const off of [-26,17]){
     const a=x+off;
     rect(dark,a,-84,11,34);rect(trim[0],a+1,-83,9,32);
     for(let j=-82;j<-52;j+=4){
       rect(trim[1],a+2,j,7,3);rect(trim[2],a+2,j,7);
     }
     rect(trim[3],a+1,-83,1,31);rect(shade,a+1,-78,3,2);rect(shade,a+1,-58,3,2);
   }
   rect(dark,x-18,-87,36,39);rect(ivory,x-16,-85,32,35);
   for(const a of [x-14,x+1])for(const y of [-83,-67]){
     rect(dark,a,y,13,14);
     rect(y===-83?'#22566a':'#25344c',a+1,y+1,12,12);
     rect(y===-83?'#368b96':'#34576a',a+2,y+2,11,6);
     for(let i=0;i<6;i++)rect(y===-83?'#87d6c6':'#407887',a+7-i,y+2+i,3);
     rect('#bdf5d9',a+2,y+2,2,2);
   }
   for(let i=0;i<30;i++){
     const w=round(2+4*abs(1-i/19));
     rect('#eca159',x-14,-83+i,w);rect('#ffdb89',x+14-w,-83+i,w);
   }
   plank(x-20,-51,40,5);
   if(id===8||id===5||side===(id%2?1:-1))planter(x,-48);
 }
 // The central door and transom sit on the same axis as the entrance.
 rect('#47203969',-22,-92,48,65);rect(dark,-21,-93,43,65);
 rect(trim[3],-19,-91,39,62);rect(dark,-16,-89,33,60);
 for(let i=0;i<5;i++){
   const x=i*6-14;
   rect(i%2?oak:cedar,x,-74,5,46);rect(honey,x,-73,1,44);
   for(let j=0;j<7;j++)rect('#451c365e',x+pick(5),-73+pick(38),1,2+pick(6));
 }
 for(const x of [-14,-4,6]){
   rect('#20546a',x,-86,9,9);rect('#53a2a3',x+1,-85,8,4);
   line(c,'#b3edce',x+2,-81,x+5,-84);
 }
 for(const y of [-76,-39]){
   plank(-15,y,31,5);rect(dark,-15,y+1,9,3);rect(light,-12,y+2);
 }
 rect(dark,8,-58,5,9);oval(c,honey,10,-55,2,2);rect(ivory,9,-56,2,2);
 // Veranda and steps with sunlit tread edges.
 plank(-98,-28,197,10);rect('#36163186',-94,-20,188,4);
 for(let i=0;i<5;i++){
   const x=23+i,y=-30+i*8;
   plank(-x,y,x*2+1,9);rect(honey,-x+1,y+1,2*x-1,3);
   rect('#ffe198',-x+1,y+4,2*x-1);rect(shade,-x+1,y+7,2*x-1);
   for(let j=0;j<5;j++)rect(cedar,pick(33)-18,y+1+pick(3),2+pick(6));
 }
 for(const side of [-1,1]){
   const a=side<0?-93:25;
   for(let i=0;i<7;i++)timber(a+10*i,-43,5,16);
   plank(a-2,-44,71,5);plank(a,-32,68,5);
   timber(side*91-5,-109,10,94);timber(side*26-3,-47,7,23);
   for(const y of [-90,-87,-33,-30])rect(light,side*91-4,y,8,2);
   line(c,shade,side*90,-79,side*71,-100,4);line(c,honey,side*90,-79,side*71,-100,2);
   // Brass hurricane lamps.
   const x=side*26;
   rect(dark,x,-96,2,15);rect(dark,x-4,-83,10,12);
   rect('#c37839',x-3,-82,8,10);rect('#ffbe3f',x-2,-80,6,6);
   rect('#fffcbe',x-1,-80,3,5);rect(dark,x-5,-82,12,2);rect(light,x-3,-83,7);
 }
 // Deep fascia and exposed rafter tails.
 rect(dark,-111,-112,222,12);
 plank(-109,-108,218,8);
 for(let i=-99;i<=99;i+=11){
   rect(dark,i-3,-103,7,7);rect(oak,i-2,-102,5,5);rect(honey,i-2,-102,4,2);
 }
 if(id===4||id===5||id===9){
   rect(dark,39,-188,21,36);rect(shade,41,-187,17,34);
   for(let j=0;j<7;j++)for(let i=0;i<2;i++){
     rect(i?oak:cedar,41+i*8,-185+j*4,7,3);rect(honey,41+i*8,-185+j*4,6);
   }
   plank(36,-190,27,6);
 }
 const half=64+id%3*5;
 // Mixed sun and shade on individual overlapping courses of clay tiles.
 for(let y=0;y<68;y++){
   const w=round(half+(111-half)*y/68);
   rect(dark,-w-3,y-174,w*2+7);
   rect(tile[0],-w,y-174,w*2+1);
 }
 for(let row=0;row<8;row++){
   const y=-171+row*8,w=round(half+(110-half)*(row+1)/8);
   for(let x=-w;x<w;x+=11){
     const n=1+pick(3),length=Math.min(w-x,11),h=8+pick(3);
     const v=abs(x)>w-18?1:n;
     rect(tile[0],x,y,length,h+1);
     if(length<3)continue;
     rect(tile[v],x,y,length-1,h-1);
     rect(tile[v+1],x+1,y,length-2,h-2);
     rect(tile[v+2],x+1,y,2,h-2);
     rect(tile[v+2],x+2,y+h-3,length-3);
     rect(tile[v+3],x+1,y+h-3,2);
     if(R()<.64)rect(tile[v],x+2+pick(length-2),y+pick(5),1,2);
   }
 }
 for(const s of [-1,1]){
   for(let j=0;j<9;j++){
     const x=s*(half+(110-half)*j/8),y=-174+j*8;
     line(c,dark,x-3,y,x+s*4-3,y+6,7);
     line(c,tile[2],x-2,y,x+s*4-2,y+5,5);
     line(c,tile[s===1?4:5],x-2,y,x+s*4-2,y+5,2);
     rect(tile[6],x-2,y,4);
   }
 }
 rect(dark,-half-5,-179,half*2+11,9);
 for(let x=-half-3;x<half;x+=10){
   rect(tile[2],x,-177,9,6);rect(tile[4],x,-177,8,4);
   rect(tile[6],x,-177,7);rect(tile[5],x,-176,2,4);
 }
 if([1,2,3,5,7].includes(id)){
   // Small attic gable with a circular vent.
   const x=id===3?-32:id===1?30:0;
   for(let i=0;i<=26;i++){
     const w=round(i*1.21);
     rect('#381f3899',x-w+3,-145+i,w*2+5,6);
     rect(wall[i%4===0?0:1],x-w,-148+i,w*2+1);
   }
   for(const s of [-1,1]){
     line(c,dark,x-3,-155,x+32*s-3,-129,7);
     line(c,cedar,x-2,-155,x+32*s-2,-129,4);
     line(c,ivory,x-1,-155,x+32*s-1,-129,2);
   }
   plank(x-32,-123,65,5);
   oval(c,dark,x,-134,10,10);oval(c,light,x,-134,8,8);oval(c,'#204256',x,-134,7,7);
   for(let j=-4;j<=4;j+=4)rect('#599a9a',x-5,-134+j,11,2);
   rect(ivory,x-1,-141,2,15);
 }
 if([1,2,5,7].includes(id)){
   for(let x=-86;x<=86;x++){
     const y=-103+sin((x+86)/172*Math.PI)*9;
     rect(shade,x,y,1,2);rect(light,x,y);
     if((x+86)%13===3){
       const color=['#f24b3f','#ffd258','#40b7ab',ivory][(id+floor((x+86)/13))%4];
       for(let j=0;j<9;j++){
         const w=4-floor(j/2);
         rect(color,x-w,y+j+1,2*w+1);
       }
     }
   }
 }else if(id===8||id===4){
   for(const x of [-89,89]){
     line(c,shade,x,-98,x-10,-67);line(c,shade,x,-98,x+10,-67);planter(x,-67);
   }
 }else{
   const x=id===3?-58:58;
   for(let i=0;i<3;i++)oval(c,[dark,ivory,shade][i],x,-39,11-i*3,11-i*3);
   for(const s of [-1,1]){
     rect('#e94930',x+7*s-2,-41,5,5);rect('#e94930',x-2,-39+7*s-2,5,5);
   }
 }
}
