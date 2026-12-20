import {remaining} from '../island/path-light';
import {routes} from './coast';
import {forestRoute,gift,camp} from './patrol';
import {channel,inlet,west} from './watch';
import {lamp,road} from './rescue';
import {hypot,type XY} from './math';
import type {World} from './world';

const gap=(a:XY,b:XY)=>hypot(a.x-b.x,a.y-b.y);
const network=new Map<string,XY>(),edges=new Map<XY,XY[]>();
// The western track connects the burnt settlement with the mangroves.
// Anchor the footpaths on the same road samples as the vehicle network.
const footpaths=[forestRoute,[camp,...west],channel,[inlet,{x:routes[4][5][0],y:routes[4][5][1]}]];
for(const track of [...routes,...footpaths.map(path=>path.map(p=>[p.x,p.y]))]){
  let last:XY|undefined;
  for(const [x,y] of track){
    const key=x+','+y;
    if(!network.has(key)){network.set(key,{x,y});edges.set(network.get(key)!,[])}
    const point=network.get(key)!;
    if(last){edges.get(last)!.push(point);edges.get(point)!.push(last)}
    last=point;
  }
}
function nearest(p:XY){
  let best=Infinity,node=p;
  for(const v of network.values()){
    const d=gap(v,p);
    if(d<best){best=d;node=v}
  }
  return node;
}
// Reuse a road itinerary between junctions. Only its first segment moves.
const cache=new WeakMap<World,{start:XY;end:XY;path:XY[]}>();
function itinerary(w:World,from:XY,to:XY){
  const start=nearest(from),end=nearest(to);
  if(gap(from,to)<Math.max(180,gap(start,from)+gap(end,to)*1.3))return [from,to];
  const saved=cache.get(w);
  if(saved?.start===start&&saved.end===end)return remaining(from,[...saved.path,to]);
  const dist=new Map([[start,0]]),prior=new Map<XY,XY>(),open=new Set([start]);
  while(open.size){
    let u:XY|undefined;
    for(const v of open)if(!u||dist.get(v)!<dist.get(u)!)u=v;
    if(!u||u===end)break;
    open.delete(u);
    for(const v of edges.get(u)!){
      const d=dist.get(u)!+gap(u,v);
      if(d<(dist.get(v)??Infinity)){dist.set(v,d);prior.set(v,u);open.add(v)}
    }
  }
  const path=[end];
  while(prior.has(path[0]))path.unshift(prior.get(path[0])!);
  if(path[0]!==start)return [from,to];
  cache.set(w,{start,end,path});
  return remaining(from,[...path,to]);
}
export function navigation(w:World,map=false):XY[]{
  const a=w.watch,p=w.patrol,r=w.rescue,here=w.room?.home??w;
  if(w.room&&!map){
    if(a?.lensView)return [];
    if(a?.stage==='lens'&&w.room.home.tower)return [w,a.target];
    if(!w.destination&&!(a??p??r)?.active)return [];
    return [w,w.room.upper?{x:106,y:-41}:{x:0,y:60}];
  }
  const dest=w.destination,quest=a??p??r;
  if(dest&&(!quest?.active||gap(dest,quest.mapPoint)>45))return itinerary(w,here,dest);
  if(a?.active){
    if(a.path.length&&gap(here,a.mapPoint)<56)return [here,a.mapPoint];
    if(a.path.length)return remaining(here,a.path);
    return [here,w.room?a.mapPoint:a.target];
  }
  if(p?.active){
    if(p.stage==='road')return remaining(here,[gift,...forestRoute]);
    if(p.stage==='burn'||p.stage==='complete')return [];
    if(p.stage==='fight'&&gap(here,p.mapPoint)<192)return [];
    return [here,p.mapPoint];
  }
  if(r?.active){
    if(r.stage==='run')return remaining(here,[{x:13,y:-52},...road]);
    if(r.stage==='call')return [here,r.mapPoint];
    return remaining(here,[...road,lamp]);
  }
  return [];
}
