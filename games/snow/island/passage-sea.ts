// Passage, 320 × 180 native pixels. The two maritime shots are sprite-painted
// compositions, not scaled vector illustrations or repainted world tiles.
import {drawKordaStructure} from './structure-art';
import {fixture} from './world-props';
import {rng,hash,noise,clamp} from '../lab/math';

type C=CanvasRenderingContext2D;
type Pt=[number,number];
const W=320,H=180;
const Q=Math.round;
const pixel=(g:C,c:string,x:number,y:number,w=1,h=1)=>{g.fillStyle=c;g.fillRect(Q(x),Q(y),Q(w),Q(h));};
const rgb=(r:number,g:number,b:number)=>'rgb('+Q(r)+','+Q(g)+','+Q(b)+')';
function fill(g:C,c:string,pts:Pt[]){
  // Integer scanlines keep a single pixel edge, including the oblique piers.
  const ymax=Math.min(H,Math.max(...pts.map(p=>p[1]))),ymin=Math.max(0,Math.min(...pts.map(p=>p[1])));
  g.fillStyle=c;
  for(let y=Math.ceil(ymin);y<ymax;y++){
    const a:number[]=[];const h=y+.5;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){const p=pts[j],q=pts[i];if((p[1]>h)!==(q[1]>h))a.push(p[0]+(h-p[1])/(q[1]-p[1])*(q[0]-p[0]));}
    a.sort((x,y)=>x-y);for(let i=1;i<a.length;i+=2){const left=Q(a[i-1]),right=Q(a[i]);g.fillRect(left,y,right-left,1);}
  }
}
function segment(g:C,col:string,a:Pt,b:Pt,n=1){
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))));
  g.fillStyle=col;for(let i=0;i<=steps;i++){const f=i/steps;g.fillRect(Q(a[0]+(b[0]-a[0])*f),Q(a[1]+(b[1]-a[1])*f),n,n);}
}
function disc(g:C,c:string,x:number,y:number,r:number){g.fillStyle=c;for(let j=-r;j<=r;j++){const w=Q(Math.sqrt(r*r-j*j));g.fillRect(x-w,y+j,w*2+1,1);}}
const sets={
 night:{
  sky:[[22,32,63],[49,47,83],[110,74,102],[231,126,126],[244,177,142]],
  water:[[87,87,119],[42,78,101],[22,52,75],[18,37,62]],
  cloud:['#38374d','#715370','#9b6a7d','#dc8c91'],
 },day:{
  sky:[[79,139,164],[125,171,179],[215,189,171],[255,224,172],[251,234,189]],
  water:[[109,169,167],[63,155,158],[47,164,159],[36,109,128]],
  cloud:['#aebeb6','#dbbbaa','#ffe4bd','#fff0c8'],
 }
};
function color(p:number[][],q:number,grain=0){
  const a=clamp(q)*((p.length-1)),i=Math.min(p.length-2,Math.floor(a)),t=a-i;
  return rgb(...p[i].map((x,z)=>x+(p[i+1][z]-x)*t+grain) as [number,number,number]);
}
function sky(g:C,night:boolean){
 const m=night?sets.night:sets.day,h=night?86:85,rngSky=rng(night?17431:1736);
 for(let y=0;y<=h;y++){
  pixel(g,color(m.sky,Q(y/2)*2/h),0,y,W);
  for(let j=0;j<20;j++){const x=Math.floor(rngSky()*W);pixel(g,color(m.sky,(y+(rngSky()-.5)*8)/h,2),x,y,1+rngSky()*7);}
 }
 if(night){
  for(let j=0;j<54;j++){const x=Q(rngSky()*W),y=Q(rngSky()*51),a=rngSky();pixel(g,a>.91?'#ffdeae':a>.54?'#afb6ae':'#777392',x,y);if(a>.94){pixel(g,'#9b92a6',x-1,y,3);pixel(g,'#ffe9c2',x,y);}}
  const x=86,y=45;disc(g,'#df9f8c',x,y,13);disc(g,'#ffd4ae',x,y,10);
  // Bands across the low moon: warm light behind a thin, uneven cloud.
  for(const [dy,len] of [[-2,16],[2,20],[4,14],[7,10]])pixel(g,'#d4918a',x-(len>>1),y+dy,len,1);
 }else{
  disc(g,'#f3d9ac',98,59,23);disc(g,'#ffe7b9',98,59,18);disc(g,'#fff5cd',98,59,13);
 }
 const clouds:Pt[][]=[
  [[-12,32],[17,35],[35,34],[49,39],[65,40],[61,43],[46,44],[22,41],[-12,41]],
  [[120,43],[141,41],[160,37],[173,37],[183,40],[205,40],[214,44],[215,47],[181,48],[171,51],[150,50],[136,51],[111,49]],
  [[245,22],[263,24],[276,30],[302,30],[331,33],[331,39],[308,37],[284,36],[267,31],[251,28]],
  [[-20,61],[26,61],[45,65],[70,64],[77,66],[66,69],[44,69],[31,68],[-20,68]],
 ];
 for(let i=0;i<clouds.length;i++){
  const p=clouds[i].map(([x,y])=>[x,night?y:y-4+(i%2)*2] as Pt);
  fill(g,m.cloud[night?(i===2?0:1):(i===2?0:1)],p);
  for(let j=1;j<p.length-1;j++){
   const [x,y]=p[j];pixel(g,m.cloud[2],x-4,y+2,6+i*2);
   if(i%2!==0)pixel(g,m.cloud[3],x-3,y+3,4);
  }
  for(let n=0;n<11;n++){const q=p[n%p.length],d=rngSky()*17;pixel(g,m.cloud[1+(n%2)],q[0]+d,q[1]+(rngSky()-.5)*5,2+rngSky()*8);}
 }
}
function sea(g:C,night:boolean){
 const m=night?sets.night:sets.day,h=night?76:79,R=rng(769+(night?17:0));
 for(let y=h;y<H;y++){
  const f=(y-h)/(H-h),p=.005+f*.985;
  pixel(g,color(m.water,p),0,y,W);
  for(let i=0;i<(night?24:29);i++){
   const x=R()*W,n=noise(x*.055,y*.18);
   pixel(g,color(m.water,clamp(p+(n-.5)*(.11+f*.15)),(R()>.72?1:-1)*Q(R()*3)*(night?1:1.55)),x,y,1+(5+13*f)*R());
  }
 }
}
// Distant land silhouettes are cut from layered ridge lines and fitted into the
// horizon; the small leaves and coral ledges share the island palette.
function ridge(g:C,night:boolean){
 if(night){
  fill(g,'#75617a',[[-12,76],[15,66],[43,65],[62,69],[84,71],[108,76],[155,79],[150,83],[-12,84]]);
  fill(g,'#584b66',[[115,76],[143,68],[165,65],[176,58],[194,63],[212,61],[240,69],[253,72],[312,71],[330,77],[330,83],[115,83]]);
  fill(g,'#2c3a55',[[167,83],[201,78],[220,73],[229,68],[243,70],[252,66],[261,67],[283,73],[295,83],[319,88],[322,99],[296,97],[270,98],[231,92],[211,91],[188,86]]);
  fill(g,'#3b515a',[[203,84],[230,74],[248,72],[261,71],[277,77],[265,81],[251,82],[234,87],[217,88]]);
  fill(g,'#5e6261',[[219,86],[235,79],[247,80],[258,78],[276,83],[267,84],[256,89],[231,91]]);
  fill(g,'#1c3749',[[223,90],[245,88],[269,83],[289,83],[298,87],[325,91],[325,101],[301,98],[268,99],[233,95]]);
  for(let y=0;y<8;y++){const p=Q(99+Math.sin(y*2+2)*3);pixel(g,'#203c55',193+y*18,91+(y%3)*3,8+y);pixel(g,'#668080',p,87+y*2,9+y);}
  for(let i=0;i<25;i++){
   const x=222+i*4,n=hash(i,7),y=Q(75+Math.max(0,x-264)*.23+Math.max(0,244-x)*.12+(n-.4)*6);
   pixel(g,n>.5?'#263c4b':'#304a54',x,y,4+n*3,2+n*5);if(n>.70)pixel(g,'#738078',x-1,y,3);
  }
 }else{
  fill(g,'#96a4a8',[[-14,78],[15,70],[29,68],[42,63],[56,65],[81,73],[109,75],[126,81],[143,83],[-14,87]]);
  fill(g,'#69999c',[[-7,78],[17,79],[32,76],[49,77],[64,72],[82,79],[108,80],[130,84],[119,87],[-7,89]]);
  fill(g,'#6f9896',[[122,78],[142,74],[165,67],[187,70],[203,65],[216,69],[231,60],[256,67],[264,59],[272,55],[285,60],[298,62],[326,71],[327,91],[201,91]]);
  fill(g,'#3a7776',[[151,83],[179,79],[197,76],[218,67],[237,73],[257,69],[267,76],[286,70],[312,72],[327,78],[326,102],[213,102],[178,94]]);
  fill(g,'#508c74',[[174,88],[196,82],[209,82],[228,74],[243,76],[262,83],[276,77],[293,78],[321,69],[325,104],[226,103],[189,98]]);
  fill(g,'#91a87a',[[206,88],[227,88],[254,82],[274,85],[283,81],[308,78],[320,82],[326,111],[254,110],[225,98]]);
  fill(g,'#d3bd8b',[[167,91],[189,94],[215,94],[237,91],[252,94],[275,90],[302,86],[326,94],[327,145],[297,142],[265,118],[240,112],[211,106],[189,103],[176,98]]);
  fill(g,'#f0d7a1',[[167,93],[195,97],[221,99],[239,95],[258,96],[275,92],[310,90],[326,93],[326,171],[290,153],[279,135],[260,122],[231,112],[197,103]]);
  fill(g,'#fbdca5',[[217,103],[240,103],[261,102],[277,101],[295,95],[324,96],[327,155],[301,147],[280,122],[262,117],[237,112]]);
 }
}
function prop(g:C,k:string,v:number,x:number,y:number,s:number,t:number,night=false){
 g.save();g.translate(Q(x),Q(y));g.scale(s,s);fixture(g,k,v,t,night);g.restore();
}
function crate(g:C,x:number,y:number,w:number,h:number){
 pixel(g,'#5e3a32',x,y-h,w,h);pixel(g,'#ba8356',x,y-h,w-1,h-2);
 for(let i=3;i<w-2;i+=4)pixel(g,'#87573d',x+i,y-h+2,1,h-4);
 pixel(g,'#e1ac6c',x,y-h,w,2);pixel(g,'#d59d60',x,y-3,w,2);
 segment(g,'#d39b61',[x+1,y-3],[x+w-3,y-h+2],2);
}
const shore:Pt[]=[[166,91],[174,98],[197,104],[232,112],[258,121],[278,134],[296,152],[327,167],[342,185]];
function shoreX(y:number){for(let i=1;i<shore.length;i++){const [x0,y0]=shore[i-1],[x1,y1]=shore[i];if(y<=y1)return x0+(x1-x0)*clamp((y-y0)/(y1-y0));}return W;}
function waterMotion(g:C,t:number,night:boolean){
 // Project crests into narrower, closer rows at the horizon, not circular
 // overlays. Temporal displacement is coherent in each row.
 const h=night?82:83,R=rng(4397),f=Q(t*15)/15;
 for(let j=0;j<197;j++){
  const y=h+R()*(H-h),p=(y-h)/(H-h),lim=night?(y<99?195:319):y<90?161:shoreX(y)-4;
  const x=((R()*W+f*(p*.9+.4)+Math.sin(f*1.1+y*.1)*(.5+p*1.8))%W+W)%W;
  const a=R(),k=clamp(.26+.60*Math.sin(f*(.9+.3*p)+R()*6+y*.12));
  if(x>=lim||k<.19)continue;
  const len=Math.max(1,Q((2+8*p)*R()));
  const c=night?['#235267','#3d7180','#61908e','#9bafa3']:['#278996','#4caaac','#8dd5c4','#d4eacd'];
  pixel(g,c[a>.95?3:a>.58?2:a>.36?1:0],x,y,Math.min(len,lim-x),1+Number(k>.77&&p>.48));
 }
 const center=night?86:98,R2=rng(7668),q=Q(t*12)/12;
 for(let y=h+1;y<H-9;y+=night?3:2){
  const aa=R2(),bb=R2(),dd=R2(),p=(y-h)/(H-h),width=10+24*p;
  const col=night?['#586f79','#9f9290','#c9a195','#f1be9d']:['#7ec0b4','#b6d3ba','#e3dfb2','#ffe8ae'];
  for(let i=0;i<3;i++){const x=center+(aa-.5)*width+(i-1)*width*.42+Math.sin(q*2.35+bb*6+y*.29+i*2)*(1+7*p);
   if(Math.sin(q*1.9+y*.32+dd*5+i)>.06-.34*(1-p))pixel(g,col[i===1&&aa>.7?3:i===0?0:1+Number(dd>.61)],x,y,Math.max(1,(2+6*p)*bb));}
 }
 if(!night){
  const foam=['#53b9b1','#8ed8ca','#d4edcb','#fff2c3'];
  for(let y=94;y<180;y++){
    const a=shoreX(y),turn=Math.sin(t*2.4+y*.15)+Math.sin(t*3.1+y*.27)*.62;
    for(let i=0;i<3;i++){const x=a-i*3.5-turn*(1.9+i*.33)+Math.sin(y*.34+i)*2;
      if(hash(y,i+289)>.11+i*.09)pixel(g,foam[i],x-2,y,2+(hash(y,17)>.72?3:1));}
    if(hash(y,89)>.52)pixel(g,foam[3],a-turn*2,y,2);
    if(hash(y,96)>.48)pixel(g,'#d6b988',a+3+hash(y,26)*3,y,2,1);
  }
 }
}
function drawNight(g:C,t:number){
 const elapsed=Math.min(8,Math.max(0,t)),q=Q(t*16)/16;
 const x=Q(119+elapsed*4.75),y=Q(123-elapsed*1.32+Math.sin(q*1.9)*.7);
 // A small beacon holds the top-right while a wake brings the eye diagonally
 // from the foreground to the true game ferry, still outside the channel.
 const lx=263,ly=89,lensY=ly-136*.25,endx=108+Math.sin(q*.49)*57;
 const lit=q<1.05||q>1.24&&q<1.48;
 if(lit){
 g.save();g.globalAlpha=.12;
 fill(g,'#fcebb4',[[lx,lensY],[endx,lensY-18],[endx-31,lensY-3],[lx,lensY+2]]);
 g.globalAlpha=.09;fill(g,'#fae2a2',[[lx,lensY],[endx-21,lensY+35],[endx-40,lensY+25],[lx,lensY+2]]);g.restore();
 }
 g.save();g.filter='brightness(.75) saturate(.86)';g.translate(lx,ly);g.scale(.25,.25);drawKordaStructure(g,'tower',0,q,lit);g.restore();
 if(lit){
 pixel(g,'#ffdea6',lx-1,lensY,3,2);pixel(g,'#fff6b8',lx,lensY);
 for(let n=0;n<8;n++){
  const yy=93+n*2,u=Q(Math.sin(q*3.3+n*.72)*n*.54);
  pixel(g,n%2?'#9b9578':'#d0ad87',lx+u-2,yy,2+(n%4));
 }
 }else pixel(g,'#263346',lx-3,lensY-2,7,5);
 const R=rng(1542);
 for(let j=0;j<140;j++){
  const p=R(),w=R(),d=R(),side=j%2?1:-1;
  const xx=x-42-p*(42+35*w)-17*(1-d)*p;
  const yy=y+3+p*p*28+side*p*(4+8*w)+Math.sin(p*15-q*4+d)*(1+p*2);
  const c=p>.76?['#274760','#3a6779','#427383']:['#58939a','#83bbb2','#c0d0a6'];
  if(Math.sin(j+q*7)<.79)pixel(g,c[d>.78?2:d>.35?1:0],xx,yy,1+3*w+(1-p)*3,d>.88?2:1);
 }
 // Broken reflection of the warm cabin under the ship's lee.
 for(let i=4;i<36;i++){const xx=x-28+i*1.8+Math.sin(q*4+i)*3;const yy=y+8+(i%6)*1.6;
  if(hash(i+Math.floor(q*4),109)>.29)pixel(g,i%3?'#7b836d':'#ac9b78',xx,yy,2+i%4);}
 g.save();g.translate(x,y);g.scale(.9,.9);g.filter='brightness(.81) saturate(.92)';drawKordaStructure(g,'ferry',0,q,true);g.restore();
 // Foam splashes catch the lamp for one frame, then read as cool water.
 for(let i=0;i<17;i++){const s=hash(i,8),u=hash(i,107),p=(q*.66+u)%1;
  pixel(g,i%3===0?'#b8d7c5':'#72a5a9',x+(s-.5)*104-p*6,y+5+p*7,1+u*3);}
 // Foreground swell only at the two bottom corners. Leave the Wake and the
 // central ship silhouette unoccluded even in the middle of the approach.
 fill(g,'#14283e',[[0,167],[21,169],[38,173],[64,175],[106,180],[0,180]]);
 fill(g,'#183c50',[[0,167],[21,169],[38,173],[65,175],[68,177],[34,176],[16,171],[0,169]]);
 fill(g,'#152c41',[[201,180],[247,170],[268,171],[294,163],[320,164],[320,180]]);
 for(let i=0;i<12;i++){const xx=226+i*8,yy=175-(xx-226)*.106+Math.sin(i+q*1.1)*1.4;pixel(g,'#3a636d',xx,yy,3+i%3);}
}
function pier(g:C){
 const R=rng(667);
 // Pilings terminate in water, ropes bind the lower strut; stairs widen
 // towards the camera to pull the viewer into the frame.
 fill(g,'#297b83',[[180,116],[207,118],[285,180],[110,180],[128,169]]);
 fill(g,'#6b554e',[[185,108],[205,108],[274,179],[255,180],[121,180],[119,169]]);
 const span=(y:number):Pt=>[188-(y-108)*.91,202+(y-108)*.81];
 const bands=['#a26e4b','#be8757','#d6a168','#e9b777','#f4c989'];
 for(let y=108,step=0;y<180;step++){
  const [a,b]=span(y),h=1+Math.floor((y-104)/19),next=y+h+1,[u,v]=span(next);
  const mat=bands[1+(step%6===1?2:step%5===3?0:1)];
  fill(g,mat,[[a,y],[b,y],[v,next-1],[u,next-1]]);
  pixel(g,bands[3],a,y,b-a,1);pixel(g,'#7c573e',u,next-1,v-u,1);
  if(h>1){
   const seam=a+(b-a)*(.35+R()*.38);pixel(g,'#916648',seam,y+1,1,h-1);
   const p=a+R()*(b-a)*.64;pixel(g,bands[4],p,y,Math.max(1,Math.min(11,b-p-3)));
   pixel(g,'#bd8753',a+(b-a)*.21,y+1,3+R()*(b-a)*.14);
   if(R()>.25){pixel(g,'#755143',a+2,y+2,1);pixel(g,'#755143',b-3,y+1,1);}
  }
  y=next;
 }
 for(const [x,y,w,h] of [[190,111,3,10],[205,115,3,11],[179,127,4,12],[220,130,4,14],[157,149,6,25],[243,153,6,28],[129,173,9,38],[270,176,9,42]]){
  pixel(g,'#734a3e',x+2,y-h+4,w,y+h>180?180-(y-h+4):h);
  pixel(g,'#594239',x,y-h,w,h+1);pixel(g,'#ac7855',x,y-h+1,w-2,h-2);
  pixel(g,'#e8bc83',x-1,y-h,w+2,2);
  const bx=x+w*(x>200?-.15:.11);
  for(let i=0;i<4;i++){pixel(g,i%2?'#bf9262':'#866047',bx-1,y-h+3+i,w+1,1);}
  pixel(g,'#7b503e',x,y-3,2,3);
 }
 for(const [a,b] of [[[191,107],[181,120]],[[181,120],[159,132]],[[159,132],[132,145]],[[205,107],[222,121]],[[222,121],[245,135]],[[245,135],[274,147]]] as [Pt,Pt][]){
  const m:Pt=[(a[0]+b[0])/2,(a[1]+b[1])/2+2+Math.abs(a[0]-b[0])*.13];
  segment(g,'#8a6546',a,m);segment(g,'#9b6f47',m,b);if(Math.abs(a[0]-b[0])>18){segment(g,'#dbaf71',[a[0],a[1]-1],[m[0],m[1]-1]);segment(g,'#c89d68',[m[0],m[1]-1],[b[0],b[1]-1]);}
 }
 crate(g,189,145,13,9);crate(g,194,137,10,7);
 pixel(g,'#815f45',216,142,8,2);pixel(g,'#4e605a',220,131,3,10);pixel(g,'#dac575',218,129,6,4);pixel(g,'#f5e1a4',218,129,3,3);
}
function dawn(g:C,t:number){
 const q=Q(t*15)/15;
 // Ferry left behind on the outer reach, and its own skiff in front of the jetty.
 g.save();g.translate(112,97);g.scale(.36,.36);g.filter='saturate(.71)';drawKordaStructure(g,'ferry',0,q);g.restore();
 if(Math.sin(q*2)>.23){pixel(g,'#8ac7b5',88,103,10);pixel(g,'#d7e5c4',95,100,8);}
 for(const [x,y,s,k]of [[186,92,.245,0],[209,93,.25,3],[224,90,.32,1],[236,99,.29,2],[247,97,.37,4],[283,95,.29,5],[313,99,.44,2]]){
  prop(g,'palm',k,x,y,s,q);
 }
 prop(g,'house',1,243,103,.31,q);
 prop(g,'booth',0,228,108,.25,q);
 for(const [x,y,s,k] of [[206,102,.46,3],[227,103,.54,6],[246,111,.56,1],[262,107,.56,8],[255,121,.43,4],[270,112,.53,3],[287,118,.57,1],[300,116,.64,9],[313,123,.6,3],[313,137,.6,2],[306,142,.59,8]]){
  prop(g,'green',k,x,y,s,q);
 }
 prop(g,'stone',2,287,125,.53,q);
 // Streaks pulled from the beach, all safely above the translucent wash.
 const R=rng(5519);
 for(let n=0;n<86;n++){const y=94+R()*85,x=shoreX(y)+R()*(330-shoreX(y));
  if(x<W)pixel(g,n%4===0?'#fff0c1':n%3===0?'#ceb489':'#e6c492',x,y,R()>.83?3:1);}
 g.save();g.translate(153,138);g.scale(.57,.57);drawKordaStructure(g,'boat',1,q);g.restore();
 pier(g);
 prop(g,'palm',0,310,175,1.10,q);prop(g,'green',1,296,158,.92,q);prop(g,'green',8,318,172,.98,q);
 prop(g,'stone',2,311,177,.79,q);prop(g,'green',7,288,177,.85,q);
 // Backlit terns: two frames at a time give them a visible wing beat.
 for(let i=0;i<4;i++){
  const x=Q(44+i*21+Math.sin(q*.8+i)*5),y=Q(45+i%2*4+Math.sin(q*1.04+i)*2),w=Q(Math.sin(q*4.9+i)*2);
  segment(g,'#628889',[x-4,y-w],[x,y]);segment(g,'#628889',[x,y],[x+5,y-w-1]);pixel(g,'#f3edc7',x,y-1);
 }
}
const backgrounds=new Map<number,HTMLCanvasElement>();
export function drawPassageSea(g:C,shot:number,t:number){
 const night=shot===2,key=night?2:3,sec=Number.isFinite(t)?t:0;
 let bg=backgrounds.get(key);
 if(!bg){bg=document.createElement('canvas');bg.width=W;bg.height=H;
  const b=bg.getContext('2d')!;b.imageSmoothingEnabled=false;sky(b,night);sea(b,night);ridge(b,night);backgrounds.set(key,bg);}
 g.imageSmoothingEnabled=false;g.drawImage(bg,0,0);
 waterMotion(g,sec,night);if(night)drawNight(g,sec);else dawn(g,sec);
}

