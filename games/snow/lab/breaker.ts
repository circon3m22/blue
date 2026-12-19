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
 return ease(1410,1465,crest)*ease(1770,1730,crest)*ease(110,56,span)*Math.max(sea,jetty);
}
const width=156,height=222;
let layer:C,frame:ImageData;
export function breaker(c:C,f:C,crest:number,time:number,cargo:Prop[],strength:number){
 if(!layer){layer=sheet(width,height);frame=layer.createImageData(width,height)}
 const data=frame.data,origin=round(crest)-33;
 data.fill(0);
 for(let row=0;row<height;row++){
   const j=row-height/2,y=-800+j;
   const energy=strength*waveEnergy(crest,y);
   if(energy<.01)continue;
   const x=front(crest,y,cargo),lip=noise(j*.12,time*2),rise=(6+10*lip)*energy;
   for(let col=0;col<width;col++){
     const u=origin+col;
     const a=noise((u+time*51)*.093,y*.16+time*.5);
     const b=hash(round(u+time*37),y);
     const dx=u-x+(a-.5)*6+b*2;
     if(dx< -19)continue;
     const idx=(row*width+col)*4;
     const face=ease(-rise-3,0,dx)*ease(32,2,dx);
     const foam=ease(-rise,-rise*.45,dx)*ease(16+12*lip,-2,dx);
     const net=noise((u+time*27)/12,y/6+sin(time+j*.2));
     const froth=foam*.93+ease(96,0,dx)*ease(0,10,dx)*(.54-abs(net-.5)*2.5)+.35*a+.19*b;
     const wake=ease(111,4,dx)*ease(-3,4,dx);
     if(froth>.87){
       data[idx]=froth>1?245:168;data[idx+1]=249;data[idx+2]=248;data[idx+3]=energy*248;
     }else if(face>.01||wake>.01){
       data[idx]=21+39*face;data[idx+1]=69+132*face+38*a;data[idx+2]=102+104*face+31*a;
       data[idx+3]=energy*clamp(face+(.4+.48*net)*wake)*238;
     }else if(dx<0)data[idx+3]=energy*ease(-19,-6,dx)*54;
   }
   if(row%2===0&&lip>.22&&energy>.42){
     const q=(time*2.6+hash(j,3))%1;
     dot(f,'#e2ffffca',x-rise*q*2,y-4*q*(1-q)*rise,2,2);
   }
 }
 layer.putImageData(frame,0,0);
 // Below the player's body so jumping visibly clears the foam.
 c.drawImage(layer.canvas,origin,-800-height/2);
}
