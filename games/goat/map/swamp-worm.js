import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {swampRandom} from './swamp-life.js'

const {PI,sin,cos,min,max,hypot}=Math,TAU=PI*2
const clamp=x=>max(0,min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,t)=>a+(b-a)*t
const SEGMENTS=11,BUBBLES=16,UP=new T.Vector3(0,1,0)
const HIDE=new T.Matrix4().makeScale(0,0,0)
function painted(g,color,x=0,y=0,z=0){
 if(g.index){const a=g;g=g.toNonIndexed();a.dispose()}
 g.translate(x,y,z)
 const c=new T.Color(color),n=g.attributes.position.count,colors=new Float32Array(n*3)
 for(let i=0;i<n;i++)colors.set(c.toArray(),i*3)
 g.setAttribute('color',new T.BufferAttribute(colors,3));return g
}
const torus=(r,t,n)=>new T.TorusGeometry(r,t,4,n).rotateX(PI/2)
const egg=(sx,sy,sz)=>new T.SphereGeometry(1,8,5).scale(sx,sy,sz)
function merge(parts){const output=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());return output}
function band(){return merge([
 painted(new T.CylinderGeometry(.83,.96,1.22,8,1),0x55403e),
 painted(torus(.87,.111,10),0x856453,0,.33),
 painted(torus(.82,.043,10),0xb58a67,0,.39),
 painted(torus(.92,.058,8),0x63403e,0,-.24),
 painted(egg(.19,.16,.13),0x987765,0,.17,.89),
 painted(egg(.12,.12,.13),0xc9a476,.40,.16,.83),
 painted(egg(.12,.12,.13),0xc9a476,-.40,.16,.83),
])}
function headGeometry(){
 const g=[painted(egg(.42,.51,.38),0x695551),painted(egg(.32,.23,.36),0x9b775e,0,.30),
  painted(torus(.235,.105,10),0xcaa174,0,.49),painted(egg(.21,.036,.21),0x342d39,0,.485),
  painted(torus(.15,.024,8),0x864b5a,0,.527)]
 for(const a of [-1,1]){
  g.push(painted(egg(.104,.133,.105),0x3e3542,.274*a,.22,.232),painted(egg(.077,.087,.07),0xd7d89a,.280*a,.24,.307),
   painted(egg(.034,.061,.045),0x222b2e,.281*a,.24,.36),painted(egg(.121,.15,.08),0xaa8068,.356*a,.11,-.06))
 }
 return merge(g)
}
function makeGeo(root){
 const skin=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 const body=new T.InstancedMesh(band(),skin,SEGMENTS),head=new T.Mesh(headGeometry(),skin)
 body.name='swamp-worm-segmented-body';head.name='swamp-worm-head'
 body.frustumCulled=head.frustumCulled=false;body.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const bubbles=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial({color:0xbca675}),BUBBLES)
 const wake=new T.InstancedMesh(new T.RingGeometry(.87,1,18).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xb79b6d,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide}),3)
 bubbles.name='swamp-worm-mud-bubbles';wake.name='swamp-worm-visible-warning'
 for(const m of [bubbles,wake]){m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)}
 root.add(body,head,bubbles,wake);return {body,head,bubbles,wake,skin}
}
const mud=(sample,x,z)=>{
 const s=sample(x,z)
 return s&&Number.isFinite(s.y)&&!s.safe&&(s.deep===true||s.deep!==false&&Number.isFinite(s.depth)&&s.depth>=.27)?s:null
}

