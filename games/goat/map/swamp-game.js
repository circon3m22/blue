import * as T from 'three'
import {knopik} from '../knopik.js'
import {swampBattle} from './swamp-battle-source.js'
import {clampSwampTravel,swampRadius} from './swamp-zones.js'
import {swampMudSample,swampMudVelocity,swampMudSink} from './swamp-mud.js'
import {createSwampMudFX} from './swamp-mud-render.js'
import {createSwampLife} from './swamp-life.js'
import {createSwampWorm} from './swamp-worm.js'
const {min,max,sin,cos,hypot,sqrt,exp,atan2,PI}=Math
const zero=()=>{}
const noProps={props:[],reset:zero,breakProp:zero}
const noFauna={rabbits:[],reset:zero,tick:zero,frighten:zero}
const noPlants={impulse:zero}
const TAU=2*PI
// The working swamp avatar/arena is owned by a different controller than the
// beach. Inactive biomes never write ammo, hearts, pace or the beach sun count.
export function createSwampGame({scene,sampleSwamp,vegetation,water,audio,ambient,renderLayer=2,reducedMotion=()=>false}){
 const states=new Map(),cursorDefault=new T.Vector2()
 let state=null,peaceful=false
 const bones=knopik(scene),{dog,head,tail,ears,body,legs,arms,eyes}=bones,p=dog.position,v=new T.Vector3(),rollDir=new T.Vector3()
 dog.visible=false;dog.traverse(n=>n.layers.enable(1))
 const feet=new T.Group(),pivot=new T.Group(),old=[...dog.children]
 pivot.position.y=.79;feet.position.y=-.79;dog.add(pivot);pivot.add(feet);feet.add(...old)
 const fx=createSwampMudFX(scene,sampleSwamp,{renderLayer,reducedMotion:reducedMotion()})
 const moveA={},moveB={},targets=[]
 let gait=0,lift=0,vy=0,sink=0,roll=0,rollRest=0,rollPose=0,rollRequest=false,swim=false,wet=false,wakeAt=0,stepAt=0,clock=0
 function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
 function layer(g){g.traverse(n=>n.layers.set(renderLayer));return g}
 const sphere=new T.SphereGeometry(1,10,7),boxGeo=new T.BoxGeometry(),blobGeo=new T.DodecahedronGeometry(1),mats=new Map(),cyl=new Map()
 function mesh(g,geometry,color,x,y,z,w=1,h=1,d=1){
  if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color,flatShading:true,side:T.DoubleSide}))
  const m=new T.Mesh(geometry,mats.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);m.layers.set(renderLayer);g.add(m);return m
 }
 const box=(g,c,...a)=>mesh(g,boxGeo,c,...a),blob=(g,c,...a)=>mesh(g,blobGeo,c,...a),ball=(g,c,...a)=>mesh(g,sphere,c,...a)
 function tube(g,c,x,y,z,rt,rb,h,n=12){const k=[rt,rb,n].join();if(!cyl.has(k))cyl.set(k,new T.CylinderGeometry(rt,rb,1,n));return mesh(g,cyl.get(k),c,x,y,z,1,h,1)}
 function rod(g,c,a,b,r){const v=b.clone().sub(a),m=tube(g,c,...a.clone().lerp(b,.5),r,r,v.length(),8);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m}
 function roots(a){return vegetation.obstacles?.(a.id)||[]}
 function surface(a,x,z){const q=sampleSwamp(x,z);return q?.id===a.id?q:null}
 function mudSite(a,x,z){
  const q=surface(a,x,z)
  if(!q||hypot(x-a.entry[0],z-a.entry[1])<12||vegetation.blocked?.(x,z,.48,a.id))return null
  const info=swampMudSample(q,false)
  return info.deepMud?{y:q.waterY,depth:info.mudDepth,deep:true,safe:false}:null
 }
 function frogSite(a,x,z){
  const q=surface(a,x,z)
  if(!q||q.blend<.47||q.waterDepth>.070||q.pathDistance<2||vegetation.blocked?.(x,z,.20,a.id))return null
  return {y:q.bed,kind:'dry'}
 }
 function planLife(a){
  const out=[],spots=vegetation.anchors?.(a.id)||[]
  for(const item of spots){
   const {x,z}=Array.isArray(item)?{x:item[0],z:item[1]}:item
   for(let j=0;j<4;j++){
    const angle=(j+out.length*.31)*PI*.5,r=1.65+j*.37,X=x+r*cos(angle),Z=z+r*sin(angle)
    if(frogSite(a,X,Z)&&out.every(p=>hypot(p.x-X,p.z-Z)>4)){out.push({x:X,z:Z});break}
   }
   if(out.length>=6)break
  }
  // Place some life along the first dry shoulder, not only behind the pools.
  for(let i=0;i<96&&out.length<16;i++){
   const k=i%a.path.length,[x,z]=a.path[k],alpha=i*2.39996323,r=2.7+Math.floor(i/a.path.length)*.77
   const X=x+cos(alpha)*r,Z=z+sin(alpha)*r
   if(frogSite(a,X,Z)&&out.every(p=>hypot(p.x-X,p.z-Z)>2.4))out.push({x:X,z:Z})
  }
  return out
 }
 function setCranberryHUD(){
  if(!state)return
  const badge=document.getElementById('count'),want=state.collected.size+' / '+state.berries.length
  if(badge.textContent!==want)badge.textContent=want
 }
 function resurrect(){
  if(!state)return
  const a=state.zone,[x,z]=a.entry,q=surface(a,x,z)
  p.set(x,q?.bed??.8,z);dog.rotation.y=PI
  gait=lift=vy=sink=roll=rollRest=rollPose=0;rollRequest=swim=wet=false;wakeAt=stepAt=0;v.set(0,0,0)
  pivot.rotation.set(0,0,0);pivot.position.y=.79;feet.position.y=-.79
  state.worm.update(0,{active:false});fx.reset()
 }
 function build(a){
  const arena=group(scene),seed=a.id==='mangrove'?401311:9341931
  arena.visible=false
  const life=createSwampLife(arena,{kind:a.id,seed,anchors:planLife(a),surfaceAt:(x,z)=>frogSite(a,x,z),reducedMotion,onCroak:q=>ambient.cue(a.id,q,'croak')})
  layer(life.root)
  const local={zone:a,arena,life,berries:vegetation.cranberries.filter(r=>r.zone===a.id),collected:new Set(),feedbackUntil:0}
  local.worm=createSwampWorm(arena,{seed:seed+533,surfaceAt:(x,z)=>mudSite(a,x,z),reducedMotion,
   onCue:(sound,q)=>ambient.cue(a.id,q,sound),onGrab:()=>state===local&&!flyNow&&!peaceful&&!rollPose&&lift<.20?Boolean(local.battle.hurt()):false})
  layer(local.worm.root)
  // Each weapon rig owns its own grip children; reparent under its dedicated
  // visibility group after construction without changing the source rig math.
  const before=new Set(arms[0].children)
  const sea={visible:false,surface:(x,z)=>surface(a,x,z)?.waterY??-1000,
   wake:(p,k)=>water.wake(p,clock,k),blast:(p,t)=>water.blast(p,t),reset:()=>water.reset?.(a.id)}
  local.battle=swampBattle({scene:arena,dog,head,arms,group,box,ball,blob,tube,rod,
   height:(x,z)=>surface(a,x,z)?.bed??-1000,sea,reefs:[],furniture:noProps,fauna:noFauna,bushes:noPlants,obstacles:roots(a),
   insideBeach:(x,z)=>swampRadius(a,x,z)<.97,revive:resurrect,
   status:peace=>peace?'Прогулка':local.worm.state==='warning'?'Грязь бурлит!':local.worm.hitTargets().length?'Болотный червь':a.label,
   targets:()=>{targets.length=0;for(const t of local.worm.hitTargets())targets.push({worm:true,hp:3,p:t.p,radius:t.radius,centerOffset:0,damage:t.applyDamage});return targets},
   audio:{play:(id,q,gain,rate)=>audio.play(id,q,gain,rate)}})
  local.grips=arms[0].children.filter(n=>!before.has(n));for(const g of local.grips)g.traverse(n=>n.layers.enable(1));local.battle.reset();local.battle.showWeapon(false)
  layer(arena)
  const pick=s=>s.berries.filter(r=>r.y!==null).slice(0,2).map(r=>({x:r.x,y:r.y??a.waterY,z:r.z}))
  local.audioAnchors=pick(local)
  states.set(a.id,local);return local
 }
 function activate(a,restart=false){
  if(state){state.arena.visible=false;state.battle.cancel();state.battle.showWeapon(false);state.worm.update(0,{active:false});state.life.update(0,{active:false})}
  state=states.get(a.id)||build(a);state.arena.visible=true;dog.visible=true;state.feedbackUntil=0
  if(restart){state.battle.reset();state.collected.clear();for(const r of state.berries)vegetation.setCranberryVisible(r.id,true)}
  for(const [id,s] of states)if(s!==state)for(const grip of s.grips)grip.visible=false
  state.battle.peaceful(peaceful);state.battle.refreshHUD();setCranberryHUD();resurrect()
 }
 function deactivate(){
  if(!state)return
  state.arena.visible=false;state.battle.cancel();state.battle.showWeapon(false);state.worm.update(0,{active:false});state.life.update(0,{active:false})
  state=null;dog.visible=false;v.set(0,0,0);fx.reset()
 }
 let flyNow=false
 function collide(a){
  for(const [x,z,r] of roots(a)){
   const dx=p.x-x,dz=p.z-z,minD=r+.23
   if(Math.abs(dx)>=minD||Math.abs(dz)>=minD)continue
   const d=hypot(dx,dz)
   if(d<minD){const f=(minD-d)/max(.001,d);p.x+=(d?dx:1)*f;p.z+=dz*f}
  }
  clampSwampTravel(a,p)
 }
 function pose(dt,t,speed){
  const power=min(1,speed/4),kTuck=T.MathUtils.smoothstep(rollPose,0,.235)*(1-T.MathUtils.smoothstep(rollPose,.775,1))
  gait+=dt*(swim?7:4+speed*1.83)
  if(power>.035&&!rollPose){const a=atan2(v.x,v.z)-dog.rotation.y;dog.rotation.y+=atan2(sin(a),cos(a))*(1-exp(-dt*16))}
  body.position.y=.54+.012*sin(t*3)+power*.055*Math.abs(sin(gait));body.position.z=-.106*kTuck
  body.rotation.set(swim?.68:.14*power,0,power*.04*cos(gait))
  head.position.set(0,.616-.176*kTuck,.035+.036*kTuck)
  head.rotation.set(swim?-.56:-power*.08,.095*sin(t*1.6)*(1-power),.045*sin(t*2.3))
  tail.rotation.set(swim?.53:0,.27*sin(t*3+gait*.22),.09*sin(t*5+gait*.28))
  pivot.rotation.x=TAU*(rollPose-.099*sin(TAU*rollPose));pivot.position.y=.79+.156*sin(PI*rollPose)-.196*kTuck
  for(let i=0;i<2;i++){
   const k=i?1:-1
   legs[i].position.y=.336+.118*kTuck;legs[i].position.z=.168*kTuck
   legs[i].rotation.x=swim?1.1+k*.37*sin(gait):lift?k*.72:k*sin(gait)*power*.85
   arms[i].scale.setScalar(1);arms[i].position.set(arms[i].position.x,.21,0)
   arms[i].rotation.set(swim?-1.65+k*.78*cos(gait):-legs[i].rotation.x*.84,0,k*(swim?.91+.51*sin(gait):lift?1.1:.14))
   eyes[i].scale.y=max(.08,min(1,Math.abs((t%3.8)-3)*13))
   ears[i].rotation.x=.082*sin(t*4+i)+power*.13*sin(gait*2)
   if(kTuck){legs[i].rotation.x=legs[i].rotation.x*(1-kTuck)-2.15*kTuck;arms[i].rotation.x=-1.86*kTuck}
  }
  if(kTuck){head.rotation.x=.97*kTuck;body.rotation.x=.28*kTuck;tail.rotation.x=1.03*kTuck}
 }
 function move(dt,t,yaw,x,z,run,jump){
  const a=state.zone,q=swampMudSample(surface(a,p.x,p.z),swim,moveA)
  const dx=x*cos(yaw)-z*sin(yaw),dz=z*cos(yaw)+x*sin(yaw)
  rollRest=max(0,rollRest-dt)
  if(rollRequest&&!rollRest&&!lift&&!swim){
   const d=hypot(dx,dz);if(d>.02)rollDir.set(dx/d,0,dz/d);else rollDir.set(sin(dog.rotation.y),0,cos(dog.rotation.y))
   roll=.61;rollRest=1.04;dog.rotation.y=atan2(rollDir.x,rollDir.z);state.battle.cancel()
  }
  rollRequest=false
  const rolling=roll>0;roll=max(0,roll-dt);rollPose=rolling?1-roll/.61:0
  if(rolling)v.copy(rollDir).multiplyScalar((5.65+7.5*sin(PI*sqrt(rollPose))**2)*q.speedScale)
  else swampMudVelocity(v,dx,dz,swim?3.7:run?8.8:4.65,dt,q)
  const n=max(1,Math.ceil(dt/.02))
  for(let i=0;i<n;i++){p.x+=v.x*dt/n;p.z+=v.z*dt/n;collide(a)}
  const s=swampMudSample(surface(a,p.x,p.z),swim,moveB),wasLift=lift,wasWet=wet
  if(jump&&!lift&&!swim&&!rolling)vy=6.9*s.jumpScale
  vy-=dt*18;lift=max(0,lift+dt*vy);if(!lift)vy=0
  p.y+=(max(s.floor,s.waterY-.82)+lift-p.y)*(1-exp(-dt*(s.swimming?14:38)))
  wet=s.wet&&s.waterY-p.y>(wasWet?.01:.045);swim=wet&&s.swimming&&lift<.2
  if(swim)roll=rollPose=0
  sink=swampMudSink(sink,swim||lift?0:s.sink,dt);feet.position.y=-.79-sink
  const speed=hypot(v.x,v.z),landed=wasLift>0&&!lift
  if(wet&&!lift&&(wet!==wasWet||t>=wakeAt&&speed>.29)){water.wake(p,t,wet!==wasWet?1.02:.32+speed*.074);wakeAt=t+.24}
  if(wet!==wasWet&&wet)audio.play('splash',p,.35,.85)
  if(!lift&&speed>.41){
   stepAt+=dt*speed
   if(stepAt>(swim?.79:run?.62:.54)){stepAt=0;audio.play(wet?'water':'sand',p,.17+speed*.017,s.material==='deep'?.69:s.material==='peat'?.86:1.04)}
  }else if(!lift)stepAt=0
  pose(dt,t,speed);body.position.y+=s.rebound*Math.abs(sin(gait))
  fx.update(t,{active:true,position:p,heading:dog.rotation.y,grounded:!lift&&!swim,rolling,landed,speed,surface:s})
  for(const r of state.berries)if(!state.collected.has(r.id)&&Math.abs(p.y-r.y)<1.17&&hypot(p.x-r.x,p.z-r.z)<.87&&!swim){
   state.collected.add(r.id);state.feedbackUntil=t+2.25;vegetation.setCranberryVisible(r.id,false)
   state.battle.heal();setCranberryHUD();audio.play('action4',p,.45,1.31)
  }
 }
 function update(t,dt,{view,x,z,run,jump}){
  if(!state)return view.camera
  clock=t;flyNow=view.photo
  if(!view.photo)move(dt,t,view.turn,x,z,run,jump)
  const camera=refresh(view,t,dt)
  state.worm.update(dt,{active:!view.photo,paused:false,peace:peaceful,player:p})
  state.life.update(dt,{active:true,camera,player:view.photo?null:p})
  state.battle.refreshHUD()
  return camera
 }
 function refresh(view,t,dt=0){
  const q=state?surface(state.zone,p.x,p.z):null
  const camera=view.frame(p,dt,null,state?roots(state.zone):[],q?.bed??p.y)
  camera.occlusionFloor=wet?(q?.waterY??0)+.034:-1000
  return camera
 }
 return {p,dog,activate,deactivate,update,refresh,
  attack(name,...args){if(state)return state.battle[name]?.(...args)},
  combatStep(dt,t,camera,inputs){if(state)state.battle.step(dt,{...inputs,time:t,camera,cursor:inputs.cursor??cursorDefault,moving:!flyNow&&(v.lengthSq()>.02||lift>0),rolling:rollPose>0,swim})},
  setPeace(on){peaceful=Boolean(on);if(state){state.battle.peaceful(peaceful);if(peaceful)state.worm.update(0,{active:false})}},
  requestRoll(){rollRequest=true},cancel(){v.set(0,0,0);rollRequest=false;state?.battle.cancel()},
  get active(){return state?.zone??null},get swimming(){return swim},get wet(){return wet},
  get rolling(){return rollPose>0},get rollCooldown(){return rollRest>0},
  get audioAnchors(){return state?.audioAnchors??[]},get mud(){return moveB.material},
  get feedback(){return state&&clock<state.feedbackUntil?'Клюква собрана':''}}
}
