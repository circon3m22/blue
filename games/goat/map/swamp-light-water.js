import * as T from 'three'

const {min,max,sqrt,hypot,floor,ceil,exp}=Math
const clip=t=>max(0,min(1,t))
const smooth=t=>(t=clip(t),t*t*(3-2*t))
const mix=(a,b,t)=>a+(b-a)*t
const C=Object.freeze({grid:4,shoreBias:.013,mirrorSize:64,wakeSlots:8,wakeLife:1.55,reach:430,ceiling:440})
export const SWAMP_LOOK_BUDGET=C

const color=new T.Color()
const profiles={
 mangrove:{fog:0x708f84,sky:0x8ca991,hemi:0xb3d6c3,ground:0x636146,sun:0xffd69a,ambient:1.73,key:2.08,density:.0113,
  shallow:0x7d8e58,deep:0x314f49,glint:0xacb392,reflection:0x33564c},
 marsh:{fog:0x8996a9,sky:0xa1adba,hemi:0xc2d6e5,ground:0x796166,sun:0xffdcad,ambient:1.75,key:1.95,density:.0091,
  shallow:0x837a67,deep:0x405769,glint:0xa8b5bd,reflection:0x48475f}
}
const bounds=a=>[a.x-a.rx,a.z-a.rz,a.x+a.rx,a.z+a.rz]
const lens=(zone,x,z)=>hypot((x-zone.x)/zone.rx,(z-zone.z)/zone.rz)

// Follow the terrain's mesh grid and triangle diagonal, not an unrelated
// circular plane. Each source triangle clips at the same signed elevation.
// Original vertices and new crossing vertices are shared by index.
export function makeSwampWaterGeometry(zone,sampleSwamp){
 const h=C.grid,low=C.shoreBias,edge=bounds(zone)
 const [x0,z0,x1,z1]=edge.map((v,k)=>(k<2?floor(v/h):ceil(v/h))*h)
 const A=(x1-x0)/h+1,B=(z1-z0)/h+1,N=A*B
 const signed=new Float32Array(N),node=new Int32Array(N).fill(-1)
 function xy(i){return [x0+i%A*h,z0+floor(i/A)*h]}
 for(let i=0;i<N;i++){
  const [x,z]=xy(i),s=sampleSwamp(x,z)
  // The ellipse itself is convex. Clipping against its conservative
  // signed radius keeps crossing points and their triangles inside the
  // authored boundary even where natural coastal water sits just beyond.
  const inside=(.995-lens(zone,x,z))*min(zone.rx,zone.rz)
  signed[i]=s?.id===zone.id&&Number.isFinite(s.bed)?min(zone.waterY-s.bed-low,inside):min(-low,inside)
 }
 const positions=[],depth=[],indices=[],edges=new Map()
 function point(x,z,d){
  const k=depth.length;positions.push(x,zone.waterY,z);depth.push(min(2.4,max(0,d)))
  return k
 }
 function vertex(i){
  if(node[i]<0){const [x,z]=xy(i);node[i]=point(x,z,signed[i]+low)}
  return node[i]
 }
 function crossing(a,b){
  if(b<a){const s=a;a=b;b=s}
  const hash=a*N+b
  if(edges.has(hash))return edges.get(hash)
  const [x,z]=xy(a),[q,w]=xy(b),t=signed[a]/(signed[a]-signed[b])
  const p=point(mix(x,q,t),mix(z,w,t),low)
  edges.set(hash,p);return p
 }
 const poly=[]
 function carve(a,b,c){
  if(signed[a]<=0&&signed[b]<=0&&signed[c]<=0)return
  if(signed[a]>0&&signed[b]>0&&signed[c]>0){indices.push(vertex(a),vertex(b),vertex(c));return}
  poly.length=0
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
   const wet=signed[p]>0
   if(wet)poly.push(vertex(p))
   if(wet!==(signed[q]>0))poly.push(crossing(p,q))
  }
  for(let i=1;i<poly.length-1;i++)indices.push(poly[0],poly[i],poly[i+1])
 }
 for(let z=0;z<B-1;z++)for(let x=0;x<A-1;x++){
  const a=x+z*A,b=a+1,d=a+A,c=d+1;carve(a,d,b);carve(b,d,c)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('swampDepth',new T.Float32BufferAttribute(depth,1))
 g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere()
 return g
}

