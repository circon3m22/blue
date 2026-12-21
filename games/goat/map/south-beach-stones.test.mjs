import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,ground,seabed} from './terrain.js'
import {shore, shoreSlope, across} from './shore.js'
import {southBeachStones,canPlaceSouthStone} from './south-beach-stones.js'

terrain(new T.Scene())
const zAt=(x,s)=>shore(x)+s*Math.hypot(1,shoreSlope(x))
function fixture(extra={}){
 const world=new T.Group(),templates=[],placed=[]
 const env={world,height:ground,bed:seabed,
  template(fn){fn();templates.push(world.children.slice());world.clear();return templates.length-1},
  mesh(p,g,c,x,y,z){const m=new T.Mesh(g,new T.MeshLambertMaterial({color:c,vertexColors:true}));m.position.set(x,y,z);p.add(m);return m},
  place(id,x,z,scale,yaw,base){placed.push([id,x,z,scale,yaw,base])},
  sites:[[1080,shore(1080)-37],[1094,shore(1094)-40]],
  reserved:[[1073,shore(1073)-14],[1088,shore(1088)-15]],obstacles:[[1073.3,zAt(1073.3,-32),.58,5.5]],
  ...extra}
 const result=southBeachStones(env)
 return {...result,templates,placed,env}
}

test('Geometry is colored and faceted, with seven reusable types, no textures or hidden colliders',()=>{
 const {env,templates,windDetails,detailLimits,positions}=fixture()
 assert.equal(templates.length,7)
 assert.deepEqual([...windDetails],[6])
 assert.equal(detailLimits.size,7)
 assert.equal(env.obstacles.length,1)
 assert.ok(positions.length>90&&positions.length<240)
 for(const shape of templates){
  let count=0
  for(const piece of shape){
   const attrs=piece.geometry.attributes,a=attrs.position
   assert.equal(a.count,attrs.color.count)
   assert.equal(a.count,attrs.normal.count)
   assert.ok([...a.array].every(Number.isFinite))
   assert.ok([...attrs.color.array].every(Number.isFinite))
   assert.ok(piece.material.map===null)
   count+=a.count/3
  }
  assert.ok(count>=35&&count<=196,'GPU budget per repeated full template')
 }
})
test('Keep the bay, paths, active combat, houses and furniture clear; anchor to actual sampled floor',()=>{
 const {env,positions}=fixture()
 for(const p of positions){
  assert.ok(canPlaceSouthStone(p.x,p.z,p.r,env,p.kind))
  assert.ok(across(p.x,p.z)< -17&&across(p.x,p.z)> -66)
  assert.ok(Math.abs(p.x-1080)>3.15+p.r)
  assert.ok(p.y-p.base<.29&&p.base<=p.y)
  assert.ok(positions.every(q=>q===p||Math.hypot(p.x-q.x,p.z-q.z)>p.r+q.r+.15999))
 }
 assert.ok(positions.some(p=>p.kind==='ledge'&&Math.abs(p.x-1080)<16))
 assert.equal(canPlaceSouthStone(1081,zAt(1081,-25),.25,env),false)
 assert.equal(canPlaceSouthStone(1088,zAt(1088,-.4),.25,env),false)
 assert.equal(canPlaceSouthStone(1000,zAt(1000,-100),.25,env),false)
 assert.equal(canPlaceSouthStone(2100,1630,.25,env),false)
 assert.ok(positions.some(p=>p.kind==='grass'))
})
test('Layout is deterministic and optional grass can be disabled or additional occupied points rejected',()=>{
 const A=fixture(),B=fixture(),C=fixture({includeDryGrass:false})
 assert.deepEqual(A.placed,B.placed)
 assert.ok(C.positions.every(p=>p.kind!=='grass'))
 const D=fixture({canPlace:(x,z,r)=>x<1071})
 assert.ok(D.positions.every(p=>p.x<1071))
 assert.ok(D.positions.length<C.positions.length)
})
