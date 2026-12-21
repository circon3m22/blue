import {OrthographicCamera,PerspectiveCamera,Vector3} from 'three'
import {frameTop,portraitScale} from '../retro-camera.js'
import {shore,shoreSlope} from './shore.js'

const {PI,sin,cos,tan,abs,max,min,hypot,sqrt,exp}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const heading=PI/5,elevation=.803

// Local visibility is independent of the global island camera. Keep the
// existing near plane/portrait framing and the Rakushki projection profile.
const beach={top:365,orbit:1950,photo:2140,span:25,distance:17}
const harbour={top:160,orbit:950,photo:950,span:18,distance:13}
export function beachViews({ground,seabed,clipLocalPhoto,localOrbitYaw}){
 const top=new OrthographicCamera(-1,1,1,-1,.06,beach.top)
 const orbit=new PerspectiveCamera(48,1,.06,beach.orbit),photo=new PerspectiveCamera(48,1,.06,beach.photo)
 top.fixedView=true;photo.photo=true
 const target=new Vector3(),back=new Vector3(),aim=new Vector3()
 let fixed=true,flying=false,aspect=1,dist=6.6,yaw=PI,tilt=.16,photoYaw=heading,photoTilt=elevation
 let followY=0,roomZoom=0
 const current=()=>flying?photo:fixed?top:orbit
 let portMode=false,savedFixed=false
 const spans=[10.25,9.1]
 const span=()=>spans[Number(portMode)],profile=()=>portMode?harbour:beach
 const visibleSpan=()=>span()*max(1,.75/aspect)*portraitScale(aspect)
 function project(){
  const {top:far,orbit:orbitFar,photo:photoFar}=profile()
  const height=visibleSpan()
  const refreshZ=top.far!==far&&top.top===height*.5&&top.aspect===aspect
  top.far=far;orbit.far=orbitFar;photo.far=photoFar
  frameTop(top,height,aspect)
  // frameTop only changes XY; equal saved zooms still need fresh clip Z.
  if(refreshZ)top.updateProjectionMatrix()
  for(const cam of [orbit,photo]){
   cam.aspect=aspect;cam.fov=2*Math.atan(tan(PI*24/180)*portraitScale(aspect))*180/PI;cam.updateProjectionMatrix()
  }
 }
 function resize(w,h){aspect=max(1,w)/max(1,h);project()}
 function fixedMode(on){flying=false;fixed=Boolean(on)}
 function reset(p,village=false){
  if(village&&!portMode){savedFixed=fixed;fixed=false}
  if(!village&&portMode)fixed=savedFixed
  if(village!==portMode){portMode=village;project()}
  flying=false;followY=p.y;roomZoom=0;yaw=village?Math.atan(.5):(localOrbitYaw?.(p)??PI);tilt=.16;dist=6.6
 }
 function setSpan(v){spans[Number(portMode)]=clamp(v,7,profile().span);frameTop(top,visibleSpan(),aspect)}
 function setTopSpan(v){
  if(!fixed||flying||portMode||!Number.isFinite(v))return false
  setSpan(v)
  return true
 }
 function clipPhoto(){
  const p=photo.position
  if(clipLocalPhoto?.(p))return
  if(portMode){
   p.x=clamp(p.x,1940,2280);p.z=clamp(p.z,1480,1780)
   p.y=clamp(p.y,max(.24,ground(p.x,p.z)+.24),90)
   return
  }
  p.x=clamp(p.x,884,1604)
  const edge=shore(p.x),width=hypot(1,shoreSlope(p.x))
  p.z=clamp(p.z,edge-103*width,edge+39*width)
  p.y=clamp(p.y,max(.24,ground(p.x,p.z)+.24),max(31,ground(p.x,p.z)+.24))
 }
 function setPhoto(on){
  if(flying===Boolean(on))return
  if(on){
   const from=current()
   photoYaw=fixed?heading:yaw;photoTilt=fixed?elevation+.342*roomZoom:tilt
   if(fixed){
    const matchingDist=top.top/top.zoom/tan(photo.fov*PI/360)
    photo.position.copy(target).addScaledVector(back.set(sin(photoYaw)*cos(photoTilt),sin(photoTilt),cos(photoYaw)*cos(photoTilt)),matchingDist)
   }else photo.position.copy(from.position)
   clipPhoto()
  }
  flying=Boolean(on)
 }
 function pan(dx,dy){
  if(flying){photoYaw-=dx*.007;photoTilt=clamp(photoTilt+dy*.006,-1.48,1.48)}
  else if(!fixed){yaw-=dx*.007;tilt=clamp(tilt+dy*.006,-.65,1.48)}
 }
 function wheel(delta){
  if(flying)return
  if(fixed)setSpan(span()+delta*.008)
  else dist=clamp(dist+delta*.005,2.2,profile().distance)
 }
 function pinch(before,after){
  if(before<=0||after<=0)return
  if(flying){photo.position.y+=(after-before)*.025;clipPhoto()}
  else if(fixed)setSpan(span()*before/after)
  else dist=clamp(dist*before/after,2.2,profile().distance)
 }
 function movePhoto(x,z,y,dt,run){
  if(!flying)return
  const v=dt*(run?12:5)/max(1,hypot(x,z))
  photo.position.x+=v*(x*cos(photoYaw)+z*sin(photoYaw))
  photo.position.z+=v*(z*cos(photoYaw)-x*sin(photoYaw))
  photo.position.y+=dt*5*clamp(y,-1,1)
  clipPhoto()
 }
 function frame(p,dt,indoors,obstacles=[],floor=ground(p.x,p.z)){
  if(flying){
   const f=back.set(sin(photoYaw)*cos(photoTilt),sin(photoTilt),cos(photoYaw)*cos(photoTilt))
   photo.lookAt(aim.copy(photo.position).sub(f));photo.updateMatrixWorld();return photo
  }
  roomZoom+=(Number(Boolean(indoors))-roomZoom)*(1-exp(-dt*6))
  const roomScale=1+.56*roomZoom
  if(abs(top.zoom-roomScale)>.0001){top.zoom=roomScale;top.updateProjectionMatrix()}
  // The original bay mean is -1.52 and the deep follow cutoff -2.16;
  // here mean tide is 0, so its relative cutoff is -0.64.
  const floorY=fixed?max(portMode?floor:seabed(p.x,p.z),-.64):floor+(p.y-floor)*.38
  followY+=(floorY-followY)*(1-exp(-dt*12))
  if(fixed){
   target.set(p.x,followY+1.04,p.z)
   const pitch=elevation+.342*roomZoom
   top.position.copy(target).addScaledVector(back.set(sin(heading)*cos(pitch),sin(pitch),cos(heading)*cos(pitch)),32)
   top.lookAt(target);top.updateMatrixWorld();return top
  }
  const angle=max(-.08,tilt)+roomZoom*max(0,.52-tilt)
  target.set(p.x,followY+min(1.47,.85+dist*.1),p.z)
  let limit=dist+(min(4.5,dist)-dist)*roomZoom
  for(const [x,z,r,h,id] of obstacles){
   if(indoors&&indoors.base.id===id)continue
   const u=(x-p.x)*sin(yaw)+(z-p.z)*cos(yaw),v=(x-p.x)*cos(yaw)-(z-p.z)*sin(yaw)
   if(u>0&&u<limit*cos(angle)+r&&abs(v)<r&&target.y+u*tan(angle)<ground(x,z)+h){
    limit=min(limit,max(2.05,(u-sqrt(r*r-v*v)-.18)/max(.04,cos(angle))))
   }
  }
  orbit.position.copy(target).addScaledVector(back.set(sin(yaw)*cos(angle),sin(angle),cos(yaw)*cos(angle)),limit)
  orbit.position.y=max(orbit.position.y,.24,ground(orbit.position.x,orbit.position.z)+.25)
  target.y+=limit*tan(max(-.08,tilt)-tilt)*(1-roomZoom)
  orbit.lookAt(target);orbit.updateMatrixWorld();return orbit
 }
 return {resize,fixedMode,reset,setPhoto,pan,wheel,pinch,setTopSpan,movePhoto,frame,
  get camera(){return current()},get fixed(){return fixed},get photo(){return flying},
  get turn(){return -(flying?photoYaw:fixed?heading:yaw)},
  get width(){return span()},get topSpan(){return {value:span(),min:7,max:profile().span}},get distance(){return dist}}
}
