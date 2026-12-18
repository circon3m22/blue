// Korda – a single walkable island. Ground, paths, note markers & the chart share geometry.
// Screen origin/projection are owned by runtime, so the art never influences physics.
import {districts,districtAt,discoveries,landAt,terrainAt,hash,unlocked,TILE,creekAt} from './world-geo.mjs';
import {rect,path,line,oval,fixture} from './world-props';
import {paintCoast,palmShadow,coastHeight} from './coast-art';
import {paintLand,drawBrackishPlant,drawGroundRelic,drawCoastalReeds,drawWindTree,drawPlantGroundShadow,onPlankedDeck} from './land-art';
import {applyFoliagePose,foliageCutMark} from './foliage-motion';
import {drawSurfaceMotion} from './surface-motion';
import {drawIslandBuggy,drawIslandBuggyShadow,drawPortActorShadow} from './actor-visual';
import {drawKordaPalm,drawKordaPalmShadow} from './palm-depth';
import {drawMangrove,drawMangroveShadow} from './mangrove-depth';
import {missionEpisode} from './missions';
import {drawSideTrips} from './world-sidetrips';
import {fieldVisual} from './world-fieldnotes.mjs';
export {moveOnIsland,terrainAt,districtAt,districtName,localDiscovery,districts} from './world-geo.mjs';
export const BUGGY_START={x:1480,y:3190};
const TOWER={x:4605,y:965,scale:1.48,lens:137};
type C=CanvasRenderingContext2D;type V={left:number;right:number;top:number;bottom:number;time:number};
const inView=(v:V,x:number,y:number,rx=90,ry=130)=>x+rx>v.left&&x-rx<v.right&&y+ry>v.top&&y-ry<v.bottom;
type Prop={kind:string;x:number;y:number;s:number;v:number;gate?:string};
const fixed:Prop[]=[];
function place(kind:string,x:number,y:number,s=1,v=0,gate?:string){fixed.push({kind,x,y,s,v,gate});}
const row=(kind:string,x:number,y:number,dx:number,dy:number,n:number,s=1)=>{for(let i=0;i<n;i++)place(kind,x+dx*i,y+dy*i,s,i);};
// Deliberately staged silhouettes around (not on) the playable approaches.
// The landing is a place, not a row of icons. Leave the compass target and the
// north-east walk clear; the crimson parasol is a landmark when looking back.
for(const [x,y,k,size] of [[688,3890,0,1.58],[867,3866,1,1.55],[945,3787,3,1.24],[1015,3710,2,1.32],[531,3722,1,1.22],[603,4017,0,1.14],[837,4105,2,1.24],[978,3940,1,1.22]])place('palm',x,y,size,k);
place('parasol',691,3972,1.28,0);place('chair',669,3986,1.12,0);place('chair',710,3995,1.10,0);
place('parasol',982,3762,.99,1);place('chair',957,3778,.92,1);
place('towel',895,3913,.99,2);place('board',839,3893,.96,2);
place('landingBoard',748,3841,1.08,0);
// Rosettes grow in irregular overlapping drifts; a few individual hibiscus
// flowers catch the light; there is no non-interactive buggy posing as a ride.
for(const [xa,ya,xb,yb,n,k] of [[596,3908,683,3879,9,1],[838,3888,965,3867,12,8],[884,3780,1014,3741,11,4],
 [530,3746,614,3699,11,8],[630,3683,738,3628,12,1],[763,3606,844,3572,9,4],[866,3568,950,3532,10,8],[602,4024,658,4035,6,3],[783,4120,889,4088,10,7],[921,3970,1003,3937,8,2],
 [1243,3424,1299,3431,7,5],[1414,3439,1514,3418,9,9],[2643,2676,2721,2637,8,1],
 [4804,1793,4895,1778,9,8],[5080,2707,5194,2690,9,3],[5515,3758,5620,3717,8,1]]){
 for(let j=0;j<n;j++){const f=j/(n-1),x=xa+(xb-xa)*f+(hash(j,k)-.5)*12,y=ya+(yb-ya)*f+(hash(j,k,2)-.5)*21;
 if(landAt(x,y)&&!creekAt(x,y))place('green',x,y,1.2+hash(j,k,5)*.49,(j*7+k)%12);}
}
place('door',1030,3745,1.1);place('bench',1600,3200,1.2);place('boat',698,3834,1.05);
for(const [x,y,v] of [[1310,3180,0],[1370,3083,1],[1475,3070,2],[1600,3120,3],[1200,3300,1],[1495,3380,1],[1680,3380,0]])place('house',x,y,1.1,v);
place('workshop',1370,3160,1.35,1);place('market',1310,3240,1.25,2);place('market',1372,3252,1.25,1);
place('boat',1280,3380,1.1,2);place('boat',1680,3410,1.1,0);place('booth',1568,3040,1,1);
for(const [x,y] of [[1980,3180],[2090,3070],[2120,2940],[2230,2890],[2310,3040],[2480,2770]])place('roots',x,y,1.12+hash(x,y)*.29,Math.floor(hash(x,y,412)*8));
place('gate',3010,2330,1.45);place('booth',2740,2280,1.3,1);place('house',3260,2320,1,1);
place('sleeve',3420,1335,1.4);place('sleeve',3560,1390,1.05);place('goal',3950,1210,1.5);
place('tower',TOWER.x,TOWER.y,TOWER.scale);place('booth',4495,989,1.25,2);place('sleeve',4460,1000,1.4);
place('gate',4900,1880,1.2);place('boat',5390,2670,1);row('buoy',5430,2530,28,40,6);
place('gate',5280,3280,1.45);place('booth',5510,3460,1.35,2);place('saltshed',5000,3960,1.6);
place('saltshed',5020,4060,1,0);place('beacon',5480,3940,1.4);place('beacon',5080,4020,1.4);
place('house',5730,3930,1.2);place('bench',5700,3950,1.4);
row('bollard',5210,3790,29,4,7);row('bollard',5380,4040,38,-3,6);
place('crane',5395,3720,1.35);place('crane',5650,3900,.95,2);
place('wheel',2940,2340,1.15);place('wheel',3160,2250,1.1);place('winch',1530,3200,.9);place('winch',5240,3810,1.1);
place('net',1240,3350,.9,1);place('net',1790,3110,1.1);place('net',2180,3010,.85,1);place('net',5470,3815,1.05,0);
place('cairn',3470,1300,1.7);place('cairn',3735,1280,1.3,1);place('cairn',3220,1520,1.35,2);
place('buoy',5430,2630,1.7);place('buoy',5260,2470,1.35);place('cairn',5000,2410,1.35);place('beacon',4260,1140,1.0); 
for(const [x,y,z] of [[3070,1390,1.7],[3110,1350,1.5],[3170,1305,2.1],[3320,1225,1.6],[3370,1200,1.4],[3500,1120,1.8],[3620,1110,1.5],[3700,1020,2.0],[3830,1080,1.7],[4090,1040,1.4],[4420,855,1.5],[4670,840,1.6]])place('bluff',x,y,z,Math.round(x/10)%7);
place('wheel',2860,2470,1.3);place('winch',2893,2476,.85);
place('cairn',3490,1519,1,1);place('cairn',3528,1497,1.35,2);place('cairn',3566,1517,1.65,0);
place('beacon',4260,1179,.85);place('beacon',4290,1162,.95);place('beacon',4324,1178,.87);
place('wheel',2106,3095,1.0);place('bench',5660,3982,1.1);place('booth',5720,3960,.69,3);
// Hand-tied strips and bleached stone continue from the crossroads to the blind.
place('sleeve',3714,1386,.73);place('cairn',3698,1237,.66,1);
place('sleeve',3788,1177,.66);place('cairn',3758,1077,.7,1);
place('net',2358,3088,.75,2);place('bollard',2331,3148,.95);
place('bollard',2301,3760,1.05);place('buoy',2330,3702,1.15);
// Landmark plantings are composed in arcs and clumps. Working approaches stay open;
// around the lighthouse, the thicket is behind the buildings, never over the door.
const beds:number[][]=[
 [1108,3435,1193,3440,8,2], [1418,2990,1587,2984,13,1], [1698,3360,1772,3330,8,2],
 [1774,2966,1872,2918,11,3], [2070,2976,2124,2918,8,3], [2232,2882,2344,2829,16,3],
 [2490,2831,2582,2838,10,3], [2743,2192,2838,2188,7,5], [2930,2189,3022,2190,9,5],
 [3175,2218,3288,2212,9,5], [3423,1443,3480,1460,9,5], [3592,1292,3692,1280,8,4],
 [3821,1160,3928,1154,8,4], [4310,919,4435,901,10,4], [4505,887,4594,854,7,5],
 [4644,1022,4693,1087,8,4], [4779,1334,4856,1403,9,4], [4980,1647,5066,1694,9,2],
 [5061,2488,5133,2507,8,0], [5286,2514,5386,2482,10,0], [5370,2818,5444,2746,9,0],
 [5345,3163,5463,3146,12,2], [5345,3427,5427,3420,10,2], [5508,3687,5619,3671,13,0],
 [5659,3865,5760,3840,10,2], [5167,3970,5224,3995,8,0], [4894,3894,5000,3883,10,0],
 [3746,3983,3897,3952,13,2], [2903,3843,3016,3835,10,2], [2045,3893,2150,3872,12,2]
];
const finished={mission:{finished:true},notes:new Set(['thread'])};
const dry=(x:number,y:number)=>{const ground=terrainAt(x,y,finished);return ground!=='trail'&&ground!=='bridge'&&ground!=='water'&&ground!=='shallow'&&!onPlankedDeck(x,y);};
for(const [ax,ay,bx,by,n,type] of beds){const key=ax+ay;for(let i=0;i<n;i++){
 const t=i/(n-1),wx=Math.round(ax+(bx-ax)*t+(hash(i,key)-.5)*12),wy=Math.round(ay+(by-ay)*t+(hash(i,key,1)-.5)*24+Math.sin(t*5)*9);
 if(!dry(wx,wy))continue;
 const variant=Math.floor(hash(key,i,4)*12),h=hash(i,key,2),kind=type===3?(i%7===1?'roots':i%3===0?'fern':'green'):type>=4&&i%7===2?'stone':(type===0||type===2)&&i%7===2?'palm':'green';
 const size=kind==='roots'?.98+h*.35:kind==='palm'?1.0+h*.31:kind==='stone'?.44+h*.29:type===4?.65+h*.33:.83+h*.43;
 place(kind,wx,wy,size,kind==='palm'?variant%4:type===5&&kind==='green'?3+(variant%3)*4:variant);
}}
// The rock shelf dips down in short successive steps; it is not a ring of generic boulders.
for(const [x,y,n] of [[3116,1730,3],[3318,1678,3],[3456,1245,2],[3656,1573,4],[3658,1263,3],[3990,1144,3],[4375,1034,3],[4644,1046,3],[4909,1625,3],[2845,2423,2],[3168,2186,2]])for(let i=0;i<n;i++){
 const wx=x+i*19,wy=y+i*5+Math.round(hash(x,i)*5);if(dry(wx,wy))place('shelf',wx,wy,.83+hash(x,i,9)*.39,Math.floor(hash(x,i,3)*8));}
