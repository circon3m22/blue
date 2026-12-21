import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,ground} from './terrain.js'
import {world,local,homes,sailor,shop,ruins,onPier,bearing} from './village-plan.js'
import {beachWalk} from './walk.js'
const scene=new T.Scene()
terrain(scene)
test('Ракушки has 20 distinct homes, two special buildings and three ruins on dry ground',()=>{
 assert.equal(homes.length,20)
 assert.equal(new Set(homes.map(p=>p.slice(2).join())).size,20)
 assert.equal(ruins.length,3)
 for(const [x,z] of [...homes,sailor,shop,...ruins]){
  assert.ok(ground(...world(x,z))>1)
  const [u,v]=local(...world(x,z))
  assert.ok(Math.hypot(u-x,v-z)<1e-6)
 }
 assert.ok(ground(...world(0,-94))>ground(...world(0,-10))+14)
})
test('Pier connects to the square and approach to the chapel without swimming',()=>{
 const walk=beachWalk(scene,new T.DirectionalLight(),{shadowMap:{}})
 const camera=new T.Vector3()
 walk.start(0,14.5,true)
 assert.ok(onPier(...local(walk.p.x,walk.p.z)))
 for(let i=0;i<253;i++){
  walk.update(camera,i*.045,.045,true,-bearing,-.28,0,-1,true,false)
  assert.ok(!walk.swimming&&Number.isFinite(camera.y))
 }
 const [x,z]=local(walk.p.x,walk.p.z)
 assert.ok(Math.abs(x)<2&&z< -82&&z> -86,JSON.stringify([x,z]))
 walk.start()
 assert.equal(walk.p.x,1080)
})
