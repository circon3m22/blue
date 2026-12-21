import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera} from 'three'
import {across,shore,shoreSlope} from './shore.js'
import {terrain,sampleSouthBeachGrowth} from './terrain.js'
import {beachCottages,southSunLocations,makeGrowthFootprints,reservedSouthGrowth,SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import {createSouthBeachEcosystem,beachRearTreeGrowth} from './south-beach-ecosystem.js'
const scene=new Scene(),update=terrain(scene)
const at=(x,s)=>shore(x)+s*Math.hypot(1,shoreSlope(x))
const atlas=scene.children[0].material.map

test('Native green terrain keeps the sand, every house and sun, clear path, coast limits and neighbouring Rakushki',()=>{
 let green=0,back=0
 for(let x=846;x<=1642;x+=19){
  for(const s of [-225,-170,-133,-108,-80,-49,-29]){
   const z=at(x,s),g=sampleSouthBeachGrowth(x,z),trees=beachRearTreeGrowth(x,z)
   assert.ok(g>=0&&g<=1&&trees<=g)
   green+=Number(g>.25);back+=Number(trees>.26)
   if(s>=-106)assert.equal(trees,0)
  }
  for(const s of [-250,-14,-2,0,17,40])assert.equal(sampleSouthBeachGrowth(x,at(x,s)),0)
 }
 assert.ok(green>180&&back>70)
 for(const [x,z] of [...beachCottages,...southSunLocations,[2110,1660],[1580,1950],[1080,2490]]){
  assert.equal(sampleSouthBeachGrowth(x,z),0,`${x},${z}`)
  assert.equal(beachRearTreeGrowth(x,z),0)
 }
 for(let s=-105;s<-20;s+=3)assert.equal(sampleSouthBeachGrowth(1080,at(1080,s)),0)
 assert.ok(sampleSouthBeachGrowth(1149.66,2443.69)>.4,'bare native green captured by user-entry flight')
})

test('Occupied ground does not leak across cell boundaries or become gameplay collision',()=>{
 const points=[[6.94,14.01,.50],[28.93,34.99,1.15]],before=structuredClone(points),covered=makeGrowthFootprints(points)
 assert.ok(covered(7.22,13.97));assert.equal(covered(7.59,13.97),false);assert.ok(covered(7.59,13.97,.2))
 assert.ok(covered(28.48,35.42));assert.equal(covered(1740,2550),false)
 assert.deepEqual(points,before)
})

test('All forest LODs share valid roots; their overview tint updates only eligible atlas pixels',()=>{
 const before=atlas.image.data.slice(),phase=atlas.version,eco=createSouthBeachEcosystem(scene,update)
 assert.ok(eco.forest.layout.length>220&&eco.forest.layout.length<=1800,eco.forest.layout.length)
 assert.ok(eco.atlasCount>150)
 for(const t of eco.forest.layout){
  assert.ok(across(t.x,t.z)<-106&&sampleSouthBeachGrowth(t.x,t.z)>0)
  assert.equal(reservedSouthGrowth(t.x,t.z,t.radius),false)
 }
 assert.ok(atlas.version>phase)
 const data=atlas.image.data
 let different=0
 for(let k=0;k<data.length;k+=4){
  if(data[k]===before[k]&&data[k+1]===before[k+1]&&data[k+2]===before[k+2])continue
  const i=k/4,x=i%769*4-200,z=Math.floor(i/769)*4-200
  assert.ok(sampleSouthBeachGrowth(x,z)>0&&eco.forest.coverageAt(x,z)>.025)
  assert.equal(data[k+3],before[k+3]);different++
 }
 assert.equal(different,eco.atlasCount)
 assert.equal(update.stampSouthForest(()=>1),0,'never repeatedly apply canopy color on input')
 const cam=new PerspectiveCamera(58,1.7,.35,22000)
 cam.position.set(1250,3890,2840);cam.lookAt(1240,0,1320);cam.updateMatrixWorld(true)
 eco.update(cam,0,.1)
 assert.equal(cam.layers.isEnabled(SOUTH_GROWTH_RENDER_LAYER),true)
 assert.deepEqual(eco.forest.stats(),[0,0,0]);assert.equal(eco.grassStats(),undefined)
})
