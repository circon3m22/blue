const {abs,atan2,ceil,cos,exp,hypot,max,min,sin}=Math
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
const boundedPitch=p=>clamp(p,-1.568,1.48)
export const freeFlightBounds={minX:-2400,maxX:4900,minZ:-2500,maxZ:5700,clearance:1.7}

export function flightAngles(direction,fallbackYaw=0){
 const {x,y,z}=direction,flat=hypot(x,z)
 return {yaw:flat>1e-6?atan2(x,-z):fallbackYaw,pitch:boundedPitch(atan2(y,flat))}
}
export function flightStick(dx,dz,radius=36){
 const r=hypot(dx,dz),edge=clamp(r/radius,0,1),dead=.16
 if(edge<=dead)return {x:0,z:0,dx:0,dz:0}
 const t=(edge-dead)/(1-dead),power=t*(.55+.45*t)
 return {x:dx/r*power,z:dz/r*power,dx:dx/r*edge*radius,dz:dz/r*edge*radius}
}
export function flightWheelPixels(delta,mode,height){
 return clamp(delta*(mode===1?16:mode===2?max(80,height):1),-240,240)
}

export function createFreeFlight(){
 const {minX,maxX,minZ,maxZ,clearance}=freeFlightBounds
 let vx=0,vy=0,vz=0,wheel=0,targetYaw=0,targetPitch=0
 function reset(yaw,pitch){
  vx=vy=vz=wheel=0;targetYaw=yaw;targetPitch=boundedPitch(pitch)
 }
 function look(dx,dy){targetYaw+=dx*.005;targetPitch=boundedPitch(targetPitch-dy*.005)}
 function zoom(pixels,altitude){
  const step=min(550,4+max(0,altitude)*.12)
  wheel=clamp(wheel-pixels*step/120,-step*1.6,step*1.6)
 }
 function settle(current,target,k){
  const moved=target+(current-target)*k
  return abs(target-moved)<1e-5?target:moved
 }
 function step(p,dt,{yaw,pitch,x,y,z,speed,ground,ceiling}){
  if(!(dt>0))return {yaw,pitch}
  const lookDecay=exp(-dt/.048)
  yaw=settle(yaw,targetYaw,lookDecay);pitch=settle(pitch,targetPitch,lookDecay)
  const length=hypot(x,y,z),scale=speed/max(1,length)
  const s=sin(yaw),c=cos(yaw),tx=(x*c-z*s)*scale,ty=y*scale,tz=(z*c+x*s)*scale
  const tau=length ? .135 : .076,k=exp(-dt/tau),area=tau*(1-k)
  // Analytic displacement makes the ramp and braking independent of frame rate.
  let dx=tx*dt+(vx-tx)*area,dy=ty*dt+(vy-ty)*area,dz=tz*dt+(vz-tz)*area
  vx=settle(vx,tx,k);vy=settle(vy,ty,k);vz=settle(vz,tz,k)
  let distance=wheel*(1-exp(-dt/.087))
  wheel-=distance
  if(abs(wheel)<.002){distance+=wheel;wheel=0}
  const cp=cos(pitch);dx+=s*cp*distance;dy+=sin(pitch)*distance;dz-=c*cp*distance
  // At boost speed a frame can span the crest of a hill. Keep clearance
  // along the segment, not only at its endpoint, without forcing a descent.
  const n=clamp(ceil(hypot(dx,dz)/5),1,24)
  for(let i=0;i<n;i++){
   const ix=p.x+dx/n,iz=p.z+dz/n,wanted=p.y+dy/n,lo=ground(clamp(ix,minX,maxX),clamp(iz,minZ,maxZ))+clearance
   p.x=clamp(ix,minX,maxX);p.z=clamp(iz,minZ,maxZ);p.y=clamp(wanted,lo,max(lo,ceiling))
   if(p.x!==ix&&Math.sign(vx)===Math.sign(dx))vx=0
   if(p.z!==iz&&Math.sign(vz)===Math.sign(dz))vz=0
   if(p.y!==wanted&&Math.sign(vy)===Math.sign(dy))vy=0
  }
  return {yaw,pitch}
 }
 return {look,reset,step,zoom}
}
