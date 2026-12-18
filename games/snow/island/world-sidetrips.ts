// Two local silhouettes, painted in ground coordinates. No overlay or global icon.
import {line,oval,poly,rect} from './world-props';
import {nestingCount} from './world-fieldnotes.mjs';
type C=CanvasRenderingContext2D;
type V={left:number;right:number;top:number;bottom:number};
const seen=(v:V,x:number,y:number,r:number)=>x+r>v.left&&y+r>v.top&&x-r<v.right&&y-r<v.bottom;
function pontoon(c:C,x:number,y:number,t:number,i:number){
 const dy=Math.sin(t*1.35+i*.8)*1.5;
 c.save();c.translate(Math.round(x),Math.round(y+dy));c.scale(1,1/.72);
 // Cork floats sit under a little waxed deck, with red lashings and rivets.
 rect(c,'#386e6d80',-16,3,35,3);rect(c,'#395457',-15,-2,32,8);
 rect(c,'#98634c',-18,-1,36,5);rect(c,'#c27d57',-16,0,33,3);
 rect(c,'#614a49',-13,-8,26,8);rect(c,'#e1ac6d',-12,-8,24,7);
 for(let n=-12;n<13;n+=5){
   rect(c,'#b3784d',n,-7,1,6);rect(c,'#efd29a',n+1,-7,3,1);
 }
 for(const n of [-10,8]){rect(c,'#b95445',n,-9,3,10);rect(c,'#e7a075',n,-9,1,8);rect(c,'#fde1a2',n+1,-7,1,1);}
 const k=Math.round(Math.sin(t*4+i)*3);
 rect(c,'#b8e4d7',-18+k,5,4,1);rect(c,'#80bfba',12-k,7,6,1);
 c.restore();
}
const ink='#455056',linen='#fff4d8',grey='#b4c6bc',shade='#778f8d',leg='#a27954';
function heron(c:C,x:number,y:number,t:number,i:number,settled:boolean){
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(1,1/.72);
 // The near wing has stepped feather rows, folded when the bird sets down.
 if(settled){
  oval(c,'#46645144',0,2,9,2);
  for(const [a,b] of [[-2,-1],[4,2]]){rect(c,leg,a,-12,1,11+b);rect(c,ink,a-2,b,4,1);}
  rect(c,ink,-8,-16,14,7);rect(c,ink,-10,-14,5,3);
  rect(c,grey,-7,-15,13,5);rect(c,shade,-8,-13,9,3);
  rect(c,'#d7e3d1',-4,-16,10,5);rect(c,linen,2,-17,4,6);
  rect(c,ink,3,-23,4,9);rect(c,linen,4,-23,2,9);
  rect(c,ink,4,-25,8,4);rect(c,linen,5,-25,6,3);rect(c,'#222d38',9,-24,1,1);
  rect(c,'#c07c48',11,-23,6,2);rect(c,'#eabe6a',12,-23,5,1);
  if(i===2){rect(c,'#755638',14,-25,1,8);rect(c,'#a8794e',15,-19,4,1);}
 }else{
  const k=Math.round(Math.sin(t*4.4+i*2.7)*3);
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   for(let j=0;j<4;j++){const h=Math.round((j+1)*k*.48);rect(c,ink,1+j*4,-5-h,5,5);rect(c,j<2?linen:grey,1+j*4,-6-h,4,3);rect(c,shade,2+j*4,-3-h,4,1);}
   c.restore();
  }
  rect(c,ink,-5,-6,16,6);rect(c,grey,-4,-5,13,4);rect(c,linen,0,-6,10,2);
  rect(c,ink,9,-7,6,4);rect(c,linen,10,-7,4,2);rect(c,'#222d38',13,-6,1,1);
  rect(c,'#daa564',15,-5,5,1);
 }
 c.restore();
}
export function drawSideTrips(c:C,v:V,s:any,t:number){
 const fixed=s?.notes?.has('thread');
 if(seen(v,2330,3125,170)){
  c.save();c.translate(2330,3125);
  // A red-and-ivory route marker is painted on the mooring facing the trail.
  line(c,'#554f3d',4,[[-44,11],[-44,-38]]);poly(c,'#cc7653',[[-44,-36],[-22,-32],[-44,-27]]);
  for(const a of [-32,27]){oval(c,'#45655b55',a,10,9,3);rect(c,'#856a47',a-3,-8,6,17);rect(c,'#ecd19a',a-3,-9,6,3);}
  line(c,'#6e563c',3,[[-32,-4],[-14,-5],[6,-3],[27,-5]]);oval(c,'#614f36',27,-7,8,5);oval(c,'#b79662',27,-7,5,3);
  line(c,'#f2d594',2,[[27,-7],[34,-16],[39,-16]]);c.restore();
  if(!fixed){line(c,'#9b8e63',2,[[2300,3130],[2285,3163],[2299,3191],[2322,3206]]);for(let i=0;i<4;i++)pontoon(c,2288+i*12,3164+i*14,t,i);}
 }
 if(!seen(v,3830,945,235))return;
 c.save();c.translate(3830,945);
 // A low reed screen with a real viewing slit; no tall wall occludes the controls.
 oval(c,'#56694244',-6,9,44,12);
 for(let j=0;j<18;j++){const x=-43+j*4.6,h=20+(j*13%9);
  rect(c,'#5a5448',x-1,-h+1,4,h+5);
  rect(c,j%3===0?'#c7a86f':j%3===1?'#e1c98d':'#b99762',x,-h,3,h+4);
  rect(c,'#e7cf91',x,-h+2,1,5);rect(c,'#8f774e',x+1,-h+8+j%4,2,1);
 }
 rect(c,'#687450',-44,-19,84,2);rect(c,'#687450',-44,-3,84,2);
 rect(c,'#4e493d',-27,-17,29,10);rect(c,'#314e50',-23,-15,21,5);
 rect(c,'#b28e59',-26,-10,28,2);rect(c,'#f3d599',-25,-11,25,1);
 for(const x of [-39,-20,0,19,32]){rect(c,'#5a5141',x,-19,2,2);rect(c,'#e0c58e',x,-18,1,1);}
 const n=nestingCount(s);
 for(let i=0;i<3;i++){const x=-60+i*49,y=-48-(i%2)*18;
  for(let k=0;k<8;k++){const a=k*.8+i;line(c,'#93794b',2,[[x+Math.cos(a)*11,y+Math.sin(a)*3],[x+Math.cos(a+1.6)*11,y+Math.sin(a+1.6)*3]]);}
  const landed=i<n;
  heron(c,landed?x:x+Math.sin(t*.51+i*1.8)*41,landed?y:y-23-Math.cos(t*.54+i)*10,t,i,landed);
 }
 c.restore();
}
