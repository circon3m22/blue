import * as T from 'three'

const {sin,cos,hypot,sqrt,min,max,floor,ceil,imul,PI}=Math
const TAU=2*PI
export const SOUTH_VOLUME_GRASS_SEED=142301
export const SOUTH_VOLUME_GRASS_CELL=9.6
const CHANCES=96,CACHE_LIMIT=144
export const SOUTH_VOLUME_GRASS_LIMITS=Object.freeze({
 desktop:Object.freeze({instances:2400,fade:30,radius:39,fresh:8}),
 mobile:Object.freeze({instances:1680,fade:25,radius:34,fresh:5})
})
const clamp=(x,a,b)=>min(b,max(a,x))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function hash(x,z,i){
 let k=imul(x^SOUTH_VOLUME_GRASS_SEED,0x632be5ab)^imul(z,0x85157af5)^imul(i,0x9e3779b1)
 k=imul(k^(k>>>16),0x7feb352d);k=imul(k^(k>>>15),0x846ca68b)
 return ((k^(k>>>16))>>>0)/4294967296
}
const frac=x=>x-floor(x)

// Each tile has its own scrambled low-discrepancy scatter and only
// ground-approved, uncrowded roots. Tiles only own their half-open bounds:
// there is no overlap or order dependence along a boundary.
export function planSouthBeachGrassCell(ix,iz,{sampleGrowth,heightAt,occupancy=()=>false}){
 const size=SOUTH_VOLUME_GRASS_CELL,x0=ix*size,z0=iz*size
 const shiftX=hash(ix,iz,341),shiftZ=hash(ix,iz,114),plants=[]
 let eligible=0,blocked=0,accepted=0,low=Infinity,high=-Infinity
 for(let i=0;i<CHANCES;i++){
  const n=i+1
  const x=x0+size*frac(shiftX+n*.754877666+(hash(ix,iz,i*7)-.5)*.117)
  const z=z0+size*frac(shiftZ+n*.569840291+(hash(ix,iz,i*7+1)-.5)*.117)
  const amount=sampleGrowth(x,z)
  if(!Number.isFinite(amount)||amount<=0)continue
  eligible++
  const scale=.59+.60*hash(ix,iz,i*7+2)**.78+.18*amount
  if(occupancy(x,z,.19*scale)){blocked++;continue}
  // Leave quiet gaps without diluting the original greenness mask. Peaks
  // have visibly different sizes; no lattice of similar-size fans.
  const bunch=.82+.17*sin(x*.93+sin(z*.72))*cos(z*.7-x*.33)
  const chance=clamp((.56+.38*amount)*bunch,.38,.95)
  if(hash(ix,iz,i*7+3)>chance)continue
  const y=heightAt(x,z)
  if(!Number.isFinite(y))continue
  low=min(low,y);high=max(high,y);accepted++
  plants.push({x,y,z,scale,angle:hash(ix,iz,i*7+4)*TAU,
   rank:hash(ix,iz,i*7+5),tone:hash(ix,iz,i*7+6),shape:hash(ix,iz,i*7+2)})
 }
 return {ix,iz,x0,z0,plants,eligible,blocked,accepted,low,high}
}

