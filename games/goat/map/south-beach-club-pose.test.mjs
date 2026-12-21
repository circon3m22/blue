import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beachWalk} from './walk.js'
import {terrain} from './terrain.js'

test('the real club pose returns to the walking pose after short, repeated and held swings',()=>{
 const scene=new T.Scene(),sun=new T.DirectionalLight(),renderer={shadowMap:{}}
 terrain(scene)
 const original={document:globalThis.document,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight}
 const node=()=>({textContent:'',hidden:false,style:{},classList:{toggle(){}},querySelector(){return node()},setAttribute(){},toggleAttribute(){}})
 const dom={},get=id=>dom[id]??=node()
 Object.assign(globalThis,{
  document:{querySelector:s=>get(s.slice(1)),getElementById:get,querySelectorAll:()=>[node(),node(),node()]},
  innerWidth:960,innerHeight:540
 })
 try{
  const beach=beachWalk(scene,sun,renderer,{play(){}},{combat:true})
  const camera=new T.PerspectiveCamera(48,960/540,.06,160)
  beach.start(0,14.5,false)
  beach.combat('setPeace',true)
  beach.combat('equip',2)
  assert.equal(get('ammo').textContent,'Дубинка')
  const body=beach.dog.children[0].children[0].children[0]
  assert.equal(body.parent.parent.parent,beach.dog)
  let t=0
  function frame(dt,fire=false){
   t+=dt
   beach.update(camera.position,t,dt,true,0,-.55,0,0,false,false)
   camera.lookAt(beach.p.x,beach.p.y+.8,beach.p.z);camera.updateMatrixWorld(true)
   beach.stepBattle(dt,t,camera,{fire,touch:true})
   return body.rotation.z
  }
  for(const fps of [30,60,120]){
   for(const count of [1,2,6]){
    const angles=[]
    for(let i=0;i<Math.ceil(fps*(count*.72+.2));i++)
     angles.push(frame(1/fps,count===6?i<fps*3.4:i%Math.ceil(fps*.72)===0&&i<fps*count*.72))
    const [min,max]=[Math.min(...angles),Math.max(...angles)]
    assert.ok(min<-.12&&max>.08,`club really winds up and follows through at ${fps} fps: ${min}, ${max}`)
    assert.ok(min>=-.221&&max<=.131,`club adds only its own instantaneous roll: ${min}, ${max}`)
    assert.equal(body.rotation.z,0,`club must recover: ${fps} fps × ${count}`)
   }
  }
  frame(1/60,true)
  for(let i=0;i<16;i++)frame(1/60)
  assert.notEqual(body.rotation.z,0)
  beach.combat('equip',1)
  assert.equal(get('ammo').textContent,'17 / ∞')
  assert.equal(frame(1/60),0,'switching weapons in the middle of the swing clears club lean')
  beach.combat('equip',2);frame(1/60,true)
  for(let i=0;i<16;i++)frame(1/60)
  assert.notEqual(body.rotation.z,0)
  beach.leaveBattle()
  assert.equal(body.rotation.z,0,'leaving combat mid-swing clears the lean before flight')
 }finally{
  for(const [k,v] of Object.entries(original))if(v===undefined)delete globalThis[k];else globalThis[k]=v
 }
})
