const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const root=path.resolve(__dirname,'..')
// Use the exact game builders; this mock records emitted primitives and
// collision footprints without starting a GPU or altering the production code.
const run=(file,add='')=>vm.runInThisContext(fs.readFileSync(path.join(root,file),'utf8')+add)
run('keep-plan.js');run('keep-art.js')
const {rooms}=keepPlan()
let calls,colliders
const art=keepArt({},fn=>{
  const API=new Proxy({vertexCount:()=>0},{get:(target,name)=>target[name]||((...args)=>{
    assert(args.flat(Infinity).every(Number.isFinite),name+' contains NaN')
    calls.push([name,...args])
  })})
  fn(API);return {userData:{}}
})
let gardenBeds=0,staircases=0,glass=0,battlements=0,doorCount=0
for(const R of Object.values(rooms)){
  calls=[];colliders=[]
  const gates=[...R.doors,...(R.id==='b8'?[{x:0,z:R.d/2-.68,dx:0,dz:1,to:'out'}]:[])]
  art.room(R,(...a)=>colliders.push(a),gates)
  // Wide route from every door: none of the new static solids intrudes.
  for(const d of gates.filter(d=>!d.stairs)){
    for(const [x,z,w,h] of colliders){
      const offset=d.dx?z:x,range=(d.dx?h:w)/2,back=d.dx?x:z,depth=(d.dx?w:h)/2,
      limit=d.dx?R.w/2:R.d/2,coord=d.dx?d.z:d.x
      assert(!(Math.sign(back)===(d.dx||d.dz)&&Math.abs(coord-offset)<range+1.24&&limit-Math.abs(back)<depth+2.35),R.id+' obstructed door to '+d.to)
    }
    doorCount++
  }
  if(R.style==='yard'){
    const beds=colliders.filter(a=>a[2]===2.58&&a[3]===2.54)
    assert.equal(beds.length,R.id==='c5'?3:4)
    for(const a of beds){
      for(const b of colliders.filter(b=>b!==a)){
        const gap=Math.hypot(Math.max(0,Math.abs(a[0]-b[0])-(a[2]+b[2])*.5),Math.max(0,Math.abs(a[1]-b[1])-(a[3]+b[3])*.5))
        assert(gap>=.68,R.id+' flower bed intersects another fixture')
      }
    }
    // A solid stone bed plus a soil layer, not a hollow cloud of leaves.
    for(const [x,z,w,d] of beds)assert(calls.some(([type,c,X,Y,Z,W,H,D])=>type==='box'&&X===x&&Y===.18&&Z===z&&W===w&&D===d&&H===.36))
    gardenBeds+=beds.length
  }
  if(R.style==='glass'){
    assert.equal(colliders.filter(a=>a[2]===3.08&&a[3]===.94).length,4,R.id+' glass without solid pedestal')
    glass+=4
  }
  if(R.style==='roof'){
    const teeth=calls.filter(([kind,c,x,y,z,w,h,d])=>kind==='box'&&y===1.16&&w===.42&&h===.67&&d===1.06)
    assert(teeth.length>=10)
    assert(teeth.every(a=>Math.abs(a[2])===R.w/2),R.id+' battlements in the middle of passage')
    battlements+=teeth.length
  }
  for(const d of R.doors.filter(d=>d.stairs)){
    const steps=calls.filter(([shape,c,x,y,z,w,h,depth])=>shape==='box'&&x===0&&w===2.73&&h===.4&&depth===.58)
    assert.equal(steps.length,16)
    for(const t of steps)assert(Math.abs(t[3]+.2-d.stairs*Math.min(5.5,(3.5-t[4]*d.stairs)*.6875))<1e-8,R.id+' unaligned step')
    staircases++
  }
  if(R.id==='r5'){
    const banner=colliders.find(a=>a[0]===6.14&&a[2]===2.25&&a[3]===4.52)
    assert(banner&&banner[1]===11.4,'Missing throne canopy')
    for(const s of [-1,1])for(const t of [-1,1]){
      const gap=Math.hypot(Math.max(0,Math.abs(banner[0]-s*7)-banner[2]/2-.84),Math.max(0,Math.abs(banner[1]-t*6.4)-banner[3]/2-.84))
      assert(gap>.7,'Canopy obstructs destructible pillar')
    }
  }
  if(R.id==='g5')assert(colliders.some(a=>a[0]===-4.4&&a[1]===-7.05&&a[2]===1.79&&a[3]===2.47),'Bench moved out of new stained-glass screen and retained')
}
console.log(JSON.stringify({rooms:Object.keys(rooms).length,doorCount,gardenBeds,glassScreens:glass,battlements,staircases}))
