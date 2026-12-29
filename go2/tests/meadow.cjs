const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
const api=vm.runInNewContext(fs.readFileSync(__dirname+'/../meadow.js','utf8')+';Meadow')
for(const mobile of [true,false])test('meadow recycles its moving window, anchored to slopes and absent on roads '+mobile,()=>{
 const scene=new T.Scene(),sky={solar:{x:1},rain:{x:.5}}
 let checks=0
 const height=(x,z)=>3+.2*x+.12*z
 const draw=api.create(T,scene,height,(x,z)=>{checks++;return x>0?0x769a45:0},{value:0},sky,mobile)
 const [grass,life]=scene.children
 const p=new T.Vector3(2,5,0)
 draw(p,true,false,400)
 assert(grass.count>160&&grass.count<grass.instanceMatrix.count)
 assert.equal(scene.children.length,2)
 const mat=new T.Matrix4(),v=new T.Vector3()
 for(let i=0;i<grass.count;i++){
   grass.getMatrixAt(i,mat)
   v.setFromMatrixPosition(mat)
   assert(v.x>0&&Math.abs(v.y-height(v.x,v.z)+.038)<.00001)
   v.set(.18,0,.32).applyMatrix4(mat)
   assert(Math.abs(v.y-height(v.x,v.z)+.038)<.00001)
 }
 const prev=checks,n=grass.count
 draw(p,true,false,400)
 assert.equal(checks,prev)
 p.x=-60;draw(p,true,false,400)
 assert.equal(grass.count,0)
 assert.equal(life.geometry.drawRange.count,0)
 p.x=2;draw(p,true,false,400)
 assert.equal(grass.count,n)
 draw(p,true,true,400)
 assert(!grass.visible&&!life.visible)
})
