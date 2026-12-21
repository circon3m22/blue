import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {breeze} from '../bay.js'
import {across} from './shore.js'
import {drawSouthGroundlife,mountSouthBeachPetals,planSouthBeachGroundlife,southGroundlifeKinds} from './south-beach-original-groundlife.js'

const rock=new T.DodecahedronGeometry(1),cube=new T.BoxGeometry()
const mesh=(p,g,c,x=0,y=0,z=0,w=1,h=1,d=1)=>{
 const m=new T.Mesh(g,new T.MeshLambertMaterial({color:c}));m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m
}
const box=(p,c,...a)=>mesh(p,cube,c,...a),blob=(p,c,...a)=>mesh(p,rock,c,...a)
const opt={
 height:(x,z)=>1.41+.011*Math.sin(z*.09)+.007*Math.cos(x*.17),
 sampleGrowth:(x,z)=>{
  const s=across(x,z)
  return x>881&&x<1609&&s<-21&&s>-71&&Math.abs(x-1176)>4.4&&(x<1335||x>1340)? .94:0
 },
 occupancy:(x,z,r)=>Math.hypot(x-1088,z-2532)<3.15+r
}

test('Native rosettes, sprouts, moss and all eight original flower inks fit the placement footprints',()=>{
 const a=planSouthBeachGroundlife(opt),ink=new Set()
 for(const [kind] of southGroundlifeKinds.entries()){
  const scene=new T.Scene(),cluster=drawSouthGroundlife(kind,{world:scene,mesh,box,blob}),world=new T.Vector3()
  cluster.updateMatrixWorld(true)
  let r=0,blades=0,triangles=0
  cluster.traverse(o=>{
   if(!o.isMesh)return
   ink.add(o.material.color.getHex())
   const src=o.geometry.attributes.position
   if(o.geometry.attributes.color)blades+=src.count/3
   triangles+=(o.geometry.index?.count??src.count)/3
   for(let i=0;i<src.count;i++){
    world.fromBufferAttribute(src,i).applyMatrix4(o.matrixWorld);r=Math.max(r,Math.hypot(world.x,world.z))
   }
  })
  const sample=a.find(v=>v.kind===kind)
  assert.ok(sample&&r<sample.radius/sample.scale,`${kind}: the real geometry must fit the declared mask`)
  assert.ok(blades>=40&&triangles<=1700)
 }
 for(const c of [0xffab0c,0xff5d30,0xfff6d8,0xff6291,0xff4250,0xff658b,0xff9b14,0xffefe0,
  0x17886c,0x117165,0x5aaa49,0x278c63,0x8ad668,0xadd844])assert.ok(ink.has(c),`missing exact source ink ${c.toString(16)}`)
})

test('South-beach groundlife has deterministic off-path colonies and keeps water and house footprints clear',()=>{
 const a=planSouthBeachGroundlife(opt)
 assert.deepEqual(a,planSouthBeachGroundlife(opt));assert.notDeepEqual(a,planSouthBeachGroundlife({...opt,seed:811}))
 assert.ok(a.length>=500&&a.length<=1096)
 assert.equal(new Set(a.map(t=>t.kind)).size,6)
 assert.ok(a.filter(t=>t.kind<4).length>210)
 assert.ok(a.filter(t=>t.x>1066&&t.x<1093&&across(t.x,t.z)>-33).length>14)
 for(const {x,y,z,scale,radius} of a){
  assert.ok(x>889&&x<1599&&y>1.3&&across(x,z)<-21&&across(x,z)>-71)
  assert.ok(y<opt.height(x,z)&&opt.height(x,z)-y<.025*scale)
  assert.ok(!opt.occupancy(x,z,radius)&&(across(x,z)<=-45||Math.abs(x-1080)>3.15+radius))
  if(scale>=.74||x<1067||x>1094||across(x,z)<-35.4){
   for(let i=0;i<8;i++){
    const t=i*Math.PI/4
    assert.ok(opt.sampleGrowth(x+radius*Math.cos(t),z+radius*Math.sin(t))>0)
   }
  }
 }
})

test('The bay petal geometry and phase are exactly the prototype and stay local and reduced-motion aware',()=>{
 const scene=new T.Scene(),oldScene=new T.Scene(),old=breeze(oldScene),reduced={matches:false}
 const update=mountSouthBeachPetals(scene,()=>1.25,{renderLayer:2,reduced})
 const g=scene.getObjectByName('South beach original petals'),at=g.position.clone()
 update(at,15.7);old(15.7)
 const petals=g.children[0],source=oldScene.children[0]
 assert.ok(g.visible&&petals.isInstancedMesh&&petals.layers.isEnabled(2))
 assert.equal(petals.count,158);assert.equal(petals.castShadow,false)
 assert.deepEqual(petals.instanceColor.array,source.instanceColor.array)
 assert.deepEqual(petals.instanceMatrix.array,source.instanceMatrix.array)
 update(at,16.3);old(16.3)
 assert.deepEqual(petals.instanceMatrix.array,source.instanceMatrix.array)
 reduced.matches=true;update(at,17);assert.equal(g.visible,false)
 reduced.matches=false;update(new T.Vector3(2110,0,1650),17);assert.equal(g.visible,false)
 update(at,18,false);assert.equal(g.visible,false)
})
