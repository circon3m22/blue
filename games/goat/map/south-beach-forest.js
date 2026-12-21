import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {shore,shoreSlope} from './shore.js'
import {drawSourcePalm,sourceVegetation} from './south-beach-vegetation.js'
import {drawSecondLineTree} from './south-beach-backtrees.js'
import {indexExactBeachMesh} from './south-beach-lod.js'

const {min,max,sin,cos,hypot,floor,sqrt,PI}=Math,TAU=PI*2
const clamp=n=>max(0,min(1,n)),smooth=n=>(n=clamp(n),n*n*(3-2*n))
const CELL=7,TILE=48,MAX_TREES=1800
export const SOUTH_FOREST_SEED=1440173
const species=Object.freeze([
 {id:'palm',radius:3.30,height:6.03},
 {id:'almond',radius:3.48,height:6.26},
 {id:'sea-hibiscus',radius:3.62,height:4.40}
])
const stream=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
function field(seed,x,z){
 const ix=floor(x),iz=floor(z),u=smooth(x-ix),v=smooth(z-iz)
 function h(a,b){
  let q=Math.imul(a+seed,924367)+Math.imul(b,173897)
  q=Math.imul(q^(q>>>15),1103515245);q=Math.imul(q^(q>>>13),1597334677)
  return ((q^(q>>>16))>>>0)/4294967296
 }
 return (h(ix,iz)*(1-u)+h(ix+1,iz)*u)*(1-v)+(h(ix,iz+1)*(1-u)+h(ix+1,iz+1)*u)*v
}
const cellKey=(ix,iz)=>ix+4096*iz
const ring=Array.from({length:8},(_,i)=>[cos(i*TAU/8),sin(i*TAU/8)])

// A world-space layout used by the colour atlas, the proxy crowns, and the
// full trees. The grid is a lookup only: roots are continuous seeded darts.
export function planSouthBeachForest(sampleGrowth,{height=()=>0,occupancy=()=>false,seed=SOUTH_FOREST_SEED}={}){
 const rand=stream(seed),layout=[],roots=new Map(),tilesById=new Map()
 function nearby(x,z,span,check){
  for(let j=floor((z-span)/CELL);j<=floor((z+span)/CELL);j++){
   for(let i=floor((x-span)/CELL);i<=floor((x+span)/CELL);i++){
    const list=roots.get(cellKey(i,j));if(!list)continue
    for(const id of list)if(check(layout[id]))return true
   }
  }
  return false
 }
 for(let j=0;j<11000&&layout.length<MAX_TREES;j++){
  const x=834+823*rand(),s=-45-186*rand(),z=shore(x)+s*hypot(1,shoreSlope(x))
  const marker=rand(),typeRoll=rand(),scaleRoll=rand(),rotation=rand()*TAU,tone=.83+.24*rand()
  const grow=sampleGrowth(x,z)
  if(!(grow>.21))continue
  const lip=smooth((x-834)/49)*smooth((1657-x)/54)*smooth((-s-45)/17)*smooth((s+231)/42)
  // Long groves lie along the contour, with small irregular inner gaps.
  const wrap=field(seed+38,x/90,s/74)-.5
  const outer=field(seed+7,x/91+(s+105)*.011,s/34+wrap*1.35)
  const inner=field(seed+20,x/32+wrap*1.4,s/18)
  const glade=field(seed+44,x/49,s/52)
  const canopy=smooth((outer*.74+inner*.26-.29)/.48)*(.58+.42*glade)
  if(marker>lip*grow*(.16+.84*canopy))continue
  const coastal=smooth((s+132)/65)
  const kind=typeRoll<.08+.43*coastal?0:
   typeRoll<.54+.27*field(seed+65,x/61,s/50)?1:2
  const def=species[kind],scale=.77+scaleRoll*.45,radius=def.radius*scale
  // Model crowns must not reach into channels, buildings or the clear road.
  if((s>-108&&Math.abs(x-1080)<3.15+radius)||occupancy(x,z,radius))continue
  if(!ring.every(([u,v])=>sampleGrowth(x+u*radius,z+v*radius)>.052))continue
  if(nearby(x,z,radius+4.18,a=>hypot(a.x-x,a.z-z)<max(2.9,(a.radius+radius)*(.62+.07*(1-canopy)))))continue
  const y=height(x,z)
  if(!Number.isFinite(y))continue
  const index=layout.length,root=.48*scale
  layout.push({x,y,z,kind,scale,rotation,tone,radius,root,height:def.height*scale})
  const home=cellKey(floor(x/CELL),floor(z/CELL))
  if(!roots.has(home))roots.set(home,[]);roots.get(home).push(index)
  const tile=cellKey(floor(x/TILE),floor(z/TILE))
  let b=tilesById.get(tile)
  if(!b){b={ids:[],box:new T.Box3()};tilesById.set(tile,b)}
  b.ids.push(index)
  const box=b.box
  box.min.x=min(box.min.x,x-radius);box.min.y=min(box.min.y,y-.22);box.min.z=min(box.min.z,z-radius)
  box.max.x=max(box.max.x,x+radius);box.max.y=max(box.max.y,y+def.height*scale);box.max.z=max(box.max.z,z+radius)
 }
 const tiles=[...tilesById.values()]
 function occupied(x,z,clearance=0){
  return nearby(x,z,max(1.02,clearance+1),a=>(a.x-x)**2+(a.z-z)**2<(a.root+clearance)**2)
 }
 function coverageAt(x,z){
  let cover=0
  nearby(x,z,5,a=>{
   const dx=x-a.x,dz=z-a.z,u=dx*cos(a.rotation)+dz*sin(a.rotation),v=dz*cos(a.rotation)-dx*sin(a.rotation)
   const r=hypot(u-(a.kind===0?.37:0),v*(a.kind===2?1.12:1)) / a.radius
   cover=max(cover,smooth((1-r)/.63)*(.53+.47*a.tone))
   return cover>.998
  })
  return clamp(cover)
 }
 return {layout,tiles,occupied,coverageAt}
}

