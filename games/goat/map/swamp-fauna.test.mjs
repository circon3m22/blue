import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createSwampLife} from './swamp-life.js'
import {createSwampWorm} from './swamp-worm.js'
import {createSwampAudio} from './swamp-audio.js'

const position=(mesh)=>{const m=new T.Matrix4();mesh.getMatrixAt(0,m);return new T.Vector3().setFromMatrixPosition(m)}
const land=(x,z)=>Math.abs(x)<4&&Math.abs(z)<4?{y:z>.5?.14:.03,kind:z>.5?'leaf':'dry'}:null
const focus=new T.Vector3(0,3,1)
test('scaled toads use three volume batches, flee at approach, and stop on tested ground',()=>{
 for(const kind of ['mangrove','marsh']){
  const scene=new T.Scene(),anchors=[{x:0,z:0},{x:1.55,z:1.2},{x:0,z:0},{x:100,z:100}],captured=[]
  const life=createSwampLife(scene,{kind,seed:55,anchors,surfaceAt:land,onCroak:p=>captured.push(p)})
  const body=life.root.getObjectByName('swamp-toad-body'),eye=life.root.getObjectByName('goat-swamp-fireflies')
  assert.equal(life.root.children.filter(x=>x.isInstancedMesh).length,3);assert.equal(body.count,2)
  assert.equal(eye.geometry.attributes.position.count,kind==='mangrove'?12:10)
  assert.equal(body.geometry.hasAttribute('color'),true);assert.ok(body.geometry.attributes.position.count>450)
  const initial={x:0,y:.03,z:0};let air=0
  for(let i=0;i<34;i++){
   // Approach triggers one escape hop, then the player backs off.
   life.update(.015,{active:true,camera:focus,player:i<12?initial:{x:-7,y:.03,z:7}});const p=position(body)
   air=Math.max(air,p.y-(land(p.x,p.z)?.y??0))
  }
  const end=position(body)
  assert.ok(air>.12);assert.ok(Math.hypot(end.x,end.z)>1.18);assert.ok(land(end.x,end.z));assert.equal(end.y,Math.fround(land(end.x,end.z).y))
  life.update(1,{active:false,camera:focus});assert.equal(life.root.visible,false)
  life.dispose();assert.equal(life.root.parent,null)
 }
})

test('reduced motion keeps lights from bobbing and updates ambiences only while active',()=>{
 const scene=new T.Scene(),life=createSwampLife(scene,{anchors:[{x:0,z:0}],surfaceAt:land,reducedMotion:()=>true})
 const eyes=life.root.getObjectByName('goat-swamp-fireflies'),uniforms=eyes.material.uniforms
 life.update(.06,{active:true,camera:focus});assert.equal(uniforms.uMotion.value,0);assert.ok(uniforms.uTime.value>0)
 const before=uniforms.uTime.value
 life.update(.06,{active:true,camera:new T.Vector3(1000,3,42)});assert.equal(uniforms.uTime.value,before)
 life.dispose()
})

const floor=(x,z)=>Math.hypot(x,z)<4?{y:.02,depth:.46,deep:true,safe:false}:null
const p={x:0,y:.12,z:0}
function until(worm,test,player=p,options={}){
 for(let ticks=1;ticks<1600;ticks++){
  worm.update(.05,{active:true,player,...options});if(test(worm))return ticks*.05
 }
 throw Error('state timed out: '+worm.state)
}
test('rare worm warns first, emerges with real hurt targets, and grabs once only within deep mud',()=>{
 const scene=new T.Scene(),actions=[],cues=[]
 const worm=createSwampWorm(scene,{seed:2264,surfaceAt:floor,onGrab:p=>actions.push({...p}),onCue:(type,p)=>cues.push(type)})
 const first=until(worm,w=>w.state==='warning');assert.ok(first>=35&&first<=70,first)
 assert.equal(worm.hitTargets().length,0)
 assert.ok(worm.root.getObjectByName('swamp-worm-visible-warning').visible)
 const rise=until(worm,w=>w.state==='rise');assert.ok(rise>1.17&&rise<1.32)
 assert.equal(worm.hitTargets().length,0) // The visible part hasn't cleared the surface yet.
 until(worm,w=>w.hitTargets().length===1)
 assert.ok(worm.root.getObjectByName('swamp-worm-head').geometry.attributes.position.count>200)
 until(worm,w=>w.state==='idle');assert.equal(actions.length,1);assert.equal(actions[0].damage,1)
 assert.ok(actions[0].y>.5);assert.deepEqual(cues,['stir','rise']);assert.equal(worm.root.visible,false)
 const wait=until(worm,w=>w.state==='warning');assert.ok(wait>=35&&wait<=70)
 worm.dispose()
})

