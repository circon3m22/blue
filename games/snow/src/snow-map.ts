import {snowRandom} from './snow-random';
import {EAST_WORLD_EDGE,RIVER_Y,SKI_START,SKI_LENGTH,creekCenter,riverEdge,riverFarBank,skiApproachY,slopeProps,nearFallLine} from './snow-ski-course';
import {GORGE_SLOPE} from './gorge-avalanche';
import type { ForestDetail, TreeKind } from './alpine-props';
import { WorldCollisionIndex } from '../go/app/world-collision-index.ts';

import {keeperPack} from './snow-keeper-trail';
import {BOUGH, lakeIce, streamWidth, streamX, LEGACY_X, LOG, TRAIL_END, ROUTE_LENGTH, routeAt, routePoint, ease} from './snow-route';

export const PASS_HEIGHT=2180;
export const WORLD={x:0,y:0,w:EAST_WORLD_EDGE,h:RIVER_Y+3820};
export const HUT = { x: LEGACY_X+1488, y: 552, front: 552, w: 324, d: 198, doorHalf: 43 };
export const CABIN_WINDOWS={left:-102,right:102,y:-76};
export const CABIN_CHIMNEY={x:118,y:-336};
export const CABIN_WALL_HEIGHT=108;
export const SPAWN = { x: LEGACY_X+1280, y: 590 };
export type Point = { x: number; y: number };
export type Prop = Point & { kind: TreeKind|'rock'|'wall'|'log'|'lamp'|'wind'|'rowan'|'thicket'|ForestDetail; variant: number; scale: number };

export function deepWoods(x:number){
  return ease(615,2630,x)*(1-ease(3430,4330,x));
}
function cliffY(x:number){
  const u=x-LEGACY_X;
  const legacy=340+48*Math.sin((u-1200)/210)-25*Math.cos(u/119)+18*Math.sin(u/67);
  const ledge=1020-480*ease(2910,3650,x)+42*Math.sin(x/340)+23*Math.sin(x/137);
  return ledge+(legacy-ledge)*ease(5660,LEGACY_X,x);
}
export function ridgeY(x:number){
  return cliffY(x)-660*deepWoods(x);
}
export function inShelter(x: number, y: number) {
  return Math.abs(x - HUT.x) < HUT.w / 2 && y <= HUT.y && y >= HUT.y - HUT.d;
}
export function inShelterForest(x:number,y:number,r=0){
  return ((x-HUT.x+40)/(610-r))**2+((y-HUT.y-129)/(402-r))**2<=1;
}

export const SKIS={x:HUT.x+131,y:HUT.y+49};
export const WIND = { x: LEGACY_X+720, y: 488 };
export const CABIN_FURNITURE=[
  {layer:'bed',x:HUT.x-111,y:HUT.y-78,w:65,d:100},
  {layer:'stove',x:HUT.x-40,y:HUT.y-149,w:44,d:36},
  {layer:'desk',x:HUT.x+77,y:HUT.y-146,w:106,d:40},
  {layer:'woodbox',x:HUT.x-113,y:HUT.y-158,w:56,d:31},
  {layer:'cupboard',x:HUT.x+137,y:HUT.y-77,w:35,d:43},
  {layer:'chair',x:HUT.x+89,y:HUT.y-63,w:31,d:29},
  {layer:'coat-rack',x:HUT.x-65,y:HUT.y-18,w:48,d:13},
] as const;
const desk=CABIN_FURNITURE[2];
export const LOGBOOK={x:desk.x+4,y:desk.y+5};
const openTrails: Point[][] = [
  [[100,690],[330,630],[505,565],[720,515],[870,475],[1060,472],[1185,505],[1280,590],[1410,605],[1488,578],[1488,520]],
  [[1280,590],[1320,735],[1280,837],[1100,936],[990,1080],[1010,1230],[1170,1350],[1230,1550],[1210,1740]],
  [[1410,605],[1710,615],[1920,670],[2120,615],[2330,560],[2590,582],[2780,555],[2940,603]],
  [[990,1080],[776,1210],[665,1290],[405,1315],[235,1440]],
  [[1710,615],[1770,830],[1880,978],[2080,1060],[2160,1240],[2310,1400],[2500,1570]]
].map(line => line.map(([x, y]) => ({x:x+LEGACY_X, y})));

