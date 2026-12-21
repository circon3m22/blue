import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {waterDetail,waterGLSL} from './water-detail.js'
import {coastShader,surface,height} from './coast.js'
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
     shader.uniforms.waterDetail={value:waterDetail()}
     shader.fragmentShader=waterGLSL+coastShader+'uniform vec3 paws; varying vec3 islandPoint; uniform float seconds;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 p=islandPoint.xz+islandPoint.y*vec2(.91,-.26)-seconds*vec2(.32,.08);
       float cloud=sin(p.x*.62+sin(p.y*.59))+.61*sin(p.y*.81+p.x*.18)+.21*cos(p.y*2.-p.x*1.2);
       float shade=smoothstep(.57,1.58,cloud);
       outgoingLight*=mix(vec3(1.055,1.02,1.),vec3(.50,.62,.86),shade);
       float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
       outgoingLight+=vec3(1.,.72,.35)*rim*.09*smoothstep(.2,.8,diffuseColor.g);
       vec3 delta=islandPoint-paws;
       float contact=exp(-dot(delta.xz,delta.xz)*7.-abs(delta.y)*3.2);
       outgoingLight*=1.-contact*vec3(.5,.53,.42);
       // Damp sand retains the last uprush as the water draws back.
       if(islandPoint.y<-.42){
         vec4 grain=texture2D(waterDetail,islandPoint.xz*.25+islandPoint.y*.094);
         float strata=fract(5.*islandPoint.y+.6*islandPoint.x+.11*grain.x);
         float stone=1.-smoothstep(.13,.4,diffuseColor.g);
         outgoingLight*=1.+.14*(grain.a-.5)+stone*(.24*(grain.g-.5)-.26*step(.81,strata));
         outgoingLight+=vec3(.097,.058,.043)*stone*step(.79,grain.a);

         float wash=swell(islandPoint.xz,seconds,islandPoint.y);
         float wet=1.-smoothstep(max(-1.22,wash),max(-1.22,wash)+.19,islandPoint.y);
         float film=1.-smoothstep(wash,wash+.24,islandPoint.y);
         outgoingLight*=mix(vec3(1.),vec3(.59,.61,.63),wet);
         vec3 R=reflect(-waterView(islandPoint),vec3(.0,1.,.0));
         float path=sunPath(R,normalize(vec3(-.32,.095,1.)),20.);
         outgoingLight+=vec3(.24,.114,.065)*film*(.36+rim+path*2.);
         outgoingLight+=vec3(.05,.074,.102)*wet*grain.r;
         outgoingLight+=vec3(.35,.25,.13)*step(.89,grain.b)*film;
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
    waterDetail:{value:null},seafloor:{value:null},frame:{value:new T.Vector2()},
    t:{value:0},reefs:{value:null},impacts:{value:null},rings:{value:null}},
 vertexShader:`
 uniform float t;varying vec3 p;varying float bed;varying vec4 mirror;varying vec3 slope;
 uniform mat4 textureMatrix;attribute vec3 floorSamples;
 uniform vec4 impacts[4];
 ${coastShader}
 void main(){
   mirror=textureMatrix*vec4(position,1.);
   p=(modelMatrix*vec4(position,1.)).xyz;
   bed=floorSamples.x;
   float farSea=1.-smoothstep(36.,61.,length(p.xz));
   p.y=mix(-1.52,swell(p.xz,t,bed),farSea);
   slope=vec3(p.y-mix(-1.52,swell(p.xz+vec2(.055,0.),t,floorSamples.y),farSea),.055,
              p.y-mix(-1.52,swell(p.xz+vec2(0.,.055),t,floorSamples.z),farSea));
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
 ${waterGLSL}
 void main(){
   vec2 q=p.xz;
   float depth=max(0.,p.y-bed);
   vec3 V=waterView(p);
   float dist=isOrthographic?0.:distance(cameraPosition,p);
   float nearField=1.-smoothstep(13.,47.,dist);
   float wave=p.y+1.52;
   vec3 swellN=normalize(slope);
   vec4 ripples=facets(q+.18*swellN.xz,t);
   vec2 fine=ripples.rg;
   float gap=texture2D(reefs,q/72.+.5).r;
   float rock=(1.-smoothstep(.0,.84,gap))*step(max(abs(q.x),abs(q.y)),36.);
   // Disturb the normal first, so that the sun, mirror image and
   // transmitted light all respond to the same wake.
   float churn=.0;
   vec2 displacement=vec2(0.);
   for(int i=0;i<10;i++){
     vec4 ring=rings[i];float age=t-ring.z;
     if(age<1.3){
       vec2 delta=q-ring.xy;
       float r=length(delta);
       float d=r-(.15+age*1.38)*ring.w+.08*fine.x;
       float energy=(1.-age/1.3)*exp(-23.*d*d);
       displacement+=delta/max(.054,r)*sin(24.*d)*energy*.23;
       churn+=energy*smoothstep(.22,.88,ripples.b+.38*fine.y)*.57;
     }
   }
   vec3 N=normalize(swellN+vec3(fine.x,0.,fine.y)*(.24+.27*rock)*nearField+
      vec3(displacement.x,0.,displacement.y));
   float nv=clamp(dot(N,V),0.,1.);
   vec3 R=reflect(-V,N);
   vec2 shift=(mat3(viewMatrix)*vec3(N.x,0.,N.z)).xy;
   vec2 uv=gl_FragCoord.xy/frame;
   float travel=min(11.,depth/max(.54,nv));
   vec2 refractUV=uv-shift*.045*smoothstep(.0,1.8,depth);
   vec3 under=texture2D(seafloor,clamp(refractUV,.002,.998)).rgb;
   vec2 refUV=mirror.xy/mirror.w+shift*(.036+.046*nv);
   vec3 reflected=texture2D(tDiffuse,clamp(refUV,.002,.998)).rgb;
   // A changing sand pattern focuses light at the bed. The surface
   // moves faster than these bright seams projected onto the bottom.
   vec2 bottom=q+travel*vec2(.21,-.073)+.22*swellN.xz;
   bottom+=.13*vec2(sin(q.y*3.+t),sin(q.x*3.3-t));
   vec4 caustic=texture2D(waterDetail,bottom*.09+.023*fine+.011*vec2(t,-t));
   float focus=1.-smoothstep(.015,.16,caustic.b);
   float dune=sin(14.*bottom.y+3.*caustic.a+bottom.x*7.+sin(bottom.x*4.));
   under*=.93+.07*dune+.16*(caustic.a-.5);
   under+=vec3(.86,1.,.72)*focus*(.058+.42*caustic.a)*smoothstep(.02,.43,travel);
   vec3 trans=exp(-travel*vec3(1.92,.74,.56));
   vec3 scatter=mix(vec3(.016,.44,.397),vec3(.002,.059,.148),smoothstep(.34,5.75,travel));
   float thickness=smoothstep(.05,.61,wave+.07*fine.x);
   float face=dot(swellN.xz,vec2(-.76,.64));
   scatter*=.86+face*.63+.26*wave+.19*(ripples.b-.5);
   scatter+=vec3(.016,.24,.135)*thickness;
   vec3 c=mix(scatter,under*vec3(.93,1.05,1.08),trans);
   c*=mix(vec3(1.),vec3(.31,.53,.63),rock);
   // The reflected sky is cooler overhead and peach at grazing angles.
   vec3 sky=mix(vec3(.97,.55,.37),vec3(.145,.53,.92),smoothstep(.0,.55,R.y));
   float F=.022+.955*pow(1.-nv,5.);
   c=mix(c,mix(reflected,sky,.18),F+.075*nearField);
   vec3 sun=normalize(vec3(-.32,.095,1.));
   float glitter=sunPath(R,sun,310.);
   float sunband=sunPath(R,sun,31.);
   // A narrow broken ribbon of reflected sunlight reaches the shore.
   float beam=exp(-38.*pow(abs(dot(R.xz,vec2(.9524,.3048))),2.));
   float spark=smoothstep(.72,.93,ripples.b+.29*fine.y);
   c+=vec3(.93,.51,.22)*beam*spark*(1.-smoothstep(.1,.77,V.y));
   float fleck=sunPath(R,normalize(vec3(-.53,.62,-.6)),195.);
   c+=vec3(1.,.69,.34)*(.36*sunband+1.61*glitter);
   c+=vec3(.86,.95,1.)*fleck*.55*nearField;
   // Wind and wave transport. An incoming sheet curls around the reefs.
   vec2 radial=normalize(vec2(.706*q.x,q.y-8.)+vec2(.0001));
   vec2 front=mix(vec2(.0,1.),radial,smoothstep(3.,13.,q.y));
   vec2 flow=q+.34*swellN.xz+.186*fine;
   vec4 foam=texture2D(waterDetail,flow*.165+vec2(.028,.115)*t);
   vec4 spray=texture2D(waterDetail,flow*.38+vec2(-.043,.156)*t);
   float lace=(1.-smoothstep(.025,.25,foam.b))*(.44+.56*spray.a);
   float cells=1.-smoothstep(.008,.127,spray.b);
   float flecks=.38*foam.a+.23*spray.a+.27*lace+.18*cells;
   float edge=depth+.19*(foam.a-.5)+.086*fine.x;
   float lip=1.-smoothstep(.018,.056+.09*spray.a,edge);
   float sheet=1.-smoothstep(.01,.43+.21*thickness,edge);
   float breaker=smoothstep(.17,.57,wave+.18*dot(-swellN.xz,front)+.15*(foam.a-.5));
   breaker*=1.-smoothstep(1.15,3.8,depth);
   float bounce=smoothstep(-.28,.53,wave+.16*ripples.a);
   float collar=1.-smoothstep(.0,.17+.43*bounce,gap+.14*(foam.a-.5));
   float froth=churn+sheet*.48+breaker*.73+collar*(.61+.47*bounce);
   for(int i=0;i<4;i++){
     vec4 hit=impacts[i];float age=t-hit.z;
     if(age<2.8){
       float d=distance(q,hit.xy)+.21*fine.y;
       float wake=(1.-smoothstep(.11,.61,abs(d-4.4*age)))+.94*(1.-smoothstep(1.,2.8,d))*foam.a;
       froth+=wake*(1.-age/2.8)*1.45;
     }
   }
   float coverage=smoothstep(.48,.97,flecks+.52*froth)*min(1.,froth*2.6);
   float whites=clamp(coverage+.81*lip+.23*lace*min(froth,1.),0.,1.);
   vec3 salt=mix(vec3(.34,.61,.695),vec3(.92,.995,.942),smoothstep(.25,.86,flecks+.17*lip+.09*wave));
   c=mix(c,salt,whites);
   c+=vec3(1.,.945,.61)*sparkle(q,t)*nearField*smoothstep(.01,.35,depth)*(.58+thickness);
   c=mix(c,vec3(1.,.427,.228),smoothstep(32.,96.,dist));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`}
 // Keep quarter-metre spacing near swimmers and stretch only the horizon.
 const geo=new T.PlaneGeometry(88,88,352,352)
 const stretch=x=>x+Math.sign(x)*Math.max(0,Math.abs(x)-36)**2*1.45
 const p=geo.attributes.position
 // Sample the fixed bottom once, including the two neighbours used
 // for the wave normal. This also accounts for the sloping beach.
 const floor=new T.BufferAttribute(new Float32Array(p.count*3),3)
 for(let i=0;i<p.count;i++){
   const x=stretch(p.getX(i)),z=-stretch(p.getY(i))
   p.setXYZ(i,x,-z,0)
   floor.setXYZ(i,height(x,z),height(x+.055,z),height(x,z+.055))
 }
 geo.setAttribute('floorSamples',floor)
 const sea=new Reflector(geo,{shader,textureWidth:448,textureHeight:304,multisample:0})
 sea.updateWindow=oceanWindow(geo,352)
 sea.rotation.x=-Math.PI/2;sea.position.y=-1.52
 const {material}=sea,u=material.uniforms
 material.transparent=true;material.blending=T.NoBlending
 sea.renderOrder=10
 u.waterDetail.value=waterDetail();u.impacts.value=impacts;u.rings.value=rings;u.reefs.value=reefField(stones)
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
// The sea is one indexed grid. In the fixed view, submit only the patch
// underneath the four screen corners, padded for foam and displaced waves.
// Snap the rectangle to 2 m so a walk rarely requires an index upload.
export function oceanWindow(geometry,segments){
 const full=geometry.index,src=full.array,side=segments/2
 const indices=new T.BufferAttribute(new Uint32Array(src.length),1).setUsage(T.DynamicDrawUsage)
 const ray=new T.Vector3(),v=new T.Vector3()
 let last=''
 return camera=>{
   if(!camera.isOrthographicCamera){
     if(last){geometry.setIndex(full);geometry.setDrawRange(0,src.length);last=''}
     return
   }
   camera.getWorldDirection(ray)
   let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
   for(const a of [-1,1])for(const b of [-1,1]){
     v.set(a,b,0).unproject(camera)
     v.addScaledVector(ray,(-1.52-v.y)/ray.y)
     x0=Math.min(x0,v.x);x1=Math.max(x1,v.x)
     z0=Math.min(z0,v.z);z1=Math.max(z1,v.z)
   }
   const lo=n=>n< -34?0:Math.min(segments-8,side+8*Math.floor((n-2)/2))
   const hi=n=>n>34?segments:Math.max(8,side+8*Math.ceil((n+2)/2))
   const l=lo(x0),r=hi(x1),top=lo(z0),bottom=hi(z1)
   const key=[l,r,top,bottom].join()
   if(key===last)return
   last=key
   let count=0
   for(let j=top;j<bottom;j++){
     indices.array.set(src.subarray((j*segments+l)*6,(j*segments+r)*6),count)
     count+=(r-l)*6
   }
   indices.clearUpdateRanges();indices.addUpdateRange(0,count);indices.needsUpdate=true
   geometry.setIndex(indices);geometry.setDrawRange(0,count)
 }
}