function vertexMesh(world,geo,color,x=0,y=0,z=0,w=1,h=1,d=1){
 const m=new T.Mesh(geo,new T.MeshLambertMaterial({color}))
 m.position.set(x,y,z);m.scale.set(w,h,d);world.add(m);return m
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function tube(parent,color,x,y,z,rt,rb,h,n){
 return vertexMesh(parent,new T.CylinderGeometry(rt,rb,h,n),color,x,y,z)
}
function woody(parent,color,a,b,r0,r1,sides){
 const line=b.clone().sub(a),center=a.clone().addScaledVector(line,.5)
 const m=tube(parent,color,center.x,center.y,center.z,r1,r0,line.length(),sides)
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),line.normalize());return m
}
function stitched(world,index=true){
 world.updateMatrixWorld(true)
 const parts=[]
 world.traverse(m=>{
  if(!m.isMesh)return
  const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
  geo.applyMatrix4(m.matrixWorld);geo.deleteAttribute('uv')
  const n=geo.attributes.position.count
  if(!geo.attributes.color){
   const color=new Float32Array(n*3)
   for(let j=0;j<color.length;j+=3)m.material.color.toArray(color,j)
   geo.setAttribute('color',new T.BufferAttribute(color,3))
  }
  if(!geo.attributes.flex)geo.setAttribute('flex',new T.BufferAttribute(new Float32Array(n),1))
  parts.push(geo)
 })
 const merged=mergeGeometries(parts),out=index?indexExactBeachMesh(merged):merged
 for(const a of parts)a.dispose()
 if(out!==merged)merged.dispose()
 // Every template is constructed from scratch here; these primitives are
 // cloned for the batch, except the shared source coconut geometry.
 world.traverse(m=>{if(m.isMesh)m.material.dispose()})
 return out
}

