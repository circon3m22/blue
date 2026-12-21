import {SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {waterDetail,waterGLSL} from '../water-detail.js'
import {shore,shoreSlope,across,southSurfGLSL,wave} from './shore.js'

const {sqrt,hypot}=Math
// Adapt the prototype ocean to one curved inlet. The bottom height is
// the same terrain sample used by wading, wet sand and the paw prints.
export function surf(scene,bedAt){
 const time={value:0},texture=waterDetail(),rings=Array.from({length:10},()=>new T.Vector4(0,0,-1e6,0))
 // Four blast envelopes distinct from the short paw/footprint wake rings.
 // These samples reproduce the prototype's expanding impact in world metres.
 const impacts=Array.from({length:4},()=>new T.Vector4(0,0,-1e6,0)),hasImpact={value:0}
 let blastIndex=0,lastBlast=-Infinity
 const size=new T.Vector2(),frame={value:new T.Vector2(1,1)},detail={value:0},copyIsDisplay={value:1}
 const reflector=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:448,textureHeight:304,multisample:0})
 reflector.rotation.x=-Math.PI/2;reflector.updateMatrixWorld()
 const mirror=reflector.material.uniforms
 const seafloor={value:texture}
 const mirrorCam=new T.OrthographicCamera(),eye=new T.Vector3(),clip=new T.Plane()
 const plane=new T.Vector4(),q=new T.Vector4()
 const mat=new T.ShaderMaterial({
  uniforms:{time,waterDetail:{value:texture},rings:{value:rings},impacts:{value:impacts},hasImpact,seafloor,frame,detail,copyIsDisplay,
    mirrorMap:mirror.tDiffuse,textureMatrix:mirror.textureMatrix},
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
    uniform float time,hasImpact;
    uniform vec4 impacts[4];
    uniform mat4 textureMatrix;
    attribute vec3 floorSamples,coastSamples;
    varying vec3 wp,slope;
    varying float bed,margin;
    varying vec4 mirrorCoord;
    ${southSurfGLSL}
    void main(){
      vec3 p=position;
      bed=floorSamples.x; margin=coastSamples.x;
      mirrorCoord=textureMatrix*vec4(p.x,-p.z,0.,1.);
      p.y=beachWave(p.x,margin,time,bed);
      slope=vec3(p.y-beachWave(p.x+.055,coastSamples.y,time,floorSamples.y),.055,
                 p.y-beachWave(p.x,coastSamples.z,time,floorSamples.z));
      if(hasImpact>.0) for(int i=0;i<4;i++){
        vec4 hit=impacts[i];float age=time-hit.z;
        if(age>=.0&&age<1.6){
          vec2 delta=p.xz-hit.xy;
          float r=length(delta),u=r-age*4.4;
          float amp=hit.w*(1.-age/1.6)*exp(-2.6*u*u);
          p.y+=amp;
          slope.xz+=.055*5.2*u*amp*delta/max(.05,r);
        }
      }
      wp=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    uniform float time,detail,copyIsDisplay,hasImpact;
    uniform vec4 rings[10],impacts[4];
    uniform sampler2D seafloor,mirrorMap;
    uniform vec2 frame;
    varying vec3 wp,slope;
    varying float bed,margin;
    varying vec4 mirrorCoord;
    ${waterGLSL}
    ${southSurfGLSL}
    void main(){
      vec2 q=wp.xz;
      float cut=beachExtent(q.x)*(1.-smoothstep(45.,85.,margin));
      float depth=wp.y-bed;
      if(depth<0.001||cut<.002) discard;
      vec3 V=waterView(wp),swellN=normalize(slope);
      float nearField=1.-smoothstep(13.,47.,distance(cameraPosition,wp));
      vec4 ripples=facets(q+.18*swellN.xz,time);
      vec2 fine=ripples.rg;
      float churn=.0;
      vec2 displacement=vec2(0.);
      if(nearField>.0) for(int i=0;i<10;i++){
        vec4 ring=rings[i];float age=time-ring.z;
        if(age>=.0&&age<1.3){
          vec2 delta=q-ring.xy;
          float r=length(delta);
          float d=r-(.15+age*1.38)*ring.w+.08*fine.x;
          float energy=(1.-age/1.3)*exp(-23.*d*d);
          displacement+=delta/max(.054,r)*sin(24.*d)*energy*.23;
          churn+=energy*smoothstep(.22,.88,ripples.b+.38*fine.y)*.57;
        }
      }
      vec3 N=normalize(swellN+vec3(fine.x,0.,fine.y)*.24*nearField+
         vec3(displacement.x,0.,displacement.y));
      float nv=clamp(dot(N,V),0.,1.);
      vec3 R=reflect(-V,N);
      float travel=min(11.,depth/max(.54,nv));
      vec3 under=vec3(.93,.73,.47);
      vec3 sky=mix(vec3(.97,.55,.37),vec3(.145,.53,.92),smoothstep(.0,.55,R.y));
      vec3 reflected=sky;
      if(detail>.0&&nearField>.0){
        vec2 shift=(mat3(viewMatrix)*vec3(N.x,0.,N.z)).xy;
        vec2 uv=gl_FragCoord.xy/frame-shift*.045*smoothstep(.0,1.8,depth);
        // This is a linear texture copy of the active framebuffer. Undo
        // the display conversion for the default sRGB drawing buffer.
        vec4 sampleColor=texture2D(seafloor,clamp(uv,.002,.998));
        if(copyIsDisplay>.5)sampleColor=sRGBTransferEOTF(sampleColor);
        under=mix(under,sampleColor.rgb,nearField);
        vec2 refUV=mirrorCoord.xy/mirrorCoord.w+shift*(.036+.046*nv);
        reflected=mix(sky,texture2D(mirrorMap,clamp(refUV,.002,.998)).rgb,nearField);
      }
      vec2 bottom=q+travel*vec2(.21,-.073)+.22*swellN.xz;
      bottom+=.13*vec2(sin(q.y*3.+time),sin(q.x*3.3-time));
      vec4 caustic=texture2D(waterDetail,bottom*.09+.023*fine+.011*vec2(time,-time));
      float focus=1.-smoothstep(.015,.16,caustic.b);
      float dune=sin(14.*bottom.y+3.*caustic.a+bottom.x*7.+sin(bottom.x*4.));
      under*=.93+.07*dune+.16*(caustic.a-.5);
      under+=vec3(.86,1.,.72)*focus*(.058+.42*caustic.a)*smoothstep(.02,.43,travel);
      vec3 trans=exp(-travel*vec3(1.92,.74,.56));
      vec3 scatter=mix(vec3(.016,.44,.397),vec3(.002,.059,.148),smoothstep(.34,5.75,travel));
      float wave=wp.y;
      float thickness=smoothstep(.05,.61,wave+.07*fine.x);
      float face=dot(swellN.xz,vec2(-.76,.64));
      scatter*=.86+face*.63+.26*wave+.19*(ripples.b-.5);
      scatter+=vec3(.016,.24,.135)*thickness;
      vec3 c=mix(scatter,under*vec3(.93,1.05,1.08),trans);
      float F=.022+.955*pow(1.-nv,5.);
      c=mix(c,mix(reflected,sky,.18),F+.075*nearField);
      vec3 sun=normalize(vec3(-.32,.095,1.));
      float glitter=sunPath(R,sun,310.),sunband=sunPath(R,sun,31.);
      float beam=exp(-38.*pow(abs(dot(R.xz,vec2(.9524,.3048))),2.));
      float spark=smoothstep(.72,.93,ripples.b+.29*fine.y);
      c+=vec3(.93,.51,.22)*beam*spark*(1.-smoothstep(.1,.77,V.y));
      float fleck=sunPath(R,normalize(vec3(-.53,.62,-.6)),195.);
      c+=vec3(1.,.69,.34)*(.36*sunband+1.61*glitter);
      c+=vec3(.86,.95,1.)*fleck*.55*nearField;
      vec2 front=normalize(vec2(-beachSlope(q.x),1.));
      vec2 flow=q+.34*swellN.xz+.186*fine;
      vec4 foam=texture2D(waterDetail,flow*.165+vec2(.028,.115)*time);
      vec4 spray=texture2D(waterDetail,flow*.38+vec2(-.043,.156)*time);
      float lace=(1.-smoothstep(.025,.25,foam.b))*(.44+.56*spray.a);
      float cells=1.-smoothstep(.008,.127,spray.b);
      float flecks=.38*foam.a+.23*spray.a+.27*lace+.18*cells;
      float edge=depth+.19*(foam.a-.5)+.086*fine.x;
      float lip=1.-smoothstep(.018,.056+.09*spray.a,edge);
      float sheet=1.-smoothstep(.01,.43+.21*thickness,edge);
      float breaker=smoothstep(.17,.57,wave+.18*dot(-swellN.xz,front)+.15*(foam.a-.5));
      breaker*=1.-smoothstep(1.15,3.8,depth);
      float froth=churn+sheet*.48+breaker*.73;
      if(hasImpact>.0) for(int i=0;i<4;i++){
        vec4 hit=impacts[i];float age=time-hit.z;
        if(age>=.0&&age<2.8){
          float d=distance(q,hit.xy)+.21*fine.y;
          float wake=(1.-smoothstep(.11,.61,abs(d-4.4*age)))+.94*(1.-smoothstep(1.,2.8,d))*foam.a;
          froth+=wake*(1.-age/2.8)*1.45;
        }
      }
      float coverage=smoothstep(.48,.97,flecks+.52*froth)*min(1.,froth*2.6);
      float whites=clamp(coverage+.81*lip+.23*lace*min(froth,1.),0.,1.);
      vec3 salt=mix(vec3(.34,.61,.695),vec3(.92,.995,.942),smoothstep(.25,.86,flecks+.17*lip+.09*wave));
      c=mix(c,salt,whites);
      c+=vec3(1.,.945,.61)*sparkle(q,time)*nearField*smoothstep(.01,.35,depth)*(.58+thickness);
      c=mix(c,vec3(.005,.044,.105),smoothstep(13.,50.,depth));
      gl_FragColor=vec4(c,cut);
      #include <colorspace_fragment>
    }`
 })
 mat.forceSinglePass=true
 const surfaceMeshes=new T.Group(),strips=[]
 scene.add(surfaceMeshes)
 let captured=false,capture=false,ringIndex=0
 const frameCopies=[null,null]

 // Three's Reflector uses a perspective-only clipping formula. The original
 // GOAT top camera unprojects the opposite corner of the parallel frustum.
 function parallelReflection(renderer,world,camera,target){
  mirrorCam.copy(camera)
  // The cheap canopy is already in terrain color; do not repeat exterior
  // grass/forest geometry in this second world render.
  mirrorCam.layers.disable(SOUTH_GROWTH_RENDER_LAYER)
  mirrorCam.position.y=-camera.position.y
  camera.getWorldDirection(eye);eye.y*=-1
  mirrorCam.up.setFromMatrixColumn(camera.matrixWorld,1)
  mirrorCam.up.set(-mirrorCam.up.x,mirrorCam.up.y,-mirrorCam.up.z)
  mirrorCam.lookAt(eye.add(mirrorCam.position))
  mirrorCam.updateMatrixWorld()
  const p=mirrorCam.projectionMatrix
  mirror.textureMatrix.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
   .multiply(p).multiply(mirrorCam.matrixWorldInverse).multiply(reflector.matrixWorld)
  clip.normal.set(0,1,0);clip.constant=0
  clip.applyMatrix4(mirrorCam.matrixWorldInverse)
  plane.set(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant)
  q.set(Math.sign(plane.x),Math.sign(plane.y),1,1).applyMatrix4(mirrorCam.projectionMatrixInverse.copy(p).invert())
  plane.multiplyScalar(2/plane.dot(q))
  p.elements[2]=plane.x;p.elements[6]=plane.y;p.elements[10]=plane.z;p.elements[14]=plane.w-1
  mirrorCam.projectionMatrixInverse.copy(p).invert()
  const shadows=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(reflector.getRenderTarget())
  try{renderer.render(world,mirrorCam)}
  finally{renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=shadows}
 }

 function captureScene(renderer,world,camera){
  if(captured||!capture||world.overrideMaterial)return
  const target=renderer.getRenderTarget()
  // The beach print is the only allowed offscreen colour pass. Neither
  // its sharpened-hero layer nor our own mirror pass is a refraction input.
  if(target&&target.texture.name!=='goat-south-print-color')return
  captured=true
  if(target)size.set(target.width,target.height)
  else renderer.getDrawingBufferSize(size)
  const slot=Number(Boolean(target)),type=target?.texture.type??T.UnsignedByteType
  const format=target?.texture.format??T.RGBAFormat,internal=target?.texture.internalFormat??null
  let frameTexture=frameCopies[slot]
  if(!frameTexture||frameTexture.image.width!==size.x||frameTexture.image.height!==size.y
   ||frameTexture.type!==type||frameTexture.format!==format||frameTexture.internalFormat!==internal){
   frameTexture?.dispose()
   frameTexture=frameCopies[slot]=new T.FramebufferTexture(size.x,size.y)
   frameTexture.type=type;frameTexture.format=format;frameTexture.internalFormat=internal
   frameTexture.magFilter=frameTexture.minFilter=T.LinearFilter
  }
  seafloor.value=frameTexture;frame.value.copy(size)
  copyIsDisplay.value=Number(!target&&renderer.outputColorSpace===T.SRGBColorSpace)
  renderer.copyFramebufferToTexture(frameTexture)
  // One colour capture and one reflection for the entire curved beach,
  // never per strip; do not make a mirror render other water strips.
  surfaceMeshes.visible=false
  try{
   if(camera.isOrthographicCamera)parallelReflection(renderer,world,camera,target)
   else reflector.onBeforeRender(renderer,world,camera)
  }finally{surfaceMeshes.visible=true}
  detail.value=1
 }
 for(let a=830;a<1660;a+=40){
  const lod=[],width=Math.min(40,1660-a)
  for(const fine of [true,false]){
   const nx=fine?72:12,nz=fine?80:18,geo=new T.PlaneGeometry(1,1,nx,nz)
   const {position}=geo.attributes,coast=new Float32Array(position.count*3),bed=new Float32Array(position.count*3)
   for(let j=0,k=0;j<=nz;j++)for(let i=0;i<=nx;i++,k++){
    const x=a+width*i/nx,s=-9+94*(j/nz)**1.62,z=shore(x)+s*sqrt(1+shoreSlope(x)**2)
    position.setXYZ(k,x,0,z)
    coast.set([s,across(x+.055,z),across(x,z+.055)],k*3)
    bed.set([bedAt(x,z),bedAt(x+.055,z),bedAt(x,z+.055)],k*3)
   }
   geo.setAttribute('coastSamples',new T.BufferAttribute(coast,3))
   geo.setAttribute('floorSamples',new T.BufferAttribute(bed,3))
   geo.computeBoundingSphere();geo.boundingSphere.radius+=1
   const mesh=new T.Mesh(geo,mat)
   mesh.visible=false;mesh.renderOrder=10;mesh.onBeforeRender=captureScene;surfaceMeshes.add(mesh);lod.push(mesh)
  }
  strips.push({x:a+width/2,lod})
 }
 return {
  update(pos,t){
   time.value=t
   hasImpact.value=Number(t-lastBlast<2.8)
   captured=false;detail.value=0
   capture=pos.x>855&&pos.x<1635&&pos.y<38&&Math.abs(across(pos.x,pos.z))<43
   for(const {x,lod} of strips){
    const d=hypot(pos.x-x,pos.z-shore(x),pos.y)
    lod[0].visible=d<125;lod[1].visible=d>=125&&pos.y<850
   }
  },
  wake(p,t,size=1){rings[ringIndex++%rings.length].set(p.x,p.z,t,size)},
  blast(p,t=time.value){
   if(!Number.isFinite(t)||p.x<830||p.x>1660||!Number.isFinite(p.z))return
   const margin=across(p.x,p.z)
   if(margin< -9||margin>85)return
   impacts[blastIndex++%impacts.length].set(p.x,p.z,t,.49)
   lastBlast=Math.max(lastBlast,t);hasImpact.value=1
  },
  surface(x,z,t,bed=bedAt(x,z)){
   let y=wave(x,z,t,bed)
   if(t-lastBlast>=1.6||x<830||x>1660)return y
   for(const hit of impacts){
    const age=t-hit.z
    if(age>=0&&age<1.6){
     const u=hypot(x-hit.x,z-hit.y)-4.4*age
     y+=hit.w*(1-age/1.6)*Math.exp(-2.6*u*u)
    }
   }
   return y
  },
  reset(){
   for(const ring of rings)ring.z=-1e6
   for(const hit of impacts)hit.z=-1e6
   blastIndex=0;lastBlast=-Infinity;hasImpact.value=0
  }
 }
}
