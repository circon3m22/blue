import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,ground} from './terrain.js'
import {resort} from './resort.js'
import {shore,across} from './shore.js'
import {SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import {decodeAuthoredCrownRows} from './south-beach-authored-canopy.js'

test('Original flowering beds are full in the playable top, confined to the dry bay, and only draw in the color pass',()=>{
 const scene=new T.Scene()
 terrain(scene)
 const {updateVisibility,crownPlacements}=resort(scene)
 const eye=new T.OrthographicCamera(-12,12,8,-8,.06,365),matrix=new T.Matrix4()
 const x=1086,z=shore(x)-22
 eye.position.set(x+4,18,z+19)
 eye.lookAt(x,ground(x,z),z);eye.updateMatrixWorld()
 updateVisibility(eye.position,eye)
 const gardens=()=>scene.children.filter(m=>m.isInstancedMesh&&m.material.customProgramCacheKey?.()==='goat-original-groundlife-fade'&&m.visible&&m.count)
 const top=gardens()
 assert.ok(top.length>=3&&top.reduce((n,m)=>n+m.count,0)>=8)
 assert.ok(top.length<=6)
 assert.ok(top.some(m=>m.geometry.getAttribute('position').count/3>=1300))
 for(const m of top){
  assert.equal(m.layers.mask,1<<SOUTH_GROWTH_RENDER_LAYER)
  assert.equal(m.castShadow,false);assert.equal(m.material.transparent,false)
  for(let i=0;i<m.count;i++){
   m.getMatrixAt(i,matrix)
   const {elements:a}=matrix,s=across(a[12],a[14])
   assert.ok(s<-18.5&&s>-73&&a[13]>.60)
  }
 }
 assert.deepEqual(crownPlacements.flat(),Array.from(decodeAuthoredCrownRows()))
 updateVisibility(new T.Vector3(2110,20,1660))
 assert.equal(gardens().length,0)
 updateVisibility(new T.Vector3(x,380,z))
 assert.equal(gardens().length,0)
})
