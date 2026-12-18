import {createMission,validMissionSave,serializeMission,missionView,stepMission,missionMotion,missionSpawn,missionEpisode,leaveMissionEpisode,missionSpeed} from './missions';
import {createCombat,combatSave,combatView,stepCombat,selectSkill,resetSkills,setAssist} from './combat';
import {BUGGY_START,moveOnIsland,stepFieldNotes} from './world';
import {campaignStore} from './save';
import type {IslandControls} from './controls';
export class IslandSession {
 store; mission; combat; player; notes:Set<string>;
 time=0;distance=0;facing={x:0,y:1};moving=false;punchTime=0;rollTime=0;serial=0;toast='';toastUntil=0; log:string[]=[];
 buggy={...BUGGY_START,angle:0,riding:false}; private buggyUsed=false; private staged=false;
 mobile=false;visible:null|((x:number,y:number)=>boolean)=null;dirty=true;notice='';lastContext:any; hud; cv; paused=false; audio:((id:string)=>void)|null=null;
 constructor(store=campaignStore(()=>localStorage,validMissionSave)){
  this.store=store;this.mission=createMission(store.initial?.mission);this.combat=createCombat(store.initial?.combat);
  this.notes=new Set(store.initial?.notes??[]);this.player={...missionSpawn(this.mission)};this.hud=missionView(this.mission,this.player);this.combat.milestones=this.hud.milestones;this.combat.learned=this.combat.learned.slice(0,this.hud.milestones);this.cv=combatView(this.combat);
  if(this.hud.chapter==='lighthouse_sled')this.stageBuggy();
 }
 get target(){return this.hud.target;}
 stageBuggy(){if(!this.staged&&!this.buggyUsed){this.buggy.x=4470;this.buggy.y=1080;}this.staged=true;}
 say=(s:string)=>{if(!s)return;this.toast=s;this.toastUntil=this.time+Math.max(4,Math.min(11,s.length/13));if(this.log.at(-1)!==s)this.log=[...this.log.slice(-19),s];};
 save=()=>{this.dirty=true};
 flush(){if(!this.dirty)return;this.dirty=false;this.store.write(serializeMission(this.mission),combatSave(this.combat),[...this.notes]);this.notice=this.store.warning;}
 warp=(x:number,y:number)=>{if(Number.isFinite(x)&&Number.isFinite(y)){this.player.x=x;this.player.y=y;if(this.buggy.riding)Object.assign(this.buggy,{x,y});}};
 respawn=()=>{this.mission=createMission(serializeMission(this.mission));const p=missionSpawn(this.mission);this.buggy.riding=false;this.warp(p.x,p.y);this.hud=missionView(this.mission,this.player);this.say('Передышка. Кнопик снова на безопасной площадке.');};
 skill(id:string){if(selectSkill(this.combat,id)){this.save();this.flush();}this.cv=combatView(this.combat);}
 respec(){resetSkills(this.combat);this.save();this.flush();this.cv=combatView(this.combat);}
 assist(value:boolean){setAssist(this.combat,value);this.save();this.flush();this.cv=combatView(this.combat);}
 exitEpisode(){if(!this.lastContext)return;leaveMissionEpisode(this.mission,this.lastContext);this.hud=missionView(this.mission,this.player);this.save();this.flush();}
 vehicle(){return !missionEpisode(this.mission)&&this.hud.vehicleAllowed!==false&&!this.hud.autoRide&&(this.buggy.riding||Math.hypot(this.player.x-this.buggy.x,this.player.y-this.buggy.y)<100);}
 toggleVehicle(){if(!this.vehicle())return false;this.buggyUsed=true;this.buggy.riding=!this.buggy.riding;this.say(this.buggy.riding?'За рулём. B — выйти из багги.':'Кнопик вышел из багги.');return true;}
 move=(dx:number,dy:number)=>{
   const p=this.player;const to=missionMotion(this.mission,p,{x:p.x+dx,y:p.y+dy});
   const result=missionEpisode(this.mission)||this.hud.autoRide?to:moveOnIsland(p.x,p.y,to.x-p.x,to.y-p.y,this);
   this.distance+=Math.hypot(result.x-p.x,result.y-p.y);Object.assign(p,result);
   if(this.buggy.riding)Object.assign(this.buggy,{...p,angle:Math.atan2(this.facing.y,this.facing.x)});
 };
 step(input:ReturnType<IslandControls['sample']>,dt:number){
  if(this.paused)return;this.time+=dt;
  const {dx,dy}=input;this.moving=Math.hypot(dx,dy)>.08;
  if(this.moving){const n=Math.hypot(dx,dy);this.facing={x:dx/n,y:dy/n};}
  const before=this.hud;
  if(this.buggy.riding&&!this.vehicle())this.buggy.riding=false;
  if(input.buggy||input.interact&&!before.prompt&&this.vehicle()){if(this.toggleVehicle())input.interact=false;}
  if(this.moving&&!(this.mission.ride>0)){const speed=(this.buggy.riding?395:input.sprint?181:130)*missionSpeed(this.mission);this.move(dx*dt*speed,dy*dt*speed);}
  const ctx={...input,mobile:this.mobile,visible:(x:number,y:number)=>!this.visible||this.visible(x,y),hasResonator:before.milestones>0,dt,time:this.time,player:this.player,facing:this.facing,encounter:before.encounter??null,milestones:before.milestones,
    encounterCleared:this.cv.cleared&&this.cv.encounter===before.encounter,choice:null,say:this.say,save:this.save,warp:this.warp,respawn:this.respawn,move:this.move,
    worldMove:(x:number,y:number,dx:number,dy:number)=>missionEpisode(this.mission)?missionMotion(this.mission,{x,y},{x:x+dx,y:y+dy}):moveOnIsland(x,y,dx,dy,this),
    sound:(id:string)=>this.audio?.(id), riding:this.buggy.riding};
  this.lastContext=ctx;
  stepMission(this.mission,ctx);
  this.hud=missionView(this.mission,this.player);
  if(this.hud.chapter==='lighthouse_sled'&&!this.staged)this.stageBuggy();
  stepCombat(this.combat,{...ctx,encounter:this.hud.encounter??null,milestones:this.hud.milestones});
  this.cv=combatView(this.combat);
  stepFieldNotes(this,ctx,Boolean(input.interact&&!before.prompt&&before.chapter===this.hud.chapter&&!missionEpisode(this.mission)));
  if(this.cv.action==='paw'&&this.cv.actionAge<2)this.serial++;
  this.punchTime=this.cv.action==='paw'?.24*Math.max(.001,1-this.cv.actionAge/47):0;
  this.rollTime=this.cv.action==='roll'?.32*Math.max(.001,1-this.cv.actionAge/55):0;
  this.flush();
 }
}
