import {KnopikSkinPainter} from "./knopik-skins.ts";
import { EMPTY_EQUIPMENT, type KnopikEquipment } from "./knopik-equipment-state.ts";
import { firearmAim } from "./dungeon-aim";
import {KNOPIK_STRIDE} from "./knopik-gait";
import { knopikRollPose } from "./knopik-roll";
import type { AdventureEngine } from "./adventure-engine.ts";
import { ADVENTURE_DEPTH, type AdventureFacing } from "./adventure-projection.ts";
import { stableSahurFacing as stableActorFacing } from "./sahur-animation.ts";
import type { KnopikRigDirection } from "./knopik-adventure-art";

type Point = { x:number; y:number };
const point=(x:number,y:number):Point=>({x:Math.round(x),y:Math.round(y)});
const set=(node:Element|null,name:string,value:string)=>{if(node && node.getAttribute(name)!==value)node.setAttribute(name,value);};
const translate=(p:Point)=>`translate(${p.x} ${p.y})`;
const RIGS:Record<KnopikRigDirection,{shoulders:Point[];hands:Point[];hips:number[];tail:Point}>={
  front:{shoulders:[point(-24,-62),point(24,-62)],hands:[point(-29,-35),point(29,-35)],hips:[-13,13],tail:point(-30,-45)},
  back:{shoulders:[point(-24,-62),point(24,-62)],hands:[point(-30,-36),point(34,-38)],hips:[-13,13],tail:point(0,-42)},
  side:{shoulders:[point(-12,-62),point(20,-61)],hands:[point(2,-38),point(31,-35)],hips:[-8,12],tail:point(-31,-46)},
  "front-diagonal":{shoulders:[point(-16,-65),point(23,-60)],hands:[point(-21,-40),point(31,-34)],hips:[-10,14],tail:point(-27,-44)},
  "back-diagonal":{shoulders:[point(-15,-65),point(23,-60)],hands:[point(-19,-40),point(31,-36)],hips:[-10,14],tail:point(-12,-40)},
};
export function knopikRigDirection(facing:AdventureFacing):KnopikRigDirection {
  return facing==="left"||facing==="right"?"side":facing.startsWith("front-")?"front-diagonal":facing.startsWith("back-")?"back-diagonal":facing==="back"?"back":"front";
}
/** One stepped path joins the same joints in every frame. */
export function pixelBonePath(points:Point[],width:number,endWidth=width) {
  const half=Math.max(width,endWidth)/2,x0=Math.floor((Math.min(...points.map(p=>p.x))-half)/2)*2,x1=Math.ceil((Math.max(...points.map(p=>p.x))+half)/2)*2;
  const y0=Math.floor((Math.min(...points.map(p=>p.y))-half)/2)*2,y1=Math.ceil((Math.max(...points.map(p=>p.y))+half)/2)*2;
  const taper=(endWidth-width)/(2*Math.max(1,points.length-1));
  const segments=points.slice(1).map((b,i)=>{
    const a=points[i],dx=b.x-a.x,dy=b.y-a.y;
    return {a,dx,dy,denominator:Math.max(1,dx*dx+dy*dy),radius:width/2+i*taper};
  });
  const contains=(x:number,y:number)=>{
    for(const {a,dx,dy,denominator,radius} of segments){
      const px=x+1-a.x,py=y+1-a.y,t=Math.max(0,Math.min(1,(px*dx+py*dy)/denominator));
      const size=radius+t*taper;
      if((px-dx*t)**2+(py-dy*t)**2<=size*size)return true;
    }return false;
  };
  let path="";
  // The output is one filled span per row. Interior pixels cannot change either edge.
  for(let y=y0;y<y1;y+=2){let left=x0,right=x1-2;
    while(left<x1&&!contains(left,y))left+=2;
    if(left>=x1)continue;
    while(right>left&&!contains(right,y))right-=2;
    const span=right+2-left;path+=`M${left} ${y}h${span}v2h-${span}Z`;
  }
  return path;
}
export type KnopikAnimationState=Pick<AdventureEngine,"player"|"area"|"weapon"|"punchTime"|"punchSerial"|"walkDistance"|"moving"|"dodgeTime"|"checkpoint"|"tutorialOpened">&{skiing?:{lean:number;brake:number;tuck:number;polePhase:number;poleTips?:Point[];suspension?:number;air:number;stride:number;dismount:number};sprint?:number;gaitWeight?:number;gaitLoad?:number;windMotion?:number;snowShake?:number;skiFall?:number;swimming?:number;swimStroke?:number;climbPhase?:number;jumpPose?:{crouch:number;rise:number;airborne:boolean;recover:number};movementAngle?:number;aimAngle?:number;equipment?:KnopikEquipment;surgeTime?:number;time?:number;seated?:boolean;carrying?:boolean;working?:{kind:string;elapsed:number;progress:number}};
function skiEase(start:number,end:number,value:number){
  const t=Math.max(0,Math.min(1,(value-start)/(end-start)));
  return t*t*(3-2*t);
}
export function knopikMotion(engine:KnopikAnimationState,facing:AdventureFacing,reduced=false,aimAngle=engine.aimAngle??engine.player.angle) {
  const rig=knopikRigDirection(facing),base=RIGS[rig],back=facing.startsWith("back"),side=rig==="side",diagonal=rig.endsWith("diagonal"),mirror=facing==="left"||facing.endsWith("-left")?-1:1;
  const weapon=engine.area==="sewer"?engine.weapon:"fist",armed=weapon!=="fist",attacking=engine.punchTime>0;
  const ski=engine.skiing,phasePole=ski?.polePhase??1;
  const compression=reduced?0:ski?.suspension??0;
  const reach=skiEase(0,.19,phasePole)*(1-skiEase(.20,.42,phasePole));
  const drive=skiEase(.19,.48,phasePole)*(1-skiEase(.52,.96,phasePole));
  const cycle=engine.walkDistance/KNOPIK_STRIDE*Math.PI*2,dash=!reduced&&engine.dodgeTime>0;
  const run=reduced||engine.jumpPose?0:engine.gaitWeight??Number(engine.moving);
  const sprint=reduced?0:(engine.sprint??0)*run,jump=reduced?undefined:engine.jumpPose;
  const snow=jump||ski||reduced?0:engine.gaitLoad??0;
  const crouch=jump?jump.crouch*9+jump.recover*12:0;
  const phase=jump?.rise??0,flight=jump?.airborne===true;
  const tuck=flight?Math.sin(phase*Math.PI)**1.25:0;
  const cast=flight?Math.sin(phase*Math.PI*2):0;
  const bob=run*Math.abs(Math.sin(cycle))*(-2-sprint*2.7-snow*1.6);
  const lean=dash?5:run*Math.sin(cycle)*1.3+sprint*7+cast*3+snow*4;
  const work=engine.working,weight=work?Math.max(0,Math.min(1,work.progress/.16,(1-work.progress)/.16)):0;
  const bend=!reduced&&work?(work.kind==="cleanSkis"?weight*15:work.kind==="collect"||work.kind==="feed"||work.kind==="search"?weight*7:0):0;
  const aim=Math.atan2(Math.sin(aimAngle)*ADVENTURE_DEPTH,Math.cos(aimAngle)*mirror),vx=Math.cos(aim),vy=Math.sin(aim);
  const lift=point(side?lean:lean*.45,bob+(dash?5:0)+bend+crouch-tuck*3+snow*4);
  if(ski){
    lift.x=Math.round(ski.lean*6*mirror+vx*(drive*11+reach*3));
    lift.y=Math.round(5+ski.tuck*7+ski.brake*5-ski.air*5+ski.dismount*14+compression*9+Math.abs(ski.stride)*2+drive*(10+vy*4)-reach*3);
  }
  const attackSide=weapon==="fist"&&engine.punchSerial%2===0?0:1;
  const progress=weapon==="sabre"?Math.max(0,Math.min(1,1-engine.punchTime/.32)):Math.max(0,Math.min(1,1-engine.punchTime/(weapon==="fist"?.24:.17)));
  const strike=attacking && weapon==="fist" ? reduced?1:progress<.18?1:((1-progress)/.82)**2:0;
  const recoil=attacking && armed&&weapon!=="sabre" ? reduced?0:(1-progress)**2*(weapon==="shotgun"?10:weapon==="launcher"?8:6):0;
  const arms=base.shoulders.map((shoulder,i)=>{
    const s=point(shoulder.x+lift.x,shoulder.y+lift.y),rest=base.hands[i],swing=run*Math.sin(cycle+(i?0:Math.PI))*(side?8+sprint*8:4+sprint*4);
    let h=point(rest.x+lift.x+swing,rest.y+lift.y+run*Math.cos(cycle+(i?0:Math.PI))*3);
    if(jump){
      const near=i===1?1:-1;
      const pump=near*(tuck*3+cast*8);
      h=point(h.x+(side?pump+crouch*.18:near*(crouch*.47+tuck*8)),
        h.y-tuck*(i?17:10)-crouch*.21+near*cast*5);
    }
    if(ski){
      const out=i?1:-1;
      const step=ski.stride*out;
      const sweep=reach*23-drive*32+7*step+ski.air*9;
      h=point(s.x+(side?10:out*(12+ski.brake*7))+vx*sweep,
        s.y+21+vy*sweep-reach*9+drive*6-ski.air*6-compression*6+out*ski.lean*3+ski.dismount*14);
    }
    if(armed && i===1){
      h=point((diagonal?back?38:32:back?45:side?37:34)+lift.x-vx*recoil,(diagonal?back?-59:-48:back?-62:-43)+lift.y-vy*recoil);
      if(weapon==="sabre" && attacking){h=point(h.x+vx*(Math.sin(progress*Math.PI)*12-6),h.y+vy*(Math.sin(progress*Math.PI)*12-6));}
    } else if(weapon==="fist" && attacking){
      // The endpoint is measured from the shoulder, not added to the hanging
      // wrist: a compact 16-world-unit reach cannot stretch into a long arm.
      const target=point(s.x+vx*32+(back?(i?12:-12):0),s.y+vy*24);
      h=i===attackSide?point(rest.x+lift.x+(target.x-rest.x-lift.x)*strike,rest.y+lift.y+(target.y-rest.y-lift.y)*strike):point(rest.x+lift.x-vx*4,rest.y+lift.y-10);
    } else if(armed&&weapon!=="sabre"&&weapon!=="pistol"&&i===0){
      h=point((side?14:back?15:8)+lift.x,-43+lift.y);
    } else if(engine.carrying){
      h=point((side?(i?40:-10):(i?38:-38))+lift.x,-42+lift.y);
    }
    if(work&&!(work.kind==="repair"&&engine.moving)){
      const wave=reduced?0:Math.sin(work.elapsed*(work.kind==="repair"?10:work.kind==="water"?3.5:4));
      const target=work.kind==="cleanSkis"?point(i?18+wave*22:-16+wave*9,-28+wave*12):
        work.kind==="write"?point(i?26+wave*3:-12,-45+wave*2):work.kind==="photo"?point(i?27:-17,-72):work.kind==="repair"?point(s.x+vx*(i?31:12),s.y+vy*22+wave*3):work.kind==="collect"||work.kind==="feed"||work.kind==="search"?point(i?31:-24,-23+wave*3):point(i?37:-21,-48+wave*2);
      h=point(h.x+(target.x-h.x)*weight,h.y+(target.y-h.y)*weight);
    }
    const e=point(s.x+(h.x-s.x)*.38+(i?5:-5),s.y+(h.y-s.y)*.52+6);
    return {shoulder:s,elbow:e,hand:h,toolAngle:Math.round((weapon==="sabre" ? attacking?aim+(-75+progress*150)*Math.PI/180:-70*Math.PI/180 : aim)*180/Math.PI),armed:armed&&i===1};
  });
  const legs=base.hips.map((x,i)=>{
    const wave=Math.sin(cycle+(i?Math.PI:0))*run,air=Math.max(0,Math.cos(cycle+(i?Math.PI:0)))*run;
    const depth=diagonal?(i?3:-4):0;
    const lead=i?1:-1;
    const foot=point(x+wave*(side?15+sprint*8:diagonal?9+sprint*6:4+sprint*3)
      +(side?(cast*7+lead*tuck*6):lead*tuck*2),
      depth+wave*(side?2:diagonal?back?-5:5:back?-8:8)-air*((diagonal?7+sprint*6:10+sprint*8)+snow*8)
      -tuck*(i?19:13)+lead*cast*4);
    const hip=point(x+lift.x*.35,-29+lift.y*.35+crouch*.27);
    if(ski){
      const stride=lead*ski.stride;
      const space=lead*ski.brake*5;
      foot.x=Math.round(x+space+ski.lean*2+vx*stride*13+lead*ski.dismount*5);
      foot.y=Math.round(depth+ski.brake*2-ski.air*(i?11:6)+vy*stride*10-Math.max(0,stride)*6);
    }
    const knee=point((hip.x+foot.x)/2+wave*(side?4:2)+(side?tuck*8+crouch*.24:lead*crouch*.19),
      -17-air*(4+snow*6)+crouch*.40-tuck*10+(ski?ski.tuck*7+ski.brake*5+drive*4+compression*6:0));
    return {hip,knee,foot};
  });
  return {rig,lift,arms,legs,weapon,quarterAction:attacking?"focus":dash?"burst":engine.moving?"walk":"idle",tail:point(base.tail.x+lift.x+run*Math.sin(cycle)*2,base.tail.y+lift.y-tuck*9+cast*4),muzzle:armed&&weapon!=="sabre"&&attacking&&progress<.4,seated:engine.seated===true||engine.area==="apartment"&&engine.checkpoint===0&&!engine.tutorialOpened&&engine.player.y<400};
}
type DirectionalMotion={
  head:Point;headAngle:number;torsoAngle:number;tailAngle:number;
  toes:[number,number];ears:[number,number];eyes:"open"|"narrow"|"closed";
};
export type KnopikPose=ReturnType<typeof knopikMotion> & {detail?:DirectionalMotion};
export type KnopikMotionSampler=(state:KnopikAnimationState,facing:AdventureFacing,reduced:boolean,aim:number)=>KnopikPose;

