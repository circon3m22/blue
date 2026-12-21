import {OrthographicCamera,Vector3} from 'three'

export function topCamera(){
 const camera=new OrthographicCamera(-1,1,1,-1,.06,160)
 camera.fixedView=true
 return camera
}
export function frameTop(camera,height,aspect){
 const h=height*.5
 if(camera.top===h&&camera.aspect===aspect)return
 Object.assign(camera,{top:h,bottom:-h,left:-h*aspect,right:h*aspect,aspect})
 camera.updateProjectionMatrix()
}

// Align the light's view plane to whole shadow texels. Moving the focus then
// leaves the shadow pattern on static branches fixed in world coordinates.
export function followSun(light,direction){
 const z=direction.clone().normalize(),x=new Vector3(z.z,0,-z.x).normalize()
 const y=new Vector3().crossVectors(z,x)
 const {camera,mapSize}=light.shadow,unit=(camera.right-camera.left)/mapSize.x
 return focus=>{
   const p=light.target.position.copy(focus)
   for(const axis of [x,y]){
     const v=axis.dot(p)
     p.addScaledVector(axis,Math.round(v/unit)*unit-v)
   }
   light.target.updateMatrixWorld()
   light.position.copy(p).add(direction)
 }
}

// Scale the visible span, leaving landscape framing and the user's zoom intact.
export function portraitScale(aspect){
 return 1+.17*Math.min(1,Math.max(0,(1-aspect)/.46))
}
