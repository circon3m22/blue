import {sheet,dot,type C} from '../island/pixels';
import {sin,abs,clamp,hash,noise,round,ease} from './math';
import type {Prop} from './world';
import {seaDistance} from './coast';

// Project the surge along the jetty. Piling and debris shadows curve the
// front. The collision check reads this same profile at the player's feet.
export function front(crest:number,y:number,cargo:Prop[]){
 const j=y+800;
 let x=crest+sin(j*.063+crest*.032)*4+sin(j*.138-crest*.041)*2+abs(j)*.095;
 for(const p of cargo){
   if(p.hp<=0)continue;
   const q=crest-p.x;
   x+=12*ease(55,4,abs(q))*ease(31,0,abs(y-p.y));
 }
 return x;
}
export function waveEnergy(crest:number,y:number){
 const span=abs(y+800),sea=ease(-50,14,seaDistance(crest,y)),jetty=ease(35,15,span);
 return ease(1410,1465,crest)*ease(1810,1740,crest)*ease(145,76,span)*Math.max(sea,jetty);
}
const width=190,height=290;
let layer:C,frame:ImageData;
export function breaker(c:C,f:C,crest:number,time:number,cargo:Prop[],strength:number){
 if(!layer){layer=sheet(width,height);frame=layer.createImageData(width,height)}
 const data=frame.data,origin=round(crest)-54;
 data.fill(0);
 for(let row=0;row<height;row++){
   const j=row-height/2,y=-800+j;
   const energy=strength*waveEnergy(crest,y);
   if(energy<.01)continue;
   const x=front(crest,y,cargo),lip=noise(j*.07,time*2),rise=(19+16*lip+6*sin(crest*.04+j*.037))*energy;
   for(let col=0;col<width;col++){
     const u=origin+col;
     const a=noise((u+time*51)*.093,y*.16+time*.5);
     const b=hash(round(u+time*37),y);
     const dx=u-x+(a-.5)*9+b*2;
     if(dx< -rise-7)continue;
     const idx=(row*width+col)*4;
     const face=ease(-rise-5,-rise*.7,dx)*ease(52,0,dx);
     const foam=ease(-rise*.66,-rise*.15,dx)*ease(14+12*lip,-2,dx);
     const net=noise((u+time*27)/12,y/6+sin(time+j*.2));
     const curl=ease(-rise*.68,-rise*.33,dx)*ease(6,-rise*.12,dx);
     const froth=foam*.57+.45*curl+ease(96,0,dx)*ease(0,10,dx)*(.54-abs(net-.5)*2.5)+.35*a+.19*b;
     const wake=ease(111,4,dx)*ease(-3,4,dx);
     if(froth>.87){
       data[idx]=froth>1?245:168;data[idx+1]=249;data[idx+2]=248;data[idx+3]=energy*248;
     }else if(face>.01||wake>.01){
       const wave=face*ease(-rise,0,dx);
       data[idx]=7+58*wave;data[idx+1]=50+119*wave+33*a;data[idx+2]=99+127*wave+25*a;
       data[idx+3]=energy*clamp(face+(.4+.48*net)*wake)*238;
     }else if(dx<0)data[idx+3]=energy*ease(-19,-6,dx)*54;
   }
   if(row%2===0&&lip>.22&&energy>.42){
     const q=(time*2.6+hash(j,3))%1;
     const lift=4*q*(1-q)*rise;
     dot(f,'#e2ffffca',x-rise*q*1.5,y-lift,2,2);
     dot(f,'#fff',x-rise*q*.8,y-lift*.56,3,1);
     for(let k=0;k<4;k++){
       const a=(time*1.52+hash(j,k+7))%1;
       const h=4*a*(1-a)*rise*(.42+.9*hash(k,j));
       dot(f,k%2?'#aaf4ffba':'#ffffffe3',x-rise*a*.92,y-h,1+k%2,1+k%3);
     }
   }
 }
 layer.putImageData(frame,0,0);
 // Below the player's body so jumping visibly clears the foam.
 c.drawImage(layer.canvas,origin,-800-height/2);
}
