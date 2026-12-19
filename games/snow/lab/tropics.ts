import {box,oval,line,type Ctx} from './ground';
import {abs,clamp,cos,floor,max,min,rng,round,sin,TAU} from './math';
import type {Atlas} from './batch';

const bark=['#33263a','#553236','#804536','#ac6841','#e6a759'];
const palettes=[
 ['#0e3341','#0d493e','#146344','#258345','#4aa344','#99cc40','#d0e257'],
 ['#113543','#0d4847','#106250','#15845b','#31a453','#65c74d','#b2e65c'],
 ['#173542','#174946','#216340','#3d8439','#68a43a','#9dca37','#dfec64']
];
function tree(c:Ctx,k:number){
 const R=rng(k*1901),h=75+6*(k-6),lean=round(R()*26)-13;
 const leaves=palettes[k%3];
 // Use the same tapered strokes for branches and exposed roots.
 const branch=(x:number,y:number,a:number,b:number,r:number,arc:number)=>{
   const n=Math.ceil(Math.hypot(a-x,b-y));
   for(let i=0;i<=n;i++){
     const t=i/n,w=round(r*(1-.63*t)),u=x+(a-x)*t,v=y+(b-y)*t-arc*sin(t*Math.PI);
     oval(c,bark[0],u,v,w+1,w+1);oval(c,bark[2],u-1,v-1,w,w);
     box(c,bark[R()>.26?3:4],u-w,v-2,max(1,w*.52),3);
     box(c,bark[1],u+w*.36,v,max(1,w*.61),2);
   }
 };
 for(let i=0;i<5;i++)branch(0,-22,(R()-.5)*42,-R()*7,4,8);
 branch(0,0,lean,-h,11,-4);
 for(let i=0;i<7;i++){
   const a=(i-3)*13,b=-h+R()*20;
   branch(lean*.53,-h*.54,a+lean,b,4+R()*2, -6);
   if(i%2===0)for(let j=0;j<3;j++){
     const x=a+lean+R()*12,y=b+R()*13,l=R()*28+15;
     line(c,leaves[1],x,y,x-1,y+l);
     for(let q=1;q<l;q+=3)if(R()>.22)box(c,leaves[2+floor(R()*3)],x+(q%2?-1:1),y+q,2,3);
   }
 }
 for(const s of [-1,1])for(let i=1;i<=3;i++){
   const x=s*(i*5+R()*4),y=R()*8;
   branch(0,-10-R()*10,x,y,5,2);

 }
 // Each crown is built from overlapping sprays. Shadowed undersides
 // and small connected groups of highlights follow each spray's arc.
 for(let tier=0;tier<3;tier++){
   const count=7-tier*2;
   for(let j=0;j<count;j++){
     const x=lean+(j-count/2+.5)*14+R()*8-4;
     const y=-h+18-tier*17+R()*12-abs(j-count*.5)*3;
     const r=21+R()*5;
     oval(c,leaves[0],x,y+3,r,13);
     oval(c,leaves[2],x-1,y-2,r,12);
     for(let i=0;i<100;i++){
       const t=R()*TAU,d=Math.sqrt(R()),u=x+cos(t)*r*d,v=y+sin(t)*15*d;
       const light=clamp(floor(2.6+(y-v)*.18+(x-u)*.045+R()*1.7),1,6);
       const dx=round((u-x)*.31)+R()*5-2.5;
       line(c,leaves[light-1],u,v,u+dx,v+5,3);
       line(c,leaves[light],u,v,u+dx*.7,v+2,2);
       if(light>4)box(c,leaves[6],u,v,3,1);
     }
   }
 }
}
function fern(c:Ctx,k:number){
 const R=rng(k*293),p=palettes[k%3];
 for(let i=0;i<14;i++){
   const dir=i%2?1:-1,w=dir*(7+R()*24),h=R()*23+4;
   for(let j=0;j<24;j++){
     const t=j/24,x=w*t,y=-h*sin(t*2.35)+t*7;
     const size=sin(Math.PI*t)*4;
     if(j%4===0&&j>9)continue;
     box(c,p[1],x-1,y-1,2,size+2);
     box(c,p[3+i%2],x-1,y-size,2,size+1);
     box(c,p[5],x,y-size,1,1);
   }
 }
 if(k%2===0)for(let j=-1;j<2;j++){
   const h=21+R()*13;
   line(c,p[4],0,0,j*7,-h,2);
   for(let i=0;i<5;i++){
     const x=j*7,y=-h-i*2;
     line(c,i>2?'#ff8b23':'#e64229',x,y,x+(i%2?3:-3),y-2,3);
     box(c,'#ffe469',x+(i%2?4:-3),y-2,2);
   }
 }
}
// Irregular stone prisms with a broken crown, several independently
// lit planes, fine mineral seams, lichen and shadow under the base.
function boulder(c:Ctx,k:number){
 const R=rng(981+k*9173),zone=floor(k/36);
 const palette=[
   ['#4b3541','#735144','#936451','#b38161','#cda375','#e3bc89','#f6d79d','#ffecbd'],
   ['#222f33','#38423e','#535443','#676546','#82724b','#90904c','#a5ab54','#c5c370'],
   ['#26263a','#3c3b50','#555164','#726b75','#8e8583','#aa9e93','#c1b09a','#e2ceb0']
 ][zone];
 const h=6+R()**1.5*(zone===2?21:13),width=12+R()*7,offset=R()*13-6;
 const crown=.13+R()*.53,slant=R()*.62-.31;
 const pts:number[][]=[],top:number[][]=[];
 for(let i=0;i<9;i++){
   const a=(i+R()*.48)*TAU/9;
   const x=cos(a)*width,y=sin(a)*6;
   pts.push([x,y-2]);
   top.push([x*(crown+.19*R())+offset,y*.58-h+R()*3+slant*x*crown]);
 }
 function poly(p:number[][],color:number){
   let lo=40,hi=-40;
   for(const [,y] of p){lo=min(y,lo);hi=max(y,hi)}
   for(let j=floor(lo);j<=hi;j++){
     let start=99,end=-99;
     for(let i=0;i<p.length;i++){
       const [x,y]=p[i],[u,v]=p[(i+1)%p.length];
       if((y>j)===(v>j))continue;
       const edge=x+(j-y)*(u-x)/(v-y);
       start=min(start,edge);end=max(end,edge);
     }
     if(end>=start)box(c,palette[color],start,j,round(end)-round(start)+1);
   }
 }
 oval(c,palette[0],0,-1,width,5);
 for(const i of [6,7,5,8,4,0,3,1,2]){
   const j=(i+1)%9;
   const shade=clamp(floor(2.2-2*cos(i*TAU/9)+R()*1.5),1,5);
   const mid=(n:number)=>[pts[n][0]*.63+top[n][0]*.37+(n<3?1:-1)*R()*3,
     pts[n][1]*.6+top[n][1]*.4];
   const p=mid(i),q=mid(j);
   poly([pts[i],pts[j],top[j],top[i]],shade);
   poly([pts[i],pts[j],q,p],shade-1);
   poly([p,q,top[i]],shade);
   if(i<5){
     line(c,palette[shade-1],p[0],p[1],top[i][0],top[i][1]);
     if(h>12)line(c,palette[shade+1],p[0],p[1],q[0],q[1]);
     const [a,b]=top[i];
     for(let n=0;n<3;n++)box(c,palette[shade+1],a+R()*2,b+R()*4,2);
   }
 }
 poly(top,5+floor(R()*2));
 for(let i=2;i<=5;i++)line(c,palette[7],...top[i] as [number,number],...top[i+1] as [number,number]);
 for(let i=0;i<10;i++){
   const x=offset+(R()-.5)*crown*15;
   box(c,R()<.65?palette[7]:palette[4],x,-h+R()*4-1,1+R()*2);
 }
 if(k%5===0)for(let i=0;i<10;i++)box(c,i%2?'#8a963f':'#adc65a',offset-6+R()*6,-h+R()*4,2,2);
}
function mangrove(c:Ctx,k:number){
 const R=rng(8901+k*197),height=60+(k%4)*8,lean=R()*31-16;
 const bark=['#34222c','#512e2c','#713e2e','#9d5939','#ce8b4e'];
 const foliage=['#102f33','#16443c','#23573c','#347041','#58933f','#87b349','#bdd75b'];
 function limb(x:number,y:number,a:number,b:number,u:number,v:number,thickness:number){
   for(let i=0;i<=54;i++){
     const t=i/54,q=1-t,px=x*q*q+2*t*q*a+t*t*u,py=y*q*q+2*t*q*b+t*t*v;
     const w=thickness*(1-.76*t);
     box(c,bark[0],px-w-1,py-w*.5,2*w+2,w+2);
     box(c,bark[2],px-w,py-w*.5,1.55*w,w+1);
     box(c,bark[R()>.25?3:4],px-w,py-w*.5,max(1,w*.44),2);
   }
 }
 const base=lean*.36;
 for(let j=0;j<6;j++){
   const sign=j%2?1:-1,x=sign*(14+R()*31),y=R()*9-6;
   limb(base,-23-R()*10,sign*abs(x)*.84,-36+R()*22,x,y,1.3+R()*2.5);
 }
 limb(base,-20,-lean*.4,-50,lean,-height,8);
 for(let j=0;j<8;j++){
   const x=(j-3.5)*12+lean,y=-height+R()*22;
   limb(base,-34,x,-height+45,x,y,3+R()*2);
   if(j%2&&R()<.57)limb(x,-height+17,x+5,-height+30,x-4+R()*7,-14+R()*17,1.3);
 }
 for(let j=0;j<5;j++){
   const x=(j-2)*14+R()*13-7,y=R()*7+3;
   limb(base,-22-R()*14,x+R()*18-9,-14-R()*16,x,y,2.1+R()*2);
   limb((x+base)*.62,-21,x*.57,-12,x+R()*21-10,y+2,1.9);
   box(c,'#342738',x-3,y,7,2);box(c,'#deb67a',x-3,y+1,4);
 }
 for(let i=0;i<14;i++){
   const x=(i%7-3)*(8+k%5)+lean+R()*12,y=-height+(i<7?13:-5)+R()*18+(i%7-3)*(k%6-3);
   const w=13+R()*10;
   oval(c,foliage[0],x,y,w,11);
   for(let j=0;j<105;j++){
     const a=R()*TAU,d=Math.sqrt(R()),u=x+cos(a)*w*d,v=y+sin(a)*13*d;
     const n=clamp(floor(2.85+(y-v)*.23+(x-u)*.045+R()*1.9),1,6);
     const side=u>x?1:-1;
     line(c,foliage[n-1],u,v,u+side*4,v+3,3);
     box(c,foliage[n],u-1,v,4,2);
   }
 }
}
const cream='#fff1bf',ink='#30293b',wood='#773f32',sun='#efac5b';
function post(c:Ctx,x:number,y:number,h:number){
 box(c,ink,x,y,6,h);box(c,wood,x+1,y,4,h-1);box(c,sun,x+1,y,1,h-1);
 box(c,cream,x,y+3,6,2);
}
function hut(c:Ctx,k:number){
 const R=rng(521*k+9);
 const roof=[['#823336','#c34832','#eb6734','#ffa352'],['#115167','#107986','#20acac','#98e4c9'],['#814235','#b56b38','#e39d47','#ffda7c'],['#7c293e','#ac3239','#dd4740','#ff8651']][k];
 const wall=['#ffce79','#ff9164','#71ccc0','#fff0c1'][k];
 for(const x of [-43,-22,16,37])post(c,x,-32,37);
 line(c,wood,-37,-16,-18,1,3);line(c,wood,-18,-16,-37,1,3);
 box(c,ink,-46,-62,91,51);
 for(let i=0;i<11;i++){
   box(c,wall,-44,-60+i*4,87,3);box(c,'#ae6845',-44,-57+i*4,87,1);
   box(c,'#d9814255',R()*62-42,-60+i*4,19,1);
 }
 box(c,'#46283c55',-44,-60,88,10);
 for(const x of [-34,18]){
   box(c,cream,x-2,-44,19,22);box(c,ink,x,-42,15,17);
   box(c,'#255062',x+1,-41,13,9);
   box(c,'#83caba',x+1,-41,9,3);
   box(c,cream,x+7,-42,1,17);box(c,cream,x,-35,15,1);
   for(const a of [-7,16])for(let j=0;j<6;j++)box(c,roof[1+j%2],x+a,-43+j*3,6,3);
 }
 box(c,cream,-11,-47,22,32);box(c,ink,-9,-45,18,30);
 for(let i=0;i<4;i++)box(c,roof[i%2],-8+i*3,-43,3,28);
 box(c,'#ffec85',1,-30,2,2);
 box(c,ink,-50,-15,100,6);box(c,sun,-50,-15,100,3);
 for(let i=0;i<4;i++){box(c,wood,-14,-12+i*4,28,5);box(c,'#faca80',-14,-12+i*4,28,2)}
 for(const x of [-48,43])post(c,x,-58,51);
 for(const x of [-47,14]){
   box(c,wood,x,-27,34,4);box(c,cream,x,-28,34,2);
   for(let j=0;j<4;j++)box(c,'#975639',x+3+j*8,-24,2,9);
 }
 for(let i=0;i<33;i++){
   const w=35+floor(i*.66);
   box(c,ink,-w-2,i-88,w*2+5,5);
   box(c,roof[i%6===5?0:1],-w,i-88,2*w,2);
   for(let j=-w;j<w;j+=6){
     box(c,roof[i%6===0?3:2],j,i-88,3,1);
     if(R()<.12)box(c,roof[3],j+1,i-88,2,1);
   }
   box(c,roof[3],-w,i-88,4,2);
 }
 box(c,cream,-37,-89,74,3);
 line(c,wood,-54,-53,51,-53,3);
 for(let i=0;i<10;i++){
   const x=-45+10*i,y=-53+sin(i*.35)*5;
   line(c,ink,x,y,x+10,-53+sin((i+1)*.35)*5);
   for(let j=0;j<7;j++)box(c,['#ffd044','#ff6450','#3fd7c2',cream][(i+k)%4],x+1+j*.5,y+j,7-j);
 }
 if(k===1||k===3){
   line(c,ink,-29,-24,-29,-38,3);
   oval(c,ink,-29,-24,8,8);oval(c,'#ff5124',-29,-24,7,7);
   box(c,cream,-31,-31,5,15);box(c,cream,-36,-26,15,5);oval(c,wood,-29,-24,4,4);
 }
}
function tower(c:Ctx){
 const R=rng(312);
 oval(c,ink,0,-3,39,12);oval(c,'#9f8270',0,-6,39,11);oval(c,cream,0,-9,37,10);
 for(let j=0;j<107;j++){
   const w=round(30-j*.113),red=j>26&&j<50||j>76;
   const col=red?['#74233a','#b5343d','#ea4934','#ff7749']:['#7e7480','#b3ac9d','#f2dfb6','#fff6d2'];
   for(let i=-w;i<=w;i++){
     const y=-j-6-round((i/w)**2*5);
     box(c,abs(i)===w?ink:col[i>w*.71?0:i>w*.31?1:i>-w*.24?2:3],i,y,1,2);
     if(R()<.018)box(c,'#74463833',i,y,4);
   }
 }
 for(let j=0;j<3;j++){
   const y=-18-j*33,x=j%2?6:-9;
   box(c,ink,x,y-9,8,13);box(c,'#19617a',x+1,y-8,5,10);box(c,'#93e1db',x+1,y-8,3,4);box(c,cream,x-2,y+4,12,2);
 }
 box(c,ink,-9,-25,19,25);oval(c,ink,0,-24,9,6);
 for(let i=0;i<5;i++)box(c,i%2?'#126478':'#217987',-7+i*3,-24,3,23);
 box(c,sun,4,-12,2,3);
 oval(c,ink,0,-113,28,7);oval(c,'#873643',0,-117,28,5);
 box(c,ink,-16,-145,33,30);box(c,'#cc5740',-14,-144,29,25);
 box(c,'#ffbd42',-12,-143,25,20);box(c,'#fffada',-6,-142,13,18);
 for(let j=-2;j<=2;j++)box(c,ink,j*7,-146,2,28);
 for(let j=-4;j<=4;j++)box(c,ink,j*6,-129,2,16);
 box(c,ink,-26,-129,53,2);box(c,cream,-26,-130,53);
 box(c,ink,-21,-148,43,5);
 for(let i=0;i<15;i++){
   const w=round(20*Math.sqrt(1-(i/15)**2));
   box(c,ink,-w-1,-147-i,w*2+3);box(c,'#bc3338',-w,-147-i,w*1.7);
   box(c,'#ff7041',-w+1,-147-i,w*.68);
 }
 box(c,ink,-1,-173,3,14);oval(c,'#ffba31',0,-164,3,3);
}
function boat(c:Ctx,k:number){
 const col=['#dd443a','#1881a1','#e99123'][k];
 oval(c,'#15455f99',1,3,39,10);
 oval(c,ink,0,-2,37,10);oval(c,col,0,-4,36,9);oval(c,cream,0,-8,38,9);
 oval(c,wood,0,-8,33,7);oval(c,'#bf7949',0,-7,31,5);
 for(const i of [-20,0,20])box(c,sun,i,-13,4,12);
 line(c,cream,6,-13,6,-48,2);line(c,ink,-35,-10,6,-46);line(c,ink,35,-11,6,-46);
 for(let i=0;i<12;i++)box(c,col,8+i,-48,1,8-i*.63);
 box(c,ink,-36,-16,9,12);box(c,'#455174',-35,-15,7,5);
 line(c,cream,-17,-15,17,1,2);box(c,sun,13,-2,9,4);
}
function gear(c:Ctx,k:number){
 if(k>=3){
   post(c,-23,-43,45);post(c,18,-43,45);
   box(c,ink,-26,-18,53,18);box(c,wood,-25,-17,51,15);
   for(let i=0;i<8;i++){
     box(c,'#b67a46',i*6-23,-13,5,11);
     const x=-19+i*5,y=-17+(i%2)*2;
     oval(c,'#25405a',x,y,2,5);
     oval(c,'#85c4c6',x,y-1,2,4);
     box(c,cream,x-1,y-4,2,5);box(c,ink,x+1,y-3);
     box(c,'#358097',x-2,y+3,5,2);
   }
   box(c,sun,-26,-12,53,2);
   const accent=['#f77734','#18a8ac','#df4845'][k-3];
   for(let j=0;j<10;j++){
     const x=j*6-30;
     box(c,ink,x,-48,6,16);box(c,j%2?accent:cream,x,-47,6,13);
     oval(c,j%2?accent:cream,x+3,-34,3,3);
     box(c,'#50243533',x,-36,6,3);
   }
   box(c,cream,-30,-49,60,2);
 }else if(k===1){
   for(let j=0;j<2;j++){
     const x=j*12-7,y=j*5;
     box(c,ink,x-6,y-19,13,20);box(c,'#b26436',x-5,y-18,11,17);box(c,sun,x-4,y-18,3,17);
     for(const i of [-15,-5])box(c,'#435064',x-6,y+i,13,2);
     oval(c,wood,x,y-19,6,2);oval(c,sun,x,y-20,5,1);
   }
 }else if(k===0){
   box(c,ink,-10,-17,21,19);box(c,'#ae6134',-9,-16,19,16);
   for(let j=0;j<4;j++)box(c,sun,-9,-16+j*4,18,1);
   for(let j=-1;j<=1;j+=2)line(c,cream,-8*j,-16,8*j,-2,2);
 }else{
   for(let i=-14;i<=14;i+=27)post(c,i,-29,30);
   for(let i=-13;i<15;i++){
     const h=-24+sin((i+13)*.116)*5;
     box(c,cream,i,h);for(let j=1;j<14;j++)if((i+j)%5===0||(i-j)%5===0)box(c,'#965842',i,h+j);
     if(i%6===0)oval(c,'#ff6c36',i,h,2,2);
   }
 }
}
export function tropics(a:Atlas){
 for(let k=0;k<108;k++)a.add('stone'+(k+4),50,50,25,40,c=>boulder(c,k));
 for(let k=10;k<18;k++)a.add('palm'+k,184,158,92,138,c=>mangrove(c,k));
 for(let k=6;k<10;k++)a.add('palm'+k,184,179,92,162,c=>tree(c,k));
 for(let k=12;k<=16;k++)a.add('green'+k,72,61,36,49,c=>fern(c,k));
 for(let k=0;k<4;k++){

   a.add('hut'+k,120,110,60,98,c=>hut(c,k));
   a.add('gear'+k,68,64,34,55,c=>gear(c,k));
   a.add('boat'+k,88,71,44,54,c=>boat(c,k));
 }
 for(let k=4;k<=5;k++)a.add('gear'+k,68,64,34,55,c=>gear(c,k));
 a.add('tower0',98,201,49,185,tower);
}
