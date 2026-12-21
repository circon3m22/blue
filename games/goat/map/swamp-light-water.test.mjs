import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {SWAMP_ZONES} from './swamp-zones.js'
import {terrain,sampleSwamp} from './terrain.js'
import {bakeSwampReflection,createSwampWorldLook,makeSwampWaterGeometry,SWAMP_LOOK_BUDGET as C} from './swamp-light-water.js'

// Production computation includes the same water elevations and bed grid.
terrain(new T.Scene())
const ids=['mangrove','marsh']
const region=id=>SWAMP_ZONES.find(z=>z.id===id)
const selected={mangrove:{x:405,z:1313},marsh:{x:910,z:1922}}
const sky=0xbde2ec,fog=0xc9e7e9,hemi0=0xfffcf4,ground0=0xb7d4ee,sun0=0xffefd7
function fixture(){
 const scene=new T.Scene();scene.background=new T.Color(sky);scene.fog=new T.FogExp2(fog,.00019)
 const hemi=new T.HemisphereLight(hemi0,ground0,1.76),sun=new T.DirectionalLight(sun0,2.1)
 const look=createSwampWorldLook({scene,hemi,sun,zones:SWAMP_ZONES,sampleSwamp,renderLayer:2})
 const camera=new T.OrthographicCamera(-19,19,15,-15,.1,850);camera.layers.enable(2)
 function face(p,y=35){
  camera.position.set(p.x,y,p.z+18);camera.lookAt(p.x,0,p.z);camera.updateMatrixWorld()
 }
 function paint(p,y=35,walking=false,time=1,photo=false){
  face(p,y);look.update({camera,position:p,walking,time,photo})
 }
 const snapshot=()=>[scene.background.getHex(),scene.fog.color.getHex(),scene.fog.density,hemi.color.getHex(),hemi.groundColor.getHex(),hemi.intensity,sun.color.getHex(),sun.intensity,sun.shadow.mapSize.x,sun.shadow.mapSize.y]
 return {scene,look,camera,paint,snapshot,hemi,sun}
}

test('Both water surfaces follow genuine submerged native terrain and face upward',()=>{
 for(const a of SWAMP_ZONES){
  const g=makeSwampWaterGeometry(a,sampleSwamp)
  assert.ok(g.index.count>600&&g.index.count/3<=7600)
  const p=g.attributes.position,w=g.attributes.swampDepth
  let dryMid=0,deeper=0
  for(let i=0;i<g.index.count;i+=3){
   const b=g.index.getX(i),c=g.index.getX(i+1),d=g.index.getX(i+2)
   const x=(p.getX(b)+p.getX(c)+p.getX(d))/3,z=(p.getZ(b)+p.getZ(c)+p.getZ(d))/3
   const s=sampleSwamp(x,z)
   assert.ok(s?.id===a.id,'water triangle center outside polygon')
   if(s.bed>a.waterY+.025)dryMid++
   if(s.waterDepth>.2)deeper++
   const orient=(p.getZ(c)-p.getZ(b))*(p.getX(d)-p.getX(b))-(p.getX(c)-p.getX(b))*(p.getZ(d)-p.getZ(b))
   assert.ok(orient>=0)
   assert.ok(Math.abs(p.getY(b)-a.waterY)<1e-6&&w.getX(b)>=0)
  }
  assert.ok(deeper>300)
  // Actual land uses a piecewise triangular mesh; simulation queries y
  // bilinearly. Tiny differences in ambiguous diagonals remain depth-tested.
  assert.ok(dryMid/(g.index.count/3)<.055,a.id+' dry centers: '+dryMid)
  g.dispose()
 }
})

test('Visual water and live material never add an origin or global overview draw',()=>{
 const h=fixture()
 h.paint({x:1250,z:1600},3251)
 assert.deepEqual(h.look.stats(),{lighting:null,rows:[]})
 h.paint({x:1050,z:2500},25)
 assert.deepEqual(h.look.stats(),{lighting:null,rows:[]})
 for(const id of ids){
  const p=selected[id];h.paint(p)
  assert.deepEqual(h.look.stats().rows.filter(x=>x.visible).map(x=>x.id),[id])
  const m=h.scene.getObjectByName('swamp-water-'+id)
  assert.ok(m.layers.isEnabled(2));assert.equal(m.layers.isEnabled(1),false)
  assert.equal(m.castShadow,false);assert.equal(m.receiveShadow,false);assert.equal(m.material.depthWrite,false)
 }
 h.paint({x:1250,z:1600},3251)
 assert.equal(h.look.stats().rows.filter(x=>x.visible).length,0)
 h.look.dispose();assert.equal(h.scene.children.length,0)
})

