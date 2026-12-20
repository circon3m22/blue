import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {coastShader,surface} from './coast.js'
import * as T from 'three'

// Shared world-space cloud field and leaf motion. The depth pass follows
// the same displacement as the colour pass, including the cast shadows.
export function lighting(){
 const clock={value:0},paws={value:new T.Vector3()}
 function animate(shader){
   shader.uniforms.seconds=clock
   shader.vertexShader='uniform float seconds; attribute float flex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float phase=seconds*1.53+position.x*.82+position.z*.53;
     float gust=sin(phase)+.42*sin(phase*2.35+seconds*.67);
     transformed+=vec3(.132,.093,.055)*gust*flex;
   `)
 }
 function apply(material,vegetation=false){
   material.customProgramCacheKey=()=>vegetation?'palms':'island'
   material.onBeforeCompile=shader=>{
     if(vegetation)animate(shader)
     shader.uniforms.seconds=clock
     shader.vertexShader='varying vec3 islandPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       islandPoint=(modelMatrix*vec4(transformed,1.)).xyz;
       #include <project_vertex>
     `)
     shader.uniforms.paws=paws
     shader.fragmentShader=coastShader+'uniform vec3 paws; varying vec3 islandPoint; uniform float seconds;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 p=islandPoint.xz+islandPoint.y*vec2(.91,-.26)-seconds*vec2(.32,.08);
       float cloud=sin(p.x*.62+sin(p.y*.59))+.61*sin(p.y*.81+p.x*.18)+.21*cos(p.y*2.-p.x*1.2);
       float shade=smoothstep(.57,1.58,cloud);
       outgoingLight*=mix(vec3(1.055,1.02,1.),vec3(.63,.78,.94),shade);
       float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
       outgoingLight+=vec3(1.,.72,.35)*rim*.09*smoothstep(.2,.8,diffuseColor.g);
       vec3 delta=islandPoint-paws;
       float contact=exp(-dot(delta.xz,delta.xz)*7.-abs(delta.y)*3.2);
       outgoingLight*=1.-contact*vec3(.5,.53,.42);
       // Damp sand retains the last uprush as the water draws back.
       if(islandPoint.y<-.78){
         float wash=swell(islandPoint.xz,seconds,islandPoint.y);
         float wet=1.-smoothstep(max(-1.22,wash),max(-1.22,wash)+.19,islandPoint.y);
         float film=1.-smoothstep(wash,wash+.24,islandPoint.y);
         outgoingLight*=mix(vec3(1.),vec3(.59,.61,.63),wet);
         outgoingLight+=vec3(.14,.125,.11)*film*rim;
       }
       #include <opaque_fragment>
     `)
   }
   return material
 }
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 depth.onBeforeCompile=animate
 return {clock,apply,depth,paws}
}

// Bake elliptical waterline distances once, independently of screen size.
function reefField(stones){
 const size=512,unit=72/size,data=new Uint8Array(size*size).fill(255)
 for(const {position:p,scale:s} of stones){
   const u=(p.x+36)/unit,v=(p.z+36)/unit
   const span=Math.ceil((Math.max(s.x,s.z)+1.2)/unit)
   for(let j=Math.max(0,Math.floor(v-span));j<Math.min(size,v+span);j++){
     for(let i=Math.max(0,Math.floor(u-span));i<Math.min(size,u+span);i++){
       const r=Math.hypot((i+.5-u)/s.x,(j+.5-v)/s.z)*unit
       const distance=(r-.87)*Math.min(s.x,s.z)
       data[i+j*size]=Math.min(data[i+j*size],Math.max(0,Math.round(distance*215)))
     }
   }
 }
 const tex=new T.DataTexture(data,size,size,T.RedFormat)
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}

export function ocean(stones){
 const impacts=Array.from({length:4},()=>new T.Vector4(0,0,-10,0))
 const rings=Array.from({length:10},()=>new T.Vector4(0,0,-10,0))
 // Render reflected geometry with an oblique clip plane at mean tide.
 const shader={uniforms:{textureMatrix:{value:null},tDiffuse:{value:null},color:{value:null},
    seafloor:{value:null},frame:{value:new T.Vector2()},
    t:{value:0},reefs:{value:null},impacts:{value:null},rings:{value:null}},
 vertexShader:`
 uniform float t;varying vec3 p;varying float bed;varying vec4 mirror;varying vec3 slope;
 uniform mat4 textureMatrix;
 uniform vec4 impacts[4];
 ${coastShader}
 void main(){
   mirror=textureMatrix*vec4(position,1.);
   p=(modelMatrix*vec4(position,1.)).xyz;
   bed=terrain(p.xz);
   float farSea=1.-smoothstep(36.,61.,length(p.xz));
   p.y=mix(-1.52,swell(p.xz,t,bed),farSea);
   slope=vec3(p.y-mix(-1.52,swell(p.xz+vec2(.055,0.),t,bed),farSea),.055,
              p.y-mix(-1.52,swell(p.xz+vec2(0.,.055),t,bed),farSea));
   for(int i=0;i<4;i++){
     vec4 hit=impacts[i];float age=t-hit.z;
     if(age<1.6){
       vec2 delta=p.xz-hit.xy;
       float r=length(delta),u=r-age*4.4;
       float amp=hit.w*(1.-age/1.6)*exp(-2.6*u*u);
       p.y+=amp;
       slope.xz+=.055*5.2*u*amp*delta/max(.05,r);
     }
   }
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 uniform float t;varying vec3 p;varying float bed;varying vec4 mirror;varying vec3 slope;uniform sampler2D reefs;
 uniform sampler2D seafloor,tDiffuse;
 uniform vec2 frame;
 uniform vec4 impacts[4],rings[10];
 float hash(vec2 p){
   vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
   v+=dot(v,v.yzx+19.19);
   return fract((v.x+v.y)*v.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
 }
 float ripple(vec2 q){
   return .38*sin(q.x*1.7+t+sin(q.y*3.))+.55*sin(q.y*3.5-t*1.6+cos(q.x*.74))+
     .2*sin(q.y*9.+q.x*3.+t*2.)+.07*sin(q.y*19.-q.x*7.+t*3.);
 }
 void main(){
   vec2 q=p.xz;
   float h=ripple(q),depth=max(0.,p.y-bed);
   float dist=length(q-cameraPosition.xz);
   vec3 norm=normalize(slope);
   vec3 N=normalize(norm+vec3(h-ripple(q+vec2(.055,0.)),0.,h-ripple(q+vec2(0.,.055)))*.59);
   vec3 V=normalize(cameraPosition-p);
   vec3 R=reflect(-V,N);
   float nv=clamp(dot(N,V),.0,1.);
   float fresnel=.058+.78*pow(1.-nv,4.);
   vec2 shift=(mat3(viewMatrix)*vec3(N.x,0.,N.z)).xy;
   vec2 uv=gl_FragCoord.xy/frame;
   vec3 under=texture2D(seafloor,clamp(uv-shift*.038*smoothstep(0.,1.,depth),.002,.998)).rgb;
   vec3 reflectColor=texture2D(tDiffuse,clamp(mirror.xy/mirror.w+shift*.073,.002,.998)).rgb;
   // Refraction through a tinted water column. Red light fades out first.
   float travel=depth/max(.46,nv);
   vec3 trans=exp(-travel*vec3(1.94,.72,.47));
   vec3 tint=mix(vec3(.016,.54,.49),vec3(.007,.086,.206),smoothstep(.7,5.6,travel));
   vec3 c=mix(tint,under*vec3(.98,1.11,1.17),trans);
   vec2 flow=q+vec2(.13*t,.38*t)+vec2(.18*sin(q.y*2.7+t),.16*sin(q.x*1.86-t));
   float lattice=noise(flow*2.8+vec2(.32*t,-.45*t))+.55*noise(flow*5.2+.22*t);
   float glint=1.-smoothstep(.008,.113,abs(lattice-.79));
   c+=vec3(.23,.27,.15)*glint*exp(-travel*.92)*smoothstep(0.,.2,depth);
   c*=.93+.33*norm.z+.26*(p.y+1.52)+.082*h;
   c=mix(c,reflectColor,fresnel);
   float gleam=max(0.,dot(R,normalize(vec3(-.32,.095,1.))));
   c+=vec3(1.,.74,.35)*(.44*pow(gleam,24.)+1.6*pow(gleam,210.));
   float gap=texture2D(reefs,q/72.+.5).r;
   float lace=noise(flow*4.8+.41*t)+.42*noise(flow*11.-.27*t);
   float breaker=gap-.15*h-.075*sin(4.*t+q.x+q.y);
   c*=mix(vec3(.39,.66,.72),vec3(1.),smoothstep(.0,.62,gap));
   // Advect streaks toward shore; break the leading edge into foam islands.
   float rush=smoothstep(-1.82,-1.15,p.y);
   vec2 trail=vec2(q.x*1.6,q.y*.84+t*1.24+.32*sin(q.x*2.7+t))+.16*h;
   float filaments=noise(trail*1.6)+.32*noise(trail*4.1);
   float edge=depth+.076*h+.12*(filaments-.61);
   float surf=.88*(1.-smoothstep(.009,.042+.067*lace,edge));
   float sheet=1.-smoothstep(.08,.38+.38*rush,edge);
   surf+=sheet*(.12+.64*smoothstep(.55,.95,filaments))*smoothstep(.3,.89,lace);
   surf+=.43*(1.-smoothstep(.018,.087,abs(edge-.22)))*smoothstep(.42,.91,lace);
   surf+=1.-smoothstep(.06,.38*lace+.09,breaker);
   float crest=p.y+1.52+.1*h+.21*length(norm.xz);
   float curl=smoothstep(.37,.63,crest)*(1.-.91*smoothstep(1.7,4.7,depth));
   surf+=smoothstep(.33,.86,depth)*curl*(.26+.73*smoothstep(.34,.91,lace));
   c+=vec3(.03,.12,.08)*smoothstep(.04,.48,crest);
   for(int i=0;i<4;i++){
     vec4 hit=impacts[i];float age=t-hit.z;
     if(age<2.8){
       float d=distance(q,hit.xy)+.21*h;
       float foam=(1.-smoothstep(.11,.61,abs(d-4.4*age)))+.94*(1.-smoothstep(1.,2.8,d))*lace;
       surf+=foam*(1.-age/2.8)*1.45;
     }
   }
   for(int i=0;i<10;i++){
     vec4 ring=rings[i];float age=t-ring.z;
     if(age<1.3){
       float d=distance(q,ring.xy)-(.2+age*1.4)*ring.w;
       surf+=(1.-smoothstep(.03,.145,abs(d+.055*h)))*(1.-age/1.3);
     }
   }
   c=mix(c,vec3(.76,.97,.91),clamp(surf,0.,1.));
   c=mix(c,vec3(1.,.55,.37),smoothstep(28.,71.,dist));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`}
 // Keep quarter-metre spacing near swimmers and stretch only the horizon.
 const geo=new T.PlaneGeometry(88,88,352,352)
 const stretch=x=>x+Math.sign(x)*Math.max(0,Math.abs(x)-36)**2*1.45
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++)p.setXYZ(i,stretch(p.getX(i)),stretch(p.getY(i)),0)
 const sea=new Reflector(geo,{shader,textureWidth:448,textureHeight:304,multisample:0})
 sea.rotation.x=-Math.PI/2;sea.position.y=-1.52
 const {material}=sea,u=material.uniforms
 material.transparent=true;material.blending=T.NoBlending
 sea.renderOrder=10
 u.impacts.value=impacts;u.rings.value=rings;u.reefs.value=reefField(stones)
 // Reflector uses a perspective-only formula for its near clip plane.
 // For a parallel view unproject the opposite corner of the actual frustum.
 const mirror=new T.OrthographicCamera(),eye=new T.Vector3(),clip=new T.Plane()
 const plane=new T.Vector4(),q=new T.Vector4()
 function parallelReflection(renderer,scene,camera,target){
   mirror.copy(camera)
   mirror.position.y=2*sea.position.y-camera.position.y
   camera.getWorldDirection(eye);eye.y*=-1
   mirror.up.setFromMatrixColumn(camera.matrixWorld,1)
   mirror.up.set(-mirror.up.x,mirror.up.y,-mirror.up.z)
   mirror.lookAt(eye.add(mirror.position))
   mirror.updateMatrixWorld()
   const p=mirror.projectionMatrix
   u.textureMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
     .multiply(p).multiply(mirror.matrixWorldInverse).multiply(sea.matrixWorld)
   clip.normal.set(0,1,0);clip.constant=-sea.position.y
   clip.applyMatrix4(mirror.matrixWorldInverse)
   plane.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant)
   q.set(Math.sign(plane.x),Math.sign(plane.y),1,1).applyMatrix4(mirror.projectionMatrixInverse.copy(p).invert())
   plane.multiplyScalar(2/plane.dot(q))
   p.elements[2]=plane.x;p.elements[6]=plane.y;p.elements[10]=plane.z;p.elements[14]=plane.w-1
   mirror.projectionMatrixInverse.copy(p).invert()
   const shadows=renderer.shadowMap.autoUpdate
   sea.visible=false;renderer.shadowMap.autoUpdate=false
   renderer.setRenderTarget(sea.getRenderTarget())
   renderer.render(scene,mirror)
   renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=shadows;sea.visible=true
 }
 const reflect=sea.onBeforeRender
 sea.onBeforeRender=function(renderer,scene,camera){
   const target=renderer.getRenderTarget()
   if(!target||scene.overrideMaterial)return
   if(u.frame.value.x!==target.width||u.frame.value.y!==target.height){
     u.seafloor.value?.dispose()
     u.seafloor.value=new T.FramebufferTexture(target.width,target.height)
     u.seafloor.value.magFilter=u.seafloor.value.minFilter=T.LinearFilter
     u.frame.value.set(target.width,target.height)
   }
   renderer.copyFramebufferToTexture(u.seafloor.value)
   if(camera.isOrthographicCamera)parallelReflection(renderer,scene,camera,target)
   else reflect.call(this,renderer,scene,camera)
 }
 let next=0,blast=0
 sea.blast=(p,t)=>impacts[blast++%impacts.length].set(p.x,p.z,t,.49)
 sea.reset=()=>{for(const r of [...rings,...impacts])r.z=-10}
 sea.surface=(x,z,t,ground)=>{
   let y=surface(x,z,t,ground)
   for(const hit of impacts){
     const age=t-hit.z
     if(age<1.6){
       const u=Math.hypot(x-hit.x,z-hit.y)-4.4*age
       y+=hit.w*(1-age/1.6)*Math.exp(-2.6*u*u)
     }
   }
   return y
 }
 sea.wake=(point,size=1)=>rings[next++%rings.length].set(point.x,point.z,material.uniforms.t.value,size)
 return sea
}