// The headland is an exposed limestone edge: named clumps, staggered storm-bent
// trees and silvery grass fill the west-facing runs without walling in the path.
for(const [x,y,kind,size,v] of [
 [3003,1204,'palm',.91,8], [3087,1258,'palm',1.18,7], [3160,1164,'palm',.83,6], [3231,1111,'palm',1.0,12], [3332,1180,'palm',1.28,9],
 [2810,1512,'palm',1.1,10], [2878,1502,'palm',.84,8], [2932,1455,'palm',1.15,13], [3021,1608,'palm',.99,11],
 [2790,1768,'palm',.98,8], [2883,1797,'palm',1.17,6], [2861,1844,'palm',.85,10], [2714,1832,'palm',1.06,9],
 [2710,2023,'palm',.93,7], [2788,2086,'palm',1.24,12], [2603,2043,'palm',.77,10], [2485,2158,'palm',.92,8], [2395,2281,'palm',1.1,11]
] as const){
 if(!dry(x,y)||coastHeight(x,y)<15)continue;
 place(kind,x,y,size,v);for(let n=0;n<9;n++){
  const xx=Math.round(x+(hash(x,n,911)-.5)*103),yy=Math.round(y+(hash(y,n,989)-.5)*57);
  if(!dry(xx,yy)||coastHeight(xx,yy)<8)continue;
  if(n%4===0)place('shelf',xx,yy,.65+hash(n,x)*.50,n+v);
  else place('fern',xx,yy,.61+hash(n,x)*.37,8+(n+v)%8);
 }
}
// A pair of scree fans frame the bare north shoulder visible from the sluice.
// Keep the dry runoff between them open, so it still reads as a way to the ridge.
for(const [x,y,v] of [[3118,2108,12],[3285,2134,9]] as const){
 if(dry(x,y))place('palm',x,y,.83,v);
 for(let j=0;j<8;j++){
  const xx=Math.round(x+(hash(j,x,902)-.5)*73),yy=Math.round(y+(hash(j,y,907)-.32)*44);
  if(!dry(xx,yy))continue;
  if(j<4)place('shelf',xx,yy,.66+hash(j,x,905)*.44,(j+v)%8);
  else place('fern',xx,yy,.56+hash(j,y,905)*.34,8+(j+v)%8);
 }
}
// Brackish reeds stand in drifts perpendicular to the river, never on a bridge.
const reedBeds=[[1995,2594,2040,2681],[2128,2777,2132,2855],[2202,3081,2214,3139],[2386,3064,2491,3081],[2322,3255,2365,3292],
 [1835,3096,1956,3087],[2520,3160,2574,3123],[2766,2659,2836,2584],[2912,2480,3014,2437],[5107,2263,5195,2345],
 [5265,2493,5374,2515],[5320,3822,5379,3843],[5454,4011,5524,4060],[5529,3902,5641,4001]];