test('Different local lighting applies to walking only, preserving exact established beach/flight values',()=>{
 const h=fixture(),base=h.snapshot(),previous=h.scene.background
 h.paint(selected.mangrove)
 assert.deepEqual(h.snapshot(),base)
 h.paint(selected.mangrove,25,true,1)
 const mangrove=h.snapshot()
 assert.notDeepEqual(mangrove,base)
 assert.equal(h.look.stats().lighting,'mangrove')
 h.paint(selected.marsh,25,true,1.3,true)
 assert.notDeepEqual(h.snapshot(),mangrove)
 assert.equal(h.look.stats().lighting,'marsh')
 h.look.clear()
 assert.deepEqual(h.snapshot(),base)
 assert.equal(h.scene.background,previous)
 h.paint(selected.mangrove,25,true)
 h.paint({x:1127,z:2457},20,true)
 assert.deepEqual(h.snapshot(),base)
 assert.equal(h.look.stats().lighting,null)
 h.look.dispose()
})

test('Water wakes use actual wet contacts, are time-limited, and cannot grow buffers',()=>{
 const h=fixture(),wet=selected.mangrove,entry={x:447,z:1356}
 assert.ok(sampleSwamp(wet.x,wet.z).waterDepth>.036)
 assert.equal(h.look.wake(wet,1),false,'not loaded')
 h.paint(wet,25,true,2)
 assert.equal(h.look.wake(entry,2),false,'dry entrance')
 assert.equal(h.look.wake({x:1110,z:2466},2),false,'out of swamp')
 assert.equal(h.look.wake(wet,2,-.4),false)
 for(let i=0;i<42;i++)assert.equal(h.look.blast(wet,2+i*.001),true)
 h.paint(wet,25,true,2.3)
 const read=()=>h.look.stats().rows.find(x=>x.id==='mangrove')
 assert.equal(read().wakeActive,true)
 assert.equal(read().wakeCapacity,8)
 h.paint(wet,25,true,5)
 assert.equal(read().wakeActive,false)
 assert.equal(h.scene.getObjectByName('swamp-water-mangrove').material.uniforms.swampWakes.value.length,8)
 h.look.dispose()
})

test('Local restart clears only its cached wet wake slots; the other biome and lighting stay live',()=>{
 const h=fixture(),m=selected.mangrove,p=selected.marsh
 const wakes=id=>h.scene.getObjectByName('swamp-water-'+id).material.uniforms.swampWakes.value
 const read=id=>h.look.stats().rows.find(x=>x.id===id)
 assert.equal(h.look.reset('mangrove'),false)
 assert.deepEqual(h.look.stats().rows,[])
 h.paint(m,25,true,2)
 assert.equal(h.look.wake(m,2),true)
 assert.equal(h.look.wake(m,2.1),true)
 h.paint(m,25,true,2.2);assert.equal(read('mangrove').wakeActive,true)
 h.paint(p,25,true,2.3)
 assert.equal(h.look.blast(p,2.3),true)
 h.paint(p,25,true,2.35)
 const preserved=wakes('marsh').map(v=>v.toArray()),light=h.snapshot()
 assert.equal(read('marsh').wakeActive,true)
 assert.equal(h.look.reset('mangrove'),true)
 assert.ok(wakes('mangrove').every(v=>v.w===0))
 assert.equal(read('mangrove').wakeActive,false)
 assert.deepEqual(wakes('marsh').map(v=>v.toArray()),preserved)
 assert.equal(read('marsh').wakeActive,true)
 assert.equal(h.look.stats().lighting,'marsh');assert.deepEqual(h.snapshot(),light)
 h.paint(m,25,true,2.4);assert.equal(read('mangrove').wakeActive,false)
 assert.equal(h.look.blast(m,2.4),true)
 assert.equal(wakes('mangrove')[0].w,1,'reset rewinds the allocator')
 h.look.dispose()
})

test('Reflection is a bounded stable mask of matching actual world anchor positions',()=>{
 const zone=region('mangrove'),marsh=region('marsh'),h=fixture(),wet=selected.mangrove
 const list=[{x:419,z:1310,radius:4.7,kind:2,zone:zone.id},{x:390,z:1321,radius:3.3,kind:3,zone:zone.id}]
 const exact=bakeSwampReflection(zone,list),mismatch=bakeSwampReflection(marsh,list)
 assert.ok(exact.some(v=>v>100));assert.equal(exact.length,C.mirrorSize*C.mirrorSize)
 assert.ok(mismatch.every(v=>v===0))
 assert.deepEqual(exact,bakeSwampReflection(zone,list.toReversed()))
 h.look.setReflectionAnchors(zone.id,list)
 assert.deepEqual(h.look.stats().rows,[],'no cold texture allocation')
 h.paint(wet)
 const m=h.scene.getObjectByName('swamp-water-mangrove')
 assert.deepEqual(m.material.uniforms.swampMirror.value.image.data,exact)
 const t=m.material.uniforms.swampMirror.value
 h.look.setReflectionAnchors(zone.id,list);assert.equal(m.material.uniforms.swampMirror.value,t)
 h.look.setReflectionAnchors(zone.id,[]);assert.equal(m.material.uniforms.swampMirrorReady.value,0)
 h.look.dispose()
})
