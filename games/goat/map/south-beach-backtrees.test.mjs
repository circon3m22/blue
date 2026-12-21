import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {drawSecondLineTree,secondLineTreeKinds} from './south-beach-backtrees.js'

const geometry=(kind,lod)=>drawSecondLineTree(kind,{world:new T.Group(),mesh:(_world,geo)=>geo},lod)
const size=g=>g.boundingBox.getSize(new T.Vector3())
test('The two dry-shore trees have distinct crowns, real 3D leaves, embedded roots and an inexpensive flight silhouette',()=>{
 const figures=new Map()
 for(const kind of secondLineTreeKinds){
  const hi=geometry(kind,0),far=geometry(kind,1),high=hi.attributes.position.count/3,low=far.attributes.position.count/3
  assert.ok(high>=4000&&high<7000)
  assert.ok(low>950&&low<1650&&high>3.5*low)
  assert.ok(Math.abs(size(hi).y-size(far).y)<.2,'flight canopy remains same height')
  assert.ok(size(hi).x>4.5&&size(hi).z>4.5&&size(far).x>4.5&&size(far).z>4.5)
  assert.ok(hi.boundingBox.min.y>-.25&&hi.boundingBox.min.y<-.12)
  figures.set(kind,size(hi))
  for(const g of [hi,far]){
   const {position,normal,color,flex}=g.attributes
   assert.ok([normal,color,flex].every(v=>v.count===position.count))
   assert.ok([position,normal,color,flex].every(v=>v.array.every(Number.isFinite)))
   const inks=new Set(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
   let foliage=0,roots=0
   for(let i=0;i<position.count;i+=3){
    a.fromBufferAttribute(position,i);b.fromBufferAttribute(position,i+1);c.fromBufferAttribute(position,i+2)
    assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14,'no flattened triangles')
    const shade=[color.getX(i),color.getY(i),color.getZ(i)]
    assert.ok(shade.some(v=>v<.87),'no uncolored white geometry')
    inks.add(shade.join(','))
    if(a.y<.3){assert.equal(flex.getX(i),0);roots++}
    if(flex.getX(i)>.1)foliage++
   }
   assert.ok(inks.size>=12&&foliage>300&&roots>20)
  }
  assert.deepEqual(geometry(kind,0).attributes.position.array,hi.attributes.position.array)
 }
 const almond=figures.get('almond'),hibiscus=figures.get('sea-hibiscus')
 assert.ok(almond.y>hibiscus.y+1.6&&hibiscus.x>almond.x+1.1)
})
