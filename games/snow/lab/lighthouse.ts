import {dot as b,disk as o,stroke as l,poly,halo,type C} from '../island/pixels';
import {abs,cos,sin,round,rng} from './math';
const ink='#181a32',iron='#39405b',edge='#8194a1',cream='#ffefbf',gold='#ffc462',rust='#a74a36',wood='#563339';
const brick=['#ff7950','#d84936','#a62f33','#65243b','#401f38'];
const lime=['#fff2cd','#e5c7a6','#b0948d','#776777','#494057'];
export function lighthouse(c:C){
 const rand=rng(317);
 for(let j=0;j<4;j++){
   o(c,ink,0,-1-j*5,59-j*3,15);o(c,j===3?cream:edge,0,-3-j*5,58-j*3,14);
 }
 // Courses of curved masonry in morning light.
 for(let j=0;j<160;j++){
   const r=round(47-j*.116),pal=j>41&&j<76||j>116?brick:lime;
   for(let i=-r;i<=r;i++){
     const v=i/r,y=-10-j-round(v*v*10);
     const k=v<-.93?2:v<-.39?0:v<.12?1:v<.52?2:v<.81?3:4;
     b(c,abs(i)===r?ink:pal[k],i,y,1,2);
     if(j%7===0||(i+91+(Math.floor(j/7)%2)*7)%15===0)b(c,'#30193222',i,y+1);
     if(j%7===1&&rand()<.52)b(c,'#fff6b833',i,y+1);
     if(j%7===2&&rand()<.035)b(c,'#63213724',i,y+1,1,3+rand()*5);
     if(rand()<.022)b(c,rand()<.5?'#351b393d':'#fff4bc50',i,y,2);
   }
 }
 for(const j of [7,41,76,116,150]){
   const r=round(48-j*.116);
   for(let i=-r;i<=r;i++){
     const y=-j-10-round((i/r)**2*10);
     b(c,ink,i,y,1,4);b(c,i<10?edge:iron,i,y,1,2);
     if(i%11===0)b(c,cream,i,y,2);
   }
 }
 // The copper downpipe follows the taper of the shaft.
 l(c,ink,23,-173,37,-25,4);l(c,'#aa6348',24,-173,38,-25,2);
 for(let i=0;i<7;i++){
   const x=24+i*2,y=-164+i*22;
   b(c,ink,x-2,y,7,4);b(c,gold,x-1,y,4);b(c,edge,x-1,y+2,5);
 }
 for(let row=0;row<2;row++)for(let x=-54;x<=54;x++){
   const y=-9+row*6-round(12*(x/54)**2),n=(x+56+row*6)%14;
   b(c,n===0?ink:x<-12?'#9b9091':x<18?'#736876':'#48465e',x,y,1,6);
   b(c,n===0?iron:x<18?'#d9bda0':edge,x,y);
 }
 for(const [x,y] of [[-13,-85],[12,-125],[-9,-158]]){
   for(let j=0;j<3;j++){
     const col=[wood,cream,ink][j];o(c,col,x,y,9-j*2,8-j*2);b(c,col,x-9+j*2,y,19-j*4,15);
   }
   b(c,gold,x-4,y,8,13);b(c,cream,x-4,y,3,11);b(c,wood,x-1,y-3,2,18);b(c,wood,x-6,y+5,12,2);
   b(c,ink,x-11,y+14,23,4);b(c,cream,x-10,y+14,21,2);halo(c,x,y,23,'#ffb14252');
 }
 for(let j=0;j<4;j++){
   const col=[ink,rust,cream,ink][j];o(c,col,0,-38,18-j*2,16-j*2);b(c,col,-18+j*2,-38,37-j*4,30);
 }
 for(let j=0;j<=10;j++){
   const a=j*Math.PI/10;
   l(c,wood,14*cos(a),-38-12*sin(a),18*cos(a),-38-16*sin(a));
 }
 for(let x=-10;x<=10;x++){
   const y=-37-round(9*Math.sqrt(1-(x/11)**2));
   b(c,['#123146','#39949a','#236b78','#195366'][(x+12)%4],x,y,1,-9-y);
 }
 for(const y of [-29,-15]){
   b(c,ink,-11,y,16,3);b(c,edge,-11,y,14);b(c,gold,-9,y+1,2);b(c,gold,2,y+1);
 }
 for(const [i,col] of [ink,gold,wood,'#87d6d1'].entries())o(c,col,0,-36,6-i);
 l(c,cream,-2,-36,0,-38);o(c,ink,7,-23,3);o(c,gold,7,-23,2);b(c,cream,6,-24,2);
 for(const s of [-1,1]){
   const x=25*s;
   for(let j=0;j<5;j++)b(c,wood,s*16-2,-38+j*6,5);
   b(c,ink,x-4,-35,9,15);b(c,rust,x-5,-35,11,2);o(c,ink,x,-37,2);
   b(c,gold,x-2,-32,5,9);b(c,cream,x-1,-31,3,7);b(c,wood,x-4,-28,9);
   b(c,gold,x-4,-22,9);halo(c,x,-28,19,'#ffb33494');
   l(c,iron,s*18,-162,s*40,-194,4);
 }
 for(let j=0;j<3;j++){b(c,ink,-17-j*3,-9+j*4,35+j*6,5);b(c,cream,-16-j*3,-9+j*4,33+j*6,2)}
 for(let j=0;j<6;j++)o(c,[ink,iron,edge,ink,rust,cream][j],0,-172-j*3,35+j*3,9);
 b(c,ink,-29,-230,59,46);
 for(let i=-26;i<27;i++){
   const y=-226-round((i/26)**2*4);
   b(c,i%10<4?'#266780':'#284663',i,y,1,37);b(c,'#81cace',i,y,1,6);
 }
 for(let i=-13;i<=13;i++)o(c,i%2?'#b0e1dc':'#629eb0',0,-201+i,18-abs(i)*.45,2);
 for(let i=-25;i<=26;i+=10){b(c,ink,i,-231,3,44);b(c,edge,i,-230,1,41)}
 for(let j=0;j<3;j++)o(c,[ink,rust,brick[0]][j],0,-227-j*3,34,8);
 for(let j=0;j<25;j++){
   const r=round(32*Math.sqrt(1-(j/25)**2));
   for(let i=-r;i<=r;i++)b(c,abs(i)===r?ink:brick[Math.min(4,Math.floor(2.4+i/r*2.35))],i,-232-j,1,2);
 }
 for(const x of [-25,-10,9,25]){
   l(c,'#5e2635',0,-256,x,-233,2);l(c,x<0?'#ffa464':rust,0,-256,x,-233);
 }
 b(c,ink,-2,-279,5,25);o(c,ink,0,-258,6);o(c,gold,-1,-259,4);
 for(let i=-49;i<=49;i++){
   const y=-182-round(10*(i/49)**2);
   if(i%8===0){b(c,ink,i,y-20,3,21);b(c,edge,i,y-20,1,19)}
   for(let j=0;j<3;j++){b(c,ink,i,y-20+9*j,1,3);b(c,j?edge:gold,i,y-20+9*j)}
 }
}

