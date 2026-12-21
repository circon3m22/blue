import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beachPalmAtlas,beachPalmSprites,beachPalmMask,beachPalmSurface,PALM_RANGE} from './south-beach-lod.js'

test('Solid palms, crowns and cards overlap only in narrow local transition bands',()=>{
 const {nearFrom,nearTo,cardFrom,cardTo,endFrom,endTo}=PALM_RANGE
 for(const [d,mask] of [[22,1],[nearFrom-.01,1],[nearFrom,3],[nearTo-.01,3],[nearTo,2],
  [cardFrom-.01,2],[cardFrom,6],[cardTo-.01,6],[cardTo,4],[endFrom,4],[endTo-.01,4],[endTo,0]]){
  assert.equal(beachPalmMask(d),mask)
 }
})
test('The solid palms preserve existing wind code and share an opt-in dither switch',()=>{
 const base=new T.MeshLambertMaterial(),active={value:false}
 base.onBeforeCompile=s=>{s.vertexShader='// wind\n'+s.vertexShader}
 for(const near of [true,false]){
  const m=beachPalmSurface(base,active,near)
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <alphatest_fragment>'}
  m.onBeforeCompile(shader)
  assert.equal(shader.uniforms.localPalmLod,active)
  assert.match(shader.vertexShader,/wind/)
  assert.match(shader.vertexShader,/distance.*cameraPosition/)
  assert.match(shader.fragmentShader, near?/palmSample\(\)>=palmNear\(\)/:/palmSample\(\)<palmNear\(\)/)
 }
})
test('The horizon reuses the supplied tree positions with just two triangles each and a transparent atlas',()=>{
 const mats=[new T.Matrix4().makeTranslation(981,2,2602),new T.Matrix4().makeTranslation(1450,4,2701)]
 const mesh=beachPalmSprites(mats),tex=beachPalmAtlas()
 assert.equal(mesh.geometry.index.count,6);assert.ok(!mesh.visible&&!mesh.castShadow)
 assert.equal(tex.image.width,192);assert.equal(tex.image.height,88)
 let solid=0;for(let i=3;i<tex.image.data.length;i+=4)solid+=Number(tex.image.data[i]===255)
 assert.ok(solid>800&&solid<tex.image.width*tex.image.height*.5)
 const m=new T.Matrix4();mesh.getMatrixAt(1,m);assert.deepEqual(m.toArray(),mats[1].toArray())
})
