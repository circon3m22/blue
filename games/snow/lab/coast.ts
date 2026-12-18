import {abs,clamp,ease,floor,max,min,mix,noise,sin} from './math';

export const limit=2520,north=-3740;
export const beacon={x:212,y:-3120};
export const pier={x:1400,end:1710,y:-800};
export const shore=(x:number)=>44-82*sin(x*.005)-22*sin(x*.009)+6*sin(x*.023)+4*sin(.039*x);
export const routes=[
 [[13,-105],[13,-520],[150,-710],[95,-920],[-76,-1130],[-114,-1420],[46,-1630],[222,-1810],[308,-2020],[225,-2270],[54,-2480],[14,-2710],[155,-2870],[212,-3028]],
 [[13,-520],[414,-420],[705,-483],[922,-700],[1180,-791],[1410,-800]],
 [[1180,-791],[1205,-1060],[1086,-1220],[1092,-1480],[880,-1730],[583,-1840],[222,-1810]],
 [[13,-520],[-336,-458],[-686,-580],[-845,-783],[-958,-1022],[-863,-1216],[-630,-1370],[-363,-1422],[-114,-1420]],
 [[-863,-1216],[-905,-1603],[-1080,-1886],[-992,-2169],[-756,-2326],[-491,-2330],[-268,-2466],[54,-2480]],
 [[-491,-2330],[-370,-2140],[-104,-2040],[308,-2020]]
];
function oval(x:number,y:number,a:number,b:number){
 return (Math.sqrt(x*x/(a*a)+y*y/(b*b))-1)*min(a,b);
}
export function delta(x:number,y:number){
 return x<-790&&y<-460&&y>-2050?ease(320,0,oval(x+1570,y+1270,452,467)):0;
}
function profile(x:number,y:number){
 const rock=54*sin(x*.009+y*.005)+35*sin(y*.014-x*.011)+87*(noise(x/123,y/115)-.5)+32*(noise(x/33,y/29)-.5);
 const base=oval(x,y+1440,2080,1690)+rock;
 const head=min(oval(x-204,y+2960,317,314),oval(x+565,y+2520,523,484))+rock*.44;
 let d=max(y-shore(x),min(base,head));
 // The harbour cuts into the east coast. The tidal channels open to the west.
 if(x>920)d=max(d,-oval(x-2060,y+840,563,471)+rock*.42);
 const wet=delta(x,y);
 if(wet){
   const creek=52-abs(y+1260+99*sin(x/147)+43*sin(x/61));
   const arm=39-abs(y+1420-(x+1590)*.62+51*sin(x/92));
   const islands=(noise(x/175,y/164)-.49)*266+(noise(x/46,y/45)-.5)*41;
   d=max(d,max(creek,arm,islands)-145*(1-wet));
 }
 return d;
}
// Sample the shoreline once in world coordinates. Rendering, tyres, ripple
// simulation and swimming all read the same continuous interpolated field.
const cell=5,cols=1121,rows=941;
let coast:Float32Array,paths:Float32Array;
function bake(){
 coast=new Float32Array(cols*rows);
 paths=new Float32Array(cols*rows).fill(96);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   coast[i+j*cols]=profile(i*cell-2800,j*cell-3900);
 }
 for(const route of routes)for(let k=1;k<route.length;k++){
   const [a,b]=route[k-1],[x,y]=route[k],dx=x-a,dy=y-b;
   for(let j=floor((min(b,y)+3800)/cell);j<(max(b,y)+4000)/cell;j++)
   for(let i=floor((min(a,x)+2700)/cell);i<(max(a,x)+2900)/cell;i++){
     const u=i*cell-2800-a,v=j*cell-3900-b,t=clamp((u*dx+v*dy)/(dx*dx+dy*dy));
     const p=i+j*cols;
     paths[p]=min(paths[p],Math.sqrt((u-t*dx)**2+(v-t*dy)**2));
   }
 }
}
function sample(field:Float32Array,x:number,y:number){
 const u=clamp((x+2800)/cell,0,cols-1.01),v=clamp((y+3900)/cell,0,rows-1.01);
 const i=floor(u),j=floor(v),p=i+cols*j;
 return mix(mix(field[p],field[p+1],u-i),mix(field[p+cols],field[p+cols+1],u-i),v-j);
}
export function seaDistance(x:number,y:number){
 if(!coast)bake();
 return sample(coast,x,y);
}
export function trail(x:number,y:number){
 if(!paths)bake();
 return sample(paths,x,y);
}
export const onTrail=(x:number,y:number)=>trail(x,y)<30;
export const onPier=(x:number,y:number)=>x>=pier.x&&x<=pier.end&&abs(y-pier.y)<=18;
export function ridge(x:number,y:number){
 return oval(x+540,y+2180,489,348)+38*sin(x*.015)+35*(noise(x/60,y/36)-.5);
}
export function height(x:number,y:number){
 if(x<-1280||x>230||y<-2770||y>-1560)return 0;
 return 56*ease(134,-116,ridge(x,y))+13*ease(290,0,Math.abs(x+530)+Math.abs(y+2190));
}
export function grade(x:number,y:number,dx:number,dy:number){
 return (height(x+dx*18,y+dy*13)-height(x-dx*18,y-dy*13))/36;
}
