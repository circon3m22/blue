/** Run offline: node --test go2/tests/layout.cjs */
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {createHash}=require('node:crypto')
const {rooms,edges,remapV2}=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../keep-plan.js'),'utf8')+';keepPlan()')
const values=Object.values(rooms)
const near=(x,y,label)=>assert.ok(Math.abs(x-y)<1e-8,label+': '+x+' != '+y)

// Frozen from the original 56 × 54 m, layout-2 version;
// all positions below are relative to the castle's island origin.
const old={
 b0:[-22,-18,12,18],b1:[-6,-18,20,18],b2:[9,-18,10,18],b3:[21,-18,14,18],
 b4:[-22,-1,12,16],b5:[-6,-1,20,16],b6:[9,-1,10,16],b7:[21,-1,14,16],
 b8:[-22,17,12,20],b9:[-6,17,20,20],b10:[9,17,10,20],b11:[21,17,14,20],
 c0:[-21,-18,14,18],c1:[-9,-18,10,18],c2:[5,-18,18,18],c3:[21,-18,14,18],
 c4:[-21,1,14,20],c5:[-9,1,10,20],c6:[5,1,18,20],c7:[21,1,14,20],
 c8:[-21,19,14,16],c9:[-9,19,10,16],c10:[5,19,18,16],c11:[21,19,14,16],
 l0:[-21,-19,14,16],l1:[-4,-19,20,16],l2:[11,-19,10,16],l3:[22,-19,12,16],
 l4:[-21,0,14,22],l5:[-4,0,20,22],l6:[11,0,10,22],l7:[22,0,12,22],
 l8:[-21,19,14,16],l9:[-4,19,20,16],l10:[11,19,10,16],l11:[22,19,12,16],
 g0:[-21,-19,14,16],g1:[-8,-19,12,16],g2:[7,-19,18,16],g3:[22,-19,12,16],
 g4:[-21,-1,14,20],g5:[-8,-1,12,20],g6:[7,-1,18,20],g7:[22,-1,12,20],
 g8:[-21,18,14,18],g9:[-8,18,12,18],g10:[7,18,18,18],g11:[22,18,12,18],
 r0:[-21,-18,14,18],r3:[21,-18,14,18],r4:[-21,0,14,18],r5:[0,-9,28,36],
 r7:[21,0,14,18],r8:[-21,18,14,18],r9:[-7,18,14,18],r10:[7,18,14,18],r11:[21,18,14,18]
}

test('all 57 room IDs and 65 authored links retain story, battles, rewards and locks',()=>{
 assert.equal(values.length,57)
 assert.equal(edges.length,65)
 assert.deepEqual(Object.keys(rooms),Object.keys(old))
 const graph=values.map(({id,name,level,style,army,prop,text,doors})=>[id,name,level,style,army,prop,text,doors.map(d=>[d.to,d.dx,d.dz,d.stairs,d.lock,d.secret])])
 const fingerprint=createHash('sha256').update(JSON.stringify([graph,edges])).digest('hex')
 // Changes to the authored campaign must be explicit, not a side effect of the new plan.
 assert.equal(fingerprint,'eec080d42631092882346363cb2042509c512e22ef7f038f58c0c895b7372a6e')
})

test('all chambers grew; each of the five plates is covered without overlaps',()=>{
 for(const r of values){
   const [,,w,d]=old[r.id]
   assert.ok(r.w>w&&r.d>d,r.id+' shrank')
 }
 for(let level=-1;level<4;level++){
   const floor=values.filter(r=>r.level===level)
   let area=0
   floor.forEach((r,i)=>{
     assert.ok(Math.abs(r.x)+r.w/2<=36 && Math.abs(r.z)+r.d/2<=34,r.id+' outside floor')
     area+=r.w*r.d
     for(const q of floor.slice(i+1))assert.ok(Math.abs(r.x-q.x)>=(r.w+q.w)/2 || Math.abs(r.z-q.z)>=(r.d+q.d)/2,r.id+' overlaps '+q.id)
   })
   assert.equal(area,72*68)
 }
})

test('61 doorway pairs meet exactly at the same seam; four vertical stairways align',()=>{
 let horizontal=0,vertical=0
 for(const [a,b] of edges){
   const r=rooms[a],q=rooms[b]
   const d=r.doors.find(v=>v.to===b),e=q.doors.find(v=>v.to===a)
   assert.ok(d&&e,a+'↔'+b+' not reciprocal')
   const seam=a+'↔'+b
   assert.equal(d.lock,e.lock)
   assert.equal(d.secret,e.secret)
   near(d.dx,-e.dx,seam+' direction X')
   near(d.dz,-e.dz,seam+' direction Z')
   if(d.stairs){
     vertical++
     assert.equal(r.level+d.stairs,q.level)
     assert.equal(d.stairs,-e.stairs)
     near(r.x,q.x,seam+' stair axis X')
     near(r.z,q.z,seam+' stair axis Z')
   }else{
     horizontal++
     assert.equal(r.level,q.level)
     assert.equal(Math.abs(d.dx)+Math.abs(d.dz),1)
     const x=r.x+d.x+d.dx*.68,z=r.z+d.z+d.dz*.68
     near(x,q.x+e.x+e.dx*.68,seam+' X')
     near(z,q.z+e.z+e.dz*.68,seam+' Z')
     near(d.dx?Math.abs(d.x)+.68:r.w/2,r.w/2,seam+' edge X')
     near(d.dz?Math.abs(d.z)+.68:r.d/2,r.d/2,seam+' edge Z')
     near(e.dx?Math.abs(e.x)+.68:q.w/2,q.w/2,seam+' opposite edge X')
     near(e.dz?Math.abs(e.z)+.68:q.d/2,q.d/2,seam+' opposite edge Z')
     assert.ok(d.dx?Math.abs(d.z)<r.d/2-1.4:Math.abs(d.x)<r.w/2-1.4,seam+' tangent crossing')
     assert.ok(e.dx?Math.abs(e.z)<q.d/2-1.4:Math.abs(e.x)<q.w/2-1.4,seam+' opposite tangent crossing')
   }
 }
 assert.equal(horizontal,61)
 assert.equal(vertical,4)
})

test('399 old layout-2 coordinates migrate to the corresponding location and reject invalid saves',()=>{
 for(const r of values){
   const [x,z,w,d]=old[r.id]
   for(const [u,v] of [[0,0],[-.5,-.5],[-.5,.5],[.5,-.5],[.5,.5],[-.4,.15],[.3,-.48]]){
     const newPoint=remapV2(r.id,x+u*w,z+v*d)
     near(newPoint.x,r.x+u*r.w,r.id+' saved X')
     near(newPoint.z,r.z+v*r.d,r.id+' saved Z')
   }
 }
 assert.equal(remapV2('r1',0,0),null)
 assert.equal(remapV2('out',0,0),null)
 assert.equal(remapV2('b8',NaN,0),null)
 assert.equal(remapV2('b8',0,Infinity),null)
})
