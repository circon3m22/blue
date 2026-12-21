import {beachWalk} from './walk.js'
import {mountSouthBeachHud} from './south-beach-hud.js'
import {createSouthBeachAudio,southBeachAudioFactor} from './south-beach-sound.js'
import {shore} from './shore.js'
import * as T from 'three'
import {terrain,ground} from './terrain.js'
import {objects,sites} from './objects.js'
const $=q=>document.querySelector(q),{min,max,sin,cos,hypot,PI}=Math
const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.35,22000)
scene.background=new T.Color(0xbde2ec)
scene.fog=new T.FogExp2(0xc9e7e9,.00019)
scene.add(new T.HemisphereLight(0xfffcf4,0xb7d4ee,1.76))
const sun=new T.DirectionalLight(0xffefd7,2.1)
sun.position.set(-5,7,3);scene.add(sun)
const updateTerrain=terrain(scene);objects(scene)
const audio=createSouthBeachAudio(),listener={x:0,y:0,z:0,yaw:0,shoreZ:0,shoreSlope:0,across:0,inside:false}
const beach=beachWalk(scene,sun,renderer,audio)
let walk=false,run=false,jumpRequest=false,angle=-.31
const pos=camera.position,keys=new Set(),vec=new T.Vector3(),forward=new T.Vector3()
let zoom=0,yaw=0,pitch=0,flight=null,mode=1,labels=true,overview=true
const speeds=[6,55,210],marks=[],nodes=[]
const fmt=n=>n>=1000?(n/1000).toFixed(2)+' км':Math.round(n)+' м'
let stickX=0,stickZ=0,muted=false,pausedAt=null,pausedDuration=0
const south=mountSouthBeachHud({
 move:(x,z)=>{stickX=x;stickZ=z},
 run:active=>{run=active},
 jump:()=>{jumpRequest=true},
 pause:active=>{
  clearWalkInputs()
  if(active)pausedAt=performance.now()
  else if(pausedAt!==null){pausedDuration+=performance.now()-pausedAt;pausedAt=null}
  syncAudioVisibility(active)
 },
 restart:()=>{clearWalkInputs();resetWalk()},
 exit:()=>toggle(false),
 mute:()=>{muted=!muted;audio.setMuted(muted);if(!muted)audio.unlock();return muted}
})
let pagePresent=true
function syncAudioVisibility(paused=south.paused){
 audio.setVisible(pagePresent&&!document.hidden&&!paused)
}
function updateAudio(dt){
 const p=walk?beach.p:pos
 listener.x=p.x;listener.y=p.y+(walk?.66:0);listener.z=p.z;listener.yaw=yaw
 listener.shoreZ=shore(p.x)
 listener.shoreSlope=(shore(p.x+1)-shore(p.x-1))*.5
 listener.across=(p.z-listener.shoreZ)/hypot(1,listener.shoreSlope)
 listener.inside=walk&&beach.indoors
 audio.tick(dt,listener)
}
function unlockAudio(e){
 if(e.isTrusted&&!south.paused&&(walk||southBeachAudioFactor(listener.x,listener.y,listener.z,listener.across)>.004))audio.unlock()
}
// Never spend network or create a context at startup. A real user click,
// tap or key can resume the same shoreline mix, including on #beach.
for(const type of ['pointerdown','click','keydown'])addEventListener(type,unlockAudio)
document.addEventListener('visibilitychange',()=>syncAudioVisibility())
addEventListener('pageshow',()=>{pagePresent=true;syncAudioVisibility()})
addEventListener('pagehide',e=>{pagePresent=false;syncAudioVisibility();if(!e.persisted)audio.dispose()})
function clearWalkInputs(){
 keys.clear();resetStick();cancelLook();cancelFlightStick();run=false;jumpRequest=false
}
function resetWalk(){
 stop();clear();zoom=0;yaw=-1.98;angle=-.28;beach.start()
}
function toggle(active){
 if(active===walk)return
 clearWalkInputs()
 walk=active
 south.setActive(walk)
 document.body.classList.toggle('walking',walk)
 if(walk)resetWalk()
 else speed(1)
}
$('#play').onclick=()=>toggle(!walk)
function stop(){flight=null;overview=false}
function go(x,y,z,az,el){
 zoom=0
 flight={start:performance.now(),t:0,from:pos.clone(),to:new T.Vector3(x,y,z),az,el,dy:T.MathUtils.euclideanModulo(yaw-az+PI,PI*2)-PI,dp:pitch-el}
}
function home(instant=false){
 if(walk)toggle(false)
 overview=true
 if(!instant)speed(2)
 const angle=innerWidth<innerHeight?1.32:1.04
 const dist=max(3770,3040/camera.aspect)
 go(1250,dist*sin(angle),1310+dist*cos(angle),0,-angle)
 if(instant){pos.copy(flight.to);yaw=0;pitch=-angle;flight=null}
}
function resize(){
 renderer.setPixelRatio(min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight,false)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 if(overview)home(true)
 else if(walk&&south.paused){updateTerrain(pos);renderer.render(scene,camera)}
}
resize();window.addEventListener('resize',resize)
function jump(i){
 if(walk)toggle(false)
 if(i===0){toggle(true);return}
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
 if(e.target.tagName==='SELECT')return
 if(walk&&e.code==='Escape'){
  if(!e.repeat)south.togglePause()
  return
 }
 if(walk&&south.paused)return
 // Let ordinary keyboard activation reach a focused HUD button.
 if(walk&&e.target.closest?.('#southBeachHud button')&&(e.code==='Space'||e.code==='Enter'))return
 if(!walk||!e.repeat)keys.add(e.code)
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)jumpRequest=true}
 if(e.code==='KeyK'&&!e.repeat)toggle(!walk)
 if(e.code==='Home')home()
}
onkeyup=e=>keys.delete(e.code)
function drag(el,start,move,end,allowed=()=>true){
 let id=null
 function cancel(){
  const captured=id
  id=null
  if(captured===null)return
  if(el.hasPointerCapture(captured))el.releasePointerCapture(captured)
  end()
 }
 el.onpointerdown=e=>{if(id!==null||!allowed())return;id=e.pointerId;el.setPointerCapture(id);start(e)}
 el.onpointermove=e=>{if(id===e.pointerId)move(e)}
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(id===e.pointerId)cancel()}
 return cancel
}
let sx,sy
const cancelLook=drag(canvas,e=>{sx=e.clientX;sy=e.clientY},e=>{
 stop();yaw+=(e.clientX-sx)*.005;if(walk)angle=max(-1.32,min(.04,angle+(sy-e.clientY)*.005));else pitch+=(sy-e.clientY)*.005
 pitch=max(-1.568,min(1.48,pitch));sx=e.clientX;sy=e.clientY
},()=>{},()=>!walk||!south.paused)
function joystick(e){
 const r=$('#stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,k=max(35,hypot(x,z))
 stickX=x/k;stickZ=z/k;$('#stick b').style.transform='translate('+35*stickX+'px,'+35*stickZ+'px)'
}
function resetStick(){stickX=stickZ=0;$('#stick b').style.transform=''}
const cancelFlightStick=drag($('#stick'),joystick,joystick,resetStick,()=>!walk)
for(const [id,k] of [['#up','KeyE'],['#down','KeyQ']])drag($(id),()=>keys.add(k),()=>{},()=>keys.delete(k))
onblur=()=>{
 if(walk)south.pause()
 else {keys.clear();resetStick();zoom=0}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&walk)south.pause()})
