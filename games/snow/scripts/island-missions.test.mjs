import test from 'node:test';
import assert from 'node:assert/strict';
import {createMission,missionView,stepMission,serializeMission,validMissionSave,missionSpawn,missionMotion,missionSpeed,missionEpisode,leaveMissionEpisode,drawMission} from '../island/missions.ts';

function runner(hz=60,x){
 const m=createMission(x);const p=missionSpawn(m);
 const ctl={player:p,dt:1/hz,time:0,dx:0,dy:0,interact:false,pulse:false,roll:false,attack:false,encounterCleared:false,say(){},save(){assert.ok(validMissionSave(serializeMission(m)));},warp(x,y){p.x=x;p.y=y;}};
 const tick=(dx=0,dy=0,e=false,won=false)=>{
  const dt=ctl.dt,v=158*missionSpeed(m);
  Object.assign(p,missionMotion(m,p,{x:p.x+dx*dt*v,y:p.y+dy*dt*v}));
  Object.assign(ctl,{dx,dy,interact:e,encounterCleared:won,time:ctl.time+dt});
  stepMission(m,ctl);
 };
 return {m,p,tick,ctl};
}

function complete(hz,dock){
 const {m,p,ctl,tick}=runner(hz);
 const trail=new Set();
 const walk=(x,y,n=3)=>{for(let i=0;i<hz*120;i++){
  const d=Math.hypot(x-p.x,y-p.y);if(d<n)return;
  tick((x-p.x)/d,(y-p.y)/d);
 }throw Error('walk '+m.stage);};
 for(let stageSteps=0;stageSteps<70;stageSteps++){
  const old=m.stage;trail.add(missionView(m).chapter);
  const target=missionView(m).target;
  if(old==='free'){
   assert.deepEqual([...trail],['arrival','drift_office','dry_channel','lighthouse_sled','lights_out','return_ticket','free_roam']);assert.equal(missionView(m).milestones,3);
   assert.equal(m.branch,dock);assert.equal(createMission(serializeMission(m)).stage,'free');
   for(let j=0;j<2;j++){tick(0,0,true);assert.ok(m.ride);for(let n=0;n<hz*10;n++)tick();assert.equal(m.ride,0);assert.equal(m.ferryHome,!j);}
   return;
  }
  switch(old){
   case 'raft':{
    for(let i=0;i<hz*85&&m.stage==='raft';i++){
     const delta=missionView(m).target.y-m.raftY;const desired=Math.abs(delta)>3?Math.sign(delta)*23:0;
     const move=desired-(p.y-m.raftY);tick(0,Math.abs(move)>1?Math.sign(move):0);
    }
    assert.equal(m.stage,'moor');break;}
   case 'gateA':case 'gateB':
    walk(target.x,target.y);
    for(let i=0;i<hz*6&&old===m.stage;i++)tick(0,0,true);break;
   case 'measure':
    for(const i of [0,1,2,1,0,1]){const t=missionView(m).extraTargets[i];walk(t.x,t.y);tick(0,0,true);}break;
   case 'prove':for(let i=0;i<2;i++){const t=missionView(m).target;walk(t.x,t.y);tick(0,0,true);}break;
   case 'switchyard':walk(target.x,target.y);tick(0,0,true);assert.equal(m.stage,'switchyard');ctl.pulse=true;tick(0,0,false);ctl.pulse=false;tick(0,0,true);break;
   case 'service':for(let j=0;j<3&&m.stage==='service';j++){const t=missionView(m).target;walk(t.x,t.y);for(let n=0;n<hz*2&&m.stage==='service'&&m.gate===j;n++)tick(0,0,true);}break;
   case 'sight':{const t=missionView(m).extraTargets[1];walk(t.x,t.y);tick(0,0,true);break;}
   case 'align':
    walk(3445,1370);tick(0,0,true);assert.equal(m.stage,'align');
    walk(3555,1370);tick(0,0,true);break;
   case 'float':{
    for(let i=0;i<4&&m.stage==='float';i++){const t=missionView(m).target;walk(t.x,t.y);for(let n=0;n<hz*.8;n++)tick();}
    break;}
   case 'boss':tick(0,0,true);assert.equal(m.stage,'boss');tick(0,0,false,true);break;
   case 'mount':walk(5262,3255);tick(0,0,true);assert.equal(m.stage,'mount');walk(5314,3342);tick(0,0,true);break;
   case 'choose':{const t=missionView(m).extraTargets[dock==='float_market'?0:1];walk(t.x,t.y);tick(0,0,true);break;}
   case 'barge':case 'roofs':{
    for(let i=0;i<4&&m.stage===old;i++){const t=missionView(m).target;walk(t.x,t.y);for(let j=0;j<hz*2&&m.stage===old;j++){tick(0,0,true);}}
    break;}
   case 'ramp':walk(target.x,target.y);for(let t=0;t<hz*4;t++)tick();tick(0,0,true);break;
   case 'tow':case 'unload':walk(target.x,target.y);for(let i=0;i<hz;i++)tick();tick(0,0,true);break;
   default:walk(target.x,target.y);tick(0,0,true);
  }
  assert.notEqual(m.stage,old,old+' must be playable at '+hz+' fps, '+dock+' ('+JSON.stringify(p)+')');assert(finite(p.x)&&finite(p.y));
 }
 throw Error('did not reach credits');
}
const finite=Number.isFinite;
for(const hz of [30,60,120])for(const dock of ['float_market','salt_steps'])test(`all mission beats, fail-safe controls, return ferry: ${dock} at ${hz} Hz`,()=>complete(hz,dock));
test('leave three closed episodes restores open threshold without reissuing skill points',()=>{
 for(const [stage,start] of [['raft','board'],['gateB','reachLock'],['boss','hut']]){
  const x=runner();x.m.stage=stage;const n=missionView(x.m).milestones;
  assert.equal(missionEpisode(x.m),true);assert(leaveMissionEpisode(x.m,x.ctl));assert.equal(x.m.stage,start);assert.equal(missionEpisode(x.m),false);assert.equal(missionView(x.m).milestones,n);
 }
});
test('storage validation rejects dangling endings and unknown stages while safe starts cannot jump ahead',()=>{
 const x=serializeMission(createMission());for(const bad of [null,4,{}, {...x,schema:2},{...x,stage:'unknown'},{...x,stage:'free'},{...x,ferryHome:true},{...x,branch:'salt_steps'},{...x,journal:'a'.repeat(321)}])assert.equal(validMissionSave(bad),false);
 for(const [stage,to] of [['raft','board'],['gateB','reachLock'],['boss','hut']])assert.equal(createMission({...x,stage}).stage,to);
 const r=runner();r.p.x=5480;r.p.y=3970;for(let i=0;i<120;i++)r.tick(0,0,true,true);assert.equal(r.m.stage,'land');
});
test('brief postcard panorama and post-game ferry draw without mutating mission progress',()=>{
 const g=new Proxy({},{get:(_o,k)=>k==='globalAlpha'?1:()=>{},set:()=>true});
 for(const stage of ['land','raft','align','float','boss','choose','ramp','free']){const r=runner();r.m.stage=stage;if(['ramp','free'].includes(stage))r.m.branch='salt_steps';const x=JSON.stringify(r.m);
 drawMission(g,r.m,{left:0,top:0,right:6400,bottom:4800,time:.2},{player:r.p});assert.equal(JSON.stringify(r.m),x);}
});
