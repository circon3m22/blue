import {seaDistance,trail,delta,height,beacon} from './coast';
import {box,line,oval,type Ctx} from './ground';
import {hash,noise,rng,cos,sin,round,abs} from './math';

export const stops=[
 {x:beacon.x,y:beacon.y+25,name:'Маяк',dx:82,dy:-4},
 {x:-484,y:-2316,name:'Вершина',dx:-64,dy:14},
 {x:-1510,y:-1316,name:'Мангры',dx:0,dy:18},
 {x:-103,y:-1344,name:'Джунгли',dx:41,dy:16},
 {x:1376,y:-793,name:'Деревня',dx:63,dy:22},
 {x:0,y:0,name:'Белый пляж',dx:-97,dy:15}
];
const ink='#26394a',sand='#ffe3a2',white='#fffae0',red='#d84c32';
function palm(c:Ctx,x:number,y:number,s:number){
 line(c,ink,x,y,x+4*s,y-15,3);line(c,'#b67338',x,y-1,x+4*s,y-16,2);
 for(let i=0;i<7;i++){
   const k=i%2?1:-1;
   for(let j=0;j<12;j++){
     const a=x+4*s+k*j,b=y-15+sin(j*.22)*-5+j*(i-3)*.26;
     box(c,'#144e45',a,b,2,4);box(c,i%3?'#388448':'#9bbc32',a,b,2,2);
   }
 }
}
function cottage(c:Ctx,x:number,y:number,tint:string){
 box(c,ink,x-10,y-13,21,15);box(c,sand,x-9,y-12,19,12);
 box(c,'#cf8a47',x+3,y-10,7,10);
 for(let j=0;j<10;j++){
   box(c,ink,x-13+j*.7,y-10-j,27-j*1.4,2);
   box(c,tint,x-12+j*.7,y-11-j,25-j*1.4);
 }
 box(c,ink,x-5,y-7,4,8);box(c,ink,x+4,y-7,4,4);box(c,white,x+4,y-7,3,2);
}
function boat(c:Ctx,x:number,y:number){
 for(let j=0;j<14;j++){
   box(c,white,x-1-j*.65,y-20+j,1+j*.65);
   if(j>2)box(c,'#ffb251',x+2,y-20+j,j*.62);
 }
 box(c,ink,x,y-22,2,18);
 for(let i=0;i<5;i++)box(c,i===0?sand:ink,x-13+i,y-5+i,27-i*2);
 box(c,'#9bede0',x-11,y+2,29);
}
function mountain(c:Ctx,x:number,y:number,h:number){
 for(let i=0;i<h;i++){
   const w=round(i*.88+sin(i*.46)+1);
   box(c,ink,x-w-1,y-h+i,2*w+3,2);
   box(c,'#536070',x-w,y-h+i,2*w+1);
   box(c,'#c28c57',x-w,y-h+i,w+sin(i*.5)*2);
   box(c,'#f8d182',x-w,y-h+i,w*.45);
   if(i<h*.3)box(c,white,x-w,y-h+i,2*w+1);
   if(i>h*.64)box(c,'#364053',x+w*.43,y-h+i,w*.31);
 }
}
function lighthouse(c:Ctx,x:number,y:number){
 for(let i=0;i<30;i++){
   const w=round(8-i*.1);
   box(c,ink,x-w-1,y-i,2*w+3);
   box(c,i%16<8?white:red,x-w,y-i,2*w);
   box(c,'#35314c55',x+w-4,y-i,4);
 }
 box(c,ink,x-8,y-42,17,14);box(c,'#ffba33',x-6,y-40,13,9);
 box(c,white,x-4,y-40,6,9);box(c,ink,x-11,y-31,23,3);
 for(let i=0;i<8;i++)box(c,red,x-10+i,y-42-i,21-i*2);
 box(c,ink,x-1,y-54,3,7);
}
// The map uses the same metre grid as the playable coastline. All artwork
// stays pinned to its real destination as the paper is panned and zoomed.
export const unit=7,ox=500,oy=615;
export function drawChart(c:Ctx){
 const R=rng(79308);
 for(let j=0;j<835;j++)for(let i=0;i<1000;i++){
   const x=(i-ox)*unit,y=(j-oy)*unit,d=seaDistance(x,y);
   const v=noise(i/9,j/8)+hash(i,j)*.19,wet=delta(x,y)>.43,h=height(x,y);
   const sea=j<10||j>809||d>460?'#136783':d>263?'#177f94':d>149?'#22a1ae':d>65?'#38bdbb':d>22?'#80deca':'#def9ce';
   const forest=v>.86?'#91b949':v>.59?'#73ac48':v>.41?'#519551':'#41854e';
   c.fillStyle=d>0?wet?'#367872':sea:d>-12?'#bb7846':d>-92-21*v||y>-245+65*(v-.5)+Math.max(0,abs(x)-850)*.89?'#ffe9a8':
     h>255?'#ffe09b':h>171?'#ce9259':h>90?'#ad7050':h>27?'#c79351':wet?'#2e6942':forest;
   if(h>40&&h%42<4)c.fillStyle='#75533d';
   if(!wet&&d>0&&abs(d-345)<6)c.fillStyle='#49b7b7';
   if(d<0&&trail(x,y)<22)c.fillStyle=trail(x,y)<11?'#ffe6a1':'#9b683f';
   c.fillRect(i,j,1,1);
 }
 for(let i=0;i<5900;i++){
   const x=R()*990,y=R()*835,a=(x-ox)*unit,b=(y-oy)*unit,d=seaDistance(a,b);
   if(d>150&&R()<.21){
     box(c,'#aae8d854',x,y,5+R()*9);box(c,'#aae8d848',x+5,y+2,5);
   }
   if(d<-88&&trail(a,b)>45&&height(a,b)<35&&b<-285){
     const m=delta(a,b)>.3;
     oval(c,m?'#145846':'#296a47',x,y,3,3);
     oval(c,m?'#548c42':'#5c9d38',x,y-2,3,3);
     box(c,m?'#a1be55':'#b8d756',x-2,y-5,3,2);
   }
 }
 for(const [x,y] of [[144,349],[838,267],[760,622],[257,605],[623,128],[439,740]])boat(c,x,y);
 for(let i=0;i<stops.length;i++){
   const site=stops[i],x=ox+site.x/unit,y=oy+site.y/unit;
   if(i===0){cottage(c,x-18,y,red);lighthouse(c,x,y)}
   if(i===1){mountain(c,x-23,y,30);mountain(c,x+22,y,34);mountain(c,x,y+3,47)}
   if(i===2||i===3){
     for(let q=-1;q<=1;q++){
       const u=x+q*18,v=y-abs(q)*6;
       if(i===3){palm(c,u,v,q<0?-1:1);continue}
       for(let s=-2;s<=2;s++)line(c,'#67352b',u,v-18,u+s*5,v,2);
       oval(c,'#164e40',u,v-21,13,8);oval(c,'#7ba638',u-1,v-25,12,6);
     }
   }
   if(i===4){
     box(c,'#885433',x,y,46,5);box(c,sand,x,y,45,2);
     cottage(c,x-17,y-18,'#387ca1');cottage(c,x+7,y-11,red);cottage(c,x-17,y+5,'#ee9825');boat(c,x+40,y-8);
   }
   if(i===5){palm(c,x-42,y,1);palm(c,x-58,y-2,-1);oval(c,red,x-33,y-7,10,5);box(c,ink,x-33,y-5,2,7)}
 }
 for(const [x,y] of [[850,375],[207,262],[724,654],[370,205],[245,548],[462,140]]){
   for(let j=0;j<3;j++){
     const u=x+j*12,v=y+sin(j*3.7)*11;
     line(c,white,u-4,v-3,u,v);line(c,white,u,v,u+4,v-3);
   }
 }
}
