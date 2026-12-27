import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as T from 'three'
const document={body:{append(){}},createElement:()=>({style:{},getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
const {matterLeg,createMatter}=vm.runInNewContext(fs.readFileSync(new URL('../../go2/matter.js',import.meta.url),'utf8')+';({matterLeg,createMatter})',{document})
test('swept flight avoids a trunk, climbs out of a ring and resumes forward travel',()=>{
  const start=new T.Vector3(0,1,0)
  const trunk=(x,y,z)=>Math.hypot(x-2,z)<1.1
  const exit=matterLeg(start,0,trunk)
  assert.ok(Math.abs(exit.z)>1)
  for(let i=0;i<100;i++){
    const p=start.clone().lerp(exit,i/100)
    assert.ok(!trunk(p.x,p.y,p.z))
  }
  const wall=(x,y,z)=>y<5&&Math.hypot(x,z)>1
  let p=start
  for(let i=0;i<4;i++)p=matterLeg(p,0,wall)
  assert.ok(p.x>8&&p.y>5)
})
test('encounter triggers once, travels over 145 m, dissolves and respects cooldown',()=>{
  const scene=new T.Scene(),player=new T.Vector3()
  let calls=0
  const m=createMatter(T,scene,{floor:()=>({bed:0,waterDepth:0}),blocked:()=>false,reduced:()=>true,chime:()=>calls++})
  const root=scene.children[0]
  for(let i=0;i<100&&!root.visible;i++)m.update(player,1,true)
  assert.ok(root.visible)
  const orb=root.children[0].position
  player.copy(orb).setY(0)
  for(let i=0;i<160;i++)m.update(player,.08,true)
  assert.equal(calls,1)
  assert.ok(Math.hypot(orb.x-player.x,orb.z-player.z)>145)
  assert.equal(root.visible,false)
})
test('combat cues respect the cave mix and hand back to the outdoor region',async()=>{
  const requests=[]
  const score=vm.runInNewContext(fs.readFileSync(new URL('../../go2/score.js',import.meta.url),'utf8')+';KordaScore',{
    document:{querySelector:()=>null},clearTimeout,setTimeout,
    fetch:async path=>{requests.push(path);return {ok:true,arrayBuffer:()=>new ArrayBuffer(8)}}
  })
  const node=()=>({gain:{setTargetAtTime(){}},connect(x){return x},start(){},stop(){}})
  score.bind({createGain:node,createBufferSource:node,decodeAudioData:x=>x,currentTime:1},node(),'echoes')
  for(const name of ['echoes','talons','echoes','winter']){
    score.enter(name)
    if(name!=='winter')score.combat()
    await new Promise(resolve=>setImmediate(resolve))
  }
  assert.deepEqual(requests,['./audio/echoes.mp3','./audio/talons.mp3','./audio/winter.mp3'])
  for(const name of ['echoes','talons'])assert.ok(fs.statSync(new URL('../../go2/audio/'+name+'.mp3',import.meta.url)).size>500000)
})