for(const [x0,y0,x1,y1] of reedBeds){const seed=x0+y1;for(let i=0;i<11;i++){
 const t=i/10,x=Math.round(x0+(x1-x0)*t+(hash(seed,i,552)-.5)*17),y=Math.round(y0+(y1-y0)*t+(hash(i,seed,554)-.5)*22);
 const floor=terrainAt(x,y,finished),beach=coastHeight(x,y);
 if(floor==='trail'||floor==='bridge'||floor==='water'||onPlankedDeck(x,y)||beach< -22||beach>49)continue;
 place('fern',x,y,.67+hash(seed,i,553)*.51,8+((seed+i*3)%8));
}}
const fixedBuckets=new Map<string,Prop[]>();
const plant=(k:string)=>k==='green'||k==='fern'||k==='palm'||k==='roots';
for(const prop of fixed){if((prop.kind==='green'||prop.kind==='palm')&&(!landAt(prop.x,prop.y)||creekAt(prop.x,prop.y)))continue;const k=Math.floor(prop.x/TILE)+','+Math.floor(prop.y/TILE);if(!fixedBuckets.has(k))fixedBuckets.set(k,[]);fixedBuckets.get(k)!.push(prop);}
const memo=new Map<string,Prop[]>();
function cluster(a:number,b:number){
 const k=a+','+b;let prev=memo.get(k);if(prev)return prev;const props:Prop[]=[...(fixedBuckets.get(k)??[])];
 // Groupings grow from global seeds. A root or leaf belongs to exactly one tile even
 // when its garden falls across a boundary; approach trails never acquire foliage.
 const local:Prop[]=[];for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++)local.push(...fixedBuckets.get(i+','+j)??[]);
 const cover=(x:number,y:number,tall:boolean)=>local.some(p=>{
  const dx=x-p.x,dy=y-p.y;if(plant(p.kind))return dx*dx+dy*dy<(tall?28:11)**2;
  if(p.kind==='house'||p.kind==='tower'||p.kind==='market'||p.kind==='workshop'||p.kind==='saltshed'||p.kind==='booth')return Math.abs(dx)<(tall?65:46)*p.s&&dy<16&&dy>-45*p.s;
  return dx*dx+dy*dy<(tall?45:20)**2;
 });
 const x0=a*TILE,y0=b*TILE;
 for(let gy=Math.floor((y0-57)/111);gy<=Math.floor((y0+TILE+57)/111);gy++)for(let gx=Math.floor((x0-67)/111);gx<=Math.floor((x0+TILE+67)/111);gx++){
  const f=hash(gx,gy,453),mx=(gx+.1+hash(gx,gy,455)*.8)*111,my=(gy+.1+hash(gx,gy,456)*.8)*111;
  const bio=districtAt(mx,my),wet=bio==='mangroves',rock=bio==='ridge'||bio==='lighthouse'||bio==='sluice',tide=bio==='shoal';
  if(f>(wet?.93:rock?.64:tide?.56:.78))continue;
  const amount=wet?9+Math.floor(f*5):rock?5+Math.floor(f*4):4+Math.floor(f*6),v0=Math.floor(hash(gx,gy,450)*12);
  for(let i=0;i<amount;i++){
   const ax=hash(gx,gy,24+i*4),ay=hash(gx,gy,25+i*4),z=hash(gx,gy,26+i*4),h=hash(gx,gy,27+i*4);
   const x=Math.round(mx+(ax-.5)*95),y=Math.round(my+(ax-.5)*21+(ay-.5)*60);
   if(x<x0||x>=x0+TILE||y<y0||y>=y0+TILE||!dry(x,y))continue;
   let kind=wet?(i===0||i===2&&f>.78?'roots':z>.55?'fern':'green'):rock?(i<2&&z>.25?'stone':i===2&&bio==='ridge'&&f>.37?'palm':'green'):(i===0&&z>(tide?.58:.19)?'palm':i===1&&z>.6?'stone':'green');
   if(rock&&i===0&&z>.25)kind='shelf';else if(!wet&&!rock&&i===1&&z<.22)kind='driftwood';
   const tall=kind==='roots'||kind==='palm';if(cover(x,y,tall)||discoveries.some(p=>(p.x-x)**2+(p.y-y)**2<(tall?62:24)**2)||districts.some(p=>(p.x-x)**2+(p.y-y)**2<(tall?80:26)**2))continue;
   let variant=(v0+(i%3)*4)%12;
   if(kind==='palm')variant=rock?6+Math.floor(hash(gx,gy,458)*10):v0%4;
   else if(kind==='fern'&&wet&&z>.78&&coastHeight(x,y)<44)variant=8+(v0+i)%8;
   else if(kind==='green'&&rock)variant=3+4*((i+v0)%3);
   const s=kind==='shelf'?.87+h*.53:kind==='driftwood'?.72+h*.39:kind==='roots'?.83+h*.40:kind==='palm'?.98+h*.40:kind==='stone'?.48+h*.52:kind==='fern'?.81+h*.40:(wet?.70:rock?.55:.70)+h*.50;
   props.push({kind,x,y,v:variant,s});
  }
 }
 props.sort((p,q)=>p.y-q.y);memo.set(k,props);return props;
}
// Authoritative stable anchors for spring contact, hits, falling trunks and their stumps.
// This query enumerates exactly the same props as the camera, with no second random layout.
export function islandPlantsNear(x:number,y:number,r:number){const out:Prop[]=[];
 for(let b=Math.floor((y-r)/TILE);b<=Math.floor((y+r)/TILE);b++)for(let a=Math.floor((x-r)/TILE);a<=Math.floor((x+r)/TILE);a++){
  if(a<0||b<0||a>25||b>19)continue;
  for(const p of cluster(a,b))if(plant(p.kind)&&(p.x-x)**2+(p.y-y)**2<=r*r)out.push(p);
 }return out;
}
// Actor and every scenery sprite share one depth pivot. The original beach
// uses a two-art-pixel allowance at the feet; .72 is this island's projection.
type DepthState={player?:{y:number};buggy?:{y:number;riding?:boolean}};
export const propInFront=(groundY:number,state:DepthState):boolean=>{
 const pivot=state.buggy?.riding?state.buggy.y:state.player?.y;
 return typeof pivot==='number'&&Number.isFinite(pivot)&&groundY>pivot+2/.72;
};
function visibleProps(v:V,state:any){
 const items:Prop[]=[];
 // Fronds can fall sideways and cast long shadows beyond the visible trunk.
 for(let b=Math.floor((v.top-130)/TILE);b<=Math.floor((v.bottom+375)/TILE);b++)
 for(let a=Math.floor((v.left-265)/TILE);a<=Math.floor((v.right+265)/TILE);a++){
  if(a<0||b<0||a>25||b>19)continue;
  for(const p of cluster(a,b)){
   const palmOrRoots=p.kind==='palm'||p.kind==='roots';
   const fall=palmOrRoots?(state?.foliage?.pose?.(p)?.fall??-1):-1;
   const plantWidth=palmOrRoots&&fall>=0&&fall<1?167:p.kind==='palm'&&p.v<4?155:p.kind==='roots'?128:95;
   if(inView(v,p.x,p.y,plantWidth*p.s,(p.kind==='tower'?253:200)*p.s)&&unlocked(p.gate,state))items.push(p);
  }
 }
 const ferryDone=unlocked('lights_out',state),salt=(state?.hud?.branch??state?.mission?.branch)==='salt_steps';
 // The mission renderer owns the single moving ferry, not the static prop atlas.
 if(ferryDone){
  const x=salt?5030:5560,y=salt?4020:3950;
  if(inView(v,x,y,200,160))items.push({kind:'market',x,y,s:1.26,v:2},{kind:'net',x:x+68,y:y+11,s:.9,v:3},{kind:'chair',x:x-48,y:y+24,s:1.15,v:1});
 }
 if(state?.buggy&&inView(v,state.buggy.x,state.buggy.y,118,156))items.push({kind:'buggy',x:state.buggy.x,y:state.buggy.y,s:1,v:0});
 return items.sort((p,q)=>p.y-q.y);
}
function drawStaticProp(c:C,p:Prop,t:number,night:boolean,state:any){
 c.save();c.translate(p.x,p.y);
 if(p.kind==='buggy'){drawIslandBuggy(c,state,false);c.restore();return;}
 c.scale(p.s,p.s/.72);
 if(applyFoliagePose(c,p,state?.foliage)){
  if(p.kind==='landingBoard')fixture(c,'landing-sign',p.v,t,night);
  else if(p.kind==='shelf'||p.kind==='driftwood')drawGroundRelic(c,p.kind,p.v);
  else if(p.kind==='palm'&&p.v<4)drawKordaPalm(c,p,t);
  else if(p.kind==='palm'&&p.v>=6)drawWindTree(c,p.v,t);
  else if(p.kind==='fern'&&p.v>=8)drawCoastalReeds(c,p.v,t);
  else if(p.kind==='roots')drawMangrove(c,p,t);
  else if(p.kind==='fern')drawBrackishPlant(c,p.kind,p.v,t);
  else fixture(c,p.kind,p.v,t,night);
  foliageCutMark(c,p,state?.foliage);
 }
 c.restore();
}
function propShadows(c:C,items:Prop[],state:any,t:number){
 for(const p of items){
  if(p.kind==='buggy'){c.save();c.translate(p.x,p.y);drawIslandBuggyShadow(c,state);c.restore();continue;}
  if(p.kind!=='palm'&&p.kind!=='parasol'&&p.kind!=='roots'&&p.kind!=='fern')continue;
  const shade=state?.foliage?.shadowScale(p)??1;if(shade<=0)continue;
  c.save();c.translate(p.x,p.y);c.scale(p.s,p.s/.72);
  if(p.kind==='palm'&&p.v<4)drawKordaPalmShadow(c,p,t,shade,Math.max(0,Math.min(1,(24-coastHeight(p.x,p.y))/24)));
  else if(p.kind==='roots')drawMangroveShadow(c,p,t,shade,Math.max(0,Math.min(1,(39-coastHeight(p.x,p.y))/40)));
  else{
   c.globalAlpha*=shade;
   if(p.kind==='palm'&&p.v>=6||p.kind==='fern')drawPlantGroundShadow(c,p.kind,p.v);
   else palmShadow(c,p.v,p.kind==='parasol');
  }
  c.restore();
 }
}
// Shared per frame (the runtime passes the same immutable view to both canvases).
// The two layers agree on order, shadow anchors and simulation time; no DOM mirror.
const sortedFrame=new WeakMap<V,Prop[]>();
// Tiny plant-only CPU witness for the head/torso; never read back the world canvas.
// This hint sits over, rather than punching a hole in, the real depth layer.
const cueProbes=new WeakMap<C,{ctx:CanvasRenderingContext2D;at:number;x:number;y:number;shown:boolean}>();
function drawCanopyCue(c:C,items:Prop[],state:any,t:number,night:boolean){
 if(!state.player||state.buggy?.riding||state.hud?.autoRide||state.swim?.swimming)return;
 const {x,y}=state.player,near=items.filter(p=>(p.kind==='palm'||p.kind==='roots')&&p.y>y+2/.72&&p.y-y<154*p.s&&Math.abs(p.x-x)<112*p.s+24);
 let probe=cueProbes.get(c);
 if(!near.length){if(probe)probe.shown=false;return;}
 if(!probe){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=16;canvas.height=18;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
  probe={ctx,at:-Infinity,x,y,shown:false};cueProbes.set(c,probe);
 }
 if(t<probe.at||t-probe.at>=.067||Math.hypot(x-probe.x,y-probe.y)>10){
  const {ctx}=probe;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,16,18);ctx.imageSmoothingEnabled=false;
  const head=state.rollTime>0?y-25:y-43;
  ctx.setTransform(1/2.7,0,0,1/3.4,8-x/2.7,9-head/3.4);
  for(const p of near)drawStaticProp(ctx,p,t,night,state);
  const ink=ctx.getImageData(0,0,16,18).data;let total=0,painted=0;
  for(let j=0;j<18;j++)for(let i=0;i<16;i++){
   if(((i-7.5)/7.6)**2+((j-8.5)/8.8)**2>1)continue;
   total++;painted+=ink[4*(j*16+i)+3]/255;
  }
  probe.shown=painted/total>=(probe.shown ? .37 : .55);probe.at=t;probe.x=x;probe.y=y;
 }
 if(!probe.shown)return;
 const m=c.getTransform(),px=Math.round(x*m.a+y*m.c+m.e),hy=y-(state.rollTime>0?23:39),py=Math.round(x*m.b+hy*m.d+m.f);
 const span=Math.max(9,Math.round(22*m.a)),rise=Math.max(4,Math.round(10*m.d));
 c.save();c.setTransform(1,0,0,1,0,0);
 // Four small squared, two-tone bracket corners. No icon over the face.
 for(const a of [-1,1])for(const b of [-1,1]){
  const q=px+a*span,r=py+b*rise,h=a<0?q:q-3,v=b<0?r:r-2;
  c.fillStyle='#193c36d9';c.fillRect(h-1,r-1,6,3);c.fillRect(q-1,v-1,3,5);
  c.fillStyle='#f6d893e8';c.fillRect(h,r,4,1);c.fillRect(q,v,1,3);
 }
 c.restore();
}
export function drawForegroundProps(c:C,v:V,state:any){
 const items=sortedFrame.get(v)??visibleProps(v,state);sortedFrame.delete(v);
 if(!state||!Number.isFinite(state.buggy?.riding?state.buggy.y:state.player?.y))return;
 const t=Number(v.time??state.time??0),night=unlocked('lighthouse_sled',state);
 c.save();c.imageSmoothingEnabled=false;
 for(const p of items)if(propInFront(p.y,state))drawStaticProp(c,p,t,night,state);
 // Tint only the foreground sprites at dusk; the clear layer never veils the actor/HUD.
 if(night){c.globalCompositeOperation='source-atop';rect(c,unlocked('lights_out',state)?'#263c6130':'#3e446627',v.left,v.top,v.right-v.left,v.bottom-v.top);}
 c.globalCompositeOperation='source-over';drawCanopyCue(c,items,state,t,night);
 c.restore();
}
export function drawWorld(c:C,v:V,state:any,splitDepth=false){
 const t=Number(v.time??state?.time??0);const night=unlocked('lighthouse_sled',state);
 c.save();c.imageSmoothingEnabled=false;
 paintCoast(c,v,t);paintLand(c,v,state);if(state?.surface)drawSurfaceMotion(c,state.surface,t);
 // Painted strips on landing rock and waterline marks; storm shifted the markers onto land.
 if(inView(v,775,3820,180,180))for(let i=0;i<3;i++){c.save();c.translate(713+i*33,3812+i*19);c.scale(.69,.75);fixture(c,'stone',i,t,night);rect(c,'#cd8958',-7,-7,7,2);rect(c,'#efd4a1',-5,-8,4,1);c.restore();}
 if(inView(v,3950,1210,200,120)){line(c,'#eee4c28c',2,[[3850,1215],[3850,1290],[4050,1290],[4050,1215]]);line(c,'#eee4c28c',2,[[3910,1215],[3910,1255],[3990,1255],[3990,1215]]);}
 // The emergency ladder has an actual latch and counterweight on opposite sides.
 if(inView(v,2080,3090)){const x=2080,y=3090;line(c,'#534e39',5,[[x-32,y-17],[x+10,y+6]]);line(c,'#534e39',5,[[x-38,y-4],[x+4,y+19]]);for(let n=0;n<6;n++)line(c,'#dbbc87',3,[[x-32+n*7,y-17+n*4],[x-38+n*7,y-4+n*4]]);}
 if(inView(v,5010,2400)){for(let i=0;i<7;i++){const a=i/6*Math.PI-2.85;oval(c,'#9b9d81',5010+Math.cos(a)*25,2400+Math.sin(a)*16,5.5,4);}oval(c,'#7cb4a7',5010,2402,13,6);oval(c,'#b3d5bd',5010,2402,6+(t%1)*3,1.4);}
 drawSideTrips(c,v,state,t);
 // Two distant breakwaters visibly mark the two possible approaches.
 if(inView(v,5065,4034,100,120))for(let i=10;i>=0;i--){const x=5020+i*10;c.save();c.translate(x,4071-i*4+hash(i,8)*4);c.scale(.9+hash(i,3)*.35,.95);fixture(c,'stone',i%4,t,night);c.restore();}
 const items=visibleProps(v,state),ferryDone=unlocked('lights_out',state);
 if(splitDepth)sortedFrame.set(v,items);
 // Contacts and all cast shadows stay on the ground, regardless of who draws in front.
 if(state?.player&&(!state.mission||!missionEpisode(state.mission)))drawPortActorShadow(c,state);
 propShadows(c,items,state,t);
 for(const p of items)if(!splitDepth||!state||!propInFront(p.y,state))drawStaticProp(c,p,t,night,state);
 state?.foliage?.drawDebris(c,v);
 // Light belongs to the world, not a floating HUD panel.
 const lampY=TOWER.y-TOWER.lens*TOWER.scale/.72;
 if(!ferryDone&&!state?.hud?.oldLightOff&&inView(v,TOWER.x,lampY,880,500)){
 c.save();c.translate(TOWER.x,lampY);c.rotate(t*.36);const g=c.createLinearGradient(0,0,690,0);
 g.addColorStop(0,night?'#fff5b278':'#fff4bf54');g.addColorStop(1,'#fff6b100');c.fillStyle=g;path(c,[[0,0],[690,-68],[690,68]],true);c.fill();c.restore();}
 if(night)rect(c,ferryDone?'#263c6130':'#3e446627',v.left,v.top,v.right-v.left,v.bottom-v.top);
 for(const d of discoveries)if(inView(v,d.x,d.y)&&unlocked(d.gate,state)&&!state?.notes?.has(d.id)){
 const a=state&&fieldVisual(state,d);
 if(a){for(let i=0;i<a.points.length;i++){const p=a.points[i],hot=i===a.active;const r=hot?13+1.3*Math.sin(t*4):8;oval(c,hot?'#fff0a46b':'#173e493b',p.x,p.y,r,r*.75);
 line(c,hot?'#835e2d':'#4c675b',2,[[p.x-4,p.y],[p.x,p.y-4],[p.x+4,p.y],[p.x,p.y+4],[p.x-4,p.y]]);
 if(hot){c.save();c.font='bold 12px system-ui';c.textAlign='center';c.strokeStyle='#334a46';c.lineWidth=3;const cue=a.hint||p.label;c.strokeText(cue,p.x,p.y-18);c.fillStyle='#fff0c8';c.fillText(cue,p.x,p.y-18);c.restore();}
 }}else{c.save();c.translate(d.x+13,d.y-32);line(c,'#805f3b',2,[[-4,0],[0,-5],[4,0],[0,5],[-4,0]]);rect(c,'#fff1c8',-1,-1,2,2);c.restore();}
 }
 c.restore();
}
export {drawMap} from './korda-map';
export {fieldNoteHint,stepFieldNotes,fieldNoteEntries,FIELD_NOTE_COUNT} from './world-fieldnotes.mjs';