// Original rosette silhouette distilled to three split 3D leaves and one
// bent seedling: actual thickness/shape, not a camera-facing slice or atlas.
function tuftGeometry(){
 const verts=[],blade=[]
 const tri=(a,b,c,lines,ink)=>{
  verts.push(...a,...b,...c)
  for(const s of lines)blade.push(s,ink)
 }
 for(const [a,h,l,w] of [[.06,.46,.24,.059],[2.30,.34,.26,.055],[4.51,.39,.2,.05]]){
  const u=cos(a),v=sin(a)
  const point=(d,y,w)=>[u*d-v*w,y,v*d+u*w]
  const foot=point(-.025,-.027,0),left=point(l*.42,h*.55,-w),crease=point(l*.49,h*.64,0)
  const right=point(l*.42,h*.56,w*.84),tip=point(l,h,0)
  tri(foot,left,crease,[0,.54,.67],.68)
  tri(foot,crease,right,[0,.67,.52],1.13)
  tri(left,tip,crease,[.54,1,.67],.84)
  tri(right,crease,tip,[.52,.67,1],1.17)
 }
 const seedFoot=[.071,-.014,-.062],seedMid=[.068,.219,-.119],seedTip=[.043,.356,-.177]
 tri(seedFoot,[.093,.138,-.086],seedMid,[0,.36,.63],.81)
 tri(seedMid,[.082,.175,-.124],seedTip,[.63,.47,1],1.17)
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('blade',new T.Float32BufferAttribute(blade,2))
 return geo
}
const vertexShader=`
 attribute vec2 blade;
 attribute vec4 grassRoot,grassInk;
 uniform vec2 grassAnchor;
 uniform float grassClock,grassCut,grassFade;
 varying vec3 bladeColor;

 void main(){
  vec2 root=grassRoot.xz;
  float n=distance(root,grassAnchor);
  float sparse=.24+.76*(1.-smoothstep(14.,31.,n));
  float density=1.-smoothstep(sparse-.06,sparse+.04,grassInk.x);
  float rim=1.-smoothstep(grassFade,grassCut,n);
  float weight=density*rim*smoothstep(.0,.24,grassClock-grassInk.w);
  float variant=fract(grassInk.y*3.745+grassInk.x*.24);

  // Slowly varying separate shapes break rotations of the repeated rosette.
  vec3 p=position*vec3(.84+.34*grassInk.y,.84+.34*variant,.96+.23*variant);
  float c=cos(grassRoot.w),s=sin(grassRoot.w);
  p.xz=mat2(c,s,-s,c)*p.xz;
  p*=grassInk.z*weight;
  float bend=blade.x*blade.x*weight;
  float gust=sin(grassClock*2.39+root.x*.31+root.y*.23);
  gust+=.44*sin(grassClock*4.2-root.y*.56+grassInk.x*6.28);
  p.xz+=vec2(.073,.037)*gust*bend*(.72+.35*grassInk.y);

  // Linear sRGB equivalents in the old bay's warm emerald/olive family.
  vec3 rootInk=mix(vec3(.033,.13,.084),vec3(.065,.191,.093),grassInk.y);
  vec3 tipInk=mix(vec3(.119,.376,.112),vec3(.312,.574,.13),variant);
  bladeColor=mix(rootInk,tipInk,smoothstep(.03,1.,blade.x))*blade.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(grassRoot.xyz+p,1.);
 }`
const fragmentShader=`
 varying vec3 bladeColor;
 void main(){
  gl_FragColor=vec4(bladeColor,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`

function limitedDensity(n){return .24+.76*(1-smooth(14,31,n))}
const tileKey=(x,z)=>x*32768+z // The map's tile coordinates fit well inside that stride.
function tileDistanceSquared(ix,iz,x,z){
 const a=ix*SOUTH_VOLUME_GRASS_CELL,b=iz*SOUTH_VOLUME_GRASS_CELL
 const dx=max(a-x,0,x-a-SOUTH_VOLUME_GRASS_CELL),dz=max(b-z,0,z-b-SOUTH_VOLUME_GRASS_CELL)
 return dx*dx+dz*dz
}