openTrails.push(Array.from({length:25},(_,i)=>{
  const x=HUT.x+60+(SKI_START.x-HUT.x-60)*i/24;
  return {x,y:skiApproachY(x)};
}));
export function trailDistance(x: number, y: number) {
  let closest = Infinity;
  for (const trail of openTrails) {
    if(x<trail[0].x-340&&trail===openTrails.at(-1))continue;
    for (let i=1; i<trail.length; i++) {
      const a=trail[i-1], b=trail[i], dx=b.x-a.x, dy=b.y-a.y;
      const t=Math.max(0, Math.min(1, ((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));
      const ex=x-a.x-t*dx, ey=y-a.y-t*dy;
      closest=Math.min(closest,ex*ex+ey*ey);
    }
  }
  return Math.sqrt(closest);
}

const INTRO_START_LIMIT=620;

function scatter() {
  const rand=snowRandom(98394);
  const cellSize=104;
  const cells=new Map<string,Prop[]>();
  const items:Prop[]=[];
  const giants:{x:number;y:number;scale:number}[]=[];
  const place=(kind:Prop['kind'],x:number,y:number,scale=1,variant=0)=>{
    const point={kind,x,y,variant,scale};
    items.push(point);
    const key=Math.floor(x/cellSize)+'/'+Math.floor(y/cellSize);
    const cell=cells.get(key);
    if(cell)cell.push(point);
    else cells.set(key,[point]);
  };
  const spaced=(x:number,y:number,radius:number)=>{
    const col=Math.floor(x/cellSize),row=Math.floor(y/cellSize);
    for(let b=row-1;b<=row+1;b++)for(let a=col-1;a<=col+1;a++){
      const cell=cells.get(a+'/'+b);
      if(!cell)continue;
      for(const point of cell){
        const spacing=point.kind==='wall'?radius+40:radius;
        if((point.x-x)**2+(point.y-y)**2<spacing**2)return false;
      }
    }
    return true;
  };

  function placeTree(kind:'fir'|'tree',x:number,y:number,scale:number,variant:number,oldGrowth:boolean,largeScale=scale){
    if(oldGrowth){
      const route=routePoint(routeAt(x,y).along);
      const foreground=y-route.y;
      // From this camera, a foreground crown can cover the route even when
      // its trunk is well outside it. Let shorter trees fill those gaps.
      const clearView=foreground<-116||foreground>880*largeScale+100;
      const separated=clearView&&giants.every(other=>{
        const gap=(largeScale+other.scale)/2;
        return ((x-other.x)/(171*gap))**2+((y-other.y)/(151*gap))**2>=1;
      });
      if(separated){
        giants.push({x,y,scale:largeScale});
        place(kind==='fir'?'tallFir':'tallTree',x,y,largeScale,variant);
        return;
      }
    }
    place(kind,x,y,scale,variant);
  }

  place('wind',WIND.x,WIND.y,1);
  place('rowan',WIND.x-104,WIND.y-46,.84);
  for(const side of [-1,1])place('lamp',HUT.x+side*191,HUT.front+25,1,side<0?0:1);
  place('wall',LOG.x-250,1320,1.10,1);
  place('wall',GORGE_SLOPE.x,GORGE_SLOPE.y,GORGE_SLOPE.scale,4);
  place('wall',LOG.x-288,1141,1.23,2);
  place('wall',LOG.x+338,1062,1.13,5);
  place('wall',LOG.x-226,961,1.13,0);
  place('wall',LOG.x+252,821,.94,7);
  place('wall',LOG.x-367,879,.99,3);
  place('log',LOG.x,LOG.y,1,0);

  function plant(x:number,y:number,density:number){
    x=Math.round(x);y=Math.round(y);
    if(x<34||x>WORLD.w-32||y<ridgeY(x)+25||y>PASS_HEIGHT-40)return;
    const type=rand();
    const canyon=(1-ease(136,233,Math.abs(x-LOG.x)))*ease(LOG.y-218,LOG.y-165,y)*(1-ease(LOG.y+172,LOG.y+216,y));
    const hollow=canyon>.92||canyon>.03&&rand()<canyon;
    const kind:Prop['kind']=hollow?(type<.55?'grass':'shrub'):
      type<.075?'rock':type<.18?'shrub':type<.216?'stump':type<.365?'tree':'fir';
    const tree=kind==='fir'||kind==='tree';
    const start=x<INTRO_START_LIMIT?routeAt(x,y):null;
    if(start&&start.along<=TRAIL_END+30&&start.distance<(tree?59:30))return;
    if(kind==='rock'&&start&&start.along<=TRAIL_END+30&&start.distance<48)return;
    if((tree||kind==='rock')&&y>=SKI_START.y-28&&
      (nearFallLine(x,y)||(Math.abs(x-SKI_START.x)<124&&y<SKI_START.y+299)))return;
    if(x>HUT.x+135){
      const offset=Math.abs(y-skiApproachY(x));
      if(offset<(kind==='rock'?57:tree?47:23))return;
    }
    const hutX=x-HUT.x,hutY=y-HUT.y;
    if(Math.abs(hutX)<HUT.w/2+54&&hutY>-HUT.d-17&&hutY<104)return;
    if(tree&&Math.abs(hutX)<230&&hutY>-HUT.d-90&&hutY<324)return;
    if((hutX/105)**2+((hutY-90)/104)**2<1&&(tree||kind==='rock'))return;
    if(!spaced(x,y,tree?43:kind==='rock'?49:28))return;
    const scale=tree?.68+rand()*.52:density<.35?.56+rand()*.44:.61+rand()*.47;
    const variant=Math.floor(rand()*(kind==='shrub'?5:kind==='grass'||kind==='stump'?3:9));
    if(tree){
      const oldGrowth=((Math.imul(x,89)^Math.imul(y,213))&255)<deepWoods(x)*126;
      placeTree(kind,x,y,scale,variant,oldGrowth,Math.min(1.13,scale+.13));
    }
    else place(kind,x,y,scale,variant);
  }

  // The canopy grows in separate groves, independently of the course.
  for(let col=0;col*cellSize<WORLD.w;col++)for(let row=0;row*cellSize<PASS_HEIGHT;row++){
    const x=(col+.06+rand()*.88)*cellSize,y=(row+.06+rand()*.88)*cellSize;
    if(y<cliffY(x)+10)continue;
    const grove=.54+.22*Math.sin(x*.009+y*.012)+.19*Math.sin(y*.021-x*.012)+.10*Math.cos(x*.021+y*.005);
    if(rand()>grove)continue;
    plant(x,y,grove);
    if(grove>.61&&rand()<.48){
      const theta=rand()*Math.PI*2,offset=49+rand()*22;
      plant(x+Math.cos(theta)*offset,y+Math.sin(theta)*offset,grove);
    }
  }

  // The hillside extends behind the route as the forest closes in.
  const woods=snowRandom(56239);
  for(let col=6;col<40;col++)for(let row=1;row<=12;row++){
    const x=(col+woods())*104,y=(row+woods())*114,weight=deepWoods(x);
    if(weight<.13||y<ridgeY(x)+30||y>cliffY(x)+18||!spaced(x,y,52)||woods()>.46+weight*.39)continue;
    const fir=woods()>.26;
    const scale=.69+woods()*.32,variant=Math.floor(woods()*9);
    const tall=woods()<weight*.61;
    placeTree(fir?'fir':'tree',x,y,scale,variant,tall);
  }
  for(const [kind,x,y,scale,variant] of [
    ['fir',1656,1126,1.12,3],['tree',2100,1230,1.07,0],['fir',2445,1228,1.15,1],
    ['tree',2713,1276,1.06,2],['fir',3050,1208,1.14,0],['tree',3250,1260,1.12,1],
    ['fir',3438,1261,1.03,2],
  ] as const){
    if(spaced(x,y,48))placeTree(kind,x,y,scale*.86,variant,true,scale);
  }

  // Exposed boulders form a few small slides and outcrops in the woods.
  for(const [x,y,scale,variant] of [
    [354,1387,.81,4],[1012,1371,1.07,0],[1199,1108,.72,8],[1822,1519,1.04,3],
    [2273,1278,.91,6],[2726,1422,.84,2],[2765,1488,.69,4],[2912,1532,.80,7],
    [3359,1551,1.02,8],[3526,1228,.89,2],[3886,1166,.83,6],[3995,1137,.83,1],
    [4117,853,1.11,7],[4436,946,1.03,5],[4819,696,.88,2],[5275,950,.84,4],
    [5811,673,1.13,6],[6354,985,.87,0],[7207,676,.65,3],[7354,888,1.07,7],
    [7506,572,.80,5],[8017,728,.73,0],[7987,701,.59,4],[8201,478,.94,8],
  ]){
    if(spaced(x,y,44))place('rock',x,y,scale,variant);
  }
  place('stump',224,1338,.78,0);
  place('grass',355,1252,.74,0);
  place('grass',411,1310,.91,1);
  place('grass',492,1223,.78,0);
  place('stump',660,1210,1.06,1);
  place('grass',741,1354,.82,2);
  place('grass',1176,1223,.82,0);
  place('stump',1371,1283,.73,2);
  place('grass',1522,1274,.89,2);
  place('stump',1927,1487,1.06,0);
  place('grass',2246,1380,.96,1);
  place('grass',2491,1458,.87,0);
  place('stump',2784,1513,.92,1);
  place('grass',3548,1433,.92,1);
  place('grass',3609,1410,.74,2);
  place('grass',LOG.x-45,1264,.94,2);
  place('stump',LOG.x+67,1155,.94,2);
  place('grass',LOG.x-51,1007,.79,1);
  place('grass',LOG.x+55,756,.80,0);
  place('grass',4583,830,.73,0);
  place('stump',4925,731,1.02,0);
  place('grass',5488,739,.94,2);
  place('stump',5763,793,1.08,2);
  place('grass',6240,818,.91,1);
  place('grass',7139,713,.87,2);
  place('grass',7496,757,.82,1);
  place('grass',7654,616,.86,1);
  place('stump',HUT.x+189,HUT.front+154,.94,1);
  for(const p of slopeProps()){
    if(spaced(p.x,p.y,51))place(p.kind,p.x,p.y,p.scale,p.variant);
  }
  for(let i=0;i<44;i++){
    const x=SKI_START.x-1020+i*52+(rand()-.5)*34;
    const y=riverFarBank(x)+48+rand()*70;
    const kind=i%5===0?'rock':i%3===0?'tree':'fir';
    place(kind,x,y,.54+rand()*.83,i%4);
  }
  // Small plants grow in related patches. This pass never changes the
  // random stream or collisions of the main forest and ski course.
  const flora=snowRandom(71231);
  const scatterPatch=(x:number,y:number,alpine:boolean)=>{
    if(y<ridgeY(x)+12||y>riverEdge(x)-80)return;
    const type=flora(),kind=type<.21?0:type<.41?1:type<.58?2:type<.72?3:type<.88?4:5;
    const count=1+Math.floor(flora()*3.2);
    for(let n=0;n<count;n++){
      const dx=Math.round(x+(n?flora()-.5:0)*98),dy=Math.round(y+(n?flora()-.5:0)*73);
      if(Math.abs(dx-HUT.x)<212&&dy>HUT.y-HUT.d-60&&dy<HUT.y+124)continue;
      if(dy<ridgeY(dx)+14||dy>riverEdge(dx)-68||!spaced(dx,dy,n?19:28))continue;
      if(alpine&&Math.abs(dy-creekCenter(dx))<55)continue;
      const start=Math.abs(dx-SKI_START.x)<95&&Math.abs(dy-SKI_START.y)<210;
      const lane=start||(alpine?nearFallLine(dx,dy):
        dx>HUT.x?Math.abs(dy-skiApproachY(dx))<36:routeAt(dx,dy).distance<30);
      let v=n&&flora()<.54?2:kind;
      if(lane)v=2;
      const scale=(.65+flora()*.51)*(n?.72:1)*(lane?.61:1);
      place('thicket',dx,dy,scale,v+6*Math.floor(flora()*4));
    }
  };
  // The red fruit marks the turn downhill without a gate across the pass.
  place('thicket',SKI_START.x-86,SKI_START.y-26,1.31,7);
  place('thicket',SKI_START.x+103,SKI_START.y+41,1.21,13);
  for(let i=0;i<ROUTE_LENGTH;i+=27+flora()*36){
    const p=routePoint(i),offset=(flora()<.5?-1:1)*(50+flora()*175);
    scatterPatch(p.x-p.uy*offset,p.y+p.ux*offset,false);
  }
  for(let i=0;i<365;i++){
    const x=HUT.x-1060+flora()*(SKI_START.x-HUT.x+1130);
    scatterPatch(x,skiApproachY(x)+(flora()-.5)*675,false);
  }
  for(let distance=0;distance<SKI_LENGTH-70;distance+=33+flora()*38){
    for(const side of [-1,1]){
      const x=SKI_START.x+side*(91+flora()*354)+Math.sin(distance/467)*70;
      scatterPatch(x,SKI_START.y+distance+flora()*46,true);
    }
  }
  // Keep the instrument visible from the path, even behind opaque crowns.
  // Basalt ribs above the tarn and the horseshoe bend. Separate from
  // the random scatter so the downhill ski course keeps its original seed.
  for(const [x,y,size] of [[1690,1110,.91],[1800,1270,1.16],[1880,1280,.77],
    [2290,1110,1.2],[2380,1050,.82],[2870,1030,.87],[3070,1255,1.1],
    [3240,1310,.9],[4090,893,.93],[4580,964,1.16],[4710,1000,.83],
    [5350,965,.92],[5700,901,1.24],[6440,846,1.04],[6610,1010,.77]]){
    place('wall',x,y,size,(x+y)%7);
  }
  return items.filter(p=>{
    if(p.x>7900&&p.x<SKI_START.x&&p.y<1170&&(p.kind==='tree'||p.kind==='fir')){
      const front=p.y-skiApproachY(p.x);
      if(front>0&&front<205*p.scale)return false;
    }
    if(p.x<7540&&p.y<2300&&p.kind!=='log'&&p.kind!=='lamp'&&p.kind!=='wind'){
      const {x,y,kind}=p,tree=kind==='fir'||kind==='tree'||kind==='tallFir'||kind==='tallTree';
      if(lakeIce(x,y)>.04||streamWidth(y)>0&&Math.abs(x-streamX(y))<streamWidth(y)+18)return false;
      if(Math.abs(x-BOUGH.x)<164&&Math.abs(y-BOUGH.y)<120&&kind!=='thicket')return false;
      const trail=routeAt(x,y);
      const solid=tree||kind==='rock'||kind==='wall'||kind==='rowan';
      if(solid&&(keeperPack(x,y)>.06||trail.distance<(kind==='wall'?97:kind==='rock'?68:47)))return false;
      if(tree){
        // Check the whole projected crown against both legs of a hairpin,
        // even when the nearest section runs behind a different ridge.
        const tall=kind==='tallFir'||kind==='tallTree';
        const height=(tall?740:248)*p.scale;
        for(let h=32;h<height;h+=38){
          if(routeAt(x,y-h).distance<(tall?100:64)*p.scale*(1-.46*h/height))return false;
        }
      }
    }
    const dx=p.x-WIND.x,dy=p.y-WIND.y;
    if(p.kind==='thicket'&&Math.abs(dx)<87&&Math.abs(dy)<80)return false;
    return !((p.kind==='fir'||p.kind==='tree')&&dx>-90&&dx<165&&dy>-18&&dy<280);
  });
}
export const props=scatter();
const skiContacts=new Map<number,Prop[]>();
const SKI_CONTACT_CELL=136;
const skiKey=(col:number,row:number)=>row*256+col;
for(const p of props){
  if(p.kind!=='rock'&&p.kind!=='shrub'&&p.kind!=='tree'&&p.kind!=='fir'&&p.kind!=='log')continue;
  const key=skiKey(Math.floor(p.x/SKI_CONTACT_CELL),Math.floor(p.y/SKI_CONTACT_CELL));
  const cell=skiContacts.get(key);
  if(cell)cell.push(p);else skiContacts.set(key,[p]);
}
export function nearbySkiProps(x:number,y:number){
  const col=Math.floor(x/SKI_CONTACT_CELL),row=Math.floor(y/SKI_CONTACT_CELL),found:Prop[]=[];
  for(let j=row-1;j<=row+1;j++)for(let i=col-1;i<=col+1;i++){
    const cell=skiContacts.get(skiKey(i,j));
    if(cell)found.push(...cell);
  }
  return found;
}

const exteriorHalf=HUT.w/2, north=HUT.y-HUT.d, west=HUT.x-exteriorHalf;
const solids=[
  {x:west,y:north,w:HUT.w,h:6},
  {x:west,y:north,w:6,h:HUT.d},
  {x:west+HUT.w-6,y:north,w:6,h:HUT.d},
  {x:west,y:HUT.y-4,w:exteriorHalf-HUT.doorHalf,h:8},
  {x:HUT.x+HUT.doorHalf,y:HUT.y-4,w:exteriorHalf-HUT.doorHalf,h:8},
  ...CABIN_FURNITURE.map(({x,y,w,d})=>({x:x-w/2,y:y-d/2,w,h:d}))
];
const collisionProps=new Map<number,Prop>();
for(const prop of props){
  if(prop.kind==='thicket'||prop.kind==='shrub'||prop.kind==='log'||prop.kind==='grass'||prop.kind==='stump'||prop.kind==='cairn')continue;
  if(prop.kind==='rock'&&prop.scale<.85)continue;
  const r=prop.scale*(prop.kind==='wall'?33:prop.kind==='rock'?36:prop.kind==='lamp'?5:prop.kind==='rowan'?6:prop.kind==='tallFir'||prop.kind==='tallTree'?12:8);
  const h=prop.scale*(prop.kind==='wall'?23:prop.kind==='rock'?18:6);
  collisionProps.set(solids.length,prop);
  solids.push({x:prop.x-r,y:prop.y-h,w:r*2,h:h*1.5});
}
const collision=new WorldCollisionIndex([],solids);
export function canStand(x:number,y:number,r:number,felled?:Set<Prop>){
  if(!Number.isFinite(x+y+r)||r<0||x<r||x>WORLD.w-r||y>riverEdge(x)-r||(!inShelter(x,y)&&y<ridgeY(x)+r))return false;
  const cell=collision.at(x,y);
  if(!cell)return true;
  return !cell.solids.some(({rect:s,index})=>{
    if(felled?.has(collisionProps.get(index)!))return false;
    const dx=x-Math.max(s.x,Math.min(x,s.x+s.w));
    const dy=y-Math.max(s.y,Math.min(y,s.y+s.h));
    return dx*dx+dy*dy < r*r-1e-7;
  });
}
