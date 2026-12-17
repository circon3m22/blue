import {abs,clamp,cos,ease,mix,PI,round,sin,TAU} from './math';
import type {KnopikPose} from '../go/app/knopik-adventure-animation';

export const rollDuration=.46;
export const rollSpeed=(phase:number)=>.5+PI*.25*sin(PI*clamp(phase));

// In rig space the ground is y=0 and the skull centre sits 29 units
// above the neck pivot. Fold each joint before moving the centre of mass.
export function tuck(pose:KnopikPose,phase:number){
  const detail=pose.detail!;
  const into=ease(0,.27,phase),out=ease(1,.74,phase),fold=into*out;
  const coil=ease(.10,.31,phase)*ease(.88,.64,phase);
  const reach=ease(.03,.16,phase)*ease(.34,.20,phase);
  const step=ease(.58,.8,phase)*ease(1,.84,phase);
  const axial=pose.rig==='front'||pose.rig==='back';
  const face=pose.rig==='back'?-1:1;
  const theta=TAU*ease(.045,.955,phase);
  const tilt=sin(theta),up=cos(theta);
  const blend=(v:{x:number;y:number},x:number,y:number,n=fold)=>({
    x:round(mix(v.x,x,n)),y:round(mix(v.y,y,n))
  });
  // When moving into/out of the screen, project the turn along depth.
  // Show the back during the tuck and the soles on the way out.
  if(axial&&phase>.26&&phase<.71)pose.rig=face>0?'back':'front';
  const nod=axial?13*tilt:18+42*coil;
  const cx=axial?tilt*7:10-8*coil;
  const cy=axial?-56-17*up+face*tilt*15:-76+12*coil;
  detail.head=blend(detail.head,cx-29*sin(nod*PI/180),cy+70+29*cos(nod*PI/180));
  detail.headAngle=round(mix(detail.headAngle,nod,fold));
  detail.torsoAngle=round(mix(detail.torsoAngle,axial?-tilt*18:12-24*coil,fold));
  pose.lift=blend(pose.lift,axial?0:-10,-6+(axial?up*13:8));
  pose.tail=blend(pose.tail,axial?face*11:-23,axial?-50+21*up-tilt*18:-30);
  detail.tailAngle=round(mix(detail.tailAngle,axial?tilt*30:coil*29-22*tilt,fold));
  detail.ears=[round(51*coil),round(-59*coil)];
  if(fold>.2)detail.eyes=coil>.38?'closed':'narrow';
  for(let i=0;i<2;i++){
    const sign=i?1:-1,arm=pose.arms[i],leg=pose.legs[i];
    const handX=axial?sign*(29+6*reach):21+sign*7+18*reach+step*8;
    const handY=axial?-51+up*30+face*tilt*12:-29-13*coil+reach*9+sign*5;
    arm.shoulder=blend(arm.shoulder,axial?sign*17:-9+sign*4,-54+sign*3);
    arm.hand=blend(arm.hand,handX,handY);
    arm.elbow=blend(arm.elbow,axial?sign*31:1+sign*7,handY-5);
    const footX=axial?sign*16:8+sign*7+step*20-reach*27;
    const footY=axial?-49+up*43-face*tilt*14+sign*5:-13*coil+sign*5-step*3;
    leg.hip=blend(leg.hip,axial?sign*10:-10,axial?-50+17*up:-27);
    leg.knee=blend(leg.knee,axial?sign*22:15+step*9,(leg.hip.y+footY)*.5-coil*11);
    leg.foot=blend(leg.foot,footX,footY);
    detail.toes[i]=round(fold*(axial?sign*21:46*reach-36*coil+step*22));
  }
}

export function rollTransform(phase:number,angle:number){
  const p=clamp(phase),turn=TAU*ease(.045,.955,p);
  const axial=abs(cos(angle))<.38;
  const fold=ease(.04,.31,p)*ease(.94,.69,p);
  const compression=.10*(ease(0,.1,p)*ease(.28,.11,p)+ease(.7,.82,p)*ease(1,.84,p));
  const degrees=axial?19*sin(turn):turn*180/PI*(cos(angle)<0?-1:1);
  const height=axial?24+3*abs(cos(turn)):24-5*cos(turn);
  const center=round(mix(26,height,fold));
  return 'scale('+(1+compression*.4)+' '+(1-compression)+') translate(0 '+(-center)+') rotate('+round(degrees)+') translate(0 26)';
}
