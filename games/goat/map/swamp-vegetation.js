import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as red from './swamp-models/red-mangrove.mjs'
import * as fan from './swamp-models/saltwind-shelf-mangrove.mjs'
import * as black from './swamp-models/black-mangrove.mjs'
import * as bru from './swamp-models/bruguiera.mjs'
import * as cypress from './swamp-models/ember-cypress.mjs'
import {readyTree} from './swamp-models/rig.mjs'
import {swampPlantKinds,makeSwampPlant} from './swamp-plants.js'

const {min,max,sin,cos,sqrt,floor,hypot,PI}=Math,TAU=2*PI
const clip=n=>max(0,min(1,n)),smooth=n=>(n=clip(n),n*n*(3-2*n))
const stream=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const models=[red,fan,black,bru,cypress]
const crown=[3.87,3.21,4.14,2.52,2.59],stem=[.75,.65,.79,.60,.83]
const HEIGHT=[6.63,3.85,5.62,6.52,8.5]
const SEED=958137
const key=(x,z)=>floor(x/9)+2048*floor(z/9)
const PLANTED=Object.freeze({
 mangrove:Object.freeze({trees:118,plants:440,berries:4}),
 marsh:Object.freeze({trees:106,plants:424,berries:7})
})
// One readable berry by the first trail shoulder in each biome. Offsets
// follow the existing path so the clear central strip never gains clutter.
const berryShoulder=Object.freeze({mangrove:[2.05,-3],marsh:[3.55,-2.25]})
const tight=Object.freeze({
 wood:['brackish-sedge','marsh-fern','sphagnum'],soil:['cattail','cotton-grass','sphagnum','marsh-fern']
})
const d2=(a,x,z)=>(a.x-x)**2+(a.z-z)**2
function datum(fn,x,z,zone){
 const a=fn(x,z)
 return a?.id===zone.id&&Number.isFinite(a.bed)&&a.blend>.21?a:null
}
function lateral(path,i,t,offset){
 const [x,z]=path[i],a=path[i+1],dx=a[0]-x,dz=a[1]-z,d=hypot(dx,dz)||1
 return [x+t*dx-offset*dz/d,z+t*dz+offset*dx/d]
}
function occupancyIndex(trees){
 const cells=new Map()
 for(const a of trees){
  const k=key(a.x,a.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a)
 }
 return function nearby(x,z,span,hit){
  for(let j=floor((z-span)/9);j<=floor((z+span)/9);j++)
   for(let i=floor((x-span)/9);i<=floor((x+span)/9);i++){
    const bin=cells.get(i+2048*j)
    if(bin)for(const a of bin)if(hit(a))return true
   }
  return false
 }
}

