import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {beachPropShape,createSouthBeachPropPhysics,updateBeachPlantSpring} from './south-beach-prop-physics.js'
const matrix=(x,z,s=1,y=1)=>new T.Matrix4().makeRotationY(.27).scale(new T.Vector3(s,s,s)).setPosition(x,y,z)
const mPos=m=>m.elements.slice(12,15)

test('Each original prop has the exact collider reference and lives, breaks alone, and resets once',()=>{
 const exact=[1080,2541,.61,1.07], permanent=[1079,2537,.7,3]
 const obstacles=[exact,permanent],a=matrix(1080,2541),b=matrix(1081.2,2541),c=matrix(1079,2534)
 const {furniture:f}=createSouthBeachPropPhysics({obstacles})
 const chair=f.add({matrix:a,paint:0xff483f,collider:exact}),pole=f.add({matrix:b,pole:true,paint:0x009b9c})
 const outside=f.add({matrix:c,paint:0xff483f})
 assert.equal(chair.collider,exact)
 assert.deepEqual(pole.collider,[1081.2,2541,.16,2.86])
 assert.equal(chair.life,beachPropShape.chair.hp);assert.equal(pole.life,beachPropShape.parasol.hp)
 assert.equal(obstacles.length,4)
 assert.equal(f.add({matrix:a}),chair,'no duplicated collision registration')
 --chair.life
 assert.equal(f.isBroken(a),false);assert.equal(obstacles.includes(exact),true)
 --chair.life;f.breakProp(chair);f.breakProp(chair)
 assert.equal(f.isBroken(a),true);assert.equal(f.isBroken(b),false);assert.equal(f.isBroken(c),false)
 assert.ok(obstacles.includes(pole.collider)&&obstacles.includes(permanent)&&obstacles.includes(outside.collider))
 assert.equal(obstacles.includes(exact),false)
 f.reset();f.reset()
 assert.equal(f.isBroken(a),false);assert.equal(chair.life,2)
 assert.equal(obstacles.filter(x=>x===exact).length,1)
})
test('Non-lethal recoil never moves the anchored prop or spends HP',()=>{
 const {furniture:f,bushes:b}=createSouthBeachPropPhysics({obstacles:[]})
 const a=matrix(1080,2541),own=f.add({matrix:a,pole:true,paint:0xff483f})
 b.update(.02,5,null)
 f.impact(own,new T.Vector3(1080,2,2541),new T.Vector3(0,0,1),1)
 const p=f.pose(a,5.08)
 assert.notDeepEqual(p.elements,a.elements)
 assert.deepEqual(mPos(p),mPos(a));assert.deepEqual(own.collider,[1080,2541,.16,2.86])
 assert.equal(own.life,3);assert.equal(f.pose(a,5.7),a)
 f.reset();assert.equal(f.pose(a,5.1),a)
})
test('Bend, damping and press match the unmodified source shrub equation',()=>{
 const b={x:1081.1,z:2550.5,s:1.04,y:1.2,vx:0,vz:0,dx:0,dz:0,press:0}
 const a={...b}
 for(let i=0;i<120;i++){
  const t=i/60,dt=1/60,p={x:1080.91+.2*Math.sin(t*7),y:1.22,z:2550.28},v={x:1.2,y:0,z:.1},rolling=i>90
  // Independent literal of goat/shrubs.js spring.
  const u=a.x-p.x,z=a.z-p.z,d=Math.hypot(u,z)
  const c=Math.max(0,1-d/(a.s+.42))*Math.max(0,1-Math.abs(a.y-p.y)*1.3)
  const q=c*(rolling?1.54:.93)/Math.max(.26,d)
  const g=.041*Math.sin(t*1.72+a.x)+.028*Math.sin(a.z+t*3.1)
  const damp=Math.exp(-dt*8.6)
  a.vx=(a.vx+(q*u+v.x*.046*c+g-a.dx)*dt*157)*damp
  a.vz=(a.vz+(q*z+v.z*.046*c+.4*g-a.dz)*dt*157)*damp
  a.dx+=dt*a.vx;a.dz+=dt*a.vz;a.press+=(c*(rolling?.83:.44)-a.press)*(1-Math.exp(-dt*12))
  assert.equal(updateBeachPlantSpring(b,dt,t,p,v,rolling),c);assert.deepEqual(b,a)
 }
})
test('Walking/rustle, roll, flower and distant gust preserve anchor; blast stops at 4.5m',()=>{
 const obstacles=[],sounds=[]
 const {bushes:b}=createSouthBeachPropPhysics({obstacles,audio:{play:(...a)=>sounds.push(a)}})
 const shrub=matrix(1080,2541),flower=matrix(1080,2540.6,.65),far=matrix(1085.1,2541)
 const sh=b.add(shrub),fl=b.add(flower,{kind:'flower'}),F=b.add(far)
 assert.equal(obstacles.length,0,'only thick palm trunks and furniture are solid')
 const p={x:1079.83,y:1,z:2540.92},v={x:1.7,y:0,z:.5}
 for(let i=0;i<12;i++)b.update(1/60,i/60,p,v,false)
 assert.equal(sounds.length,1);assert.equal(sounds[0][0],'sand')
 assert.ok(sh.press>.07&&fl.press>.03)
 for(const raw of [shrub,flower,far]){
  const bent=b.pose(raw,.23);assert.deepEqual(mPos(bent),mPos(raw));assert.notDeepEqual(bent.elements,raw.elements)
 }
 assert.equal(F.press,0)
 const before=sh.press
 for(let i=0;i<12;i++)b.update(1/60,.24+i/60,p,v,true)
 assert.ok(sh.press>before*1.2);assert.equal(sounds.length,1)
 assert.equal(b.impulse(p,15),2);assert.ok(Math.abs(fl.vx)>0)
 assert.equal(F.vx,0);assert.equal(b.lastImpulse.power,15)
 b.reset();b.update(1/60,.5,p,v,false,false)
 assert.equal(sounds.length,1,'camera motion must not touch the plants or make foot sounds')
 assert.equal(b.lastImpulse.power,0);assert.equal(sh.press,0);assert.equal(fl.press,0)
})
