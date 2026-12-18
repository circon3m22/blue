import {createMission,validMissionSave,serializeMission,missionView,stepMission,missionMotion,missionSpawn,missionEpisode,leaveMissionEpisode,missionSpeed} from './missions';
import {createCombat,combatSave,combatView,stepCombat,selectSkill,resetSkills,setAssist} from './combat';
import {BUGGY_START,moveOnIsland,stepFieldNotes,islandPlantsNear,terrainAt} from './world';
import {FoliageMotion,isFoliage,type IslandPlant} from './foliage-motion';
import {buggyContact,buggyExitPoint,createKordaBuggy,resetKordaBuggy,stepKordaBuggy,type BuggyObstacle} from './korda-buggy';
import {createSurfaceMotion,surfaceTravelScale,stepSurfaceMotion} from './surface-motion';
import {createSwimState,moveIslandSwimmer,resetSwim} from './swim-geo.mjs';
import {coastHeight,coastPhase,tideHeight} from './coast-art';
import {campaignStore} from './save';
import type {IslandControls} from './controls';
export class IslandSession {
 store; mission; combat; player; notes:Set<string>;
 // Physical environment is session-local and has no access to the save store.
 surface=createSurfaceMotion();foliage=new FoliageMotion();
 swim=createSwimState();swimStroke=0;
 private stepSoundAt=0;
 soundSpeed=0;
 time=0;distance=0;facing={x:0,y:1};moving=false;punchTime=0;rollTime=0;serial=0;toast='';toastUntil=0; log:string[]=[];
 buggy=createKordaBuggy(BUGGY_START); private buggyUsed=false; private staged=false;
 mobile=false;visible:null|((x:number,y:number)=>boolean)=null;dirty=true;notice='';lastContext:any; hud; cv; paused=false; audio:((id:string,x?:number,y?:number)=>void)|null=null;
 constructor(store=campaignStore(()=>localStorage,validMissionSave)){
  this.store=store;this.mission=createMission(store.initial?.mission);this.combat=createCombat(store.initial?.combat);
  this.notes=new Set(store.initial?.notes??[]);this.player={...missionSpawn(this.mission)};this.hud=missionView(this.mission,this.player);this.combat.milestones=this.hud.milestones;this.combat.learned=this.combat.learned.slice(0,this.hud.milestones);this.cv=combatView(this.combat);
  if(this.hud.chapter==='lighthouse_sled')this.stageBuggy();
 }
 get target(){return this.hud.target;}
 stageBuggy(){if(!this.staged&&!this.buggyUsed){this.buggy.x=4470;this.buggy.y=1080;resetKordaBuggy(this.buggy);}this.staged=true;}
 say=(s:string)=>{if(!s)return;this.toast=s;this.toastUntil=this.time+Math.max(4,Math.min(11,s.length/13));if(this.log.at(-1)!==s)this.log=[...this.log.slice(-19),s];};
 save=()=>{this.dirty=true};
 flush(){if(!this.dirty)return;this.dirty=false;this.store.write(serializeMission(this.mission),combatSave(this.combat),[...this.notes]);this.notice=this.store.warning;}
 warp=(x:number,y:number)=>{if(Number.isFinite(x)&&Number.isFinite(y)){
  if(this.buggy.riding){Object.assign(this.buggy,{x,y});resetKordaBuggy(this.buggy);}
  resetSwim(this.swim);this.swimStroke=0;this.player.x=x;this.player.y=y;
 }};
 respawn=()=>{this.mission=createMission(serializeMission(this.mission));const p=missionSpawn(this.mission);this.buggy.riding=false;this.warp(p.x,p.y);this.hud=missionView(this.mission,this.player);this.say('Передышка. Кнопик снова на безопасной площадке.');};
 skill(id:string){if(selectSkill(this.combat,id)){this.save();this.flush();}this.cv=combatView(this.combat);}
 respec(){resetSkills(this.combat);this.save();this.flush();this.cv=combatView(this.combat);}
 assist(value:boolean){setAssist(this.combat,value);this.save();this.flush();this.cv=combatView(this.combat);}
 exitEpisode(){if(!this.lastContext)return;leaveMissionEpisode(this.mission,this.lastContext);this.hud=missionView(this.mission,this.player);this.save();this.flush();}
 vehicle(){return !this.swim.swimming&&!missionEpisode(this.mission)&&this.hud.vehicleAllowed!==false&&!this.hud.autoRide&&(this.buggy.riding||Math.hypot(this.player.x-this.buggy.x,this.player.y-this.buggy.y)<100);}
 private vehicleMove=(x:number,y:number,dx:number,dy:number)=>{
  const to=missionMotion(this.mission,{x,y},{x:x+dx,y:y+dy});
  return moveOnIsland(x,y,to.x-x,to.y-y,this);
 };
 private solidPlants(x:number,y:number){
  return islandPlantsNear(x,y,82).filter(p=>(p.kind==='palm'||p.kind==='roots')&&isFoliage(p)&&!(this.foliage.pose(p)?.hp===0))
   .map(plant=>({x:plant.x,y:plant.y,r:(plant.kind==='roots'?10:8)*plant.s,plant}));
 }
 toggleVehicle(){
  if(!this.vehicle())return false;
  const b=this.buggy,p=this.player;
  if(b.riding){
   const out=buggyExitPoint(b,this.vehicleMove,(x,y)=>{
    const floor=terrainAt(x,y,this);
    return floor!=='water'&&floor!=='shallow'&&!this.solidPlants(x,y).some(o=>Math.hypot(x-o.x,y-o.y)<o.r+8);
   });
   if(!out){this.say('Тут тесно. Подъедь к сухому берегу, чтобы выйти.');return false;}
   b.riding=false;Object.assign(p,{x:out.x,y:out.y});this.facing={x:Math.cos(out.angle),y:Math.sin(out.angle)};
   resetKordaBuggy(b);this.audio?.('tool',b.x,b.y);this.say('Кнопик вышел из багги.');return true;
  }
  const to=this.vehicleMove(p.x,p.y,b.x-p.x,b.y-p.y);
  if(Math.hypot(to.x-b.x,to.y-b.y)>4){this.say('Подойди к багги со стороны дороги.');return false;}
  this.buggyUsed=true;resetKordaBuggy(b);resetSwim(this.swim);this.swimStroke=0;b.riding=true;Object.assign(p,{x:b.x,y:b.y});
  this.say(this.mobile?'За рулём. Газ — вперёд, реверс — назад. Стик поворачивает.':'За рулём. W/S — газ и задний ход, A/D — поворот, пробел — тормоз.');return true;
 }
 move=(dx:number,dy:number,shoreSwim=false)=>{
   const p=this.player;const to=missionMotion(this.mission,p,{x:p.x+dx,y:p.y+dy});
   const free=!missionEpisode(this.mission)&&!this.hud.autoRide;
   // Only pedestrian input can enter the swim zone: no boost, NPC, vehicle or
   // scripted move acquires that permission as a side effect.
   const result=free?(shoreSwim&&!this.buggy.riding
      ?moveIslandSwimmer(this.swim,p.x,p.y,to.x-p.x,to.y-p.y,this)
      :moveOnIsland(p.x,p.y,to.x-p.x,to.y-p.y,this)):to;
   // Walkers slide beside the parked chassis, just as on the original beach.
   if(!this.swim.swimming&&!this.buggy.riding&&!missionEpisode(this.mission)&&this.hud.vehicleAllowed!==false){
    const touch=buggyContact(this.buggy,result.x,result.y);
    if(touch.d<24){
     const n=24-touch.d;Object.assign(result,this.vehicleMove(result.x,result.y,touch.nx*n,touch.ny*n));
    }
   }
   this.distance+=Math.hypot(result.x-p.x,result.y-p.y);Object.assign(p,result);
   if(this.buggy.riding)Object.assign(this.buggy,{x:p.x,y:p.y});
 };
 step(input:ReturnType<IslandControls['sample']>,dt:number){
  if(this.paused)return;this.time+=dt;
  const {dx,dy}=input;this.moving=Math.hypot(dx,dy)>.08;
  if(this.moving){const n=Math.hypot(dx,dy);this.facing={x:dx/n,y:dy/n};}
  const before=this.hud;
  const from={x:this.player.x,y:this.player.y},outdoors=!missionEpisode(this.mission)&&!before.autoRide;
  if(!outdoors||this.buggy.riding){if(this.swim.swimming||this.swim.anchor)resetSwim(this.swim);this.swimStroke=0;}
  if(this.buggy.riding&&!this.vehicle()){this.buggy.riding=false;resetKordaBuggy(this.buggy);}
  if(input.buggy||input.interact&&!before.prompt&&this.vehicle()){if(this.toggleVehicle()){input.interact=false;input.attack=false;input.roll=false;}}
  if(this.buggy.riding){
   const b=this.buggy;
   stepKordaBuggy(b,{...input,steerOnly:!!(input.stick||input.gas||input.reverse),dx:input.driveX??dx,dy:input.driveY??dy},dt,{move:this.vehicleMove,speedScale:missionSpeed(this.mission),
    terrain:(x,y)=>{
     const floor=terrainAt(x,y,this),paved=floor==='trail'||floor==='bridge';
     const wet=paved?0:Math.min(1,Math.max(0,-(coastHeight(x,y)+tideHeight(coastPhase(x,y),this.time))/35));
     return {paved,wet};
    },
    impact:(_speed,x,y)=>this.audio?.('hit',x,y),obstacles:(x,y)=>this.solidPlants(x,y),
    breakObstacle:(o:BuggyObstacle,power,dir)=>this.foliage.impact((o as BuggyObstacle&{plant:IslandPlant}).plant,power,dir,this.audio??undefined)
   });
   this.distance+=Math.hypot(this.player.x-b.x,this.player.y-b.y);
   Object.assign(this.player,{x:b.x,y:b.y});this.moving=b.speed>1;this.facing={x:Math.cos(b.yaw),y:Math.sin(b.yaw)};
  }else if(this.moving&&!(this.mission.ride>0)){
   const traction=outdoors?surfaceTravelScale(from.x,from.y,this):1;
   const stride=this.swim.swimming?86:input.sprint?181:130;
   const speed=stride*missionSpeed(this.mission)*traction;
   this.move(dx*dt*speed,dy*dt*speed,outdoors);
  }
  const swimming=this.swim.swimming;
  const travelled=Math.hypot(this.player.x-from.x,this.player.y-from.y);
  this.swimStroke=swimming?(this.swimStroke+Math.min(travelled,8)/35)%1024:0;
  const ctx={...input,deepWater:swimming,mobile:this.mobile,
    interact:input.interact&&!swimming,attack:input.attack&&!swimming,roll:input.roll&&!swimming,pulse:input.pulse&&!swimming,visible:(x:number,y:number)=>!this.visible||this.visible(x,y),hasResonator:before.milestones>0,dt,time:this.time,player:this.player,facing:this.facing,encounter:before.encounter??null,milestones:before.milestones,
    encounterCleared:this.cv.cleared&&this.cv.encounter===before.encounter,choice:null,say:this.say,save:this.save,warp:this.warp,respawn:this.respawn,move:this.move,
    worldMove:(x:number,y:number,dx:number,dy:number)=>missionEpisode(this.mission)?missionMotion(this.mission,{x,y},{x:x+dx,y:y+dy}):moveOnIsland(x,y,dx,dy,this),
    sound:(id:string,x=this.player.x,y=this.player.y)=>this.audio?.(id,x,y), riding:this.buggy.riding};
  this.lastContext=ctx;
  const previousStage=this.mission.stage,previousRide=this.mission.ride,previousSummon=this.mission.summon;
  stepMission(this.mission,ctx);
  if(this.mission.stage!==previousStage||(!previousRide&&this.mission.ride)||(!previousSummon&&this.mission.summon)){
   const stage=this.mission.stage;
   const source=before.target??this.player;
   if(['raft','moor','ramp'].includes(stage)||this.mission.ride||this.mission.summon)this.audio?.('boat',source.x,source.y);
   else if(['shutter','kindle'].includes(stage))this.audio?.('signal',source.x,source.y);
   else if(['measure','gateB','lockExit','punch'].includes(stage))this.audio?.('tool',source.x,source.y);
  }
  this.hud=missionView(this.mission,this.player);
  if(this.hud.chapter==='lighthouse_sled'&&!this.staged)this.stageBuggy();
  stepCombat(this.combat,{...ctx,encounter:this.hud.encounter??null,milestones:this.hud.milestones});
  this.cv=combatView(this.combat);
  const surfaceActive=outdoors&&!missionEpisode(this.mission)&&!this.hud.autoRide;
  const travel=Math.hypot(this.player.x-from.x,this.player.y-from.y);
  this.soundSpeed+=((dt>0&&travel<18?travel/dt:0)-this.soundSpeed)*Math.min(1,dt*11);
  if(surfaceActive){
   const splashes=this.surface.splashes;
   stepSurfaceMotion(this.surface,from,this.player,dt,this.time,this,this.buggy.riding);
   if(this.surface.splashes>splashes&&(this.swim.swimming||this.buggy.riding))this.audio?.('splash',this.player.x,this.player.y);
   if(this.audio&&!this.swim.swimming&&!this.buggy.riding&&travel>.1&&travel<15&&this.distance>=this.stepSoundAt+28){
    this.stepSoundAt=this.distance;
    const floor=terrainAt(this.player.x,this.player.y,this);
    this.audio(this.surface.immersion>.05?'step_water':floor==='bridge'?'step_wood':floor==='stone'?'step_hard':floor==='grass'?'step_brush':'step_sand',this.player.x,this.player.y);
   }
  }
  const paw=this.cv.action==='paw';
  const hitFacing=paw?{x:this.combat.lockX,y:this.combat.lockY}:this.facing;
  this.foliage.step(dt,this.player,hitFacing,{paw:surfaceActive&&!swimming&&paw&&this.cv.actionAge>=21,roll:surfaceActive&&!swimming&&this.cv.action==='roll',riding:surfaceActive&&this.buggy.riding},
    surfaceActive?islandPlantsNear(this.player.x,this.player.y,90):[],this.audio??undefined);
  stepFieldNotes(this,ctx,Boolean(ctx.interact&&!before.prompt&&before.chapter===this.hud.chapter&&!missionEpisode(this.mission)));
  if(this.cv.action==='paw'&&this.cv.actionAge<2)this.serial++;
  this.punchTime=this.cv.action==='paw'?.24*Math.max(.001,1-this.cv.actionAge/47):0;
  this.rollTime=this.cv.action==='roll'?.32*Math.max(.001,1-this.cv.actionAge/55):0;
  this.flush();
 }
}