const v=(x,y,z)=>new T.Vector3(x,y,z)
function proxy(kind,far){
 const world=new T.Group(),leaves=[],colors=[]
 const rnd=stream(9821+kind*371)
 function tri(a,b,c,hex){
  leaves.push(...a,...b,...c)
  const ink=new T.Color(hex)
  for(let i=0;i<3;i++)colors.push(ink.r,ink.g,ink.b)
 }
 if(kind===0){
  const h=5.1,lean=.64,z=-.17
  const nodes=far?[v(0,-.12,0),v(.19,2.77,z*.44),v(lean,h,z)]:[v(0,-.12,0),v(.08,1.8,z*.2),v(.31,3.54,z*.58),v(lean,h,z)]
  for(let j=1;j<nodes.length;j++)woody(world,j%2?0xa35d49:0x864157,nodes[j-1],nodes[j],.223-j*.031,.204-j*.035,far?4:6)
  const n=far?6:10,spans=far?3:5
  for(let j=0;j<n;j++){
   const a=j*2.4,up=j<(far?3:5),len=1.84+.54*rnd(),rise=up?1.32:.47
   const tint=j%2?0x179474:0x217764,light=up?(j%2?0x81c25c:0xa0cc4f):0x49a361
   const pt=(i,side)=>{
    const t=i/spans,prof=sin(PI*t),r=len*t,w=side*.51*prof*(i%2?.72:1)
    return [lean+r*cos(a)-w*sin(a),h+rise*t+prof*.48-.96*t*t-.26*Math.abs(w),z+r*sin(a)+w*cos(a)]
   }
   for(let i=0;i<spans;i++){
    const a=pt(i,0),b=pt(i+1,0)
    for(const side of [-1,1]){
     const c=pt(i,side),d=pt(i+1,side),ink=side>0?tint:light
     if(i<spans-1)tri(a,b,d,ink)
     if(i>0)tri(a,d,c,ink)
    }
   }
  }
 }else{
  const almond=kind===1
  const trunks=almond?[[v(0,-.14,0),v(-.08,1.37,.05),v(.19,3.43,.14),v(.29,5.57,.20)]]:
   [[v(0,-.14,0),v(-.07,1.15,-.02),v(1.0,2.52,.31)],
   [v(0,.27,0),v(-.33,1.46,-.20),v(-1.22,3.23,-.52)],
   [v(.04,.44,0),v(-.19,1.56,.40),v(-.81,2.85,1.22)]]
  for(const [i,nodes] of trunks.entries()){
   if(far&&!almond&&i===2)continue
   if(far)woody(world,i%2?0x91513e:0x70423a,nodes[0],nodes.at(-1),almond?.37:.25,.064,4)
   else for(let j=1;j<nodes.length;j++)woody(world,(i+j)%2?0x91513e:0x70423a,nodes[j-1],nodes[j],.34-j*.07,.30-j*.084,5)
  }
  function crown(x,y,z,rx,rz,rise,angle,bright){
   const n=far?5:6
   const top=[x+.21*cos(angle),y+rise,z+.21*sin(angle)],base=[x,y-.35*rise,z]
   const points=Array.from({length:n},(_,i)=>{
    const a=angle+i*TAU/n,k=.76+.40*rnd()
    return [x+rx*k*cos(a),y+rise*(rnd()-.55)*.34,z+rz*k*sin(a)]
   })
   const tints=almond?[0x518f55,0x77ae58,0x84b862,0x347a55,0x397d4a]:[0x257854,0x559951,0x72ad5b,0x297749,0x338957]
   for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n]
    tri(top,a,b,tints[(i+bright)%5]);tri(base,b,a,tints[i%2?3:4])
   }
  }
  if(almond){
   const layers=far?[[2.9,1.71,2],[4.12,1.32,2],[5.41,.53,2]]:[[2.66,1.71,4],[3.77,1.46,4],[4.77,1.02,3],[5.41,.63,3]]
   for(const [j,[alt,r,n]] of layers.entries()){
    for(let i=0;i<n;i++){
     const a=i*TAU/n+j*.34+.11,r0=r*(.83+.24*rnd())
     const x=.14+r0*cos(a),z=.14+r0*sin(a),y=alt+.21*sin(a*2.7)
     if(!far&&j<3&&i%2===0)woody(world,0x844b43,v(0,alt-.57,.07),v(x,y-.05,z),.07,.037,3)
     crown(x,y,z,1.00-j*.132,1.11-j*.135,.72-j*.06,a,(i+j)%3)
    }
   }
  }else for(const [i,[x,y,z,r]] of [[1.24,2.7,.34,1.34],[1.84,2.65,-.25,1.08],[-1.28,3.1,-.60,1.13],[-.87,3.47,-1.27,1.1],[-1.02,2.91,1.29,1.32],[-2.08,2.74,.96,1.04],[.06,2.97,.2,.91]].entries()){
   if(far&&(i===1||i===5||i===6))continue
   crown(x,y,z,r,r*(i%2?.88:1),.68+.26*rnd(),i*1.35,i%3)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 vertexMesh(world,geo,0xffffff)
 return stitched(world)
}
// The authored strand reuses the same opaque low crown silhouettes as the
// rear woods, scaled only to match the older three palm template heights.
export function makeAuthoredCrownGeometry(kind){
 const g=proxy(kind<3?0:kind-2,true)
 if(kind<3)g.scale(1,(4.7+kind*.62)/5.1,1)
 return g
}
function exact(kind){
 const world=new T.Group()
 // The broadleaf originals already contain one complete coloured mesh.
 // Keep exact vertex order; don't search a string-keyed dedup table at runtime.
 if(kind!==0)return drawSecondLineTree(species[kind].id,{world,mesh:(_world,geo)=>geo})
 drawSourcePalm({world,group,tube,mesh:vertexMesh,rnd:stream(538141)},5.1)
 return stitched(world,false)
}
function onBackground(callback){
 if(typeof requestIdleCallback==='function')return requestIdleCallback(callback,{timeout:850})
 if(typeof scheduler!=='undefined'&&typeof scheduler.postTask==='function')return scheduler.postTask(callback,{priority:'background'})
 return setTimeout(callback,22)
}

