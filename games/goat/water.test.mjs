import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {oceanWindow,ocean} from './lighting.js'
import {topCamera,frameTop} from './retro-camera.js'
import {surface,height} from './coast.js'
import {waterDetail} from './water-detail.js'

test('Short waves and foam use a single filtered repeating atlas',()=>{
 const tex=waterDetail()
 assert.equal(tex,waterDetail())
 assert.ok(tex.generateMipmaps)
 assert.equal(tex.wrapS,T.RepeatWrapping)
 assert.equal(tex.wrapT,T.RepeatWrapping)
 for(let channel=0;channel<4;channel++){
   const values=tex.image.data.filter((_,i)=>i%4===channel)
   assert.ok(values.some(x=>x<64)&&values.some(x=>x>190))
 }
})
test('Ocean window includes all visible wave heights in portrait and landscape',()=>{
 const geo=new T.PlaneGeometry(88,88,352,352),full=geo.index
 const update=oceanWindow(geo,352),cam=topCamera()
 for(const aspect of [.52,1.7])for(const x of [-21,0,20])for(const z of [-18,27,34]){
   frameTop(cam,10,aspect)
   cam.position.set(x+13,22,z+18);cam.lookAt(x,-1.52,z);cam.updateMatrixWorld()
   update(cam)
   const {count}=geo.drawRange
   assert.ok(count<full.count*.5)
   const cells=new Set()
   for(let i=0;i<count;i+=6)cells.add(geo.index.getX(i))
   const ray=cam.getWorldDirection(new T.Vector3())
   for(const a of [-1,0,1])for(const b of [-1,0,1])for(const y of [-2.4,-.23]){
     const p=new T.Vector3(a,b,0).unproject(cam)
     p.addScaledVector(ray,(y-p.y)/ray.y)
     const grid=v=>Math.max(0,Math.min(351,Math.floor((v+44)*4)))
     assert.ok(cells.has(grid(p.z)*353+grid(p.x)))
   }
 }
 update(new T.PerspectiveCamera())
 assert.equal(geo.index,full)
 assert.equal(geo.drawRange.count,full.count)
})
test('Cached bottom matches physics, and blast waves reset',()=>{
 const sea=ocean([]),{position,floorSamples}=sea.geometry.attributes
 for(let i=0;i<position.count;i+=151){
   const x=position.getX(i),z=-position.getY(i)
   assert.ok(Math.abs(floorSamples.getX(i)-height(x,z))<.00001)
   assert.ok(Math.abs(floorSamples.getY(i)-height(x+.055,z))<.00001)
   assert.ok(Math.abs(floorSamples.getZ(i)-height(x,z+.055))<.00001)
 }
 sea.blast(new T.Vector3(2,0,30),1)
 assert.ok(sea.surface(2,30,1)>surface(2,30,1))
 sea.reset()
 assert.equal(sea.surface(2,30,1),surface(2,30,1))
})
