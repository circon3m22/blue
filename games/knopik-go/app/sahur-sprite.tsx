import type {AdventureFacing} from './adventure-projection';
import type {SahurKind} from './sahur-journal';
import type {SahurPart,SahurView,SahurAction} from './sahur-rig-types';
import {SahurBasePart} from './sahur-melee-art';
import {SahurArmorPart,SahurBossPulse} from './sahur-armor-art';
import {SahurRangedPart,SahurMuzzle,SahurPayload} from './sahur-ranged-art';
import {setSvgAttribute} from './svg-attribute';

type Model={kind:SahurKind;zone?:number};
const modelKey=({kind,zone=1}:Model)=>kind==='boss'?`boss-z${zone}`:kind;
const armed=(kind:SahurKind)=>kind==='gunner'||kind==='marksman';
const ranged=(kind:SahurKind)=>armed(kind)||kind==='demolisher';
const views:SahurView[]=['front','quarter','side','away','back'];
const parts:SahurPart[]=['legFar','legNear','armFar','body','weapon'];
// These are rig mesh identities, not gameplay roles. A bare shin does not change
// because its owner carries a pistol. Keep the public symbols per role/view so
// consumers never need to know about deduplication.
export function sahurMeshKey(kind:SahurKind,zone:number,part:SahurPart,view:SahurView){
 const gear=kind==='boss'?'boss'+zone:kind;
 if(part==='body')return gear+'/'+view;
 if(part==='weapon')return gear+'/weapon/'+(ranged(kind)?view:'bat');
 const outfit=ranged(kind)?'grunt':gear;
 if(part==='armFar'){
  const arm=view==='front'?'front':(kind==='boss'||kind==='armored')&&(view==='side'||view==='away')?'profile':'other';
  return outfit+'/arm/'+arm;
 }
 return outfit+'/'+part+'/'+(view==='front'||view==='back'?'end':'profile');
}
// Author each orthogonal/three-quarter drawing once per role PER SCENE, never per actor/frame.
export function SahurRigDefs({prefix,models,onlyView}:{prefix:string;models:readonly Model[];onlyView?:SahurView}){
 const unique=new Map(models.map(m=>[modelKey(m),m]));
 const masters=new Map<string,string>();
 return <defs data-sahur-defs="">{Array.from(unique,([key,{kind,zone=1}])=>(onlyView?[onlyView]:views).map(view=>{
   const base=prefix+'-sahur-'+key+'-'+view+'-';
   return <g key={base}>{parts.map(part=>{
     const id=base+part,mesh=sahurMeshKey(kind,zone,part,view),master=masters.get(mesh);
     if(master)return <use id={id} href={'#'+master} key={part}/>;
     masters.set(mesh,id);
     const props={kind,view,zone,part};return <g id={id} key={part}>
       {(!ranged(kind)||part!=='weapon')&&<SahurBasePart {...props}/>}
       {ranged(kind)&&<SahurRangedPart {...props}/>}
       {(kind==='boss'||kind==='armored')&&<SahurArmorPart {...props}/>}
     </g>;})}
     {armed(kind)&&<g id={base+'flash'}><SahurMuzzle kind={kind} view={view}/></g>}
     {kind==='demolisher'&&<g id={base+'payload'}><SahurPayload kind={kind} view={view}/></g>}
     {kind==='boss'&&zone>=2&&<g id={base+'pulse'}><SahurBossPulse view={view} zone={zone}/></g>}
   </g>;
 }))}</defs>;
}
const viewFor:Record<AdventureFacing,SahurView>={front:'front','front-right':'quarter','front-left':'quarter',right:'side',left:'side',back:'back','back-left':'away','back-right':'away'};
const gait=[0,1,1,0,-1,-1],lift=[0,3,5,0,-3,-5];
// The bases in the reference are deliberate: straight legs, feet pointing
// outward and an upright club. Motion is applied about the same local joints
// in every view, so the artwork never needs to be nudged to follow a pose.
function joints(kind:SahurKind,facing:AdventureFacing,action:SahurAction,step:number){
 const view=viewFor[facing], walking=action==='walk', stride=walking?gait[step%6]:0, rise=walking?lift[step%6]:0;
 const depth=view==='front'||view==='back', swing=(depth?5:view==='side'?18:12)*stride;
 const liftLeg=(s:number)=>{
  const hip=s*9,angle=-s*swing,shorten=Math.max(0,rise*s);
  if(!angle&&!shorten)return 'translate(0 0)';
  // A short swing leg stays welded at the hip. Translating the whole leg
  // would reveal a seam beneath the bark hem when the other foot is planted.
  return `translate(${hip} -22) rotate(${angle}) scale(1 ${(1-shorten/22).toFixed(2)}) translate(${-hip} 22)`;
 };
 const wind=action==='windup',hit=action==='strike',recoil=action==='recoil',reset=action==='reset';
 const gun=armed(kind),grenade=kind==='demolisher',phase=Math.min(2,step)+1;
 const rear=view==='away'||view==='back'||!ranged(kind)&&(view==='side'||hit||recoil);
 const rest=depth?-14:(kind==='marksman'?-23:-48);
 const pitch=gun?(wind?Math.min(-4,Math.round(rest*(1-phase/3))):hit?0:recoil?-11:reset?Math.round(rest*.5):rest+stride*2):grenade?(wind?-17*phase:hit?53:recoil?35:reset?12:stride*4):(wind?17*phase:hit?98:recoil?63:reset?24:stride*5);
 return {view,rear,mirror:facing==='left'||facing.endsWith('-left')?'scale(-1 1)':'scale(1 1)',
  near:liftLeg(1),far:liftLeg(-1),bob:`translate(0 ${walking&&Math.abs(rise)===5?-1:0})`,
  arm:`rotate(${-stride*8+(wind?phase*2:hit?-7:0)} -15 -52)`,
  // Firearms are level on the discharge; recoil brings the hand and muzzle
  // back together next beat. The idle club tests the untouched reference.
  wield:`translate(${gun&&recoil&&!depth?-3:0} ${gun&&recoil&&depth?(rear?2:-2):0}) rotate(${pitch} 15 -52)`};
}
export function SahurRig({prefix,kind,zone=1,facing='front',action='idle',step=0,flash=true}:Model&{prefix:string;facing?:AdventureFacing;action?:SahurAction;step?:number;flash?:boolean}){
 const p=joints(kind,facing,action,step),base='#'+prefix+'-sahur-'+modelKey({kind,zone})+'-',ref=(part:string)=>base+p.view+'-'+part;
 return <g data-sahur-rig={kind} data-rig-base={base} aria-hidden="true">
   <path d="M-19-3h38v2h5v5h-5v2h-38V4h-5v-5h5Z" fill="#20232e55"/>
   <g data-rig-mirror="" transform={p.mirror}>
    <use data-rig-part="legFar" href={ref('legFar')} transform={p.far}/>
    <use data-rig-part="legNear" href={ref('legNear')} transform={p.near}/>
    <g data-rig-upper="" transform={p.bob}>
     <use data-rig-part="armFar" href={ref('armFar')} transform={p.arm}/>
     <use data-rig-part="body" data-rig-front-body="" href={ref('body')} display={p.rear?'none':'inline'}/>
     <g data-rig-joint="weapon" transform={p.wield}>
      <use data-rig-part="weapon" href={ref('weapon')}/>
      {kind==='demolisher'&&<use data-rig-part="payload" href={ref('payload')} display={action==='strike'||action==='recoil'?'none':'inline'}/>}
      {armed(kind)&&<use data-rig-part="flash" href={ref('flash')} display={action==='strike'&&flash?'inline':'none'}/>}
     </g>
     <use data-rig-part="body" data-rig-rear-body="" href={ref('body')} display={p.rear?'inline':'none'}/>
     {kind==='boss'&&zone>=2&&<use data-rig-part="pulse" href={ref('pulse')} display={action==='strike'&&flash?'inline':'none'}/>}
    </g>
   </g>
 </g>;
}

