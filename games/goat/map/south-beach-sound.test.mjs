import test from 'node:test'
import assert from 'node:assert/strict'
import {createSouthBeachAudio,southBeachAudioFactor} from './south-beach-sound.js'

function audioHarness(options={}){
 let np=0
 const params=[]
 class Param{
  constructor(){this.value=0;this.targets=[];this.steps=[];params.push(this)}
  setTargetAtTime(v,t,d){this.value=v;this.targets.push({v,t,d})}
  cancelScheduledValues(t){this.steps=this.steps.filter(step=>step.t<t)}
  setValueAtTime(v,t){this.steps.push({v,t})}
 }
 const nodes=[]
 class Node{
  constructor(type){this.type=type;nodes.push(this)}
  connect(node){this.connected=node;return node}
  disconnect(){this.connected=null}
 }
 let audio
 class Context{
  constructor(){audio=this;this.state='suspended';this.currentTime=1;this.destination=new Node('destination')}
  resume(){this.state='running';return Promise.resolve()}
  close(){this.state='closed';return Promise.resolve()}
  decodeAudioData(data){return Promise.resolve({duration:5,id:data.id})}
  createGain(){return Object.assign(new Node('gain'),{gain:new Param()})}
  createDynamicsCompressor(){return Object.assign(new Node('compressor'),{threshold:{},ratio:{},knee:{},release:{}})}
  createBiquadFilter(){return Object.assign(new Node('filter'),{Q:{},frequency:new Param()})}
  createStereoPanner(){return Object.assign(new Node('pan'),{pan:new Param()})}
  createBufferSource(){return Object.assign(new Node('source'),{
   playbackRate:{},start(){this.startCount=(this.startCount||0)+1},stop(){this.onended?.()}
  })}
 }
 const urls=[]
 const scene=createSouthBeachAudio({Context,async fetchAudio(url){
  urls.push(url)
  const id=url.split('/').pop().split('.')[0]
  return {ok:!options.missing?.has(id),arrayBuffer:()=>Promise.resolve({id})}
 }})
 const state={x:1080,y:1,z:2535,yaw:0,shoreZ:2558,across:-23,shoreSlope:.18,foliage:.8,inside:false}
 const settle=()=>new Promise(resolve=>setImmediate(resolve))
 async function frames(n){for(let i=0;i<n;++i){scene.tick(.06,state);if(audio)audio.currentTime+=.06;await settle()}}
 const master=()=>nodes.find(n=>n.connected?.type==='compressor')?.gain
 return {scene,params,nodes,urls,state,settle,frames,master,get ctx(){return audio}}
}

test('southern bay fades smoothly and goes to zero at both ends, inland, offshore and aloft',()=>{
 const f=(x=1080,y=0,z=2550,d=-8)=>southBeachAudioFactor(x,y,z,d)
 assert.equal(f(),1)
 for(const x of [100,824,825,1670,1680])assert.equal(f(x),0)
 assert.equal(f(1080,110),0)
 assert.equal(f(1080,1,2349),0)
 for(const d of [-116,-115,118,123])assert.equal(f(1080,0,2550,d),0)
 assert.ok(f(855)>0&&f(855)<1)
 assert.ok(f(1640)>0&&f(1640)<1)
 assert.ok(f(1080,57)>0&&f(1080,57)<1)
 assert.equal(f(NaN),0)
})

test('loads only on authorized near frames, uses exact GOAT live assets and starts each bed once',async()=>{
 const h=audioHarness()
 await h.frames(5)
 assert.equal(h.ctx,undefined)
 assert.deepEqual(h.urls,[])
 h.state.y=200;h.scene.tick(.06,h.state)
 h.scene.unlock();await h.settle();await h.frames(4)
 assert.equal(h.master().value,0)
 assert.deepEqual(h.urls,[])
 h.state.y=1
 await h.frames(14)
 assert.equal(h.urls.length,17)
 assert.equal(new Set(h.urls).size,h.urls.length)
 assert.deepEqual(h.urls.slice(0,3),['../../snow/audio/waves.mp3','../../snow/audio/wind.mp3','../../snow/audio/forest.mp3'])
 assert.ok(h.urls.every(url=>url.startsWith('../../snow/audio/')&&url.endsWith('.mp3')))
 assert.equal(h.nodes.filter(n=>n.type==='source'&&n.loop).length,3)
 assert.ok(h.nodes.filter(n=>n.type==='source'&&n.loop).every(n=>n.startCount===1))
 assert.equal(h.master().value,.85)
})

