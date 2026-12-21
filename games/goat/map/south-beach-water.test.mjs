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

test('A wet impact lifts the shared surface like the prototype, propagates, then fades before foam',()=>{
 const scene=new T.Scene(),water=surf(scene,seabed),x=1080,z=point(x,5),pos=new T.Vector3(x,3,z)
 const t=19;water.update(pos,t)
 const active=scene.children[0].children.find(mesh=>mesh.visible)
 const u=active.material.uniforms
 assert.equal(u.hasImpact.value,0)
 const base=wave(x,z,t,seabed(x,z))
 assert.equal(water.surface(x,z,t),base)
 water.blast({x,z},t)
 assert.equal(u.hasImpact.value,1)
 assert.equal(u.impacts.value.length,4)
 assert.deepEqual(u.impacts.value[0].toArray(),[x,z,t,.49])
 assert.ok(u.rings.value.every(r=>r.z<-1e5))
 assert.ok(Math.abs(water.surface(x,z,t)-base-.49)<1e-12)
 for(const age of [-.04,0,.03,.20,.43,.75,1.2,1.599,1.7,2.4]){
  for(const [dx,dz] of [[0,0],[4.4*age,0],[-.35,4.4*age],[15,11]]){
   const X=x+dx,Z=z+dz,time=t+age,bed=seabed(X,Z)
   const f=time-t,offset=Math.hypot(X-x,Z-z)-4.4*f
   const added=f>=0&&f<1.6?.49*(1-f/1.6)*Math.exp(-2.6*offset*offset):0
   assert.equal(water.surface(X,Z,time,bed),wave(X,Z,time,bed)+added)
  }
 }
 water.update(pos,t+1.7);assert.equal(u.hasImpact.value,1,'foam lasts after height expires')
 water.update(pos,t+2.81);assert.equal(u.hasImpact.value,0)
})

test('Wet blasts round-robin four samples; reset and unrelated shore cannot inherit an impact',()=>{
 const scene=new T.Scene(),water=surf(scene,seabed),x=1080,z=point(x,3),pos=new T.Vector3(x,3,z)
 const t=31;water.update(pos,t)
 const u=scene.children[0].children.find(mesh=>mesh.visible).material.uniforms
 water.blast({x:1800,z},t)
 water.blast({x,z:point(x,-20)},t)
 assert.equal(u.hasImpact.value,0)
 for(let i=0;i<5;i++)water.blast({x:x+i*.2,z})
 assert.equal(u.impacts.value.filter(r=>r.z===t).length,4)
 assert.equal(u.impacts.value[0].x,x+.8,'oldest blast overwritten')
 water.wake({x,z},t)
 water.reset()
 assert.equal(u.hasImpact.value,0)
 assert.ok([...u.impacts.value,...u.rings.value].every(r=>r.z<-1e5))
 assert.equal(water.surface(x,z,t),wave(x,z,t,seabed(x,z)))
 assert.equal(water.surface(1800,z,t),wave(1800,z,t,seabed(1800,z)))
 // Vertex slope and foam consume the same four impulse uniforms as CPU height.
 const mat=scene.children[0].children.find(mesh=>mesh.visible).material
 assert.match(mat.vertexShader,/slope\.xz\+=\.055\*5\.2\*u\*amp/)
 assert.match(mat.fragmentShader,/froth\+=wake\*\(1\.-age\/2\.8\)\*1\.45/)
})
