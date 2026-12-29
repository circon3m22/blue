const test=require('node:test')
const assert=require('node:assert/strict')
const O=require('../outcrops.js')
const config={
  bounds:[10,10,470,450],
  safe:(x,z,r)=>Math.abs(x-90)>r+2&&Math.abs(z-176)>r+2,
  height:(x,z)=>24+4*Math.sin(x*.17)+2*Math.cos(z*.16),
  biome:(x,y,z)=>z<140?'sandstone':'shale'
}
function mesh(s){
  const vertices=[]
  O.build(s,{
    tri(col,...points){
      assert.ok(Number.isInteger(col))
      for(const p of points)assert.ok(p.every(Number.isFinite))
      vertices.push(...points)
    },
    rod(col,a,b,r){assert.ok(r>0&&[...a,...b].every(Number.isFinite))}
  })
  return vertices
}
test('deterministic ledges, roots and rockfall use real 3D geometry with protected trail corridors',()=>{
  const sites=O.locate(config)
  for(const s of [sites.find(s=>s.arch),sites.find(s=>s.roots),sites.find(s=>s.kind==='sandstone')]){
    assert.ok(s)
    const points=mesh(s)
    assert.ok(points.length>1000)
    assert.deepEqual(points,mesh(s))
  }
  for(const s of sites)for(const c of s.colliders)
    assert.ok(config.safe(c.x,c.z,Math.max(c.a,c.b)))
})
test('streamed arches keep the passage open, block their feet and release distant buffers',()=>{
  let count=0
  const scene={add(){count++},remove(){}}
  const out=O.create(scene,()=>({geometry:{dispose(){count--}}}),config)
  const s=out.sites.find(s=>s.arch)
  const [x,z]=s.point(0,0)
  out.update({x,y:s.y,z},false)
  assert.ok(count>0)
  for(let i=-1.5;i<=1.5;i+=.25){
    const [x,z]=s.point(0,i),p={x,y:s.bed(0,i),z}
    out.contact(p)
    assert.deepEqual([p.x,p.z],[x,z])
  }
  for(const {x,z} of s.colliders){
    const p={x,y:config.height(x,z),z}
    out.contact(p)
    assert.ok(Math.hypot(p.x-x,p.z-z)>1)
  }
  out.update({x:-500,y:0,z:-500},false)
  assert.equal(count,0)
})
