import {AnimatedAdventureKnopik, type KnopikBodyArtwork, type KnopikRigDirection} from '../go/app/knopik-adventure-art';
import {KnopikAnimator, type KnopikMotionSampler} from '../go/app/knopik-adventure-animation';
import {snowKnopikArtwork} from '../src/snow-knopik-art';
import {snowKnopikMotion} from '../src/snow-knopik-motion';
import {ACTOR, DEPTH, TAU, PI, abs, clamp, cos, ease, mix, round, sin, stride} from './math';
import {rollDuration,rollTransform,tuck} from './roll';
import {Equipped} from './gear';
import type {World} from './world';

// The drawing lives inside the articulated hand, behind the fingers. Perspective
// changes with each view. The side and quarter views are mirrored by the rig.
function Side(){
  return <>
    <path fill="#171930" d="M-10-19H-6V-22H1V-19H30V-22H34V-19H38V-5H22V3H10L7 14H-7L-3-5H-10Z"/>
    <path fill="#42485d" d="M-8-17H36V-9H-8ZM-1-5H8L4 11H-4Z"/>
    <path fill="#737e91" d="M-8-17H36V-14H-8ZM27-12H33V-10H27Z"/>
    <path fill="#28273c" d="M-6-14H-4V-9H-6ZM-2-14H0V-9H-2ZM2-14H4V-9H2ZM8-9H36V-7H8Z"/>
    <path fill="#c4c6cf" d="M10-17H26V-16H10Z"/>
    <path d="M12-5H20V0H12Z" fill="#746772"/>
  </>;
}
function Pistol({view}:{view:KnopikRigDirection}){
  if(view==='side')return <Side/>;
  if(view==='front')return <>
    <path fill="#19182c" d="M-10-14H-7V-19H-3V-21H3V-19H7V-14H10V6H6V14H-6V6H-10Z"/>
    <path fill="#4a5160" d="M-8-12H8V4H-8Z"/><path fill="#888fa2" d="M-6-17H6V-12H-6Z"/>
    <path fill="#191527" d="M-5-8H-3V-10H3V-8H5V-2H3V0H-3V-2H-5Z"/>
    <path fill="#9ba0ac" d="M-3 1H3V3H-3Z"/>
  </>;
  if(view==='back')return <>
    <path fill="#17192e" d="M-7 12V-9H-9V-21H-6V-34H6V-21H9V-9H7V12Z"/>
    <path fill="#4a4b60" d="M-6-19H6V-9H-6ZM-4-32H4V-21H-4Z"/>
    <path fill="#9098a8" d="M-4-30H-2V-22H-4ZM-6-19H-2V-16H-6ZM2-19H6V-16H2Z"/>
  </>;
  const down=view==='front-diagonal';
  return <g transform={down?'translate(3 1) rotate(26 0 -11) scale(.8 1)':'translate(2 -1) rotate(-30 0 -11) scale(.8 1)'}>
    <Side/>
    {down?<><path fill="#161629" d="M30-18H41V-4H30Z"/><path fill="#555668" d="M32-16H39V-6H32Z"/><path fill="#131323" d="M33-14H38V-9H33Z"/></>:<path fill="#777e91" d="M-6-16H1V-11H-6Z"/>}
  </g>;
}
const artwork:KnopikBodyArtwork={...snowKnopikArtwork,Hand(props){
  const {direction,side}=props;
  return <>
    {side==='near'&&<g data-lemon=""><path fill="#292d37" d="M-9-22H9V-17H14V2H7V7H-8V1H-13V-16H-9Z"/><path fill="#75883f" d="M-6-20H6V-14H11V0H-10V-13H-6Z"/><path fill="#ffd65d" d="M-9-14H10V-8H-9Z"/></g>}
    {side==='near'&&direction!=='front' &&<g data-pistol=""><Equipped view={direction} pistol={<Pistol view={direction}/>}/></g>}
    <snowKnopikArtwork.Hand {...props}/>
    {side==='near'&&direction==='front'&&<g data-pistol=""><Equipped view={direction} pistol={<Pistol view={direction}/>}/></g>}
  </>;
}};

export function Actor(){
  return <svg className="actor" viewBox="-80 -136 160 176" shapeRendering="crispEdges" aria-hidden="true">
    <defs>
      <mask id="journey-snow" maskUnits="userSpaceOnUse" x="-80" y="-136" width="160" height="176">
        <rect x="-80" y="-136" width="160" height="176" fill="white"/>
        <path data-drift-edge="" fill="black"/>
      </mask>
    </defs>
    <g data-snow-silhouette=""><g data-body=""><AnimatedAdventureKnopik artwork={artwork}/></g></g>
  </svg>;
}

