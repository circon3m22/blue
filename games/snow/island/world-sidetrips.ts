// Two local silhouettes, painted in ground coordinates. No overlay or global icon.
import {line,oval,poly,rect} from './world-props';
import {nestingCount} from './world-fieldnotes.mjs';
type C=CanvasRenderingContext2D;
type V={left:number;right:number;top:number;bottom:number};
const seen=(v:V,x:number,y:number,r:number)=>x+r>v.left&&y+r>v.top&&x-r<v.right&&y-r<v.bottom;
function pontoon(c:C,x:number,y:number,t:number,i:number){
 const dy=Math.sin(t*1.35+i*.8)*1.5;
 c.save();c.translate(x,y+dy);c.rotate(-.08+i*.1);
 oval(c,'#386e6d80',2,5,20,7);oval(c,'#645f50',0,1,18,6);
 rect(c,'#b19360',-14,-3,28,5);for(let n=-10;n<14;n+=8)rect(c,'#e1c383',n,-2,2,4);
 c.restore();
}
function heron(c:C,x:number,y:number,t:number,i:number,settled:boolean){
 c.save();c.translate(x,y);const wing=Math.sin(t*4.4+i*2.7);
 if(settled){
  oval(c,'#28474732',0,1,8,2);line(c,'#635a3d',1.5,[[-2,-1],[-1,-10],[3,-13]]);line(c,'#635a3d',1.5,[[4,0],[4,-9],[2,-14]]);
  poly(c,'#d7e1d7',[[-9,-12],[2,-17],[7,-14],[4,-10],[-3,-10]]);
  line(c,'#fff5dc',2.4,[[2,-14],[4,-21],[7,-24],[10,-23]]);
  line(c,'#cb9f52',1.4,[[9,-23],[15,-21]]);if(i===2)line(c,'#74663d',1.4,[[13,-26],[13,-20],[17,-18]]);
 }else{
  const k=wing*6;line(c,'#edf0da',2.7,[[-14,-3-k],[-6,-7-k],[0,-3],[7,-7+k],[15,-3+k]]);
  line(c,'#eae3c9',1.6,[[-1,-3],[6,-4],[11,-4]]);line(c,'#c8a05b',1.2,[[11,-4],[16,-3]]);
 }c.restore();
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
  rect(c,j%3===0?'#ab9a67':j%3===1?'#c5af76':'#b8a273',x,-h,3.8,h+4);
 }
 rect(c,'#687450',-44,-19,84,2);rect(c,'#687450',-44,-3,84,2);
 rect(c,'#495f56',-23,-15,21,5);rect(c,'#d9c48b',-25,-10,25,2);
 const n=nestingCount(s);
 for(let i=0;i<3;i++){const x=-60+i*49,y=-48-(i%2)*18;
  for(let k=0;k<8;k++){const a=k*.8+i;line(c,'#93794b',2,[[x+Math.cos(a)*11,y+Math.sin(a)*3],[x+Math.cos(a+1.6)*11,y+Math.sin(a+1.6)*3]]);}
  const landed=i<n;
  heron(c,landed?x:x+Math.sin(t*.51+i*1.8)*41,landed?y:y-23-Math.cos(t*.54+i)*10,t,i,landed);
 }
 c.restore();
}
