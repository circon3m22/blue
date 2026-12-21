import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {surface,level} from '../coast.js'
import {terrain,seabed} from './terrain.js'
import {across,drift,shore,shoreSlope,wave} from './shore.js'
import {surf} from './south-beach-water.js'
import {beachWalk} from './walk.js'

terrain(new T.Scene())
const point=(x,s)=>shore(x)+s*Math.hypot(1,shoreSlope(x))
test('South water height follows the prototype at the real sampled bed across the whole bay',()=>{
 for(const x of [885,980,1080,1200,1370,1599])for(const offset of [-3,0,4,19]){
  const z=point(x,offset),bed=seabed(x,z),all=[]
  for(let t=0;t<6;t+=.08){
   const y=wave(x,z,t,bed)
   assert.equal(y,surface(x-1200,across(x,z)-120,t,level+bed)-level)
   assert.ok(Math.abs(y)<1)
   all.push(y)
  }
  if(Math.abs(offset)<4)assert.ok(Math.max(...all)-Math.min(...all)>.45)
 }
})
test('The same shore-normal current pushes and recedes at the west, middle and east beaches',()=>{
 for(const x of [940,1200,1510]){
  const z=point(x,1),bed=seabed(x,z),moves=[]
  for(let t=0;t<6;t+=.08){
   const p={x,z};drift(p,.04,t,bed,false)
   moves.push(p.z-z)
   assert.ok(Math.abs(p.x-x+shoreSlope(x)*(p.z-z))<1e-10)
  }
  assert.ok(Math.min(...moves)<-.007&&Math.max(...moves)>.007)
 }
})
test('GPU floor data and player depth agree; reef, offshore and world are not expanded',()=>{
 const scene=new T.Scene(),water=surf(scene,seabed),group=scene.children[0]
 assert.equal(group.children.length,42)
 for(const mesh of group.children){
  const pos=mesh.geometry.attributes.position,floor=mesh.geometry.attributes.floorSamples
  for(const k of [0,(pos.count/2)|0,pos.count-1]){
   const x=pos.getX(k),z=pos.getZ(k)
   assert.ok(x>=830&&x<=1660)
   assert.ok(Math.abs(seabed(x,z)-floor.getX(k))<.00012)
  }
 }
 water.update(new T.Vector3(1800,1270,2530),.3)
 assert.ok(group.children.every(mesh=>!mesh.visible))
 water.update(new T.Vector3(1080,3,point(1080,1)),4)
 const active=group.children.find(mesh=>mesh.visible)
 assert.ok(active)
 water.wake({x:1080,z:point(1080,1)},4,1.12)
 const ring=active.material.uniforms.rings.value[0]
 assert.ok(ring.x===1080&&ring.z===4&&ring.w===1.12)
 water.reset();assert.ok(active.material.uniforms.rings.value.every(r=>r.z<-1e5))
})
test('Walking naturally makes dry steps, then splash and swimming sounds, and returns to sand',()=>{
 const scene=new T.Scene(),camera=new T.Vector3(),sounds=[]
 const beach=beachWalk(scene,new T.DirectionalLight(),{shadowMap:{}},{play:(...a)=>sounds.push(a[0])})
 let t=0
 function step(n,z,walk=true){
  for(let i=0;i<n;i++)beach.update(camera,t+=.04,.04,walk,0,-.32,0,z,false,false)
 }
 step(10,0)
 assert.deepEqual(sounds,[])
 step(235,1)
 assert.equal(beach.swimming,true);assert.equal(beach.wet,true)
 assert.ok(sounds.includes('sand')&&sounds.includes('water')&&sounds.includes('splash'))
 step(180,-1)
 assert.equal(beach.swimming,false);assert.equal(beach.wet,false)
 beach.start();const count=sounds.length
 step(12,0,false);step(12,0)
 assert.equal(sounds.length,count)
})
