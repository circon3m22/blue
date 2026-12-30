// The same center ray is used by both island combat systems. It selects the
// first visible surface/actor; the existing muzzle projectile still checks all
// intervening collisions (including an obstacle between muzzle and reticle).
const GameplayCamera=(()=>{
  function aim(camera,trace,actors,center,radius,muzzle,range=60,collision){
    const origin=camera.position.clone(),dir=camera.getWorldDirection(origin.clone())
    const end=origin.clone().addScaledVector(dir,range)
    let distance=range*Math.min(1,Math.max(0,trace(origin,end)))
    let target=null
    for(const actor of actors){
      let hit
      if(collision)hit=collision(actor,origin,dir)
      else{
        const offset=center(actor).sub(origin),along=offset.dot(dir),r=radius(actor)
        const chord=r*r-offset.lengthSq()+along*along
        if(chord<0||along<0&&offset.lengthSq()>r*r)continue
        hit=Math.max(0,along-Math.sqrt(chord))
      }
      if(hit<distance){distance=hit;target=actor}
    }
    const point=origin.addScaledVector(dir,Math.max(.06,distance))
    const blocked=muzzle&&trace(muzzle,point)<.998
    return {point,target,blocked}
  }
  // Existing YXZ orbit convention: camera behind the player and looking in
  // the opposite direction. Shift the aim/boom onto the right shoulder.
  function shoulder(yaw,distance){const x=Math.min(1.1,Math.max(.38,distance*.15));return [Math.cos(yaw)*x,-Math.sin(yaw)*x]}
  // House facade geometry follows the native shell() datum, including its
  // real door opening and lintel; a visible wall must block the shot from
  // either the camera or the actual muzzle.
  function houseTrace(a,b,homes,local){
    let hit=1;
    for(const h of homes){
      const reach=Math.hypot(h.r,h.l)+.4;
      if(h.x<Math.min(a.x,b.x)-reach||h.x>Math.max(a.x,b.x)+reach||
         h.z<Math.min(a.z,b.z)-reach||h.z>Math.max(a.z,b.z)+reach)continue;
      const [x,z]=local(h,a.x,a.z),[u,v]=local(h,b.x,b.z),y=a.y-h.base,Y=b.y-h.base;
      const H=h.multi?6.4:3.4,R=h.i===25?1.365:.693,L=h.i===25?3.12:2.48;
      const walls=[
        [-h.r-.085,-h.r+.085,-h.l-.08,h.l+.08,0,H],
        [h.r-.085,h.r+.085,-h.l-.08,h.l+.08,0,H],
        [-h.r,h.r,-h.l-.085,-h.l+.085,0,H],
        [-h.r,h.door-R,h.l-.085,h.l+.085,0,H],
        [h.door+R,h.r,h.l-.085,h.l+.085,0,H],
        [h.door-R,h.door+R,h.l-.085,h.l+.085,L,H]
      ];
      for(const [x0,x1,z0,z1,y0,y1] of walls){
        let enter=0,exit=hit;
        for(const [start,delta,min,max] of [[x,u-x,x0,x1],[z,v-z,z0,z1],[y,Y-y,y0,y1]]){
          if(Math.abs(delta)<1e-8){if(start<min||start>max){exit=-1;break}continue}
          const p=(min-start)/delta,q=(max-start)/delta;
          enter=Math.max(enter,Math.min(p,q));exit=Math.min(exit,Math.max(p,q));
          if(enter>exit)break;
        }
        if(enter<=exit&&exit>1e-6)hit=enter;
      }
    }
    return hit;
  }
  const mode=top=>top?'top':'3d'
  const parse=value=>value!=='3d'
  return {aim,shoulder,houseTrace,mode,parse}
})()