// State only advances in active, unpaused walk. Parent validates player
// immunity/health and supplies authoritative deep/safe terrain sampling.
export function createSwampWorm(scene,{seed=96013,surfaceAt=()=>null,onGrab=()=>false,reducedMotion=()=>false,onCue=()=>{}}={}){
 const random=swampRandom(seed),root=new T.Group();root.name='goat-swamp-worm';root.visible=false;scene.add(root)
 const {body,head,bubbles,wake,skin}=makeGeo(root),mover=new T.Object3D()
 const tail=new T.Vector3(),tip=new T.Vector3(),control=new T.Vector3(),mid=new T.Vector3(),tangent=new T.Vector3()
 const curve=new T.QuadraticBezierCurve3(tail,control,tip);curve.arcLengthDivisions=24
 const target={p:tip,radius:.52,applyDamage},targets=[target]
 let state='idle',clock=0,duration=0,cooldown=35+random()*35,health=3,struck=false,disposed=false
 let areaX=0,areaZ=0,areaY=0,aimX=0,aimZ=0,retreatX=0,retreatZ=0,retreatY=0
 function enter(next,len){state=next;duration=len;clock=0;root.visible=next!=='idle'}
 function retire(){
  cooldown=35+random()*35;enter('idle',0);struck=false
 }
 function begin(player){
  const angle0=random()*TAU
  let best=null
  for(let i=0;i<16;i++){
   const angle=angle0+i*TAU/16,dist=2.06+random()*.72
   const x=player.x+sin(angle)*dist,z=player.z+cos(angle)*dist,s=mud(surfaceAt,x,z)
   if(s&&(!best||(s.depth??1)>(best.sample.depth??1)))best={x,z,sample:s}
  }
  // A soft ribbon can be narrower than the normal emergence radius once
  // the real roots and protected paths are excluded. Retain the wide ring
  // whenever it works, and try the same safe sampler on shorter bands only
  // on failure. Minimum 1.1 m leaves the player outside the emergence.
  if(!best)for(const dist of [1.1,1.35,1.65])for(let i=0;i<32;i++){
   const angle=angle0+i*TAU/32
   const x=player.x+sin(angle)*dist,z=player.z+cos(angle)*dist,s=mud(surfaceAt,x,z)
   if(s&&(!best||(s.depth??1)>(best.sample.depth??1)))best={x,z,sample:s}
  }
  if(!best){cooldown=2.5;return}
  areaX=best.x;areaZ=best.z;areaY=best.sample.y;aimX=player.x;aimZ=player.z
  health=3;struck=false;enter('warning',1.22);onCue('stir',{x:areaX,y:areaY,z:areaZ})
 }
 function hiding(){
  retreatX=tip.x;retreatY=tip.y;retreatZ=tip.z;enter('retreat',.96)
 }
 function hitTargets(){return (state==='rise'||state==='lunge')&&tip.y>areaY+.23?targets:[]}
 function applyDamage(amount=1){
  if(!hitTargets().length||!Number.isFinite(amount)||amount<=0)return false
  health=max(0,health-amount)
  if(health===0)hiding()
  return true
 }
 function setMatrix(mesh,i,x,y,z,sx,sy,sz,yaw=0){
  mover.position.set(x,y,z);mover.rotation.set(0,yaw,0);mover.scale.set(sx,sy,sz);mover.updateMatrix();mesh.setMatrixAt(i,mover.matrix)
 }
 function animate(){
  if(state==='idle')return
  const motion=!reducedMotion(),t=duration>0?clamp(clock/duration):0
  let tx=areaX,ty=areaY-1.10,tz=areaZ,gain=1
  if(state==='rise'){ty=mix(areaY-.28,areaY+1.63,ease(t));tx=mix(areaX,aimX,.19*t);tz=mix(areaZ,aimZ,.19*t);gain=.56}
  if(state==='lunge'){
   const reach=ease(min(1,t*1.67)),toward=.19+.81*reach
   tx=mix(areaX,aimX,toward);tz=mix(areaZ,aimZ,toward);ty=mix(areaY+1.63,areaY+.66,reach);gain=.47
  }
  if(state==='retreat'){
   tx=mix(retreatX,areaX,ease(t));tz=mix(retreatZ,areaZ,ease(t));ty=mix(retreatY,areaY-.94,ease(t));gain=.82
  }
  body.visible=head.visible=state!=='warning'
  if(body.visible){
   tail.set(areaX,areaY-.78,areaZ);tip.set(tx,ty,tz)
   control.set(mix(areaX,tx,.31),max(ty+.29,areaY+.25),mix(areaZ,tz,.31))
   curve.updateArcLengths()
   const length=curve.getLength(),n=clamp(length*.24)*SEGMENTS
   body.count=max(4,Math.round(n))
   for(let i=0;i<body.count;i++){
    const u=(i+.46)/body.count,p=curve.getPointAt(u,mid),dir=curve.getTangentAt(u,tangent)
    mover.position.copy(p);mover.quaternion.setFromUnitVectors(UP,dir)
    const width=.27+.15*sin(u*PI*.86)
    mover.scale.set(width,max(.093,length/body.count),width)
    mover.updateMatrix();body.setMatrixAt(i,mover.matrix)
   }
   body.instanceMatrix.needsUpdate=true
   head.position.copy(tip);head.quaternion.setFromUnitVectors(UP,curve.getTangentAt(1,tangent));head.scale.setScalar(.91)
  }else tip.set(areaX,areaY,areaZ)
  for(let i=0;i<BUBBLES;i++){
   const phase=motion?(t*.91+i/BUBBLES)%1:.43+i*.013,a=i*2.39996
   const spread=.20+.72*phase,sz=(.027+(i%5)*.011)*sin(phase*PI)*gain*(state==='warning'?1.3:1)
   setMatrix(bubbles,i,areaX+cos(a)*spread,areaY+.028+(motion?.27*sin(PI*phase):.13),areaZ+sin(a)*spread,sz,sz*.84,sz)
  }
  for(let i=0;i<3;i++){
   const phase=motion?(t*.98+i/3)%1:.42+i*.18,r=.19+1.29*phase
   if(state==='lunge'&&i>0)wake.setMatrixAt(i,HIDE)
   else setMatrix(wake,i,areaX,areaY+.024+i*.004,areaZ,r,1,r*(.86+.04*i),i*.31)
  }
  bubbles.instanceMatrix.needsUpdate=true;wake.instanceMatrix.needsUpdate=true
 }
 function update(dt,{active=false,paused=false,peace=false,player}={}){
  if(disposed)return
  if(!active||peace){if(state!=='idle')retire();return}
  if(paused)return
  const step=min(.10,max(0,dt||0))
  if(!player||!Number.isFinite(player.x)||!Number.isFinite(player.z))return
  if(state==='idle'){
   cooldown-=step
   if(cooldown<=0){
    if(mud(surfaceAt,player.x,player.z))begin(player)
    else cooldown=1.6
   }
  }else{
   clock+=step
   if(state==='warning'&&clock>=duration){enter('rise',.45);onCue('rise',{x:areaX,y:areaY,z:areaZ})}
   else if(state==='rise'&&clock>=duration)enter('lunge',.41)
   else if(state==='lunge'){
    animate()
    if(!struck&&clock>=duration*.63){
     struck=true
     if(mud(surfaceAt,player.x,player.z)&&hypot(tip.x-player.x,tip.z-player.z)<.77&&absY(player,tip)<1.36)
      onGrab({x:tip.x,y:tip.y,z:tip.z,damage:1})
    }
    if(clock>=duration)hiding()
   }else if(state==='retreat'&&clock>=duration)retire()
  }
  animate()
 }
 function dispose(){
  if(disposed)return;disposed=true;scene.remove(root)
  for(const m of [body,head,bubbles,wake]){m.geometry.dispose();if(m.isInstancedMesh)m.dispose()}
  skin.dispose();bubbles.material.dispose();wake.material.dispose()
 }
 return {root,update,hitTargets,dispose,get state(){return state}}
}
function absY(a,b){return Number.isFinite(a.y)?Math.abs(a.y-b.y):0}
