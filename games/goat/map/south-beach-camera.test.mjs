import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {beachViews} from './south-beach-camera.js'
import {shore,across} from './shore.js'
const spawn=new Vector3(1080,1.66,shore(1080)-21)
const setup=()=>{
 const view=beachViews({ground:()=>1.66,seabed:()=>1.66});view.resize(844,390);view.reset(spawn);return view
}
test('The default overhead camera matches the GOAT orthographic span and heading',()=>{
 const v=setup(),c=v.frame(spawn,1/60,false)
 assert.ok(c.isOrthographicCamera&&c.fixedView);assert.ok(Math.abs(c.top*2-9.1)<1e-8)
 assert.ok(Math.abs(c.position.distanceTo(new Vector3(1080,2.7,spawn.z))-32)<1e-8)
 assert.ok(Math.abs(v.turn+Math.PI/5)<1e-8)
 v.pan(150,90);assert.equal(v.turn,-Math.PI/5)
 v.resize(390,844);assert.ok(c.top*2>9.1)
 v.wheel(-1e6);assert.equal(v.width,7);v.pinch(200,20);assert.equal(v.width,18)
})
test('Orbit is independent, can rotate and respects both zoom bounds',()=>{
 const v=setup();v.fixedMode(false);const c=v.frame(spawn,1/60,false)
 assert.ok(c.isPerspectiveCamera&&!c.photo&&c.far>500)
 const turn=v.turn;v.pan(100,40);assert.notEqual(v.turn,turn)
 v.wheel(-1e5);assert.equal(v.distance,2.2)
 v.pinch(240,15);assert.equal(v.distance,13)
 v.fixedMode(true);assert.ok(v.camera.isOrthographicCamera)
})
test('Local photo camera does not move Knopik or leave the beach',()=>{
 const v=setup();v.frame(spawn,1/60,false);v.setPhoto(true)
 assert.ok(v.camera.isPerspectiveCamera&&v.camera.photo)
 const original=spawn.clone()
 for(let i=0;i<2200;i++){v.movePhoto(1,1,1,.08,true);v.frame(spawn,.08,false)}
 const {x,y,z}=v.camera.position
 assert.ok(x>=884&&x<=1604&&y<=31)
 assert.ok(across(x,z)>=-103.000001&&across(x,z)<=39.000001)
 assert.deepEqual(spawn,original)
 v.setPhoto(false); assert.ok(v.camera.isOrthographicCamera)
})
