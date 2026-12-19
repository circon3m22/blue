import {AnimatedAdventureKnopik,type KnopikBodyArtwork} from '../go/app/knopik-adventure-art';
import {KnopikAnimator,type KnopikMotionSampler} from '../go/app/knopik-adventure-animation';
import {snowKnopikArtwork} from '../src/snow-knopik-art';
import {snowKnopikMotion} from '../src/snow-knopik-motion';
import {ease,round,sin,cos} from '../lab/math';

type Action='walk'|'call'|'row';
const artwork:KnopikBodyArtwork={...snowKnopikArtwork,Hand(props){
  return <>
    {props.direction==='front-diagonal'&&props.side==='near'&&
      <g data-phone="" transform="rotate(-12)">
        <path fill="#191f37" d="M-9-26H9V7H-9Z"/>
        <path fill="#52617b" d="M-7-24H7V4H-7Z"/>
        <path fill="#98edff" d="M5-23H7V-2H5ZM-5-22H0V-17H-5Z"/>
        <path fill="#172539" d="M-4-21H-1V-18H-4Z"/>
      </g>}
    <snowKnopikArtwork.Hand {...props}/>
  </>;
}};

export function PassageActor(){
  return <AnimatedAdventureKnopik artwork={artwork}/>;
}

// The oars and the paws share the same grip coordinates in skiff space.
// The game rig draws its artwork at half scale.
export const rowingScale=.64;
export const grip=(t:number)=>({x:round(31-7*cos(t*4)),y:round(-48-8*sin(t*4))});

export function passagePlayer(body:SVGGElement){
  let action:Action='walk';
  const motion:KnopikMotionSampler=(state,facing,reduced,aim)=>{
    const pose=snowKnopikMotion(state,facing,reduced,aim);
    const t=state.time??0;
    if(action==='call'){
      const lift=ease(.15,1.14,t)*ease(5.96,5.25,t);
      const arm=pose.arms[1];
      arm.elbow={x:-35,y:-38-round(10*lift)};
      arm.hand={x:-28-round(8*lift),y:-39-round(38*lift)+pose.detail!.head.y};
      pose.detail!.headAngle-=round(5*lift);
    }else if(action==='row'){
      const hold=grip(t);
      pose.arms.forEach((arm,i)=>{
        const side=i?1:-1;
        arm.hand={x:side*hold.x,y:hold.y};
        arm.elbow={x:side*(34+round(6*sin(4*t))),y:hold.y+5};
      });
      pose.detail!.head.y+=round(3*cos(4*t));
    }
    return pose;
  };
  const animator=new KnopikAnimator(body,motion);
  return (mode:Action,x:number,y:number,scale:number,time:number,distance=0)=>{
    action=mode;
    const walking=mode==='walk';
    const angle=walking?0:mode==='call'?Math.PI/4:Math.PI/2;
    body.dataset.action=mode;
    body.setAttribute('transform',`translate(${x} ${y}) scale(${scale})`);
    animator.paint({
      player:{x,y,angle,hp:3},area:'apartment',weapon:'fist',checkpoint:1,tutorialOpened:true,
      moving:walking,time,walkDistance:distance,gaitWeight:walking?ease(0,.6,time)*ease(5.7,5,time):0,
      windMotion:walking?.6:.12,punchTime:0,punchSerial:1,dodgeTime:0
    },false,angle);
  };
}
export type Player=ReturnType<typeof passagePlayer>;
