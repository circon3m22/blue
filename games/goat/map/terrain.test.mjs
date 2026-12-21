import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,ground} from './terrain.js'
const scene=new T.Scene(),update=terrain(scene)
const view=(x,y,z)=>{
 const pos=new T.Vector3(x,y,z),camera=new T.PerspectiveCamera(58,1.3,.25,22000)
 camera.position.copy(pos);camera.lookAt(1250,0,1350);camera.updateMatrixWorld()
 update(pos)
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 let draws=0,triangles=0
 scene.traverseVisible(mesh=>{
  if(!mesh.isMesh||!frustum.intersectsObject(mesh))return
  draws++;triangles+=mesh.geometry.index.count/3
 })
 return {draws,triangles}
}
test('Both peaks remain distinct and below the former summit heights',()=>{
 for(const [x,z,max] of [[1110,779,440],[1450,716,475]]){
  let peak=0
  for(let i=x-140;i<=x+140;i+=4)for(let j=z-140;j<=z+140;j+=4)peak=Math.max(peak,ground(i,j))
  console.log('Summit',peak)
  assert.ok(peak>355&&peak<max)
 }
 assert.ok(ground(1278,756)<220)
})
test('Landmarks retain their foundations and the reef ship stays afloat',()=>{
 for(const [x,z,h] of [[1080,2460,6],[1198,115,78],[2040,1550,20],[2050,790,158],[2270,2680,0]])assert.equal(ground(x,z),h)
})
test('Overview batches the island, and low flights cull off-screen tiles',()=>{
 const high=view(1250,3250,3200),low=view(1080,15,2460)
 console.log({high,low})
 assert.equal(high.draws,2);assert.ok(high.triangles<23000)
 assert.ok(low.draws>2&&low.draws<168&&low.triangles<200000)
 const group=scene.children.find(o=>o.isGroup)
 for(const {geometry:g} of group.children){
  const indices=new Set(g.index.array),side=65
  for(let i=0;i<side;i++)for(const k of [i,side*(side-1)+i,i*side,(i+1)*side-1])assert.ok(indices.has(k))
 }
})
test('Interior has shallow plains, wetland pools and dry dunes',()=>{
 const sample=(x,z)=>{
  const points=[]
  for(let i=x-90;i<=x+90;i+=4)for(let j=z-70;j<=z+70;j+=4)points.push(ground(i,j))
  return {range:Math.max(...points)-Math.min(...points),dry:points.filter(v=>v>0).length/points.length}
 }
 const plain=sample(1330,1440),wetland=sample(934,1930),dunes=sample(1580,1950)
 console.log({plain,wetland,dunes})
 assert.ok(plain.range<20&&plain.dry===1)
 assert.ok(wetland.dry>.05&&wetland.dry<.95)
 assert.ok(dunes.range>plain.range&&dunes.dry===1)
})
test('South bay is continuous from the west headland to the eastern dunes',async()=>{
 const {shore,wave}=await import('./shore.js')
 for(let x=884;x<=1604;x+=8){
  const z=shore(x)
  assert.ok(ground(x,z-23)>.65)
  assert.ok(ground(x,z+14)<.1)
  assert.ok(Number.isFinite(wave(x,z,2)))
 }
})
test('Knopik walks into the cottage, exits, swims and comes back ashore',async()=>{
 const {beachWalk}=await import('./walk.js')
 const view=new T.Scene(),camera=new T.Vector3()
 const beach=beachWalk(view,new T.DirectionalLight(),{shadowMap:{}})
 let t=0
 function move(n,z){
  for(let i=0;i<n;i++)beach.update(camera,t+=.04,.04,true,0,-.32,0,z,false,false)
 }
 move(86,-1)
 assert.ok(beach.indoors)
 move(290,1)
 assert.ok(!beach.indoors&&beach.swimming)
 move(135,-1)
 assert.ok(!beach.swimming&&beach.p.y>0)
})
