import {dot,disk,stroke,poly,halo,type C,type Pt} from '../island/pixels';
import {cos,sin,TAU,round} from './math';

export const treads=18;
const ink='#12192d',steel='#415370',rim='#91aaba',brass='#dc9140',glint='#ffe3a0';
// Footfalls and the outer and inner edges share the same helix.
function point(i:number,r:number,h:number):Pt{
 const a=i/treads*TAU;
 return [106-r*sin(a),-38+r*.54*cos(a)-h];
}
export function stepPosition(i:number){
 const [x,y]=point(i,34,0);
 const lift=6*(Math.floor(i)+Math.min(1,(i%1)*1.6));
 return {x,y:y-lift};
}
function rail(g:C,i:number,h:number,r:number,rise=6){
 const [x,y]=point(i,r,h),[u,v]=point(i+1,r,h+rise);
 if(i%2===0){
   stroke(g,ink,x-1,y,x-1,y-25,3);stroke(g,rim,x,y,x,y-25);
   disk(g,brass,x,y-25,2);dot(g,glint,x-1,y-26);
 }
 for(const z of [12,25]){
   stroke(g,ink,x-1,y-z,u-1,v-z,3);stroke(g,z===25?glint:steel,x,y-z,u,v-z);
 }
}
export function spiral(c:C,f:C,upper:boolean,phase?:number){
 const far=phase!==undefined&&phase>4&&phase<14;
 if(upper){
   disk(c,ink,106,-40,42,23);disk(c,brass,106,-41,40,21);disk(c,'#060e1e',106,-41,37,19);
   for(let i=0;i<7;i++){
     const y=-52+i*5,w=25-i;
     dot(c,ink,106-w,y,w*2,5);dot(c,i<3?steel:'#8e5238',106-w,y,w*2,3);
     dot(c,i<3?rim:glint,106-w,y,w*2);
   }
   for(let i=2;i<16;i++)rail(c,i,0,42,0);
   return;
 }
 disk(c,'#1c112a78',106,-36,48,25);
 const post=far?f:c;
 for(let i=4;i<=13;i++)tread(c,i);
 dot(post,ink,100,-152,13,116);dot(post,steel,102,-151,9,114);dot(post,rim,103,-150,2,112);
 for(let i=0;i<6;i++){
   disk(post,ink,106,-39-i*21,8,3);disk(post,brass,106,-40-i*21,7,2);
 }
 for(const i of [3,2,1,0,14,15,16,17]){
   const g=phase!==undefined&&i>phase+1?f:c;
   tread(g,i);
 }
 for(let i=0;i<treads;i++){
   const front=i<4||i>=14;
   rail(front&&phase!==undefined?f:c,i,i*6,48);
 }
 const top=phase!==undefined&&phase<13?f:c;
 disk(top,ink,106,-155,50,12);disk(top,steel,106,-158,49,10);
 disk(top,'#0d1327',106,-156,44,8);
 for(const side of [-1,1]){
   const x=106+side*42;
   dot(top,ink,x-4,-157,9,14);dot(top,brass,x-3,-156,7,11);dot(top,glint,x-2,-154,5,7);
   halo(top,x,-149,25,'#ffb14889');
 }
}

function tread(c:C,i:number){
 const h=i*6;
 const a=point(i-.54,6,h),b=point(i-.54,47,h),d=point(i+.54,47,h),e=point(i+.54,6,h);
 const drop=([x,y]:Pt):Pt=>[x,y+5];
 poly(c,ink,a,b,drop(b),drop(a));poly(c,ink,b,d,drop(d),drop(b));
 poly(c,i>4&&i<14?'#674233':'#ae623d',a,b,d,e);
 stroke(c,brass,...a,...b,2);stroke(c,glint,...b,...d);
 const [x,y]=point(i,40,h);dot(c,ink,round(x),round(y),2,2);
}
