// Visual grounding only: reuse the physical dry floor and the original dog's
// authored paw geometry. Never move the actor, alter hitboxes, or change speed.
;(function(global){
  'use strict';
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  function smooth(a,b,n){const q=clamp((n-a)/(b-a));return q*q*(3-2*q)}
  function support(phase,i,speed){
    // The leg moving forward is allowed to swing; the trailing paw plants.
    const stride=smooth(.08,.75,Math.abs(speed));
    const forward=(i===0?1:-1)*Math.sin(phase);
    return 1-stride*smooth(-.04,.36,forward);
  }
  function correction(samples,weight,floor,allow=.145){
    if(!Number.isFinite(floor))return 0;
    let rise=-Infinity;
    for(const s of samples){
      if(!Number.isFinite(s.floor)||Math.abs(s.floor-floor)>.44)return 0;
      rise=Math.max(rise,s.floor+.008-s.y);
    }
    if(!Number.isFinite(rise))return 0;
    // Clear penetrating swing paws too, but do not plant a lifted swing paw.
    // The limit avoids grotesque stretching on a sharp terrace/step.
    return clamp(rise>0?rise:rise*clamp(weight),-allow,allow)||0;
  }
  function create(T){
    const sample=new T.Vector3(),samples=Array.from({length:3},()=>({y:0,floor:0})),
      sole=[[-.336,.035],[-.329,-.071],[-.329,.154]];
    return function fit(leg,phase,i,speed,physicalFloor,groundAt){
      // Original paw is 48 units below its hip (7 mm/unit). Transform its
      // bottom and heel/toe of the flat ring, not an arbitrary capsule foot.
      leg.updateWorldMatrix(true,false);
      for(let j=0;j<sole.length;j++){
        sample.set(0,sole[j][0],sole[j][1]).applyMatrix4(leg.matrixWorld);
        const q=samples[j];q.y=sample.y;q.floor=groundAt(sample.x,sample.z);
      }
      const lift=correction(samples,support(phase,i,speed),physicalFloor);
      // The dry pose parent has no tumble rotation; offset stays local to the
      // paw, preserving authored gait/weapon pose and all physics state.
      leg.position.y+=lift;return lift;
    }
  }
  global.KordaPaw=Object.freeze({create,correction,support});
})(globalThis);
