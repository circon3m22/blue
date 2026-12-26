import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import '../../korda/timber.js'
import '../../korda/cheremsha.js'

test('Cheremsha has finite triangles, fits on the deck and uses one material',()=>{
  const model=globalThis.createCheremsha(T)
  assert.ok(model.isMesh && model.material.vertexColors)
  const {color,position,normal}=model.geometry.attributes
  assert.equal(position.count,color.count)
  for(const a of [position,color,normal])assert.ok(a.array.every(Number.isFinite))
  const bounds=new T.Box3().setFromObject(model)
  assert.ok(bounds.min.y>=-.01 && bounds.max.y>2 && bounds.max.y<2.2)
  assert.ok(bounds.max.x<1 && bounds.min.x> -1)
})
function grove(){
  const scene=new T.Scene(),hero=new T.Vector3(),sounds=[]
  const timber=globalThis.createTimber(T,scene,()=>0,{play:id=>sounds.push(id)})
  const mesh=new T.InstancedMesh(new T.CylinderGeometry(.13,.21,5).translate(0,2.5,0),new T.MeshLambertMaterial(),4)
  timber.tick(hero,0)
  const add=(x,z)=>timber.observe(mesh,new T.Matrix4().makeTranslation(x,0,z))
  return {timber,hero,add,scene,sounds}
}
test('Only a nearby trunk in front takes repeated club strikes. A stump replaces it across LOD changes',()=>{
  const {timber,hero,add,scene,sounds}=grove()
  add(0,-1);add(0,1.4);add(3,3)
  for(let n=0;n<5;n++){
    timber.tick(hero,n*.59)
    add(0,1.4)
    assert.equal(timber.removed(0,1.4),false)
    assert.equal(timber.strike(hero,{x:0,z:1},2.08),true)
  }
  assert.equal(timber.removed(0,1.4),true)
  assert.equal(timber.removed(0,-1),false)
  assert.equal(timber.removed(3,3),false)
  timber.tick(hero,3.2)
  assert.ok(scene.children.some(node=>node.rotation.x>.3))
  timber.tick(hero,4)
  assert.deepEqual(sounds,['cracky','choppy'])
  assert.equal(add(0,Math.fround(1.4)),true)
  timber.tick(hero,14)
  assert.ok(scene.children.some(node=>node.isGroup && node.children.length===7))
})
test('Blast breaks multiple nearby trees once and respects height and radius',()=>{
  const {timber,hero,add,sounds}=grove()
  add(1,0);add(0,4);add(0,6)
  timber.explode(new T.Vector3(0,10,0))
  assert.equal(sounds.length,0)
  timber.explode(hero);timber.explode(hero)
  assert.equal(sounds.length,2)
  assert.ok(timber.removed(1,0)&&timber.removed(0,4)&&!timber.removed(0,6))
})
