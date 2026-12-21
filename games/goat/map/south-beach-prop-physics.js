import * as T from 'three'

const {max,min,hypot,abs,sin,exp,floor}=Math
const cell=4.5
const key=(x,z)=>x+':'+z
const zero={x:0,y:0,z:0}
// These are the individual collider sizes and break counts in goat/beach.js.
// Upholstery, canopy geometry and fragment effects remain with the renderer
// and combat respectively. There is only one owner of hit point deductions.
export const beachPropShape={
 chair:{r:.61,h:1.07,hp:2},parasol:{r:.16,h:2.86,hp:3}
}
const familyGains={shrub:1,grass:.73,flower:.57}

// The source shrubs.js spring. The anchor stays at its planted location;
// the second basis column tilts and the vertical basis compresses on contact.
export function updateBeachPlantSpring(b,dt,time,p,velocity=zero,rolling=false){
 const u=p?b.x-p.x:0,v=p?b.z-p.z:0,d=p?hypot(u,v):0
 const contact=p?max(0,1-d/(b.s+.42))*max(0,1-abs(b.y-p.y)*1.3):0
 const force=contact*(rolling?1.54:.93)/max(.26,d)
 const gust=.041*sin(time*1.72+b.x)+.028*sin(b.z+time*3.1)
 const drag=exp(-dt*8.6)
 b.vx=(b.vx+(force*u+velocity.x*.046*contact+gust-b.dx)*dt*157)*drag
 b.vz=(b.vz+(force*v+velocity.z*.046*contact+.4*gust-b.dz)*dt*157)*drag
 b.dx+=dt*b.vx;b.dz+=dt*b.vz
 b.press+=(contact*(rolling?.83:.44)-b.press)*(1-exp(-dt*12))
 return contact
}

