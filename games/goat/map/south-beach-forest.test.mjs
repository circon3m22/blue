import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {shore,across} from './shore.js'
import {makeSouthBeachForest,planSouthBeachForest} from './south-beach-forest.js'

const grass=(x,z)=>{
 const s=across(x,z)
 return x>835&&x<1655&&s<-108&&s>-214&&Math.abs(x-1212)>8&&Math.abs(x-983)>6&&Math.hypot(x-1380,z-2393)>22? .94:0
}
const slope=(x,z)=>7+.019*(x-1200)+.022*(z-2400)
const setback=(x,z,r)=>Math.hypot(x-1105,z-2412)<6+r
const options={height:slope,occupancy:setback}

test('The southern forest uses fixed anchors, mixed species and dry greens between exclusions',()=>{
 const plan=planSouthBeachForest(grass,options)
 assert.ok(plan.layout.length>620&&plan.layout.length<=1800)
 assert.deepEqual(plan.layout,planSouthBeachForest(grass,options).layout)
 assert.notDeepEqual(plan.layout,planSouthBeachForest(grass,{...options,seed:87}).layout)
 assert.equal(planSouthBeachForest(()=>0).layout.length,0)
 assert.ok(new Set(plan.layout.map(t=>t.kind)).size===3&&plan.tiles.length>35)
 let inside=0
 for(const a of plan.layout){
  const {x,y,z,scale,root,radius,rotation,kind}=a
  assert.equal(y,slope(x,z));assert.ok(scale>=.77&&scale<=1.22&&rotation>=0&&rotation<Math.PI*2)
  assert.ok(grass(x,z)>0&&!setback(x,z,radius)&&root<radius)
  assert.ok(Math.abs(x-1212)>8+radius&&Math.abs(x-983)>6+radius)
  assert.ok(plan.occupied(x,z)&&plan.coverageAt(x,z)>.5)
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4
   assert.ok(grass(x+radius*Math.cos(a),z+radius*Math.sin(a))>0)
  }
  if(kind===1||kind===2)inside++
 }
 assert.ok(inside/plan.layout.length>.7,'broadleaf groves dominate the inland belt')
 assert.ok(plan.layout.some(a=>a.x<900)&&plan.layout.some(a=>a.x>1570))
 assert.equal(plan.coverageAt(1220,shore(1220)-17),0)
 assert.equal(plan.occupied(2100,1630,1),false)
 assert.equal(plan.tiles.flatMap(t=>t.ids).length,plan.layout.length)
})

test('Overview and ports have no added forest draw; low views use bounded, opaque, same-anchor 3D trees',()=>{
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(54,16/9,.125,4410)
 const pending=[]
 const forest=makeSouthBeachForest({scene,sampleGrowth:grass,...options,renderLayer:2,schedulePreparation:fn=>pending.push(fn)})
 const group=scene.getObjectByName('South shore woodland')
 eye.position.set(1230,3250,2220);eye.lookAt(1240,7,2380);eye.updateMatrixWorld()
 forest.update(eye,.016,1,{overview:true,atlas:true})
 assert.equal(group.visible,false);assert.deepEqual(forest.stats(),[0,0,0])
 const a=forest.layout.find(t=>t.x>1055&&t.x<1090)
 eye.position.set(a.x,a.y+3,a.z+4);eye.lookAt(a.x,a.y+2,a.z-11);eye.updateMatrixWorld()
 forest.update(eye,.016,2,{viewportHeight:540})
 assert.ok(pending.length>0&&forest.stats()[2]===0&&forest.stats()[1]>0,'the source geometry is not built by update')
 while(pending.length)pending.shift()()
 forest.update(eye,.016,2.1,{viewportHeight:540})
 const normal=forest.stats()
 assert.ok(group.visible&&normal[2]>0&&normal[2]<=6)
 assert.ok(group.children.every(m=>m.layers.isEnabled(2)&&!m.material.transparent&&!m.castShadow))
 assert.ok(group.children.filter(m=>m.name.endsWith('LOD0')).every(m=>m.geometry.index.count/3<=85))
 assert.ok(group.children.filter(m=>m.name.endsWith('LOD1')).every(m=>m.geometry.index.count/3<=300))
 assert.ok(group.children.filter(m=>m.name.endsWith('LOD2')).every(m=>!m.geometry.index&&m.instanceMatrix.count<=10))
 const identity=new T.Matrix4(),point=new T.Vector3()
 for(const m of group.children)if(m.visible){
  for(let i=0;i<m.count;i++){
   m.getMatrixAt(i,identity);point.setFromMatrixPosition(identity)
   assert.ok(forest.layout.some(a=>Math.abs(a.x-point.x)<.001&&Math.abs(a.y-point.y)<.001&&Math.abs(a.z-point.z)<.001))
  }
 }
 // Force an overview repack with the same visible anchors but a different
 // screen scale. No redundant GPU writes when those slot identities match.
 eye.position.set(1230,3250,2220);eye.lookAt(1240,7,2380);eye.updateMatrixWorld()
 forest.update(eye,.016,2.4,{overview:true,viewportHeight:720})
 const versions=()=>group.children.map(m=>[m.count,m.instanceMatrix.version,m.instanceColor?.version])
 const before=versions()
 assert.ok(before.some(([count])=>count>0))
 forest.update(eye,.016,2.5,{overview:true,viewportHeight:722})
 assert.deepEqual(versions(),before)
 const remembered=forest.layout
 forest.update(eye,.016,3,{port:true})
 assert.equal(group.visible,false);assert.deepEqual(forest.stats(),[0,0,0])
 forest.update(eye,.016,4,{inside:true});assert.equal(group.visible,false)
 forest.update(eye,.016,5,{viewportHeight:720})
 assert.strictEqual(forest.layout,remembered)
})
