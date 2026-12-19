import {abs,clamp,ease,floor,max,min,mix,noise,sin} from './math';

export const limit=2520,north=-3740;
export const beacon={x:212,y:-3120};
export const pier={x:1400,end:1710,y:-800};
export const shore=(x:number)=>44-82*sin(x*.005)-22*sin(x*.009)+6*sin(x*.023)+4*sin(.039*x);
// Tangent-continuous tracks. Use the same samples in navigation, surface
// painting, tree clearance and the driving tests.
function curve(nodes:number[][]){
 const path:number[][]=[];
 for(let i=1;i<nodes.length;i++){
   const a=nodes[max(0,i-2)],b=nodes[i-1],c=nodes[i],d=nodes[min(nodes.length-1,i+1)];
   const n=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/28);
   for(let j=0;j<n;j++){
     const t=j/n;
     path.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+
       .5*t*(1-t)*((c[k]-a[k])*(1-t)-(d[k]-v)*t)));
   }
 }
 path.push(nodes[nodes.length-1]);
 return path;
}
export const routes=[
 [[13,-105],[13,-380],[13,-520],[150,-710],[95,-920],[-76,-1130],[-114,-1420],[46,-1630],[222,-1810],[308,-2020],[225,-2270],[54,-2480],[14,-2710],[155,-2870],[212,-3028]],
 [[13,-520],[414,-420],[705,-483],[922,-700],[1180,-791],[1410,-800]],
 [[1180,-791],[1181,-1060],[1086,-1220],[1092,-1480],[880,-1730],[583,-1840],[222,-1810]],
 [[13,-520],[-336,-458],[-686,-580],[-845,-783],[-958,-1022],[-863,-1216],[-630,-1370],[-363,-1422],[-114,-1420]],
 [[-863,-1216],[-877,-1510],[-1075,-1675],[-1172,-1900],[-1049,-2062],[-829,-2140],[-927,-2320],[-763,-2420],[-491,-2330],[-268,-2466],[54,-2480]],
 [[-491,-2330],[-340,-2220],[-461,-2050],[-284,-1930],[-99,-2040],[103,-1977],[308,-2020]]
].map(curve);
function oval(x:number,y:number,a:number,b:number){
 return (Math.sqrt(x*x/(a*a)+y*y/(b*b))-1)*min(a,b);
}
export function delta(x:number,y:number){
 return x<-790&&y<-460&&y>-2050?ease(320,0,oval(x+1570,y+1270,452,467)):0;
}
function profile(x:number,y:number,index:number){
 const rock=54*sin(x*.009+y*.005)+35*sin(y*.014-x*.011)+87*(noise(x/123,y/115)-.5)+32*(noise(x/33,y/29)-.5);
 const base=oval(x,y+1440,2080,1690)+rock;
 const head=min(oval(x-204,y+2960,317,314),oval(x+565,y+2520,523,484))+rock*.44;
 let d=max(y-shore(x),min(base,head));
 // The harbour cuts into the east coast. The tidal channels open to the west.
 if(x>920)d=max(d,-oval(x-2060,y+840,563,471)+rock*.42);
 const wet=delta(x,y);
 // Sand belongs to the open coast. Keep the tidal channels in the
 // simulation, but fade their influence on the beach at the swamp edge.
 const ocean=d;
 if(wet){
   const creek=52-abs(y+1260+99*sin(x/147)+43*sin(x/61));
   const arm=39-abs(y+1420-(x+1590)*.62+51*sin(x/92));
   const islands=(noise(x/175,y/164)-.49)*266+(noise(x/46,y/45)-.5)*41;
   d=max(d,max(creek,arm,islands)-145*(1-wet));
 }
 // Only the first 150 units inland are used by the beach shader.
 beach[index]=clamp(-mix(ocean,d,ease(0,.46,wet)),0,150);
 return d;
}
// Sample the shoreline once in world coordinates. Rendering, tyres, ripple
// simulation and swimming all read the same continuous interpolated field.
const cell=5,cols=1121,rows=941;
let coast:Float32Array,paths:Float32Array,beach:Uint8Array;
function bake(){
 coast=new Float32Array(cols*rows);
 beach=new Uint8Array(cols*rows);
 paths=new Float32Array(cols*rows).fill(96);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   coast[i+j*cols]=profile(i*cell-2800,j*cell-3900,i+j*cols);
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
function sample(field:Float32Array|Uint8Array,x:number,y:number){
 const u=clamp((x+2800)/cell,0,cols-1.01),v=clamp((y+3900)/cell,0,rows-1.01);
 const i=floor(u),j=floor(v),p=i+cols*j;
 return mix(mix(field[p],field[p+1],u-i),mix(field[p+cols],field[p+cols+1],u-i),v-j);
}
export function seaDistance(x:number,y:number){
 if(!coast)bake();
 return sample(coast,x,y);
}
export function beachDistance(x:number,y:number){
 if(!beach)bake();
 return sample(beach,x,y);
}
export function trail(x:number,y:number){
 if(!paths)bake();
 return sample(paths,x,y);
}
export const onTrail=(x:number,y:number)=>trail(x,y)<30;
export const onPier=(x:number,y:number)=>x>=pier.x&&x<=pier.end&&abs(y-pier.y)<=18;

// Elevation of the projected ground. Wide approaches follow the two
// switchbacks. Elsewhere three shelves expose steep rock faces.
export function ridge(x:number,y:number){
 return oval(x+556,y+2190,794,661)+39*sin(x*.009+y*.004)+65*(noise(x/153,y/146)-.5)+18*(noise(x/41,y/34)-.5);
}
const west=-1500,top=-3000,span=920,levels=new Float32Array(span*820);
let built=false;
function buildRelief(){
 built=true;
 for(let j=0;j<820;j++)for(let i=0;i<span;i++){
   const x=west+i*2,y=top+j*2,r=ridge(x,y);
   if(r>120)continue;
   const path=trail(x,y);
   const shoulder=ease(113,-100,r);
   const rise=76*ease(58,-52,r)+101*ease(-137,-254,r)+89*ease(-341,-440,r);
   const ramps=266*ease(107,-539,r);
   const crown=38*ease(-421,-557,r);
   const shore=ease(-32,-155,seaDistance(x,y));
   const ramp=ease(35,96,path);
   levels[i+j*span]=(mix(ramps,rise,ramp)+crown+shoulder*13*(noise(x/84,y/68)-.5))*shore;
 }
}
export function height(x:number,y:number){
 if(x<west||x>330||y<top||y>-1370)return 0;
 if(!built)buildRelief();
 const u=(x-west)*.5,v=(y-top)*.5,i=floor(u),j=floor(v),p=i+span*j;
 return mix(mix(levels[p],levels[p+1],u-i),mix(levels[p+span],levels[p+span+1],u-i),v-j);
}
export const summitScale=.71;
export function mountainZoom(current:number,z:number,dt:number){
 const target=mix(1,summitScale,ease(0,218,z));
 return mix(current,target,1-Math.exp(-4.5*dt));
}
export function grade(x:number,y:number,dx:number,dy:number){
 return (height(x+dx*12,y+dy*9)-height(x-dx*12,y-dy*9))/24;
}
// A collision normal from the local height field keeps cliff faces solid
// but still allows sliding sideways towards a saddle.
export function escarpment(x:number,y:number){
 if(height(x,y)<2||trail(x,y)<42)return;
 const dx=grade(x,y,1,0),dy=grade(x,y,0,1),n=Math.hypot(dx,dy);
 if(n>.72)return {x:dx/n,y:dy/n};
}
