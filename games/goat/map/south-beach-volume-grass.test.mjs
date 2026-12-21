import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {makeSouthBeachVolumeGrass,planSouthBeachGrassCell,SOUTH_VOLUME_GRASS_CELL as cell,SOUTH_VOLUME_GRASS_LIMITS as limits} from './south-beach-volume-grass.js'

const terrain=(x,z)=>1.4+.12*Math.sin(x*.45)+.18*Math.cos(z*.2)
const approved=(x,z)=>z<7&&z>-112&&Math.abs(x)>2.7&&Math.abs(x)<85?.6+.39*Math.sin(x*.3+z*.09)**2:0
const avoids=(x,z,r)=>Math.hypot(x-15,z+12)<1.9+r||Math.abs(x-6)<2+r&&Math.abs(z+5)<1.4+r
const opts={sampleGrowth:approved,heightAt:terrain,occupancy:avoids}
const settle=(layer,c,t,p,mobile=false)=>{
 for(let i=0;i<36;i++){
  layer.update(c,.033,t+i*.033,{anchor:p,mobile})
  const s=layer.stats();assert.ok(s.fresh<=(mobile?limits.mobile.fresh:limits.desktop.fresh))
  if(!s.warming)return s
 }
 throw new Error('grass prewarm did not settle')
}
const pose=(kind='top')=>{
 const c=kind==='top'?new T.OrthographicCamera(-16,16,10,-10,.06,159):new T.PerspectiveCamera(54,16/9,.06,160)
 if(kind==='top')c.position.set(1,23,16)
 else c.position.set(0,3.8,2.1)
 c.lookAt(0,1.3,-9);c.updateMatrixWorld();return c
}

test('All automatic roots are exact eligible dry ground and honour obstacle and house footprints',()=>{
 let plantCount=0,eligible=0,blocked=0
 for(let z=-5;z<=1;z++)for(let x=-3;x<=3;x++){
  const g=planSouthBeachGrassCell(x,z,opts)
  plantCount+=g.plants.length;eligible+=g.eligible;blocked+=g.blocked
  assert.ok(g.accepted<=g.eligible-g.blocked)
  for(const p of g.plants){
   assert.ok(p.x>=x*cell&&p.x<(x+1)*cell&&p.z>=z*cell&&p.z<(z+1)*cell)
   assert.ok(approved(p.x,p.z)>0)
   assert.ok(!avoids(p.x,p.z,p.scale*.19))
   assert.equal(p.y,terrain(p.x,p.z))
   assert.ok(p.scale>.5&&p.scale<1.38)
  }
 }
 assert.ok(plantCount>1200&&eligible>plantCount&&blocked>10)
})

test('Scrambled neighboring cells are repeatable in both orders, with no border duplication',()=>{
 const offsets=[[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]]
 const s={heightAt:()=>1,sampleGrowth:()=>1}
 const plants=o=>new Map(o.map(([x,z])=>[x+':'+z,planSouthBeachGrassCell(x,z,s).plants]))
 const fromLeft=plants(offsets),fromRight=plants(offsets.slice().reverse())
 assert.deepEqual(fromLeft,fromRight)
 const roots=[...fromLeft.values()].flat()
 assert.equal(new Set(roots.map(a=>[a.x,a.z].join(':'))).size,roots.length)
 assert.ok(roots.some(a=>a.x<0&&a.z<0)&&roots.some(a=>a.x>0&&a.z>0))
})

