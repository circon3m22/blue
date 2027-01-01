const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const bike=vm.runInNewContext(fs.readFileSync(__dirname+'/../pitbike.js','utf8')+';PitBike')
const flat=()=>({floor:1,waterDepth:0})
test('speed, braking, turning and collision at different frame rates',()=>{
 for(const fps of [20,30,60,120]){
  const p={x:0,y:1,z:0},s=bike.chassis(0)
  const run=(x,z,t,wall=()=>{},brake=false)=>{for(let i=0;i<fps*t;i++)bike.drive(s,p,x,z,1/fps,flat,wall,brake)}
  run(0,1,2)
  assert.ok(p.z>20&&p.z<21&&s.speed===17)
  run(1,0,.5);assert.ok(p.x>1&&s.lean<0)
  run(0,0,1,()=>{},true);assert.equal(s.speed,0)
  const edge=p.x+2
  run(1,0,1,()=>p.x=Math.min(edge,p.x));assert.ok(p.x<=edge+.004)
 }
})
test('native track has rideable gates, airborne crests and a level container pad',()=>{
 const width=100,grid=new Float32Array(10000).fill(50)
 bike.grade(grid,1111,1787,1,width)
 const sample=(x,z)=>{
  const u=x-1111,v=z-1787,k=Math.floor(u)+width*Math.floor(v)
  return {floor:grid[k]+(grid[k+1]-grid[k])*(u%1),waterDepth:0}
 }
 assert.equal(sample(...bike.home).floor,52)
 const p={x:1150,z:1861,y:sample(1150,1861).floor},s=bike.chassis(Math.PI/2)
 let maxAir=0
 for(let i=0;i<174;i++){
  bike.drive(s,p,1,0,1/60,sample,()=>{})
  maxAir=Math.max(maxAir,s.air)
 }
 assert.ok(maxAir>.12&&p.x>1180)
 assert.ok(s.air<.2)
})
test('a complete powered lap stays inside the gates at 30 and 60 Hz',()=>{
 const width=769,u=4/3,g=new Float32Array(width*897).fill(52)
 bike.grade(g,1960/3,4928/3,u,width)
 function sample(x,z){
   const a=(x-1960/3)/u,b=(z-4928/3)/u,k=Math.floor(a)+width*Math.floor(b),m=a%1,l=b%1
   return {floor:(g[k]*(1-m)+g[k+1]*m)*(1-l)+(g[k+width]*(1-m)+g[k+width+1]*m)*l,waterDepth:0}
 }
 for(const rain of [0,1]){
  const bike=vm.runInNewContext(fs.readFileSync(__dirname+'/../pitbike.js','utf8').replace('let wetness=0','let wetness='+rain)+';PitBike')
  bike.grade(g,1960/3,4928/3,u,width)
  for(const fps of [30,60]){
   const p={x:1161,z:1861,y:sample(1161,1861).floor},s=bike.chassis(Math.PI/2)
   let passed=0,air=0
   for(let i=0;i<fps*21&&passed<8;i++){
     const a=Math.atan2((p.x-1161)/38,(p.z-1837)/24),[x,z]=bike.path(a+.17)
     const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
     bike.drive(s,p,dx/d*.76,dz/d*.76,1/fps,sample,()=>bike.contact(p))
     const [gx,gz]=bike.path((passed+1)*Math.PI/4)
     if(Math.hypot(p.x-gx,p.z-gz)<2.9)passed++
     air=Math.max(air,s.air)
   }
   assert.equal(passed,8)
   assert.ok(air>.3)
  }
 }
})
test('a single swipe brakes consistently, and tyres trail the steering',()=>{
 for(const fps of [20,30,60,120]){
   const p={x:0,y:1,z:0},s=bike.chassis(0)
   s.speed=16
   for(let i=0;i<fps*.4;i++)bike.drive(s,p,0,1,1/fps,flat,()=>{},i===0)
   assert.ok(s.speed>8&&s.speed<9)
   for(let i=0;i<fps*.25;i++)bike.drive(s,p,1,0,1/fps,flat,()=>{})
   assert.ok(s.yaw>s.course&&s.course>0&&s.lean<0)
 }
})
test('airborne steering cannot redirect momentum, landing compresses suspension',()=>{
 const p={x:0,y:2,z:0},s=bike.chassis(0)
 s.air=1;s.speed=11
 for(let i=0;i<12;i++)bike.drive(s,p,1,0,1/60,flat,()=>{},true)
 assert.equal(p.x,0);assert.equal(s.speed,11)
 for(let i=0;i<10;i++)bike.drive(s,p,0,1,1/60,flat,()=>{})
 assert.equal(s.air,0);assert.ok(s.compression>0)
})
test('low speed turns roll forward, small stick drift and paused frames do not move the bike',()=>{
 const s=bike.chassis(0),p={x:0,y:1,z:0},free=()=>{}
 bike.drive(s,p,0,1,0,flat,free,false)
 bike.drive(s,p,.03,-.02,.2,flat,free,false)
 assert.deepEqual(p,{x:0,y:1,z:0});assert.equal(s.yaw,0)
 bike.drive(s,p,1,0,.25,flat,free,false)
 assert.ok(p.z>.15&&s.speed>1&&s.yaw>0)
})
test('oblique impacts keep rolling along the wall',()=>{
 const s=bike.chassis(.45),p={x:0,y:1,z:0}
 s.speed=12
 bike.drive(s,p,.44,.9,.15,flat,()=>{p.x=Math.min(0,p.x)},false)
 assert.equal(p.x,0);assert.ok(p.z>1.3&&s.speed>7)
})
test('paws follow the grips and pegs during steering, compression and leaning',()=>{
 const T=require('three'),frame=new T.Group(),offset=new T.Group(),body=new T.Group(),pair=()=>[new T.Group(),new T.Group()]
 const actor={body,head:new T.Group(),tail:new T.Group(),arms:pair(),legs:pair(),eyes:pair(),ears:pair()}
 frame.add(offset);offset.add(body,...actor.legs);body.add(...actor.arms)
 const pose=bike.seat(T,actor,frame,offset)
 for(const [speed,steer,lean,weight,crouch] of [[0,0,0,0,0],[2,1,-.12,0,0],[17,-1,.48,.06,0],[10,1,-.32,-.08,0],[10,0,0,.03,.085]]){
   const s=Object.assign(bike.chassis(0),{speed,steer,lean,weight,crouch,pitch:.23,compression:.09})
   pose(s,0)
   const u=Math.min(speed/16,1),theta=steer*(.42-.26*u*u*(3-2*u))
   const fork=new T.Group()
   fork.rotation.y=theta;fork.position.set(0,.85,.335)
   for(let i=0;i<2;i++){
     const side=i?1:-1
     const grip=fork.localToWorld(new T.Vector3(side*.297,.199,-.05)).multiplyScalar(1.1)
     const peg=new T.Vector3(side*.202,.567,.033).multiplyScalar(1.1)
     const hand=frame.worldToLocal(actor.arms[i].localToWorld(new T.Vector3(side*.049,-.329,.014)))
     const foot=frame.worldToLocal(actor.legs[i].localToWorld(new T.Vector3(0,-.336,.035)))
     assert.ok(hand.distanceTo(grip)<.025)
     assert.ok(foot.distanceTo(peg)<.015)
   }
 }
 pose(null)
 for(const limb of [...actor.arms,...actor.legs])assert.deepEqual(limb.scale.toArray(),[1,1,1])
 assert.equal(frame.position.y+offset.position.y,0)
})
test('the infield, expanded lanes and shoulders cover deep terrain holes',()=>{
 const width=151,grid=new Float32Array(width*width).fill(-80)
 bike.grade(grid,1086,1762,1,width)
 for(let z=-36;z<=36;z++)for(let x=-50;x<=50;x++){
   const a=Math.atan2(x/38,z/24),[u,v]=bike.path(a)
   if(Math.hypot(x,z)>Math.hypot(u-1161,v-1837)+10)continue
   const k=75+x+(75+z)*width
   assert.ok(grid[k]>49&&grid[k]<55)
   assert.ok(Math.abs(grid[k]-grid[k+1])<.6&&Math.abs(grid[k]-grid[k+width])<.6)
 }
})
test('guardrails stop fast and airborne riders on the cliff side but keep a level exit',()=>{
 const width=151,grid=new Float32Array(width*width).fill(52)
 for(let z=0;z<width;z++)for(let x=0;x<width;x++)
   if(x>75||Math.abs(z-75)>14)grid[z*width+x]=-40
 bike.grade(grid,1086,1762,1,width)
 for(const fps of [15,30,60,120])for(const air of [0,2]){
   for(const a of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.25,Math.PI*1.75]){
     const [x,z]=bike.path(a),dist=Math.hypot(x-1161,z-1837)
     const dx=(x-1161)/dist,dz=(z-1837)/dist
     const p={x,z,y:1+air},s=bike.chassis(Math.atan2(dx,dz))
     Object.assign(s,{speed:19,air,vy:air?4:0})
     for(let i=0;i<fps;i++){
       bike.drive(s,p,dx,dz,1/fps,flat,()=>bike.contact(p))
       const phase=Math.atan2((p.x-1161)/38,(p.z-1837)/24)
       const [u,v]=bike.path(phase)
       assert.ok(Math.hypot(p.x-1161,p.z-1837)<Math.hypot(u-1161,v-1837)+7.6)
     }
   }
 }
 const p={x:1123,z:1837,y:1},s=bike.chassis(-Math.PI/2)
 s.speed=17
 for(let i=0;i<60;i++)bike.drive(s,p,-1,0,1/60,flat,()=>bike.contact(p))
 assert.ok(p.x<1110)
})
test('S bends, backtracking, continuous laps and leaving the course',()=>{
 const src=fs.readFileSync(__dirname+'/../pitbike.js','utf8')
 const api=vm.runInNewContext(src.replace('return {init,draw','return {lap,field,get race(){return race},init,draw')+';PitBike')
 const messages=[]
 function tick(i,d=0){
   const [x,z]=api.path(i*Math.PI/64,d)
   assert.ok(Math.abs(api.field(x,z).d-d)<1e-8)
   api.lap({x,z},.1,msg=>messages.push(msg))
 }
 assert.ok(Math.abs(api.path(Math.PI+.27)[1]-api.path(Math.PI-.27)[1])>4)
 for(let i=-1;i<=257;i++)tick(i)
 assert.deepEqual(messages,['Рекорд · 12.80 с','Круг · 12.80 с'])
 for(let i=256;i>248;i--)tick(i)
 assert.ok(api.race.back>.16)
 tick(249,7)
 assert.equal(api.race,null)
 assert.match(messages.at(-1),/Съезд/)
})
test('mud slows launches, spins the rear, extends braking and throws no dirt in flight',()=>{
 function run(x,z,speed,brake,air=0){
   const p={x,z,y:1+air},s=Object.assign(bike.chassis(Math.PI/2),{speed,air})
   for(let i=0;i<12;i++)bike.drive(s,p,1,0,1/60,flat,()=>{},brake&&i===0)
   return s
 }
 const wet=run(1142,1857,0,false),dry=run(1161,1861,0,false)
 assert.ok(wet.speed<dry.speed&&wet.rearSpin>wet.spin&&wet.roost>0)
 assert.ok(run(1142,1857,10,true).speed>run(1161,1861,10,true).speed)
 const air=run(1142,1857,10,false,2)
 assert.equal(air.roost,0)
 assert.equal(air.speed,10)
})
test('mud particles and tracks stay within one fixed batch and expire',()=>{
 const T=require('three'),scene=new T.Scene()
 const src=fs.readFileSync(__dirname+'/../pitbike.js','utf8')
 const api=vm.runInNewContext(src.replace('return {init,draw','return {mudEffects,init,draw')+';PitBike')
 const fx=api.mudEffects(T,scene,new T.BoxGeometry(),()=>1)
 const s=Object.assign(bike.chassis(0),{roost:1}),mesh=scene.children[0]
 for(let i=0;i<500;i++)fx({x:0,z:i*.3},s,1/30)
 assert.ok(mesh.count>120&&mesh.count<=156)
 assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
 s.roost=0
 for(let i=0;i<270;i++)fx({},s,1/30)
 assert.equal(mesh.visible,false)
})
