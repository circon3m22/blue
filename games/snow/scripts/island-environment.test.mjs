import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {IslandSession} from './island/session';
 export {campaignStore,islandKey} from './island/save';
 export {validMissionSave} from './island/missions';
 export {terrainAt,moveOnIsland,solidAt} from './island/world-geo.mjs';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {IslandSession,campaignStore,islandKey,validMissionSave,terrainAt,moveOnIsland,solidAt}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
function loaded(){
 const data={schemaVersion:1,mission:{schema:1,stage:'free',branch:'float_market',journal:'Проверка',route:'coast',first:'bread',ferryHome:true},combat:{skills:['sureStep'],assist:true},notes:['thread']};
 const winterKey='knopik-snow-journey-v1';
 const db=new Map([[islandKey,JSON.stringify(data)],[winterKey,'river']]);
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 return {s:new IslandSession(campaignStore(()=>storage,validMissionSave)),data,db,winterKey};
}
const command=(dx=0,dy=0)=>({dx,dy,sprint:false,interact:false,attack:false,roll:false,pulse:false,buggy:false});
const stride=(s,dx,dy,n)=>{for(let i=0;i<n;i++)s.step(command(dx,dy),1/120);};
function strip(s,material){
 for(let y=3670;y<4150;y+=5)for(let x=650;x<1190;x+=5){
  if(Math.hypot(x-1075,y-3730)<160)continue;
  if(Array.from({length:15},(_,i)=>i*6).every(d=>!solidAt(x+d,y)&&terrainAt(x+d,y,s)===material))return{x,y};
 }
 throw Error('No usable material strip: '+material);
}
test('real walking wades through marked shallows and leaves footprints on sand without touching either save',()=>{
 const wet=loaded(),dry=loaded();
 const q=strip(wet.s,'shallow'),p=strip(dry.s,'sand');
 wet.s.warp(q.x,q.y);dry.s.warp(p.x,p.y);
 stride(wet.s,1,0,66);stride(dry.s,1,0,66);
 assert.equal(terrainAt(wet.s.player.x,wet.s.player.y,wet.s),'shallow');
 assert.equal(terrainAt(dry.s.player.x,dry.s.player.y,dry.s),'sand');
 assert(wet.s.player.x-q.x>20,'the affected wade cannot deadlock the player');
 assert(wet.s.player.x-q.x<dry.s.player.x-p.x,'water presents a real movement resistance');
 assert(wet.s.surface.immersion>.35,'visible wading depth');
 assert(dry.s.surface.sink>.03,'feet sink into sand');
 assert(wet.s.surface.contacts>0,'wading generated physical contact');
 assert(dry.s.surface.contacts>0,'walking generated physical contact');
 assert.equal(wet.s.surface.contactKind,'water');
 assert.equal(dry.s.surface.contactKind,'sand');
 for(const {data,db,winterKey} of [wet,dry]){
  assert.equal(db.get(winterKey),'river');
  const current=JSON.parse(db.get(islandKey));
  assert.equal(current.mission.branch,data.mission.branch);
  assert.equal(current.mission.first,data.mission.first);
  assert.equal(current.mission.ferryHome,true);
  assert.deepEqual(current.notes,data.notes);
  assert.deepEqual(current.combat,data.combat);
  assert.deepEqual(Object.keys(current).sort(),['combat','mission','notes','schemaVersion']);
 }
});
test('offshore water is still a physical boundary in both walking and wading',()=>{
 const {s}=loaded();const q=strip(s,'shallow');
 let blocked=false;
 for(const [dx,dy] of [[-1100,0],[0,1100],[-1000,1000]]){
   const f=moveOnIsland(q.x,q.y,dx,dy,s);
   assert.notEqual(terrainAt(f.x,f.y,s),'water');
   blocked ||= Math.hypot(q.x+dx-f.x,q.y+dy-f.y)>100;
 }
 assert.equal(blocked,true);
});
