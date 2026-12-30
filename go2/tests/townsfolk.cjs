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