const point=(x:number,y:number)=>({x:round(x),y:round(y)});
const frac=(n:number)=>n-Math.floor(n);
// This is the visual input to the original rig, not a second game simulation.
export type BeachPoseFrame=Pick<World,'time'|'gait'|'run'|'sink'|'steps'|'swimming'|'gun'|'sinceShot'|'punch'|'moveX'|'moveY'|'land'|'winter'|'armed'|'pump'|'reloadPhase'|'roll'>&{buggy?:{steer:number};bursts:{wait:number;preview?:unknown}};
export class Puppet{
  animator:KnopikAnimator;
  body:SVGGElement;
  silhouette:SVGGElement;
  lip:SVGPathElement;
  world!:BeachPoseFrame;
  constructor(public svg:SVGSVGElement){
    this.body=svg.querySelector('[data-body]')!;
    this.silhouette=svg.querySelector('[data-snow-silhouette]')!;
    this.lip=svg.querySelector('[data-drift-edge]')!;
    this.animator=new KnopikAnimator(this.body,this.pose);
  }

  occlude(cover:{path:string;x:number;y:number}|null,lift:number,scale:number){
    if(!cover?.path){this.silhouette.removeAttribute('mask');return}
    if(this.lip.getAttribute('d')!==cover.path)this.lip.setAttribute('d',cover.path);
    this.lip.setAttribute('transform',`scale(${.5/scale}) translate(${cover.x} ${cover.y+lift})`);
    this.silhouette.setAttribute('mask','url(#journey-snow)');
  }

