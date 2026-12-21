import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {swampMudSample,resetSwampMud,swampMudVelocity,swampMudSink,SWAMP_MUD_MIN_SPEED,SWAMP_MUD_MAX_DEPTH} from './swamp-mud.js'
import {createSwampMudFX,SWAMP_MUD_FX_CAPS} from './swamp-mud-render.js'

const raw=(patch={})=>({id:'marsh',bed:2.4,ground:2.4,waterY:2.49,mud:.93,mudKind:'deep',trail:0,pathDistance:8,soft:true,...patch})
const state=(patch={})=>swampMudSample(raw(patch))
test('the non-local sample resets every optional state, physical floor is provided by terrain',()=>{
 const s=state()
 assert.ok(s.deepMud&&s.grabSusceptibility>0&&s.sink>0)
 assert.equal(swampMudSample(null,false,s),s)
 assert.deepEqual(s,resetSwampMud())
 assert.equal(swampMudSample({id:'beach',ground:90,mud:1,mudKind:'deep'}).kind,null)
 assert.equal(state({ground:-.015,bed:-.016}).floor,-.015)
 assert.equal(state({ground:undefined,bed:-.016}).floor,-.016)
 assert.equal(state({waterY:undefined}).waterDepth,0)
})
test('silt, springy peat and deep mud differ mechanically at matched water and mud load',()=>{
 const silt=state({mudKind:'silt',mud:.93})
 const peat=state({mudKind:'peat',mud:.93})
 const deep=state({mudKind:'deep',mud:.93})
 assert.deepEqual([silt.material,peat.material,deep.material],['silt','peat','deep'])
 assert.ok(peat.rebound>silt.rebound&&peat.rebound>deep.rebound)
 assert.ok(deep.speedScale<silt.speedScale&&deep.speedScale<peat.speedScale)
 assert.ok(deep.sink>peat.sink&&deep.sink>silt.sink)
 assert.ok(silt.slosh>peat.slosh)
 assert.ok(deep.driveRate<peat.driveRate)
 assert.ok(deep.jumpScale<1&&deep.jumpScale>.77)
 assert.ok(deep.deepMud&&!silt.deepMud&&!peat.deepMud)
})
test('trails, hummock and no valid water reject eligible worm spots',()=>{
 const q1=state(),q2=state({hummock:.93}),q3=state({trail:.96})
 assert.ok(q2.speedScale>q1.speedScale&&q3.speedScale>q1.speedScale)
 assert.ok(q2.sink<.01&&q3.mudDepth<.18)
 for(const p of [{pathDistance:4.99},{waterY:2.4},{waterY:2.86},{soft:false},{hummock:.93},{trail:.96}]){
  const s=state(p)
  assert.equal(s.deepMud,false);assert.equal(s.grabSusceptibility,0)
 }
 assert.ok(state({id:'mangrove'}).kind==='mangrove')
})
test('across both bogs and each wetness/depth the walker never gets trapped, velocity does not invent drift',()=>{
 let scale=1,depth=0
 for(const id of ['mangrove','marsh'])for(const mudKind of ['silt','peat','deep'])for(let i=0;i<101;i++)for(let j=0;j<20;j++){
  const s=state({id,mudKind,mud:i/100,waterY:2.4+j*.075})
  scale=Math.min(s.speedScale,scale);depth=Math.max(s.sink,depth)
  assert.ok(s.speedScale>=SWAMP_MUD_MIN_SPEED&&s.speedScale<=1)
  assert.ok(s.jumpScale>0&&s.driveRate>0&&s.stopRate>0&&s.sink>=0&&s.sink<=.168)
 }
 assert.equal(scale,SWAMP_MUD_MIN_SPEED);assert.equal(depth,.168)
 const s=state({mud:1}),v={x:0,z:0}
 for(let i=0;i<132;i++)swampMudVelocity(v,-.6,.8,4.65,1/60,s)
 assert.ok(v.x<-1.25&&v.z>1.65&&Math.hypot(v.x,v.z)>2.13)
 for(let i=0;i<20;i++)swampMudVelocity(v,0,0,4.65,1/60,s)
 assert.ok(Math.hypot(v.x,v.z)<.007)
 const prior=state({mud:1,waterY:98})
 const land=state({mud:0,waterY:2.4,trail:1})
 assert.ok(prior.swimming&&!land.swimming)
 swampMudVelocity(v,1,1,4.65,1/60,land)
 for(let i=0;i<30;i++)swampMudVelocity(v,1,1,4.65,1/60,land)
 assert.ok(Math.abs(Math.hypot(v.x,v.z)-4.65)<.01)
 assert.ok(swampMudSink(.167,0,.1)<.038)
})
test('swim thresholds have hysteresis, ignore mud sink in deep water, and recover outside basin',()=>{
 const a=raw({waterY:3.14})
 assert.equal(swampMudSample(a,false).swimming,false);assert.equal(swampMudSample(a,true).swimming,true)
 const b=raw({waterY:3.18})
 assert.equal(swampMudSample(b,false).swimming,true);assert.equal(swampMudSample(b,true).sink,0)
 assert.equal(swampMudSample(raw({waterY:3.021}),true).swimming,false)
 assert.equal(swampMudSample(raw({mud:88,waterY:1})).mudDepth,SWAMP_MUD_MAX_DEPTH)
})
function fx(mudKind='deep',depth=.04,opts={}){
 const scene=new T.Scene(),v=new T.Vector3(),rawSample=()=>raw({mudKind,waterY:2.4+depth})
 const instance=createSwampMudFX(scene,rawSample,opts)
 return {scene,v,instance,move(t,x,z,extra={}){
  v.set(x,2.4,z);instance.update(t,{active:true,position:v,heading:Math.PI*.5,speed:2.9,...extra})
 }}
}
test('real instanced effects are lazy on spawn, move silently only when actually walking, then evaporate',()=>{
 const d=fx('deep',.075)
 d.move(1,2,3)
 for(let i=1;i<20;i++)d.move(1+i/60,2,3)
 assert.deepEqual(d.instance.stats(),{prints:0,flecks:0,rings:0,marksMade:0,contacts:0,rippleCount:0})
 for(let i=1;i<73;i++)d.move(1.35+i/60,2+i*.037,3+Math.sin(i*.05)*.03)
 const live=d.instance.stats()
 assert.ok(live.prints>=2&&live.flecks>0&&live.rings>0&&live.contacts>=3)
 assert.equal(d.scene.children.length,3);assert.ok(d.scene.children.every(m=>m.isInstancedMesh&&!m.castShadow))
 for(let i=1;i<500;i++)d.move(2.56+i/60,4.66+i*.037,3)
 const caps=SWAMP_MUD_FX_CAPS
 assert.ok(d.instance.stats().prints<=caps.prints&&d.instance.stats().rings<=caps.rings&&d.instance.stats().flecks<=caps.flecks)
 d.move(40,23,3,{speed:0})
 assert.equal(d.instance.stats().prints+d.instance.stats().rings+d.instance.stats().flecks,0)
 d.instance.dispose()
 assert.equal(d.scene.children.length,0)
})
test('marks distinguish all three surfaces and respect reduced motion without silencing physics',()=>{
 const x=[fx('silt',.027),fx('peat',.027),fx('deep',.027)]
 for(const d of x)for(let i=0;i<22;i++)d.move(2+i/60,2+i*.04,3)
 const m=new T.Matrix4(),v=new T.Vector3(),rotation=new T.Quaternion(),scales=new T.Vector3()
 const s=x.map(d=>{
  const mesh=d.scene.getObjectByName('swamp-mud-tracks')
  assert.ok(mesh.count>0)
  mesh.getMatrixAt(0,m);m.decompose(v,rotation,scales)
  return scales.z
 })
 assert.ok(s[0]<s[1]&&s[1]<s[2])
 const r=fx('silt',.07,{reducedMotion:true,renderLayer:2})
 for(let i=0;i<61;i++)r.move(2+i/60,2+i*.04,3)
 assert.ok(r.scene.children.every(n=>n.layers.mask===4))
 const e=r.instance.stats()
 assert.ok(e.prints>0&&e.contacts>0);assert.equal(e.rings+e.flecks,0)
 r.instance.update(4,{active:false})
 assert.ok(r.scene.children.every(n=>!n.visible&&n.count===0))
})
