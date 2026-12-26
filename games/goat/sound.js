import clips from './clips.json'
// Adapted from SNOW's AudioScene. Positions are island metres, resolved in
// listener space so rotating the camera also rotates a source's stereo image.
import recordings from '../snow/lab/recordings.json'
const {min,max,sin,hypot,random}=Math
const korda = typeof KORDA_WINTER !== 'undefined' && KORDA_WINTER
// Three half-second contact sounds in each surface file.
const steps=new Set(['powder','frost','deck','shallows','grit','grass'])
const takes={yelp:2,pop:2,rattle:2,thump:2,boom:1,sand:3,splash:5,water:3,tool:3,choppy:3,cracky:3,gull:3,ice:3}
export function audioScene(winter=false){
 const counts=korda?{diesel:1,foghorn:1,signal:1,thunder:1,powder:1,frost:1,deck:1,grit:1,shallows:1,snow:1,yelp:1,ice:1,choppy:1,cracky:1,water:1,tool:1,splash:1,boom:1}:winter?{snow:5,yelp:2,ice:3,choppy:3,cracky:3,water:3,tool:3,splash:5,boom:1}:takes
 let ctx,master,space,muted=false,paused=false,voices=0,t=0,nextGull=5,nextUpdate=0
 const buffers={},beds={},last={},pending={},active=new Set()
 const listener={x:0,y:0,z:0,right:1,back:0}
 function volume(){
   if(ctx)master.gain.setTargetAtTime(paused||muted?0:.85,ctx.currentTime,.055)
 }
 async function load(id){
   const url=korda ? (['waves','forest','wind'].includes(id)
     ? '../games/snow/audio/'+id+'.mp3'
     : './audio/'+(id.startsWith('action')?id:id.replace(/\d+$/,''))+'.mp3')
     : clips[id]||recordings[id]||window.knopikAudio?.[id]||'../snow/audio/'+id+'.mp3'
   const res=await fetch(url)
   if(!res.ok)throw Error(id+' '+res.status)
   const buf=await ctx.decodeAudioData(await res.arrayBuffer())
   buffers[id]=buf
   if(pending[id]){pending[id]();delete pending[id]}
   if(!['wind','forest','waves','ski'].includes(id))return
   const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter()
   source.buffer=buf;source.loop=true;gain.gain.value=0;filter.Q.value=-3
   source.connect(filter).connect(pan).connect(gain).connect(master)
   source.start(0,random()*buf.duration);beds[id]={gain,filter,pan,source}
 }
 function start(){
   if(!window.AudioContext||muted)return
   if(ctx){if(ctx.state!=='running')void ctx.resume();return}
   ctx=new AudioContext({latencyHint:'interactive'});void ctx.resume()
   const limiter=ctx.createDynamicsCompressor()
   limiter.threshold.value=-12;limiter.ratio.value=5;limiter.knee.value=9;limiter.release.value=.14
   master=ctx.createGain();master.connect(limiter).connect(ctx.destination);volume()
   if(korda)KordaScore.bind(ctx,master,"winter")
   const reverb=ctx.createConvolver(),ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*.65),ctx.sampleRate)
   for(let i=0;i<2;i++){
     const samples=ir.getChannelData(i)
     for(let j=Math.ceil(.024*ctx.sampleRate);j<samples.length;j++)samples[j]=(random()*2-1)*Math.exp(-9*j/ctx.sampleRate)
   }
   reverb.buffer=ir;space=ctx.createGain();space.gain.value=.085;space.connect(reverb).connect(master)
   const files=['action1','action2','action3','action4',...Object.entries(counts).flatMap(([k,n])=>Array.from({length:n},(_,i)=>k+(i+1))),'waves','wind','forest',...(korda?['ski']:[])]
   for(const id of files)void load(id).catch(e=>console.warn('SNOW audio',id,e))
 }
 addEventListener('pointerdown',start,true);addEventListener('keydown',start,true)
 function locate({pan,filter,pos}){
   const x=pos.x-listener.x,z=pos.z-listener.z,y=pos.y-listener.y
   const dx=x*listener.right-z*listener.back,dz=x*listener.back+z*listener.right
   const time=ctx.currentTime
   pan.positionX.setTargetAtTime(dx,time,.025)
   pan.positionY.setTargetAtTime(y,time,.025)
   pan.positionZ.setTargetAtTime(dz-.83,time,.025)
   filter.frequency.setTargetAtTime(15000/(1+hypot(x,y,z)*.14),time,.04)
   return dx
 }
 function play(id,pos,level=.45,rate=1,ready){
   if(!ctx||muted||paused||voices>=28)return
   if(!ready&&korda&&id==='boom')level*=1.6
   const n=counts[id]||1
   let take=1+Math.floor(random()*n)
   if(last[id]===take)take=take%n+1
   last[id]=take
   const k=ready||(id.startsWith('action')?id:id+take),buffer=buffers[k]
   if(!buffer){
     const start=performance.now()
     pending[k]=()=>{if(performance.now()-start<350)play(id,pos,level,rate,k)}
     return
   }
   const source=ctx.createBufferSource(),pan=ctx.createPanner(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
   source.buffer=buffer;source.playbackRate.value=rate*(.94+.13*random())
   pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=2;pan.rolloffFactor=.67
   filter.Q.value=-3;gain.gain.value=level*(.9+.13*random())
   const voice={pan,filter,pos},dx=locate(voice)
   source.connect(filter).connect(pan).connect(gain);gain.connect(master);gain.connect(space)
   voices++;active.add(voice)
   source.onended=()=>{voices--;active.delete(voice);gain.disconnect()}
   if(korda&&steps.has(id)){
     const i=last[id+'Step']=((last[id+'Step']??0)+1+Math.floor(random()*2))%3
     source.start(0,i*.5,.48)
   }else source.start()
   if(['boom','pop','thump','rattle'].includes(id)){
     const echo=ctx.createBufferSource(),tail=ctx.createGain(),low=ctx.createBiquadFilter(),side=ctx.createStereoPanner()
     echo.buffer=buffer;echo.playbackRate.value=source.playbackRate.value*.92
     low.frequency.value=id==='boom'?770:1950;side.pan.value=dx<0?.58:-.58
     tail.gain.value=level*.14/(1+Math.abs(dx)*.44)
     echo.connect(low).connect(side).connect(tail).connect(master)
     echo.start(ctx.currentTime+.084);echo.onended=()=>tail.disconnect()
   }
 }
 function tick(dt,pos,camera,trees){
   const m=camera.matrixWorld.elements
   Object.assign(listener,{x:pos.x,y:pos.y+.77,z:pos.z,right:m[0],back:-m[2]})
   if(!ctx||muted||paused)return
   t+=dt;if(t<nextUpdate)return
   nextUpdate=t+.052
   for(const voice of active)locate(voice)
   const set=(name,volume,pan,frequency)=>{
     const bed=beds[name];if(!bed)return
     bed.gain.gain.setTargetAtTime(volume,ctx.currentTime,name==="ski"?.075:.37)
     bed.pan.pan.setTargetAtTime(max(-.8,min(.8,pan)),ctx.currentTime,.18)
     bed.filter.frequency.setTargetAtTime(frequency,ctx.currentTime,.24)
   }
   if(winter){
     const {storm,inside,river,speed}=trees
     if(beds.ski){
       const glide=min(1,max(0,((trees.glide||0)-.04)*1.25))
       set('ski',.31*Math.sqrt(glide),0,1700+glide*2700)
       beds.ski.source.playbackRate.setTargetAtTime(.76+.38*glide,ctx.currentTime,.18)
     }
     set('wind',inside?.036:.07+.31*storm+.16*speed,sin(t*.72)*.44,inside?430:4400+speed*4000)
     set('forest',inside?0:.048*(1-storm),.2,3000)
     set('waves',river*.17,-.18,1900)
     return
   }
   const coast=hypot(pos.x,pos.z-3),near=max(0,min(1,(coast-8)/15,-pos.y*.66))
   const side=(pos.x*m[0]+(pos.z-3)*m[2])/max(1,coast)
   set('waves',(.037+.4*near)*(.95+.14*sin(t*.71)),side*near,2000+near*11600)
   set('wind',.051+.024*sin(t*.65),sin(t*.71)*.54,5400)
   let weight=0,pan=0
   for(const [x,z,r,,house] of trees)if(!house&&r<1){
     const dx=x-pos.x,dz=z-pos.z,k=max(0,1-hypot(dx,dz)/7)
     weight+=k;pan+=k*(dx*m[0]+dz*m[2])/5
   }
   set('forest',min(.27,.12*weight),pan/(weight+.1),6800)
   if(near>.28&&t>nextGull){nextGull=t+13+random()*21;play('gull',{x:pos.x+sin(t)*5,y:4,z:pos.z-3},.19)}
 }
 return {tick,play,pause(on){paused=on;volume()},mute(){muted=!muted;if(!muted)start();volume();return !muted}}
}
