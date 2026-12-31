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
 const p={x:1150,z:1851,y:sample(1150,1851).floor},s=bike.chassis(Math.PI/2)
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
 for(const fps of [30,60]){
   const p={x:1161,z:1851,y:sample(1161,1851).floor},s=bike.chassis(Math.PI/2)
   let passed=0,air=0
   for(let i=0;i<fps*14&&passed<8;i++){
     const a=Math.atan2((p.x-1161)/27,(p.z-1837)/14),[x,z]=bike.path(a+.23)
     const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz)
     bike.drive(s,p,dx/d*.76,dz/d*.76,1/fps,sample,()=>bike.contact(p))
     const [gx,gz]=bike.path((passed+1)*Math.PI/4)
     if(Math.hypot(p.x-gx,p.z-gz)<2.9)passed++
     air=Math.max(air,s.air)
   }
   assert.equal(passed,8)
   assert.ok(air>.3)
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