type LimbNodes={root:Element;edge:Element|null;fur:Element|null;light?:Element|null;end:Element|null;paw:Element|null;ski:Element|null;key:string};
type RigNodes={root:Element;tapered:boolean;direction:Element;head:Element|null;torso:Element|null;tail:Element|null;ears:Element[];lids:Element[];arms:LimbNodes[];legs:LimbNodes[];tools:(Element|null)[];muzzles:Element[][];choices:Element[][]};
export class KnopikAnimator {
  impact:Point=point(0,0);
  private skinPainter:KnopikSkinPainter;
  private skin:Element|null;private aura:Element|null;private headwear:Element|null;private neckwear:Element|null;private worn:Element[];private capes:Element[];private capeClasp:Element|null;private clothingPoses:Element[];
  private clothingPose="";
  private roll:Element|null;private spin:Element|null;private dust:Element|null;
  private facing:AdventureFacing="front";
  private motionKey='';
  private motion:KnopikPose|null=null;
  private rigs=new Map<KnopikRigDirection,RigNodes>();
  constructor(body:Element|null,private sampleMotion:KnopikMotionSampler=knopikMotion){
    this.skin=body?.querySelector("[data-knopik-skin]")??null;this.aura=body?.querySelector("[data-knopik-aura]")??null;this.headwear=body?.querySelector("[data-knopik-headwear]")??null;this.neckwear=body?.querySelector("[data-knopik-neckwear]")??null;this.worn=Array.from(body?.querySelectorAll("[data-worn]")??[]);this.capes=Array.from(body?.querySelectorAll("[data-knopik-cape]")??[]);this.capeClasp=body?.querySelector("[data-knopik-cape-clasp]")??null;this.clothingPoses=Array.from(body?.querySelectorAll("[data-clothing-pose]")??[]);
    this.skinPainter=new KnopikSkinPainter(this.skin);
    this.roll=body?.querySelector("[data-knopik-roll]")??null;this.spin=this.roll?.querySelector("[data-roll-spin]")??null;this.dust=this.roll?.querySelector("[data-roll-dust]")??null;
    for(const root of Array.from(body?.querySelectorAll("[data-knopik-rig]")??[])){
      const direction=body?.querySelector(`[data-direction="${root.getAttribute("data-knopik-rig")}"]`);
      if(!direction)continue;
      const limbs=(kind:"arm"|"leg"):LimbNodes[]=>Array.from(root.querySelectorAll(`[data-knopik-${kind}]`)).map(node=>({root:node,edge:node.querySelector(`[data-${kind}-edge]`),fur:node.querySelector(`[data-${kind}-fur]`),light:node.querySelector(`[data-${kind}-light]`),end:node.querySelector(kind==="arm"?"[data-knopik-hand]":"[data-knopik-foot]"),paw:node.querySelector("[data-knopik-paw]"),ski:node.querySelector(kind==="arm"?"[data-knopik-ski-pole]":"[data-knopik-ski-board]"),key:""}));
      const arms=limbs("arm");
      this.rigs.set(root.getAttribute("data-knopik-rig") as KnopikRigDirection,{root,tapered:root.getAttribute("data-knopik-limb-shape")==="tapered",direction,head:root.querySelector("[data-knopik-head]"),torso:root.querySelector("[data-knopik-torso]"),tail:root.querySelector("[data-knopik-tail]"),ears:Array.from(root.querySelectorAll("[data-knopik-ear-pivot]")),lids:Array.from(root.querySelectorAll("[data-knopik-lid]")),arms,legs:limbs("leg"),tools:arms.map(n=>n.root.querySelector("[data-knopik-tool]")),muzzles:arms.map(n=>Array.from(n.root.querySelectorAll("[data-knopik-muzzle]"))),choices:arms.map(n=>Array.from(n.root.querySelectorAll("[data-held]")))});
    }
  }
  paint(engine:KnopikAnimationState,reduced=false,aimOverride?:number){
    this.facing=stableActorFacing(engine.movementAngle??engine.player.angle,this.facing);
    const gear=engine.equipment??EMPTY_EQUIPMENT,boosted=(engine.surgeTime??0)>0,back=this.facing.startsWith("back");
    this.skinPainter.paint(gear.skin);
    set(this.skin,"filter",boosted?`url(#${this.skin?.getAttribute("data-surge-filter")})`:"none");set(this.aura,"display",boosted?"inline":"none");
    if(boosted)set(this.aura,"opacity",reduced?".85":String(.65+Math.round(Math.abs(Math.sin((engine.time??0)*9))*4)/10));
    const rolling=engine.dodgeTime>0;set(this.neckwear,"display",!rolling&&(gear.accessory==="bandana"||gear.accessory==="charm")?"inline":"none");set(this.headwear,"display",rolling?"none":"inline");
    const clothingPose=knopikRigDirection(this.facing);
    for(const n of this.worn){const kind=n.getAttribute("data-worn");set(n,"display",kind==="hat"?gear.hat?"inline":"none":kind==="mohawk"?gear.mohawk?"inline":"none":kind===gear.accessory&&!rolling?"inline":"none");}
    if(this.clothingPose!==clothingPose){this.clothingPose=clothingPose;for(const pose of this.clothingPoses)set(pose,"display",pose.getAttribute("data-clothing-pose")===clothingPose?"inline":"none");}
    for(const n of this.capes){const foreground=n.getAttribute("data-knopik-cape")==="front";set(n,"display",gear.accessory===(n.getAttribute("data-cloak-kind")??"cape")&&!rolling&&foreground===back?"inline":"none");}
    set(this.capeClasp,"display",gear.accessory==="cape"&&!back&&!rolling?"inline":"none");
    const roll=knopikRollPose(engine.dodgeTime,engine.movementAngle??engine.player.angle,reduced);
    set(this.roll,"display",roll.active?"inline":"none");
    if(roll.active){
      set(this.roll,"transform",`translate(0 ${-24-roll.lift}) scale(${roll.mirror} ${roll.squash})`);
      set(this.spin,"transform",`rotate(${roll.turns*roll.mirror})`);
      set(this.dust,"display",reduced?"none":"inline");set(this.dust,"transform",`translate(${-Math.round(roll.progress*12)} ${24+roll.lift})`);set(this.dust,"opacity",String(Math.round((1-roll.progress)*8)/8));
      for(const nodes of this.rigs.values())set(nodes.direction,"display","none");
      this.impact=point(0,0);return this.facing;
    }
    const aimAngle=aimOverride??(engine.area==="sewer"&&"enemies" in engine?firearmAim(engine as AdventureEngine).angle:engine.player.angle);
    const work=engine.working,ski=engine.skiing,key=`${this.facing}/${reduced}/${engine.area}/${engine.weapon}/${engine.punchTime}/${engine.punchSerial}/${engine.walkDistance}/${engine.moving}/${engine.dodgeTime}/${engine.checkpoint}/${engine.tutorialOpened}/${engine.player.y<400}/${engine.seated}/${engine.carrying}/${engine.sprint}/${engine.gaitWeight}/${engine.gaitLoad}/${ski?.lean}/${ski?.brake}/${ski?.tuck}/${ski?.polePhase}/${ski?.air}/${ski?.stride}/${ski?.dismount}/${ski?.suspension}/${engine.skiFall}/${engine.swimming}/${engine.jumpPose?.crouch}/${engine.jumpPose?.rise}/${engine.jumpPose?.airborne}/${engine.jumpPose?.recover}/${work?.kind}/${work?.elapsed}/${work?.progress}/${aimAngle}`;
    const timed=this.sampleMotion!==knopikMotion&&!reduced;
    const motionKey=timed?`${key}/${Math.floor((engine.time??0)*30)}/${Math.round((engine.windMotion??0)*16)}/${engine.snowShake??0}`:key;
    if(!this.motion||motionKey!==this.motionKey){
      this.motion=this.sampleMotion(engine,this.facing,reduced,aimAngle);this.motionKey=motionKey;
    }
    const pose=this.motion,mirror=this.facing==="left"||this.facing.endsWith("-left");
    for(const [name,nodes]of this.rigs){set(nodes.direction,"display",name===pose.rig?"inline":"none");if(name===pose.rig)set(nodes.direction,"transform",mirror?"scale(-1 1)":"scale(1 1)");}
    set(this.headwear,"transform",`translate(${Math.round(pose.lift.x*.5)} ${Math.round(pose.lift.y*.5)}) scale(${mirror?-1:1} 1)`);set(this.neckwear,"transform",`translate(${Math.round(pose.lift.x*.5)} ${Math.round(pose.lift.y*.5)}) scale(${mirror?-1:1} 1)`);
    if(gear.accessory==="cape")for(const n of this.capes)set(n,"transform",`translate(${Math.round(pose.lift.x*.5)} ${Math.round(pose.lift.y*.5)}) scale(${mirror?-1:1} 1) rotate(${!reduced&&engine.moving?Math.round(Math.sin(engine.walkDistance/18)*3):0} 0 -30)`);
    set(this.capeClasp,"transform",`translate(${Math.round(pose.lift.x*.5)} ${Math.round(pose.lift.y*.5)}) scale(${mirror?-1:1} 1)`);
    const nodes=this.rigs.get(pose.rig);if(!nodes)return this.facing;
    set(nodes.root,"data-quarter-action",pose.quarterAction);
    const fist=pose.arms[engine.punchSerial%2===0?0:1].hand;this.impact={x:fist.x*(mirror?-.5:.5),y:fist.y*.5};
    const detail=pose.detail;
    set(nodes.head,"transform",translate(detail?.head??pose.lift)+(detail?` rotate(${detail.headAngle} 0 -70)`:""));
    set(nodes.torso,"transform",translate(pose.lift)+(detail?` rotate(${detail.torsoAngle} 0 -27)`:""));
    set(nodes.tail,"transform",translate(pose.tail)+(detail?` rotate(${detail.tailAngle} 0 11)`:""));
    if(detail){
      nodes.ears.forEach((ear,i)=>set(ear,"transform",`rotate(${i?detail.ears[1]:detail.ears[0]} ${ear.getAttribute("data-knopik-ear-pivot")})`));
      for(const lid of nodes.lids)set(lid,"display",lid.getAttribute("data-knopik-lid")===detail.eyes?"inline":"none");
    }
    const tips=ski?.poleTips;
    const tipsCross=tips&&Math.abs(tips[0].x-tips[1].x)<5;
    const firstTip=tips&&(tipsCross?tips[0].y<=tips[1].y:mirror?tips[0].x>=tips[1].x:tips[0].x<=tips[1].x)?0:1;
    for(let i=0;i<2;i++){
      const arm=pose.arms[i],a=nodes.arms[i],key=`${arm.shoulder.x}/${arm.shoulder.y}/${arm.elbow.x}/${arm.elbow.y}/${arm.hand.x}/${arm.hand.y}`;
      if(a.key!==key){
        a.key=key;
        const chain=[arm.shoulder,arm.elbow,arm.hand];
        set(a.edge,"d",pixelBonePath(chain,nodes.tapered?17:13,nodes.tapered?11:13));
        set(a.fur,"d",pixelBonePath(chain,nodes.tapered?12:9,nodes.tapered?7:9));
        set(a.light??null,"d",pixelBonePath([arm.shoulder,arm.elbow],nodes.tapered?5:3,3));
      }
      set(a.end,"transform",translate(arm.hand));set(nodes.tools[i],"display",arm.armed?"inline":"none");
      set(a.ski,"display",ski?"inline":"none");
      if(ski&&a.ski){
        const side=i?1:-1,phase=ski.polePhase;
        const carry=skiEase(.03,.20,phase)*(1-skiEase(.20,.38,phase));
        const trail=skiEase(.23,.51,phase)*(1-skiEase(.59,1,phase));
        const direction=Math.cos(engine.player.angle)*(mirror?-1:1);
        let handle=side*9-ski.lean*(mirror?-13:13)+direction*(trail*54-carry*23+ski.stride*side*15);
        let length=.92-carry*.15;
        if(tips){
          const tip=tips[i===0?firstTip:1-firstTip];
          const dx=tip.x*(mirror?-2:2)-arm.hand.x,dy=tip.y*2-arm.hand.y;
          const grip=Math.hypot(dx,dy);
          const contact=(1-skiEase(65,92,grip))*skiEase(.18,.225,phase)*(1-skiEase(.43,.61,phase));
          const planted=Math.atan2(-dx,dy)*180/Math.PI;
          const turn=((planted-handle+540)%360)-180;
          handle+=turn*contact;
          length+=(grip/54-length)*contact;
        }
        set(a.ski,"transform",`rotate(${Math.round(handle)}) scale(1 ${length.toFixed(2)})`);
      }
      // The grip and fingers share one rotation and one wrist. No independent overlay.
      set(a.paw,"transform",arm.armed?`rotate(${arm.toolAngle}) scale(.75)`:"scale(1)");set(nodes.tools[i],"transform",`rotate(${arm.toolAngle})`);
      for(const choice of nodes.choices[i])set(choice,"display",choice.getAttribute("data-held")===pose.weapon?"inline":"none");for(const muzzle of nodes.muzzles[i])set(muzzle,"display",pose.muzzle?"inline":"none");
      const leg=pose.legs[i],l=nodes.legs[i],legKey=`${leg.hip.x}/${leg.hip.y}/${leg.knee.x}/${leg.knee.y}/${leg.foot.x}/${leg.foot.y}`;
      set(l.root,"display",pose.seated?"none":"inline");
      if(l.key!==legKey){
        l.key=legKey;
        const chain=[leg.hip,leg.knee,leg.foot];
        set(l.edge,"d",pixelBonePath(chain,nodes.tapered?19:15,nodes.tapered?12:15));
        set(l.fur,"d",pixelBonePath(chain,nodes.tapered?14:10,nodes.tapered?8:10));
        if(l.light)set(l.light,"d",pixelBonePath([leg.hip,leg.knee],nodes.tapered?6:3,3));
      }
      const toes=detail?.toes[i]??0;
      const footTurn=toes&&!ski?` rotate(${toes} 0 2)`:"";
      set(l.end,"transform",translate(leg.foot)+footTurn+(!ski&&pose.rig.endsWith("diagonal")?i?" scale(1 .9)":" scale(.86 .85)":""));
      set(l.ski,"display",ski?"inline":"none");
      if(ski&&l.ski){
        const angle=engine.player.angle;
        const board=Math.atan2(Math.sin(angle)*ADVENTURE_DEPTH,Math.cos(angle)*(mirror?-1:1))*180/Math.PI-90;
        const roll=(i?1:-1)*(ski.brake*19+ski.dismount*15)-ski.air*7;
        set(l.ski,"transform",`translate(0 3) rotate(${Math.round(board+roll)})`);
      }
    }
    return this.facing;
  }
}