canvas.onwheel=e=>{if(walk)return;e.preventDefault();stop();zoom-=Math.sign(e.deltaY)*min(550,4+pos.y*.12)}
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
let last=performance.now(),previous=""
function frame(now){
 const dt=min(.08,(now-last)/1000);last=now
 if(walk&&south.paused){requestAnimationFrame(frame);return}
 const beachTime=(now-pausedDuration)*.001
 const x=(key('KeyD')||(walk&&key('ArrowRight')))-(key('KeyA')||(walk&&key('ArrowLeft')))+stickX,
  z=(key('KeyS')||(walk&&key('ArrowDown')))-(key('KeyW')||(walk&&key('ArrowUp')))+stickZ,y=key('KeyE')-key('KeyQ')
 const v=dt*speeds[mode]*(key('ShiftLeft')?4:1)/max(1,hypot(x,z,y))
 if(x||y||z)stop()
 if(walk){
  const running=run||key('ShiftLeft')||key('ShiftRight')
  pitch=beach.update(pos,beachTime,dt,true,yaw,angle,x,z,running,jumpRequest);jumpRequest=false
  south.update({swimming:beach.swimming,indoors:beach.indoors,run:running})
 }else if(flight){
  const f=flight;f.t=min(1,max(0,(now-f.start)/1350))
  const t=f.t*f.t*(3-2*f.t)
  pos.lerpVectors(f.from,f.to,t);pos.y+=sin(t*PI)*min(520,f.from.distanceTo(f.to)*.25)
  yaw=f.az+f.dy*(1-t);pitch=f.el+f.dp*(1-t)
  if(f.t===1)flight=null
 }else{
  pos.x+=v*(x*cos(yaw)-z*sin(yaw));pos.z+=v*(z*cos(yaw)+x*sin(yaw));pos.y+=v*y
  const impulse=zoom*(1-Math.exp(-11*dt));zoom-=impulse
  pos.addScaledVector(camera.getWorldDirection(forward),impulse)
 }
 pos.x=max(-2400,min(4900,pos.x));pos.z=max(-2500,min(5700,pos.z))
 if(!walk)pos.y=max(ground(pos.x,pos.z)+1.7,min(max(9000,3400/camera.aspect),pos.y))
 if(!walk)beach.update(pos,beachTime,dt,false,yaw,pitch)
 updateAudio(dt)
 camera.rotation.set(pitch,-yaw,0,'YXZ')
 camera.near=max(.22,(pos.y-500)/30);camera.updateProjectionMatrix();camera.updateMatrixWorld()
 scene.fog.density=walk?.005:.00023/(1+pos.y*.0014)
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
 if(walk||pos.z>2060&&pos.x>605&&pos.x<1920&&pos.y<650||previous!==next){updateTerrain(pos);renderer.render(scene,camera);previous=next}
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if(location.hash==="#beach")toggle(true)
