const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const folk=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../townsfolk.js'),'utf8')+';Townsfolk')
test('streets route residents around buildings and trees without clipping corners',()=>{
  const walls=[[-6,-29,2,2,Math.PI/4]],trees=[[6,-29,.8]]
  const graph=folk.network({roads:[[12,[-20,-29],[20,-29]]],squares:[]},trees,walls)
  let x=-18,z=-29
  const clear=(u,v)=>Math.abs(u+6)+Math.abs(v+29)>2.43*Math.SQRT2&&Math.max(Math.abs(u-6),Math.abs(v+29))>1.18
  for(const [u,v] of graph.path([x,z],[18,-29])){
    assert.ok(Math.hypot(u-x,v-z)<=Math.SQRT2)
    assert.ok(clear(u,v)&&clear(x,v)&&clear(u,z))
    x=u;z=v
  }
  assert.deepEqual([x,z],[18,-29])
})
test('every resident has a distinct name, home, trade and pair of destinations',()=>{
  assert.equal(folk.people.length,18)
  for(const i of [0,1,2,5,6])assert.equal(new Set(folk.people.map(row=>String(row[i]))).size,18)
})
test('a direct hit starts one timed counter, hidden residents cannot be hit and leaving cancels it',()=>{
  const T=require('three'),port=new T.Group()
  port.position.set(1320,0,2200)
  const H={room:null,roads:[[10,[-90,-29],[90,-29]]],squares:[],
    homes:Array.from({length:49},(_,i)=>({x:i-20,z:-33,door:0,l:2,base:0})),
    town:(h,x,z)=>[x+h.x,z+h.z],local:(h,x,z)=>[x-h.x,z-h.z],paving:()=>0}
  const a=folk.create(T,port,()=>new T.Group(),H,()=>0,[],[],{rain:{x:0},solar:{z:0}},()=>.35)
  a.tick(new T.Vector3(0,5,-29),.01)
  const target=[...a.targets()][0],hero=target.p.clone()
  assert.ok(hero.x>1200)
  assert.ok(a.provoke(target))
  assert.equal(a.provoke(target),false)
  assert.equal(a.retaliate(.3,hero),false)
  assert.equal(a.retaliate(.41,hero),false)
  assert.equal(a.retaliate(.02,hero,()=>true),target.p)
  assert.equal(a.retaliate(.8,hero),false)
  a.provoke(target);assert.equal(a.retaliate(.8,hero.clone().add(new T.Vector3(30,0,0))),false)
  a.provoke(target);assert.equal(a.retaliate(.8,hero,()=>false),false)
  a.provoke(target);assert.equal(a.retaliate(.8,hero.clone().add(new T.Vector3(3,0,0)),()=>true),false)
  a.provoke(target)
  H.room={}
  assert.equal([...a.targets()].length,0)
  assert.equal(a.retaliate(.5,hero),false)
})
