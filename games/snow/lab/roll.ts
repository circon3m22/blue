import {abs,clamp,cos,ease,mix,PI,round,sin,TAU} from './math';
import type {KnopikPose} from '../go/app/knopik-adventure-animation';

export const rollDuration=.56;
// Load the hind paws, spring forward, then transfer weight to the shoulder.
// Physics and both renderers share the same flight interval.
export function rollLift(p:number){
  const u=clamp((p-.095)/.445);
  return 4*u*(1-u)*30;
}
export function rollSpeed(p:number){
  return .24+1.23*ease(.02,.23,p)-.64*ease(.29,.64,p)+.29*ease(.71,.91,p)-.48*ease(.91,1,p);
}
function rotation(p:number){
  // The head leads the dive. Most of the turn happens on contact.
  return TAU*(.22*ease(.06,.43,p)+.59*ease(.31,.77,p)+.19*ease(.60,.96,p));
}

// In rig space the ground is y=0 and the skull centre sits 29 units
// above the neck pivot. Fold each joint before moving the centre of mass.
export function tuck(pose:KnopikPose,phase:number){
  const detail=pose.detail!;
  const into=ease(.01,.20,phase),out=ease(1,.83,phase),fold=into*out;
  const coil=ease(.23,.44,phase)*ease(.81,.63,phase);
  const reach=ease(.07,.22,phase)*ease(.46,.29,phase);
  const step=ease(.66,.83,phase)*ease(1,.87,phase);
  const axial=pose.rig==='front'||pose.rig==='back';
  const face=pose.rig==='back'?-1:1;
  const theta=rotation(phase);
  const tilt=sin(theta),up=cos(theta);
  const blend=(v:{x:number;y:number},x:number,y:number,n=fold)=>({
    x:round(mix(v.x,x,n)),y:round(mix(v.y,y,n))
  });
  // When moving into/out of the screen, project the turn along depth.
  // Show the back during the tuck and the soles on the way out.
  if(axial&&phase>.34&&phase<.68)pose.rig=face>0?'back':'front';
  const nod=axial?13*tilt:14+47*coil-11*reach;
  const cx=axial?tilt*7:9-9*coil+6*reach;
  const cy=axial?-56-17*up+face*tilt*15:-74+19*coil;
  detail.head=blend(detail.head,cx-29*sin(nod*PI/180),cy+70+29*cos(nod*PI/180));
  detail.headAngle=round(mix(detail.headAngle,nod,fold));
  detail.torsoAngle=round(mix(detail.torsoAngle,axial?-tilt*18:12-24*coil,fold));
  pose.lift=blend(pose.lift,axial?0:-10,-6+(axial?up*13:8));
  pose.tail=blend(pose.tail,axial?face*11:-24-10*reach+7*coil,axial?-50+21*up-tilt*18:-32-14*reach+10*step);
  detail.tailAngle=round(mix(detail.tailAngle,axial?tilt*30:coil*33-31*sin(rotation(phase-.07)),fold));
  detail.ears=[round(57*coil+18*reach),round(-60*coil-12*step)];
  if(fold>.2)detail.eyes=coil>.38?'closed':'narrow';
  for(let i=0;i<2;i++){
    const sign=i?1:-1,arm=pose.arms[i],leg=pose.legs[i];
    const handX=axial?sign*(29+6*reach):18+sign*6+28*reach+step*13;
    const handY=axial?-51+up*30+face*tilt*12:-25-20*coil+reach*10+sign*6-step*7;
    arm.shoulder=blend(arm.shoulder,axial?sign*17:-9+sign*4,-54+sign*3);
    arm.hand=blend(arm.hand,handX,handY);
    arm.elbow=blend(arm.elbow,axial?sign*31:1+sign*7,handY-5);
    const footX=axial?sign*16:4+sign*7+step*(12+sign*12)-reach*(32+sign*6);
    const footY=axial?-49+up*43-face*tilt*14+sign*5:-24*coil+sign*4-step*(7-sign*6);
    leg.hip=blend(leg.hip,axial?sign*10:-10,axial?-50+17*up:-27);
    leg.knee=blend(leg.knee,axial?sign*22:15+step*9,(leg.hip.y+footY)*.5-coil*11);
    leg.foot=blend(leg.foot,footX,footY);
    detail.toes[i]=round(fold*(axial?sign*21:46*reach-36*coil+step*22));
  }
}

export function rollTransform(phase:number,angle:number){
  const p=clamp(phase),turn=rotation(p);
  const axial=abs(cos(angle))<.38;
  const fold=ease(.04,.31,p)*ease(.94,.69,p);
  const compression=.16*ease(0,.08,p)*ease(.21,.09,p)+.09*ease(.43,.55,p)*ease(.68,.56,p)
    +.13*ease(.75,.86,p)*ease(1,.86,p);
  const degrees=axial?19*sin(turn):turn*180/PI*(cos(angle)<0?-1:1);
  const height=axial?24+3*abs(cos(turn)):27-6*cos(turn)+11*ease(.40,.54,p)*ease(.74,.58,p);
  const center=round(mix(26,height,fold));
  return 'scale('+(1+compression*.4)+' '+(1-compression)+') translate(0 '+(-center)+') rotate('+round(degrees)+') translate(0 26)';
}
