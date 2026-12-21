import * as T from 'three'
import {swampMudSample} from './swamp-mud.js'

export const SWAMP_MUD_FX_CAPS=Object.freeze({prints:48,flecks:60,rings:24})
const TAU=Math.PI*2
const {cos,sin,hypot,max,min}=Math
const bounded=(x,lo=0,hi=1)=>max(lo,min(hi,x))
const fade=(lo,hi,x)=>{const a=bounded((x-lo)/(hi-lo));return a*a*(3-2*a)}
const palette={
 bog:{
  silt:{ink:0x584d33,wetInk:0x655940,sludge:0x8e7651,drops:0x9a8b64,ring:0xa2936a},
  peat:{ink:0x3b3426,wetInk:0x494134,sludge:0x615138,drops:0x84775f,ring:0x8d825e},
  deep:{ink:0x313124,wetInk:0x3a3528,sludge:0x51402c,drops:0x786448,ring:0x897755}},
 mangrove:{
  silt:{ink:0x556b56,wetInk:0x4f6a58,sludge:0x718874,drops:0x90ae98,ring:0x80a090},
  peat:{ink:0x3d4c3b,wetInk:0x384c42,sludge:0x5e7059,drops:0x859e88,ring:0x78927c},
  deep:{ink:0x303f36,wetInk:0x344c40,sludge:0x405e4e,drops:0x6f8674,ring:0x6c917e}}
}
function outline(append,x,z,rx,rz,angle=0){
 const corners=9,c=cos(angle),s=sin(angle)
 const point=i=>{
  const a=i*TAU/corners,k=1+.09*sin(i*7.7)
  const X=rx*k*cos(a),Z=rz*k*sin(a)
  return [x+c*X-s*Z,0,z+s*X+c*Z]
 }
 for(let i=0;i<corners;i++)append.push(x,0,z,...point(i+1),...point(i))
}
function pawGeometry(){
 const xyz=[]
 // Rounded pad, three tight toe pads. The resulting impression keeps the
 // small, asymmetric silhouette in native pixel and close-up modes.
 outline(xyz,-.024,-.158,.44,.49,.1)
 outline(xyz,-.375,.463,.139,.176,-.26)
 outline(xyz,-.015,.52,.163,.185,.07)
 outline(xyz,.325,.425,.148,.156,.34)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 return g
}
function ringGeometry(){
 const g=new T.RingGeometry(.84,1,18)
 g.rotateX(-Math.PI/2)
 return g
}
function pool(scene,name,geometry,capacity,layer,{translucent=false}={}){
 const material=new T.MeshBasicMaterial({transparent:translucent,depthWrite:!translucent,
  side:translucent?T.DoubleSide:T.FrontSide,polygonOffset:translucent,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 const strengths=translucent?new T.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage):null
 if(strengths){
  geometry.setAttribute('swampOpacity',strengths)
  material.customProgramCacheKey=()=> 'goat-swamp-impression-alpha-v1'
  material.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float swampOpacity; varying float wetlandAlpha;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\nwetlandAlpha=swampOpacity;')
   shader.fragmentShader='varying float wetlandAlpha;\n'+shader.fragmentShader
    .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\ndiffuseColor.a*=wetlandAlpha;')
  }
 }
 const mesh=new T.InstancedMesh(geometry,material,capacity)
 mesh.name=name;mesh.visible=false;mesh.frustumCulled=false;mesh.layers.set(layer)
 mesh.castShadow=mesh.receiveShadow=false
 mesh.renderOrder=name.includes('ripple')?2:name.includes('track')?1:0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0
 mesh.setColorAt(0,new T.Color(0xffffff));mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 return {mesh,strengths,set(n){
  mesh.count=n;mesh.visible=n>0
  if(n){
   mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
   if(strengths)strengths.needsUpdate=true
  }
 },dispose(){scene.remove(mesh);geometry.dispose();material.dispose()}}
}

