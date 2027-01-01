import {DungeonWindow} from "./dungeon-window";
import {getVisualProfile} from "./graphics-quality";
import {SvgPoolVisibility} from "./svg-attribute";
import { isFirearm, FIREARMS, firearmTrajectory, firearmAim,firearmMuzzle } from "./dungeon-aim";
import type { AdventureEngine } from "./adventure-engine";
import { projectAdventureY } from "./adventure-projection";
import { dungeonExitTarget, exitPointerPose, type CameraRect } from "./dungeon-navigation";
import { DungeonEnergyRenderer } from "./dungeon-energy-art";
const set=(n:Element|null,key:string,value:string)=>{if(n&&n.getAttribute(key)!==value)n.setAttribute(key,value);};
const show=(n:Element|null,value:boolean)=>set(n,"display",value?"inline":"none");
const all=(n:Element,s:string)=>Array.from(n.querySelectorAll(s));
const effectParts=['smoke','fire','ring','debris','hit','dust','heal','shell'] as const;
const effectMask={blast:15,hit:16,spark:16,dash:32,heal:64,shell:128} as const;
function bindEffectArt(node:Element){return {
  fire:node.querySelector('[data-fx-fire]'),smoke:node.querySelector('[data-fx-smoke]'),
  ring:node.querySelector('[data-fx-ring]'),debris:node.querySelector('[data-fx-debris]'),
  fragments:all(node,'[data-fx-fragment]'),hit:node.querySelector('[data-fx-hit]'),
  dust:node.querySelector('[data-fx-dust]'),heal:node.querySelector('[data-fx-heal]'),shell:node.querySelector('[data-fx-shell]'),
};}
export class DungeonRenderer{
  private effectSources:(Element|null)[];
  private poolVisibility=new SvgPoolVisibility();
  private roomDetails:{node:Element;room:number}[]=[];
  private detailRoom=-1;
  private detailLayout:AdventureEngine['levelData']|null=null;
  private window=new DungeonWindow();
  private floors:Element[];
  private roomWalls:Element[];
  private passageWalls:Element[];
  private aimKey='';
  private aimLayout:AdventureEngine['levelData']|null=null;
  private coverVisible:boolean[]=[];
  private currentVisible:boolean[]=[];
  private exitLabel:Element|null;
  private energy: DungeonEnergyRenderer;
  private aim:Element|null=null;private aimRays:Element[]=[];private aimImpact:Element|null=null;private aimBlast:Element|null=null;
  private firstWater:Element[]=[];private firstPower:Element[]=[];private firstWarning:Element[]=[];private firstBlades:Element[]=[];
  private tasks;private hazards;private covers;private kits;private currents;private fx;private arcs;private goals;private exitReady;private warnings;private pickups;private ingredients:Element[]=[];private exitPointer;private exitPointerShape;
  constructor(private svg:SVGSVGElement,private reduced=false,scenery:SVGSVGElement|null=null,private waterPlane:SVGSVGElement|null=null){
    const floorPlane=waterPlane??scenery??svg;
    this.floors=all(floorPlane,"[data-dungeon-floor]");
    this.roomWalls=all(floorPlane,"[data-dungeon-room-wall]");
    this.passageWalls=all(floorPlane,"[data-dungeon-passage-wall]");
    this.exitLabel=svg.querySelector("[data-exit-pointer-label]");
    this.roomDetails=[...all(svg,"[data-room-detail]"),...(scenery?all(scenery,"[data-room-detail]"):[])].map(node=>({node,room:Number(node.getAttribute("data-room-detail"))}));
    this.energy=new DungeonEnergyRenderer(svg,reduced);
    this.aim=svg.querySelector("[data-firearm-aim]");this.aimRays=all(svg,"[data-aim-ray]");this.aimImpact=svg.querySelector("[data-aim-impact]");this.aimBlast=svg.querySelector("[data-aim-blast]");
    this.firstWater=all(svg,"[data-first-water]");this.firstPower=all(svg,"[data-first-power]");this.firstWarning=all(svg,"[data-first-warning]");this.firstBlades=all(svg,"[data-first-pump-blade]");
    this.tasks=all(svg,"[data-dungeon-task]").map(node=>({node,flags:-1,progress:NaN,ready:node.querySelector("[data-task-ready]"),done:node.querySelector("[data-task-done]"),running:node.querySelector("[data-task-running]"),progressNode:node.querySelector("[data-task-progress]"),danger:node.querySelector("[data-charge-danger]")}));
    this.hazards=all(svg,"[data-dungeon-hazard]").map(node=>({node,visible:true,flags:-1,body:node.querySelector("[data-hazard-body]"),warning:node.querySelector("[data-hazard-warning]"),active:node.querySelector("[data-hazard-active]")}));
    this.covers=all(svg,"[data-dungeon-cover]");this.kits=all(svg,"[data-dungeon-medkit]");this.currents=all(waterPlane??svg,"[data-current-bed]");
    const prototype=svg.querySelector('[data-dungeon-effect-prototype]');
    this.effectSources=prototype?effectParts.map(k=>prototype.querySelector(`[data-fx-${k}]`)):[];
    this.fx=all(svg,'[data-dungeon-effect]').map(node=>{
      const art=node.firstElementChild?bindEffectArt(node):{fire:null,smoke:null,ring:null,debris:null,fragments:[],hit:null,dust:null,heal:null,shell:null};
      const mask=prototype?effectParts.reduce((bits,k,j)=>bits|(!this.effectSources[j]||art[k]?1<<j:0),0):255;
      return {node,art,mask};
    });
    this.arcs=all(svg,"[data-dungeon-arc]").map(node=>({node,outer:node.querySelector("[data-arc-outer]"),inner:node.querySelector("[data-arc-inner]")}));
    this.warnings=all(svg,"[data-grenade-warning]");this.goals=svg.querySelector("[data-dungeon-goal]");this.exitReady=svg.querySelector("[data-exit-ready]");
    this.pickups=all(svg,"[data-chest-pickup]").map(node=>({node,coins:node.querySelector("[data-loot-coins]"),auraToken:node.querySelector("[data-loot-aura-token]"),items:all(node,"[data-loot-item]"),sparkles:node.querySelector("[data-loot-sparkles]"),aura:node.querySelector("[data-loot-aura]")}));
    this.ingredients=all(svg,"[data-dungeon-ingredient]");
    this.exitPointer=svg.querySelector("[data-exit-pointer]");this.exitPointerShape=svg.querySelector("[data-exit-pointer-shape]");
  }
  paint(engine:AdventureEngine,camera:CameraRect,sharedAim?:number,visibleCamera=camera){
    const windowChanged=engine.area==="sewer"&&this.window.update(visibleCamera);
    const layoutChanged=this.detailLayout!==engine.levelData;
    if(engine.area==="sewer"&&(windowChanged||layoutChanged||this.detailRoom!==engine.room)){
      this.detailRoom=engine.room;this.detailLayout=engine.levelData;
      // Preserve source lights reaching adjacent passages, but keep detail
      // visible in every room that the camera can actually see, even if it is
      // not connected to the active room by a single door.
      const visible=new Set([engine.room]);
      for(const gate of engine.levelData.gates){if(gate.from===engine.room)visible.add(gate.to);if(gate.to===engine.room)visible.add(gate.from);}
      engine.levelData.rooms.forEach((rect,i)=>{if(this.window.intersects(rect))visible.add(i);});
      for(const detail of this.roomDetails)show(detail.node,visible.has(detail.room));
    }
    const minimal=getVisualProfile().detail===0;
    this.energy.paint(engine);
    set(this.svg,"data-game-phase",engine.phase);
    set(this.waterPlane,"data-game-phase",engine.phase);
    const runtime=engine.dungeon;
    const aimVisible=engine.area==="sewer"&&engine.phase==="playing"&&isFirearm(engine.weapon);show(this.aim,aimVisible);
    if(aimVisible&&isFirearm(engine.weapon)){
      const aimAngle=sharedAim??firearmAim(engine).angle;
      // A stationary guide is exactly reusable; include dynamic collision state
      // rather than relying on time or an approximate position threshold.
      const aimKey=[engine.weapon,engine.player.x,engine.player.y,aimAngle,engine.room,runtime?.geometryRevision,engine.cleared.join(','),runtime?.tasks.map(t=>Number(t.done)).join(''),runtime?.destroyed.map(Number).join(''),engine.barrels.map(b=>`${b.x},${b.y},${b.active}`).join(';'),engine.chests.map(c=>`${c.x},${c.y}`).join(';'),engine.enemies.filter(e=>e.hp>0&&e.awake!==false&&e.room===engine.room).map(e=>`${e.x},${e.y},${e.boss}`).join(';')].join('|');
      if(this.aimLayout!==engine.levelData||this.aimKey!==aimKey){
      this.aimLayout=engine.levelData;this.aimKey=aimKey;
      const spread=FIREARMS[engine.weapon].spread,muzzle=firearmMuzzle(engine,aimAngle);
      let central:ReturnType<typeof firearmTrajectory>|undefined;
      this.aimRays.forEach((node,i)=>{show(node,i<spread.length);if(i>=spread.length)return;const ray=firearmTrajectory(engine,spread[i],aimAngle,muzzle);if(spread[i]===0)central=ray;set(node,"d",`M${ray.startX.toFixed(1)} ${projectAdventureY(ray.startY).toFixed(1)}L${ray.x.toFixed(1)} ${projectAdventureY(ray.y).toFixed(1)}`);});
      const ray=central??firearmTrajectory(engine,0,aimAngle,muzzle);const end=`translate(${ray.x.toFixed(1)} ${projectAdventureY(ray.y).toFixed(1)})`;set(this.aimImpact,"transform",end);set(this.aimBlast,"transform",end);show(this.aimBlast,engine.weapon==="launcher");
      }
      set(this.aim,"opacity",engine.punchCooldown>0?".4":".85");
    }else this.aimKey="";
    const finished=engine.levelGoalsDone;
    if(runtime){
      const level=engine.levelData;
      // Only presentation is culled. Physics, task state and timers stay live.
      if(windowChanged||layoutChanged){
        this.floors.forEach((node,i)=>this.poolVisibility.set(node,!!level.floors[i]&&this.window.intersects(level.floors[i])));
        this.roomWalls.forEach((node,i)=>{const r=level.rooms[i];this.poolVisibility.set(node,!!r&&this.window.intersects({x:r.x-16,y:r.y-32,w:r.w+32,h:r.h+48}));});
        this.passageWalls.forEach((node,i)=>{const r=level.floors[level.rooms.length+i];this.poolVisibility.set(node,!!r&&this.window.intersects({x:r.x-10,y:r.y-10,w:r.w+20,h:r.h+20}));});
        this.covers.forEach((_,i)=>{this.coverVisible[i]=!!level.solids[i]&&this.window.intersects(level.solids[i]);});
        // Hidden SVG groups stop their looping water animations. The dungeon
        // engine still simulates every current and updates task state.
        this.currents.forEach((_,i)=>{this.currentVisible[i]=!!level.currents[i]&&this.window.intersects(level.currents[i]);});
        this.hazards.forEach((n,i)=>{
          n.visible=!!level.hazards[i]&&this.window.intersects(level.hazards[i]);
          this.poolVisibility.set(n.node,n.visible);
        });
      }
      if(engine.level===1){const dry=!!runtime.tasks[1]?.done,powered=!!runtime.tasks[2]?.done,running=powered||!!runtime.tasks[2]?.active;
        this.firstWater.forEach(n=>set(n,"opacity",dry?".12":".8"));this.firstPower.forEach(n=>show(n,powered));this.firstWarning.forEach(n=>show(n,!powered));
        this.firstBlades.forEach(n=>set(n,"transform",running&&!this.reduced?`rotate(${(engine.time*220%360).toFixed(1)})`:""));
      }
      this.tasks.forEach((n,i)=>{
        const state=runtime.tasks[i],task=level.tasks[i];
        if(!state)return;
        const ready=runtime.available(i);
        const flags=Number(ready)+2*Number(state.done)+4*Number(state.active);
        if(n.flags!==flags){
          n.flags=flags;
          show(n.node,!((task.kind==="key"||task.kind==="charge")&&state.done));
          show(n.ready,ready);show(n.done,state.done);
          show(n.running,state.active&&(task.kind==="hold"||task.kind==="repair"||task.kind==="survey"));
          show(n.danger,state.active&&task.kind==="charge");
        }
        if(n.progress!==state.progress){
          n.progress=state.progress;
          set(n.progressNode,"stroke-dasharray",`${Math.min(214,214*state.progress/(task.duration??12)).toFixed(1)} 214`);
        }
      });
      this.hazards.forEach((n,i)=>{
        if(!n.visible)return;
        const state=runtime.hazardPhase(i,engine.time),h=level.hazards[i];
        const gone=h.kind==="mine"&&(runtime.mines[i].spent||h.disabledBy!==undefined&&runtime.tasks[h.disabledBy].done);
        const flags=(state==="warning"?1:state==="active"?2:0)+(gone?4:0);
        if(flags===n.flags)return;
        n.flags=flags;
        show(n.warning,state==="warning");show(n.active,state==="active");show(n.body,!gone);
      });
      this.covers.forEach((n,i)=>this.poolVisibility.set(n,this.coverVisible[i]&&!runtime.destroyed[i]));
      this.kits.forEach((n,i)=>this.poolVisibility.set(n,runtime.medkits[i]));
      this.currents.forEach((n,i)=>{const c=level.currents[i];this.poolVisibility.set(n,this.currentVisible[i]&&(c.disabledBy===undefined||!runtime.tasks[c.disabledBy].done));});
      show(this.exitReady,finished);show(this.goals,engine.area==="sewer"&&!finished);const goal=engine.dungeonGoal;set(this.goals,"transform",`translate(${goal.x} ${projectAdventureY(goal.y)})`);
    }else show(this.goals,false);
    show(this.exitPointer,finished&&engine.phase==="playing");
    if(finished){const pose=exitPointerPose(camera,engine.player,dungeonExitTarget(engine));set(this.exitPointer,"transform",`translate(${pose.x.toFixed(2)} ${pose.y.toFixed(2)})`);set(this.exitPointerShape,"transform",`rotate(${pose.angle.toFixed(2)})`);set(this.exitLabel,"y",pose.y>camera.y+camera.h-150?"-39":"42");}
    this.ingredients.forEach((n,i)=>show(n,!!engine.ingredientPickups[i]&&!engine.ingredientPickups[i].collected));
    this.pickups.forEach((n,i)=>{const chest=engine.chests[i],d=chest?.drop;const visible=!!d?.active&&(!runtime||this.window.intersectsProjectedEffect(d.x,projectAdventureY(d.y)-d.z,90));this.poolVisibility.set(n.node,visible);if(!visible||!d)return;set(n.node,"transform",`translate(${d.x.toFixed(2)} ${(projectAdventureY(d.y)-d.z).toFixed(2)})`);show(n.coins,chest.loot.kind==="coins");show(n.auraToken,chest.loot.kind==="aura");for(const item of n.items)show(item,chest.loot.kind==="buff"&&item.getAttribute("data-loot-item")===chest.loot.buff);set(n.sparkles,"transform",this.reduced?"":"rotate("+(Math.sin(d.age*4)*15).toFixed(1)+")");set(n.aura,"opacity",this.reduced?".2":String(.13+Math.abs(Math.sin(d.age*4))*.15));});
    this.fx.forEach((slot,i)=>{
      const e=engine.effects.pool[i],y=projectAdventureY(e.y);
      // Let the entire plume, smoke and debris cross the screen edge before culling.
      const visible=e.active&&(!runtime||this.window.intersectsProjectedEffect(e.x,y,112+2*e.radius));
      this.poolVisibility.set(slot.node,visible);if(!visible)return;
      const mask=effectMask[e.kind];
      if((slot.mask&mask)!==mask){
        // Materialize only visible kinds (a shell needs no blast/debris).
        // Keep the original SVG stacking order even when a slot changes kind.
        let anchor:Element|null=null;
        for(let j=effectParts.length-1;j>=0;j--){
          const key=effectParts[j],bit=1<<j,source=this.effectSources[j];
          if(!(slot.mask&bit)&&(mask&bit)&&source){
            const copy=source.cloneNode(true) as Element;
            slot.node.insertBefore(copy,anchor);slot.art[key]=copy;
            if(key==='debris')slot.art.fragments=all(copy,'[data-fx-fragment]');
          }
          if(slot.art[key])anchor=slot.art[key];
        }
        slot.mask|=mask;
      }
      const n=slot.art,age=e.age,r=e.radius/68;set(slot.node,"transform",`translate(${e.x} ${y})`);
      if(minimal){
        show(n.fire,e.kind==="blast");show(n.hit,e.kind==="hit"||e.kind==="spark");show(n.heal,e.kind==="heal");
        for(const optional of [n.smoke,n.ring,n.debris,n.dust,n.shell])show(optional,false);
        set(n.fire,"transform",`scale(${r})`);set(n.fire,"opacity",String(Math.max(0,1-age/.6)));
        set(n.hit,"transform","scale(1)");set(n.hit,"opacity","1");set(n.heal,"transform","translate(0 -10)");set(n.heal,"opacity","1");return;
      }

      show(n.fire,e.kind==="blast"&&age<.45);show(n.smoke,e.kind==="blast"&&age>.09);show(n.ring,e.kind==="blast"&&age<.43);show(n.debris,e.kind==="blast"&&age<.7&&!this.reduced);show(n.hit,e.kind==="hit"||e.kind==="spark");show(n.dust,e.kind==="dash");show(n.heal,e.kind==="heal");show(n.shell,e.kind==="shell");
      // Hidden branches of a reused slot need no transforms; a new kind is fully
      // painted before it becomes visible. Keep every visible effect unchanged.
      if(e.kind==="blast"){
        if(age<.45){set(n.fire,"transform",`scale(${(r*(this.reduced?1:.35+Math.min(.26,age)*4.8)).toFixed(3)})`);set(n.fire,"opacity",String(Math.max(0,1-age/.45)));}
        if(age<.43){set(n.ring,"transform",`scale(${(r*(.3+age*3.7)).toFixed(3)})`);set(n.ring,"opacity",String(Math.max(0,1-age/.43)));}
        if(age>.09){set(n.smoke,"transform",`translate(${Math.sin(e.seed)*age*20} ${-age*55}) scale(${r*(.65+age*.9)})`);set(n.smoke,"opacity",String(Math.max(0,.6-age*.54)));}
        if(age<.7&&!this.reduced)n.fragments.forEach((f,j)=>{const angle=j*Math.PI/4+e.seed*.7,travel=Math.min(.6,age);set(f,"transform",`translate(${Math.cos(angle)*travel*e.radius*1.65} ${Math.sin(angle)*travel*e.radius- Math.sin(travel/.7*Math.PI)*38}) rotate(${j*33+age*440})`);set(f,"opacity",String(Math.max(0,1-age/.7)));});
      }else if(e.kind==="hit"||e.kind==="spark"){
        set(n.hit,"transform",`scale(${.35+age*2.1}) rotate(${e.seed*17})`);set(n.hit,"opacity",String(Math.max(0,1-age/.3)));
      }else if(e.kind==="dash"){
        set(n.dust,"transform",`scale(${.7+age*1.8})`);set(n.dust,"opacity",String(Math.max(0,1-age/.32)));
      }else if(e.kind==="heal"){
        set(n.heal,"transform",`translate(0 ${-age*55})`);set(n.heal,"opacity",String(Math.max(0,1-age/.65)));
      }else if(e.kind==="shell"){
        set(n.shell,"transform",`translate(${14+age*23} ${age*20-Math.sin(Math.min(1,age/.8)*Math.PI)*18}) rotate(${age*400+e.seed*17})`);set(n.shell,"opacity",String(Math.max(0,1-age/.8)));
      }
    });
    this.arcs.forEach((n,i)=>{const l=engine.effects.links[i];const dx=l.tx-l.x,dy=projectAdventureY(l.ty-l.y),normal=Math.max(1,Math.hypot(dx,dy));const visible=l.active&&(!runtime||this.window.intersectsProjectedEffect(l.x+dx/2,projectAdventureY(l.y)+dy/2,normal/2+20));this.poolVisibility.set(n.node,visible);if(!visible)return;let path=`M${l.x} ${projectAdventureY(l.y)}`;for(let j=1;j<7;j++){const offset=j===6?0:this.reduced?j%2?5:-5:Math.sin(j*2+engine.time*40)*9;path+=`L${l.x+dx*j/6-dy/normal*offset} ${projectAdventureY(l.y)+dy*j/6+dx/normal*offset}`;}set(n.outer,"d",path);set(n.inner,"d",path);set(n.node,"opacity",String(Math.max(0,1-l.age/.23)));});
    this.warnings.forEach((n,i)=>{const b=engine.bullets[i];const grenade=!!b&&b.active&&b.kind==="grenade"&&b.owner==="enemy";const visible=grenade&&(!runtime||this.window.intersectsProjectedEffect(b.x+b.vx*b.life,projectAdventureY(b.y+b.vy*b.life),(b.splash??78)+12));this.poolVisibility.set(n,visible);if(visible){set(n,"transform",`translate(${b.x+b.vx*b.life} ${projectAdventureY(b.y+b.vy*b.life)})`);set(n,"rx",String(b.splash??78));set(n,"ry",String((b.splash??78)*.82));}});
  }
}
