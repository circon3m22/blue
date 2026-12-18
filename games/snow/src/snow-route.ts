import {keeperPack} from './snow-keeper-trail';
export type RoutePoint = {x:number;y:number};
export const LEGACY_X=6300;
export const INTRO_START={x:156,y:1285};
export const LOG={x:3740,y:1086,halfWidth:191,halfDepth:13};

const course=[
  [156,1285,119],[510,1275,178],[940,1290,232],[1300,1234,250],[1660,1325,246],
  [2040,1420,268],[2460,1408,266],[2840,1440,282],[3210,1430,260],[3625,1380,212],
  [3740,1320,183],[3740,1150,172],[3740,940,178],[3740,790,202],
  [4010,745,230],[4350,750,250],[4720,840,265],[5150,805,254],[5560,745,245],
  [6020,755,250],[6450,795,255],[6810,731,262],[7210,746,277],[7530,692,298],
  [7680,660,299],[7788,622,280],[7788,579,270],[7788,510,252],
] as const;
export const ROUTE=course.map(([x,y,width])=>({x,y,width}));
const segments=ROUTE.slice(1).map((b,i)=>{
  const a=ROUTE[i],dx=b.x-a.x,dy=b.y-a.y;
  return {a,b,dx,dy,length:Math.hypot(dx,dy),start:0};
});
let length=0;
for(const segment of segments){segment.start=length;length+=segment.length;}
export const ROUTE_LENGTH=length;
export const TRAIL_END=segments[0].length;
export const GORGE_ENTRY=segments[10].start;
export const GORGE_EXIT=segments[13].start;
export const SHELF_START=segments[23].start;

export const BANK_REACH=470;
const BUCKET=192,reach=BANK_REACH;
const buckets=new Map<number,typeof segments>();
for(const s of segments){
  for(let i=Math.floor((s.a.x-reach)/BUCKET);i<=Math.floor((s.b.x+reach)/BUCKET);i++){
    const current=buckets.get(i);
    if(current)current.push(s);else buckets.set(i,[s]);
  }
}
export const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n));
export function ease(lo:number,hi:number,n:number){
  const t=clamp((n-lo)/(hi-lo),0,1);
  return t*t*(3-2*t);
}

export function routeAt(x:number,y:number){
  const candidates=buckets.get(Math.floor(x/BUCKET));
  let best=Infinity,along=0,width=0;
  if(candidates)for(const {a,b,dx,dy,length,start} of candidates){
    const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(length*length),0,1);
    const ex=x-a.x-dx*t,ey=y-a.y-dy*t;
    const distance=ex*ex+ey*ey;
    if(distance<best){
      best=distance;
      width=a.width+(b.width-a.width)*t;
      along=start+length*t;
    }
  }
  return {distance:Math.sqrt(best),along,width};
}

export function routePoint(along:number){
  const s=segments.find(v=>along<=v.start+v.length)??segments[segments.length-1];
  const t=clamp((along-s.start)/s.length,0,1);
  return {x:s.a.x+s.dx*t,y:s.a.y+s.dy*t,width:s.a.width+(s.b.width-s.a.width)*t,
    ux:s.dx/s.length,uy:s.dy/s.length};
}

export function forestSnow(x:number,y:number){
  let packed=0;
  if(x<=ROUTE[1].x+104){
    const route=routeAt(x,y);
    packed=(1-ease(TRAIL_END-16,TRAIL_END+52,route.along))*(1-ease(18,50,route.distance));
  }
  const windRidges=(1+Math.sin(x*.019+y*.012+Math.sin(y*.025)*1.7))*.5;
  const drifts=(1+Math.sin(x*.007-y*.019+Math.sin(x*.011)*1.9))*.5;
  const hollow=(1+Math.cos(x*.004+y*.014-Math.sin(y*.011)*2.1))*.5;
  const gorge=(1-ease(88,276,Math.abs(x-LOG.x)))*ease(745,900,y)*(1-ease(1230,1440,y));
  const natural=15+windRidges*windRidges*22+drifts*drifts*24+hollow*12;
  const depth=natural*(1-gorge*.28);
  const oldTrack=keeperPack(x,y);
  const surface=depth*(1-packed)+packed*1.3;
  return surface+(Math.min(8,surface)-surface)*oldTrack*.86;
}