// The engine owns the clock. Only cached references are written, only on quantized pose changes.
export class SahurRigAnimator{
 private base:string;private kind:SahurKind;
 private mirror:Element|null;private upper:Element|null;private weapon:Element|null;private bodyFront:Element|null;private bodyRear:Element|null;
 private pieces:{node:Element;part:string}[];private far:Element|null;private near:Element|null;private arm:Element|null;private flash:Element|null;private pulse:Element|null;private payload:Element|null;
 private view?:SahurView;private rear?:boolean;facing?:AdventureFacing;private action?:SahurAction;private step=-1;private flashing=false;
 constructor(node:Element){
  this.base=node.getAttribute('data-rig-base')!;this.kind=node.getAttribute('data-sahur-rig') as SahurKind;
  const one=(s:string)=>node.querySelector(s),part=(s:string)=>one('[data-rig-part="'+s+'"]');
  this.mirror=one('[data-rig-mirror]');this.upper=one('[data-rig-upper]');this.weapon=one('[data-rig-joint="weapon"]');
  this.bodyFront=one('[data-rig-front-body]');this.bodyRear=one('[data-rig-rear-body]');
  this.far=part('legFar');this.near=part('legNear');this.arm=part('armFar');this.flash=part('flash');this.pulse=part('pulse');this.payload=part('payload');
  this.pieces=Array.from(node.querySelectorAll('[data-rig-part]'),p=>({node:p,part:p.getAttribute('data-rig-part')!}));
 }
 paint(facing:AdventureFacing,action:SahurAction,step:number,flash:boolean){
  if(this.facing===facing&&this.action===action&&this.step===step&&this.flashing===flash)return;
  const p=joints(this.kind,facing,action,step),set=setSvgAttribute;
  if(this.view!==p.view){
   for(const {node,part} of this.pieces)set(node,'href',this.base+p.view+'-'+part);
   this.view=p.view;
  }
  if(this.rear!==p.rear){
   set(this.bodyFront,'display',p.rear?'none':'inline');set(this.bodyRear,'display',p.rear?'inline':'none');this.rear=p.rear;
  }
  set(this.mirror,'transform',p.mirror);set(this.far,'transform',p.far);set(this.near,'transform',p.near);set(this.upper,'transform',p.bob);
  set(this.arm,'transform',p.arm);set(this.weapon,'transform',p.wield);
  set(this.flash,'display',action==='strike'&&flash?'inline':'none');set(this.pulse,'display',action==='strike'&&flash?'inline':'none');
  set(this.payload,'display',action==='strike'||action==='recoil'?'none':'inline');
  this.facing=facing;this.action=action;this.step=step;this.flashing=flash;
 }
}
