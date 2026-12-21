// Original synthetic ambience. This layer never allocates or resumes an
// AudioContext; the map shares its existing context from a trusted gesture.
const {min,max,sin,cos,hypot,PI}=Math,TAU=2*PI,RATE=12000
const clamp=(v,l=0,h=1)=>max(l,min(h,v))
const presets={mangrove:{seed:89382,reed:.73,water:1.04,croak:153,level:.24},marsh:{seed:33611,reed:1.12,water:.50,croak:103,level:.20}}
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return ((seed>>>0)/4294967296)*2-1}}
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
function makeLoop(ctx,kind,index){
 const p=presets[kind],rng=random(p.seed+index*10443),n=RATE*5,buffer=ctx.createBuffer(1,n,RATE),data=buffer.getChannelData(0)
 let low=0,mid=0,reeds=0
 for(let i=0;i<n;i++){
  const t=i/RATE,noise=rng();low+=(noise-low)*.042;mid+=(noise-mid)*.148;reeds+=(noise-reeds)*.37
  const sway=.52+.20*sin(t*TAU*.4+index)+.13*sin(t*TAU*.8)
  const chirp=.40+.23*sin(t*TAU*1.6+index*3),insect=sin(t*TAU*(index?2150:2620))*sin(t*TAU*(23+index*4))*chirp**3
  const drift=(low*.42+(mid-low)*.28)*sway*p.water
  const grass=(reeds-mid)*(.037+.12*sway)*p.reed
  data[i]=drift*(index?.63:1.0)+grass*(index?1.13:.43)+insect*(index?.025:.009)*p.reed
 }
 // Soften the seam without moving phase; these are subtle environmental beds.
 const seam=RATE/30
 for(let i=0;i<seam;i++){
  const w=smooth(i/seam),tail=n-1-i,avg=(data[i]+data[tail])*.5
  data[i]=avg*(1-w)+data[i]*w;data[tail]=avg*(1-w)+data[tail]*w
 }
 return buffer
}
function oneShot(ctx,kind,sound){
 const p=presets[kind],worm=sound==='stir'||sound==='rise',seconds=worm?(sound==='rise'?.82:.61):kind==='mangrove'?.49:.70
 const n=Math.floor(seconds*RATE),b=ctx.createBuffer(1,n,RATE),d=b.getChannelData(0),rng=random(p.seed+(worm?622:75412))
 let phase=0,low=0,mid=0
 for(let i=0;i<n;i++){
  const x=i/n,t=i/RATE,raw=rng();low+=(raw-low)*(worm?.055:.085);mid+=(raw-mid)*.23
  const drop=worm?(sound==='rise'?95:58):p.croak
  phase+=TAU/RATE*(drop*(1.12-x*.39)+sin(TAU*t*6)*drop*.055)
  const notes=worm?.70+.28*sin(TAU*t*13):Math.max(0,.64+.36*sin(TAU*t*(kind==='mangrove'?6.9:4.7)))**2
  const envelope=smooth(x/.11)*smooth((1-x)/.30)*notes
  d[i]=envelope*(sin(phase)*(worm?.10:.135)+sin(phase*2.013)*.045+sin(phase*3.93)*.029+(worm?mid-low:low)*.29)
 }
 return b
}
function parameter(p,value,time,delay=.08){
 if(!p)return
 p.cancelScheduledValues(time);p.setTargetAtTime(value,time,delay)
}
function fallbackAnchors(listener){return [{x:listener.x-5,y:listener.y,z:listener.z+3},{x:listener.x+4,y:listener.y,z:listener.z-3}]}
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)
function location(source,listener){
 const dx=source.x-listener.x,dy=(source.y??listener.y)-(listener.y??0),dz=source.z-listener.z
 const distance=hypot(dx,dy||0,dz),yaw=listener.yaw||0
 return {pan:clamp((dx*cos(yaw)+dz*sin(yaw))/max(2,distance),-.82,.82),loss:max(0,1+(distance-4)*.123),range:1-smooth((distance-12)/32),cutoff:6500/(1+distance*.21)}
}
export function createSwampAudio(){
 let ctx,master,disposed=false,visible=true,muted=false,zone=null,listener=null,level=0,clock=0,next=0
 let beds=[],fixedFallback=[],buffers=new Map()
 const voices=new Set()
 function bind(context){
  if(disposed||ctx||!context||context.state==='closed')return false
  try{const gain=context.createGain();gain.gain.value=0;gain.connect(context.destination);master=gain;ctx=context;return true}catch{return false}
 }
 function connect(buffer,loop){
  const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?.()
  source.buffer=buffer;source.loop=loop;gain.gain.value=0;filter.Q.value=.49
  if(pan)source.connect(filter).connect(pan).connect(gain).connect(master)
  else source.connect(filter).connect(gain).connect(master)
  const node={source,gain,filter,pan}
  source.onended=()=>{voices.delete(node);source.disconnect();filter.disconnect();pan?.disconnect();gain.disconnect()}
  return node
 }
 function sample(kind,sound){
  const id=kind+'_'+sound
  if(!buffers.has(id))buffers.set(id,sound==='bed0'||sound==='bed1'?makeLoop(ctx,kind,+sound[3]):oneShot(ctx,kind,sound))
  return buffers.get(id)
 }
 function shut(){
  zone=null;listener=null;level=0
  if(!ctx)return
  const now=ctx.currentTime
  parameter(master.gain,0,now,.055);master.gain.setValueAtTime(0,now+.20)
  const stop=voice=>{parameter(voice.gain.gain,0,now,.046);try{voice.source.stop(now+.20)}catch{}}
  beds.forEach(stop);voices.forEach(stop);beds=[];voices.clear()
 }
 function spatial(node,origin,volume){
  const p=location(origin,listener),now=ctx.currentTime
  parameter(node.pan?.pan,p.pan,now);parameter(node.filter.frequency,p.cutoff,now,.11)
  parameter(node.gain.gain,volume*p.range/max(1,p.loss),now)
 }
 function cue(kind,position,sound='croak'){
  if(!ctx||ctx.state!=='running'||kind!==zone||!listener||!valid(position)||!visible||muted||voices.size>=4||!['croak','stir','rise'].includes(sound))return false
  if(hypot(position.x-listener.x,position.z-listener.z)>27)return false
  try{
   const n=connect(sample(kind,sound),false);n.position=position;n.volume=sound==='croak'?.29:.46;spatial(n,position,n.volume)
   voices.add(n);n.source.start();return true
  }catch{return false}
 }
 function tick(dt,state){
  if(disposed||!ctx)return
  if(!state||!presets[state.kind]||!valid(state.listener)||!visible||muted||ctx.state!=='running'){
   if(zone)shut();return
  }
  if(zone!==state.kind){
   if(zone)shut()
   zone=state.kind;next=0;fixedFallback=fallbackAnchors(state.listener)
   try{for(let i=0;i<2;i++){
    const n=connect(sample(zone,'bed'+i),true);beds.push(n);n.source.start(0,i*.73)
   }}catch{shut();return}
  }
  level=Number.isFinite(state.level)?clamp(state.level):1
  listener=state.listener;clock+=clamp(dt||0,0,.1)
  if(clock<next)return
  next=clock+.07
  parameter(master.gain,.68*level,ctx.currentTime,.11)
  const provided=(state.anchors??[]).filter(valid).sort((a,b)=>hypot(a.x-listener.x,a.z-listener.z)-hypot(b.x-listener.x,b.z-listener.z))
  for(let i=0;i<beds.length;i++){
   const p=provided[i]??fixedFallback[i]
   spatial(beds[i],p,presets[zone].level*(i?.69:1))
  }
  for(const n of voices)spatial(n,n.position,n.volume)
 }
 function setVisible(on){visible=!!on;if(!visible&&zone)shut()}
 function setMuted(on){muted=!!on;if(muted&&zone)shut()}
 function dispose(){if(disposed)return;disposed=true;shut();master?.disconnect();buffers.clear();ctx=null;master=null}
 return {bind,tick,cue,setVisible,setMuted,dispose}
}