  // Step length is measured on the ground, independent of aim. One planted
  // paw moves backwards exactly as far as the hips travel during stance.
  pose:KnopikMotionSampler=(state,facing,reduced,angle)=>{
    const w=this.world;
    const pose=snowKnopikMotion(state,facing,reduced,angle);
    const detail=pose.detail!;
    const mirror=facing==='left'||facing.endsWith('-left')?-1:1;
    const side=pose.rig==='side',back=facing.startsWith('back');
    const t=w.time, speed=w.gait,run=w.run,load=clamp(w.sink/12);
    const phase=w.steps, cycle=phase*TAU;
    const ground=!state.jumpPose&&!w.swimming;
    const walk=ground?speed:0;
    const sway=sin(cycle)*walk;
    const bounce=(1-cos(2*cycle))*.5*walk;
    const tilt=sin(t*2.7)*(1-speed),kick=ease(w.gun==='ak'?.095:w.gun==='scatter'?.26:.13,0,w.sinceShot)*(w.gun==='scatter'?1.65:w.gun==='ak'?.71:1);
    const punch=w.punch;
    const pull=ease(0,.1,punch)-ease(.1,.17,punch);
    const swing=ease(.10,.18,punch)-ease(.2,.39,punch);
    const dx=mirror*cos(angle),dy=sin(angle);
    const lean=run*walk*7+load*walk*4;
    const bend=(swing*11-pull*6-kick*3);
    const leanX=w.moveX*mirror*lean+dx*bend;
    const liftY=-(5+run*6)*bounce+2*walk+pull*6+swing*3+w.land*6;
    const wobble=sway*(side?1:3);
    const follow=(sin(cycle-1)*walk*2+tilt*2);
    const shift=(p:{x:number;y:number},x:number,y:number)=>point(p.x+x,p.y+y);
    pose.lift=shift(pose.lift,leanX*.56+wobble,liftY);
    detail.torsoAngle+=round(leanX+sway*3);
    detail.head=shift(detail.head,leanX+wobble+follow,liftY*.85+tilt);
    detail.headAngle+=round(-leanX*.38+follow+sin(t*1.6)*2*(1-speed)+swing*3);
    pose.tail=shift(pose.tail,leanX*.2-wobble,liftY);
    detail.tailAngle+=round(sin(t*6+sin(t*2))*9+sin(cycle-.8)*walk*15+run*walk*9);
    detail.ears=[round(detail.ears[0]+sway*6+follow*2+kick*7),round(detail.ears[1]-sway*5-follow*2+kick*7)];
    if(kick>.7||swing>.72)detail.eyes='narrow';
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1;
      const arm=pose.arms[i],leg=pose.legs[i];
      const lane=side?0:sign*(pose.rig.endsWith('diagonal')?8:12);
      const gait=frac(phase+i*.5),stance=.62-run*.2+.05*load;
      const arc=clamp((gait-stance)/(1-stance));
      const travel=gait<stance?.5-gait/stance:ease(0,1,arc)-.5;
      const reach=travel*stance*(w.winter?27:stride)*2/ACTOR*walk;
      const clearance=sin(PI*arc)*(13+12*run+12*load)*walk;
      if(ground){
        leg.hip=point(lane+wobble+leanX*.2,-28+liftY*.72);
        leg.foot=point(lane+w.moveX*mirror*reach,side?sign*2:0);
        leg.foot.y+=round(w.moveY*DEPTH*reach-clearance);
        leg.knee=point((leg.hip.x+leg.foot.x)/2+dx*(4+clearance*.26+5*w.land),
          (leg.hip.y+leg.foot.y)/2-clearance*.21);
        detail.toes[i]=round(w.moveX*mirror*(sin(arc*PI*2)*22)*walk);
      }
      const rootX=side?(i?-6:11):sign*(back?17:19);
      arm.shoulder=point(rootX+leanX*.74+wobble,-57+pose.lift.y);
      if(ground){
        arm.hand=point(rootX+(side?6:sign*6)+leanX-w.moveX*mirror*reach*.66,
          -30+pose.lift.y-w.moveY*reach*.25-abs(reach)*.22-run*walk*9-tilt*1.5);
      }
      if(state.seated){
        const steer=w.buggy!.steer;
        const x=side?32:pose.rig.endsWith('diagonal')?19+sign*15:sign*19;
        arm.hand=point(x,-47+sign*steer*9+(back?-6:0));
      }else if((w.bursts.preview||w.bursts.wait>.38)&&i===1){
        const lift=w.bursts.preview?1:ease(.38,.60,w.bursts.wait);
        arm.hand=point(rootX+13+dx*(17-42*lift),-50-lift*26+dy*12);
      }else if(w.armed&&w.gun!=='glock'&&w.gun!=='old'){
        const reach=i?18:42;
        const pump=w.gun==='scatter'?w.pump:0;
        arm.hand=point((side?reach:back?29:19)+leanX*.6-dx*kick*8-(i?0:pump*11),
          (back?-53:-45)+dy*(i?8:15)+pose.lift.y-kick*5+pump*7);
      }else if(w.armed&&i===1){
        const x=side?34:pose.rig==='front-diagonal'?44:pose.rig==='back-diagonal'?48:back?52:32;
        arm.hand=point(x+leanX*.6-dx*kick*7,(back?-51:-42)+dy*10+pose.lift.y-kick*4);
      }else if(punch){
        const force=i===1?swing*35-pull*10:-swing*5+pull*11;
        arm.hand=point(rootX+leanX+dx*force+sign*7,-31+pose.lift.y-(swing+pull)*16+dy*force*.65);
      }
      if(w.armed&&w.reloadPhase){
        const p=w.reloadPhase,fold=ease(.05,.29,p)*ease(.96,.72,p);
        arm.hand=shift(arm.hand,-fold*(i?9:4),fold*(i?11:21-31*ease(.24,.59,p)));
      }
      arm.elbow=point(mix(arm.shoulder.x,arm.hand.x,.44)+sign*4-dx*(run*walk*7+pull*6),
        mix(arm.shoulder.y,arm.hand.y,.55)+5+(w.armed?3:0));
    }
    if(w.roll)tuck(pose,w.roll/rollDuration);
    return pose;
  };

  // Walk only SVG transforms, without forcing a synchronous layout or
  // folding camera shake, CSS scale or the viewport into world coordinates.
  muzzle(w:World,buried:number){
    const tip=this.body.querySelector<SVGGElement>(
      '[data-direction][display="inline"] [data-item="'+w.gun+'"] [data-muzzle]')!;
    let point=new DOMPoint(0,0);
    for(let node:SVGGraphicsElement|null=tip;node&&node!==this.svg;node=node.parentNode as SVGGraphicsElement){
      const list=node.transform.baseVal;
      for(let i=list.numberOfItems-1;i>=0;i--)point=point.matrixTransform(list.getItem(i).matrix);
    }
    return {x:w.x+point.x*ACTOR,y:w.y-w.z+(w.winter?buried:w.immersion)+point.y*ACTOR};
  }
  paint(w:World){
    this.world=w;
    const {svg}=this;
    const seated=!!w.buggy?.driving;
    const a=seated?round(w.angle*8/TAU)*TAU/8:w.angle;
    if(svg.dataset.seated!==String(seated))svg.dataset.seated=String(seated);
    if(w.gun==='old')svg.style.setProperty('--hinge',w.pump*35+'deg');
    if(svg.dataset.gear!==w.gun)svg.dataset.gear=w.gun;
    if(w.gun==='scatter')svg.style.setProperty('--slide',-round(w.pump*11)+'px');
    svg.dataset.equipped=String(w.armed&&!w.roll);svg.dataset.toss=String(!!w.bursts.preview);
    const jumpPose=w.jump>0?{crouch:0,rise:w.jump/.63,airborne:true,recover:0}:undefined;
    this.animator.paint({
      player:{x:w.x,y:w.y,angle:a,hp:3},area:'apartment',weapon:'fist',checkpoint:1,tutorialOpened:true,
      seated,moving:w.gait>.1,time:w.time,gaitWeight:0,gaitLoad:0,walkDistance:w.steps*54,
      punchTime:0,punchSerial:1,dodgeTime:0,
      movementAngle:a,jumpPose,windMotion:w.winter?.6:.15,snowShake:w.shake,
      swimming:w.swimming?1:0,swimStroke:w.stroke,
    },false,a);
    const pitch=w.jump>0?sin(TAU*w.jump/.63)*-6*cos(a):0;
    this.body.setAttribute('transform',w.roll?rollTransform(w.roll/rollDuration,a):`rotate(${pitch} 0 -26)`);
    svg.style.setProperty('--snow-coat',w.coat.toFixed(2));
  }
}
