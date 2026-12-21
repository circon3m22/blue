import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,ground} from './terrain.js'
import {resort} from './resort.js'
import {shore} from './shore.js'
import {createAuthoredCanopy,decodeAuthoredCrownRows} from './south-beach-authored-canopy.js'
import {keepAuthoredCrownOriginal} from './south-beach-authored-canopy-policy.js'
import {SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import {makeSouthBeachForest} from './south-beach-forest.js'

const data=decodeAuthoredCrownRows(),base=new T.Scene()
terrain(base)
const world=new T.Scene(),town=resort(world),root=new T.Scene(),canopy=createAuthoredCanopy(root)
const matrix=new T.Matrix4(),z=shore(1080)
function camera(x,y,z,atx,atz,far=22000){
 const c=new T.PerspectiveCamera(58,844/390,.22,far);c.position.set(x,y,z);c.lookAt(atx,ground(atx,atz)+3,atz);c.updateMatrixWorld();return c
}
const tx=m=>[m.elements[12],m.elements[13],m.elements[14]].join(':')
function seen(s){
 const out=[];s.traverseVisible(m=>{if(m.isInstancedMesh)for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);out.push({key:tx(matrix),x:matrix.elements[12],y:matrix.elements[13],z:matrix.elements[14],m})}});return out
}

test('The compact canopy contains byte-identical physical anchors and yaw of the 519 authored trees',()=>{
 assert.equal(data.length,519*7)
 assert.deepEqual(town.crownPlacements.flat(),Array.from(data))
 assert.equal(new Set(town.crownPlacements.map(([,x,y,z])=>[x,y,z].join(':'))).size,519)
 for(const row of town.crownPlacements){const [k,x,y,z,a,c,s]=row
  assert.ok(k>=0&&k<=4&&x>=884&&x<=1604&&y>=.40&&z>=2350)
  assert.ok(Math.abs(Math.hypot(a,c)-s)<5e-7)
 }
})

test('A first overview, a village view, a local playable view, and a camera facing away allocate no canopy pools',()=>{
 const s=new T.Scene(),c=createAuthoredCanopy(s)
 const source=camera(1080,180,z+580,1080,z-30),away=camera(1080,180,z+580,1080,z+900)
 for(const [a,opts] of [[source,{atlas:true}],[source,{overview:true}],[source,{port:true}],[source,{local:true}],[away,{}]]){
  c.update(a,opts);assert.deepEqual(c.stats(),{selected:0,batches:0,tris:0,cells:0,allocated:false})
 }
})

test('Front tree crowns fill low, lateral and elevated headings beyond the old 355m horizon in at most five opaque draws',()=>{
 for(const view of [camera(1080,45,z+640,1080,z-35),camera(690,32,z+120,1170,z-25),camera(1080,755,z+490,1080,z-35),camera(1080,1050,z+1120,1080,z-35)]){
  canopy.update(view,{viewportHeight:390})
  const {selected,batches,tris,cells}=canopy.stats(),models=seen(root)
  assert.ok(selected>12&&selected===models.length&&batches<=5&&tris<=41520&&cells<50,JSON.stringify(canopy.stats()))
  assert.ok(models.some(m=>view.position.distanceTo(new T.Vector3(m.x,m.y,m.z))>355))
  for(const item of models){assert.equal(item.m.layers.mask,1<<SOUTH_GROWTH_RENDER_LAYER);assert.equal(item.m.castShadow,false);assert.equal(item.m.material.transparent,false)}
 }
 const world1=camera(1080,170,z+610,1080,z-30);canopy.update(world1,{viewportHeight:390});const stats=canopy.stats()
 const group=root.getObjectByName('South authored canopy'),v=group.children.map(m=>m.instanceMatrix.version)
 canopy.update(world1,{viewportHeight:390});assert.deepEqual(group.children.map(m=>m.instanceMatrix.version),v)
 canopy.update(world1,{atlas:true});assert.equal(canopy.stats().batches,0)
 canopy.update(world1,{viewportHeight:390});assert.equal(canopy.stats().selected,stats.selected)
})

test('Resort and distant crowns own disjoint instances; the visible local top keeps its full old payload',()=>{
 const near=camera(1085,4,z-19,1085,z-65)
 const ids=new Map(town.crownPlacements.map(([kind,x,y,z])=>[[x,y,z].join(':'),kind]))
 town.updateVisibility(near.position,null,{externalCrowns:true});canopy.update(near,{resortActive:true,viewportHeight:390})
 const current=seen(world).filter(o=>ids.has(o.key)),remote=seen(root)
 assert.ok(current.length>0&&remote.length>0)
 for(const m of current)assert.ok(keepAuthoredCrownOriginal(near.position,ids.get(m.key),m.x,m.y,m.z))
 for(const m of remote){assert.ok(ids.has(m.key));assert.ok(!keepAuthoredCrownOriginal(near.position,ids.get(m.key),m.x,m.y,m.z))}
 assert.equal(new Set([...current,...remote].map(m=>m.key)).size,current.length+remote.length)
 const c=new T.OrthographicCamera(-12,12,8,-8,.22,365);c.position.set(1090,25,z-12);c.lookAt(1085,2,z-36);c.updateMatrixWorld()
 town.updateVisibility(c.position,c);const snapshot=seen(world).map(o=>o.key+':'+o.m.geometry.id)
 town.updateVisibility(c.position,c,{externalCrowns:true});canopy.update(c,{local:true,resortActive:true})
 assert.deepEqual(seen(world).map(o=>o.key+':'+o.m.geometry.id),snapshot)
 assert.equal(canopy.stats().batches,0)
})

test('Rear forest re-culls on stationary far/aspect changes, not only after a camera move',()=>{
 const b=new T.Scene(),f=makeSouthBeachForest({scene:b,sampleGrowth:()=>.9,height:()=>1,schedulePreparation:()=>{}})
 const c=camera(1080,55,z+580,1080,z-160,85)
 f.update(c,0,1,{viewportHeight:390});assert.deepEqual(f.stats(),[0,0,0])
 c.far=1950;c.updateProjectionMatrix();f.update(c,0,1.016,{viewportHeight:390})
 const first=f.stats().reduce((a,b)=>a+b);assert.ok(first>20,first)
 c.aspect=.24;c.updateProjectionMatrix();f.update(c,0,1.032,{viewportHeight:390})
 const narrow=f.stats().reduce((a,b)=>a+b);assert.ok(narrow<first,`${narrow} not narrower than ${first}`)
})
