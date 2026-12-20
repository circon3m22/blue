import * as T from 'three'
import {SnowEngine} from '../snow/src/snow-engine'
import {testPrologueStages,testChapterStages} from '../snow/src/snow-story'
import {winterControls} from './winter-ui.js'
import {audioScene} from './sound.js'
import {makeFilter} from './post.js'
import {drift} from './winter-powder.js'
import {hero,life} from './winter-life.js'
import {terrain,ground,U} from './winter-land.js'
import {cabin} from './winter-cabin.js'
import {river} from './winter-ice.js'
import {passage} from './winter-voyage.js'
const {min,max,sin,cos,abs,PI}=Math
function weather(scene,e){
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight(0xfffcfa,0xb6b8eb,1.5)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.3,far:68})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00042;sun.shadow.normalBias=.036
 scene.add(sun,sun.target,hemi)
 scene.background=new T.Color()
 scene.fog=new T.Fog(0xcccccc,14,39)
 const day=new T.Color(0xb3ddfd),night=new T.Color(0x49648b),warm=new T.Color(0xffdfa8),cool=new T.Color(0xb1ccfd)
 const geo=new T.BufferGeometry(),pts=new T.BufferAttribute(new Float32Array(3600*3),3)
 geo.setAttribute('position',pts)
 const flakes=new T.Points(geo,new T.PointsMaterial({color:0xffffff,size:.12,opacity:.81,transparent:true,depthWrite:false,fog:false}))
 scene.add(flakes);flakes.frustumCulled=false
 const wrap=(v,m)=>v-m*Math.floor(v/m)
 let wind=0
 return (focus,distance,dt,camera)=>{
   const {darkness,storm,whiteout}=e.storyWeather,t=e.time
   const force=min(1,storm+.25*e.windSurge+(e.slopeWind?.strength||0)*.35)
   scene.background.copy(day).lerp(night,darkness)
   scene.fog.color.copy(scene.background);scene.fog.near=distance+2-(e.inside?0:6*force);scene.fog.far=distance+25-11*force-3*whiteout
   sun.position.copy(focus).add(new T.Vector3(-12,19,-9))
   sun.target.position.copy(focus);sun.target.updateMatrixWorld()
   sun.intensity=1.86-1.42*darkness
   sun.color.copy(warm).lerp(cool,darkness)
   hemi.color.copy(cool).lerp(night,darkness*.74)
   hemi.intensity=1.64-.62*darkness
   wind+=dt*(.44+force*6.8+e.windSurge*2.7)
   const n=Math.floor(214+3040*force)
   flakes.visible=!e.inside
   // Clip in view space before upload. A flake just in front of the near
   // plane would otherwise cover the player under perspective projection.
   const m=camera.matrixWorldInverse.elements
   let visible=0
   for(let i=0;i<n&&!e.inside;i++){
     const x=wrap(i*9.1133+wind*(1+sin(i)*.27)+sin(t+i)-focus.x,28)-14
     const z=wrap(i*34.27+sin(t*.72+i)*1.6-focus.z,28)-14
     const y=wrap(i*11.762-t*(1.71+sin(i*.139))+.31*cos(i+t)-focus.y,14)-3
     const X=focus.x+x,Y=focus.y+y,Z=focus.z+z
     const depth=-(m[2]*X+m[6]*Y+m[10]*Z+m[14])
     if(depth<4.2||depth>scene.fog.far)continue
     pts.setXYZ(visible++,X,Y,Z)
   }
   pts.needsUpdate=true;geo.setDrawRange(0,visible)
 }
}
export function start(island){
 const renderer=new T.WebGLRenderer({antialias:true}),canvas=renderer.domElement
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 document.body.prepend(canvas)
 const filter=makeFilter(renderer),camera=new T.PerspectiveCamera(42,1,.06,160),scene=new T.Scene()
 const stages=[...testPrologueStages.map(([k,v])=>['intro:'+k,v]),...testChapterStages.map(([k,v])=>['chapter:'+k,v])]
 const audio=audioScene(true),requested=location.hash.slice(1)
 const events={change(){},progress(){},sound(){},dodgeSound(){audio.play('snow',dog.position,.51,.73)}}
 const e=stages.some(([k])=>k===requested)?SnowEngine.forTest({},events,requested):new SnowEngine({},events,true,31092)
 const powder=drift(e),land=terrain(scene,e),house=cabin(scene,e),ice=river(scene,e),climate=weather(scene,e),wildlife=life(scene,e,audio)
 const {animate,avatar}=hero(scene,e),dog=avatar.dog
 let travel=null
 const controls=winterControls(e,canvas,stages,island,audio,()=>{
   travel=passage(avatar,island,audio)
 })
 const focus=new T.Vector3(),offset=new T.Vector3(),clock=new T.Clock()
 function resize(){camera.aspect=innerWidth/innerHeight;renderer.setSize(innerWidth,innerHeight,false)}
 resize();window.addEventListener('resize',resize)
 let smoothedY, distance=12,tilt=.84,lead=0
 function frame(){
   requestAnimationFrame(frame)
   const dt=min(.08,clock.getDelta())
   if(controls.paused)return
   if(travel){
     travel.update(dt,camera);filter(travel.scene,controls.mode,camera);return
   }
   const {fixed,photo,yaw,pitch,zoom}=controls
   controls.read(dt)
   if(!photo){e.advance(dt);powder()}
   const speed=e.wearingSkis?e.skiRun.speed/500:0
   animate()
   const alpha=1-Math.exp(-dt*5),inside=e.inside
   camera.photo=photo;camera.fixedView=fixed&&!photo&&!inside
   const locked=fixed||inside
   const az=inside?0:yaw
   const target=inside?9:fixed?32:zoom+speed*3
   distance+=(target-distance)*alpha
   tilt+=((inside?.986:fixed?.97:pitch+(e.riverRun?.09:0))-tilt)*alpha
   lead+=((e.chapter==='descent'?1.1+speed*2.35:e.riverRun?1.69:0)-lead)*alpha
   const span=inside?7.4:fixed?13+speed*5:zoom*(e.riverRun?.94:.757)+speed*4
   camera.fov=2*Math.atan((span+max(0,1-camera.aspect)*4)/(2*distance))*180/PI
   camera.updateProjectionMatrix()
   if(!photo){
     focus.copy(dog.position)
     focus.y+=.81-e.jumpLift/U*.58
     if(smoothedY===undefined||abs(smoothedY-focus.y)>2)smoothedY=focus.y
     smoothedY+=(focus.y-smoothedY)*(1-Math.exp(-dt*11))
     focus.y=smoothedY
     focus.z+=lead
     if(inside)focus.lerp(new T.Vector3(7788/U,.68,457/U),.49)
     else if(!locked)focus.x+=e.stage==='free'?0:.39*cos(az)
   }else focus.add(controls.motion.applyAxisAngle(new T.Vector3(0,1,0),az))
   offset.set(sin(az)*cos(tilt),sin(tilt),cos(az)*cos(tilt))
   camera.position.copy(focus).addScaledVector(offset,distance)
   camera.position.x+=(e.riverRun?.cameraShock||0)*.019
   camera.lookAt(focus);camera.updateMatrixWorld()
   climate(focus,distance,dt,camera)
   land(camera,focus);ice(focus);house();wildlife(dog.position)
   audio.tick(dt,dog.position,camera,{storm:e.storyWeather.storm,inside,river:e.riverRun?.waterPresence(e.player.x,e.player.y)||0,speed})
   controls.update()
   filter(scene,controls.mode,camera)
 }
 frame()
}
