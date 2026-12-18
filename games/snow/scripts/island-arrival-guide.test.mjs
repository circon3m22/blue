import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles:[compiled]}=await build({entryPoints:[fileURLToPath(new URL('../island/missions.ts',import.meta.url))],bundle:true,format:'esm',platform:'node',write:false});
const {createMission,drawMission,missionSpawn,missionView,serializeMission,stepMission,validMissionSave}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));

test('arrival objectives match the next localized action and preserve the original order',()=>{
 const mission=createMission(),log=[];
 let saves=0;
 const use=player=>stepMission(mission,{player,dt:1/120,time:0,dx:0,dy:0,interact:true,pulse:false,attack:false,roll:false,encounterCleared:false,say:s=>log.push(s),save:()=>saves++,warp:()=>{}});
 const start=missionSpawn(mission);
 assert.equal(missionView(mission,start).prompt,'Прочитать расписание');
 use(start);
 assert.equal(mission.stage,'meet');
 const next=missionView(mission,start);
 assert.match(next.objective,/к рынку.*красной ленты/);
 assert.equal(next.prompt,undefined);
 assert.match(log.at(-1),/Иву про билет.*красной ленты/);
 assert.equal(missionView(mission,next.target).prompt,'Окликнуть Иву');
 use(next.target);
 assert.equal(mission.stage,'board');
 assert.match(missionView(mission,next.target).objective,/по настилу к билетной кассе/);
 const aim=missionView(mission).target;
 assert.equal(aim.label,'Билетная касса');
 assert.equal(missionView(mission,aim).prompt,'Схватиться за поручень');
 assert.match(log.at(-1),/Схватись за поручень/);
 use(aim);
 assert.equal(mission.stage,'raft');
 assert.equal(saves,3);
});

test('older Iva and inlet saves keep phase and enter the same reachable action',()=>{
 for(const stage of ['meet','board']){
  const old={schema:1,stage,branch:null,route:null,journal:'Сохранение прежней версии',first:null,ferryHome:false};
  const mission=createMission(old),{target}=missionView(mission);
  assert(validMissionSave(old));
  assert.deepEqual(serializeMission(mission),old);
  assert.deepEqual(missionSpawn(mission),stage==='meet'?{x:760,y:3850}:{x:1410,y:3290});
  assert.equal(missionView(mission,target).prompt,stage==='meet'?'Окликнуть Иву':'Схватиться за поручень');
 }
});

test('the early market paints both landmarks where its prompts point',()=>{
 const mission=createMission({schema:1,stage:'board'}),marks=[];
 const model={x:0,y:0};
 const stack=[];
 const c={save(){stack.push({...model});},restore(){Object.assign(model,stack.pop());},translate(x,y){model.x+=x;model.y+=y;},
   fill(){marks.push(['cloth',c.fillStyle,model.x,model.y]);},
   stroke(){marks.push(['rail',c.strokeStyle,model.x,model.y]);}};
 const canvas=new Proxy(c,{get:(o,k)=>k in o?o[k]:()=>{}});
 drawMission(canvas,mission,{left:1290,top:2930,right:1680,bottom:3420,time:1});
 assert.deepEqual(marks.find(f=>f[0]==='cloth'&&f[1]==='#c35558'),['cloth','#c35558',1430,3296]);
 assert.deepEqual(marks.find(f=>f[0]==='rail'&&f[1]==='#e9c686'),['rail','#e9c686',1540,3060]);
});
