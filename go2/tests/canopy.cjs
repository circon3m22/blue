const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
const api=vm.runInNewContext(fs.readFileSync(__dirname+'/../canopy.js','utf8')+';Canopy')
test('pine and broadleaf paint share mipmaps without changing the solid silhouette',()=>{
 const keys=new Set()
 for(const kind of ['pine','leaf']){
   const mat=new T.MeshLambertMaterial()
   let calls=0
   mat.onBeforeCompile=()=>calls++
   api.coat(T,mat,kind);api.coat(T,mat,kind)
   const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'}
   mat.onBeforeCompile(shader)
   assert.equal(calls,1)
   assert.equal(mat.alphaTest,0)
   assert.equal(mat.transparent,false)
   assert.equal(shader.uniforms.leafPrint.value,api.atlas(T))
   assert.equal(api.atlas(T).generateMipmaps,true)
   assert(!shader.fragmentShader.includes('discard'))
   keys.add(mat.customProgramCacheKey())
 }
 assert.equal(keys.size,2)
 const data=api.atlas(T).image.data
 for(let k=0;k<4;k++)assert(new Set(data.filter((x,i)=>i%4===k)).size>80)
})
