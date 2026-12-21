import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSouthBeachRender} from './south-beach-render.js'

function instrument(width=568,height=320){
 const calls=[],gl={isContextLost:()=>false}
 const r={
  shadowMap:{autoUpdate:true},target:null,info:{render:{frame:0,calls:0}},
  getContext(){return gl},
  getSize(out){return out.set(width,height)},
  getRenderTarget(){return this.target},
  setRenderTarget(target){this.target=target},
  render(scene,camera){this.info.render.frame++;this.info.render.calls=1;calls.push({
   type:'render',scene,camera,override:scene.overrideMaterial,mask:camera.layers.mask,
   autoUpdate:this.shadowMap.autoUpdate,target:this.target,dimensions:this.target?[this.target.width,this.target.height]:null
  })},
  clear(){calls.push({type:'clear',target:this.target})}
 }
 return {r,calls}
}
test('three print modes keep the original sampling sizes and distinct shader modes',()=>{
 const {r,calls}=instrument(),world=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.06,160)
 camera.fixedView=true
 camera.position.set(1,2,3);camera.updateMatrixWorld()
 const draw=createSouthBeachRender(r)
 for(const [mode,size] of [[0,[568,320]],[1,[1136,640]],[2,[568,320]]]){
  calls.length=0
  draw(world,mode,camera)
  const [color,hero,display]=calls
  assert.deepEqual(color.dimensions,size)
  assert.deepEqual(hero.dimensions,size)
  assert.equal(color.target.texture.name,'goat-south-print-color')
  assert.equal(color.mask,1);assert.equal(hero.mask,2)
  assert.equal(hero.autoUpdate,false)
  assert.equal(display.target,null)
  const u=display.scene.children[0].material.uniforms
  assert.equal(u.raw.value,mode===0)
  assert.equal(u.ortho.value,true)
  assert.equal(u.clipNear.value,.06);assert.equal(u.clipFar.value,160)
  assert.equal(u.px.value.x,1/(mode===2?284:568))
 }
})
test('perspective photo clears the hero target and uses the actual camera depth range',()=>{
 const {r,calls}=instrument(),world=new T.Scene(),camera=new T.PerspectiveCamera(54,16/9,.35,2200)
 camera.photo=true
 const draw=createSouthBeachRender(r)
 draw(world,1,camera)
 assert.equal(calls[0].type,'render')
 assert.equal(calls[1].type,'clear');assert.equal(calls[1].target.texture.name,'goat-south-print-hero')
 const u=calls[2].scene.children[0].material.uniforms
 assert.equal(u.ortho.value,false);assert.equal(u.clipNear.value,.35);assert.equal(u.clipFar.value,2200)
})
test('print passes restore camera, renderer and scene state even if the hero pass throws',()=>{
 const {r}=instrument(),world=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.06,160)
 camera.fixedView=true
 camera.position.set(1.19,2.1,3.8);camera.updateMatrixWorld()
 camera.layers.enable(2)
 const mask=camera.layers.mask,projection=[...camera.projectionMatrix.elements]
 const target=new T.WebGLRenderTarget(1,1)
 r.setRenderTarget(target);r.shadowMap.autoUpdate=false
 const oldOverride=new T.MeshNormalMaterial();world.overrideMaterial=oldOverride
 const draw=createSouthBeachRender(r)
 r.render=()=>{if(camera.layers.mask===2)throw new Error('test failure')}
 assert.throws(()=>draw(world,1,camera),/test failure/)
 assert.equal(r.getRenderTarget(),target);assert.equal(r.shadowMap.autoUpdate,false)
 assert.equal(camera.layers.mask,mask);assert.equal(world.overrideMaterial,oldOverride)
 assert.deepEqual(camera.projectionMatrix.elements,projection)
})