// A conservative reflection footprint from the exact authored trees. A
// deliberately low-resolution mask describes broken reflected shadows;
// branch/leaf motion is shaded on the water, not redrawn into a mirror FBO.
export function bakeSwampReflection(zone,anchors,size=C.mirrorSize){
 const data=new Uint8Array(size*size),[x0,z0,x1,z1]=bounds(zone)
 for(const a of anchors){
  if(a.zone!==undefined&&a.zone!==zone.id||!Number.isFinite(a.x+a.z)||lens(zone,a.x,a.z)>1)continue
  const spread=max(1.7,min(7.5,(a.radius??2)*1.48)),twice=spread*2
  const dx=(x1-x0)/size,dz=(z1-z0)/size
  const left=max(0,floor((a.x-spread-x0)/dx)),right=min(size-1,ceil((a.x+spread-x0)/dx))
  const top=max(0,floor((a.z-spread-z0)/dz)),bottom=min(size-1,ceil((a.z+spread-z0)/dz))
  for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
   const r=hypot(a.x-(x0+(x+.5)*dx),a.z-(z0+(z+.5)*dz))/twice
   const footprint=smooth(1-2*r)*(a.kind===4?.74:.89)
   const k=x+z*size;data[k]=max(data[k],Math.round(footprint*255))
  }
 }
 return data
}

const vertexShader=`
 attribute float swampDepth;
 varying vec3 swampP;
 varying float swampD;
 #include <fog_pars_vertex>
 void main(){
  swampP=(modelMatrix*vec4(position,1.)).xyz;swampD=swampDepth;
  vec4 mvPosition=viewMatrix*vec4(swampP,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }
`
const fragmentShader=`
 uniform float swampClock,swampWakesLive,swampMirrorReady;
 uniform vec4 swampBounds,swampWakes[8];
 uniform vec3 swampShallow,swampDeep,swampGlint,swampReflection;
 uniform sampler2D swampMirror;
 varying vec3 swampP;
 varying float swampD;
 #include <fog_pars_fragment>
 void main(){
  vec2 p=swampP.xz;
  vec2 uv=(p-swampBounds.xy)/swampBounds.zw;
  float boundary=1.-smoothstep(.79,.997,length((uv-.5)*2.));
  float wet=smoothstep(.011,.096,swampD);
  if(wet*boundary<.004)discard;
  vec3 eye=normalize(cameraPosition-swampP);
  float grazing=1.-max(0.,eye.y);
  float ps=length(fwidth(p));
  float fine=1.-smoothstep(.35,2.1,ps);
  float flow=sin(dot(p,vec2(.65,.39))+swampClock*.93
       +.58*sin(p.y*.17-swampClock*.46));
  float fold=cos(dot(p,vec2(-.34,.88))-swampClock*.66+flow*.71);
  float crease=max(0.,flow*.57+fold*.43);
  float ink=smoothstep(.38,.84,crease)*(.24+.76*grazing);
  float silt=smoothstep(.04,1.05,swampD);
  vec3 c=mix(swampShallow,swampDeep,silt);
  c=mix(c,swampGlint, (.07+.12*grazing)*ink*fine);
  if(swampMirrorReady>.5){
   vec2 drift=-eye.xz*(2.1+grazing*5.3)+vec2(flow,fold)*(.32+.26*grazing);
   vec2 uvImage=(p+drift-swampBounds.xy)/swampBounds.zw;
   float vegetation=texture2D(swampMirror,clamp(uvImage,0.,1.)).r;
   c=mix(c,swampReflection,vegetation*(.07+.32*grazing)*(.63+.37*fold*fine));
  }
  if(swampWakesLive>.5&&ps<2.2){
   float energy=0.;
   for(int i=0;i<8;i++){
    vec4 wake=swampWakes[i];
    float age=swampClock-wake.z;
    if(age<0.||age>1.55||wake.w<=0.)continue;
    float r=length(p-wake.xy);
    float speed=mix(2.2,5.7,wake.w);
    float wave=1.-smoothstep(.075,.37,abs(r-(.18+age*speed)));
    float echo=1.-smoothstep(.09,.43,abs(r-(age*speed*.67-.35)));
    energy=max(energy,(wave*.65+echo*.24)*(1.-age/1.55)*wake.w);
   }
   c=mix(c,swampGlint,min(.45,energy*fine));
  }
  gl_FragColor=vec4(c,wet*boundary*(.48+.38*silt+.085*grazing));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }
`
function cfg(scene,hemi,sun){
 return {density:scene.fog.density,fog:scene.fog.color.clone(),background:scene.background,
  bg:scene.background?.isColor?scene.background.clone():null,
  hemi:hemi.color.clone(),ground:hemi.groundColor.clone(),sun:sun.color.clone(),ambient:hemi.intensity,key:sun.intensity}
}
function palette(dst,src,hex,t){dst.copy(src).lerp(color.setHex(hex),t)}
function localFX(a,scene,renderLayer,sampleSwamp){
 const p=profiles[a.id],edge=bounds(a)
 const mesh=new T.Mesh(makeSwampWaterGeometry(a,sampleSwamp),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.FrontSide,fog:true,
  uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{
   swampClock:{value:0},swampWakesLive:{value:0},swampMirrorReady:{value:0},swampMirror:{value:null},
   swampBounds:{value:new T.Vector4(edge[0],edge[1],edge[2]-edge[0],edge[3]-edge[1])},
   swampWakes:{value:Array.from({length:C.wakeSlots},()=>new T.Vector4(0,0,-100,0))},
   swampShallow:{value:new T.Color(p.shallow)},swampDeep:{value:new T.Color(p.deep)},
   swampGlint:{value:new T.Color(p.glint)},swampReflection:{value:new T.Color(p.reflection)}
  }]),vertexShader,fragmentShader
 }))
 mesh.name='swamp-water-'+a.id;mesh.layers.set(renderLayer);mesh.renderOrder=1;mesh.visible=false
 mesh.castShadow=mesh.receiveShadow=false;scene.add(mesh)
 return {mesh,zone:a,wakeIndex:0,lastWake:-Infinity,mirror:null}
}

