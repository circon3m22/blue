import {dot,disk,halo,poly,sheet,type C} from './pixels';
import {round,noise,hash,sin,cos,rng} from '../lab/math';

const skies=[
 ['#111941','#434888','#aa6791','#ffad7a','#ffe599'],
 ['#080f29','#132247','#243f72','#6e7198','#f4a088'],
 ['#334979','#8386ae','#ed8984','#ffc166','#fff4c0'],
 ['#080f29','#161d41','#2b325c','#615276','#da7a79'],
 ['#0a425e','#317899','#6ab9bb','#ffba86','#fff0c2']
];
const clouds=[
 ['#473964','#995378','#ff9b7c'],['#162240','#2b4063','#796480'],['#9f546b','#df776d','#ffe3a3'],
 ['#141c39','#242749','#544464'],['#6786a1','#e69a8a','#fff1cd']
];
export function gradient(g:C,y0:number,y1:number,colors:string[]){
 const b=g.createLinearGradient(0,y0,0,y1);
 colors.forEach((col,i)=>b.addColorStop(i/(colors.length-1),col));
 g.fillStyle=b;g.fillRect(0,y0,g.canvas.width,y1-y0+1);
}
// Only cache the current shot. Extra space either side allows camera travel.
let cache:Record<string,HTMLCanvasElement>={},last='';
export function plate(key:string,w:number,h:number,paint:(b:C)=>void){
 if(!cache[key]){const b=sheet(w,h);paint(b);cache[key]=b.canvas}
 return cache[key];
}
export function heavens(g:C,i:number,t:number,Y:number,sun:number){
 const {width:W,height:H}=g.canvas,key=[W,H,i].join('/');
 if(key!==last){cache={};last=key}
 g.drawImage(plate('sky',W,H,b=>{
   gradient(b,0,Y+5,skies[i]);
   const R=rng(55884+i);
   for(let j=0;j<2400;j++)dot(b,j%2?'#ffe7b20c':'#3b19520a',W*R(),Y*R(),1+R()*10);
   if(i===0||i===1||i===3){
     for(let j=0;j<240;j++){
       const x=W*R(),y=Y*R()**2;
       dot(b,j%8?'#b4dcf483':'#ffefbf',x,y);
       if(j%19===0){dot(b,'#fff0d8aa',x-1,y,3);dot(b,'#fff0d8aa',x,y-1,1,3)}
     }
   }
   const moon=i===1||i===3,cy=moon?Y*.43:Y-(i===4?32:23),r=moon?14:19;
   halo(b,sun,cy,moon?68:113,moon?'#83cbff7a':'#ffba41e0');
   disk(b,moon?'#ffe4b7':'#fffabd',sun,cy,r);
   disk(b,moon?'#ffffe5':'#fffde2',sun-2,cy-2,r-3);
   for(let j=0;j<16;j++)dot(b,moon?'#ffe4b963':'#ffbb4b55',sun-r+R()*r,cy+R()*r,10+R()*30);
 }),0,0);
 for(let layer=0;layer<2;layer++){
   const cloud=plate('sky'+layer,W+96,Y,b=>{
     const R=rng(7292+layer+i*513),p=clouds[i];
     for(let a=0;a<(W+96)/27;a++){
       const x=R()*(W+120),y=Y*(.14+R()*.76),scale=8+R()*23;
       for(let k=0;k<9;k++){
         const u=round(x+(R()-.5)*scale*4),r=(.35+R())*scale,h=r*.36;
         disk(b,p[2],u,y,r,h);
         disk(b,p[1],u-2,y-1,r,h);
         disk(b,p[0],u-4,y-3,r,h*.9);
         dot(b,p[1],u-r,y+2,2*r,3);
         for(let m=0;m<6;m++)dot(b,m%3?p[1]:p[2],u-r+R()*r*2,y+h+R()*4,3+R()*18);
       }
     }
   });
   g.globalAlpha=i===3?.78:layer?.39:.24;
   g.drawImage(cloud,-round((i===3?5:1.4)*(1+layer)*t),0);
 }
 g.globalAlpha=1;
}
export function mountains(g:C,Y:number,base:string,light:string,snow:string,seed:number){
 const W=g.canvas.width;
 for(let x=0;x<W;x++){
   const summit=(u:number)=>round(Y-7-noise(u/84,seed)*54-noise(u/17,seed)*15-noise(u/4,seed)*3);
   const y=summit(x),s=summit(x-6)-y;
   dot(g,base,x,y,1,Y-y+5);
   const level=round(4+noise(x/14,seed+1)*11+hash(x,3)*3);
   for(let j=0;j<Y-y;j++){
     const lit=s+8*noise((x+j*.63)/12,j/24+seed)-4;
     if(j<level&&lit>-.5)dot(g,snow,x,y+j);
     else if(lit>1||j<level*.56)dot(g,light,x,y+j);
   }
 }
}
export function spruce(g:C,x:number,y:number,h:number,near=false){
 const R=rng(round(144*y+x)),colors=near?['#101c36','#1d3151','#385077','#8295ba']:['#2f3760','#444975','#826b8d','#ffc093'];
 dot(g,colors[0],x-h*.015,y-h,h*.03+1,h);
 for(let j=1;j<17;j++){
   const w=h*(j/17)*.26;
   for(const s of [-1,1]){
     const a=y-h+j*h*.05,b=w*(.57+R()*.6),v=a+h*.115*R();
     poly(g,colors[0],[x,a-h*.09],[x+s*b,v],[x+s*b*.73,v-1],[x+s*b*.57,v+2],[x,v-h*.02]);
     for(let u=0;u<b;u+=2){
       const z=a-h*.09+(v-a+h*.09)*u/b,k=2+R()*h*.035;
       dot(g,colors[1],x+s*u,z,3,k+2);
       dot(g,colors[2],x+s*u,z-1,3,k*.65+1);
       if(s>0||R()>.58)dot(g,colors[3],x+s*u,z-1,3,1);
     }
   }
 }
}
export function flurry(g:C,t:number,speed:number){
 const {width:W,height:H}=g.canvas;
 for(let i=0;i<W*H/300;i++){
   const z=hash(94,i),x=((hash(9,i)*W+sin(t+i)*11+t*(16+speed*z))%W+W)%W;
   const y=(hash(1,i)*H+t*(10+40*z)+H+cos(t+i)*4)%H;
   dot(g,z>.9?'#fff7e4':'#e1eeff9a',x,y,1+z,1+z*z);
 }
}