// Six pooled opaque draws for the proxy levels, and up to three more for the
// originals. Culling is only over the small coastline's boxes, never the
// island scene graph or the individual render objects.
export function makeSouthBeachForest({scene,sampleGrowth,height,occupancy=()=>false,renderLayer=0,schedulePreparation=onBackground}){
 const group=new T.Group();group.name='South shore woodland';group.layers.set(renderLayer);scene.add(group)
 const flat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 let breeze=null,plan=null,anchors=[],prevLod=new Int8Array(),pools=[],totals=[],warmMask=0
 const geom=species.map((_,kind)=>[proxy(kind,true),proxy(kind,false),null])
 const white=new T.Color(),body=new T.Object3D(),clip=new T.Frustum(),pv=new T.Matrix4(),expanded=new T.Box3()
 const lastPos=new T.Vector3(Infinity,Infinity,Infinity),lastQuat=new T.Quaternion(),lastProjection=new T.Matrix4(),lastStats=[0,0,0]
 const hiId=new Int32Array(10),hiRange=new Float64Array(10)
 let lastTime=-Infinity,lastFlags=-1,lastScale=0,lastClock=0,preparePending=false
 function pool(kind,lod){
  if(!totals[kind]||!geom[kind][lod])return null
  if(lod===2&&!breeze)breeze=sourceVegetation()
  const g=new T.InstancedMesh(geom[kind][lod],lod===2?breeze.material:flat,lod===2?min(10,totals[kind]):totals[kind])
  g.name='South forest '+species[kind].id+' LOD'+lod
  geom[kind][lod].name=g.name;g.layers.set(renderLayer)
  g.count=0;g.visible=false;g.frustumCulled=false;g.receiveShadow=lod===2;g.castShadow=false
  if(lod===2)g.customDepthMaterial=breeze.depth
  g.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const slots=new Int32Array(g.instanceMatrix.count);slots.fill(-1)
  g.userData.slots=slots;g.userData.firstDirty=slots.length;g.userData.lastDirty=-1
  group.add(g);return g
 }
 function setOccupancy(fn=()=>false){
  plan=planSouthBeachForest(sampleGrowth,{height,occupancy:fn})
  totals=[0,0,0];anchors=plan.layout.map(t=>{
   totals[t.kind]++
   body.position.set(t.x,t.y,t.z);body.rotation.y=t.rotation;body.scale.setScalar(t.scale);body.updateMatrix()
   return body.matrix.clone()
  })
  for(const model of group.children.slice()){group.remove(model);model.dispose()}
  pools=species.map((_,kind)=>[pool(kind,0),pool(kind,1),pool(kind,2)])
  prevLod=new Int8Array(plan.layout.length);prevLod.fill(-1);warmMask=0;lastTime=-Infinity
  return plan.layout
 }
 function promoteInBackground(kind){
  warmMask|=1<<kind
  if(!preparePending){preparePending=true;schedulePreparation(prepare)}
 }
 function prepare(){
  preparePending=false
  for(let kind=0;kind<species.length;kind++)if(warmMask&(1<<kind)){
   warmMask&=~(1<<kind)
   if(!geom[kind][2]&&totals[kind]){
    geom[kind][2]=exact(kind);pools[kind][2]=pool(kind,2)
    breeze.clock.value=lastClock;lastTime=-Infinity
   }
   break
  }
  if(warmMask){preparePending=true;schedulePreparation(prepare)}
 }
 setOccupancy(occupancy)
 function draw(i,a,lod){
  const instance=pools[a.kind][lod]
  if(!instance)return
  prevLod[i]=lod
  const n=instance.count++,d=instance.userData
  if(d.slots[n]!==i){
   d.slots[n]=i
   instance.setMatrixAt(n,anchors[i])
   const freshColor=!instance.instanceColor
   instance.setColorAt(n,white.setScalar(a.tone))
   if(freshColor)instance.instanceColor.setUsage(T.DynamicDrawUsage)
   d.firstDirty=min(d.firstDirty,n);d.lastDirty=max(d.lastDirty,n)
  }
  lastStats[lod]++
 }
 function upload(buffer,first,last,stride){
  const start=first*stride,end=(last+1)*stride,pending=buffer.updateRanges[0]
  if(pending){
   // Preserve updates even if this camera refresh occurs before rendering.
   const a=min(pending.start,start),b=max(pending.start+pending.count,end)
   pending.start=a;pending.count=b-a
  }else buffer.addUpdateRange(start,end-start)
  buffer.needsUpdate=true
 }
 function update(camera,dt=0,t=0,{local=false,inside=false,overview=false,viewportHeight=typeof innerHeight==='number'?innerHeight:720,port=false,atlas=false,castShadows=false}={}){
  if(inside||port||!camera||(overview&&atlas)){
   group.visible=false;lastStats.fill(0);lastFlags=-1;warmMask=0;return
  }
  group.visible=true
  lastClock=t
  if(breeze)breeze.clock.value=t
  for(const row of pools)if(row[2])row[2].castShadow=local&&castShadows
  const flags=(local?1:0)|(overview?2:0)|(atlas?4:0),scale=camera.projectionMatrix.elements[5]*viewportHeight*.5
  const changed=flags!==lastFlags||Math.abs(scale-lastScale)>.4||!lastProjection.equals(camera.projectionMatrix)
  const shift=lastPos.distanceToSquared(camera.position),turn=1-Math.abs(lastQuat.dot(camera.quaternion))
  if(!changed&&Number.isFinite(lastTime)&&t>=lastTime&&shift<(local?8:256)&&turn<.00052&&(t-lastTime<.087||shift<.018&&turn<.000015))return
  lastPos.copy(camera.position);lastQuat.copy(camera.quaternion);lastTime=t;lastScale=scale;lastFlags=flags;lastProjection.copy(camera.projectionMatrix)
  camera.updateMatrixWorld()
  pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);clip.setFromProjectionMatrix(pv,camera.coordinateSystem,camera.reversedDepth)
  const ep=camera.matrixWorldInverse.elements,proj=camera.projectionMatrix.elements
  const ortho=camera.isOrthographicCamera,pad=local?3.2:13.9,compact=viewportHeight<630,limit=compact?6:10
  let nHi=0
  for(const row of pools)for(const m of row)if(m){
   const d=m.userData
   m.count=0;d.firstDirty=d.slots.length;d.lastDirty=-1
  }
  lastStats.fill(0)
  for(const tile of plan.tiles){
   if(!clip.intersectsBox(expanded.copy(tile.box).expandByScalar(pad)))continue
   for(const i of tile.ids){
    const a=plan.layout[i],old=prevLod[i],y=a.y+a.height*.54
    const z=-(ep[2]*a.x+ep[6]*y+ep[10]*a.z+ep[14])
    if(z<-.8*a.radius)continue
    const d=ortho?1:max(1,z),margin=a.radius+pad
    const u=ep[0]*a.x+ep[4]*y+ep[8]*a.z+ep[12],v=ep[1]*a.x+ep[5]*y+ep[9]*a.z+ep[13]
    if(Math.abs(u+(ortho?proj[12]:-d*proj[8])/proj[0])>d/proj[0]+margin
      ||Math.abs(v+(ortho?proj[13]:-d*proj[9])/proj[5])>d/proj[5]+margin)continue
    const px=scale*a.radius/d,dist2=(camera.position.x-a.x)**2+(camera.position.z-a.z)**2
    let wantsHi=!overview&&px>(old===2?47:58)&&dist2<(local?74:77)**2
    if(!overview&&!pools[a.kind][2]){
     // Request the source shape before it is needed. The opaque proxy stays
     // visible until one idle/background task completely prepares its mesh.
     if(px>17&&dist2<155**2)promoteInBackground(a.kind)
     wantsHi=false
    }
    if(wantsHi){
     let k=nHi-1
     if(nHi<limit){k=nHi++}
     else if(dist2>=hiRange[k]){draw(i,a,1);continue}
     else draw(hiId[k],plan.layout[hiId[k]],1)
     while(k>0&&dist2<hiRange[k-1]){hiRange[k]=hiRange[k-1];hiId[k]=hiId[k-1];k--}
     hiRange[k]=dist2;hiId[k]=i
    }else{
     // The same tile contains both opaque silhouette levels. Slightly
     // different transition radii stop a straight LOD line crossing a grove.
     const mid=(compact?143:187)+24*a.tone+(old>=1?18:0)
     draw(i,a,!overview&&dist2<mid*mid&&px>(old>=1?3.05:4.15)?1:0)
    }
   }
  }
  for(let i=0;i<nHi;i++)draw(hiId[i],plan.layout[hiId[i]],2)
  for(const row of pools)for(const m of row)if(m){
   m.visible=m.count>0
   const d=m.userData
   if(m.visible&&d.lastDirty>=0){
    upload(m.instanceMatrix,d.firstDirty,d.lastDirty,16);upload(m.instanceColor,d.firstDirty,d.lastDirty,3)
   }
  }
 }
 return {update,setOccupancy,occupied:(x,z,r)=>plan.occupied(x,z,r),coverageAt:(x,z)=>plan.coverageAt(x,z),
  get layout(){return plan.layout},stats:()=>lastStats.slice()}
}
