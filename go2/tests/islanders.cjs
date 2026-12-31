const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),fs=require('node:fs')
const actor=require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/../islanders.js','utf8')+';islandCharacter')
test('crew share a rig, blink and walk without moving the quest marker',()=>{
  for(const role of ['ranger','cartographer','keeper','pilot','smith']){
    let faces=0
    const draw=(fn,name)=>{
      const check=(...args)=>{assert(args.flat().every(Number.isFinite));faces++}
      fn({tri:check,box:check,pole:check,rod:check})
      const g=new T.Group();g.name=name;return g
    }
    const root=actor(draw,role)
    if(role==='ranger'){assert.equal(root.getObjectByName('ranger-brush'),undefined);assert.ok(root.scale.y<1)}
    assert(faces>1000&&faces<5500)
    root.position.set(1,2,3)
    const eyes=root.getObjectByName(role+'-eyes')
    let blink=false,walk=false
    for(let i=0;i<80;i++){
      root.pose(i*.05,1)
      if(eyes.scale.y<.2)blink=true
      if(root.getObjectByName(role+'-shoe1').rotation.x>.4)walk=true
    }
    assert(blink&&walk)
    assert.deepEqual(root.position.toArray(),[1,2,3])
  }
})
test('the radio sheet contains a 64-pixel portrait for each speaking actor',()=>{
  const data=fs.readFileSync(__dirname+'/../radio-faces.png')
  assert.equal(data.readUInt32BE(16),256)
  assert.equal(data.readUInt32BE(20),64)
})