export function createSouthBeachPropPhysics({obstacles,audio}){
 const props=[],propByMatrix=new WeakMap(),plants=new WeakMap(),grid=new Map(),moving=new Set()
 let timeNow=0,lastRustle=-Infinity,maxS=1
 const hitRotation=new T.Matrix4(),lastImpulse={x:0,y:0,z:0,power:0,time:-Infinity}

 // Register each actual chair or pole separately, not the whole umbrella set.
 // The owned array is shared with walking, melee line-of-sight and projectiles.
 function addProp({base,matrix,pole=false,paint,scale=1,collider,parts=[],setVisible}){
  if(matrix&&propByMatrix.has(matrix))return propByMatrix.get(matrix)
  if(!base)base=new T.Vector3().setFromMatrixPosition(matrix)
  else if(!base.isVector3)base=new T.Vector3(base.x,base.y,base.z)
  const spec=pole?beachPropShape.parasol:beachPropShape.chair
  const shape=collider??[base.x,base.z,spec.r*scale,spec.h*scale]
  const prop={base,pole,paint,collider:shape,parts,life:spec.hp,matrix,setVisible,
   hitTime:-Infinity,hitForce:0,hitAxis:new T.Vector3(),pose:matrix?.clone()}
  if(!obstacles.includes(shape))obstacles.push(shape)
  props.push(prop)
  if(matrix)propByMatrix.set(matrix,prop)
  return prop
 }
 function breakProp(o){
  o.life=0
  const i=obstacles.indexOf(o.collider)
  if(i>=0)obstacles.splice(i,1)
  o.setVisible?.(false)
 }
 function resetProps(){
  for(const o of props){
   o.life=(o.pole?beachPropShape.parasol:beachPropShape.chair).hp
   o.hitTime=-Infinity;o.hitForce=0
   if(!obstacles.includes(o.collider))obstacles.push(o.collider)
   o.setVisible?.(true)
  }
 }
 // A leave-one-frame recoil is independent of taking damage. Its pivot
 // stays at the floor anchor, so neither the collision center nor the
 // neighbouring objects in the instance batch are dragged along.
 function impact(o,p,dir,amount=1){
  if(!o.life||!(amount>0))return
  let dx=dir?.x||0,dz=dir?.z||0,d=hypot(dx,dz)
  if(d<.001&&p){dx=o.base.x-p.x;dz=o.base.z-p.z;d=hypot(dx,dz)}
  o.hitAxis.set(d>.001?dz/d:0,0,d>.001?-dx/d:1)
  o.hitTime=timeNow
  o.hitForce=min(1,.58+.31*amount)*(o.pole?.12:.151)
 }
 function propPose(matrix,t=timeNow){
  const o=propByMatrix.get(matrix),age=t-(o?.hitTime??-Infinity)
  if(!o?.life||age<0||age>(o.pole?.68:.48))return matrix
  const theta=sin(age*(o.pole?21:23))*exp(-age*(o.pole?8:10))*o.hitForce
  hitRotation.makeRotationAxis(o.hitAxis,theta)
  o.pose.multiplyMatrices(hitRotation,matrix)
  const e=matrix.elements;o.pose.setPosition(e[12],e[13],e[14])
  return o.pose
 }
 const furniture={props,add:addProp,breakProp,reset:resetProps,impact,pose:propPose,
  isBroken:matrix=>propByMatrix.get(matrix)?.life===0}
 function addPlant(matrix,{kind='shrub'}={}){
  if(!Object.hasOwn(familyGains,kind))throw new Error('Unsupported soft beach plant '+kind)
  if(plants.has(matrix))return plants.get(matrix)
  const e=matrix.elements,s=hypot(e[0],e[1],e[2]),x=e[12],z=e[14]
  const b={x,z,s,y:e[13]-.057,kind,gain:familyGains[kind],
   vx:0,vz:0,dx:0,dz:0,press:0,until:-Infinity,stamp:-Infinity,stepped:false,pose:matrix.clone()}
  const k=key(floor(x/cell),floor(z/cell)),row=grid.get(k)??[]
  if(!row.length)grid.set(k,row)
  row.push(b);plants.set(matrix,b);maxS=max(maxS,s)
  return b
 }
 function nearby(x,z,r,visit){
  for(let i=floor((x-r)/cell);i<=floor((x+r)/cell);i++)
   for(let j=floor((z-r)/cell);j<=floor((z+r)/cell);j++){
    const row=grid.get(key(i,j))
    if(row)for(const b of row)if((b.x-x)**2+(b.z-z)**2<r*r)visit(b)
   }
 }
 function update(dt,time,p,velocity=zero,rolling=false,active=true){
  dt=max(0,min(.08,dt));timeNow=time
  const actor=active?p:null
  if(actor)nearby(actor.x,actor.z,maxS+.43,b=>{
   if(hypot(actor.x-b.x,actor.z-b.z)<b.s+.42&&abs(b.y-actor.y)<1/1.3){
    b.until=time+1.95
    moving.add(b)
   }
  })
  const speedSq=(velocity.x??0)**2+(velocity.y??0)**2+(velocity.z??0)**2
  for(const b of moving){
   const contact=updateBeachPlantSpring(b,dt,time,actor,actor?velocity:zero,rolling)
   b.stepped=true;b.stamp=-Infinity
   if(actor&&b.kind==='shrub'&&contact>.29&&speedSq>1&&time-lastRustle>.43){
    audio?.play('sand',b,.27,1.58);lastRustle=time
   }
   if(time>b.until&&contact===0){
    // By now the damped impulse is back under the standing wind. Switch
    // to the cheap analytic gust when the player is not near the plant.
    moving.delete(b);b.stepped=false
    b.vx=b.vz=b.dx=b.dz=b.press=0
   }
  }
 }
 function pose(matrix,time=timeNow){
  const b=plants.get(matrix)
  if(!b)return matrix
  if(b.stamp===time)return b.pose
  b.stamp=time
  const e=b.pose.copy(matrix).elements
  const gust=.041*sin(time*1.72+b.x)+.028*sin(b.z+time*3.1)
  const dx=b.stepped?b.dx:gust*.88,dz=b.stepped?b.dz:gust*.35
  // Only the vertical basis bends: the geometry is rooted at the original
  // position and never slides. Quiet far silhouettes still move in the wind.
  e[4]+=dx*b.s*b.gain;e[6]+=dz*b.s*b.gain
  e[5]*=1-max(0,min(.88,b.press*b.gain))
  return b.pose
 }
 function impulse(p,power){
  let count=0
  Object.assign(lastImpulse,{x:p.x,y:p.y,z:p.z,power,time:timeNow})
  nearby(p.x,p.z,4.5,b=>{
   const u=b.x-p.x,v=b.z-p.z,r=hypot(u,v)
   const force=max(0,1-r/4.5)*power/max(.2,r)
   b.vx+=u*force;b.vz+=v*force
   b.until=timeNow+1.95;moving.add(b);count++
  })
  return count
 }
 function resetPlants(){
  for(const b of moving){
   b.vx=b.vz=b.dx=b.dz=b.press=0;b.stepped=false;b.stamp=-Infinity;b.until=-Infinity
  }
  moving.clear();lastRustle=-Infinity;lastImpulse.power=0;lastImpulse.time=-Infinity
 }
 const bushes={add:addPlant,update,pose,impulse,reset:resetPlants,lastImpulse}
 return {furniture,bushes}
}
