import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,sampleSwamp,ground,seabed} from './terrain.js'
import {SWAMP_ZONES} from './swamp-zones.js'
import {planSwampVegetation} from './swamp-vegetation.js'
import {createSwampGame} from './swamp-game.js'
import {beachViews} from './south-beach-camera.js'

const fxNames=['tracks','flecks','ripples']
function browserShell(){
 const entities=new Map()
 const el=k=>{
  if(!entities.has(k))entities.set(k,{textContent:'',hidden:false,style:{},dataset:{},
   classList:{toggle(){},add(){},remove(){}},querySelector:el,toggleAttribute(){},setAttribute(){},getAttribute(){return null}})
  return entities.get(k)
 }
 return {el,document:{querySelector:el,querySelectorAll:s=>s==='.heart'?[el('h1'),el('h2'),el('h3')]:[],getElementById:s=>el('#'+s)}}
}
test('real swamp controller starts on firm ground, traverses mud and water, and recovers in both basins',()=>{
 const scene=new T.Scene()
 terrain(scene)
 const vegetation=planSwampVegetation(SWAMP_ZONES,sampleSwamp)
 const view=beachViews({ground,seabed})
 view.resize(1008,567);view.fixedMode(true)
 const dom=browserShell(),previous=globalThis.document
 globalThis.document=dom.document
 try{
  const wakes=[],waterResets=[]
  // DOM, sound, and water cosmetics are the only stubs: player, seabed,
  // canopy colliders, camera, contact events and effect meshes are production.
  const game=createSwampGame({scene,sampleSwamp,vegetation:{...vegetation,setCranberryVisible(){}},
   water:{wake(p,t){wakes.push([p.x,p.z,t])},blast(){},reset(id){waterResets.push(id)},resetWakes(id){waterResets.push(id)}},
   audio:{play(){}},ambient:{cue(){}}})
  let t=0
  function move(x,z,n){
   for(let i=0;i<n;i++)game.update(t+=.034,.034,{view,x,z,run:true,jump:false})
  }
  function fx(){
   return Object.fromEntries(fxNames.map(k=>[k,scene.getObjectByName('swamp-mud-'+k).count]))
  }
  function land(zone){
   assert.equal(game.active?.id,zone.id)
   assert.ok(!game.swimming&&!game.wet)
   assert.equal(sampleSwamp(game.p.x,game.p.z).waterDepth,0)
  }
  function enter(zone,restart){
   game.activate(zone,restart);view.reset(game.p);move(0,0,4)
   land(zone)
   assert.deepEqual([game.p.x,game.p.z],zone.entry)
   assert.equal(game.mud,'peat')
   assert.deepEqual(fx(),{tracks:0,flecks:0,ripples:0})
   assert.equal(dom.el('#left').textContent,zone.label)
  }
  function swim(zone){
   assert.ok(game.wet&&game.swimming,zone.id)
   assert.ok(sampleSwamp(game.p.x,game.p.z).waterDepth>.77,zone.id)
   assert.ok(fx().ripples>0,zone.id)
  }
  function fadeAndLeave(){
   move(0,0,560)
   assert.deepEqual(fx(),{tracks:0,flecks:0,ripples:0})
   game.deactivate()
   assert.equal(game.active,null)
   assert.ok(scene.children.filter(n=>n.name.startsWith('swamp-mud-')).every(m=>!m.visible&&!m.count))
  }
  for(const zone of SWAMP_ZONES){
   enter(zone,false)
   if(zone.id==='mangrove'){
    move(1,-1,45)
    assert.equal(game.mud,'deep')
    assert.ok(game.wet&&!game.swimming&&fx().tracks>0&&fx().flecks>0&&fx().ripples>0)
    move(1,-1,34)
   }else move(1,-1,132)
   swim(zone)
   game.cancel()
   move(-1,1,zone.id==='mangrove'?86:150)
   land(zone)
   assert.ok(Math.hypot(game.p.x-zone.entry[0],game.p.z-zone.entry[1])<4)
   fadeAndLeave()
   enter(zone,true)
   game.deactivate()
  }
  // The straight eastern marsh route leads mainly to an open pond. This
  // second legal input path hits the peat/deep mud/shallow silt in sequence.
  const marsh=SWAMP_ZONES.find(zone=>zone.id==='marsh')
  enter(marsh)
  move(0,-1,65)
  assert.equal(game.mud,'peat');assert.ok(fx().tracks>0&&fx().ripples===0)
  move(0,-1,134)
  assert.equal(game.mud,'deep');assert.ok(game.wet&&!game.swimming&&fx().tracks>0)
  move(0,-1,31)
  assert.equal(game.mud,'silt');assert.ok(game.wet&&!game.swimming&&fx().ripples>0)
  move(0,-1,60)
  swim(marsh)
  assert.ok(wakes.length>=8)
  for(const id of ['marsh','mangrove'])assert.ok(waterResets.includes(id))
  game.deactivate()
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
