const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const code=fs.readFileSync(require.resolve('../score.js'),'utf8')
const settle=()=>new Promise(resolve=>setImmediate(resolve))
function setup(missing=[]){
  let time=0,seq=0
  const queue=new Map(),plays=[],requests=[],button={setAttribute(){}}
  const ctx={get currentTime(){return time},createGain:()=>({gain:{setTargetAtTime(){},cancelScheduledValues(){},setValueAtTime(){}},connect(){}}),
    decodeAudioData:name=>({duration:44,name}),
    createBufferSource:()=>({connect:x=>x,start(){plays.push(this)},stop(t){this.stopTime=t}})}
  const score=vm.runInNewContext(code+';KordaScore',{
    Campaign:{musicLevel:1},document:{querySelector:()=>button},addEventListener(){},
    setTimeout(f,delay){queue.set(++seq,{at:time+delay/1000,f});return seq},
    clearTimeout(id){queue.delete(id)},
    fetch:async url=>{
      const name=url.split('/').pop().split('.')[0]
      if(name!=='last-light')requests.push(name)
      return {ok:!missing.includes(name),arrayBuffer:()=>name}
    }
  })
  async function advance(seconds){
    const until=time+seconds
    for(;;){
      const entry=[...queue].sort((a,b)=>a[1].at-b[1].at)[0]
      if(!entry||entry[1].at>until)break
      queue.delete(entry[0]);time=entry[1].at;entry[1].f();await settle()
    }
    time=until
  }
  return {score,plays,requests,button,advance,start:async name=>{score.bind(ctx,{},name);await settle()}}
}
test('each exploration zone alternates two real tracks with the next cue preloaded',async()=>{
  for(const name of ['island','harbour','mangrove','marsh','dunes','winter','meadow','coast','canopy','vault','echoes','dawn']){
    const s=setup()
    await s.start(name)
    assert.deepEqual(s.requests,[name+'-b'])
    await s.advance(37)
    assert.deepEqual(s.requests,[name+'-b',name])
    assert.equal(s.plays.length,1)
    await s.advance(49)
    assert.deepEqual(s.plays.map(p=>p.buffer.name),[name+'-b',name,name+'-b'])
    for(const id of s.requests)assert.ok(fs.statSync(require.resolve('../audio/'+id+'.mp3')).size>10000)
  }
})
test('combat interrupts the rotation and a scripted voyage stays a one-shot',async()=>{
  const s=setup()
  await s.start('vault')
  await s.advance(41)
  s.score.combat();await settle()
  await s.advance(12)
  s.score.enter('voyage');await settle()
  await s.advance(80)
  assert.deepEqual(s.plays.map(p=>p.buffer.name),['vault-b','siege','vault','voyage'])
  assert.equal(s.plays.at(-1).loop,false)
})
test('muting cancels rotations and a missing alternate leaves the original playing',async()=>{
  const s=setup(['dunes-b'])
  await s.start('dunes')
  s.button.onclick()
  await s.advance(90)
  assert.deepEqual(s.requests,['dunes-b','dunes'])
  s.button.onclick();await s.advance(43)
  assert.deepEqual(s.plays.map(p=>p.buffer.name),['dunes'])
  assert.equal(s.plays[0].stopTime,undefined)
})
test('death cuts music, cancels incoming combat and suppresses region changes until revival',async()=>{
  for(const name of ['winter','harbour']){
    const s=setup()
    await s.start(name)
    s.score.combat()
    s.score.death(true);s.score.death(true)
    s.score.enter('dawn');s.score.combat()
    await settle()
    assert.equal(s.plays[0].stopTime,0)
    assert.deepEqual(s.plays.map(p=>p.buffer.name),[name+'-b','last-light'])
    await s.advance(4.64)
    s.score.death(false);await settle()
    assert.equal(s.plays.at(-1).buffer.name,'dawn-b')
    s.button.onclick()
    s.score.death(true);await settle()
    assert.equal(s.plays.at(-1).buffer.name,'last-light')
    s.score.death(false);await settle()
    assert.equal(s.plays.length,4)
  }
})
test('bike music is opt-in, loops and hands off to the latest region on dismount',async()=>{
  const s=setup()
  await s.start('island')
  assert.equal(s.score.bikeMusic,false)
  s.score.setBikeMusic(true)
  await settle()
  const ride=s.plays.at(-1)
  assert.equal(ride.buffer.name,'pitbike-tun')
  assert.equal(ride.loop,true)
  s.score.enter('meadow')
  await settle()
  assert.equal(s.plays.at(-1),ride)
  s.score.setBikeMusic(false)
  await settle()
  assert.ok(ride.stopTime<=.21)
  assert.equal(s.plays.at(-1).buffer.name,'meadow-b')
})
test('a late decode cannot start bike music after dismount',async()=>{
  const s=setup()
  await s.start('island')
  s.score.setBikeMusic(true)
  s.score.setBikeMusic(false)
  await settle()
  assert.equal(s.plays.length,1)
  assert.equal(s.score.bikeMusic,false)
})