export function makeSouthBeachVolumeGrass({scene,sampleGrowth,heightAt,occupancy=()=>false,renderLayer=0}){
 const geometry=tuftGeometry(),maxInstances=SOUTH_VOLUME_GRASS_LIMITS.desktop.instances
 const root=new T.InstancedBufferAttribute(new Float32Array(maxInstances*4),4)
 const ink=new T.InstancedBufferAttribute(new Float32Array(maxInstances*4),4)
 root.setUsage(T.DynamicDrawUsage);ink.setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('grassRoot',root);geometry.setAttribute('grassInk',ink);geometry.instanceCount=0
 const uniforms={
  grassAnchor:{value:new T.Vector2()},grassClock:{value:0},
  grassCut:{value:39},grassFade:{value:30}
 }
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide})
 const mesh=new T.Mesh(geometry,material)
 mesh.name='south-beach-volume-grass';mesh.layers.set(renderLayer);mesh.frustumCulled=false;mesh.visible=false
 // Grass will not add shadow-map submissions; the silhouette remains 3D.
 mesh.castShadow=false;mesh.receiveShadow=false
 // Avoid submitting this decorative geometry in the hero-only pass or
 // the water's secondary mirror. The existing main colour pass is named.
 let colorInstances=0
 mesh.onBeforeRender=(renderer,world)=>{
  const target=renderer.getRenderTarget()
  if(world.overrideMaterial||target&&target.texture.name!=='goat-south-print-color')geometry.instanceCount=0
 }
 mesh.onAfterRender=()=>{geometry.instanceCount=colorInstances}
 scene.add(mesh)
 const ordered=[],orderPool=[],entries=[]
 const cache=new Map(),frustum=new T.Frustum(),clip=new T.Matrix4(),sphere=new T.Sphere()
 const camDir=new T.Vector3(),lastDir=new T.Vector3(),lastCam=new T.Vector3()
 let lastX=NaN,lastZ=NaN,lastMobile=false,lastPX=NaN,lastPY=NaN,cut=39,rev=0,disposed=false,pending=false
 let stats={instances:0,triangles:0,drawCalls:0,tiles:0,eligible:0,blocked:0,planned:0,capped:false,revision:0}
 const trianglesPerTuft=geometry.attributes.position.count/3
 function getCell(ix,iz,t){
  const key=tileKey(ix,iz),stored=cache.get(key)
  if(stored){cache.delete(key);cache.set(key,stored);return stored}
  const tile=planSouthBeachGrassCell(ix,iz,{sampleGrowth,heightAt,occupancy})
  tile.born=t
  cache.set(key,tile)
  if(cache.size>CACHE_LIMIT)cache.delete(cache.keys().next().value)
  return tile
 }
 function refill(x,z,camera,limits,t){
  camera.updateMatrixWorld()
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(clip)
  const ix=floor(x/SOUTH_VOLUME_GRASS_CELL),iz=floor(z/SOUTH_VOLUME_GRASS_CELL)
  const margin=3.0,around=ceil((limits.radius+margin)/SOUTH_VOLUME_GRASS_CELL)
  const radiusBound=(limits.radius+margin)**2
  let size=0
  for(let j=iz-around;j<=iz+around;j++)for(let i=ix-around;i<=ix+around;i++){
   const d=tileDistanceSquared(i,j,x,z)
   if(d>radiusBound)continue
   const item=orderPool[size]??(orderPool[size]={i:0,j:0,d:0})
   item.i=i;item.j=j;item.d=d;ordered[size++]=item
  }
  ordered.length=size;ordered.sort((a,b)=>a.d-b.d||a.j-b.j||a.i-b.i)
  entries.length=0
  let eligible=0,blocked=0,planned=0,tiles=0,fresh=0
  pending=false
  for(const {i,j,d} of ordered){
   if(!cache.has(tileKey(i,j))){
    // Coarsely reject well off-camera cells before hitting the actual
    // terrain mask. The 15m bound includes slope, travel and camera slack.
    const u=(i+.5)*SOUTH_VOLUME_GRASS_CELL,v=(j+.5)*SOUTH_VOLUME_GRASS_CELL
    sphere.center.set(u,heightAt(u,v),v);sphere.radius=15
    if(!frustum.intersectsSphere(sphere))continue
    if(fresh>=limits.fresh){pending=true;continue}
    fresh++
   }
   const tile=getCell(i,j,t)
   eligible+=tile.eligible;blocked+=tile.blocked;planned+=tile.accepted
   if(!tile.plants.length)continue
   sphere.center.set(tile.x0+SOUTH_VOLUME_GRASS_CELL*.5,(tile.low+tile.high)*.5,tile.z0+SOUTH_VOLUME_GRASS_CELL*.5)
   sphere.radius=sqrt(SOUTH_VOLUME_GRASS_CELL**2*.5+((tile.high-tile.low)*.5)**2)+2.6
   if(!frustum.intersectsSphere(sphere))continue
   tiles++
   const bound=limitedDensity(max(0,sqrt(d)-margin))+.043
   for(const p of tile.plants){
    if(p.rank>bound)continue
    const dx=p.x-x,dz=p.z-z,radius2=dx*dx+dz*dz
    if(radius2>radiusBound)continue
    p.priority=radius2;p.born=tile.born;entries.push(p)
   }
  }
  let capped=false;cut=limits.radius
  if(entries.length>limits.instances){
   // A conservative fallback for an unusually dense viewport: shrink the
   // final ring before the cap so candidates never pop off at the budget.
   entries.sort((a,b)=>a.priority-b.priority||a.x-b.x||a.z-b.z)
   cut=min(cut,max(3,sqrt(entries[limits.instances].priority)-margin))
   entries.length=limits.instances;capped=true
  }
  const count=entries.length
  for(let i=0;i<count;i++){
   const a=entries[i]
   root.setXYZW(i,a.x,a.y,a.z,a.angle)
   ink.setXYZW(i,a.rank,a.tone,a.scale,a.born)
  }
  if(count){
   for(const attr of [root,ink]){
    attr.clearUpdateRanges();attr.addUpdateRange(0,count*4);attr.needsUpdate=true
   }
  }
  geometry.instanceCount=colorInstances=count;rev++
  stats={instances:count,triangles:count*trianglesPerTuft,drawCalls:Number(count>0),
   tiles,eligible,blocked,planned,capped,fresh,warming:pending,revision:rev}
 }
 function update(camera,dt,t,{local=true,overview=false,anchor,mobile=false}={}){
  if(disposed)return
  if(!local||overview||!camera||!anchor||!Number.isFinite(anchor.x)||!Number.isFinite(anchor.z)){
   mesh.visible=false
   return
  }
  const limits=mobile?SOUTH_VOLUME_GRASS_LIMITS.mobile:SOUTH_VOLUME_GRASS_LIMITS.desktop
  const {x,z}=anchor
  const P=camera.projectionMatrix.elements
  camera.getWorldDirection(camDir)
  if(pending||!Number.isFinite(lastX)||hypot(x-lastX,z-lastZ)>.95||lastMobile!==mobile
      ||camera.position.distanceToSquared(lastCam)>3.4||camDir.dot(lastDir)<.994
      ||P[0]!==lastPX||P[5]!==lastPY){
   refill(x,z,camera,limits,t)
   lastX=x;lastZ=z;lastMobile=mobile;lastPX=P[0];lastPY=P[5]
   lastCam.copy(camera.position);lastDir.copy(camDir)
  }
  uniforms.grassAnchor.value.set(x,z)
  uniforms.grassClock.value=t
  uniforms.grassCut.value=cut
  uniforms.grassFade.value=min(limits.fade,cut*.72)
  mesh.visible=geometry.instanceCount>0
 }
 return {mesh,update,setOccupancy(fn){occupancy=fn||(()=>false);cache.clear();lastX=NaN},
  stats:()=>({...stats,visible:mesh.visible,cachedTiles:cache.size,budgetBytes:maxInstances*8*4,
    instances:mesh.visible?stats.instances:0,triangles:mesh.visible?stats.triangles:0,
    drawCalls:mesh.visible?stats.drawCalls:0}),
  dispose(){disposed=true;cache.clear();scene.remove(mesh);geometry.dispose();material.dispose()}}
}
