import {mountSouthBeachBattle,isSouthBeach} from './south-beach-battle.js'
import {harbour} from './village.js'
import {world} from './village-plan.js'
import * as T from 'three'
import {knopik} from '../knopik.js'
import {followSun} from '../retro-camera.js'
import {shore,across,drift} from './shore.js'
import {surf} from './south-beach-water.js'
import {resort} from './resort.js'
import {ground,seabed,coastClock} from './terrain.js'
const {abs,sin,cos,hypot,min,max,exp,atan2,PI,sqrt}=Math
export function beachWalk(scene,sun,renderer,audio,{combat=false}={}){
 const {dog,head,tail,ears,body,legs,arms,eyes}=knopik(scene)
 dog.traverse(node=>node.layers.enable(1))
 const water=surf(scene,seabed),v=new T.Vector3(),p=dog.position
 const pivot=new T.Group(),bodyRig=new T.Group(),oldPieces=[...dog.children],rollDir=new T.Vector3()
 pivot.position.y=.79;bodyRig.position.y=-.79;dog.add(pivot);pivot.add(bodyRig);bodyRig.add(...oldPieces)
 let roll=0,rollRest=0,rollPose=0,rollRequest=false,fight=null
 function root(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 function revive(actors){
  let score=-Infinity,spot=p.clone()
  for(const radius of [2.8,4,5.8,8,11])for(let i=0;i<32;i++){
   const a=i*PI/16,x=p.x+radius*sin(a),z=p.z+radius*cos(a)
   if(!isSouthBeach(x,z)||seabed(x,z)<.31||town.homes.near(x,z,.19))continue
   if(town.obstacles.some(([u,v,r])=>hypot(u-x,v-z)<r+.55))continue
   const gap=actors.reduce((d,b)=>b.hp?min(d,hypot(x-b.p.x,z-b.p.z)):d,5)
   const next=gap-.42*radius
   if(next>score){score=next;spot.set(x,town.homes.floor(x,z),z)}
  }
  if(!Number.isFinite(score))spot.set(1080,ground(1080,shore(1080)-14.5),shore(1080)-14.5)
  v.set(0,0,0);roll=rollRest=rollPose=lift=vy=0;swim=wet=false;rollRequest=false;p.copy(spot)
 }
 function ensureBattle(){
  if(!combat||village)return
  if(!town)town=resort(scene,audio)
  if(!fight){fight=mountSouthBeachBattle({scene,group:root,water,town,dog,head,arms,audio,revive});dog.traverse(node=>node.layers.enable(1))}
  fight.setActive(true);return fight
 }
 const beachSun=followSun(sun,new T.Vector3(-21,22,6))
 let port,village=false
 let town,gait=0,vy=0,lift=0,swim=false,wet=false,inside=null,wakeAt=0,stepDistance=0
 const marker=new T.Mesh(new T.CircleGeometry(.51,22),new T.MeshBasicMaterial({transparent:true,opacity:.22,color:0x432935,depthWrite:false}))
 marker.rotation.x=-PI/2;scene.add(marker)
 const foam=new T.InstancedMesh(new T.IcosahedronGeometry(.045),new T.MeshBasicMaterial({color:0xe6ffff}),36)
 foam.frustumCulled=false;scene.add(foam)
 const droplets=Array.from({length:36},()=>({age:1,p:new T.Vector3(),v:new T.Vector3()})),dummy=new T.Object3D()
 // Alternating impressions sit on the sampled sand slope. Incoming
 // water erases each print as soon as the crest reaches that spot.
 const prints=new T.InstancedMesh(new T.CircleGeometry(1,9),new T.MeshBasicMaterial({
   color:0x9b6244,transparent:true,opacity:.37,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
 }),48)
 prints.frustumCulled=false;scene.add(prints)
 const tracks=[],lastStep=new T.Vector3()
 let foot=1
 function footprints(t){
  if(v.length()>1&&!lift&&!wet&&p.distanceTo(lastStep)>.54&&across(p.x,p.z)>-37&&across(p.x,p.z)<1){
   const x=p.x+foot*.132*cos(dog.rotation.y),z=p.z-foot*.132*sin(dog.rotation.y)
   tracks.push({x,z,at:t,y:seabed(x,z),a:dog.rotation.y})
   if(tracks.length>48)tracks.shift()
   if(village){
   const [x,z]=world(0,14)
   p.set(x,1.48,z);dog.rotation.y=.46
  }
  lastStep.copy(p);foot=-foot
  }
  let n=0
  for(let i=tracks.length-1;i>=0;i--){
   const {x,z,at,y,a}=tracks[i],size=min(1,(at+13-t)/4)
   if(size<=0||water.surface(x,z,t,y)>y){tracks.splice(i,1);continue}
   dummy.position.set(x,y+.026,z)
   dummy.rotation.set(ground(x,z+.5)-ground(x,z-.5),0,ground(x+.5,z)-ground(x-.5))
   dummy.rotateY(a);dummy.rotateX(-PI/2);dummy.scale.set(.088*size,.138*size,1)
   dummy.updateMatrix();prints.setMatrixAt(n++,dummy.matrix)
  }
  prints.count=n;prints.instanceMatrix.needsUpdate=true;dummy.rotation.set(0,0,0)
 }
 prints.count=0;foam.count=0
 let next=0
 function spray(dt,speed,wet,waterY,entered){
  if(wet&&(speed>.3||entered)){
   const b=droplets[next++%droplets.length]
   b.age=0;b.p.set(p.x,waterY+.06,p.z)
   b.v.set(3*Math.random()-1.5,1.3+Math.random()*1.6,3*Math.random()-1.5)
  }
  let n=0
  for(const a of droplets)if(a.age<.42){
   a.age+=dt;a.v.y-=10*dt;a.p.addScaledVector(a.v,dt)
   dummy.position.copy(a.p);dummy.scale.setScalar(max(.01,1-a.age/.42));dummy.updateMatrix()
   foam.setMatrixAt(n++,dummy.matrix)
  }
  foam.count=n;foam.instanceMatrix.needsUpdate=true
 }
 scene.add(sun.target)
 sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00032;sun.shadow.normalBias=.027
 Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:90})
 sun.shadow.camera.updateProjectionMatrix()
 renderer.shadowMap.type=T.PCFShadowMap
 function start(direction=1.98,edgeOffset=21,inPort=false,starting=true){
  village=inPort
  const z=shore(1080)-edgeOffset
  p.set(1080,ground(1080,z),z)
  dog.rotation.y=direction;inside=null;lift=vy=wakeAt=stepDistance=0;swim=wet=false;v.set(0,0,0)
  if(village){const [x,z]=world(0,14);p.set(x,1.48,z);dog.rotation.y=.46}
  lastStep.copy(p);tracks.length=0;prints.count=foam.count=0;water.reset()
  roll=rollRest=rollPose=0;rollRequest=false
  pivot.rotation.x=0;pivot.position.y=.79
  if(!village)body.rotation.z=0
  if(village)fight?.setActive(false)
  else if(starting)ensureBattle()?.reset()
  for(const drop of droplets)drop.age=1
 }
 start(1.98,21,false,false)
 function move(dt,t,yaw,x,z,run,jump){
  const {obstacles,homes}=town||{}
  const speed=(swim?3.7:(run?8.8:4.65)*(wet?.72:1))/max(1,hypot(x,z)),f=1-exp(-dt*(swim?5:15))
  const dx=x*cos(yaw)-z*sin(yaw),dz=z*cos(yaw)+x*sin(yaw)
  rollRest=max(0,rollRest-dt)
  if(!village&&rollRequest&&!rollRest&&!lift&&!swim){
   roll=.61;rollRest=1.04
   if(hypot(dx,dz)>.02)rollDir.set(dx,0,dz).normalize()
   else rollDir.set(sin(dog.rotation.y),0,cos(dog.rotation.y))
   dog.rotation.y=atan2(rollDir.x,rollDir.z);fight?.cancel()
   audio?.play(wet?'splash':'sand',p,.55,.77)
  }
  rollRequest=false
  const rolling=roll>0
  roll=max(0,roll-dt)
  rollPose=rolling?1-roll/.61:0
  if(rolling)v.copy(rollDir).multiplyScalar(5.65+7.5*sin(PI*sqrt(rollPose))**2)
  else {v.x+=(dx*speed-v.x)*f;v.z+=(dz*speed-v.z)*f}
  const n=Math.max(1,Math.ceil(dt/.02))
  for(let i=0;i<n;i++){
   p.x+=v.x*dt/n;p.z+=v.z*dt/n
   if(village){port.contact(p);continue}
   if(wet)drift(p,dt/n,t,seabed(p.x,p.z),swim)
   for(const [a,b,r] of obstacles){
    const dx=p.x-a,dz=p.z-b
    if(abs(dx)>r+.26||abs(dz)>r+.26)continue
    const d=max(.001,hypot(dx,dz)),push=max(0,r+.226-d)/d
    p.x+=dx*push;p.z+=dz*push
   }
   p.x=max(884,min(1604,p.x))
   const edge=shore(p.x)
   p.z=max(edge-103,min(edge+39,p.z))
  }
  const bottom=seabed(p.x,p.z),waterY=village?.06*sin(t*1.3+p.x):water.surface(p.x,p.z,t,bottom)
  const floor=village?port.floor(p.x,p.z):bottom>0?homes.floor(p.x,p.z):bottom
  const wasWet=wet,wasLift=lift
  if(jump&&lift===0&&!swim&&!rolling)vy=6.9
  vy-=dt*18;lift=max(0,lift+dt*vy)
  if(!lift)vy=0
  const swimNow=waterY-floor>(swim?.63:.77)
  const y=max(floor,waterY-.82)
  p.y+=(y+lift-p.y)*(1-exp(-dt*(swimNow?14:38)))
  wet=waterY-p.y>(wasWet?.01:.06)
  swim=wet&&swimNow&&lift<.2
  if(swim){roll=0;rollPose=0}
  const entered=wet&&(!wasWet||wasLift>0&&!lift),speedNow=v.length()
  if(!village&&wet&&(entered||t>=wakeAt)){
   water.wake(p,t,entered?1.12:.59+speedNow*.1)
   wakeAt=t+(speedNow>.3?.22:.93)
  }
  if(entered){audio?.play('splash',p,.46);stepDistance=0}
  if(!lift&&speedNow>.4){
   stepDistance+=dt*speedNow
   if(stepDistance>(swim?.82:run?.68:.55)){
    stepDistance=0;audio?.play(wet?'water':'sand',p,.21+speedNow*.024)
   }
  }else if(!lift)stepDistance=0
  const power=min(1,v.length()/4)
  if(power>.04){
   const a=atan2(v.x,v.z)-dog.rotation.y
   dog.rotation.y+=atan2(sin(a),cos(a))*(1-exp(-dt*16))
  }
  gait+=dt*(swim?7:4+v.length()*1.85)
  body.position.y=.54+.012*sin(t*3)+power*.055*abs(sin(gait))
  body.rotation.x=swim?.68:.14*power;head.rotation.set(swim?-.56:-power*.08,.095*sin(t*1.6)*(1-power),.045*sin(t*2.3))
  tail.rotation.set(swim?.53:0,.27*sin(t*3+gait*.22),.09*sin(t*5+gait*.28))
  for(let i=0;i<2;i++){
   const k=i?1:-1
   legs[i].rotation.x=swim?1.1+k*.37*sin(gait):lift?k*.72:k*sin(gait)*power*.85
   arms[i].rotation.set(swim?-1.65+k*.78*cos(gait):-legs[i].rotation.x*.84,0,k*(swim?.91+.51*sin(gait):lift?1.1:.14))
   eyes[i].scale.y=max(.08,min(1,abs((t%3.8)-3)*13))
   ears[i].rotation.x=.082*sin(t*4+i)+power*.13*sin(gait*2)
  }
  // Use the source tuck and pivot, never the projected shadow itself.
  if(!village){
  const tuck=T.MathUtils.smoothstep(rollPose,0,.235)*(1-T.MathUtils.smoothstep(rollPose,.775,1))
  pivot.rotation.x=2*PI*(rollPose-.099*sin(2*PI*rollPose))
  pivot.position.y=.79+.156*sin(PI*rollPose)-.196*tuck
  // The original weapon rig adds club roll to this frame's walking pose;
  // never feed the previous swing's roll back into the next frame.
  body.rotation.z=power*.04*cos(gait)
  body.rotation.y=0;head.position.set(0,.616-.176*tuck,.035+.036*tuck)
  body.position.z=-.106*tuck
  for(const arm of arms){arm.scale.setScalar(1);arm.position.y=.21;arm.position.z=0}
  for(const leg of legs)leg.position.set(leg.position.x,.336+.118*tuck,.168*tuck)
  if(tuck>0){
   head.rotation.x=.97*tuck;body.position.y+=tuck*.034;body.rotation.x=.28*tuck
   tail.rotation.set(1.03*tuck,-.63*tuck,-.21*tuck)
   for(let i=0;i<2;i++){
    legs[i].rotation.x=legs[i].rotation.x*(1-tuck)-2.15*tuck
    arms[i].rotation.set(-1.86*tuck,0,(i?1:-1)*.14)
    ears[i].rotation.x-=1.23*tuck;eyes[i].scale.y*=1-.88*tuck
   }
  }
  footprints(t)
  }
  spray(dt,speedNow,wet&&lift<.2,waterY,entered)
 }
 function update(pos,t,dt,walk,yaw,pitch,x,z,run,jump,view=null,display=null){
  const nearby=(walk&&village)||hypot(pos.x-2110,pos.z-1660)<1250
  if(nearby&&!port)port=harbour(scene)
  const close=walk&&!village||pos.x>605&&pos.x<1920&&pos.z>2060&&pos.y<650
  if(close&&!town)town=resort(scene,audio)
  if(walk){
   if(view?.photo){footprints(t);spray(dt,0,false,0,false)}
   else move(dt,t,yaw,x,z,run,jump)
  }else {foam.count=0;prints.count=0}
  let walkCamera=null
  if(view){
   const camera=walkCamera=view.frame(p,dt,inside,village?[]:town.obstacles,village?port.floor(p.x,p.z):town.homes.floor(p.x,p.z))
   camera.occlusionFloor=wet?(village?.05:water.surface(p.x,p.z,t,seabed(p.x,p.z))+.05):-1000
   pitch=camera.rotation.x
  }else if(walk){
   const radius=inside?4.7:globalThis.innerWidth<globalThis.innerHeight?6.8:5.25
   const tilt=inside?max(.85,-pitch):-pitch
   pos.set(p.x-sin(yaw)*cos(tilt)*radius,p.y+.91+sin(tilt)*radius,p.z+cos(yaw)*cos(tilt)*radius)
   pos.y=max(ground(pos.x,pos.z)+.48,pos.y)
   pitch=-tilt
  }
  if(port){
   if(walk&&village&&!view?.photo&&!view?.fixed){
    const target=new T.Vector3(p.x,p.y+.91,p.z)
    const probe=new T.Vector3(),safe=pos.clone()
    for(let i=1;i<=16;i++){
     probe.lerpVectors(target,safe,i/16)
     const x=probe.x,z=probe.z
     port.contact(probe,false)
     if(hypot(x-probe.x,z-probe.z)>.01){
      pos.lerpVectors(target,safe,Math.max(1,i-1)/16);break
     }
    }
   }
   port.update(pos)
  }
  dog.visible=walk||pos.distanceTo(p)<65
  marker.visible=dog.visible&&!swim&&(village||across(p.x,p.z)<0)&&!lift
  marker.position.set(p.x,(village&&port?port.floor(p.x,p.z):town?.homes.floor(p.x,p.z)??p.y)+.034,p.z)
  const shadows=(close||hypot(pos.x-2110,pos.z-1660)<220)&&pos.y<65
  renderer.shadowMap.enabled=shadows;sun.castShadow=shadows
  if(shadows){
   if(view)beachSun(view.photo?pos:p)
   else{
    sun.target.position.copy(walk?p:pos)
    sun.position.set(sun.target.position.x-24,sun.target.position.y+32,sun.target.position.z+14)
   }
  }else{
   sun.target.position.set(0,0,0);sun.position.set(-5,7,3)
  }
  coastClock.value=t;water.update(pos,t)
  if(town)inside=town.update(pos,dt,t,p,yaw,Boolean(view)&&!village,walkCamera,{v,rolling:rollPose>0,active:walk&&!village&&!view?.photo,externalCrowns:!walk&&display?.externalCrowns,flightCamera:!walk?display?.camera:null})
  if(!walk||village)fight?.setActive(false)
  return pitch
 }
 return {start,update,p,dog,cancelMove(){v.set(0,0,0);stepDistance=0;rollRequest=false;fight?.cancel()},
  stepBattle(dt,t,camera,inputs){fight?.step(dt,t,camera,{...inputs,moving:!inputs.fly&&(v.lengthSq()>.02||lift>0),rolling:rollPose>0,swim})},
  combat(action,...args){if(!village)return fight?.[action]?.(...args)},
  requestRoll(){if(fight&&!village)rollRequest=true},
  leaveBattle(){
   if(!fight)return
   fight.setActive(false)
   pivot.rotation.x=body.rotation.y=body.rotation.z=body.position.z=0;pivot.position.y=.79
   for(const arm of arms){arm.scale.setScalar(1);arm.position.y=.21;arm.position.z=0}
  },
  get rolling(){return rollPose>0},get rollCooldown(){return rollRest>0},
  get vegetationOccupancy(){return town?.vegetationOccupancy},get hasResort(){return Boolean(town)},
  refreshView(view,t){
   const camera=view.frame(p,0,inside,village?[]:town?.obstacles,village?p.y:town?.homes.floor(p.x,p.z))
   camera.occlusionFloor=wet?(village?.05:water.surface(p.x,p.z,t,seabed(p.x,p.z))+.05):-1000
   coastClock.value=t;water.update(camera.position,t)
   if(!village)town?.updateVisibility?.(camera.position,camera)
   return camera
  },
  get swimming(){return swim},get wet(){return wet},get indoors(){return Boolean(inside)}}
}
