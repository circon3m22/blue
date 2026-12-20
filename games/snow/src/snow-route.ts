import {keeperPack} from './snow-keeper-trail';
export type RoutePoint = {x:number;y:number};
export const LEGACY_X=6300;
export const INTRO_START={x:156,y:1285};
export const LOG={x:3740,y:1086,halfWidth:191,halfDepth:13};

// Distances along the switchbacks drive the weather and the lessons.
export const BOUGH={x:2640,y:1050,radius:103};
export const BROOK={x:1320,y:1700};
export const TARN={x:5010,y:1330};
const course=[
  [156,1285,119],[420,1230,132],[558,1265,142],[680,1380,175],
  [740,1540,152],[850,1650,184],[990,1695,186],[1170,1700,175],[1470,1700,156],
  [1630,1650,177],[1790,1520,153],[2010,1440,122],[2120,1320,124],
  [2100,1210,133],[1930,1070,141],[1890,989,134],[1930,900,143],
  [2070,799,140],[2260,703,143],[2420,685,154],[2570,747,126],
  [2640,872,133],[2640,1190,135],[2720,1320,158],[2880,1380,167],
  [3010,1500,143],[3160,1580,153],[3370,1560,161],[3600,1450,166],
  [3740,1320,183],[3740,1150,172],[3740,940,178],[3740,790,202],
  [3820,647,165],[4010,536,151],[4150,562,146],[4260,690,152],
  [4320,925,127],[4470,1090,145],[4590,1300,155],[4780,1490,172],
  [4950,1560,153],[5150,1540,167],[5370,1430,143],[5526,1200,152],
  [5660,1130,136],[5840,1110,150],[5950,1000,164],[5980,833,158],
  [6120,673,173],[6340,610,140],[6550,648,160],[6750,850,132],
  [6930,960,152],[7090,940,145],[7320,760,175],[7530,692,198],
  [7680,660,190],[7788,622,180],[7788,579,170],[7788,510,152],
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
export const GORGE_ENTRY=routeAtMarker(LOG.x,1320);
export const GORGE_EXIT=routeAtMarker(LOG.x,790);
export const SHELF_START=routeAtMarker(7530,692);
function routeAtMarker(x:number,y:number){
  return segments.find(s=>s.a.x===x&&s.a.y===y)!.start;
}

export const BANK_REACH=470;
const BUCKET=192,reach=BANK_REACH;
const buckets=new Map<number,typeof segments>();
for(const s of segments){
  for(let i=Math.floor((Math.min(s.a.x,s.b.x)-reach)/BUCKET);i<=Math.floor((Math.max(s.a.x,s.b.x)+reach)/BUCKET);i++){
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

// Ice, exposed water and soft banks share their contours with the renderer.
export function streamX(y:number){
  const u=y-BROOK.y;
  return BROOK.x+Math.sin(u*.016)*37+Math.sin(u*.034)*9+u*.14;
}
export function streamWidth(y:number){
  return 19*ease(1220,1450,y)*ease(2130,1890,y)*(1+.22*Math.sin(y*.037));
}
export function inStream(x:number,y:number){
  return x>1120&&x<1540&&Math.abs(x-streamX(y))<streamWidth(y);
}
export function lakeIce(x:number,y:number){
  if(Math.abs(x-TARN.x)>510||Math.abs(y-TARN.y)>352)return 0;
  const u=(x-TARN.x+.22*(y-TARN.y))/378,v=(y-TARN.y)/272;
  return 1-ease(.67,1.16,u*u+v*v+.075*Math.sin(x*.027+y*.014)+.06*Math.sin(y*.042));
}
export function forestSnow(x:number,y:number){
  const route=routeAt(x,y);
  const packed=(1-ease(TRAIL_END-16,TRAIL_END+52,route.along))*(1-ease(18,50,route.distance));
  const windRidges=(1+Math.sin(x*.019+y*.012+Math.sin(y*.025)*1.7))*.5;
  const drifts=(1+Math.sin(x*.007-y*.019+Math.sin(x*.011)*1.9))*.5;
  const hollow=(1+Math.cos(x*.004+y*.014-Math.sin(y*.011)*2.1))*.5;
  const gorge=(1-ease(88,276,Math.abs(x-LOG.x)))*ease(745,900,y)*(1-ease(1230,1440,y));
  const natural=15+windRidges*windRidges*22+drifts*drifts*24+hollow*12;
  const lee=ease(27,107,route.distance)*(1-ease(130,234,route.distance));
  const track=1-ease(13,54+9*windRidges,route.distance);
  const bank=lee*(6+24*drifts*hollow);
  const depth=(natural+bank)*(1-gorge*.28)*(1-track*.62);
  const surface=depth*(1-packed)+packed*1.3;
  const oldTrack=keeperPack(x,y);
  const snow=surface+(Math.min(4,surface)-surface)*oldTrack*.94;
  const stream=x>1120&&x<1540&&y>1220&&y<2130?
    (1-ease(0,49,Math.abs(x-streamX(y))-streamWidth(y)))*ease(0,8,streamWidth(y)):0;
  return snow*(1-.98*stream)*(1-.96*lakeIce(x,y));
}
