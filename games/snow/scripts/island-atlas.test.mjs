import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {terrainAt,solidAt,landAt,districts,routes,roadAt,routeOpen} from '../island/world-geo.mjs';
const compiled=await build({entryPoints:[fileURLToPath(new URL('../island/korda-map.ts',import.meta.url))],platform:'node',bundle:true,format:'esm',write:false});
const {chartCourse}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
const point=(x,y)=>({x,y});
const fixture=(chapter='arrival',player=point(2240,3000),target=point(5250,2600))=>({player,target,hud:{chapter},notes:new Set()});
function follow(s){
 const path=chartCourse(s),samples=[];
 assert(path.length>=2,'No path from '+JSON.stringify(s.player)+' to '+JSON.stringify(s.target)+' at '+s.hud.chapter);
 assert.deepEqual([path[0].x,path[0].y],[s.player.x,s.player.y]);assert.deepEqual([path.at(-1).x,path.at(-1).y],[s.target.x,s.target.y]);
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/5));
  for(let j=0;j<=n;j++){const x=a.x+(b.x-a.x)*j/n,y=a.y+(b.y-a.y)*j/n;
   assert(terrainAt(x,y,s)!=='water'&&!solidAt(x,y),'Direction crosses a wall or water: '+JSON.stringify([x,y,s.hud.chapter]));samples.push([x,y]);}
 }return samples;
}
test('ferrymaster chart: paths from every district to four story destinations stay on open walkable ground',()=>{
 let samples=0;for(const chapter of ['arrival','dry_channel','free_roam'])for(const a of districts)for(const d of districts.filter(q=>['floating','lighthouse','shoal','pier'].includes(q.id))){
  if(a.id!==d.id)samples+=follow(fixture(chapter,point(a.x,a.y),point(d.x,d.y))).length;
 }assert(samples>70000);
});
test('ferrymaster chart: the bright route cannot cross the lagoon on a bridge that has not been repaired',()=>{
 const s=fixture(),cut=routes.find(r=>r.id==='lagoon-cut');assert(!routeOpen(cut,s));
 const usesCut=(x,y)=>!landAt(x,y)&&roadAt(x,y,{hud:{chapter:'free_roam'}})?.id===cut.id;
 assert(!follow(s).some(p=>usesCut(...p)));s.hud.chapter='free_roam';assert(routeOpen(cut,s));
 assert(follow(s).some(p=>usesCut(...p)),'The actual repaired cut is reachable and is shorter than the ridge.');
 s.hud.chapter='arrival';assert(!follow(s).some(p=>usesCut(...p)),'A newly opened early save must not inherit routes from a late save.');
});
test('ferrymaster chart: no invented straight-line fallback for inaccessible/off-map points, local interactions or enclosed missions',()=>{
 const s=fixture();assert.deepEqual(chartCourse(),[]);assert.deepEqual(chartCourse({...s,target:point(NaN,100)}),[]);
 assert.deepEqual(chartCourse({...s,player:point(0,0)}),[]);assert.deepEqual(chartCourse({...s,target:point(0,0)}),[]);
 assert.deepEqual(chartCourse({...s,target:point(4495,989)}),[],'a point inside the lighthouse wall is not a valid destination');
 assert.deepEqual(chartCourse({...s,target:s.player}),[]);assert.deepEqual(chartCourse({...s,hud:{...s.hud,vehicleAllowed:false}}),[]);
 assert.deepEqual(chartCourse({...s,hud:{...s.hud,autoRide:true}}),[]);
});
