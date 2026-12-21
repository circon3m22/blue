import { keepAuthoredCrownOriginal } from './south-beach-authored-canopy-policy.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {cottages} from '../cottages.js'
import {crab} from '../crabs.js'
import {shore} from './shore.js'
import {ground,seabed,sampleSouthBeachGrowth} from './terrain.js'
import {southBeachArt} from './south-beach-art.js'
import {southBeachStones} from './south-beach-stones.js'
import {createSouthBeachPropPhysics} from './south-beach-prop-physics.js'
import {drawSourcePalm,drawSourceShrub,drawSourceDetail,sourceVegetation} from './south-beach-vegetation.js'
import {beachMeshBounds,beachVisibility,indexExactBeachMesh} from './south-beach-lod.js'
import {makeGrowthFootprints,reservedSouthGrowth,SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import {decorateSouthBeachGround,mountSouthBeachPetals} from './south-beach-original-groundlife.js'
// Model builders from GOAT main.js, beach.js and shrubs.js, adapted for
// instanced placement along the bay instead of a fixed miniature island.
const {sin,cos,PI,abs,sqrt,hypot,max,min}=Math, tau=2*PI,V=T.Vector3
const GARDEN_REACH=64
let seed=557
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)]
function group(p,x=0,y=0,z=0){
 const g=new T.Group();p.add(g);g.position.set(x,y,z);return g
}
export function resort(scene,audio={play(){}}){
const height=ground
const world=new T.Group(),mats=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,8,6),rock=new T.DodecahedronGeometry(1)
function mesh(p,geo,color=0x218581,x,y,z,w=1,h=1,d=1){
 if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color,side:T.DoubleSide}))
 const m=new T.Mesh(geo,mats.get(color));m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m
}
const box=(p,c,...a)=>mesh(p,cube,c,...a),ball=(p,c,...a)=>mesh(p,sphere,c,...a),blob=(p,c,...a)=>mesh(p,rock,c,...a)
const cylinders=new Map()
function tube(p,c,x,y,z,rt,rb,h,n=16){
 const key=rt/rb+':'+n
 if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(rt/rb,1,1,n))
 return mesh(p,cylinders.get(key),c,x,y,z,rb,h,rb)
}
function rod(p,c,a,b,r){
 const v=b.clone().sub(a),m=tube(p,c,...a.clone().lerp(b,.5),r,r,v.length(),8)
 m.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());return m
}
const obstacles=[],{furniture,bushes}=createSouthBeachPropPhysics({obstacles,audio}),reefs=[],navy=0x20344b,wood=0x8a4750,white=0xffeed2
const homes=cottages({scene,group,box,tube,ball,blob,obstacles,height,audio})
function house(x,z,angle,col){
 const g=group(world,x,height(x,z),z);g.rotation.y=angle
 const {roof:cover,front,back,left,right}=homes.create(g,angle,col)
 box(g,wood,0,.09,0,3.93,.92,3.1)
 for(const s of [-1,1]){
   const wall=s>0?right:left
   for(const v of [-1,1])box(wall,wood,s*1.84,1.44,1.45*v,.16,2.29,.17)
   for(let i=0;i<8;i++)box(cover,wood,s*1.86,2.65+.135*i,0,.12,.14,2.76-i*.345)
   // A porthole on each gable catches the sky from the overhead camera.
   for(const [offset,r,color] of [[1.925,.58,wood],[1.966,.52,0xffd789],[2,.445,navy],[2.014,.378,0x297583]]){
     tube(wall,color,s*offset,1.746,0,r,r,.06,20).rotation.z=PI/2
   }
   box(wall,white,s*2.052,1.746,0,.06,.073,.82)
   box(wall,white,s*2.052,1.746,0,.06,.82,.073)
   box(wall,wood,s*2.04,1.08,0,.31,.14,1.44)
   for(let j=0;j<9;j++){
     const z=(j-4)*.154
     blob(wall,0x157264,s*2.15,1.18,z,.13,.11,.14)
     blob(wall,j%3?0xff653b:0xffe270,s*2.19,1.27+.064*cos(j*2),z,.077,.082,.08)
   }
   const roof=group(cover,0,3.07,s*.92);roof.rotation.x=s*.61
   box(roof,wood,0,0,0,4.64,.15,2.31)
   // Overlapping ceramic shingles, with their own shadowed lips.
   for(let j=0;j<7;j++)for(let i=-6;i<=6;i++){
     const tint=new T.Color(col).multiplyScalar([.78,1.04,.91,1.17,1][(i*7+j*j+62)%5])
     const z=s*(j-3)*.338
     const tile=group(roof,i*.35+(j%2-.5)*.094,.157,z)
     tile.rotation.x=-s*.18
     const ridge=tube(tile,tint.getHex(),0,-.045,0,.18,.18,.389,12)
     ridge.scale.z=.147;ridge.rotation.x=PI/2
   }
   for(const side of [-1,1])box(roof,0xffda8c,side*2.35,.13,0,.106,.23,2.49)
   box(roof,0xffdf99,0,.027,s*1.16,4.84,.086,.12)
   for(const t of [-1,1]){
     box(t>0?front:back,navy,1.16*s,1.59,1.48*t,.91,1,.12)
     box(t>0?front:back,0x429aaa,1.16*s,1.59,1.52*t,.76,.81,.07)
     box(t>0?front:back,white,1.16*s,1.59,1.56*t,.06,.87,.06)
     box(t>0?front:back,white,1.16*s,1.59,1.56*t,.78,.06,.06)
     box(t>0?front:back,col,1.16*s,1.08,1.56*t,1,.11,.31)
   }
 }
 // Painted shutters, planter boxes and signal pennants under the eaves.
 for(const side of [-1,1]){
   for(const a of [-1,1]){
     box(front,col,1.16*side+.565*a,1.59,1.53,.21,.97,.09)
     for(let k=0;k<6;k++)box(front,0xffd480,1.16*side+.565*a,1.25+k*.137,1.58,.18,.024,.039)
   }
   box(front,wood,1.16*side,1.01,1.68,1.04,.23,.26)
   for(let j=0;j<8;j++){
     const u=1.16*side-.46+j*.13
     blob(front,0x17866b,u,1.18,1.73,.14,.12,.14)
     blob(front,j%2?0xff425b:0xffbd30,u,1.26+.066*sin(j*4),1.81,.07,.07,.07)
   }
   box(front,wood,side*1.92,1.33,1.89,.12,2.33,.12)
 }
 for(let i=0;i<13;i++){
   const u=(i-6)*.29,y=2.58+.08*u*u
   rod(front,navy,new V(u-.16,y-.024*u,1.94),new V(u+.16,y+.024*u,1.94),.017)
   const color=[0xffcf33,0x19bbc0,0xff5960,0xffefb4][i%4]
   for(let k=0;k<4;k++)box(front,color,u,y-.05-.068*k,1.94,.229-k*.054,.073,.023)
 }
 for(let i=0;i<3;i++)box(g,wood,0,.38-i*.15,1.7+i*.24,1.36,.18,.38)
}
 const pale=0xfff3cf,oak=0xab6350,teal=0x009b9c,red=0xff483f
 function chair(x,z,angle,paint){
   const g=group(world,x,height(x,z),z)
   g.rotation.y=angle
   for(const s of [-1,1]){
     for(const v of [-1,1])rod(g,oak,new T.Vector3(s*.47,-.15,v*.68),new T.Vector3(s*.47,.42,-v*.72),.048)
     rod(g,oak,new T.Vector3(s*.47,.4,-.37),new T.Vector3(s*.47,1.14,-1.03),.05)
   }
   for(let i=-3;i<=3;i++){
     const c=i%2?paint:pale
     box(g,c,i*.132,.396,.21,.133,.076,1.23)
     box(g,c,i*.132,.753,-.705,.133,.08,.99).rotation.x=.84
   }
   box(g,pale,0,1.068,-.887,.71,.136,.29).rotation.x=.84
 }
 function parasol(x,z,color){
   const pole=group(world,x,height(x,z),z)
   tube(pole,oak,0,1.31,0,.043,.053,2.8)
   const top=group(pole,0,2.65,0);top.rotation.z=.14
   ball(top,0xffbd36,0,.04,0,.092,.11,.092)
   for(let i=0;i<12;i++){
     const p=(j,r,y)=>[cos(j*PI/6)*r,y,sin(j*PI/6)*r]
     const a=p(i,.84,-.19),b=p(i+1,.84,-.19),c=p(i,1.55,-.56),d=p(i+1,1.55,-.56)
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,...b,...a,...a,...b,...c,...b,...d,...c,...c,...d,...p(i+.5,1.55,-.74)],3))
     geo.computeVertexNormals()
     // Use the island material so each canopy can be hidden independently.
     const panel=box(top,i%2?color:pale,0,0,0,1,1,1);panel.geometry=geo
     rod(top,pale,new T.Vector3(...a),new T.Vector3(...c),.017)
   }
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const source=sourceVegetation(),breeze=source.material,timer=source.clock,walker=source.paws
 // Merge construction primitives by movable layer, retaining the sliding
 // doors and roof cutaways. Templates stay in local coordinates.
 function bake(root){
  root.updateMatrixWorld(true)
  const layers=new Map()
  root.traverse(m=>{
   if(!m.isMesh)return
   let parent=m
   while(parent!==root&&!parent.userData.layer)parent=parent.parent
   const id=parent.userData.layer||0
   const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
   g.applyMatrix4(m.matrixWorld);g.deleteAttribute('uv')
   const n=g.attributes.position.count,cs=new Float32Array(n*3)
   for(let j=0;j<cs.length;j+=3)m.material.color.toArray(cs,j)
   if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(cs,3))
   if(!g.attributes.flex)g.setAttribute('flex',new T.BufferAttribute(new Float32Array(n),1))
   if(!layers.has(id))layers.set(id,[])
   layers.get(id).push(g)
  })
  root.clear()
  return Array.from(layers,([id,parts])=>[id,mergeGeometries(parts)])
 }
 const blocks=[],sites=[]
 for(const [x,z,angle,col] of [
  [1060,2450,.38,red],[1075,2441,.12,teal],[1096,2446,-.25,0xf5a536],[1115,2457,-.52,red],
  [956,shore(956)-54,.46,teal],[1043,shore(1043)-43,.22,0xff9834],
  [1080,shore(1080)-37,0,red],[1094,shore(1094)-40,-.22,teal],
  [1190,shore(1190)-42,.19,0xf59638],[1310,shore(1310)-44,-.16,red],
  [1420,shore(1420)-57,-.49,teal],[1530,shore(1530)-59,-.76,red]]){
   house(x,z,angle,col);sites.push([x,z])
   const meshes=[]
   for(const [id,g] of bake(world)){
    const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true
    scene.add(m);meshes.push(m)
    if(id)homes.parts.get(id).push(m)
   }
   const door=homes.houses.at(-1).door
   blocks.push({x,z,meshes,door})
 }
 const templates=[]
 function template(fn){
  fn();templates.push(bake(world)[0][1]);return templates.length-1
 }
 const trees=[0,1,2].map(i=>template(()=>drawSourcePalm({world,group,tube,mesh,rnd},4.7+i*.62)))
 const plants=[0,1,2].map(i=>templates.push(drawSourceShrub(i,rnd))-1)
 const sets=[red,teal].map(c=>({
  c,parasolId:template(()=>parasol(0,0,c)),chairId:template(()=>chair(0,0,0,c))
 }))
 const boulder=template(()=>{
  for(let i=0;i<6;i++)blob(world,i%2?0x805650:0x9c7563,cos(i)*1.25,-.28,sin(i)*.78,1.34,.87+rnd(),1.12).rotation.x=i
 })
 const shell=template(()=>{
   for(let k=0;k<5;k++)blob(world,0xf57549,.09*sin(k*tau/5),.03,.09*cos(k*tau/5),.043,.032,.124).rotation.y=k*tau/5
 })
 const tuft=template(()=>{
  for(let i=0;i<28;i++)rnd() // match the old placement stream, not the removed model
  let seed=90302
  drawSourceDetail('sprout',{world,blob,box,mesh,rnd:()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
 })
 const dummy=new T.Object3D(),bins=new Map()
 function place(id,x,z,scale=1,angle=rnd()*tau,y=height(x,z)){
  const key=id+':'+floor(x/48)
  if(!bins.has(key))bins.set(key,{id,items:[]})
  dummy.position.set(x,y,z);dummy.scale.setScalar(scale);dummy.rotation.y=angle;dummy.updateMatrix()
  const matrix=dummy.matrix.clone()
  bins.get(key).items.push(matrix)
  return matrix
 }
 function floor(n){return Math.floor(n)}
 const reserved=[]
 for(const x of [927,936,1011,1047,1065,1073,1088,1097,1150,1159,1221,1277,1350,1364,1430,1510,1519,1581]){
  const z=shore(x)-14-rnd()*4
  const {c,parasolId,chairId}=pick(sets),a=-Math.atan((shore(x+1)-shore(x-1))*.5)
  furniture.add({matrix:place(parasolId,x,z,1,a),pole:true,paint:c})
  for(const [u,v,b] of [[-1.16,.91,.19],[1.16,.85,-.22]]){
   const east=x+u*cos(a)+v*sin(a),north=z-u*sin(a)+v*cos(a)
   furniture.add({matrix:place(chairId,east,north,1,a+b),paint:c})
  }
  reserved.push([x,z])
 }
 const art=southBeachArt({scene,world,template,place,group,blob,box,mesh,rod,obstacles,sites,reserved,trees,plants,tuft,shell,boulder,homes,height,bed:seabed})
 const geology=southBeachStones({world,template,place,mesh,height,bed:seabed,sites,reserved,obstacles})
 for(const [id,limits] of geology.detailLimits)art.detailLimits.set(id,limits)
 for(const id of geology.windDetails){art.windDetails.add(id);art.plantKinds.set(id,'grass')}
 // Far silhouettes share the very same transforms as the close models.
 const crowns=trees.map((_,i)=>template(()=>{
  const h=4.7+i*.62
  tube(world,0x905043,h*.063,h*.47,0,.127,.225,h,5).rotation.z=-.135
  for(let j=0;j<9;j++){
   const a=j*2.4,r=j<4?.81:1.04
   const leaf=blob(world,j<4?0x71bc52:0x148569,h*.135+cos(a)*r,h+(j<4?0:-.63),sin(a)*r,1.44,.178,.49)
   leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=j<4?.11:-.35
  }
 }))
 const scrub=template(()=>{
  for(let j=0;j<3;j++)blob(world,[0x2d8147,0x539d44,0x21643b][j],.29*cos(j*2.1),.29,.29*sin(j*2.1),.57,.43,.49)
 })
 // Keep water spray anchored to the submerged subset of the actual rocks.
 for(const {id,items} of bins.values())if(id===boulder)for(const m of items){
  const pos=new V().setFromMatrixPosition(m)
  if(seabed(pos.x,pos.z)<0)reefs.push({position:pos,scale:new V().setFromMatrixScale(m)})
 }
 // Read-only footprints of the already authored meshes. They neither add
 // gameplay collision nor alter the template/layout random stream.
 const hardGardenBlocks=makeGrowthFootprints(obstacles.map(([x,z,r])=>[x,z,r+.19]))
 const groundCoverBlocks=obstacles.map(([x,z,r])=>[x,z,r+.09])
 for(const {id,items} of bins.values()){
  const shrub=plants.includes(id),soft=art.windDetails.has(id)||id===tuft
  if(!shrub&&!soft)continue
  const geo=templates[id]
  if(!geo.boundingBox)geo.computeBoundingBox()
  const {min,max}=geo.boundingBox
  const r=Math.min(shrub?1.38:.38,Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z))*.78)
  for(const {elements:a} of items)groundCoverBlocks.push([a[12],a[14],r*Math.hypot(a[0],a[2])])
 }
 const bareCover=makeGrowthFootprints(groundCoverBlocks)
 const hardOccupancy=(x,z,r)=>reservedSouthGrowth(x,z,r)||hardGardenBlocks(x,z,r)
 const garden=decorateSouthBeachGround({world,template,place,mesh,blob,box,height,sampleGrowth:sampleSouthBeachGrowth,
  occupancy:(x,z,r)=>hardOccupancy(x,z,r)||bareCover(x,z,r),hardOccupancy,softHabitat:bareCover})
 const vegetationOccupancy=makeGrowthFootprints([...groundCoverBlocks,...garden.footprints])
 const petals=mountSouthBeachPetals(scene,height,{renderLayer:SOUTH_GROWTH_RENDER_LAYER})
 // A subpixel foliage bed shrinks into its turf; there is no hard visible
 // perspective cut or extra shadow/reflection pass. Fixed top is unchanged.
 const gardenInk=breeze.clone(),nativeInk=breeze.onBeforeCompile
 gardenInk.customProgramCacheKey=()=> 'goat-original-groundlife-fade'
 gardenInk.onBeforeCompile=(shader,renderer)=>{
  nativeInk.call(breeze,shader,renderer)
  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
   if(!isOrthographic){
    vec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
    transformed*=1.-smoothstep(37.,${GARDEN_REACH.toFixed(1)},distance(cameraPosition,root));
   }
   #include <project_vertex>`)
 }
 const crownKinds=new Map(trees.map((id,i)=>[id,i]))
 let broad=3
 for(const id of art.treeLods.keys())crownKinds.set(id,broad++)
 // This getter is used by the build-time bake only; entering the live
 // resort allocates no second set of transforms.
 function crownLayout(){
  const rows=[]
  for(const {id,items} of bins.values())if(crownKinds.has(id)){
   const kind=crownKinds.get(id)
   for(const {elements:[a,,c,,,s,,,,,,,x,y,z]} of items)rows.push([kind,x,y,z,a,c,s].map(Math.fround))
  }
  return rows
 }
 const poseFor=(matrix,t)=>furniture.pose(bushes.pose(matrix,t),t)
 const batches=[],visibility=beachVisibility(),fullTypes=new Map()
 let fullGroups=null,wasLocal=false
 for(const {id,items} of bins.values()){
  const gardenDetail=garden.ids.has(id)
  const build=(index,material)=>{
   const m=new T.InstancedMesh(templates[index],material,items.length)
   if(material===breeze)m.customDepthMaterial=source.depth
   if(gardenDetail)m.layers.set(SOUTH_GROWTH_RENDER_LAYER)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   items.forEach((v,i)=>m.setMatrixAt(i,v))
   m.computeBoundingSphere();m.receiveShadow=true
   if(gardenDetail){m.visible=false;m.count=0}
   scene.add(m);return m
  }
  const palm=id<3,soft=id>=3&&id<6?'shrub':art.windDetails.has(id)||id===tuft?(art.plantKinds?.get(id)||'grass'):null
  if(soft)for(const matrix of items)bushes.add(matrix,{kind:soft})
  const tropical=art.treeLods?.get(id)
  const wind=gardenDetail||palm||Boolean(soft)||tropical!==undefined,dynamic=Boolean(soft)||sets.some(v=>v.parasolId===id||v.chairId===id)
  const m=build(id,gardenDetail?gardenInk:wind?breeze:mat),far=tropical!==undefined?build(tropical,mat):id<6?build(palm?crowns[id]:scrub,mat):null
  const [limit,horizon]=(gardenDetail?[GARDEN_REACH,GARDEN_REACH]:art.detailLimits.get(id))??[palm?42:id<6?19:id===shell?27:id===tuft?34:104,palm?355:93]
  if(!fullTypes.has(id))fullTypes.set(id,{m,total:0,groups:null,gardenDetail})
  const type=fullTypes.get(id);type.total+=items.length
  batches.push({m,far,items,limit,horizon,type,gardenDetail,crownKind:crownKinds.get(id),viewBounds:beachMeshBounds(m.geometry,items,{wind}),dynamic,previousFull:[],previousFar:[]})
 }
 const crabs=[]
 for(const x of [1077,1084,925,999,1050,1128,1170,1203,1250,1331,1390,1480,1550,1599]){
  const a=crab({scene,group,rod,blob,ball,box},x===1203)
  a.root.scale.setScalar(.6);crabs.push({...a,x,z:shore(x)-6-rnd()*3})
 }
 // Keep every selected original, batching by exact template and shadow
 // ownership instead of one draw per retained x strip. Flight remains on
 // the old batch ordering and buffers. All culling is still per instance.
 function combineLocal(){
  const groups=[]
  for(const type of fullTypes.values()){
   const {m,total,gardenDetail}=type,geometry=gardenDetail?m.geometry:indexExactBeachMesh(m.geometry)
   type.groups=[false,true].map(cast=>{
    const mesh=new T.InstancedMesh(geometry,m.material,total)
    mesh.customDepthMaterial=m.customDepthMaterial;mesh.layers.mask=m.layers.mask;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow=true;mesh.castShadow=cast;mesh.frustumCulled=false
    mesh.visible=false;mesh.count=0;scene.add(mesh)
    const group={mesh,n:0,dirty:false,slots:[],moving:[]}
    groups.push(group);return group
   })
  }
  return groups
 }
 function localFrame(pos,t,perspective){
  const groups=fullGroups??=combineLocal()
  for(const g of groups){g.n=0;g.dirty=false}
  for(const {m,far,items,type,viewBounds,dynamic,gardenDetail} of batches){
   m.visible=false
   if(far)far.visible=false
   const b=m.boundingSphere,d=pos.distanceTo(b.center)-b.radius,cast=!gardenDetail&&d<28
   if(gardenDetail&&perspective&&d>=GARDEN_REACH||!visibility.batch(viewBounds,cast,dynamic))continue
   const g=type.groups[Number(cast)]
   for(let i=0;i<items.length;i++){
    const matrix=items[i]
    if(gardenDetail&&perspective){
     const a=matrix.elements
     if((a[12]-pos.x)**2+(a[13]-pos.y)**2+(a[14]-pos.z)**2>=GARDEN_REACH**2)continue
    }
    if(furniture.isBroken(matrix))continue
    const posed=dynamic?poseFor(matrix,t):matrix,moving=posed!==matrix
    if(!visibility.model(viewBounds,i,cast,moving?posed:null))continue
    const n=g.n++
    if(g.slots[n]!==matrix||g.moving[n]||moving){
     g.slots[n]=matrix;g.moving[n]=moving;g.mesh.setMatrixAt(n,posed);g.dirty=true
    }
   }
  }
  for(const {mesh,n,dirty} of groups){
   mesh.visible=n>0;mesh.count=n
   if(dirty)mesh.instanceMatrix.needsUpdate=true
  }
  wasLocal=true
 }
 function updateVisibility(pos,camera=null,{externalCrowns=false,flightCamera=null}={}){
  const t=timer.value
  if(camera&&visibility.prepare(camera)){localFrame(pos,t,camera.isPerspectiveCamera);return}
  const filterGarden=flightCamera&&visibility.prepare(flightCamera)
  if(wasLocal){for(const {mesh} of fullGroups)mesh.visible=false;wasLocal=false}
  for(const {m,far,items,limit,horizon,dynamic,previousFull,previousFar,crownKind,gardenDetail,viewBounds} of batches){
   const b=m.boundingSphere,d=pos.distanceTo(b.center)-b.radius,cast=!gardenDetail&&d<28
   const handled=externalCrowns&&crownKind!==undefined
   let nearCount=0,farCount=0,movedFull=false,movedFar=false
   const gardenInFlight=gardenDetail&&filterGarden
   if(d<(far&&!handled?horizon:limit)&&(!gardenInFlight||visibility.batch(viewBounds)))for(let i=0;i<items.length;i++){
    if(gardenInFlight&&!visibility.model(viewBounds,i))continue
    const matrix=items[i],e=matrix.elements
    if(furniture.isBroken(matrix))continue
    const posed=dynamic?poseFor(matrix,t):matrix
    const r=(pos.x-e[12])**2+(pos.y-e[13])**2+(pos.z-e[14])**2
    if(handled?keepAuthoredCrownOriginal(pos,crownKind,Math.fround(e[12]),Math.fround(e[13]),Math.fround(e[14]),false):r<limit*limit){
     if(dynamic||previousFull[nearCount]!==i){previousFull[nearCount]=i;m.setMatrixAt(nearCount,posed);movedFull=true}
     nearCount++
    }else if(far&&!handled&&r<horizon*horizon){
     if(dynamic||previousFar[farCount]!==i){previousFar[farCount]=i;far.setMatrixAt(farCount,posed);movedFar=true}
     farCount++
    }
   }
   m.visible=nearCount>0;m.count=nearCount;m.castShadow=cast
   if(movedFull)m.instanceMatrix.needsUpdate=true
   if(far){
    far.visible=farCount>0;far.count=farCount
    if(movedFar)far.instanceMatrix.needsUpdate=true
   }
  }
 }
 function update(pos,dt,t,p,yaw,local=false,camera=null,motion=null){
  timer.value=t;walker.value.copy(p);art.update(pos,dt,t,p)
  bushes.update(dt,t,p,motion?.v,motion?.rolling,motion?.active)
  const hit=bushes.lastImpulse;source.impact.value.set(hit.x,hit.z,Number.isFinite(hit.time)?hit.time:-1e6,hit.power)
  updateVisibility(pos,local?camera:null,{externalCrowns:motion?.externalCrowns,flightCamera:motion?.flightCamera})
  for(const {x,z,meshes,door} of blocks){
   const visible=hypot(pos.x-x,pos.z-z,pos.y)<134
   for(const m of meshes)m.visible=visible
   door.parent.visible=visible
  }
  const inside=homes.visit(p,dt,-yaw)
  petals(pos,t,local&&!inside)
  for(const {x,z,meshes} of blocks)if(hypot(pos.x-x,pos.z-z,pos.y)>=134)for(const m of meshes)m.visible=false
  for(const a of crabs){
   a.root.visible=!(local&&Math.abs(a.x-1080)<32)&&hypot(a.x-pos.x,a.z-pos.z,pos.y)<26
   if(!a.root.visible)continue
   const x=a.x+sin(t*.72+a.x)*1.85,z=a.z+sin(t*.39+a.x)
   a.root.position.set(x,height(x,z),z);a.root.rotation.y=.27*sin(t+a.x);a.pose(6*t,hypot(x-p.x,z-p.z)<2?1:0,0)
  }
  return inside
 }
 return {obstacles,homes,update,updateVisibility,furniture,bushes,reefs,fauna:art.fauna,vegetationOccupancy,get crownPlacements(){return crownLayout()}}
}