test('worm pauses, never pulls someone off the safe route, and retreats if hurt by an exposed hit',()=>{
 const scene=new T.Scene(),grabs=[]
 const worm=createSwampWorm(scene,{surfaceAt:floor,onGrab:p=>grabs.push(p)})
 until(worm,w=>w.state==='warning')
 for(let i=0;i<100;i++)worm.update(.05,{active:true,player:p,paused:true})
 assert.equal(worm.state,'warning')
 until(worm,w=>w.state==='idle',{x:7,y:.12,z:2});assert.equal(grabs.length,0)
 until(worm,w=>w.hitTargets().length===1);const target=worm.hitTargets()[0]
 assert.equal(target.applyDamage(3),true);assert.equal(worm.state,'retreat');assert.deepEqual(worm.hitTargets(),[])
 worm.update(.1,{active:false,player:p,paused:true});assert.equal(worm.root.visible,false)
 for(let i=0;i<1500;i++)worm.update(.05,{active:true,player:p,peace:true});assert.equal(worm.state,'idle')
 worm.dispose()
})

function graph(){
 const history=[],sources=[],data=[]
 const parameter=label=>({value:0,cancelScheduledValues(){},setTargetAtTime(v,t,d){history.push({label,v,t,d})},setValueAtTime(v,t){history.push({label,v,t})}})
 const param=(type,label)=>({[type]:parameter(label),connect(node){return node},disconnect(){}})
 const ctx={state:'running',currentTime:0,destination:{kind:'destination'},createGain(){return param('gain','gain')},createStereoPanner(){return param('pan','pan')},createBiquadFilter(){return {...param('frequency','frequency'),Q:{value:0}}},
  createBuffer(ch,n,sr){const a=new Float32Array(n);data.push(a);return {duration:n/sr,getChannelData(){return a}}},
  createBufferSource(){const o={...param('marker','source'),starts:[],stops:[],start(...args){this.starts.push(args)},stop(t){this.stops.push(t)}};sources.push(o);return o}}
 return {ctx,history,sources,data}
}
test('a shared Web Audio graph pans by world position, plays distinct tone families, and fades/stops at exit',()=>{
 const g=graph(),sound=createSwampAudio(),listener={x:0,y:0,z:0,yaw:0},anchors=[{x:4,y:0,z:1},{x:-6,y:0,z:1}]
 const state={kind:'mangrove',listener,anchors}
 sound.tick(.06,state);assert.equal(g.sources.length,0);sound.bind(g.ctx)
 sound.tick(.06,state);assert.equal(g.sources.length,2)
 assert.ok(g.history.some(({label,v})=>label==='pan'&&v>.68));assert.ok(g.history.some(({label,v})=>label==='pan'&&v<-.68))
 assert.equal(sound.cue('mangrove',{x:2,y:0,z:0}),true);assert.equal(g.sources.length,3);assert.ok(g.data[2].some(x=>Math.abs(x)>.08))
 sound.setVisible(false);assert.ok(g.sources.every(n=>n.stops.length===1));assert.ok(g.history.some(v=>v.label==='gain'&&v.v===0&&v.t===.20))
 sound.setVisible(true);sound.tick(.06,{...state,kind:'marsh'});assert.equal(g.sources.length,5)
 assert.equal(sound.cue('marsh',{x:2,y:0,z:0}),true);assert.notEqual(g.data[2].length,g.data[5].length)
 sound.tick(.06,null);assert.ok(g.sources.every(n=>n.stops.length===1));assert.equal(sound.cue('marsh',listener),false)
 sound.setMuted(true);sound.tick(.06,state);assert.equal(g.sources.length,6)
 sound.dispose();assert.equal(g.ctx.state,'running')
})


test('safe fallback finds emergence on a narrow deep ribbon with no wide-ring samples',()=>{
 const p={x:0,y:.12,z:0},at=(x,z)=>Math.abs(x)<.29&&Math.abs(z)<1.70?{y:.02,depth:.46,deep:true,safe:false}:null
 const events=[],grabs=[],worm=createSwampWorm(new T.Scene(),{seed:96013,surfaceAt:at,onGrab:p=>grabs.push(p),onCue:(type,p)=>events.push({type,...p})})
 const first=until(worm,w=>w.state==='warning',p)
 assert.ok(first>=35&&first<=70,first);assert.equal(events[0].type,'stir')
 const {x,z}=events[0],distance=Math.hypot(x,z)
 assert.ok(distance>=1.0999&&distance<=1.6501,distance);assert.ok(at(x,z))
 const warned=until(worm,w=>w.state==='rise',{x:.9,y:.12,z:0})
 assert.ok(warned>=1.2&&warned<=1.31,warned)
 until(worm,w=>w.state==='idle',{x:.9,y:.12,z:0});assert.equal(grabs.length,0)
 worm.dispose()
 const blocked=createSwampWorm(new T.Scene(),{surfaceAt:(x,z)=>Math.hypot(x,z)<.9?at(x,z):{y:.02,depth:.62,deep:true,safe:true}})
 for(let i=0;i<1520;i++)blocked.update(.05,{active:true,player:p})
 assert.equal(blocked.state,'idle');assert.equal(blocked.root.visible,false);blocked.dispose()
})
