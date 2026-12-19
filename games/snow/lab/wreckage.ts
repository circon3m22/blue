import {dot,disk,stroke,poly,type C} from '../island/pixels';
import {sin,rng} from './math';

const tar='#2c2334',wood='#804333',lit='#efa65b',bone='#ffe39a';
// Split planks, dragged nets and the remains of a skiff. Each state loses
// actual pieces from the top of the stack while the grounded pieces stay put.
export function wreckage(g:C,kind:number,damage:number){
 const R=rng(129+kind);
 function beam(x:number,y:number,u:number,v:number,w:number){
   stroke(g,tar,x,y,u,v,w+2);stroke(g,wood,x+1,y+1,u+1,v+1,w);
   stroke(g,lit,x+1,y+1,u+1,v+1,2);
   for(let j=0;j<22;j++){
     const t=R();dot(g,j%2?'#572832':'#c77343',x+(u-x)*t+1,y+(v-y)*t+2+R()*(w-1),2+R()*3);
   }
   for(let i=0;i<w;i++)dot(g,bone,u+2,v+1+i,R()*5+1);
 }
 function hoop(x:number,y:number){
   disk(g,tar,x,y,10,11);disk(g,'#ed4927',x,y,9,10);
   dot(g,bone,x-2,y-10,5,20);dot(g,bone,x-9,y-2,19,5);
   disk(g,'#922d25',x,y,6);disk(g,tar,x,y+1,5);dot(g,'#ffbb68',x-6,y-6,3);
 }
 function net(x:number,y:number,w:number){
   for(let k=0;k<w;k++){
     const h=y+sin(k/w*Math.PI)*8;
     for(let j=0;j<11;j++)if((j+k)%6===0||(j-k)%6===0)dot(g,'#76493f',x+k,h+j,1,2);
     dot(g,tar,x+k,h,1,2);dot(g,bone,x+k,h);
     if(k%8===0){disk(g,tar,x+k,h,3);disk(g,k%16?bone:'#ff642e',x+k,h-1,2)}
   }
 }
 disk(g,'#281b3266',0,2,32,10);
 for(let j=0;j<46;j++){
   const x=R()*62-31,y=R()*14-6;
   dot(g,j%3?'#502d31':'#ca8853',x,y,R()*5+1,2);
 }
 beam(-29,-8,20,1,5);beam(-22,0,19,-13,6);
 if(damage===2)return;
 if(kind===0){
   for(let i=0;i<4;i++)beam(-24+i*3,-16-i*4,6+i*3,-9-i*2,4);
   if(!damage){beam(-14,-35,13,-5,6);beam(-22,-9,18,-33,5);net(-25,-21,40)}
   hoop(12,-11);
 }else if(kind===1){
   for(const x of [-21,3]){
     disk(g,tar,x+5,-13,12,15);disk(g,'#177376',x+5,-13,10,14);
     for(let j=0;j<4;j++)dot(g,'#40ac9c',x+j*3,-25,1,24);
     for(const h of [-22,-8]){dot(g,tar,x-5,h,21,4);dot(g,'#94bab1',x-4,h,19)}
   }
   if(!damage){
     beam(-16,-12,21,-38,4);
     for(let j=0;j<4;j++)stroke(g,'#236557',10,-28,28+j,-18+j*4,3);
     net(-23,-26,50);
   }
   beam(-26,-8,19,-17,4);
 }else{
   poly(g,tar,[-35,-30],[28,-12],[14,3],[-23,-6]);
   for(let k=0;k<4;k++)stroke(g,['#fdd07e','#d94e31','#883032','#267884'][k],-33+k*3,-28+k*5,23-k*3,-14+k*3,4);
   if(!damage){beam(-16,-2,11,-38,4);beam(-23,-31,21,-8,4);hoop(-11,-18)}
   net(-19,-13,44);
 }
}
