import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createFreeFlight,flightAngles,flightStick,flightWheelPixels,freeFlightBounds} from './free-flight-input.js'

const flat=()=>0,dist=p=>Math.hypot(p.x,p.z),near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
function rig({x=0,y=40,z=0,yaw=0,pitch=0,ground=flat,speed=55,ceiling=9000}={}){
 const motion=createFreeFlight(),p={x,y,z}
 let orientation={yaw,pitch}
 motion.reset(yaw,pitch)
 function time(total,rate,controls={}){
  const n=Math.round(total*rate),dt=total/n
  for(let i=0;i<n;i++)orientation=motion.step(p,dt,{...orientation,x:0,y:0,z:0,speed,ground,ceiling,...controls})
  return {...p,...orientation}
 }
 return {motion,p,time}
}

test('manual flight ramps then brakes at 30, 60 and 120 Hz without lasting drift',()=>{
 const results=[]
 for(const rate of [30,60,120]){
  const r=rig()
  r.time(.1,rate,{z:-1})
  assert.ok(dist(r.p)>1&&dist(r.p)<3,'instead of an instantaneous 5.5 m')
  r.time(.9,rate,{z:-1})
  const atRelease=dist(r.p)
  r.time(.5,rate)
  assert.ok(dist(r.p)-atRelease<4.2,'short brake with the original 55 m/s top speed')
  const afterBrake=dist(r.p)
  r.time(2,rate)
  assert.ok(dist(r.p)-afterBrake<.01)
  results.push(dist(r.p))
 }
 near(results[0],results[2],.001)
})
test('input direction follows camera yaw, with bounded pitch and normalized diagonal speed',()=>{
 const r=rig({yaw:Math.PI/2})
 r.time(.7,60,{z:-1})
 assert.ok(r.p.x>25);near(r.p.z,0)
 const straight=rig(),diagonal=rig()
 straight.time(1,60,{z:-1});diagonal.time(1,60,{x:1,z:-1})
 near(dist(straight.p),dist(diagonal.p))
 r.motion.look(75,9999)
 const first=r.time(1/60,60)
 assert.ok(first.yaw>Math.PI/2&&first.yaw<Math.PI/2+.375,'smoothing starts in first frame')
 assert.ok(first.pitch<0&&first.pitch> -1.568)
 const settled=r.time(.7,60)
 near(settled.yaw,Math.PI/2+.375);near(settled.pitch,-1.568)
})
test('camera handoff preserves forward direction even when a source uses an XYZ Euler',()=>{
 const source=new T.PerspectiveCamera()
 source.position.set(13,28,5);source.lookAt(-5,2,-7);source.updateMatrixWorld(true)
 const look=source.getWorldDirection(new T.Vector3())
 const {yaw,pitch}=flightAngles(look)
 const receiver=new T.PerspectiveCamera()
 receiver.rotation.set(pitch,-yaw,0,'YXZ')
 const handed=receiver.getWorldDirection(new T.Vector3())
 near(look.dot(handed),1)
 assert.equal(flightAngles({x:0,y:-1,z:0},.8).yaw,.8)
})
test('joystick idle only covers the center, while wheel preserves small trackpad intent',()=>{
 for(const a of [[0,0],[.5,4],[-5,1]])assert.deepEqual(flightStick(...a),{x:0,z:0,dx:0,dz:0})
 const half=hypotStick(flightStick(18,0))
 assert.ok(half>.2&&half<.4)
 near(hypotStick(flightStick(99,-77)),1)
 assert.equal(flightWheelPixels(1,0,320),1)
 assert.equal(flightWheelPixels(3,1,320),48)
 assert.equal(flightWheelPixels(1,2,320),240)
 const touch=rig({y:3000}),wheel=rig({y:3000})
 touch.motion.zoom(1,3000);wheel.motion.zoom(120,3000)
 touch.time(1,60);wheel.time(1,60)
 near(wheel.p.z/touch.p.z,120,.2)
 touch.motion.zoom(80,3000);touch.motion.reset(0,0)
 const prior=touch.p.z
 touch.time(.5,60)
 near(touch.p.z,prior)
})
function hypotStick({x,z}){return Math.hypot(x,z)}
test('flight respects the terrain along a boosted segment, the world bounds and ceiling',()=>{
 const ridge=x=>Math.abs(x)<8?50:0
 const r=rig({x:-30,y:2,ground:ridge,speed:840})
 r.time(.16,12.5,{x:1})
 assert.ok(r.p.x>8&&r.p.y>=51.7,'moving across a ridge never tunnels through it')
 const edge=rig({x:freeFlightBounds.maxX-1,y:4,ceiling:25,speed:840})
 edge.time(.24,25,{x:1,y:1});near(edge.p.x,freeFlightBounds.maxX);near(edge.p.y,25)
 edge.time(.24,25,{x:-1,y:-1})
 assert.ok(edge.p.x<freeFlightBounds.maxX-8)
 near(edge.p.y,freeFlightBounds.clearance)
})
