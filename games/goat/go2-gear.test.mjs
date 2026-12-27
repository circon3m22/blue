import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as T from 'three'

const source=file=>readFileSync(new URL('../../go2/'+file,import.meta.url),'utf8')
const kit=runInNewContext(source('gear.js')+'\nGearKit')
const html=source('index.html')
function setup(){
  const scene=new T.Scene(),button={classList:{toggle(_,value){button.armed=value}},setAttribute(_,value){this.label=value}}
  const code=html.slice(html.indexOf('  const Bombs=(()=>'),html.indexOf('  // Plan, tile mask'))
  const Journey={bomb:4,bombs:['','','','','C4']}
  const Bombs=runInNewContext(code+'\nBombs',{Journey,document:{getElementById:()=>button},
    ordnanceFX:runInNewContext(source("ordnance.js")+"\nordnanceFX"),skyCycle:{shared:{}},daylight:{flash(){}},GearKit:kit,be:T,Ve:T.Object3D,Ht:T.Color,CoveArt:()=>new T.Mesh()})
  return {scene,button,Bombs,Journey}
}

test('all four weapons and five throws have distinct cached pixel sprites',()=>{
  const svg=Array.from({length:9},(_,i)=>kit.icon(i))
  assert.equal(new Set(svg).size,9)
  for(const [i,s] of svg.entries()){
    assert.match(s,/shape-rendering="crispEdges"/)
    assert.doesNotMatch(s,/undefined|NaN/)
    assert.equal(kit.icon(i),s)
  }
})

test('flash interrupts only visible nearby enemies, does no damage and expires',()=>{
  const {scene,Bombs}=setup()
  const actor=x=>({p:new T.Vector3(x,0,0),root:new T.Group(),hp:3})
  const [near,far,hidden]=[actor(2),actor(9),actor(1)]
  const flash=()=>Bombs.ignite(scene,new T.Vector3(),3,false,()=>{},()=>[near,far,hidden],
    ()=>assert.fail('flash dealt damage'),(_,target)=>target!==hidden)
  flash()
  assert.ok(near.gearStun&&!far.gearStun&&!hidden.gearStun)
  Bombs.tick(null,9.5)
  assert.notEqual(near.root.rotation.y,0)
  assert.ok(near.gearStun)
  flash()
  Bombs.tick(null,9.75)
  assert.ok(near.gearStun)
  Bombs.tick(null,.25)
  assert.equal(near.root.rotation.y,0)
  assert.equal(near.gearStun,false)
  assert.equal(scene.children.length,0)
})

test('C4 retains the landing point, survives equipment changes and detonates once',()=>{
  const {scene,Bombs,button,Journey}=setup()
  const p=new T.Vector3(3,0,7),hits=[]
  Bombs.arm(scene,p,point=>hits.push(point))
  p.x=999
  Journey.bomb=3
  Bombs.hud()
  assert.equal(button.armed,false)
  assert.equal(Bombs.trigger(scene),false)
  Journey.bomb=4
  Bombs.hud()
  assert.ok(button.armed)
  assert.equal(Bombs.trigger(scene),true)
  assert.equal(Bombs.trigger(scene),false)
  assert.equal(hits.length,1)
  assert.equal(hits[0].x,3)
  assert.equal(scene.children.length,0)
  assert.equal(button.armed,false)
})

test('room reset removes the charge without firing it',()=>{
  const {scene,Bombs}=setup()
  Bombs.arm(scene,new T.Vector3(),()=>assert.fail('unexpected detonation'))
  Bombs.tick(scene,0,true)
  assert.ok(!Bombs.armed)
  assert.equal(scene.children.length,0)
})

test('flash cancels dives, crab rushes, weapon windups and aiming indicators',()=>{
  const {scene,Bombs}=setup()
  const actor=state=>({p:new T.Vector3(),root:new T.Group(),hp:3,state})
  const bird={...actor('dive'),air:true,target:new T.Vector3(2,0,2)}
  const crab={...actor('rush'),crab:true}
  const guard={...actor('attack'),wind:1,ray:new T.Group(),aim:new T.Group()}
  const targets=[bird,crab,guard]
  Bombs.ignite(scene,new T.Vector3(),3,false,()=>{},()=>targets,()=>{},()=>true)
  assert.equal(guard.wind,0)
  assert.ok(!guard.ray.visible&&!guard.aim.visible)
  assert.equal(bird.state,'rise')
  assert.equal(bird.target,null)
  assert.equal(crab.state,'idle')
  Bombs.tick(scene,9.999)
  assert.ok(targets.every(g=>g.gearStun))
  Bombs.tick(scene,.001)
  assert.ok(targets.every(g=>!g.gearStun))
})
