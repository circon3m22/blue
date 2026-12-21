import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSouthBeachRender} from './south-beach-render.js'

const color='goat-south-print-color',hero='goat-south-print-hero'
const sequence=[color,hero,'composite']
function sceneHarness(actions={}){
 const world=new T.Scene(),camera=new T.OrthographicCamera(-12,12,8,-8,.1,105)
 camera.fixedView=true
 camera.position.set(1.37,19.982,29.118);camera.lookAt(.43,0,.92);camera.updateMatrixWorld(true)
 camera.layers.enable(2);camera.layers.enable(4)
 let target=null,lost=false,exactSource
 const visits=[],handled=[],photos=[]
 const gl={isContextLost:()=>lost,getShaderSource:shader=>shader?.source??null}
 const makeInfo=()=>({render:{frame:0,calls:0}})
 const r={
  shadowMap:{autoUpdate:true},info:makeInfo(),getContext:()=>gl,
  getSize:v=>v.set(1280,720),getRenderTarget:()=>target,setRenderTarget:value=>{target=value},
  clear(){photos.push(target?.texture?.name)},
  render(s,c){
   const slot=target?.texture?.name??(s===world?'direct':'composite')
   if(s!==world){
    // Like WebGLProgram: version and defines precede the expanded GLSL.
    exactSource='#version 300 es\n#define texture2D texture\n'+s.children[0].material.fragmentShader
     .replace('#include <colorspace_fragment>',T.ShaderChunk.colorspace_fragment)
   }
   const snap={slot,projection:c.projectionMatrix.toArray(),mask:c.layers.mask,override:s.overrideMaterial,shadow:r.shadowMap.autoUpdate}
   visits.push(snap)
   const op=actions[slot]?.shift()
   if(op==='lost'){lost=true;return}
   if(op==='throw')throw new Error('injected JS failure')
   if(op==='staleInfo')return
   if(op==='newInfo')r.info=makeInfo()
   r.info.render.frame++
   r.info.render.calls=op==='noCalls'?0:slot==='composite'?1:12
   if(op==='wrongTarget')target={texture:{name:'not-screen'}}
   if(op==='unrelated'||op==='notExact'||op==='link'){
    const source=op==='link'?(exactSource??'cannot-know-the-composite-yet')
     :op==='notExact'?'uniform highp sampler3D inks; vec3 printColor=mix(graded,block,x);'
     :'#version 300 es\nflat in vec2 unrelated;'
    handled.push([slot,paint.noteShaderError(gl,{},null,{source})])
   }
  }
 }
 const paint=createSouthBeachRender(r)
 const original={projection:camera.projectionMatrix.toArray(),mask:camera.layers.mask,override:world.overrideMaterial,shadow:true}
 return {paint,world,camera,original,visits,handled,actions,r,photos,
  frame:mode=>paint(world,mode??1,camera),
  restore(){lost=false;target=null;r.info=makeInfo();paint.resetContext()},
  slots:()=>visits.map(v=>v.slot)
 }
}

test('Healthy normal and raw print retain the exact passes, with no direct substitute',()=>{
 const h=sceneHarness()
 assert.equal(h.frame(1),'normal')
 assert.equal(h.frame(0),'normal')
 assert.deepEqual(h.slots(),[...sequence,...sequence])
 assert.notDeepEqual(h.visits[0].projection,h.original.projection,'existing pixel alignment active')
 assert.equal(h.visits[1].mask,2)
 assert.equal(h.visits[1].override.type,'MeshBasicMaterial')
 assert.equal(h.visits[1].shadow,false)
 assert.deepEqual(h.camera.projectionMatrix.toArray(),h.original.projection)
 assert.equal(h.camera.layers.mask,h.original.mask)
 assert.equal(h.world.overrideMaterial,h.original.override)
 assert.equal(h.r.shadowMap.autoUpdate,h.original.shadow)
 assert.equal(h.r.getRenderTarget(),null)
})

