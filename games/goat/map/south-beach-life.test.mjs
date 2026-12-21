import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beachRabbits} from './south-beach-life.js'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const live=new T.Vector3(0,0,0)
const land=(x,z)=>1.78 + x*.072 + Math.sin(z*1.35)*.11
const safe=(x,z)=>z<.48&&x>-3.79&&Math.hypot(x+.9,z+.3)>.56

test('Prototype rabbit parts stay within the original unit silhouette and all four paws rest on the terrain',()=>{
 const scene=new T.Scene(),res=beachRabbits({scene,land,safe,homes:[[-2.2,-1.08,2.4]]})
 const a=res.rabbits[0];a.wait=2;a.heading=0
 res.update(live,.016,.3,new T.Vector3(100,0,100))
 const [round,cube]=scene.children
 assert.equal(round.count,18);assert.equal(cube.count,1)
 const m=new T.Matrix4(),v=new T.Vector3()
 const bb=new T.Box3()
 for(const mesh of [round,cube]){
  mesh.geometry.computeBoundingBox()
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);bb.union(mesh.geometry.boundingBox.clone().applyMatrix4(m))
  }
 }
 assert.ok(bb.max.y-a.y<.83&&bb.max.y-a.y>.64)
 assert.ok(bb.max.z-bb.min.z<.85)
 for(const i of [7,8,14,15]){
  round.getMatrixAt(i,m);v.setFromMatrixPosition(m)
  const footScale=i===7||i===14?.054:.058
  assert.ok(Math.abs(v.y-footScale*.93417-land(v.x,v.z)-.003)<1e-5)
 }
})

test('Six minutes of dry hops follow the actual terrain and avoid obstacle geometry without getting stuck',()=>{
 const scene=new T.Scene(),res=beachRabbits({scene,land,safe,
  homes:[[-2.25,-1.5,2.1],[-1.28,-2.25,2.1],[.15,-3.3,1.9],[1.3,-4.7,1.85]]})
 const trail=res.rabbits.map(()=>({route:0,steps:0}))
 let t=0
 for(let i=0;i<10800;i++){
  const dt=1/30;t+=dt
  const p=new T.Vector3(Math.sin(t*.62)*2.1,1.7,-2.2+Math.cos(t*.98)*1.6)
  const before=res.rabbits.map(a=>[a.x,a.z,a.hop])
  res.update(live,dt,t,p)
  for(const [j,a] of res.rabbits.entries()){
   assert.ok(safe(a.x,a.z))
   assert.ok(Math.abs(a.y-land(a.x,a.z)-a.lift)<1e-7)
   assert.ok(Math.hypot(a.cx-a.x,a.cz-a.z)<=a.radius)
   trail[j].route+=distance(a,{x:before[j][0],z:before[j][1]})
   if(!before[j][2]&&a.hop)trail[j].steps++
  }
 }
 assert.deepEqual(trail.map(a=>a.steps>45&&a.route>50),[true,true,true,true])
 res.update(new T.Vector3(200,20,200),.04,t,new T.Vector3())
 assert.ok(scene.children.every(m=>!m.visible&&m.count===0))
})

test('Hop routing does not cross a narrow barrier or place a rabbit on a fully blocked burrow',()=>{
 const narrow=(x,z)=>Math.abs(x-.718)>.12&&z<.9
 const res=beachRabbits({scene:new T.Scene(),land,safe:narrow,homes:[[0,-.8,2.4],[.718,3,1]]})
 assert.equal(res.rabbits.length,1)
 for(let i=0;i<1600;i++){
  res.update(live,.03,i*.03,new T.Vector3(-3,0,-.8))
  assert.ok(res.rabbits[0].x<.598)
 }
})