export function createSwampWorldLook({scene,hemi,sun,zones,sampleSwamp,renderLayer=2}){
 const parts=new Map(),anchors=new Map(),boxes=new Map()
 const f=new T.Frustum(),pv=new T.Matrix4()
 for(const a of zones)boxes.set(a.id,new T.Box3(
  new T.Vector3(a.x-a.rx,a.waterY-.08,a.z-a.rz),new T.Vector3(a.x+a.rx,a.waterY+.08,a.z+a.rz)))
 let previous=null,lightId=null,weight=0,lastTime=null
 function clear(){
  if(!previous)return
  const p=previous
  scene.fog.color.copy(p.fog);scene.fog.density=p.density
  if(p.bg&&p.background.isColor)p.background.copy(p.bg)
  scene.background=p.background
  hemi.color.copy(p.hemi);hemi.groundColor.copy(p.ground);hemi.intensity=p.ambient
  sun.color.copy(p.sun);sun.intensity=p.key
  previous=lightId=null;weight=0;lastTime=null
 }
 function setLight(s,camera,photo,time){
  const id=s.id,p=profiles[id]
  if(!p||!scene.fog?.isFogExp2){clear();return}
  const target=smooth((s.blend-.04)/.5)
  if(!previous){previous=cfg(scene,hemi,sun);lastTime=null}
  if(lightId!==id||lastTime===null||time<lastTime)weight=target
  else weight=mix(weight,target,1-exp(-7*min(.06,max(0,time-lastTime))))
  lightId=id;lastTime=time
  const b=previous,k=weight
  palette(scene.fog.color,b.fog,p.fog,k)
  scene.fog.density=mix(b.density,p.density*(camera?.isOrthographicCamera?.73:photo?.82:1),k)
  if(b.bg&&scene.background?.isColor)palette(scene.background,b.bg,p.sky,k)
  palette(hemi.color,b.hemi,p.hemi,k);palette(hemi.groundColor,b.ground,p.ground,k)
  palette(sun.color,b.sun,p.sun,k);hemi.intensity=mix(b.ambient,p.ambient,k);sun.intensity=mix(b.key,p.key,k)
 }
 function tintReflection(part,source){
  const {mesh}=part,u=mesh.material.uniforms
  part.mirror?.dispose();part.mirror=null
  u.swampMirror.value=null;u.swampMirrorReady.value=0
  if(!source?.length)return
  const buffer=bakeSwampReflection(part.zone,source)
  if(!buffer.some(v=>v>0))return
  const t=new T.DataTexture(buffer,C.mirrorSize,C.mirrorSize,T.RedFormat)
  t.minFilter=t.magFilter=T.LinearFilter;t.colorSpace=T.NoColorSpace;t.generateMipmaps=false
  t.needsUpdate=true;part.mirror=t;u.swampMirror.value=t;u.swampMirrorReady.value=1
 }
 function partFor(a){
  let part=parts.get(a.id)
  if(!part){
   part=localFX(a,scene,renderLayer,sampleSwamp);parts.set(a.id,part)
   if(anchors.has(a.id))tintReflection(part,anchors.get(a.id))
  }
  return part
 }
 function update({camera,position,walking=false,photo=false,time=0}={}){
  const p=position??camera?.position
  const s=walking&&p?sampleSwamp(p.x,p.z):null
  if(s?.blend>.035)setLight(s,camera,photo,time);else clear()
  if(!camera||!p){
   for(const a of parts.values())a.mesh.visible=false
   return
  }
  camera.updateMatrixWorld()
  pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  f.setFromProjectionMatrix(pv,camera.coordinateSystem,camera.reversedDepth)
  const c=camera.position
  for(const a of zones){
   const near=c.y-a.waterY<C.ceiling&&
     hypot(max(0,Math.abs(c.x-a.x)-a.rx),max(0,Math.abs(c.z-a.z)-a.rz))<C.reach
   const visible=near&&camera.layers.isEnabled(renderLayer)&&f.intersectsBox(boxes.get(a.id))
   let part=parts.get(a.id)
   if(visible){part??=partFor(a)}
   if(!part)continue
   const u=part.mesh.material.uniforms
   part.mesh.visible=visible&&part.mesh.geometry.index.count>0
   if(visible){u.swampClock.value=time;u.swampWakesLive.value=Number(time>=part.lastWake&&time-part.lastWake<C.wakeLife)}
  }
 }
 function wake(p,t,intensity=.4){
  if(!p||!Number.isFinite(p.x+p.z+t+intensity)||intensity<=0)return false
  const s=sampleSwamp(p.x,p.z),part=s&&parts.get(s.id)
  if(!part||s.blend<.09||s.waterDepth<.036)return false
  const u=part.mesh.material.uniforms
  u.swampWakes.value[part.wakeIndex].set(p.x,p.z,t,clip(intensity))
  part.wakeIndex=(part.wakeIndex+1)%C.wakeSlots;part.lastWake=t
  return true
 }
 function reset(id){
  const part=parts.get(id)
  if(!part)return false
  part.wakeIndex=0;part.lastWake=-Infinity
  const u=part.mesh.material.uniforms
  u.swampWakesLive.value=0
  for(const entry of u.swampWakes.value)entry.set(0,0,-100,0)
  return true
 }
 function setReflectionAnchors(id,list){
  if(!boxes.has(id)||!Array.isArray(list))return false
  if(anchors.get(id)===list)return true
  anchors.set(id,list)
  if(parts.has(id))tintReflection(parts.get(id),list)
  return true
 }
 function dispose(){
  clear()
  for(const part of parts.values()){
   scene.remove(part.mesh);part.mesh.geometry.dispose();part.mesh.material.dispose();part.mirror?.dispose()
  }
  parts.clear();anchors.clear()
 }
 function stats(){
  const rows=[]
  for(const [id,p] of parts){
   const g=p.mesh.geometry,u=p.mesh.material.uniforms
   rows.push({id,visible:p.mesh.visible,triangles:g.index.count/3,vertices:g.attributes.position.count,
    reflections:p.mirror?.image?.data.length??0,wakeActive:!!u.swampWakesLive.value,wakeCapacity:C.wakeSlots})
  }
  return {lighting:lightId,rows}
 }
 return {update,clear,reset,wake,blast:(p,t)=>wake(p,t,1),setReflectionAnchors,stats,dispose}
}
