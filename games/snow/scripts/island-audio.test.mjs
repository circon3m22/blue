import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:[new URL('../island/spatial-audio.ts',import.meta.url).pathname],bundle:true,format:'esm',write:false});
const {KordaAudio,audioProfile,nearestKordaWater}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('screen-oriented left/right, distance fade, elevation-safe input and occlusion',()=>{
 const origin={x:1000,y:4000};
 const l=audioProfile(origin,{x:900,y:3998}),r=audioProfile(origin,{x:1100,y:3998}),far=audioProfile(origin,{x:1270,y:3998});
 assert(l.pan<-.7&&r.pan>.7&&l.ox===-r.ox);assert.equal(l.gain,r.gain);assert(r.gain>far.gain*8);
 assert.equal(audioProfile(origin,{x:1400,y:4000}).gain,0);
 const muffled=audioProfile(origin,{x:1100,y:3998},320,[{x:1050,y:3999,radius:14,absorption:.88}]);
 assert(muffled.gain<r.gain*.57);assert(muffled.cutoff<r.cutoff*.40);assert.equal(muffled.pan,r.pan);
 // Wall is an existing façade: not an independently authored collision map.
 const open=audioProfile({x:1370,y:3055},{x:1370,y:3115},320,[],false);
 const wall=audioProfile({x:1370,y:3055},{x:1370,y:3115});
 assert(wall.cover>.5&&wall.cutoff<open.cutoff*.55);
});
test('shore, lagoon and creeks are genuine nearest points and respond to travel',()=>{
 const p=nearestKordaWater(760,3850),q=nearestKordaWater(3950,2230),remote=nearestKordaWater(3500,1420);
 assert(p.ocean.distance<p.lagoon.distance && p.creek.distance<230);
 assert(q.lagoon.distance<q.ocean.distance*.25);assert(remote.lagoon.distance>500&&remote.ocean.distance>300);
 assert(q.creek.distance>320);
});

class Param{
 constructor(value=0){this.value=value;this.events=[];}
 cancelScheduledValues(){}
 setTargetAtTime(v,t,lag){assert([v,t,lag].every(Number.isFinite));this.value=v;this.events.push([v,t,lag]);}
}
class Node {
 constructor(kind,ctx){this.kind=kind;this.to=[];ctx.graph.push(this);}
 connect(n){this.to.push(n);return n;}
 disconnect(){this.to=[];this.disconnected=true;}
}
class Mock extends EventTarget{
 static instances=[];
 constructor(){super();this.state='suspended';this.currentTime=0;this.sampleRate=12000;this.graph=[];this.pending=0;this.destination=new Node('destination',this);Mock.instances.push(this);}
 createGain(){return Object.assign(new Node('gain',this),{gain:new Param(1)});}
 createPanner(){return Object.assign(new Node('hrtf',this),{positionX:new Param,positionY:new Param,positionZ:new Param});}
 createStereoPanner(){return Object.assign(new Node('stereo',this),{pan:new Param});}
 createConvolver(){return new Node('convolver',this);}
 createDynamicsCompressor(){return Object.assign(new Node('compressor',this),Object.fromEntries(['threshold','knee','ratio','attack','release'].map(id=>[id,new Param])));}
 createBiquadFilter(){return Object.assign(new Node('filter',this),{frequency:new Param,Q:new Param});}
 createBuffer(c,n){const ch=Array.from({length:c},()=>new Float32Array(n));return{getChannelData:i=>ch[i]};}
 createBufferSource(){return Object.assign(new Node('source',this),{playbackRate:new Param(1),start(){this.live=true;},stop(){this.live=false;}});}
 resume(){this.state='running';return Promise.resolve();}
 close(){this.state='closed';return Promise.resolve();}
 decodeAudioData(data,ok){assert.notEqual(this.state,'closed');const b={duration:10};ok(b);return Promise.resolve(b);}
}
async function env(fn){
 const before={AudioContext:globalThis.AudioContext,fetch:globalThis.fetch};
 try{globalThis.AudioContext=Mock;const seen=[];globalThis.fetch=async (url,{signal})=>{seen.push({url,signal});return{ok:true,arrayBuffer:async()=>new ArrayBuffer(4)};};
 await fn(seen);}
 finally{globalThis.AudioContext=before.AudioContext;globalThis.fetch=before.fetch;}
}
const settle=async()=>await new Promise(r=>setImmediate(r));
test('gesture-only startup, HRTF graph, lowpass and gain, no remote fetch, mute/pause and full disposal',async()=>env(async seen=>{
 const was=Mock.instances.length,mix=new KordaAudio;
 mix.update({x:760,y:3850,time:0});mix.play('step_sand');assert.equal(Mock.instances.length,was);
 mix.mute(true);mix.start();assert.equal(Mock.instances.length,was);mix.mute(false);mix.start();
 const ctx=Mock.instances.at(-1),master=ctx.graph.find(n=>n.kind==='gain');mix.start();assert.equal(Mock.instances.length,was+1);
 await settle();assert(ctx.graph.some(n=>n.kind==='convolver'));assert(seen.every(({url})=>url.startsWith('./audio/')||url.startsWith('data:audio/')));
 mix.update({x:760,y:3850,time:1});const ambience=ctx.graph.filter(n=>n.kind==='source'&&n.loop);
 assert(ambience.length>=4&&ambience.every(n=>n.live));
 mix.play('step_water',660,3850);mix.play('step_sand',860,3850);await settle();
 const shots=ctx.graph.filter(n=>n.kind==='source'&&!n.loop);assert.equal(shots.length,2);
 const [left,right]=shots.map(n=>n.to[0].to[0]);
 assert.equal(left.panningModel,'HRTF');assert.equal(left.rolloffFactor,0);assert(left.positionX.value<0&&right.positionX.value>0);
 mix.mute(true);assert.equal(master.gain.value,0);assert(shots.every(n=>!n.live&&n.disconnected));assert(ambience.every(n=>n.live));
 mix.mute(false);assert(master.gain.value>.5);mix.pause(true);assert.equal(master.gain.value,0);
 mix.play('pulse');assert.equal(ctx.graph.filter(n=>n.kind==='source'&&!n.loop).length,2);
 mix.pause(false);ctx.currentTime=.4;mix.play('pulse',701,3858);mix.dispose();mix.dispose();await settle();
 assert(ctx.graph.filter(n=>n.kind!=='destination').every(n=>n.disconnected));assert(seen.every(({signal})=>signal.aborted));
 assert.equal(ctx.state,'closed');mix.start();assert.equal(Mock.instances.length,was+1);
}));
test('missing browser API and rejecting autoplay or a late decode cannot throw or leak',async()=>{
 const original=globalThis.AudioContext,fetch=globalThis.fetch,apple=globalThis.webkitAudioContext;
 const a=new KordaAudio;let calls=0;
 try{
  globalThis.AudioContext=undefined;globalThis.webkitAudioContext=undefined;
  a.start();a.mute(true);a.pause(true);a.dispose();
  const b=new KordaAudio;let release;
  class Safari extends Mock{
   resume(){return Promise.reject(new Error('needs gesture'));}
   decodeAudioData(){calls++;return Promise.reject(new Error('closed'));}
  }
  globalThis.webkitAudioContext=Safari;
  globalThis.fetch=()=>new Promise(r=>release=r);
  b.start();b.dispose();release?.({ok:true,arrayBuffer:async()=>new ArrayBuffer(4)});
  await settle();assert.equal(calls,0);
 }finally{globalThis.AudioContext=original;globalThis.webkitAudioContext=apple;globalThis.fetch=fetch;}
});
