import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {beachViews} from './south-beach-camera.js'
import {shore,across} from './shore.js'
const spawn=new Vector3(1080,1.66,shore(1080)-21)
const setup=()=>{
 const view=beachViews({ground:()=>1.66,seabed:()=>1.66});view.resize(844,390);view.reset(spawn);return view
}
test('The overhead beach camera widens the shot without changing the GOAT heading',()=>{
 const v=setup(),c=v.frame(spawn,1/60,false)
 assert.ok(c.isOrthographicCamera&&c.fixedView);assert.ok(Math.abs(c.top*2-10.25)<1e-8)
 assert.ok(Math.abs(c.position.distanceTo(new Vector3(1080,2.7,spawn.z))-32)<1e-8)
 assert.ok(Math.abs(v.turn+Math.PI/5)<1e-8)
 v.pan(150,90);assert.equal(v.turn,-Math.PI/5)
 v.resize(390,844);assert.ok(c.top*2>10.25)
 v.wheel(-1e6);assert.equal(v.width,7);v.pinch(200,20);assert.equal(v.width,25)
})
test('Orbit is independent, can rotate and respects both zoom bounds',()=>{
 const v=setup();v.fixedMode(false);const c=v.frame(spawn,1/60,false)
 assert.ok(c.isPerspectiveCamera&&!c.photo&&c.far===1950)
 const turn=v.turn;v.pan(100,40);assert.notEqual(v.turn,turn)
 v.wheel(-1e5);assert.equal(v.distance,2.2)
 v.pinch(240,15);assert.equal(v.distance,17)
 v.fixedMode(true);assert.ok(v.camera.isOrthographicCamera)
})
test('Local photo camera does not move Knopik or leave the beach',()=>{
 const v=setup();v.frame(spawn,1/60,false);v.setPhoto(true)
 assert.ok(v.camera.isPerspectiveCamera&&v.camera.photo&&v.camera.far===2140)
 const original=spawn.clone()
 for(let i=0;i<2200;i++){v.movePhoto(1,1,1,.08,true);v.frame(spawn,.08,false)}
 const {x,y,z}=v.camera.position
 assert.ok(x>=884&&x<=1604&&y<=31)
 assert.ok(across(x,z)>=-103.000001&&across(x,z)<=39.000001)
 assert.deepEqual(spawn,original)
 v.setPhoto(false); assert.ok(v.camera.isOrthographicCamera)
})

test('Rakushki keeps its old clip ranges and framing, with independent southern zoom',()=>{
 const v=setup()
 assert.equal(v.camera.far,365);v.wheel(250)
 const beachSpan=v.width;assert.equal(beachSpan,12.25)
 v.reset(spawn,true);assert.equal(v.camera.far,950)
 v.fixedMode(true);assert.equal(v.camera.far,160);assert.equal(v.width,9.1)
 v.fixedMode(false);v.pinch(240,15);assert.equal(v.distance,13)
 v.frame(spawn,1/60,false);v.setPhoto(true);assert.equal(v.camera.far,950)
 v.reset(spawn,false);assert.equal(v.camera.far,365);assert.equal(v.width,beachSpan)
})

const centerAt=(camera,d)=>camera.getWorldDirection(new Vector3()).multiplyScalar(d).add(camera.position)
const ndc=(camera,d)=>centerAt(camera,d).project(camera).z
const verifyDepth=(camera,oldFar,newFar)=>{
 assert.equal(camera.near,.06)
 assert.equal(camera.far,newFar)
 assert.ok(ndc(camera,oldFar*1.1)<1)
 assert.ok(ndc(camera,newFar*1.01)>1)
 for(const m of [.08,.32,1,6.6,32,55,120,oldFar*1.1]){
  const world=centerAt(camera,m)
  const d=world.clone().project(camera)
  assert.ok(d.clone().unproject(camera).distanceTo(world)<1e-5,'projection/reflection inverse remains coherent')
  const sampled=(d.z+1)*.5
  const linear=camera.isOrthographicCamera?camera.near+(camera.far-camera.near)*sampled:
   camera.near*camera.far/(camera.far-sampled*(camera.far-camera.near))
  assert.ok(Math.abs(linear-m)<1e-5,'post-processing uses the true widened depth range')
 }
}
test('all southern camera clip ranges extend actual projected depth without moving the default framing',()=>{
 const v=setup()
 verifyDepth(v.frame(spawn,1/60,false),225,365)
 v.fixedMode(false);verifyDepth(v.frame(spawn,1/60,false),1280,1950)
 assert.ok(Math.abs(v.camera.fov-48)<1e-10)
 v.setPhoto(true);verifyDepth(v.frame(spawn,1/60,false),1320,2140)
 assert.ok(Math.abs(v.camera.fov-48)<1e-10)
})
test('top projection refreshes Z when beach and harbour share exactly the same saved zoom',()=>{
 const v=setup()
 v.wheel((9.1-v.width)/.008)
 assert.equal(v.width,9.1)
 v.frame(spawn,1/60,false)
 assert.ok(ndc(v.camera,200)<1)
 v.reset(spawn,true);v.fixedMode(true)
 v.frame(spawn,1/60,false)
 assert.equal(v.width,9.1)
 assert.equal(v.camera.far,160)
 assert.ok(ndc(v.camera,200)>1,'projection uses port depth even if width is unchanged')
 v.reset(spawn,false)
 v.frame(spawn,1/60,false)
 assert.equal(v.width,9.1)
 assert.ok(ndc(v.camera,200)<1)
})

test('top slider, wheel and pinch use one clamped span across cameras and rotation',()=>{
 const v=setup()
 assert.deepEqual(v.topSpan,{value:10.25,min:7,max:25})
 assert.equal(v.setTopSpan(16.45),true)
 assert.equal(v.width,16.45)
 v.wheel(250)
 assert.equal(v.topSpan.value,18.45)
 v.pinch(100,50)
 assert.equal(v.topSpan.value,25)
 v.resize(320,568)
 assert.equal(v.topSpan.value,25)
 const camera=v.frame(spawn,1/60,false)
 const target=camera.getWorldDirection(new Vector3()).multiplyScalar(32).add(camera.position)
 v.setPhoto(true);assert.equal(v.setTopSpan(9),false)
 v.frame(spawn,1/60,false);v.setPhoto(false)
 v.fixedMode(false);assert.equal(v.setTopSpan(9),false)
 v.fixedMode(true)
 const returned=v.frame(spawn,1/60,false)
 assert.equal(v.topSpan.value,25)
 assert.ok(target.distanceTo(returned.getWorldDirection(new Vector3()).multiplyScalar(32).add(returned.position))<1e-8)
 assert.equal(v.setTopSpan(NaN),false)
 assert.equal(v.setTopSpan(1),true);assert.equal(v.width,7)
 v.reset(spawn,true);v.fixedMode(true);assert.equal(v.setTopSpan(15),false)
 assert.deepEqual(v.topSpan,{value:9.1,min:7,max:18})
})
