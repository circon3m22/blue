// A foot-only excursion, not another navigation mesh. Navigation for combat,
// buggy, the ferry and all other objects still uses unmodified moveOnIsland.
import {shore,lagoon,landAt,lagoonAt,terrainAt,solidAt,unlocked} from './world-geo.mjs';

export const SWIM_SEA_DEPTH=128,SWIM_LAGOON_DEPTH=68;
const TILE=192,MAX_STEP=4;
const key=(x,y)=>Math.floor(x/TILE)+','+Math.floor(y/TILE);
function shoreline(pts,radius){
 const grid=new Map();let total=0;
 for(let i=0;i<pts.length;i++){
  const [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length],dx=u-x,dy=v-y,len=Math.hypot(dx,dy);if(!len)continue;
  const e={x,y,dx,dy,len,inv:1/(len*len),arc:total};total+=len;
  const margin=radius+22;
  for(let b=Math.floor((Math.min(y,v)-margin)/TILE);b<=Math.floor((Math.max(y,v)+margin)/TILE);b++)
   for(let a=Math.floor((Math.min(x,u)-margin)/TILE);a<=Math.floor((Math.max(x,u)+margin)/TILE);a++){
    const k=a+','+b,list=grid.get(k);if(list)list.push(e);else grid.set(k,[e]);
   }
 }
 return {grid,total,radius};
}
const shapes={sea:shoreline(shore,SWIM_SEA_DEPTH),lagoon:shoreline(lagoon,SWIM_LAGOON_DEPTH)};
const empty=[];
function closest(body,x,y){
 const s=shapes[body];let best=Infinity,arc=0;
 for(const e of s.grid.get(key(x,y))??empty){
  const u=Math.max(0,Math.min(1,((x-e.x)*e.dx+(y-e.y)*e.dy)*e.inv));
  const d=(x-e.x-e.dx*u)**2+(y-e.y-e.dy*u)**2;
  if(d<best){best=d;arc=e.arc+u*e.len;}
 }
 return {arc,d2:best};
}
function separation(body,a,b){const s=shapes[body],d=Math.abs(a-b);return Math.min(d,s.total-d);}
const waterBody=(x,y)=>lagoonAt(x,y)?'lagoon':'sea';
const permitted=(body,state)=>body==='sea'||unlocked('lighthouse_sled',state);
const bankSpan=body=>body==='sea'?172:112;
const inBand=(body,p)=>p.d2<=shapes[body].radius**2;
const finite=(x,y)=>Number.isFinite(x)&&Number.isFinite(y);

export function createSwimState(){return {anchor:null,swimming:false};}
export function resetSwim(swim){swim.anchor=null;swim.swimming=false;}
// Used only for player footprints/splashes. Never call it to enable monster,
// car, escort, or ferry crossings. Rendering offset may look a few pixels
// beside the plant; the swimmer still obeys the continuation in candidate().
export function swimWaterAt(swim,x,y,state){
 const anchor=swim?.anchor;
 if(!anchor||!finite(x,y)||terrainAt(x,y,state)!=='water'||waterBody(x,y)!==anchor.body)return false;
 const q=closest(anchor.body,x,y);
 return permitted(anchor.body,state)&&inBand(anchor.body,q)&&separation(anchor.body,anchor.arc,q.arc)<=40;
}
function candidate(anchor,x,y,u,v,state){
 if(solidAt(u,v))return false;
 const terrain=terrainAt(u,v,state);
 const pace=Math.hypot(u-x,v-y);
 if(terrain!=='water'){
  if(!anchor)return null;
  // No climbing onto the middle of a bridge or switching to the other lip
  // of a narrow inlet. Return to this local shore, then regain normal access.
  if(!landAt(u,v))return false;
  const q=closest(anchor.body,u,v);
  return separation(anchor.body,anchor.arc,q.arc)<=10+pace*3.1&&
    separation(anchor.body,anchor.originArc,q.arc)<=bankSpan(anchor.body)+3&&q.d2<=18**2?null:false;
 }
 const body=waterBody(u,v);if(!permitted(body,state)||anchor&&anchor.body!==body)return false;
 const q=closest(body,u,v);if(!inBand(body,q))return false;
 let previous=anchor;
 if(!previous){
  // A far-off bridge, scripted boat spawn or a stale checkpoint cannot be
  // used to start a new swim. Entry has to cross the real land/water edge.
  if(!landAt(x,y)||terrainAt(x,y,state)==='bridge')return false;
  const from=closest(body,x,y);if(from.d2>(MAX_STEP+2)**2)return false;
  previous={body,arc:from.arc,originArc:from.arc};
 }
 // Nearest projection is continuous while following the same bank, but it
 // jumps by a long distance at the axis of a slim inlet opposite another bank.
 // Reject that jump; shallow bands never act as ferry or bridge shortcuts.
 if(separation(body,previous.arc,q.arc)>10+pace*3.1||
    separation(body,previous.originArc,q.arc)>bankSpan(body))return false;
 return {body,arc:q.arc,originArc:previous.originArc};
}
export function moveIslandSwimmer(swim,x,y,dx,dy,state){
 if(!finite(x,y)||!finite(dx,dy))return {x,y};
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/MAX_STEP)),u=dx/steps,v=dy/steps;
 let anchor=swim.anchor;
 if(anchor&&terrainAt(x,y,state)!=='water')anchor=null;
 for(let i=0;i<Math.min(steps,256);i++){
  let a=u,b=v,q=candidate(anchor,x,y,x+a,y+b,state);
  if(q===false&&a&&b){
   b=0;q=candidate(anchor,x,y,x+a,y,state);
   if(q===false){a=0;b=v;q=candidate(anchor,x,y,x,y+b,state);}
  }
  if(q===false)continue;
  anchor=q;x+=a;y+=b;
 }
 swim.anchor=anchor;swim.swimming=!!anchor;return {x,y};
}
