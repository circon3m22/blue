import recordings from './south-beach-recordings.json' with {type:'json'}
import clips from '../clips.json' with {type:'json'}
// The same recordings used by GOAT's sound.js, already served in BLUE's
// SNOW audio directory. No additional origin, inline copies or music.
// Attribution/licences: ../../snow/audio/credits.txt (Ganesh Mohan T and
// Robert EA Harvey: CC BY-SA 4.0; avphillips/gradha: public domain; see
// the same credits for the original CC0 / CC BY 3.0 footsteps).
const BED_IDS=['waves','wind','forest']
const TAKES={sand:3,water:3,splash:5,gull:3}
const FILES=[...BED_IDS,...Object.entries(TAKES).flatMap(([id,n])=>Array.from({length:n},(_,i)=>id+(i+1)))]
const COMBAT_TAKES={pop:2,yelp:2,rattle:2,boom:1,tool:3,choppy:3,cracky:3,action1:1,action2:1,action3:1,action4:1}
const combatSample=(id,take)=>id.startsWith('action')?id:id+take
const COMBAT_FILES=Object.entries(COMBAT_TAKES).flatMap(([id,n])=>Array.from({length:n},(_,i)=>combatSample(id,i+1)))
const {abs,min,max,sin,cos,hypot,random}=Math
const clamp=(x,low=0,high=1)=>max(low,min(high,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const saturation=(x,a,b)=>smooth((x-a)/(b-a))

// This inner envelope matches the sculpted southern bay, not the much
// larger terrain-rendering rectangle. The shoreline offset is a signed
// cross-shore distance in metres (positive out to sea).
export function southBeachAudioFactor(x,y,z,across){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||!Number.isFinite(across))return 0
 return saturation(x,825,885)*saturation(x,1670,1600)*saturation(z,2350,2400)
   *saturation(across,-115,-81)*saturation(across,118,55)*saturation(y,78,16)
}
function target(param,value,now,decay){
 if(param)param.setTargetAtTime(value,now,decay)
}
export function createSouthBeachAudio({
 baseUrl='../../snow/audio/',
 Context=globalThis.AudioContext||globalThis.webkitAudioContext,
 fetchAudio=(url)=>globalThis.fetch(url),
}={}){
 let ctx,master,disposed=false,visible=true,muted=false,factor=0
 let combat=false,inSwamp=false,busOpen=false,t=0,nextTick=0,nextGull=5
 let x=0,y=0,z=0,rightX=1,rightZ=0
 const beds=Object.create(null),buffers=Object.create(null),lastTake=Object.create(null)
 const pending=new Set(),tryAt=Object.create(null),tries=Object.create(null),voices=new Set()
 const bedTiming=[.37,.18,.24]
 function bus(){
  if(!master)return
  const on=visible&&!muted&&factor>0
  if(on===busOpen)return
  busOpen=on
  const now=ctx.currentTime
  master.gain.cancelScheduledValues(now)
  target(master.gain,on?.85:0,now,on?.065:.032)
  // Make leaving/muting exactly silent, even without any later frames.
  if(!on)master.gain.setValueAtTime(0,now+.20)
 }
 function spatial(){
  return typeof ctx.createStereoPanner==='function'?ctx.createStereoPanner():null
 }
 function bed(id,buffer){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),pan=spatial(),gain=ctx.createGain()
  source.buffer=buffer;source.loop=true;filter.Q.value=-3;gain.gain.value=0
  source.connect(filter)
  if(pan)filter.connect(pan).connect(gain)
  else filter.connect(gain)
  gain.connect(master)
  source.start(0,random()*buffer.duration)
  beds[id]={source,filter,pan,gain}
 }
 function request(id){
  if(buffers[id]||pending.has(id)||(tryAt[id]||0)>t||(tries[id]||0)>=3)return
  pending.add(id);tries[id]=(tries[id]||0)+1
  const current=ctx
  void (async()=>{
   try{
    const response=await fetchAudio(clips[id]||recordings[id]||baseUrl+id+'.mp3')
    if(!response.ok)throw Error('beach audio '+response.status)
    const bytes=await response.arrayBuffer()
    if(disposed||ctx!==current)return
    const decoded=await current.decodeAudioData(bytes)
    if(disposed||ctx!==current)return
    if(BED_IDS.includes(id))bed(id,decoded)
    buffers[id]=decoded
   }catch{
    // Do not play stale steps after a response. Retry only while the
    // audible zone is active; a missing file cannot block movement.
    tryAt[id]=t+12
   }finally{pending.delete(id)}
  })()
 }
 function load(){
  if(!ctx||ctx.state!=='running'||factor<=.004||!visible||muted)return
  // At most four requests/decodes at once; start beds before details.
  for(const id of FILES){if(pending.size>=4)break;if(!inSwamp||!BED_IDS.includes(id))request(id)}
  if(combat)for(const id of COMBAT_FILES){if(pending.size>=4)break;request(id)}
 }
 function unlock(){
  if(!Context||disposed||muted||!visible)return
  if(!ctx){
   try{
    const audio=new Context({latencyHint:'interactive'}),compressor=audio.createDynamicsCompressor()
    const gain=audio.createGain()
    gain.gain.value=0
    compressor.threshold.value=-12;compressor.ratio.value=5
    compressor.knee.value=9;compressor.release.value=.14
    gain.connect(compressor).connect(audio.destination)
    ctx=audio;master=gain;bus()
   }catch{return}
  }
  // Called directly from a trusted gesture by the map. Don't await
  // anything before asking the browser to resume.
  if(ctx.state!=='running')void ctx.resume().then(load,()=>{})
  else load()
  return ctx
 }
 function applyBed(id,volume,pan,frequency,now){
  const layer=beds[id];if(!layer)return
  target(layer.gain.gain,volume,now,bedTiming[0])
  target(layer.pan?.pan,clamp(pan,-.8,.8),now,bedTiming[1])
  target(layer.filter.frequency,frequency,now,bedTiming[2])
 }
 function locate(voice,now){
  const dx=voice.x-x,dz=voice.z-z,d=hypot(dx,voice.y-y,dz)
  target(voice.pan?.pan,clamp((dx*rightX+dz*rightZ)/max(2,d),-.87,.87),now,.035)
  target(voice.filter.frequency,15000/(1+d*.14),now,.05)
  target(voice.gain.gain,voice.level*factor/(1+max(0,d-1.6)*.265),now,.035)
 }
 function play(id,pos,level=.45,rate=1){
  const n=TAKES[id]||(combat?COMBAT_TAKES[id]:0)
  if(!n||!pos||factor<.015||muted||!visible||disposed||ctx?.state!=='running'||voices.size>=12)return false
  let i=1+Math.floor(random()*n)
  if(i===lastTake[id])i=i%n+1
  lastTake[id]=i
  const sample=combatSample(id,i),buffer=buffers[sample]
  if(!buffer){if(combat&&pending.size<4)request(sample);return false}
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),pan=spatial(),gain=ctx.createGain()
  source.buffer=buffer;source.playbackRate.value=rate*(.94+.13*random())
  filter.Q.value=-3;gain.gain.value=0
  source.connect(filter)
  if(pan)filter.connect(pan).connect(gain)
  else filter.connect(gain)
  gain.connect(master)
  const voice={source,filter,pan,gain,x:pos.x,y:pos.y,z:pos.z,level:level*(.9+.13*random())}
  locate(voice,ctx.currentTime);voices.add(voice)
  source.onended=()=>{
   voices.delete(voice);source.disconnect();filter.disconnect();pan?.disconnect();gain.disconnect()
  }
  source.start()
  return true
 }
 const gull={x:0,y:0,z:0}
 function tick(dt,state){
  if(disposed)return
  combat=state.combat===true
  inSwamp=state.swamp===true
  x=state.x;y=state.y;z=state.z
  const shoreZ=Number.isFinite(state.shoreZ)?state.shoreZ:z
  const slope=Number.isFinite(state.shoreSlope)?state.shoreSlope:0
  const s=Number.isFinite(state.across)?state.across:(z-shoreZ)/hypot(1,slope)
  factor=(inSwamp?.72:state.harbour?.78:southBeachAudioFactor(x,y,z,s))*(Number.isFinite(state.factor)?clamp(state.factor):1)
  bus()
  if(!ctx||!visible||muted||ctx.state!=='running')return
  t+=max(0,dt)
  if(t<nextTick)return
  nextTick=t+.052
  load()
  const yaw=state.yaw||0
  rightX=cos(yaw);rightZ=sin(yaw)
  const now=ctx.currentTime
  if(inSwamp){for(const id of BED_IDS)applyBed(id,0,0,2000,now);for(const voice of voices)locate(voice,now);return}
  const air=max(0,y),indoor=state.inside?1:0
  // A near point on the curved strip gives the wash a stable direction
  // as the camera turns; slightly offshore still hears the actual shore.
  const seaSide=(-slope*rightX+rightZ)/hypot(1,slope)
  const side=s>4?-seaSide:seaSide
  const near=(1-saturation(abs(s-1),7,100))*(1-saturation(air,4,50))
  const foliage=Number.isFinite(state.foliage)?clamp(state.foliage):
   saturation(s,-103,-64)*saturation(s,-13,-29)*(1-saturation(air,4,36))
  applyBed('waves',factor*(.037+.4*near)*(.95+.14*sin(t*.71))*(indoor?.37:1),side*(.35+.44*near),indoor?870:2000+near*11600,now)
  applyBed('wind',factor*(.051+.024*sin(t*.65))*(indoor?.28:1),sin(t*.71)*.54,indoor?430:5400,now)
  applyBed('forest',factor*.24*foliage*(indoor?.35:1),
   Number.isFinite(state.foliagePan)?state.foliagePan:-seaSide*.58,indoor?860:6800,now)
  for(const voice of voices)locate(voice,now)
  if(factor>.2&&near>.28&&!indoor&&t>nextGull){
   gull.x=x+sin(t)*5;gull.y=max(4,air+1);gull.z=shoreZ+max(3,min(10,s+3))
   if(play('gull',gull,.19))nextGull=t+13+random()*21
   else nextGull=t+1.1
  }
 }
 function setMuted(on){muted=!!on;bus()}
 function setVisible(on){
  visible=!!on;bus()
  // The graph is never first opened from visibility events.
  if(visible&&!muted&&ctx&&ctx.state!=='running'&&ctx.state!=='closed')void ctx.resume().then(load,()=>{})
 }
 function dispose(){
  disposed=true
  if(!ctx)return
  for(const bed of Object.values(beds))bed.source.stop()
  for(const voice of voices)voice.source.stop()
  void ctx.close().catch(()=>{})
 }
 return {unlock,tick,play,setMuted,setVisible,dispose,getContext:()=>ctx}
}
