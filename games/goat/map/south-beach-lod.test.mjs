import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beachMeshBounds,beachVisibility,indexExactBeachMesh} from './south-beach-lod.js'

function camera(top=true,far=220){
 const c=top?new T.OrthographicCamera(-4,4,3,-3,.05,far):new T.PerspectiveCamera(54,16/9,.05,far)
 c.position.set(0,0,13);c.lookAt(0,0,0);c.updateMatrixWorld()
 return c
}
const at=(x,y,z)=>new T.Matrix4().makeTranslation(x,y,z)

test('Top view checks actual full bounds, not the off-screen plant origin',()=>{
 const vis=beachVisibility(),c=camera()
 const geometry=new T.BoxGeometry(1,6,1).translate(0,3,0)
 const data=beachMeshBounds(geometry,[at(0,-8,0),at(0,-15,0),at(5,0,0),at(0,0,20)])
 assert.equal(vis.prepare(c),true)
 assert.equal(vis.batch(data),true)
 assert.deepEqual([0,1,2,3].map(i=>vis.model(data,i)),[true,false,false,false])
 assert.equal(vis.batch(beachMeshBounds(geometry,[at(0,-30,0)])),false)
 assert.equal(vis.prepare(null),false)
 assert.equal(vis.model(data,0),false)
})

test('Model bounds include true transform, wind and frustum width after resize',()=>{
 const vis=beachVisibility(),c=camera()
 const geometry=new T.BoxGeometry(.8,2,1.3).translate(0,1,0)
 const grazing=at(4.74,0,0),data=beachMeshBounds(geometry,[grazing],{wind:true})
 vis.prepare(c);assert.equal(vis.model(data,0),true)
 assert.equal(vis.model(beachMeshBounds(geometry,[grazing]),0),false)
 const right=at(7.7,0,0),far=beachMeshBounds(geometry,[right])
 assert.equal(vis.model(far,0),false)
 c.left=-8;c.right=8;c.updateProjectionMatrix()
 vis.prepare(c);assert.equal(vis.model(far,0),true)
})

test('Orbit displays the original if any face can enter the new longer range',()=>{
 const vis=beachVisibility(),c=camera(false,1280)
 const geometry=new T.BoxGeometry(3,5,3).translate(0,2.4,0)
 const data=beachMeshBounds(geometry,[at(0,0,-1050),at(0,0,-1500),at(-1200,0,-140),at(0,0,23)])
 vis.prepare(c)
 assert.deepEqual([0,1,2,3].map(i=>vis.model(data,i)),[true,false,false,false])
 c.far=950;c.updateProjectionMatrix();vis.prepare(c)
 assert.equal(vis.model(data,0),false)
})

test('Framing keeps a solid off-screen tree if the original sun casts into the picture',()=>{
 const vis=beachVisibility(),c=camera()
 const geometry=new T.BoxGeometry(1,7,1).translate(0,3.5,0)
 const data=beachMeshBounds(geometry,[at(-7,0,0),at(23,0,0)])
 vis.prepare(c)
 assert.deepEqual([0,1].map(i=>vis.model(data,i)),[false,false])
 assert.deepEqual([0,1].map(i=>vis.model(data,i,true)),[true,false])
})

test('Moved furniture can enter the picture from an initially hidden batch',()=>{
 const vis=beachVisibility(),c=camera()
 const geometry=new T.BoxGeometry(1,1,1).translate(0,.5,0)
 const data=beachMeshBounds(geometry,[at(15,0,0)])
 vis.prepare(c)
 assert.equal(vis.batch(data,false),false)
 assert.equal(vis.batch(data,false,true),true)
 assert.equal(vis.model(data,0,false),false)
 assert.equal(vis.model(data,0,false,at(2,0,0)),true)
})

test('Local batching indexes only byte-identical complete tuples and keeps every triangle',()=>{
 const source=new T.CylinderGeometry(.6,.9,1,7,2).toNonIndexed(),count=source.attributes.position.count
 const flex=new Float32Array(count),color=new Float32Array(3*count)
 // Give one otherwise identical vertex its own sharp wind and color seam.
 for(let i=0;i<count;i++){flex[i]=i===5?.09:.05;color[i*3]=i===8?.28:.30;color[i*3+1]=.4;color[i*3+2]=.79}
 source.setAttribute('flex',new T.BufferAttribute(flex,1));source.setAttribute('color',new T.BufferAttribute(color,3))
 const indexed=indexExactBeachMesh(source),flat=indexed.toNonIndexed()
 assert.ok(indexed.index&&indexed.attributes.position.count<count*.65)
 assert.equal(indexed.index.count,count)
 assert.deepEqual(indexed.groups,source.groups)
 for(const name of Object.keys(source.attributes))assert.deepEqual(source.attributes[name].array,flat.attributes[name].array)
 assert.equal(indexExactBeachMesh(indexed),indexed)
 assert.equal(source.index,null)
})
