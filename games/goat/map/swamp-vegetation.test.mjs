import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ground,seabed,terrain,sampleSwamp} from './terrain.js'
import {SWAMP_ZONES} from './swamp-zones.js'
import {beachViews} from './south-beach-camera.js'
import {exactSwampTree,makeSwampVegetation,planSwampVegetation} from './swamp-vegetation.js'
import {swampPlantKinds,makeSwampPlant} from './swamp-plants.js'

terrain(new T.Scene())
const plan=planSwampVegetation(SWAMP_ZONES,sampleSwamp)
const triangles=g=>(g.index?.count??g.attributes.position.count)/3

test('The approved trees use the matching 15 archive LOD geometries and wind tracks',()=>{
 const expected=[[4419,1394,320],[4088,1178,304],[4378,1362,320],[4277,1388,316],[4484,1364,316]]
 for(let k=0;k<expected.length;k++)for(let lod=0;lod<3;lod++){
  const original=exactSwampTree(k,lod)
  let count=0
  original.traverse(m=>{if(m.isMesh){
   assert.ok(m.material.vertexColors&&!m.material.transparent)
   count+=triangles(m.geometry)
  }})
  assert.equal(count,expected[k][lod])
  assert.equal(original.animations.length,lod===0?1:0)
 }
})

test('All swamp stems, plants and berries stay in their own habitats and outside walk clearance',()=>{
 const repeated=planSwampVegetation(SWAMP_ZONES,sampleSwamp)
 assert.deepEqual(plan.trees,repeated.trees);assert.deepEqual(plan.plants,repeated.plants);assert.deepEqual(plan.cranberries,repeated.cranberries)
 for(const zone of SWAMP_ZONES){
  const found=plan.anchors(zone.id),obstacles=plan.obstacles(zone.id)
  assert.ok(found.length>=100&&obstacles.length===found.length)
  assert.ok(Object.isFrozen(found)&&Object.isFrozen(obstacles))
  assert.equal(new Set(found.map(a=>a.kind)).size,zone.id==='mangrove'?4:1)
  assert.ok(found.filter(a=>sampleSwamp(a.x,a.z).waterDepth>.05).length>=12)
  const aquatic=plan.plants.filter(a=>a.zone===zone.id&&a.kind==='water-lily')
  assert.ok(zone.id==='marsh'?aquatic.length>=7:aquatic.length===0)
  for(const a of aquatic)assert.equal(a.y,zone.waterY+.018)
  for(const a of found){
   const b=sampleSwamp(a.x,a.z)
   assert.ok(b.id===zone.id&&b.pathDistance>=3.35+a.radius&&b.waterDepth<.87);assert.equal(a.y,b.bed-.04)
   assert.ok(plan.blocked(a.x,a.z,.31,zone.id))
   assert.ok(!plan.blocked(a.x,a.z,.31,zone.id==='marsh'?'mangrove':'marsh'))
  }
  for(let i=1;i<zone.path.length;i++){
   const a=zone.path[i-1],b=zone.path[i]
   for(let j=0;j<=16;j++){const u=j/16
    assert.ok(!plan.blocked(a[0]+u*(b[0]-a[0]),a[1]+u*(b[1]-a[1]),.6,zone.id))
   }
  }
  const picked=plan.cranberries.filter(a=>a.zone===zone.id)
  assert.ok(picked.length>=4)
  for(const a of picked){
   const b=sampleSwamp(a.x,a.z)
   assert.ok(b.waterDepth<=.011&&b.pathDistance>=2&&b.pathDistance<6.2&&!plan.blocked(a.x,a.z,.4,zone.id))
   assert.equal(a.y,b.bed)
  }
  assert.ok(plan.plants.filter(a=>a.zone===zone.id).length>400)
 }
 assert.equal(plan.blocked(1080,2490,4),false)
 assert.ok(plan.anchors('beach').length===0&&plan.obstacles('beach').length===0)
})

test('Understory has real independent blades, stems, moss and berry geometry and bounded counts',()=>{
 for(const id of [...swampPlantKinds,'cranberry-leaves','cranberry-fruit']){
  const g=makeSwampPlant(T,id),p=g.attributes.position
  g.computeBoundingBox()
  assert.ok(triangles(g)>28&&triangles(g)<370,id)
  assert.ok(g.boundingBox.max.y>0&&g.boundingBox.max.x-g.boundingBox.min.x>.12)
  assert.equal(g.attributes.color.count,p.count);assert.equal(g.attributes.swampPlantFlex.count,p.count)
  const {min,max}=g.boundingBox
  assert.ok([min.x,min.y,min.z,max.x,max.y,max.z].every(Number.isFinite))
  const n=g.attributes.normal
  for(let i=0;i<n.count;i++){
   const x=n.getX(i),y=n.getY(i),z=n.getZ(i)
   assert.ok(x*x+y*y+z*z>.5,id+' degenerate vertex '+i)
  }
 }
})

test('A direct local landing starts with opaque trees; exact near LOD is bounded, and assets never draw on beach',()=>{
 const scene=new T.Scene(),queue=[]
 const layer=makeSwampVegetation({scene,regions:SWAMP_ZONES,sampleSwamp,renderLayer:4,schedule:fn=>queue.push(fn)})
 const camera=new T.PerspectiveCamera(54,16/9,.06,1100)
 for(const zone of SWAMP_ZONES){
  const [x,z]=zone.entry
  camera.position.set(x+4,10,z+6);camera.lookAt(x-5,.6,z-8);camera.updateMatrixWorld()
  const opts={local:true,zone:zone.id,viewportHeight:390}
  let info=layer.update(camera,.016,0,opts)
  assert.ok(layer.root.visible&&info.far>40&&info.near===0)
  while(queue.length)queue.shift()()
  info=layer.update(camera,.016,1,opts)
  assert.ok(info.near>0&&info.near<=4&&info.middle<=19&&info.plants>20)
  const versions=()=>layer.root.children.filter(a=>a.isInstancedMesh).map(a=>a.instanceMatrix.version)
  const before=versions();layer.update(camera,.016,1.016,opts);assert.deepEqual(versions(),before)
  assert.ok(layer.root.children.every(a=>a.layers.isEnabled(4)))
  const berry=layer.cranberries.find(a=>a.zone===zone.id)
  const berryNode=layer.root.getObjectByName(berry.id)
  assert.ok(berryNode&&berryNode.children[1].visible)
  layer.setCranberryVisible(berry.id,false);layer.update(camera,.016,1.032,opts)
  assert.equal(berryNode.children[1].visible,false)
  assert.equal(berryNode.children[0].visible,true)
  const view=beachViews({ground,seabed})
  const [X,Z]=zone.path[1],Y=seabed(X,Z),avatar=new T.Vector3(X,Y,Z)
  view.resize(1008,567);view.reset(avatar)
  const top=view.frame(avatar,.016,null)
  layer.update(top,.016,2,{...opts,anchor:avatar})
  while(queue.length)queue.shift()()
  const photo=layer.update(top,.016,2.1,{...opts,anchor:avatar})
  assert.ok(top.isOrthographicCamera&&photo.near>0&&photo.near<=4,
   'the actual 32-m top camera still selects nearby archive LOD0')

 }
 camera.position.set(1080,7,2488)
 const info=layer.update(camera,.016,3,{local:false,viewportHeight:390})
 assert.equal(layer.root.visible,false);assert.equal(info.far+info.near+info.middle+info.plants,0)
})