test('pan follows camera, canopy has an independent bed, wave and indoor mix remain bounded',async()=>{
 const h=audioHarness();h.scene.unlock();await h.frames(13)
 const waves=h.nodes.find(n=>n.type==='source'&&n.buffer.id==='waves')
 const pan=waves.connected.connected.pan
 const gain=waves.connected.connected.connected.gain
 assert.ok(pan.value>-.2&&pan.value<0)
 const open=gain.value
 h.state.yaw=Math.PI/2;await h.frames(1)
 assert.ok(pan.value>0)
 h.state.inside=true;await h.frames(1)
 assert.ok(gain.value<open*.7)
 const trees=h.nodes.find(n=>n.type==='source'&&n.buffer.id==='forest').connected.connected.connected.gain
 assert.ok(trees.value>0)
 h.state.foliage=0;await h.frames(1)
 assert.equal(trees.value,0)
})

test('splash and sand play only with a real source, in zone; mute/hide/exit schedule exact silence',async()=>{
 const h=audioHarness();h.scene.unlock();await h.frames(13)
 assert.ok(h.scene.play('sand',h.state,.3))
 assert.ok(h.scene.play('splash',h.state,.4))
 assert.equal(h.scene.play('nonexistent',h.state),false)
 h.scene.setMuted(true)
 assert.equal(h.scene.play('sand',h.state),false)
 assert.equal(h.master().targets.at(-1).v,0)
 assert.equal(h.master().steps.at(-1).v,0)
 h.scene.setMuted(false)
 assert.equal(h.master().targets.at(-1).v,.85)
 assert.equal(h.master().steps.length,0)
 h.scene.setVisible(false)
 assert.equal(h.scene.play('gull',h.state),false)
 assert.equal(h.master().targets.at(-1).v,0)
 h.scene.setVisible(true)
 h.state.z=1800;h.state.across=-400
 await h.frames(1)
 assert.equal(h.master().steps.at(-1).v,0)
 assert.equal(h.scene.play('water',h.state),false)
 h.scene.dispose()
 assert.equal(h.ctx.state,'closed')
})

test('absent recording remains silent and neither queues stale steps nor breaks other layers',async()=>{
 const h=audioHarness({missing:new Set(['waves','sand1','sand2','sand3'])})
 h.scene.unlock();await h.frames(14)
 assert.equal(h.scene.play('sand',h.state),false)
 assert.ok(h.scene.play('water',h.state))
 assert.equal(h.nodes.filter(n=>n.type==='source'&&n.loop).length,2)
 await h.frames(230)
 assert.ok(h.urls.filter(url=>url.endsWith('waves.mp3')).length>=2)
})

test('all twenty original battle takes are local and gated away from observation flight or Rakushki',async()=>{
 const h=audioHarness();h.scene.unlock();await h.frames(20)
 assert.equal(h.urls.length,17)
 assert.equal(h.scene.play('pop',h.state),false)
 h.state.combat=true;await h.frames(25)
 const extra=h.urls.slice(17)
 assert.equal(extra.length,20)
 assert.equal(extra.filter(url=>url.startsWith('data:audio/')).length,11)
 assert.deepEqual(extra.filter(url=>url.startsWith('../../snow/audio/')).map(url=>url.split('/').pop()).sort(),
  ['choppy1','choppy2','choppy3','cracky1','cracky2','cracky3','tool1','tool2','tool3'].map(id=>id+'.mp3'))
 for(const id of ['pop','rattle','yelp','boom','action1','tool'])assert(h.scene.play(id,h.state,.4))
 h.state.combat=false;h.state.harbour=true;await h.frames(4)
 for(const id of ['pop','rattle','yelp','boom','action1','tool'])assert.equal(h.scene.play(id,h.state),false)
})