// sampleGround follows the map's authored local water and collision floor, not
// the beach sea plane. Pools have a fixed footprint and have no shadow/depth draws.
export function createSwampMudFX(scene,sampleGround,{renderLayer=0,reducedMotion=false}={}){
 const C=SWAMP_MUD_FX_CAPS
 const paws=pool(scene,'swamp-mud-tracks',pawGeometry(),C.prints,renderLayer,{translucent:true})
 const spray=pool(scene,'swamp-mud-flecks',new T.IcosahedronGeometry(1,0),C.flecks,renderLayer)
 const ripples=pool(scene,'swamp-mud-ripples',ringGeometry(),C.rings,renderLayer,{translucent:true})
 const entries=n=>Array.from({length:n},()=>({at:-Infinity,x:0,y:0,z:0}))
 const prints=entries(C.prints),flecks=entries(C.flecks),rings=entries(C.rings)
 const impactSurface={},aSurface={},dummy=new T.Object3D(),color=new T.Color()
 const up=new T.Vector3(0,1,0),normal=new T.Vector3(),turn=new T.Quaternion(),flat=new T.Quaternion()
 let printNext=0,fleckNext=0,ringNext=0,contactDistance=0,hand=1,markTime=0,nextShock=0
 let seeded=0x5dcb230b,contacts=0,rippleCount=0,marksMade=0,wetStatus=false,wetland=null
 let px=0,pz=0,prevTime=0,initial=false
 const snapshot={kind:null,floor:0,waterY:-Infinity,waterDepth:0}
 const random=()=>{seeded=(Math.imul(seeded,1664525)+1013904223)>>>0;return seeded/4294967296}
 function clear(){
  for(const rows of [prints,flecks,rings])for(const a of rows)a.at=-Infinity
  paws.set(0);spray.set(0);ripples.set(0)
  contacts=rippleCount=marksMade=0
  printNext=fleckNext=ringNext=contactDistance=0
  hand=1;markTime=nextShock=prevTime=0;wetStatus=false;wetland=null;initial=false
  seeded=0x5dcb230b
 }
 function sample(x,z,t,out){return swampMudSample(sampleGround(x,z,t),false,out)}
 function geometryAt(x,z,t){
  const raw=sampleGround(x,z,t),id=raw?.id??raw?.kind
  const floor=Number.isFinite(raw?.floor)?raw.floor:Number.isFinite(raw?.ground)?raw.ground:Number.isFinite(raw?.bed)?raw.bed:0
  const y=Number.isFinite(raw?.waterY)?raw.waterY:-Infinity
  snapshot.kind=id==='marsh'?'bog':id;snapshot.floor=floor;snapshot.waterY=y;snapshot.waterDepth=max(0,y-floor)
  return snapshot
 }
 function terrainFloor(x,z,t,center){
  const raw=sampleGround(x,z,t)
  return Number.isFinite(raw?.floor)?raw.floor:Number.isFinite(raw?.ground)?raw.ground:Number.isFinite(raw?.bed)?raw.bed:center
 }
 function contact(t,x,z,heading,speed,rolling,entered,land){
  const foot=rolling||entered||land?0:.118*hand
  const x0=x+cos(heading)*foot,z0=z-sin(heading)*foot
  const a=sample(x0,z0,t,impactSurface)
  if(!a.kind)return
  hand=-hand
  if(entered||land||speed>.15)contacts++
  const pigment=palette[a.kind][a.material],peat=a.material==='peat',deep=a.material==='deep'
  const damp=a.waterDepth>.035
  if(a.trackHold>.02&&!a.swimming&&speed>.23&&!entered){
   const f=prints[printNext++%prints.length],s=.19
   f.at=t;f.x=x0;f.y=a.floor+.024;f.z=z0;f.heading=heading+.14*hand
   f.kind=a.kind;f.mark=Math.min(1,(deep?.33:peat?.20:.13)+a.trackHold*(deep?.65:peat?.62:.49))
   f.sx=(.084+.020*a.softness+(deep?.015:peat?.006:0))*(rolling?1.26:1)
   f.sz=(.134+.027*a.softness+(deep?.038:peat?.023:0))*(rolling?1.54:1)
   f.duration=(deep?17:peat?12:6.8)*(1-.77*fade(.002,.15,a.waterDepth))
   f.nx=bounded((terrainFloor(x0-s,z0,t,a.floor)-terrainFloor(x0+s,z0,t,a.floor))/(2*s),-.85,.85)
   f.nz=bounded((terrainFloor(x0,z0-s,t,a.floor)-terrainFloor(x0,z0+s,t,a.floor))/(2*s),-.85,.85)
   f.color=damp?pigment.wetInk:pigment.ink
   marksMade++
  }
  if(damp&&!reducedMotion){
   const r=rings[ringNext++%rings.length]
   r.at=t;r.x=x0;r.z=z0;r.y=a.waterY+.018;r.kind=a.kind
   r.duration=peat?.72:deep?.89:1.04;r.color=pigment.ring
   r.size=.34+.32*fade(.05,.46,a.waterDepth)+.16*fade(1.7,6.8,speed)+(entered||land?.22:0)
   r.mark=(peat?.23:deep?.32:.38)*(.72+.28*a.slosh)*(a.swimming?.82:1)
   rippleCount++
  }
  if(reducedMotion||(!damp&&a.softness<.18))return
  const bulk=fade(.022,.49,a.mudDepth),force=(land||entered?.36:0)+fade(.8,6,speed)+.26*bulk
  const quantity=damp?Math.min(7,(peat?2:deep?3:4)+Math.floor(force*2.7)):Math.min(5,1+Math.floor(force*(deep?3.5:2)+bulk))
  for(let k=0;k<quantity;k++){
   const f=flecks[fleckNext++%flecks.length]
   const direction=heading+3.1416+(random()-.5)*(damp?(deep?2.9:4.15):2.5)
   const slide=(damp?.4:.29)+(.36+force*1.1)*random()
   f.at=t;f.x=x0+sin(direction)*.07;f.z=z0+cos(direction)*.07
   f.y=(damp?a.waterY:a.floor)+.027;f.vx=sin(direction)*slide;f.vz=cos(direction)*slide
   f.vy=(damp?.71:.56)+(.47+force*.95)*random();f.color=damp&&random()>.24?pigment.drops:pigment.sludge
   f.size=(damp?(deep?.039:peat?.030:.026):(deep?.043:.036))*(.53+.82*random()+bulk*.28)
   f.kind=a.kind;f.duration=(damp?.28:.23)+random()*.17+force*.04
   f.spin=random()*TAU
  }
 }
 function advance(t,{x,z,heading=0,grounded=true,rolling=false,landed=false,speed=0,position,surface}={}){
  if(position){x=position.x;z=position.z}
  if(!Number.isFinite(t)||!Number.isFinite(x)||!Number.isFinite(z))return
  const at=surface??sample(x,z,t,aSurface)
  if(!at.kind){wetStatus=false;initial=false;contactDistance=0;return}
  if(wetland!==at.kind){clear();wetland=at.kind}
  const elapsed=t-markTime
  const dx=x-px,dz=z-pz,d=hypot(dx,dz)
  const newlyWet=initial&&at.waterDepth>.055&&!wetStatus
  const entering=newlyWet&&elapsed>.065&&t>=nextShock
  wetStatus=at.waterDepth>(wetStatus?.025:.055)
  if(!initial||d>1.55||t-prevTime>.45){
   initial=true;contactDistance=0;px=x;pz=z;markTime=prevTime=t;return
  }
  if(elapsed>0&&(grounded||at.swimming))contactDistance+=d
  else if(!grounded&&!at.swimming)contactDistance=0
  const stride=at.swimming?.74:rolling?.72:at.wet?.47:.52
  const footfall=contactDistance>=stride&&elapsed>.09&&speed>.15
  if((grounded||at.swimming)&&(entering||(landed&&t>=nextShock)||footfall)){
   contact(t,x,z,heading,Number.isFinite(speed)?speed:0,rolling,entering,landed)
   markTime=t;contactDistance=0
   if(entering||landed)nextShock=t+.21
  }
  px=x;pz=z;prevTime=t
 }
 function render(t){
  // Marks dissolve in place, or wash away if water crosses the imprint.
  let n=0
  for(const f of prints){
   if(!Number.isFinite(f.at))continue
   const age=t-f.at
   if(age>f.duration||age<0)continue
   const a=geometryAt(f.x,f.z,t)
   if(a.kind!==f.kind||a.waterDepth>.14){f.at=-Infinity;continue}
   const fadeout=1-fade(f.duration*.4,f.duration,age)
   const dim=f.mark*fadeout*(1-fade(.032,.15,a.waterDepth))*.66
   if(dim<.008)continue
   dummy.position.set(f.x,f.y,f.z)
   normal.set(f.nx,1,f.nz).normalize()
   flat.setFromUnitVectors(up,normal);turn.setFromAxisAngle(up,f.heading)
   dummy.quaternion.multiplyQuaternions(flat,turn)
   dummy.scale.set(f.sx,1,f.sz)
   dummy.updateMatrix();paws.mesh.setMatrixAt(n,dummy.matrix)
   paws.mesh.setColorAt(n,color.setHex(f.color));paws.strengths.setX(n++,dim)
  }
  paws.set(n);n=0
  for(const f of flecks){
   if(!Number.isFinite(f.at))continue
   const age=t-f.at
   if(age>f.duration||age<0)continue
   const x=f.x+f.vx*age,z=f.z+f.vz*age,y=f.y+f.vy*age-4.9*age*age
   const a=geometryAt(x,z,t)
   if(a.kind!==f.kind||y<max(a.floor,a.waterY)-.013){f.at=-Infinity;continue}
   dummy.rotation.set(2*age+f.spin,3*age-f.spin,2.1*age)
   dummy.position.set(x,y,z)
   const scale=f.size*(1-.83*fade(f.duration*.58,f.duration,age))
   dummy.scale.set(scale,scale*1.32,scale)
   dummy.updateMatrix();spray.mesh.setMatrixAt(n,dummy.matrix)
   spray.mesh.setColorAt(n++,color.setHex(f.color))
  }
  spray.set(n);n=0;dummy.rotation.set(0,0,0)
  for(const f of rings){
   if(!Number.isFinite(f.at))continue
   const age=t-f.at
   if(age>f.duration||age<0)continue
   const a=geometryAt(f.x,f.z,t)
   if(a.kind!==f.kind||a.waterDepth<=.026){f.at=-Infinity;continue}
   const u=age/f.duration,spread=f.size*(.21+1.18*u)
   dummy.position.set(f.x,a.waterY+.019,f.z);dummy.scale.set(spread,1,.85*spread)
   dummy.updateMatrix();ripples.mesh.setMatrixAt(n,dummy.matrix)
   ripples.mesh.setColorAt(n,color.setHex(f.color));ripples.strengths.setX(n++,f.mark*(1-u)**1.5)
  }
  ripples.set(n)
 }
 function update(t,state){
  if(!state?.active){if(initial||wetland)clear();return}
  advance(t,state);render(t)
 }
 function stats(){return Object.freeze({prints:paws.mesh.count,flecks:spray.mesh.count,rings:ripples.mesh.count,marksMade,contacts,rippleCount})}
 return {update,reset:clear,stats,dispose(){clear();paws.dispose();spray.dispose();ripples.dispose()}}
}
