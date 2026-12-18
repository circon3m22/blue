import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {IslandSession} from './island/session';
 export {campaignStore,islandKey} from './island/save';
 export {validMissionSave,missionEpisode} from './island/missions';
 export {shore,terrainAt,landAt,routes,routeOpen} from './island/world-geo.mjs';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {IslandSession,campaignStore,islandKey,validMissionSave,missionEpisode,shore,terrainAt,landAt,routes,routeOpen}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const winter='knopik-snow-journey-v1';
function open(stage='land',branch=null,ferryHome=false){
 const free=stage==='free';
 const data={schemaVersion:1,mission:{schema:1,stage,branch,route:free?'coast':null,journal:free?'Старый билет':'',first:free?'bread':null,ferryHome},combat:{skills:free?['sureStep','widePulse']:[],assist:false},notes:free?['thread']:[]};
 const db=new Map([[islandKey,JSON.stringify(data)],[winter,'river']]);
 const store=()=>campaignStore(()=>({getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}),validMissionSave);
 return {s:new IslandSession(store()),store,db,data};
}
const keys=(dx=0,dy=0,extra={})=>({dx,dy,sprint:false,interact:false,attack:false,roll:false,pulse:false,buggy:false,...extra});
const add=(a,x,y)=>({x:a.x+x,y:a.y+y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const direction=(a,b)=>{const d=dist(a,b);return d?[(b.x-a.x)/d,(b.y-a.y)/d]:[0,0];};
function coast(index,s){
 const [a,b]=[shore[index],shore[(index+1)%shore.length]],edge={x:(a[0]+b[0])/2,y:(a[1]+b[1])/2};
 const normal=direction(edge,add(edge,b[1]-a[1],a[0]-b[0]));
 if(landAt(...[edge.x+normal[0]*12,edge.y+normal[1]*12]))normal.forEach((v,i)=>normal[i]=-v);
 const dry=add(edge,-normal[0]*25,-normal[1]*25);
 assert(landAt(dry.x,dry.y),index+' must start on land');
 assert.equal(terrainAt(edge.x+normal[0]*20,edge.y+normal[1]*20,s),'water');
 return {edge,dry,normal};
}
function walk(s,dir,n,extra={}){
 let wetSteps=0,maxDepth=0;
 for(let i=0;i<n;i++){s.step(keys(...dir,extra),1/120);if(s.swim?.swimming&&terrainAt(s.player.x,s.player.y,s)==='water'){
  wetSteps++;maxDepth=Math.max(maxDepth,s.surface?.immersion??0);
 }}
 return {wetSteps,maxDepth};
}
test('real controls take Knopik into the water and back out on distinct island shores without changing story progress',()=>{
 for(const index of [11,119,188]){
  const {s,db,data}=open('land'),{edge,dry,normal}=coast(index,s);s.warp(dry.x,dry.y);
  assert(!s.swim?.swimming);
  const swimming=walk(s,normal,180);assert(swimming.wetSteps>35,'never actually swam from shore '+index);
  assert(swimming.maxDepth>.08,'no submerged effect at shore '+index);
  assert.equal(terrainAt(s.player.x,s.player.y,s),'water');
  assert(dist(s.player,edge)>15,'the player never left the lip of the beach');
  assert(s.swim.anchor?.body==='sea'&&Number.isFinite(s.swim.anchor.arc),'swim projects to a real bank');
  const current={...s.player},opposite=normal.map(v=>-v);
  walk(s,opposite,300);assert(dist(current,s.player)>20);assert(!s.swim.swimming,index+': failed to recover dry land');
  assert(landAt(s.player.x,s.player.y),index+': failed to leave water');
  assert.equal(db.get(winter),'river');assert.deepEqual(JSON.parse(db.get(islandKey)),data);
 }
});
test('a roll/sprint across a locked lagoon shortcut cannot use open water to skip to the other side',()=>{
 const {s,db,data}=open('board'),route=routes.find(r=>r.id==='lagoon-cut');assert(!routeOpen(route,s));
 const from={x:route.pts[0][0],y:route.pts[0][1]},to={x:route.pts[1][0],y:route.pts[1][1]};
 s.warp(from.x,from.y);const dir=direction(from,to);
 for(let i=0;i<8;i++){walk(s,dir,1,{roll:true,sprint:true});walk(s,dir,95,{sprint:true});}
 assert(dist(s.player,from)<dist(to,from)*.72,'player swam far through the locked lagoon crossing');
 assert(!routeOpen(route,s));assert.equal(s.mission.stage,'board');assert.deepEqual(JSON.parse(db.get(islandKey)),data);assert.equal(db.get(winter),'river');
});
test('both old ferry branches and an enclosed sluice checkpoint keep their saves and restrictions',()=>{
 for(const [branch,ferryHome] of [['salt_steps',true],['float_market',false]]){
  const {s,db,data,store}=open('free',branch,ferryHome),{dry,normal}=coast(188,s);s.warp(dry.x,dry.y);
  assert(walk(s,normal,120).wetSteps>10);walk(s,normal.map(v=>-v),220);assert(!s.swim?.swimming);
  const resumed=new IslandSession(store());assert.equal(resumed.mission.branch,branch);assert.equal(resumed.mission.ferryHome,ferryHome);assert.equal(db.get(winter),'river');assert.deepEqual(JSON.parse(db.get(islandKey)),data);
 }
 const {s,db}=open('reachLock');s.warp(2790,2280);s.step(keys(0,0,{interact:true}),1/120);assert.equal(s.mission.stage,'gateA');
 assert(missionEpisode(s.mission));walk(s,[1,0],350,{sprint:true});assert(s.player.x<=2907);assert(!s.swim?.swimming);
 assert.equal(s.mission.stage,'gateA');assert.equal(db.get(winter),'river');
});