// Two data-driven local biomes. Canopies and collars use the same positions at
// all LODs, regardless of graphics or motion. No global greenery is modified.
export function planSwampVegetation(regions,sampleSwamp,{seed=SEED,blocked=()=>false}={}){
 const trees=[],plants=[],cranberries=[],backings=[],grid=new Map()
 const near=(x,z,span,hit)=>{
  for(let j=floor((z-span)/9);j<=floor((z+span)/9);j++)
   for(let i=floor((x-span)/9);i<=floor((x+span)/9);i++){
    const bin=grid.get(i+2048*j)
    if(bin)for(const a of bin)if(hit(a))return true
   }
  return false
 }
 const claim=a=>{const k=key(a.x,a.z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(a)}
 for(const zone of regions){
  const bounds=PLANTED[zone.id]
  if(!bounds)continue
  const mangrove=zone.id==='mangrove',rnd=stream(seed^(mangrove?243981:649012))
  const start=[trees.length,plants.length],berryStart=cranberries.length
  const [ex,ez]=zone.entry
  function plantTree(x,z,accept,choice,shape,yaw){
   const s=datum(sampleSwamp,x,z,zone)
   if(!s||s.blend<.35||s.waterDepth>(mangrove?.86:.68)||s.pathDistance<4.2)return false
   const wet=s.waterDepth>.015, saturated=clip(.46*s.mud+1.4*s.waterDepth)
   const flow=sin(x*.104+z*.088+sin(z*.039)*1.3)*cos(z*.057-x*.036)
   if(accept>smooth((s.blend-.35)/.48)*(.60+.36*saturated)*(.60+.38*flow)&&accept>0)return false
   const k=mangrove?(wet||s.mud>.58?(choice<(.48+.20*saturated)?0:choice<.88?1:2):choice<.25?0:choice<.42?1:choice<.73?2:3):4
   const scale=(mangrove?.77:.82)+shape*(mangrove?.57:.61),radius=crown[k]*scale,collar=stem[k]*scale
   if(s.pathDistance<3.35+radius||hypot(x-ex,z-ez)<8.6+collar||blocked(x,z,radius,zone.id)
      ||near(x,z,radius+6,a=>d2(a,x,z)<(max(mangrove?3.9:4.7,(a.radius+radius)*(.74+.12*(1-saturated))))**2))return false
   const perimeter=min(2.1,collar*1.65),neighbors=[sampleSwamp(x+perimeter,z),sampleSwamp(x-perimeter,z),sampleSwamp(x,z+perimeter),sampleSwamp(x,z-perimeter)]
   if(neighbors.some(a=>a?.id!==zone.id||absHeight(a.bed,s.bed)>.85||a.pathDistance<3.2))return false
   const a={x,y:s.bed-.04,z,kind:k,scale,rotation:yaw,radius,collar,zone:zone.id,id:trees.length,tone:.93+.10*rnd(),height:HEIGHT[k]*scale}
   claim(a);trees.push(a)
   return true
  }
  // Strong silhouette early on both sides of the route, but no tree on spawn
  // or along the sightline. Some candidates reject in deep channels.
  for(const side of [-1,1]){
   for(const at of [.18,.27,.39]){
    const [x,z]=lateral(zone.path,0,at,side*(8.92+at*.8))
    const y=sampleSwamp(x,z)
    if(!y||y.waterDepth>.56)continue
    if(plantTree(x,z,0,side===1?.59:.16,.71,side*1.28))break
   }
  }
  for(let i=0;i<zone.path.length-1;i++)for(const side of [-1,1]){
   const [x,z]=lateral(zone.path,i,.64+(.18*rnd()),side*(6.55+2.6*rnd()))
   plantTree(x,z,0,rnd(),rnd(),TAU*rnd())
  }
  for(let i=0;i<9200&&trees.length-start[0]<bounds.trees;i++){
   const a=TAU*rnd(),d=sqrt(rnd()),x=zone.x+zone.rx*d*cos(a),z=zone.z+zone.rz*d*sin(a)
   plantTree(x,z,rnd(),rnd(),rnd(),TAU*rnd())
  }
  function plant(x,z,shape,rotation,prepared=null){
   const s=prepared||datum(sampleSwamp,x,z,zone)
   if(!s||s.pathDistance<1.46||blocked(x,z,.27,zone.id)||hypot(x-ex,z-ez)<1.9
     ||near(x,z,1.1,a=>d2(a,x,z)<((a.collar??.23)+.23)**2))return false
   if(s.waterDepth>.52||s.bed<-.85)return false
   let kind
   if(s.waterDepth>.065){
    // No continuous water carpet: lilies belong only in sheltered inland
    // oxbows, with open dark water kept between their broad leaf pads.
    if(!mangrove&&shape<.24&&s.waterDepth>.105)kind='water-lily'
    else if(s.waterDepth<.27&&shape>.56)kind=mangrove?'brackish-sedge':'cattail'
    else return false
   }else if(mangrove)kind=tight.wood[min(2,floor(shape*3))]
   else kind=tight.soil[min(3,floor(shape*4))]
   const size=(kind==='sphagnum'?.88:.73)+rnd()*.59
   const a={x,y:kind==='water-lily'?s.waterY+.018:s.bed-.005,z,kind,rotation,scale:size,zone:zone.id,id:plants.length,tone:.88+.16*rnd(),collar:.12*size}
   claim(a);plants.push(a)
   return true
  }
  // Path shoulders with unrepeated staggered tufts, leaving a continuous
  // raised walking strip and mature rooted shapes a little farther away.
  for(let i=0;i<zone.path.length-1;i++)for(const side of [-1,1]){
   for(let n=0;n<11;n++){
    const [x,z]=lateral(zone.path,i,.08+.87*rnd(),side*(1.60+3.75*rnd()))
    plant(x,z,rnd(),TAU*rnd())
   }
  }
  for(let j=0;j<176; j++){
   const a=rnd()*TAU,d=sqrt(rnd()),x=zone.x+zone.rx*d*cos(a),z=zone.z+zone.rz*d*sin(a),s=datum(sampleSwamp,x,z,zone)
   if(!s||s.blend<.45||s.pathDistance<2||s.waterDepth>.45)continue
   const groupRadius=1.2+3.4*rnd(),shape=rnd()
   for(let i=0;i<12&&plants.length-start[1]<bounds.plants;i++){
    const az=rnd()*TAU,r=sqrt(rnd())*groupRadius
    plant(x+r*cos(az),z+r*sin(az),clip(shape+(rnd()-.5)*.54),TAU*rnd())
   }
  }
  for(const spread of [3.05,4.01,2.5,4.83,5.54,6.17]){
   if(cranberries.filter(a=>a.zone===zone.id).length>=bounds.berries)break
   for(let i=0;i<zone.path.length-1;i++){
    if(cranberries.filter(a=>a.zone===zone.id).length>=bounds.berries)break
    for(const side of [i%2?1:-1,i%2?-1:1]){
     const [x,z]=lateral(zone.path,i,.44+.17*rnd(),side*spread),s=datum(sampleSwamp,x,z,zone)
     if(!s||s.waterDepth>.011||s.pathDistance<2||s.blend<.44||hypot(x-ex,z-ez)<4.4||blocked(x,z,.4,zone.id)
       ||near(x,z,.95,a=>d2(a,x,z)<((a.collar??0)+.33)**2)||cranberries.some(a=>d2(a,x,z)<7.1**2))continue
     const idx=cranberries.filter(a=>a.zone===zone.id).length+1
     cranberries.push({id:zone.id+'-cranberry-'+idx,zone:zone.id,x,y:s.bed,z,scale:1.04+rnd()*.23,rotation:TAU*rnd()})
     break
    }
   }
  }
  if(cranberries.length-berryStart===bounds.berries){
   const [lead,offset]=berryShoulder[zone.id],[endX,endZ]=zone.path[1]
   const [x,z]=lateral(zone.path,0,lead/hypot(endX-ex,endZ-ez),offset),s=datum(sampleSwamp,x,z,zone)
   const dry=(a)=>a&&a.bed>a.waterY+.055&&Math.abs(a.bed-s.bed)<.09
   const late=cranberries.length-1
   if(s&&s.mudKind==='peat'&&s.bed>s.waterY+.10&&s.pathDistance>=2.1&&!blocked(x,z,.43,zone.id)
      &&!near(x,z,5.5,a=>d2(a,x,z)<(a.radius?a.radius+.55:(a.kind==='sphagnum'?.34:.53)*a.scale+.33)**2)
      &&!cranberries.some((a,i)=>i!==late&&d2(a,x,z)<7.1**2)
      &&Array.from({length:8},(_,i)=>i*TAU/8).every(a=>dry(datum(sampleSwamp,x+.39*cos(a),z+.39*sin(a),zone)))){
    // Retain every existing collection ID, shape and scale. The earlier
    // generated berry stays where it was; rehome just the last one.
    cranberries[late]={...cranberries[late],x,y:s.bed,z}
   }
  }
  backings.push({zone,start,trees:trees.length-start[0],plants:plants.length-start[1]})
 }
 const rootIndex=occupancyIndex(trees),byZone=new Map(),byCollider=new Map()
 for(const {zone} of backings){
  const view=Object.freeze(trees.filter(a=>a.zone===zone.id).map(Object.freeze))
  byZone.set(zone.id,view)
  byCollider.set(zone.id,Object.freeze(view.map(a=>Object.freeze([a.x,a.z,a.collar,a.height]))))
 }
 const none=Object.freeze([])
 return {trees:Object.freeze(trees),plants:Object.freeze(plants.map(Object.freeze)),
  cranberries:Object.freeze(cranberries.map(Object.freeze)),backings,
  anchors:(id)=>byZone.get(id)||none,obstacles:id=>byCollider.get(id)||none,
  blocked(x,z,r=0,zone){
  return rootIndex(x,z,r+1.35,a=>(!zone||a.zone===zone)&&d2(a,x,z)<(a.collar+r)**2)
 }}
}
function absHeight(a,b){return Math.abs(a-b)}

// Each of these exact source factories and original wind tracks is copied
// byte-for-byte from the approved "GOAT — болотные деревья" archive.
export function exactSwampTree(kind,lod=0){
 const model=models[kind]
 return readyTree(T,model.create(T,{seed:1,lod}),{id:model.spec.id,lod})
}
function prepInstances(original){
 original.updateMatrixWorld(true)
 const byMaterial=new Map()
 original.traverse(mesh=>{
  if(!mesh.isMesh)return
  const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone()
  g.applyMatrix4(mesh.matrixWorld)
  // Keep the approved archived topology, normals and vertex colour.
  if(!byMaterial.has(mesh.material))byMaterial.set(mesh.material,[])
  byMaterial.get(mesh.material).push(g)
 })
 return [...byMaterial.entries()].map(([mat,list])=>{
  if(list.length===1)return [list[0],mat]
  const merged=mergeGeometries(list)
  if(merged){for(const g of list)g.dispose();return [merged,mat]}
  return null
 }).filter(Boolean)
}
function idle(fn){
 if(typeof requestIdleCallback==='function')return requestIdleCallback(fn,{timeout:740})
 return setTimeout(fn,0)
}

export function makeSwampVegetation({scene,regions,sampleSwamp,blocked,renderLayer=0,schedule=idle}){
 const plan=planSwampVegetation(regions,sampleSwamp,{blocked})
 const bounds=plan.backings.map(a=>[a.zone,new T.Sphere(new T.Vector3(a.zone.x,1.6,a.zone.z),max(a.zone.rx,a.zone.rz)+16)])
 const root=new T.Group();root.name='Local swamp plants and woodland';root.layers.set(renderLayer);root.visible=false;scene.add(root)
 const frustum=new T.Frustum(),pv=new T.Matrix4(),sphere=new T.Sphere(),focus=new T.Vector3(),tmp=new T.Object3D(),tint=new T.Color()
 const formats=Array.from({length:models.length},()=>[null,null,null]),jobs=[],queued=new Set()
 const cfg={transparent:false,vertexColors:true,side:T.DoubleSide}
 const windClock={value:0},floraMaterial=new T.MeshLambertMaterial(cfg)
 floraMaterial.onBeforeCompile=shader=>{
  shader.uniforms.swampWindClock=windClock
  shader.vertexShader='uniform float swampWindClock; attribute float swampPlantFlex;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>',`#include <begin_vertex>
   #ifdef USE_INSTANCING
    vec2 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;
    float phase=dot(root,vec2(.31,.17));
    float flex=swampPlantFlex*(sin(swampWindClock*1.43+phase)*.057+sin(swampWindClock*2.7-phase)*.018);
    transformed.x+=flex; transformed.z+=flex*.54;
   #endif
   `)
 }
 const berryMaterial=new T.MeshStandardMaterial({...cfg,roughness:.43})
 const plantMeshes=new Map(),collectors=new Map()
 const nearGroups=Array.from({length:models.length},()=>[])
 let preparing=false
 const entered=new Set()
 const unitTreeCounts=models.map((_,kind)=>plan.trees.filter(a=>a.kind===kind).length)
 const bill={near:0,middle:0,far:0,plants:0,berries:0,waiting:0}
 function tone(a){const k=a.tone??1;tint.setRGB(k,k,k)}
 function stamp(mesh,i,a){
  const info=mesh.userData.swampSlots
  if(info.ids[i]===a.id)return
  info.ids[i]=a.id;info.dirty=true
  tmp.position.set(a.x,a.y,a.z);tmp.rotation.set(0,a.rotation,0);tmp.scale.setScalar(a.scale);tmp.updateMatrix()
  mesh.setMatrixAt(i,tmp.matrix);tone(a);mesh.setColorAt(i,tint)
 }
 function makePools(list,capacity,name){
  return list.map(([g,mat],idx)=>{
   const m=new T.InstancedMesh(g,mat,max(1,capacity));m.name=name+' '+idx
   m.frustumCulled=false;m.count=0;m.visible=false;m.layers.set(renderLayer);m.receiveShadow=true;m.castShadow=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   const ids=new Int32Array(m.instanceMatrix.count);ids.fill(-1)
   m.userData.swampSlots={ids,dirty:false};root.add(m)
   return m
  })
 }
 function prepare(k,level){
   if(formats[k][level])return
   const template=exactSwampTree(k,level),name='Swamp '+models[k].spec.id+' LOD'+level
   if(level===0)formats[k][level]={model:template}
   else{
    const pools=makePools(prepInstances(template),unitTreeCounts[k],name)
    template.traverse(m=>{if(m.isMesh)m.geometry.dispose()})
    formats[k][level]={pools}
   }
 }
 function run(){
  preparing=false
  const key=jobs.shift()
  if(key!==undefined)prepare(floor(key/3),key%3)
  if(jobs.length&&!preparing){preparing=true;schedule(run)}
 }
 function ensure(k,level){
  const id=k*3+level
  if(formats[k][level]||queued.has(id))return
  queued.add(id);jobs.push(id);jobs.sort((a,b)=>b%3-a%3)
  if(!preparing){preparing=true;schedule(run)}
 }
 function getFlora(kind){
  if(plantMeshes.has(kind))return plantMeshes.get(kind)
  const geo=makeSwampPlant(T,kind)
  const [m]=makePools([[geo,floraMaterial]],plan.plants.filter(a=>a.kind===kind).length,'Swamp plant '+kind)
  plantMeshes.set(kind,m);return m
 }
 function berries(){
  if(collectors.size||!plan.cranberries.length)return
  const shrub=makeSwampPlant(T,'cranberry-leaves'),fruit=makeSwampPlant(T,'cranberry-fruit')
  for(const a of plan.cranberries){
   const leaves=new T.Mesh(shrub,floraMaterial),berry=new T.Mesh(fruit,berryMaterial),bundle=new T.Group()
   bundle.position.set(a.x,a.y,a.z);bundle.rotation.y=a.rotation;bundle.scale.setScalar(a.scale);bundle.visible=false
   bundle.name=a.id;leaves.layers.set(renderLayer);berry.layers.set(renderLayer);bundle.layers.set(renderLayer)
   leaves.receiveShadow=true;berry.receiveShadow=true;bundle.add(leaves,berry);root.add(bundle)
   collectors.set(a.id,{bundle,berry,collected:false,row:a})
  }
 }
 const eaten=new Set()
 function setCranberryVisible(id,on){
  if(on)eaten.delete(id);else eaten.add(id)
  const c=collectors.get(id);if(c)c.berry.visible=on
 }
 function exactSlot(a,i,t,reduced){
  let at=nearGroups[a.kind][i]
  if(!at){
   const model=formats[a.kind][0].model.clone(true)
   const clip=formats[a.kind][0].model.animations[0],mixer=clip?new T.AnimationMixer(model):null
   if(mixer)mixer.clipAction(clip).play()
   model.traverse(o=>{o.layers.set(renderLayer);if(o.isMesh){o.castShadow=false;o.receiveShadow=true}})
   root.add(model);at=nearGroups[a.kind][i]={model,mixer,clip}
  }
  const {model,mixer,clip}=at
  model.visible=true;model.position.set(a.x,a.y,a.z);model.rotation.y=a.rotation;model.scale.setScalar(a.scale)
  if(mixer)mixer.setTime(reduced?0:(t*.90+a.id*.173)%clip.duration)
 }
 function visible(a,camera,pad=0){
  sphere.center.set(a.x,a.y+(a.height??.45)*.49,a.z)
  sphere.radius=hypot(a.radius??a.scale*.76,(a.height??.8)*.55)+pad
  return frustum.intersectsSphere(sphere)
 }
 const prev=new Int8Array(plan.trees.length);prev.fill(2)
 const candidates=[],work=plan.trees.map(a=>({a,d:0,tier:2})),usedExact=new Uint8Array(models.length)
 function hide(){
  root.visible=false
  for(const id of jobs)queued.delete(id)
  jobs.length=0
  bill.near=bill.middle=bill.far=bill.plants=bill.berries=bill.waiting=0
  return bill
 }
 function update(camera,dt=0,t=0,{local=false,zone=null,active=true,viewportHeight=720,reducedMotion=false,anchor=null}={}){
  if(!camera||!active)return hide()
  const eye=camera.position
  if(!bounds.some(([a,s])=>(!zone||!local||a.id===zone)&&s.distanceToPoint(eye)<(local?65:310)))return hide()
  root.visible=true;windClock.value=reducedMotion?0:t
  camera.updateMatrixWorld()
  pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(pv,camera.coordinateSystem,camera.reversedDepth)
  usedExact.fill(0);candidates.length=0
  bill.near=bill.middle=bill.far=bill.plants=bill.berries=0
  for(const models of formats)for(const part of models)for(const m of part?.pools||[]){m.count=0;m.visible=false}
  for(const list of nearGroups)for(const item of list)item.model.visible=false
  for(const m of plantMeshes.values()){m.count=0;m.visible=false}
  const localZone=local&&zone, mobile=viewportHeight<550,match=a=>!localZone||a.zone===zone
  const landing=localZone&&!entered.has(zone)
  // The actual top camera hovers 32 m from the walking target. Its pilot
  // distance must not substitute for the hero's distance to nearby crowns.
  const top=local&&camera.isOrthographicCamera
  const centre=top?(anchor?.isVector3?anchor:camera.getWorldDirection(focus).multiplyScalar(32).add(eye)):eye
  for(const item of work){
   const a=item.a
   if(!match(a))continue
   const range=d2(a,eye.x,eye.z),dy=(eye.y-a.y)
   const d=sqrt(range+dy*dy)
   if(d>365||!visible(a,camera,3.5))continue
   const old=prev[a.id],visual=top?sqrt(d2(a,centre.x,centre.z)):d
   const precise=top?visual<(old===0?16:13):visual<(old===0?32:26)
   const tier=local&&precise?0:d<(old<=1?91:76)?1:2
   // Landing directly from the map should never show a meadow with no trees.
   // First paint exact low crowns now; expensive source/wind waits for idle.
   if(landing)prepare(a.kind,2);else ensure(a.kind,2)
   if(d<112)ensure(a.kind,1)
   if(local&&visual<(top?23:42))ensure(a.kind,0)
   item.d=visual;item.tier=tier;candidates.push(item)
  }
  if(landing&&candidates.length)entered.add(zone)
  candidates.sort((a,b)=>a.d-b.d)
  let medium=0
  for(const {a,d,tier} of candidates){
   let lod=tier
   if(lod===0&&formats[a.kind][0]&&bill.near<(mobile?4:6)){
    exactSlot(a,usedExact[a.kind]++,t,reducedMotion);bill.near++;prev[a.id]=0;continue
   }
   if(lod===0)lod=1
   if(lod===1&&(!formats[a.kind][1]||medium>=(mobile?19:31)))lod=2
   const batch=formats[a.kind][lod]?.pools
   if(!batch)continue
   for(const m of batch){stamp(m,m.count++,a);m.visible=true}
   if(lod===1){medium++;bill.middle++}else bill.far++
   prev[a.id]=lod
  }
  const n=local?44:24
  for(const a of plan.plants){
   if(!match(a)||d2(a,eye.x,eye.z)>n*n||Math.abs(eye.y-a.y)>n*.83||!visible(a,camera,1.1))continue
   const m=getFlora(a.kind);stamp(m,m.count++,a);m.visible=true;bill.plants++
  }
  if(local){berries();for(const [id,b] of collectors){
   b.bundle.visible=match(b.row)&&d2(b.row,eye.x,eye.z)<39**2&&visible(b.row,camera,1)
   b.berry.visible=!eaten.has(id)
   if(b.bundle.visible&&b.berry.visible)bill.berries++
  }}else for(const b of collectors.values())b.bundle.visible=false
  function commit(m){
   const info=m.userData.swampSlots
   if(info.dirty){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;info.dirty=false}
  }
  for(const models of formats)for(const part of models)for(const m of part?.pools||[])commit(m)
  for(const m of plantMeshes.values())commit(m)
  bill.waiting=jobs.length
  return bill
 }
 return {...plan,root,update,setCranberryVisible,drawStats:()=>({...bill})}
}
