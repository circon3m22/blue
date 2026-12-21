import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {drawSourcePalm,drawSourceShrub,drawSourceDetail,sourceVegetation} from './south-beach-vegetation.js'

test('All source plant geometry in the map is reproducibly extracted from untouched GOAT source',()=>{
 execFileSync(process.execPath,[fileURLToPath(new URL('./extract-south-beach-vegetation.mjs',import.meta.url)),'--check'])
 const source=readFileSync(new URL('../main.js',import.meta.url),'utf8')
 const map=readFileSync(new URL('./south-beach-vegetation.js',import.meta.url),'utf8')
 const a=source.indexOf('function palm(x,z,h){'),b=source.indexOf('\nfor(const [x,z] of [[-8.75',a)
 assert.ok(a>=0&&b>a);assert.ok(map.includes(source.slice(a,b).trimEnd()))
})

test('Source palm retains original bark segments, thirteen folded fronds and full coconuts',()=>{
 const world=new T.Group()
 const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);p.add(a);return a}
 const mat=new T.MeshLambertMaterial()
 const mesh=(p,g,c,x,y,z,w=1,h=1,d=1)=>{
  const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.scale.set(w,h,d);p.add(o);return o
 }
 const tube=(p,c,x,y,z,rt,rb,h,n)=>mesh(p,new T.CylinderGeometry(rt/rb,1,1,n),c,x,y,z,rb,h,rb)
 let count=0
 drawSourcePalm({world,group,mesh,tube,rnd:()=>(++count%17)/17},5.55)
 const trunk=world.children[0],top=trunk.children.at(-1)
 assert.equal(count,27);assert.equal(trunk.children.length,14)
 assert.equal(top.children.filter(o=>o.isGroup).length,13)
 assert.equal(top.children.filter(o=>o.geometry?.parameters?.widthSegments===18).length,4)
 assert.ok(top.children.filter(o=>o.isGroup).every(o=>o.children[0].geometry.getAttribute('flex').count===336))
})

test('Shrub and grass variants retain prototype leaf colors and the instanced source breeze adapts shadow coordinates',()=>{
 const world=new T.Group(),m=new T.MeshLambertMaterial()
 const mesh=(p,g,c,x,y,z)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);p.add(a);return a}
 drawSourceDetail('grass',{world,mesh,rnd:()=>.47})
 const geometry=world.children[0].geometry
 assert.equal(geometry.getAttribute('position').count,120)
 assert.equal(geometry.getAttribute('color').count,120)
 for(let i=0;i<3;i++){
  const g=drawSourceShrub(i,()=>.32)
  assert.ok(g.getAttribute('position').count>900)
  assert.equal(g.getAttribute('flex').count,g.getAttribute('color').count)
 }
 const shade=sourceVegetation()
 for(const mat of [shade.material,shade.depth]){
  const mock={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'}
  mat.onBeforeCompile(mock)
  assert.ok(mock.vertexShader.includes('.132,.093,.055'))
  assert.ok(mock.vertexShader.includes('coastVegetationPoint'))
  assert.ok(mock.vertexShader.includes('modelMatrix*instanceMatrix'))
 }
})