test('One hidden-or-visible instanced draw, solid blade triangles, and a hard compact budget',()=>{
 const scene=new T.Scene(),layer=makeSouthBeachVolumeGrass({scene,...opts,renderLayer:2}),c=pose()
 const p={x:0,z:-9}
 let s=settle(layer,c,2,p)
 assert.ok(s.visible&&s.instances>150&&s.drawCalls===1)
 assert.equal(s.triangles,s.instances*14)
 assert.equal(layer.mesh.castShadow,false);assert.equal(layer.mesh.material.transparent,false)
 assert.equal(layer.mesh.layers.mask,1<<2)
 assert.ok(s.instances<=limits.desktop.instances&&s.budgetBytes<=80000)
 for(const name of ['goat-south-print-hero','mirror','goat-south-print-color',null]){
  layer.mesh.onBeforeRender({getRenderTarget:()=>name?{texture:{name}}:null},scene)
  assert.equal(layer.mesh.geometry.instanceCount,name==='mirror'||name==='goat-south-print-hero'?0:s.instances)
  layer.mesh.onAfterRender()
  assert.equal(layer.mesh.geometry.instanceCount,s.instances)
 }
 const desktop=s.instances,revision=s.revision
 const attrs=layer.mesh.geometry.attributes,root=attrs.grassRoot
 const preserve=Array.from(root.array.subarray(0,4))
 layer.update(c,.033,5.1,{local:true,anchor:{x:.11,z:-9.23}})
 s=layer.stats()
 assert.equal(s.revision,revision,'stationary/tiny moves animate shader without CPU uploads')
 assert.deepEqual(Array.from(root.array.subarray(0,4)),preserve)
 assert.equal(layer.mesh.material.uniforms.grassClock.value,5.1)
 assert.match(layer.mesh.material.vertexShader,/p\.xz\+=vec2\(\.073,\.037\)\*gust\*bend/)
 assert.match(layer.mesh.material.vertexShader,/float weight=density\*rim\*smoothstep/)
 s=settle(layer,pose('orbit'),6,p,true)
 assert.ok(s.visible&&s.instances<=limits.mobile.instances)
 assert.ok(s.instances<desktop&&s.triangles<=23520&&s.cachedTiles<=144)
 layer.update(c,.033,6,{local:false,anchor:p})
 assert.equal(layer.stats().drawCalls,0);assert.equal(layer.stats().instances,0)
 layer.update(c,.033,7,{overview:true,anchor:p})
 assert.equal(layer.mesh.visible,false)
 layer.dispose();assert.equal(scene.children.length,0)
})

test('Runtime footprint replacement is scoped to the exact blocked patch',()=>{
 const scene=new T.Scene(),layer=makeSouthBeachVolumeGrass({scene,
  sampleGrowth:(x,z)=>Math.abs(x)<19&&z<3&&z>-32?1:0,heightAt:terrain})
 const p={x:0,z:-9},c=pose(),round=(x,z,r)=>Math.hypot(x-3,z+11)<2.1+r
 const starting=settle(layer,c,2,p),attrs=layer.mesh.geometry.attributes
 const read=()=>new Map(Array.from({length:attrs.grassRoot.updateRanges[0].count/4},(_,i)=>[
  attrs.grassRoot.getX(i)+':'+attrs.grassRoot.getZ(i),attrs.grassInk.getZ(i)
 ]))
 const before=read()
 assert.equal(starting.capped,false)
 assert.ok([...before].some(([k,r])=>round(...k.split(':').map(Number),.19*r)))
 layer.setOccupancy(round)
 const s=settle(layer,c,4,p),after=read()
 assert.ok(s.blocked>0&&s.instances<starting.instances)
 assert.deepEqual(after,new Map([...before].filter(([k,r])=>!round(...k.split(':').map(Number),.19*r))))
 layer.dispose()
})

test('A synthetic wall-to-wall meadow never exceeds either quality cap',()=>{
 const scene=new T.Scene(),g=makeSouthBeachVolumeGrass({scene,sampleGrowth:()=>1,heightAt:()=>1.3})
 const camera=new T.OrthographicCamera(-60,60,55,-55,.06,159),anchor={x:0,z:0}
 camera.position.set(0,40,.1);camera.lookAt(0,1.3,0)
 const desktop=settle(g,camera,4,anchor)
 assert.equal(desktop.instances,limits.desktop.instances);assert.ok(desktop.capped)
 assert.ok(g.mesh.material.uniforms.grassFade.value<g.mesh.material.uniforms.grassCut.value)
 assert.equal(settle(g,camera,6,anchor,true).instances,limits.mobile.instances)
 g.dispose()
})