export function gallery(c:C,upper:boolean,t:number,night:boolean){
 const R=rng(12);
 b(c,'#101427',-1500,-1200,3000,2400);
 for(let x=-170;x<=170;x++){
   const d=round((x/170)**2*54),top=-161+d;
   b(c,ink,x,top-5,1,248-d*1.6);
   for(let j=0;j<94;j+=7){
     const n=(x+180+(j%2)*9)%18;
     b(c,n===0?'#283044':j%2?'#384758':'#405368',x,top+j,1,6);
     if(n>1)b(c,'#bde6ff29',x,top+j);
   }
   if(!upper){
     b(c,x%7?wood:ink,x,top+62,1,28);
     b(c,'#b96c45',x,top+62,1,2);b(c,iron,x,top+65,1,2);
     if(x%7===1)b(c,'#a5593f',x,top+68,1,20);
   }
   for(const h of [0,8,82,89])b(c,h===8?edge:ink,x,top+h,1,4);
 }
 if(!upper){
   for(const x of [-128,-52,0,52]){
     const y=-125+round((x/170)**2*54);
     for(const [i,col] of [ink,wood,gold,rust,ink].entries())o(c,col,x,y,22-i*2);
     for(let i=0;i<12;i++){
       const a=i*Math.PI/6,u=x+17*cos(a),v=y+17*sin(a);
       o(c,wood,u,v,1);b(c,cream,u,v-1);
     }
     o(c,night?'#283353':'#83c5dc',x,y,12);
     for(let j=0;j<=11;j++){
       const r=round(Math.sqrt(144-j*j));
       b(c,j===0?'#ffc885':night?'#195071':'#277fa0',x-r,y+j,2*r+1);
       b(c,'#a6d9e7',x+r*.7*sin(j*13+t),y+j,2);
     }
     l(c,'#cbf3ff88',x-9,y+1,x-2,y-9,2);b(c,ink,x-1,y-13,3,27);b(c,ink,x-13,y-1,27,3);
     b(c,wood,x-21,y+21,43,5);b(c,'#da9854',x-21,y+21,43);
   }
   for(let x=-136;x<62;x++)b(c,ink,x,-153+54*(x/170)**2+7*Math.abs(sin(x*.04)),2,3);
 }else for(let x=-156;x<=156;x+=52){
   const y=-147+round((x/170)**2*54);
   b(c,ink,x-21,y-2,43,70);b(c,gold,x-19,y,39,65);
   b(c,night?'#222242':'#8fcada',x-17,y+2,35,60);
   b(c,night?'#b8666d':'#fff1c8',x-17,y+30,35,12);
   b(c,night?'#123253':'#267398',x-17,y+39,35,24);
   for(let i=0;i<36;i++)b(c,i%4?'#a1effb77':cream,x-17+round(R()*29),y+40+R()*20,4+sin(i+t)*3);
   if(night)for(let j=0;j<16;j++)l(c,'#9ccfff75',x-16+j*2,y+2+(j*13+t*65)%47,x-14+j*2,y+9+(j*13+t*65)%47);
   for(const j of [0,5,22])l(c,'#c0faff27',x-15,y+31+j,x+14,y+3+j,2);
   b(c,ink,x-1,y,3,65);b(c,iron,x-18,y+28,36,3);
   b(c,wood,x-22,y+64,44,6);b(c,cream,x-22,y+64,44,2);
 }
 for(let j=0;j<21;j++){
   const y=-61+j*7,r=round(168-42*(Math.abs(y)/80)**3);
   for(let x=-r;x<r;){
     const n=Math.min(r-x,round(16+R()*45));
     b(c,wood,x,y,n,7);b(c,['#80473b','#935542','#ad6544','#b4724d'][Math.floor(R()*4)],x,y,n-1,6);
     b(c,'#ffd68a70',x,y,n-1);b(c,'#341d3644',x+2,y+3,n*.55);x+=n;
   }
 }
 for(let j=0;j<6;j++)o(c,[ink,wood,gold,ink,edge,'#1c4253'][j],0,6,81-j*2,52-j*1.4);
 for(let i=0;i<8;i++){
   const a=i*Math.PI/4,r=i%2?40:56;
   for(const s of [-1,1])poly(c,s<0?'#407888':'#bf995c',[0,6],[r*cos(a),6+r*.63*sin(a)],[16*cos(a+s*.39),6+10*sin(a+s*.39)]);
 }
 o(c,ink,0,6,9,6);o(c,gold,0,6,6,4);
 for(let j=0;j<60;j++){
   const a=j*Math.PI/30;
   l(c,j%5?edge:gold,cos(a)*69,6+sin(a)*44,cos(a)*(j%5?66:58),6+sin(a)*(j%5?42:36));
 }
 for(const s of [-1,1]){
   b(c,ink,s*78-5,-113,11,19);b(c,gold,s*78-3,-110,7,13);b(c,cream,s*78-1,-108,3,10);
   halo(c,s*78,-103,47,'#ffa32a99');
 }
 if(!upper){b(c,wood,-26,68,53,19);for(let i=0;i<4;i++)b(c,gold,-26,68+i*5,53,1)}
}
export function fresnel(c:C,t:number,lit:boolean){
 for(let j=0;j<15;j++)o(c,[ink,iron,edge,wood,gold][j%5],0,6-j*2,35-Math.floor(j/5)*4,9);
 for(let j=-31;j<=31;j++){
   const r=round(17+10*Math.sqrt(1-(j/32)**2));
   const y=-59+j;
   b(c,ink,-r-1,y,2*r+3);
   b(c,(lit?['#a94127','#ff9e22','#ffce52','#fffabc']:['#21405e','#37778e','#62aabd','#a7dee0'])[(j+32)%4],-r,y,2*r+1);
   b(c,'#0e122c88',r-7,y,8);b(c,'#13253c55',-r,y,4);
   b(c,'#fffced8a',-r+5,y,2);
   const cx=sin(t*1.7)*11;
   b(c,'#fff4be55',cx-6,y,13);
   b(c,lit?cream:'#defaff',cx-2,y,5);
 }
 for(let j=0;j<12;j++){
   const a=(j+t*.35)*Math.PI/12;
   b(c,iron,27*cos(a)-2,-18+6*sin(a),4,6);
   b(c,cream,27*cos(a)-2,-18+6*sin(a),4);
 }
 for(const y of [-74,-45]){b(c,ink,-28,y,57,3);b(c,gold,-27,y,55)}
 for(let i=0;i<6;i++)o(c,[ink,rust,gold][i%3],0,-91-i*3,32-i*3,7);
 for(const s of [-1,1]){
   b(c,ink,s*29-2,-94,6,72);b(c,gold,s*29,-91,2,66);
   for(const j of [-85,-34])o(c,rust,s*29,j,5,4);
 }
 if(lit){
   halo(c,0,-57,76,'#ffaf429d');
   for(let i=0;i<160;i++)b(c,'#fff68630',i*cos(t*1.7),-68-i*.12,3,22+i*.24);
 }
}
