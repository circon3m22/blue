import * as T from 'three'
import {topCamera,frameTop,followSun,portraitScale} from './retro-camera.js'
import {streamX,streamWidth,ease} from '../snow/src/snow-route'
import {SnowEngine} from '../snow/src/snow-engine'
import {testPrologueStages,testChapterStages} from '../snow/src/snow-story'
import {winterControls} from './winter-ui.js'
import {audioScene} from './sound.js'
import {makeFilter} from './post.js'
import {drift} from './winter-powder.js'
import {hero,life} from './winter-life.js'
import {encounters} from './winter-encounters.js'
import {terrain,ground,U} from './winter-land.js'
import {cabin} from './winter-cabin.js'
import {river} from './winter-ice.js'
import {passage} from './winter-voyage.js'
const {min,max,sin,cos,abs,PI}=Math
function weather(scene,e){
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight(0xfffcfa,0xb6b8eb,1.5)
 const resolution=matchMedia('(pointer:coarse)').matches?1024:2048
 sun.castShadow=true;sun.shadow.mapSize.set(resolution,resolution)
 Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.3,far:68})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00014;sun.shadow.normalBias=.017
 const shadow=followSun(sun,new T.Vector3(-15,20,-7))
 scene.add(sun,sun.target,hemi)
 scene.background=new T.Color()
 scene.fog=new T.Fog(0xcccccc,14,39)
 const day=new T.Color(0xa2d7f3),night=new T.Color(0x414f85),warm=new T.Color(0xffd69a),cool=new T.Color(0x9fbdff)
 const geo=new T.BufferGeometry(),pts=new T.BufferAttribute(new Float32Array(3600*3),3)
 geo.setAttribute('position',pts)
 const sizes=new T.BufferAttribute(new Float32Array(3600*2),2)
 geo.setAttribute('flake',sizes)
 const flakes=new T.Points(geo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`
    attribute vec2 flake;
    varying float opacity;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=flake.x;
      opacity=flake.y;
    }`,
   fragmentShader:`
    varying float opacity;
    void main(){
      vec2 d=abs(gl_PointCoord-.5);
      gl_FragColor=vec4(.86,.939,1.,opacity*(1.-smoothstep(.27,.64,d.x+d.y)));
    }`
 }))
 scene.add(flakes);flakes.frustumCulled=false
 const wrap=(v,m)=>v-m*Math.floor(v/m)
 let wind=0
 return (focus,distance,dt,camera)=>{
   const {darkness,storm,whiteout}=e.storyWeather,t=e.time
   const force=min(1,storm+.25*e.windSurge+(e.slopeWind?.strength||0)*.35)
   scene.background.copy(day).lerp(night,darkness)
   scene.fog.color.copy(scene.background);scene.fog.near=distance+2-(e.inside?0:6*force);scene.fog.far=distance+25-11*force-3*whiteout
   shadow(focus)
   sun.intensity=2.24-1.57*darkness
   sun.color.copy(warm).lerp(cool,darkness)
   hemi.color.copy(cool).lerp(night,darkness*.74)
   hemi.intensity=1.56-.45*darkness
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
     const fade=ease(4.2,7.6,depth)*(1-ease(10,14,max(abs(x),abs(z))))*
       ease(-3,-1,y)*(1-ease(8,11,y))
     const size=camera.isOrthographicCamera?1:min(1.38,distance/depth)
     const grain=(i*.618034)%1
     sizes.setXY(visible,(1.6+grain*2.35)*size,fade*(.49+.42*grain))
     pts.setXYZ(visible++,X,Y,Z)
   }
   sizes.needsUpdate=pts.needsUpdate=true;geo.setDrawRange(0,visible)
 }
}
export function start(island){
 const renderer=new T.WebGLRenderer({antialias:true}),canvas=renderer.domElement
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 document.body.prepend(canvas)
 const filter=makeFilter(renderer,true),orbit=new T.PerspectiveCamera(42,1,.06,160),scene=new T.Scene()
 const overhead=topCamera()
 const stages=[...testPrologueStages.map(([k,v])=>['intro:'+k,v]),...testChapterStages.map(([k,v])=>['chapter:'+k,v])]
 const audio=audioScene(true),requested=location.hash.slice(1)
 const events={change(){},progress(){},sound(){},dodgeSound(){audio.play('snow',dog.position,.51,.73)}}
 const e=stages.some(([k])=>k===requested)?SnowEngine.forTest({},events,requested):new SnowEngine({},events,true,31092)
 const powder=drift(e),land=terrain(scene,e),house=cabin(scene,e),ice=river(scene,e),climate=weather(scene,e),wildlife=life(scene,e,audio)
 const forest=encounters(scene,e,audio)
 const {animate,avatar}=hero(scene,e),dog=avatar.dog
 let travel=null
 const controls=winterControls(e,canvas,stages,island,audio,()=>{
   animate() // Set the rig visibility even when replaying without a prior winter frame.
   travel=passage(avatar,island,audio)
 })
 const focus=new T.Vector3(),offset=new T.Vector3(),clock=new T.Clock()
 function resize(){orbit.aspect=innerWidth/innerHeight;renderer.setSize(innerWidth,innerHeight,false)}
 resize();window.addEventListener('resize',resize)
 let smoothedY, distance=18,tilt=.82,lead=0
 function frame(){
   requestAnimationFrame(frame)
   const dt=min(.08,clock.getDelta())
   if(controls.paused)return
   if(travel){
     travel.update(dt,orbit);filter(travel.scene,controls.mode,orbit);return
   }
   const {fixed,photo,yaw,pitch,zoom}=controls
   controls.read(dt)
   if(!photo){e.advance(dt);powder()}
   if(typeof KORDA_WINTER!=='undefined'&&KORDA_WINTER)KordaScore.winter(e)
   const speed=e.wearingSkis?e.skiRun.speed/500:0
   animate()
   const alpha=1-Math.exp(-dt*5),inside=e.inside
   const locked=(fixed||inside)&&!photo
   const camera=locked?overhead:orbit
   camera.photo=photo
   const az=locked?0:yaw
   const target=locked?32:photo?zoom:zoom*1.52
   distance=locked?32:distance+(target-distance)*alpha
   tilt=locked?(inside?.925:.812):tilt+(pitch-tilt)*alpha
   const ahead=e.chapter==='descent'?.74+speed*2.15:e.riverRun?1.13:0
   lead+=(ahead-lead)*alpha
   const span=inside?7.1:locked?zoom*.731+(e.riverRun?.87:0)+speed*3.4:zoom*.75+speed*3.3
   const height=(span+max(0,1-orbit.aspect)*3.25)*(photo?1:portraitScale(orbit.aspect))
   if(locked)frameTop(camera,height,orbit.aspect)
   else{
     camera.fov=2*Math.atan(height/(2*distance))*180/PI
     camera.updateProjectionMatrix()
   }
   if(!photo){
     focus.copy(dog.position)
     focus.y+=.81-e.jumpLift/U*.58
     if(smoothedY===undefined||abs(smoothedY-focus.y)>2)smoothedY=focus.y
     smoothedY+=(focus.y-smoothedY)*(1-Math.exp(-dt*11))
     focus.y=smoothedY
     focus.z+=lead
     // Hold the player in view while revealing the source of the slide.
     const slide=e.avalancheAge
     if(locked&&slide>=0&&slide<3.7){
       const reveal=ease(0,.65,slide)*(1-ease(1.1,3.7,slide))
       focus.x+=min(1.33,height*orbit.aspect*.16)*reveal
       focus.y+=.61*reveal
     }
     if(inside)focus.lerp(new T.Vector3(7788/U,.68,457/U),.49)
     else if(!locked)focus.x+=e.stage==='free'?0:.39*cos(az)
   }else focus.add(controls.motion.applyAxisAngle(new T.Vector3(0,1,0),az))
   offset.set(sin(az)*cos(tilt),sin(tilt),cos(az)*cos(tilt))
   camera.position.copy(focus).addScaledVector(offset,distance)
   camera.position.x+=(e.riverRun?.cameraShock||0)*.019
   camera.lookAt(focus);camera.updateMatrixWorld()
   camera.occlusionFloor=inside||e.riverRun?-1000:ground(e,e.player.x,e.player.y)+.28
   climate(focus,distance,photo?0:dt,camera)
   forest();land(camera,focus);ice(focus,camera);house();wildlife(dog.position,camera)
   const {x,y}=e.player
   const brook=ease(0,8,streamWidth(y))*(1-ease(26,244,abs(streamX(y)-x)))
   audio.tick(dt,dog.position,camera,{storm:e.storyWeather.storm,inside,river:e.riverRun?.waterPresence(x,y)||brook,speed,glide:photo||e.skiRun?.lift?0:speed})
   controls.update()
   filter(scene,controls.mode,camera)
 }
 frame()
}
