import {beachWalk} from './walk.js'
import {mountSouthBeachHud} from './south-beach-hud.js'
import {createSouthBeachAudio,southBeachAudioFactor} from './south-beach-sound.js'
import {shore} from './shore.js'
import {beachViews} from './south-beach-camera.js'
import {createSouthBeachRender} from './south-beach-render.js'
import {beachLight} from './south-beach-light.js'
import {createFreeFlight,flightAngles,flightStick,flightWheelPixels,freeFlightBounds} from './free-flight-input.js'
import * as T from 'three'
import {terrain,ground,seabed,sampleSwamp} from './terrain.js'
import {SWAMP_ZONES,swampById,swampZoneAt,clampSwampTravel} from './swamp-zones.js'
import {makeSwampVegetation} from './swamp-vegetation.js'
import {createSwampWorldLook} from './swamp-light-water.js'
import {createSwampAudio} from './swamp-audio.js'
import {createSwampGame} from './swamp-game.js'
import {createSouthBeachEcosystem} from './south-beach-ecosystem.js'
import {flightReachSettings} from './south-beach-reach.js'
import {createAuthoredCanopy} from './south-beach-authored-canopy.js'
import {objects,sites} from './objects.js'
import {startMapRenderer} from './map-renderer-start.js'
const $=q=>document.querySelector(q),{min,max,abs,sin,cos,hypot,PI}=Math
const boot=window.goatBoot
boot.stage('webgl')
let startup
try{startup=startMapRenderer(T.WebGLRenderer,$('canvas'))}
catch(error){boot.fail('webgl',error);console.error('GOAT-WEBGL2:',error.message)}
if(startup){boot.watchCanvas(startup.canvas);startMap(startup.canvas,startup.renderer)}
function startMap(canvas,renderer){
boot.stage('scene')
let renderBeach,postFailureDetail=''
const postNotice=$('#goatPostModeStatus')
function showUnfiltered(active){if(postNotice.hidden===active)postNotice.hidden=!active}
if(renderer.debug){
 renderer.debug.checkShaderErrors=true
 renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
  const logs=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].filter(Boolean)
  const message=logs.join('\n')||'WebGL shader link failed.'
  console.error('GOAT WebGL:',message)
  if(renderBeach?.noteShaderError(gl,program,vertex,fragment))postFailureDetail=message
  else boot.fail('shader',message)
 }
}
function watchDraw(){
 const info=renderer.info
 return boot.needsFrame?{info,frame:info.render.frame}:null
}
function confirmDraw(watch){
 if(!watch||!boot.needsFrame||renderer.getRenderTarget()!==null)return
 const {info,frame}=watch
 if(renderer.info===info&&info.render.frame>frame)boot.frame(info.render.calls,renderer.getContext().isContextLost())
}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.35,22000)
scene.background=new T.Color(0xbde2ec)
scene.fog=new T.FogExp2(0xc9e7e9,.00019)
const hemi=new T.HemisphereLight(0xfffcf4,0xb7d4ee,1.76)
scene.add(hemi)
const sun=new T.DirectionalLight(0xffefd7,2.1)
sun.position.set(-5,7,3);scene.add(sun)
const updateTerrain=terrain(scene);objects(scene)
const ecosystem=createSouthBeachEcosystem(scene,updateTerrain),authoredCanopy=createAuthoredCanopy(scene)
const flightDisplay={externalCrowns:true,camera}
const audio=createSouthBeachAudio(),listener={x:0,y:0,z:0,yaw:0,shoreZ:0,shoreSlope:0,across:0,inside:false}
const beach=beachWalk(scene,sun,renderer,audio,{combat:true})
const shoreView=beachViews({ground,seabed}),lightBeach=beachLight(scene,hemi,sun)
let beachView=shoreView,swampZone=null,swampGame,swampLook,swampVegetation,swampGraphics=1,shoreGraphics=1
const swampAudio=createSwampAudio(),growthLayer=2,reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const wetlandView=beachViews({ground:(x,z)=>max(ground(x,z),sampleSwamp(x,z)?.waterY??0),seabed,localOrbitYaw:p=>swampZone?Math.atan2(p.x-swampZone.x,p.z-swampZone.z):0,clipLocalPhoto:p=>{
 if(!swampZone)return false
 clampSwampTravel(swampZone,p,.99)
 p.y=max(max(ground(p.x,p.z),swampZone.waterY)+.26,min(46,p.y))
 return true
}})
function ensureSwampWorld(){
 if(!swampVegetation){
  swampVegetation=makeSwampVegetation({scene,regions:SWAMP_ZONES,sampleSwamp,renderLayer:growthLayer})
  swampLook=createSwampWorldLook({scene,hemi,sun,zones:SWAMP_ZONES,sampleSwamp,renderLayer:growthLayer})
  for(const area of SWAMP_ZONES)swampLook.setReflectionAnchors(area.id,swampVegetation.anchors(area.id))
 }
}
function ensureSwampGame(){
 ensureSwampWorld()
 return swampGame??=createSwampGame({scene,sampleSwamp,vegetation:swampVegetation,water:swampLook,audio,ambient:swampAudio,renderLayer:growthLayer,reducedMotion})
}
function tryAudio(){const context=audio.unlock();if(swampZone&&context)swampAudio.bind(context)}
function swampFlightReach(p){return p.y<440&&SWAMP_ZONES.some(a=>Math.abs(p.x-a.x)<a.rx+210&&Math.abs(p.z-a.z)<a.rz+210)}
function worldSwamp(camera,walking,time,dt=0){
 const near=walking||swampFlightReach(camera.position)
 if(near){ensureSwampWorld();camera.layers.enable(growthLayer)}
 swampLook?.update({camera:near?camera:null,position:walking?swampGame.p:camera.position,walking,photo:walking&&beachView.photo,time})
 swampVegetation?.update(camera,dt,time,{local:walking,zone:walking?swampZone.id:null,anchor:walking?swampGame.p:camera.position,active:near,viewportHeight:innerHeight,reducedMotion:reducedMotion()})
}
const walkBody=()=>swampZone?swampGame:beach
const combatAction=(name,...args)=>swampZone?swampGame.attack(name,...args):beach.combat(name,...args)
let village=false,walk=false,run=false,jumpRequest=false,graphics=1,beachTime=0
try{
 beachView.fixedMode(localStorage.getItem('korda-south-view')!=='orbit')
 const saved=localStorage.getItem('korda-south-graphics');if(saved!==null&&/^[012]$/.test(saved))graphics=Number(saved)
 shoreGraphics=graphics
 wetlandView.fixedMode(localStorage.getItem('korda-swamp-view')!=='orbit')
 const wetFx=localStorage.getItem('korda-swamp-graphics');if(wetFx!==null&&/^[012]$/.test(wetFx))swampGraphics=Number(wetFx)
}catch{}
const pos=camera.position,keys=new Set(),vec=new T.Vector3(),forward=new T.Vector3(),freeFlight=createFreeFlight()
const {minX,maxX,minZ,maxZ,clearance}=freeFlightBounds
let yaw=0,pitch=0,flight=null,mode=1,labels=true,overview=true,flightHiddenAt=null
const speeds=[6,55,210],marks=[],nodes=[]
const fmt=n=>n>=1000?(n/1000).toFixed(2)+' км':Math.round(n)+' м'
let stickX=0,stickZ=0,muted=false,pausedAt=null,pausedDuration=0,firing=false,queued=false
const south=mountSouthBeachHud({
 move:(x,z)=>{stickX=x;stickZ=z},
 run:active=>{run=active},
 jump:()=>{jumpRequest=true},
 equip:i=>combatAction('equip',i),reload:()=>combatAction('reload'),
 attack:(active,cancel)=>{firing=active;if(active)queued=true;else if(cancel)queued=false},
 grenadeStart:()=>combatAction('start'),grenadeDrag:(x,z)=>combatAction('drag',x,z),
 grenadeEnd:()=>combatAction('toss'),grenadeCancel:()=>combatAction('cancel'),
 roll:()=>walkBody().requestRoll(),peace:on=>swampZone?swampGame.setPeace(on):beach.combat('setPeace',on),
 pause:active=>{
  clearWalkInputs()
  if(active)pausedAt=performance.now()
  else if(pausedAt!==null){pausedDuration+=performance.now()-pausedAt;pausedAt=null}
  syncAudioVisibility(active)
 },
 restart:()=>{clearWalkInputs();resetWalk(true)},
 view:switchBeachView,graphics:cycleBeachGraphics,photo:switchBeachPhoto,
 zoom:value=>{if(walk&&!village&&beachView.setTopSpan(value))syncBeachZoom()},
 exit:()=>toggle(false),
 mute:()=>{muted=!muted;audio.setMuted(muted);swampAudio.setMuted(muted);if(!muted)tryAudio();return muted}
})
let pagePresent=true,flightUp=false,flightDown=false
function syncAudioVisibility(paused=south.paused){
 const visible=pagePresent&&!document.hidden&&!paused&&!boot.contextLost
 audio.setVisible(visible);swampAudio.setVisible(visible)
}
function updateAudio(dt){
 const p=walk?(beachView.photo?beachView.camera.position:walkBody().p):pos
 listener.x=p.x;listener.y=p.y+(walk&&!beachView.photo?.66:0);listener.z=p.z;listener.yaw=walk?beachView.turn:yaw
 listener.shoreZ=shore(p.x)
 listener.shoreSlope=(shore(p.x+1)-shore(p.x-1))*.5
 listener.across=(p.z-listener.shoreZ)/hypot(1,listener.shoreSlope)
 listener.combat=walk&&!village
 listener.harbour=walk&&village;listener.swamp=walk&&Boolean(swampZone)
 if(listener.harbour){
  listener.shoreSlope=-.5
  listener.shoreZ=1660-(p.x-2110)*.5
  listener.across=(p.z-listener.shoreZ)/Math.sqrt(1.25)
 }
 listener.inside=walk&&!beachView.photo&&!swampZone&&beach.indoors
 audio.tick(dt,listener)
 swampAudio.tick(dt,walk&&swampZone?{kind:swampZone.id,listener,anchors:swampGame.audioAnchors,level:beachView.photo?.79:1}:null)
}
function unlockAudio(e){
 if(e.isTrusted&&!south.paused&&(walk||southBeachAudioFactor(listener.x,listener.y,listener.z,listener.across)>.004))tryAudio()
}
// Never spend network or create a context at startup. A real user click,
// tap or key can resume the same shoreline mix, including on #beach.
for(const type of ['pointerdown','click','keydown'])addEventListener(type,unlockAudio)
document.addEventListener('visibilitychange',()=>{
 syncAudioVisibility()
 if(document.hidden){if(walk)south.pause();else suspendFlight()}else resumeFlight()
})
addEventListener('pageshow',()=>{pagePresent=true;resumeFlight();syncAudioVisibility()})
addEventListener('pagehide',e=>{
 pagePresent=false
 if(!walk)suspendFlight()
 syncAudioVisibility();if(!e.persisted){swampAudio.dispose();audio.dispose()}
})
function releaseMapControls(){
 keys.clear();cancelLook();cancelFlightStick();cancelUp();cancelDown()
 resetStick();flightUp=flightDown=false;freeFlight.reset(yaw,pitch)
}
function suspendFlight(){
 if(flightHiddenAt===null)flightHiddenAt=performance.now()
 releaseMapControls()
}
function resumeFlight(){
 if(flightHiddenAt===null)return
 if(flight)flight.start+=performance.now()-flightHiddenAt
 flightHiddenAt=null
}
function clearWalkInputs(){
 releaseMapControls();south.resetInput();south.combat.stop();run=false;jumpRequest=firing=queued=false
 beginPinch=0;pinching=false;lastPhotoTap=null;beach.cancelMove();swampGame?.cancel()
}
function syncBeachZoom(){south.setZoomState(beachView.topSpan)}
function showBeachView(){
 const {fixed,photo}=beachView
 south.setViewState({fixed,graphics,photo});syncBeachZoom()
 document.body.dataset.beachView=photo?'photo':fixed?'top':'orbit'
 document.body.dataset.beachGraphics=String(graphics)
}
function switchBeachView(){
 if(!walk||south.paused)return
 clearWalkInputs()
 beachView.fixedMode(beachView.photo||!beachView.fixed)
 try{localStorage.setItem(swampZone?'korda-swamp-view':'korda-south-view',beachView.fixed?'top':'orbit')}catch{}
 showBeachView()
}
function switchBeachPhoto(){
 if(!walk||south.paused)return
 clearWalkInputs();beachView.setPhoto(!beachView.photo);showBeachView()
}
function cycleBeachGraphics(){
 if(!walk)return
 graphics=(graphics+1)%3
 if(swampZone)swampGraphics=graphics;else shoreGraphics=graphics
 try{localStorage.setItem(swampZone?'korda-swamp-graphics':'korda-south-graphics',String(graphics))}catch{}
 showBeachView()
 if(south.paused)paintBeach(refreshWalk())
}
function refreshWalk(){return swampZone?swampGame.refresh(beachView,beachTime):beach.refreshView(beachView,beachTime)}
function paintBeach(cam){
 authoredCanopy.hide()
 if(swampZone){
  renderer.shadowMap.enabled=false;sun.castShadow=false
  updateTerrain(cam.position,0);worldSwamp(cam,true,beachTime)
 }else{
  if(swampLook){swampLook.update();swampVegetation.update(null)}
  lightBeach(true,cam.isOrthographicCamera,beachView.photo,village)
  updateTerrain(cam.position,village?0:1)
  ecosystem.update(cam,0,beachTime,{local:true,inside:beach.indoors,port:village,photo:beachView.photo,walker:beach.p,authoredFootprints:beach.vegetationOccupancy,viewportHeight:innerHeight})
 }
 const watch=watchDraw()
 const result=(renderBeach??=createSouthBeachRender(renderer))(scene,graphics,cam)
 if(result==='failed'){
  showUnfiltered(false);boot.failAfterFrame(postFailureDetail||'WebGL shader link failed.');return
 }
 if(result==='lost'||result==='pending')return
 confirmDraw(watch)
 showUnfiltered(result==='degraded')
}
function resetWalk(hard=false){
 if(swampZone){
  stop();clear();ensureSwampGame().activate(swampZone,hard);beachView.reset(swampGame.p)
  $('#southRestart').textContent='К началу тропы'
  refreshWalk();showBeachView();swampGame.setPeace(south.peaceful);return
 }
 // The shore route begins on dry sand between the old beds and the swash.
 stop();clear();beach.start(0,14.5,village);beachView.reset(beach.p,village)
 $('#southRestart').textContent=village?'На пирс':'На пляж'
 beach.refreshView(beachView,beachTime);showBeachView()
 if(!village)beach.combat('setPeace',south.peaceful)
}
function toggle(active,port=hypot(pos.x-2110,pos.z-1660)<200,zone=active&&!port&&pos.y<440?swampZoneAt(pos.x,pos.z):null){
 if(active)village=port
 if(active===walk)return
 clearWalkInputs()
 if(walk&&!active){
  const from=beachView.camera
  from.updateMatrixWorld(true)
  pos.copy(from.position)
  ;({yaw,pitch}=flightAngles(from.getWorldDirection(forward),yaw))
  freeFlight.reset(yaw,pitch)
 }
 walk=active
 south.setActive(walk)
 document.body.classList.toggle('walking',walk)
 if(walk){
  swampZone=zone;south.setCombatRegion(zone?.id)
  beachView=zone?wetlandView:shoreView;graphics=zone?swampGraphics:shoreGraphics
  if(zone){
   document.body.dataset.swamp=zone.id;lightBeach(false)
   beach.dog.visible=false;beach.leaveBattle()
   $('#southRegionTitle').textContent='БОЛОТО';$('#southCountIcon').textContent='●';$('#count').setAttribute('aria-label','Клюква')
   if(audio.getContext())swampAudio.bind(audio.getContext())
  }
  resetWalk();south.setCombatActive(!village)
 }else{
  if(swampZone){
   swampGame.deactivate();swampAudio.tick(0,null);swampLook.clear();swampZone=null
   delete document.body.dataset.swamp;$('#swampSurfaceStatus').hidden=true;south.setCombatRegion(null)
   $('#southRegionTitle').textContent='БУХТА';$('#southCountIcon').textContent='☀';$('#count').setAttribute('aria-label','Солнца')
  }
  showUnfiltered(false);beach.leaveBattle()
  lightBeach(false);speed(1)
  beachView=shoreView;graphics=shoreGraphics
  delete document.body.dataset.beachView;delete document.body.dataset.beachGraphics
 }
}
$('#play').onclick=()=>toggle(!walk)
function stop(){flight=null;overview=false}
function beginManualFlight(){
 if(flight)freeFlight.reset(yaw,pitch)
 stop()
}
function go(x,y,z,az,el){
 freeFlight.reset(yaw,pitch)
 flight={start:performance.now(),t:0,from:pos.clone(),to:new T.Vector3(x,y,z),az,el,dy:T.MathUtils.euclideanModulo(yaw-az+PI,PI*2)-PI,dp:pitch-el}
}
function home(instant=false){
 if(walk)toggle(false)
 overview=true
 if(!instant){releaseMapControls();speed(2)}
 const angle=innerWidth<innerHeight?1.32:1.04
 const dist=max(3770,3040/camera.aspect)
 go(1250,dist*sin(angle),1310+dist*cos(angle),0,-angle)
 if(instant){pos.copy(flight.to);yaw=0;pitch=-angle;freeFlight.reset(yaw,pitch);flight=null}
}
function resize(){
 renderer.setPixelRatio(min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 shoreView.resize(innerWidth,innerHeight);wetlandView.resize(innerWidth,innerHeight)
 if(overview)home(true)
 else if(walk){
  clearWalkInputs()
  if(south.paused)paintBeach(refreshWalk())
 }
}
resize();window.addEventListener('resize',resize)
function jump(i){
 if(walk)toggle(false)
 else releaseMapControls()
 if(i===0||i===1){toggle(true,i===1,null);return}
 if(i===4||i===11){toggle(true,false,SWAMP_ZONES[i===4?0:1]);return}
 stop();speed(1)
 if(i===5){
  const back=innerWidth<innerHeight?1210:785
  go(1290,620,740+back,0,-Math.atan2(355,back))
  return
 }
 const [,x,z]=sites[i]
 if(i>=10){
  const back=innerWidth<innerHeight?480:340
  go(x,ground(x,z)+235,z+back,0,-Math.atan2(235,back))
  return
 }
 const rise=i===6?370:155
 go(x,max(ground(x,z)+rise,ground(x,z+245)+65),z+245,0,-Math.atan2(rise,245))
}
sites.forEach(([name,x,z],i)=>{
 const tag=document.createElement('button')
 tag.textContent=name;tag.onclick=()=>jump(i);$('#tags').append(tag)
 nodes.push({tag,p:new T.Vector3(x,ground(x,z)+(i===8?80:15),z)})
 $('select').add(new Option(name,i))
})
$('select').onchange=e=>{if(e.target.selectedIndex)jump(e.target.selectedIndex-1);e.target.selectedIndex=0;e.target.blur()}
$('#home').onclick=()=>home()
$('#names').onclick=()=>{labels=!labels;$('#tags').hidden=!labels;$('#names').classList.toggle('on',!labels)}
function speed(i){mode=i;$('#speed').textContent=speeds[i]+' м/с'}
speed(2);$('#speed').onclick=()=>speed((mode+1)%3)
const key=k=>Number(keys.has(k))
onkeydown=e=>{
 if(boot.contextLost||e.target.tagName==='SELECT')return
 // Arrows and Home/End edit the native range; they must never move Knopik
 // or send a player up to the world overview while the slider has focus.
 if(e.target.id==='southZoomRange'&&/^(?:Arrow|Home$|End$|Page)/.test(e.code))return
 if(walk&&e.code==='Escape'){
  if(!e.repeat){if(beachView.photo&&!south.paused)switchBeachPhoto();else south.togglePause()}
  return
 }
 if(walk&&e.code==='KeyP'){if(!e.repeat)cycleBeachGraphics();return}
 if(walk&&south.paused)return
 if(walk&&e.code==='KeyC'){if(!e.repeat)switchBeachView();return}
 if(walk&&e.code==='KeyF'){if(!e.repeat)switchBeachPhoto();return}
 if(walk&&south.combat.keyDown(e)){e.preventDefault();return}
 // Let ordinary keyboard activation reach focused HUD and map buttons.
 if(e.target.closest?.('button')&&(e.code==='Space'||e.code==='Enter'))return
 if(!walk||!e.repeat)keys.add(e.code)
 if(!walk&&e.code.startsWith('Arrow'))e.preventDefault()
 if(e.code==='Space'&&walk){e.preventDefault();if(!e.repeat&&!beachView.photo)jumpRequest=true}
 if(e.code==='KeyK'&&!e.repeat)toggle(!walk)
 if(e.code==='Home')home()
}
onkeyup=e=>{if(walk&&south.combat.keyUp(e))e.preventDefault();keys.delete(e.code)}
function drag(el,start,move,end,allowed=()=>true){
 let id=null
 function cancel(e){
  const captured=id
  id=null
  if(captured===null)return
  if(el.hasPointerCapture(captured))el.releasePointerCapture(captured)
  end(e)
 }
 el.onpointerdown=e=>{if(id!==null||!allowed(e))return;id=e.pointerId;el.setPointerCapture(id);start(e)}
 el.onpointermove=e=>{if(id===e.pointerId)move(e)}
 el.onpointerup=e=>{if(id===e.pointerId)cancel(e)}
 el.onpointercancel=el.onlostpointercapture=e=>{if(id===e.pointerId)cancel()}
 return cancel
}
let sx,sy,photoDrag,lastPhotoTap,beginPinch=0,pinching=false
const cancelLook=drag(canvas,e=>{
 if(walk&&south.combat.beginCanvasAttack(e))return
 sx=e.clientX;sy=e.clientY
 if(walk&&beachView.photo&&e.pointerType!=='mouse')photoDrag={x:sx,y:sy,left:sx<innerWidth*.45,t:e.timeStamp}
},e=>{
 if(walk){
  if(south.combat.moveCanvasAttack(e))return
  if(!beginPinch){
   if(photoDrag?.left){
    const dx=e.clientX-photoDrag.x,dz=e.clientY-photoDrag.y,k=max(50,hypot(dx,dz))
    stickX=dx/k;stickZ=dz/k
   }else beachView.pan(e.clientX-sx,e.clientY-sy)
  }
 }else{
  const dx=e.clientX-sx,dy=e.clientY-sy
  if(dx||dy){beginManualFlight();freeFlight.look(dx,dy)}
 }
 sx=e.clientX;sy=e.clientY
},e=>{
 if(south.combat.endCanvasAttack(e,!e))return
 if(photoDrag){
  const finished=photoDrag;photoDrag=null;stickX=stickZ=0
  if(e&&!beginPinch&&!pinching&&e.timeStamp-finished.t<300&&hypot(e.clientX-finished.x,e.clientY-finished.y)<12){
   const last=lastPhotoTap,now=e.timeStamp
   if(last&&now-last.t<370&&hypot(last.x-e.clientX,last.y-e.clientY)<40)switchBeachPhoto()
   else lastPhotoTap={x:e.clientX,y:e.clientY,t:now}
  }
 }
},e=>!walk||!south.paused&&(beachView.photo||e.pointerType!=='mouse'||e.button===2||south.combat.enabled&&(e.button===0||e.button===1)))
canvas.addEventListener('pointermove',e=>{if(walk&&!e.buttons&&!beachView.photo)south.combat.aim(e)})
const separation=t=>hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)
canvas.addEventListener('touchstart',e=>{
 if(!walk||south.paused||e.targetTouches.length!==2)return
 beginPinch=separation(e.targetTouches);pinching=false;lastPhotoTap=null
 if(photoDrag){photoDrag=null;stickX=stickZ=0}
},{passive:true})
canvas.addEventListener('touchmove',e=>{
 if(!walk||south.paused||e.targetTouches.length!==2||!beginPinch)return
 e.preventDefault()
 const d=separation(e.targetTouches)
 if(d<20||(!pinching&&abs(d-beginPinch)<14))return
 if(pinching){beachView.pinch(beginPinch,d);syncBeachZoom()}
 beginPinch=d;pinching=true
},{passive:false})
function endPinch(e){if(e.targetTouches.length<2){beginPinch=0;pinching=false}}
canvas.addEventListener('touchend',endPinch);canvas.addEventListener('touchcancel',endPinch)
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('gesturestart',e=>{if(walk)e.preventDefault()},{passive:false})
function joystick(e){
 const r=$('#stick').getBoundingClientRect()
 const {x,z,dx,dz}=flightStick(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
 stickX=x;stickZ=z;$('#stick b').style.transform='translate('+dx+'px,'+dz+'px)'
}
function resetStick(){stickX=stickZ=0;$('#stick b').style.transform=''}
const stopPointerFlight=e=>{if(!e)freeFlight.reset(yaw,pitch)}
const cancelFlightStick=drag($('#stick'),joystick,joystick,e=>{resetStick();stopPointerFlight(e)},e=>!walk&&e.button===0)
const cancelUp=drag($('#up'),()=>flightUp=true,()=>{},e=>{flightUp=false;stopPointerFlight(e)},e=>!walk&&e.button===0)
const cancelDown=drag($('#down'),()=>flightDown=true,()=>{},e=>{flightDown=false;stopPointerFlight(e)},e=>!walk&&e.button===0)
onblur=()=>{if(walk)south.pause();else releaseMapControls()}
canvas.onwheel=e=>{
 if(walk){
  e.preventDefault()
  if(!south.paused&&e.shiftKey&&!e.ctrlKey){beachView.wheel(e.deltaY);syncBeachZoom()}
  else if(!e.shiftKey&&!e.ctrlKey)south.combat.selectorWheel(e.deltaY)
  return
 }
 if(e.ctrlKey||e.metaKey||!e.deltaY||abs(e.deltaX)>abs(e.deltaY))return
 e.preventDefault();beginManualFlight();freeFlight.zoom(flightWheelPixels(e.deltaY,e.deltaMode,innerHeight),pos.y)
}
function hit(){
 camera.getWorldDirection(forward)
 let last=0
 for(let t=0;t<12000;t+=max(1,t*.003)){
  vec.copy(pos).addScaledVector(forward,t)
  if(vec.y<=ground(vec.x,vec.z)){
   for(let j=0;j<10;j++){
    const m=(last+t)/2
    vec.copy(pos).addScaledVector(forward,m)
    if(vec.y>ground(vec.x,vec.z))last=m;else t=m
   }
   return vec.clone()
  }
  last=t
 }
}
$('#low').onclick=()=>{
 releaseMapControls()
 const focus=hit()||pos.clone()
 focus.x-=sin(yaw)*24;focus.z+=cos(yaw)*24
 stop();speed(0)
 go(focus.x,ground(focus.x,focus.z)+1.7,focus.z,yaw,-.035)
}
const line=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffe055,depthTest:false,fog:false}))
line.renderOrder=10;line.visible=false;scene.add(line)
function clear(){marks.length=0;line.visible=false;$('#measure').textContent='Линейка';$('#clear').hidden=true;$('#info').textContent=''}
$('#clear').onclick=clear
$('#measure').onclick=()=>{
 if(marks.length===2)clear()
 const p=hit()
 if(!p){$('#info').textContent='Наведи + на землю';$('#clear').hidden=false;return}
 marks.push(p);$('#clear').hidden=false
 $('#measure').textContent=marks.length===1?'Точка Б':'Заново'
}
function ruler(){
 const [a,b]=marks
 if(!a)return
 const p=b||hit()
 line.visible=!!p
 if(!p){$('#info').textContent='Наведи + на землю';return}
 line.geometry.setFromPoints([a,p]);line.frustumCulled=false
 $('#info').textContent='А ··· Б   '+fmt(hypot(a.x-p.x,a.z-p.z))+'   /   Δh '+Math.round(p.y-a.y)+' м'
}
const ordered=[nodes[8],...nodes.slice(10),...nodes.slice(0,8),nodes[9]]
let last=performance.now(),previous="",pending=false,lostAt=null
function queueFrame(){
 if(!pending&&!boot.contextLost){pending=true;requestAnimationFrame(frame)}
}
function lockMapInput(locked){
 for(const el of document.querySelectorAll('body > :is(canvas,header,footer,#stick,#vertical,#southBeachHud)'))el.inert=locked
}
canvas.addEventListener('webglcontextlost',()=>{
 lostAt=performance.now();showUnfiltered(false);lockMapInput(true)
 if(walk)clearWalkInputs();else releaseMapControls()
 syncAudioVisibility()
})
// Three reinitializes GL before this handler. Resume from the same world pose.
canvas.addEventListener('webglcontextrestored',()=>{
 const now=performance.now()
 renderBeach?.resetContext();postFailureDetail=''
 if(lostAt!==null){
  if(walk)pausedDuration+=max(0,(pausedAt??now)-lostAt)
  else if(flight)flight.start+=max(0,(flightHiddenAt??now)-lostAt)
  lostAt=null
 }
 last=now;previous='';lockMapInput(false);syncAudioVisibility()
 renderer.setPixelRatio(min(devicePixelRatio,1.65))
 renderer.setSize(innerWidth,innerHeight,false)
 if(walk&&south.paused)requestAnimationFrame(()=>{
  if(walk&&south.paused&&!boot.contextLost)paintBeach(refreshWalk())
 })
 queueFrame()
})
function frame(now){
 pending=false
 if(boot.contextLost)return
 const frameMs=max(0,now-last),dt=min(.08,frameMs/1000);last=now
 if(!walk&&(document.hidden||!pagePresent)||walk&&south.paused){queueFrame();return}
 if(walk&&south.combat.wheelOpen){pausedDuration+=frameMs;queueFrame();return}
 beachTime=(now-pausedDuration)*.001
 const x=(key('KeyD')||key('ArrowRight'))-(key('KeyA')||key('ArrowLeft'))+stickX,
  z=(key('KeyS')||key('ArrowDown'))-(key('KeyW')||key('ArrowUp'))+stickZ
 if(walk){
  const running=run||key('ShiftLeft')||key('ShiftRight')
  if(beachView.photo)beachView.movePhoto(x,z,(key('KeyE')||key('Space'))-key('KeyQ'),dt,running)
  const cam=beachView.camera
  const input={fire:firing||queued,fly:beachView.photo,cursor:south.combat.cursor,touch:south.combat.touch}
  if(swampZone){
   swampGame.update(beachTime,dt,{view:beachView,x,z,run:running,jump:jumpRequest})
   swampGame.combatStep(dt,beachTime,cam,input)
   const badge=$('#swampSurfaceStatus')
   const status=swampGame.feedback||(swampGame.swimming?'В воде':swampGame.mud==='deep'?'Вязкая грязь':swampGame.mud==='silt'?'Влажный ил':swampGame.mud==='peat'?'Мягкий торф':'')
   if(badge.textContent!==status)badge.textContent=status
   badge.hidden=!status
  }else{
   beach.update(cam.position,beachTime,dt,true,beachView.turn,cam.rotation.x,x,z,running,jumpRequest,beachView)
   if(!village)beach.stepBattle(dt,beachTime,cam,input)
  }
  jumpRequest=false;queued=false
  const walking=walkBody()
  south.update({village,region:swampZone?.label,swimming:walking.swimming,indoors:!swampZone&&beach.indoors,run:running,rolling:walking.rolling,rollCooldown:walking.rollCooldown})
  updateAudio(dt);paintBeach(cam);queueFrame();return
 }
 const y=(key('KeyE')||Number(flightUp))-(key('KeyQ')||Number(flightDown))
 const ceiling=max(9000,3400/camera.aspect)
 if(x||y||z)beginManualFlight()
 if(flight){
  const f=flight;f.t=min(1,max(0,(now-f.start)/1350))
  const t=f.t*f.t*(3-2*f.t)
  pos.lerpVectors(f.from,f.to,t);pos.y+=sin(t*PI)*min(520,f.from.distanceTo(f.to)*.25)
  pos.x=max(minX,min(maxX,pos.x));pos.z=max(minZ,min(maxZ,pos.z))
  pos.y=max(ground(pos.x,pos.z)+clearance,min(ceiling,pos.y))
  yaw=f.az+f.dy*(1-t);pitch=f.el+f.dp*(1-t)
  if(f.t===1){freeFlight.reset(yaw,pitch);flight=null}
 }else{
  const speed=speeds[mode]*(key('ShiftLeft')||key('ShiftRight')?4:1)
  ;({yaw,pitch}=freeFlight.step(pos,dt,{yaw,pitch,x,y,z,speed,ground,ceiling}))
 }
 camera.rotation.set(pitch,-yaw,0,'YXZ')
 const reach=flightReachSettings(pos.x,pos.y,pos.z,overview)
 camera.near=max(.22,(pos.y-500)/30);camera.far=reach.far;camera.updateProjectionMatrix();camera.updateMatrixWorld()
 scene.fog.density=reach.fog
 beach.update(pos,beachTime,dt,false,yaw,pitch,0,0,false,false,null,flightDisplay)
 updateAudio(dt)
 $('#hud').textContent='↥ '+fmt(pos.y-ground(pos.x,pos.z))+'   ·   '+['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][T.MathUtils.euclideanModulo(Math.round(yaw*4/PI),8)]
 $("#aim").hidden=overview&&labels&&!marks.length
 if(labels&&!walk){
  const taken=[]
  for(const {tag,p} of ordered){
   vec.copy(p).project(camera)
   const left=(vec.x+1)*innerWidth/2,top=(1-vec.y)*innerHeight/2-18
   tag.hidden=vec.z>1||vec.z< -1||left<29||left>innerWidth-29||top<60||top>innerHeight-52||taken.some(([a,b])=>Math.abs(a-left)<(innerWidth<520?82:112)&&Math.abs(b-top)<26)
   if(!tag.hidden){taken.push([left,top]);tag.style.left=left+'px';tag.style.top=top+'px'}
  }
 }
 ruler()
 const next=[walk,...pos,yaw,pitch,innerWidth,innerHeight,marks.length].join()
 if(hypot(pos.x-2110,pos.z-1660)<265||pos.z>2060&&pos.x>605&&pos.x<1920&&pos.y<650||swampFlightReach(pos)||boot.needsFrame||previous!==next){
  updateTerrain(pos,reach.southern)
  ecosystem.update(camera,dt,beachTime,{authoredFootprints:beach.vegetationOccupancy,viewportHeight:innerHeight})
  authoredCanopy.update(camera,{resortActive:beach.hasResort,atlas:reach.atlas,viewportHeight:innerHeight})
  worldSwamp(camera,false,beachTime,dt)
  const watch=watchDraw()
  renderer.render(scene,camera);confirmDraw(watch);previous=next
 }
 queueFrame()
}

if(location.hash==="#beach")toggle(true,false,null)
if(location.hash==="#shells")toggle(true,true,null)
if(location.hash==="#mangroves")toggle(true,false,swampById('mangrove'))
if(location.hash==="#swamp"||location.hash==="#bog")toggle(true,false,swampById('marsh'))
if(location.hash==="#port"){stop();const back=max(158,174/camera.aspect);pos.set(2089+sin(.74)*back,10+.425*back,1619+cos(.74)*back);yaw=-.74;pitch=-.403;freeFlight.reset(yaw,pitch);labels=false;$('#tags').hidden=true;$('#names').classList.add('on');speed(1)}
boot.stage('frame')
queueFrame()
}