test('A zero-draw healthy screen remains pending; no invented shader error or latch',()=>{
 for(const op of ['noCalls','staleInfo','newInfo']){
  const h=sceneHarness({composite:[op]})
  assert.equal(h.frame(),'pending',op)
  assert.deepEqual(h.slots(),sequence)
  assert.deepEqual(h.handled,[])
  assert.equal(h.frame(),'normal')
  assert.deepEqual(h.slots(),[...sequence,...sequence])
 }
})

test('Matching final shader callback permits one live direct world redraw after state restored',()=>{
 const h=sceneHarness({composite:['link']})
 assert.equal(h.frame(),'degraded')
 assert.deepEqual(h.slots(),[...sequence,'direct'])
 assert.deepEqual(h.handled,[['composite',true]])
 const {slot,...direct}=h.visits.at(-1)
 assert.equal(slot,'direct')
 assert.deepEqual(direct,h.original)
 assert.equal(h.frame(2),'degraded')
 assert.equal(h.frame(0),'degraded')
 assert.deepEqual(h.slots(),[...sequence,'direct','direct','direct'])
 h.restore()
 assert.equal(h.frame(),'normal')
 assert.deepEqual(h.slots().slice(-3),sequence)
})

test('Other shader failures, even spurious known body in a later color pass, are not treated as post recovery',()=>{
 for(const [slot,op] of [[color,'unrelated'],[hero,'unrelated'],['composite','unrelated'],['composite','notExact']]){
  const h=sceneHarness({[slot]:[op]})
  assert.equal(h.frame(),'failed')
  assert.deepEqual(h.slots(),sequence)
  assert.deepEqual(h.handled,[[slot,false]])
  assert.equal(h.frame(),'failed')
  assert.deepEqual(h.slots(),sequence) // Three may cache the reported bad program
 }
 const h=sceneHarness({[color]:['','link']})
 assert.equal(h.frame(),'normal')
 assert.equal(h.frame(),'failed')
 assert.deepEqual(h.handled,[[color,false]])
 assert.deepEqual(h.slots(),[...sequence,...sequence])
})

test('Mixed primary and final reports are never falsely promoted to a successful raw view',()=>{
 const h=sceneHarness({[color]:['unrelated'],composite:['link']})
 assert.equal(h.frame(),'failed')
 assert.deepEqual(h.handled,[[color,false],['composite',true]])
 assert.deepEqual(h.slots(),sequence)
})

test('Fallback requires real new screen work with no error; failed attempts are not retried until restored',()=>{
 for(const op of ['noCalls','staleInfo','newInfo','wrongTarget','unrelated']){
  const h=sceneHarness({composite:['link'],direct:[op]})
  assert.equal(h.frame(),'failed',op)
  assert.deepEqual(h.slots(),[...sequence,'direct'],op)
  assert.equal(h.frame(),'failed')
  assert.deepEqual(h.slots(),[...sequence,'direct'],op)
  h.restore()
  assert.equal(h.frame(),'normal')
  assert.deepEqual(h.slots().slice(-3),sequence)
 }
})

test('Loss during fallback stays loss, never success, until actual reset; photo still skips hero pass',()=>{
 const h=sceneHarness({composite:['link'],direct:['lost']})
 assert.equal(h.frame(),'lost')
 assert.equal(h.frame(),'lost')
 assert.deepEqual(h.slots(),[...sequence,'direct'])
 h.restore()
 h.camera.photo=true
 assert.equal(h.frame(),'normal')
 assert.deepEqual(h.slots().slice(-2),[color,'composite'])
 assert.deepEqual(h.photos,[hero])
})

test('An ordinary render exception does not recursively render the world or leave the phase active',()=>{
 for(const slot of [color,hero,'composite']){
  const h=sceneHarness({[slot]:['throw']})
  assert.throws(()=>h.frame(),/injected JS failure/)
  assert.equal(h.slots().includes('direct'),false)
  assert.equal(h.paint.noteShaderError({},null,null,null),false)
  assert.equal(h.r.getRenderTarget(),null)
  assert.deepEqual(h.camera.projectionMatrix.toArray(),h.original.projection)
  assert.equal(h.camera.layers.mask,h.original.mask)
  assert.equal(h.world.overrideMaterial,h.original.override)
  assert.equal(h.r.shadowMap.autoUpdate,h.original.shadow)
 }
})
