import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {IslandSession} from './island/session';
 export {IslandControls} from './island/controls';
 export {campaignStore,islandKey} from './island/save';
 export {validMissionSave,missionEpisode} from './island/missions';
 export {terrainAt} from './island/world-geo.mjs';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {IslandSession,IslandControls,campaignStore,islandKey,validMissionSave,missionEpisode,terrainAt}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const dt=1/120;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const noInput={dx:0,dy:0,attack:false,roll:false,pulse:false,interact:false,buggy:false,sprint:false};
function fixture(){
 const values=new Map();
 const storage=()=>({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)});
 const session=new IslandSession(campaignStore(storage,validMissionSave)),input=new IslandControls;
 const frames=(n,patch={})=>{for(let i=0;i<n;i++)session.step({...noInput,...patch},dt);};
 const interact=()=>{input.key('KeyE',true);session.step(input.sample(),dt);input.key('KeyE',false);};
 return {session,frames,interact,values,storage};
}
function walk(f,target,radius=5){
 const {session:s,frames}=f;
 let points=[target];
 if(!missionEpisode(s.mission)){
  const step=18,start={...s.player},p=(u,v)=>({x:start.x+u*step,y:start.y+v*step});
  const stationary=t=>['water'].includes(terrainAt(t.x,t.y,s))===false;
  const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  const seen=new Set(['0,0']),q=[[0,0,null]];
  let end;
  for(let i=0;i<q.length;i++){
   const nd=q[i], [u,v]=nd,at=p(u,v);
   if(distance(at,target)<step){end=nd;break;}
   for(const [a,b] of dirs){
    const key=[u+a,v+b].join(',');
    if(seen.has(key)||!stationary(p(u+a,v+b))||!stationary(p(u+a*.5,v+b*.5)))continue;
    seen.add(key);q.push([u+a,v+b,nd]);
   }
  }
  assert(end,`walkable path from ${JSON.stringify(start)} to ${JSON.stringify(target)} during ${s.mission.stage}`);
  const positions=[];
  for(let nd=end;nd?.[2];nd=nd[2])positions.push(p(nd[0],nd[1]));
  points=[...positions.reverse(),target];
 }
 const before=s.mission.stage;
 for(const [index,point] of points.entries()){
  let tries=0,limit=index===points.length-1?radius:2;
  while(distance(s.player,point)>limit&&tries++<2600&&s.mission.stage===before){
   const d=distance(s.player,point);frames(1,{dx:(point.x-s.player.x)/d,dy:(point.y-s.player.y)/d});
  }
  if(s.mission.stage!==before)return;
  assert(tries<2600,`actual movement can reach ${JSON.stringify(point)} from ${JSON.stringify(s.player)} (${before})`);
 }
}
test('real session walks from arrival to the market; body-weight physics moves the ticket booth through all three gaps',()=>{
 const f=fixture(),{session:s,frames,interact,values,storage}=f;
 interact();assert.equal(s.mission.stage,'meet');
 walk(f,s.target);interact();assert.equal(s.mission.stage,'board');
 walk(f,s.target);interact();assert.equal(s.mission.stage,'raft');
 for(let i=0;i<120*90&&s.mission.stage==='raft';i++){
  const m=s.mission;
  const side=Math.abs(m.raftY-s.target.y)>8?Math.sign(s.target.y-m.raftY):0;
  const desired=m.raftY+side*29;
  frames(1,{dy:Math.max(-1,Math.min(1,(desired-s.player.y)/3))});
 }
 assert.equal(s.mission.stage,'moor');interact();assert.equal(s.mission.stage,'balance');
 for(const [parcel,side] of [[0,0],[1,1],[2,1]]){
  walk(f,s.hud.extraTargets[parcel]);interact();walk(f,s.hud.extraTargets[side]);interact();
 }
 assert.equal(s.mission.first,'mail');assert.equal(s.mission.stage,'reachLock');assert.equal(s.hud.milestones,1);
 const firstSave=JSON.parse(values.get(islandKey));
 assert.equal(firstSave.mission.stage,'reachLock');
 const loaded=new IslandSession(campaignStore(storage,validMissionSave));
 assert.equal(loaded.mission.stage,'reachLock');
 assert.equal(loaded.hud.milestones,1);assert.equal(loaded.cv.points,1,'milestone yields a point immediately on reload');
 frames(1);assert.equal(s.cv.points,1);
 walk(f,s.target);interact();assert.equal(s.mission.stage,'gateA');
});