// A frozen quay at first light, between the bus window and the open sea.
export function port(g:C,t:number){
 sky(g,false);sea(g,false);waterMotion(g,t,false);
 const ink='#253449',wood='#79473c',ice='#ffe6ca',amber='#ffb854';
 for(let j=0;j<2;j++){
   for(let x=0;x<320;x++){
     const y=Q(57+j*14+Math.sin(x*.045+j*4)*10+noise(x*.04,j)*14+noise(x*.2,j)*3);
     pixel(g,j?'#59748c':'#9893a3',x,y,1,93-y);
     if(!j)pixel(g,'#ffe3d4',x,y,1,3+noise(x/6,1)*6);
   }
 }
 const R=rng(79);
 for(let i=0;i<22;i++){
   const x=i*15,y=Q(72+R()*13);
   pixel(g,'#40566b',x,y,16,94-y);pixel(g,ice,x,y,16,2);
   for(let u=2;u<15;u+=5)pixel(g,R()>.4?amber:ink,x+u,y+4,3,3);
   for(let j=0;j<8;j++)pixel(g,'#374d603f',x+Math.sin(t*3+j)*4,94+j*2,14);
 }
 for(const x of [41,253]){
   for(const side of [-1,1])segment(g,ink,[x+side*9,92],[x,34],3);
   segment(g,ink,[x-16,61],[x+39,22],3);
   segment(g,ink,[x-16,61],[x,34]);segment(g,ink,[x,34],[x+39,22]);
   segment(g,ink,[x+38,24],[x+38,64]);
   for(let i=0;i<6;i++)pixel(g,wood,x+30+i*3,63,2,11);
   pixel(g,ink,x-6,52,15,11);pixel(g,amber,x-3,54,8,5);
   pixel(g,ice,x-7,50,17,3);
 }
 const u=Q(145+Math.min(1,t/6)**2*33);
 g.save();g.translate(u,123);g.scale(1.35,1.35);drawKordaStructure(g,'ferry',0,t,true);g.restore();
 for(let i=0;i<95;i++){
   const a=R()*158-80;
   pixel(g,i%3?'#28415860':'#f6d0aa77',u+a+Math.sin(i+t*3)*4,131+R()*15,R()*12+1);
 }
 for(let x=0;x<320;x+=14){
   pixel(g,ink,x,147,14,33);pixel(g,wood,x,150,13,30);
   pixel(g,'#af7460',x+1,151,11,29);
   pixel(g,ice,x,146,14,3+R()*5);
   for(let i=0;i<6;i++)pixel(g,wood,x+R()*10,157+R()*18,1,4);
 }
 for(const x of [16,45,255,281]){
   const y=x===45?131:122;
   pixel(g,ink,x,y,26,26);pixel(g,'#c18759',x+1,y+1,23,23);
   for(let j=0;j<5;j++)pixel(g,wood,x+1,y+4+j*4,23);
   pixel(g,ice,x-1,y,27,3);
   pixel(g,ice,x+5,y+5,15,15);pixel(g,'#d34b39',x+11,y+7,3,11);pixel(g,'#d34b39',x+7,y+11,11,3);
 }
 for(let i=0;i<100;i++)pixel(g,'#fff8e7ac',(R()*320+t*5)%320,(R()*180+t*(12+R()*12))%180,i%3?1:2,1);
}
