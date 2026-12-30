const test=require('node:test'),assert=require('node:assert/strict')
const code=require('fs').readFileSync(__dirname+'/../cutter.js','utf8')
const Passage=require('node:vm').runInNewContext(code+';Passage')
const world={sites:{core:[1476.67,2594.77]},moorings:[[1441.67,2299.34],[1449.67,2609.67]],swell:(x,z,t)=>Math.sin(x*.31+t)+.27*Math.cos(z*.45-t)}
test('approach from any bearing without visiting a buoy, in either direction',()=>{
 for(const home of [true,false]){
  for(const angle of [0,1.5,3,-1.7]){
   const m=Passage.pilot(world,home),water=()=>true
   const [x,z]=m.target
   assert.equal(m.step(.016,0,0,water,0),false)
   assert.equal(m.speed,0)
   m.heading=angle
   m.x=x-140*Math.cos(angle);m.z=z-140*Math.sin(angle)
   let arrived=false
   for(let i=0;i<1200&&!arrived;i++){
    arrived=m.step(1/60,0,1,water,i/60)
    assert([m.roll,m.y,m.pitch,m.speed].every(Number.isFinite))
   }
   assert(arrived)
   assert(Math.hypot(m.x-x,m.z-z)<=m.radius)
  }
 }
})
test('holding throttle with centred rudder never steers at the destination',()=>{
 const m=Passage.pilot(world,false)
 m.heading=-.4
 for(let i=0;i<400;i++)m.step(1/60,0,1,()=>true,i/60)
 assert(Math.abs(m.heading+.4)<1e-6)
 assert.equal(m.turn,0)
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
