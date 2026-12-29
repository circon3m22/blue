const test=require('node:test'),assert=require('node:assert/strict')
const code=require('fs').readFileSync(__dirname+'/../cutter.js','utf8')
const Passage=require('node:vm').runInNewContext(code+';Passage')
const world={moorings:[[1441.67,2299.34],[1449.67,2609.67]],swell:(x,z,t)=>Math.sin(x*.31+t)+.27*Math.cos(z*.45-t)}
test('both passages require throttle and follow open water with a neutral helm',()=>{
 for(const home of [true,false]){
  const m=Passage.pilot(world,home),water=()=>true
  for(let i=0;i<120;i++)assert(!m.step(1/60,0,0,water,i/60))
  assert.equal(m.speed,0)
  let i=0
  for(;i<6000;i++){
   if(m.step(1/60,0,1,water,i/60))break
   assert([m.roll,m.y,m.pitch,m.speed].every(Number.isFinite))
  }
  assert(i>1200&&i<6000)
  const [x,z]=world.moorings[home?0:1]
  assert(Math.hypot(m.x-x,m.z-z)<6)
 }
})
test('boat turns, coasts, stops before a shoal and can reverse away',()=>{
 const p=Passage.pilot(world,false),heading=p.heading
 for(let i=0;i<36;i++)p.step(1/60,1,1,()=>true,i/60)
 assert(p.heading>heading)
 const speed=p.speed
 p.step(.015,0,0,()=>true,1)
 assert(p.speed>0&&p.speed<speed)
 const {x,z}=p
 p.step(.015,0,1,()=>false,1)
 assert.equal(p.x,x);assert.equal(p.z,z)
 p.step(.015,0,-1,()=>true,1)
 assert(p.speed<0)
})
