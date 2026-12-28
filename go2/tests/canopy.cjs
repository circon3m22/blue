const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
const api=vm.runInNewContext(fs.readFileSync(__dirname+'/../canopy.js','utf8')+';Canopy')
test('species share atlas coordinates, anchored trunks and bounded LOD costs',()=>{
 for(const species of ['oak','fir','pine','birch','orange','larch','dwarf','maple','cypress']){
   let budget=680
   for(const lod of [0,1,2]){
     const g=api.geometry(T,species,8,lod,445)
     g.computeBoundingBox()
     const {min,max}=g.boundingBox
     assert(min.y<0&&max.y>6&&max.y<10.5)
     assert(g.index.count/3<=budget)
     budget=g.index.count/3
     for(const i of g.index.array)assert(i<g.attributes.position.count)
     for(const f of g.attributes.uv.array)assert(f>=0&&f<=1)
     for(const f of g.attributes.normal.array)assert(Number.isFinite(f))
   }
   assert.equal(budget,6)
 }
})
