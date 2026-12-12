import {knopikMotion,type KnopikMotionSampler,type KnopikPose} from '../go/app/knopik-adventure-animation';
import {KNOPIK_STRIDE} from '../go/app/knopik-gait';
import {ease} from './snow-route';
import {snowTailAnchors} from './snow-knopik-art';

type Point=KnopikPose['lift'];
const pixel=(x:number,y:number):Point=>({x:Math.round(x),y:Math.round(y)});
const wrap=(phase:number)=>phase-Math.floor(phase);
function offset(p:Point,x:number,y:number){return pixel(p.x+x,p.y+y);}
function lean(p:Point,angle:number,y:number){
  return pixel(p.x-(p.y-y)*angle,p.y+p.x*angle);
}

// In the reference views, the visible foreleg sits on the near side of the
// chest. Pole plants and tool use keep their own wrist positions.
const armMounts={
  side:[[24,17],[-25,-27]],
  'front-diagonal':[[37,49],[-38,-48]],
  'back-diagonal':[[-3,-7],[-2,-8]],
} as const;

export const snowKnopikMotion:KnopikMotionSampler=(state,facing,reduced,aim)=>{
  const ski=state.skiing,jump=state.jumpPose,work=state.working;
  const fall=(state.skiFall??0),impact=Math.abs(fall);
  const neutral={...state,gaitWeight:0,sprint:0,jumpPose:undefined};
  const source=ski?state:neutral;
  const pose=knopikMotion(source,facing,reduced,aim);
  const [tailX,tailY]=snowTailAnchors[pose.rig];
  pose.tail=offset(pose.lift,tailX,tailY);
  const mounts=pose.rig==='front'||pose.rig==='back'?undefined:armMounts[pose.rig];
  const mirrored=facing==='left'||facing.endsWith('-left');
  // The first track always belongs to the dog's left paw. Rig slots
  // describe depth, which changes when a quarter view is mirrored.
  const leftSlot=facing==='front'||mirrored?1:0;
  for(let i=0;i<2;i++){
    const arm=pose.arms[i],leg=pose.legs[i];
    if(mounts&&!ski){
      const [shoulder,wrist]=mounts[i];
      arm.shoulder=offset(arm.shoulder,shoulder,0);
      if(!work)arm.hand=offset(arm.hand,wrist,0);
      arm.elbow=pixel((arm.shoulder.x+arm.hand.x)*.5+(i?-3:3),(arm.shoulder.y+arm.hand.y)*.5+5);
    }
    if(!ski&&(pose.rig==='side'||pose.rig==='front-diagonal')){
      const x=pose.rig==='side'?(i?-5:13):(i?-24:24);
      leg.hip=offset(leg.hip,x,0);
      leg.knee=offset(leg.knee,x,0);
      leg.foot=offset(leg.foot,x,0);
    }
  }
  const detail:NonNullable<KnopikPose['detail']>={
    head:pose.lift,headAngle:0,torsoAngle:0,tailAngle:0,toes:[0,0],ears:[0,0],eyes:'open',
  };
  if(reduced)return {...pose,detail};

  const mirror=mirrored?-1:1;
  const dx=Math.cos(aim)*mirror,dy=Math.sin(aim);
  const time=state.time??0,wind=state.windMotion??0,shake=state.snowShake??0;
  const ruffle=Math.sin(shake*Math.PI);
  const shiver=ruffle*Math.sin(shake*Math.PI*14);
  const aftershake=ruffle*Math.sin(shake*Math.PI*14-1.11);
  const phase=state.walkDistance/KNOPIK_STRIDE-.25;
  const cycle=phase*Math.PI*2;
  const weight=jump||ski||work||impact?0:state.gaitWeight??Number(state.moving);
  const sprint=(state.sprint??0)*weight,snow=(state.gaitLoad??0)*weight;
  const stance=.59-.18*sprint+.035*snow;
  const press=weight*(1-ease(0,.16,wrap(phase*2)));
  const breathing=Math.sin(time*2.7)*(1-weight);
  let forward=weight*(2+snow*4+sprint*8),drop=press*(2+snow*3)+breathing*1.35;
  let tuck=0,extend=0,landing=0,launch=0;
  drop+=impact*12+Math.abs(shiver)*3;
  if(jump){
    const p=jump.rise;
    launch=jump.airborne?ease(0,.085,p)*(1-ease(.095,.29,p)):0;
    tuck=jump.airborne?ease(.10,.36,p)*(1-ease(.59,.87,p)):0;
    extend=jump.airborne?ease(.60,.94,p):0;
    landing=jump.recover*(.22+.78*ease(1,.54,jump.recover));
    forward=launch*4+tuck*8+extend*6+landing*10;
    drop=jump.crouch*8-tuck*3+extend*2+landing*10;
  }
  if(ski){
    const pole=ease(.13,.30,ski.polePhase)*(1-ease(.46,.79,ski.polePhase));
    forward=4+ski.tuck*7+pole*7;
    drop=(ski.suspension??0)*2;
    detail.torsoAngle=Math.round(dx*(6+ski.tuck*10+pole*13)+ski.lean*mirror*3);
  }else{
    detail.torsoAngle=Math.round(dx*(forward*.93+launch*2)+Math.sin(cycle)*weight*2.7);
  }

  const bodyX=dx*forward*.65+Math.sin(cycle)*weight*1.65;
  const bodyY=drop+dy*forward*.21;
  pose.lift=offset(pose.lift,bodyX,bodyY);
  const radians=detail.torsoAngle*Math.PI/180;
  const neck=lean(pixel(0,-70),radians,-27);
  const follow=Math.sin(cycle-.74)*weight;
  detail.head=offset(pose.lift,neck.x*.78-follow*2+shiver*5,neck.y+70-breathing*.75-extend*3);
  detail.headAngle=Math.round(-detail.torsoAngle*.36+follow*(2.5+sprint*2)-dx*extend*5+dx*landing*4-fall*mirror*11+shiver*9);
  pose.tail=offset(pose.tail,bodyX*.65,bodyY*.68);
  detail.tailAngle=Math.round(Math.sin(cycle-1.08)*weight*(7+sprint*9)+breathing*4+dx*(launch*14-tuck*12+landing*14)-detail.torsoAngle*.41+aftershake*13);
  const flutter=Math.sin(time*9.1)*wind;
  detail.ears=[Math.round(follow*4+flutter*5+aftershake*9+dx*(launch*6+landing*8)),Math.round(-follow*4+flutter*4-aftershake*7+dx*(tuck*6+landing*6))];
  const blink=(time+1.91)%4.18;
  detail.eyes=blink>4.04||impact>.68||ruffle>.66?'closed':blink>3.97||wind>.73||landing>.64||sprint>.72?'narrow':'open';

  for(let i=0;i<2;i++){
    const sign=i?1:-1,arm=pose.arms[i],leg=pose.legs[i];
    arm.shoulder=offset(lean(arm.shoulder,radians,-27),bodyX,bodyY);
    leg.hip=offset(leg.hip,bodyX*.65,bodyY*.55);
    if(ski){
      // A planted tip is resolved later against the wrist's world contact.
      const rise=ease(.0,.32,ski.polePhase)*(1-ease(.38,.62,ski.polePhase));
      arm.hand=offset(arm.hand,dx*rise*4,bodyY*.65-rise*4);
      leg.knee=offset(leg.knee,dx*(ski.tuck*10+(ski.suspension??0)*8)+ski.lean*3,drop*.5);
    }else if(state.climbPhase!==undefined){
      const grab=ease(.03,.34,state.climbPhase),up=ease(.24,.74,state.climbPhase);
      const settle=1-ease(.84,1,state.climbPhase);
      arm.hand=offset(arm.hand,dx*(9+14*grab)*settle+sign*3,-(7+19*grab)*settle+dy*grab*7);
      leg.foot=offset(leg.foot,-dx*9*(1-up)+dx*6*up,-14*up*settle);
      leg.knee=offset(leg.knee,dx*up*7,-up*9*settle);
    }else if(state.swimming){
      const hurry=state.sprint??0;
      const stroke=Math.sin((state.swimStroke??time*(7.7+hurry*2))+i*Math.PI),reach=Math.max(0,stroke);
      arm.hand=offset(arm.hand,dx*stroke*(17+6*hurry)+(i?1:-1)*8,-14-reach*(9+5*hurry)+dy*stroke*6);
      leg.foot=offset(leg.foot,-dx*stroke*9,8+stroke*3);
    }else if(impact){
      const tilt=fall*mirror;
      leg.foot=offset(leg.foot,sign*impact*7-tilt*7,-impact*(i?8:4));
      leg.knee=offset(leg.knee,sign*impact*8-tilt*3,drop*.35-impact*4);
      arm.hand=offset(arm.hand,sign*impact*12+tilt*5,-impact*(i?19:11));
      detail.toes[i]=Math.round(tilt*sign*22);
    }else if(jump){
      const kick=launch*(i?8:17),knee=tuck*(i?15:23);
      leg.foot=offset(leg.foot,dx*(knee*.82-kick+extend*9)+sign*tuck*2,
        -knee+dy*(extend*5-kick*.42)-landing*1.5);
      detail.toes[i]=Math.round(dx*(launch*22-tuck*13+extend*9));
      leg.knee=pixel((leg.hip.x+leg.foot.x)*.5+dx*(5+tuck*7+landing*4),
        (leg.hip.y+leg.foot.y)*.5-2-tuck*5);
      arm.hand=offset(arm.hand,bodyX+dx*(launch*-12+tuck*18+extend*7)+sign*(tuck*6+landing*4),
        bodyY-5-launch*5-tuck*(i?18:12)-extend*4+landing*3);
    }else{
      const gait=wrap(phase+(i===leftSlot?0:.5));
      const lifted=ease(stance,1,gait);
      const swing=gait<=stance?0:Math.sin(Math.PI*lifted);
      const travel=gait<=stance?1-2*gait/stance:2*lifted-1;
      // The stance travels back by the same ground distance as the body
      // travels forward. Only the return arc lifts the paw off the surface.
      const reach=KNOPIK_STRIDE*stance*weight/(1+snow*.18);
      const clearance=swing*weight*(13+sprint*13+snow*14);
      leg.foot=offset(leg.foot,dx*reach*travel,dy*reach*travel*.42-clearance);
      leg.knee=pixel((leg.hip.x+leg.foot.x)*.5+dx*(weight*4+clearance*.35),
        (leg.hip.y+leg.foot.y)*.5-1-clearance*.19);
      const toe=(-ease(stance-.17,stance,gait)*(1-ease(stance,.85,gait))*19+7*swing)*weight;
      detail.toes[i]=Math.round(dx*toe);
      if(!work){
        arm.hand=offset(arm.hand,bodyX-dx*travel*weight*(10+sprint*12+snow*3),
          bodyY-dy*travel*weight*(4+sprint*5)-Math.abs(travel)*(sprint*7+snow*5)-snow*5);
      }
    }
    const hang=ski?4:2,elbowSide=mounts&&!ski&&pose.rig!=='back-diagonal'?-sign:sign;
    arm.elbow=pixel(arm.shoulder.x+(arm.hand.x-arm.shoulder.x)*.45+elbowSide*(hang+snow*3)-dx*sprint*4,
      arm.shoulder.y+(arm.hand.y-arm.shoulder.y)*.56+5+tuck*2);
  }
  return {...pose,detail};
};
