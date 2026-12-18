// Korda's open-air mix. The listener faces screen north: sounds stay on the
// same side of the screen when Knopik turns. No sound controls gameplay.
import {shore,lagoon,creeks,solidAt,districts} from './world-geo.mjs';
import {coastPhase,tideHeight} from './coast-art';
import {motor0,motor1,starter1} from '../lab/recordings.json';
import {clamp,mix} from '../lab/math';

type XY={x:number;y:number};
type Blocker=XY & {radius:number;absorption?:number};
export type IslandAudioState=XY & {
 time:number; outdoors?:boolean; onBoat?:boolean; riding?:boolean; moving?:boolean;
 speed?:number; immersion?:number; wetFeet?:number; occluders?:readonly Blocker[];
};
type Point=XY & {z?:number};
type SourceProfile={gain:number;cutoff:number;pan:number;ox:number;oz:number;cover:number};
const finite=(x:number,y:number)=>Number.isFinite(x)&&Number.isFinite(y);
const projected=(x:number,y:number)=>Math.hypot(x,y*.72);
function blockAmount(a:XY,b:XY,extras:readonly Blocker[]){
 const dx=b.x-a.x,dy=b.y-a.y,d2=dx*dx+dy*dy;if(d2<900)return 0;
 let cover=0;
 for(const p of extras.slice(0,40)){
  if(p.radius<=0||!finite(p.x,p.y))continue;
  const u=((p.x-a.x)*dx+(p.y-a.y)*dy)/d2;if(u<=.09||u>=.94)continue;
  const d=Math.hypot(a.x+dx*u-p.x,a.y+dy*u-p.y);
  if(d<p.radius)cover=Math.max(cover,(p.absorption??.7)*clamp((1-d/p.radius)*1.6));
 }
 // Authoritative wall geometry, with a bounded scan. Approximate, not a ray
 // tracer: an extra blocker can represent a broad building façade or roots.
 const steps=Math.min(48,Math.ceil(Math.sqrt(d2)/9));
 for(let k=2;k<steps-1;k++){
  const u=k/steps;if(u>.89)break;if(solidAt(a.x+dx*u,a.y+dy*u)){cover=Math.max(cover,.72);break;}
 }
 return clamp(cover);
}
function direction(listener:XY,point:Point){
 const dx=point.x-listener.x,dy=(point.y-listener.y)*.72;
 return {pan:clamp(dx/(Math.abs(dx)+Math.abs(dy)*.73+36),-.94,.94),ox:dx/72,oz:dy/72-.14};
}
export function audioProfile(listener:XY,point:Point,range=320,blockers:readonly Blocker[]=[],walls=true):SourceProfile{
 const r=projected(point.x-listener.x,point.y-listener.y),u=clamp(r/range);
 const cover=r<range&&walls?blockAmount(listener,point,blockers):0;
 return {
  gain:(1-u*u)**2/(1+(r/155)**1.5)*(1-cover*.52),
  cutoff:mix(mix(14700,4550,u),670,cover*.88),
  ...direction(listener,point),cover,
 };
}
type Segment={x:number;y:number;dx:number;dy:number;q:number};
function segments(pts:number[][],loop:boolean){
 const s:Segment[]=[];
 for(let i=0;i<pts.length-(loop?0:1);i++){
  const [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length],dx=u-x,dy=v-y,q=dx*dx+dy*dy*.72**2;
  if(q)s.push({x,y,dx,dy,q});
 }
 return s;
}
const edges={ocean:segments(shore,true),lagoon:segments(lagoon,true),creek:creeks.flatMap(r=>segments(r.pts,false))};
function nearest(x:number,y:number,s:Segment[]){
 let x0=x,y0=y,d2=Infinity;
 for(const {x:a,y:b,dx,dy,q} of s){const u=clamp(((x-a)*dx+(y-b)*dy*.72**2)/q),px=a+dx*u,py=b+dy*u;
  const r=(x-px)**2+(y-py)**2*.72**2;if(r<d2){x0=px;y0=py;d2=r;}
 }
 return {x:x0,y:y0,distance:Math.sqrt(d2)};
}
export function nearestKordaWater(x:number,y:number){
 return {ocean:nearest(x,y,edges.ocean),lagoon:nearest(x,y,edges.lagoon),creek:nearest(x,y,edges.creek)};
}
// Crests occupy a stretch of beach, not the single mathematical closest point.
// Use a smooth, length-weighted directional blend near ties between banks.
// Distance, the real contact texture and walls still use the nearest bank.
export function spreadKordaWater(listener:XY,kind:keyof typeof edges,near:XY&{distance:number},width:number):XY{
 if(!finite(listener.x,listener.y)||!Number.isFinite(near.distance)||!(width>0))return near;
 const {x,y}=listener,max=near.distance+width;
 let weight=0,sx=0,sy=0;
 for(const {x:a,y:b,dx,dy,q} of edges[kind]){
  const u=clamp(((x-a)*dx+(y-b)*dy*.72**2)/q),px=a+dx*u,py=b+dy*u;
  const r2=(x-px)**2+(y-py)**2*.72**2;if(r2>=max*max)continue;
  const w=Math.sqrt(q)*((max-Math.sqrt(r2))/width)**3;
  weight+=w;sx+=px*w;sy+=py*w;
 }
 return weight>1e-8?{x:sx/weight,y:sy/weight}:near;
}
// Shift the *existing* wind recording between open headlands and shelter,
// rather than switching level/EQ on a district polygon boundary.
const airTones:Record<string,[number,number]>={mangroves:[.34,2900],floating:[.53,3300],ridge:[1,6400],lighthouse:[.94,5500],sluice:[.76,3700]};
export function kordaAir(listener:XY){
 let w=0,gain=0,cutoff=0;
 for(const {id,x,y} of districts){
  const n=1/(1+((x-listener.x)**2+((y-listener.y)*.72)**2)/430**2)**3;
  const [trim,low]=airTones[id]??[1,3950];w+=n;gain+=trim*n;cutoff+=low*n;
 }
 return w>0?{gain:gain/w,cutoff:cutoff/w}:{gain:1,cutoff:3950};
}
export const isAmbientRecording=(id:string)=>id==='waves'||id==='forest'||id==='wind';
export function makeAmbientLoop(ctx:BaseAudioContext,original:AudioBuffer){
 const {length,sampleRate,numberOfChannels}=original;
 if(!Number.isFinite(length)||!Number.isFinite(sampleRate)||numberOfChannels<1||length<3*sampleRate)return original;
 const edge=Math.round(sampleRate*.08),fade=Math.round(sampleRate*.24),end=length-edge,n=end-edge-fade;
 if(fade<2||n<=fade)return original;
 // Lay the loop head over the tail with a raised cosine; the last output
 // sample connects to the next original head sample at wrap. No fade to zero.
 const loop=ctx.createBuffer(numberOfChannels,n,sampleRate);
 for(let c=0;c<numberOfChannels;c++){
  const raw=original.getChannelData(c),out=loop.getChannelData(c);
  out.set(raw.subarray(edge+fade,end));
  for(let i=0;i<fade;i++){const j=n-fade+i,w=.5-.5*Math.cos(Math.PI*i/(fade-1));out[j]=mix(out[j],raw[edge+i],w);}
 }
 return loop;
}

type Cue={clip:string;takes:number;gain:number;range:number;rate:number;low?:number;elev?:number;reflect?:number};
const c=(clip:string,takes:number,gain:number,range:number,rate=1,reflect=.14,low=15800,elev=0):Cue=>({clip,takes,gain,range,rate,reflect,low,elev});
const sounds:Record<string,Cue>={
 step_sand:c('sand',3,.19,220,1.02,.08),
 step_water:c('water',3,.20,250,.99,.10),
 step_wood:c('choppy',3,.13,260,1.28,.19,4800),
 step_hard:c('cracky',3,.14,265,1.29,.21,5300),
 step_brush:c('sand',3,.14,205,1.24,.06,3150),
 swing:c('sand',3,.13,210,1.70,.07,5100),
 hit:c('cracky',3,.26,400,1.02,.27),punch:c('cracky',3,.24,380,1.03,.22),
 hurt:c('cracky',3,.31,410,.84,.24,5200),
 block:c('tool',3,.20,390,1.31,.32),
 pulse:c('tool',3,.32,630,.87,.49),
 signal:c('tool',3,.23,620,1.12,.43),
 tool:c('tool',3,.25,400,1.04,.26),
 step:c('choppy',3,.13,230,1.17,.16,4800),
 note:c('tool',3,.17,300,1.53,.22,7200),
 clear:c('tool',3,.17,320,1.32,.29,8200),
 warn:c('choppy',3,.20,500,.75,.30,3300),
 landing:c('splash',5,.22,365,.97,.18),
 splash:c('splash',5,.25,420,1,.16),
 boat:c('choppy',3,.20,405,.73,.23,2300),
 dock_lap:c('splash',5,.11,325,.84,.16,3600),
 wood:c('choppy',3,.24,350,1,.25),
 leaf:c('sand',3,.13,230,.93,.06,3800),
 break:c('choppy',3,.36,455,.83,.31,9400),
 gull:c('gull',3,.24,810,.97,.30,9300,1.9),
 motor_start:c('starter',1,.21,320,1,.19,4600),
};
const aliases:Record<string,string>={foliage:'leaf',tree:'break',rustle:'leaf',boat_creak:'boat',step_stone:'step_hard',step_grass:'step_brush',step_bridge:'step_wood'};
type Pan=PannerNode|StereoPannerNode|GainNode;
type Chain={nodes:AudioNode[];pan:Pan;gain:GainNode;filter:BiquadFilterNode;send:GainNode|null;trim:StereoPannerNode|null};
type Voice=Chain & {source:AudioBufferSourceNode;point:Point;cue:Cue;priority:number;energy:number};
type Bed=Chain & {source:AudioBufferSourceNode};
const docks:XY[]=[{x:698,y:3834},{x:815,y:3663},{x:790,y:3744},{x:1280,y:3380},{x:1680,y:3410},{x:5390,y:2670},{x:5355,y:3845},{x:5140,y:3900},{x:5035,y:4273},{x:5590,y:4075}];
// Actual tree stands in world.ts. One recording/panner serves all three.
const groves=[
 [{x:867,y:3866,z:.85},.055,480,4250,.20],
 [{x:2230,y:2890,z:.9},.12,930,4600,.45],
 [{x:2878,y:1502,z:.85},.056,490,4930,.70],
] as const;
const embedded:Record<string,string>={motor0,motor1,starter1};

function stop(source:AudioBufferSourceNode){try{source.stop()}catch{}}
function unplug(nodes:AudioNode[]){for(const node of nodes)try{node.disconnect()}catch{}}
function set(p:AudioParam,value:number,t:number,lag:number){
 p.cancelScheduledValues(t);p.setTargetAtTime(value,t,lag);
}
function decode(ctx:AudioContext,data:ArrayBuffer){
 return new Promise<AudioBuffer>((resolve,reject)=>{
  try{const p=ctx.decodeAudioData(data,resolve,reject);if(p&&typeof p.then==='function')p.then(resolve,reject);}catch(e){reject(e);}
 });
}
function localClip(id:string){
 const src=(globalThis.window as (Window&{knopikAudio?:Record<string,string>})|undefined)?.knopikAudio?.[id]??embedded[id];
 if(typeof src==='string'&&src.startsWith('data:audio/'))return src;
 return './audio/'+id+'.mp3';
}
export class KordaAudio {
 private ctx?:AudioContext;private master?:GainNode;private space?:GainNode;private bus:AudioNode[]=[];
 private muted=false;private paused=false;private disposed=false;private unsupported=false;
 private abort=new AbortController();
 private buffers=new Map<string,AudioBuffer>();
 private loading=new Map<string,Promise<AudioBuffer|undefined>>();
 private failed=new Set<string>();
 private beds=new Map<string,Bed>();
 private voices=new Set<Voice>();
 private lastCue=new Map<string,number>();
 private previous=new Map<string,number>();
 private state:IslandAudioState={x:760,y:3850,time:0};
 private updateAt=-Infinity;private gullAt=6;private creakAt=1.6;private lapAt=2.7;
 private lastRide=false;private serial=0;private lastT=0;private resumeToken=0;private cueEpoch=0;
 // Call synchronously from pointer/key input. No document/window listeners in
 // this class: the island owns them, so remounting can't stack a second mix.
 start(){
  if(this.disposed||this.muted||this.unsupported)return;
  if(!this.ctx){
   const api=globalThis as typeof globalThis & {webkitAudioContext?:typeof AudioContext};
   const Context=api.AudioContext??api.webkitAudioContext;if(!Context){this.unsupported=true;return;}
   let ctx:AudioContext;
   try{ctx=new Context({latencyHint:'interactive'});}catch{
    try{ctx=new Context();}catch{this.unsupported=true;return;}
   }
   this.ctx=ctx;
   try{this.makeBus(ctx);this.warmHrtf(ctx);}catch{this.dispose();return;}
   for(const id of ['waves','wind','forest','sand1','water1','choppy1','cracky1','tool1','splash1','gull1'])void this.get(id);
  }
  const ctx=this.ctx;if(ctx.state!=='running'&&ctx.state!=='closed'){
   const token=++this.resumeToken;
   try{void ctx.resume().then(()=>{if(token===this.resumeToken&&this.ctx===ctx)this.updateAt=-Infinity;}).catch(()=>{});}catch{}
  }
 }
 mute(value:boolean){if(this.muted===value)return;this.muted=value;this.syncVolume();}
 pause(value:boolean){if(this.paused===value)return;this.paused=value;this.syncVolume();}
 private syncVolume(){
  const ctx=this.ctx;if(!ctx||ctx.state==='closed'||!this.master)return;
  set(this.master.gain,this.muted||this.paused?0:.74,ctx.currentTime,.034);
  this.updateAt=-Infinity;
  if(this.muted||this.paused){this.cueEpoch++;for(const v of [...this.voices])this.drop(v,true);}
 }
 private makeBus(ctx:AudioContext){
  const compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-16;compressor.knee.value=12;
  compressor.ratio.value=5;compressor.attack.value=.007;compressor.release.value=.15;
  const master=this.master=ctx.createGain();master.gain.value=this.muted||this.paused?0:.74;
  master.connect(compressor).connect(ctx.destination);this.bus=[master,compressor];
  // Two short, decorrelated reflections. No feedback loop; the beach never
  // develops an indoor tail. Sheltered sources send a little more to it.
  try{
   const echo=ctx.createConvolver(),space=ctx.createGain(),low=ctx.createBiquadFilter();
   this.bus.push(echo,space,low);low.type='lowpass';low.frequency.value=2900;space.gain.value=.18;
   const frames=Math.floor(ctx.sampleRate*.21),ir=ctx.createBuffer(2,frames,ctx.sampleRate);
   let seed=2753;
   for(let c=0;c<2;c++){const ch=ir.getChannelData(c);
    for(let i=0;i<frames;i++){const t=i/ctx.sampleRate;seed=Math.imul(seed,1664525)+1013904223>>>0;
     if(t>.029+c*.013)ch[i]=(seed/4294967296*2-1)*Math.exp(-t*24)*.11;}
    for(const [t,p] of [[.032+c*.017,.28],[.087-c*.012,.16],[.134+c*.006,.09]])ch[Math.floor(t*ctx.sampleRate)]+=p;
   }
   echo.buffer=ir;space.connect(low).connect(echo).connect(master);this.space=space;
  }catch{}
 }
 private warmHrtf(ctx:AudioContext){
  // Some engines load the HRTF kernel asynchronously on first use. Prime
  // it during the same user gesture; this pilot is below audibility.
  try{
   const osc=ctx.createOscillator(),quiet=ctx.createGain(),p=ctx.createPanner();
   p.panningModel='HRTF';p.rolloffFactor=0;osc.frequency.value=43;quiet.gain.value=.000002;
   osc.connect(p).connect(quiet).connect(this.master!);this.bus.push(osc,p,quiet);
   osc.onended=()=>{osc.onended=null;unplug([osc,p,quiet]);};
   osc.start();osc.stop(ctx.currentTime+.18);
  }catch{}
 }
 private get(id:string){
  const ctx=this.ctx;
  if(this.disposed||!ctx||ctx.state==='closed'||this.failed.has(id))return Promise.resolve(undefined);
  const old=this.buffers.get(id);if(old)return Promise.resolve(old);
  const pending=this.loading.get(id);if(pending)return pending;
  const job=(async()=>{
   try{
    const reply=await fetch(localClip(id),{signal:this.abort.signal});if(!reply.ok)throw Error('Missing audio');
    const data=await reply.arrayBuffer();if(this.ctx!==ctx||this.disposed||ctx.state==='closed')return;
    const original=await decode(ctx,data);if(this.ctx!==ctx||this.disposed)return;
    let buffer=original;if(isAmbientRecording(id))try{buffer=makeAmbientLoop(ctx,original);}catch{}
    this.buffers.set(id,buffer);return buffer;
   }catch{if(this.ctx===ctx&&!this.disposed)this.failed.add(id);}
   finally{this.loading.delete(id);}
  })();
  this.loading.set(id,job);return job;
 }
 private chain(source:AudioBufferSourceNode,point:boolean,reflection:number):Chain{
  const ctx=this.ctx!,filter=ctx.createBiquadFilter(),gain=ctx.createGain();let pan:Pan;
  try{
   if(point){const p=ctx.createPanner();p.panningModel='HRTF';p.distanceModel='inverse';p.rolloffFactor=0;
    p.refDistance=1;p.maxDistance=40;pan=p;}
   else pan=ctx.createStereoPanner();
  }catch{try{pan=ctx.createStereoPanner();}catch{pan=ctx.createGain();}}
  filter.type='lowpass';filter.frequency.value=13000;filter.Q.value=.15;gain.gain.value=0;
  source.connect(filter).connect(pan);
  // A small screen-side balance preserves the cue even while a mobile
  // engine warms its HRTF lookup. The HRTF retains the dominant treatment.
  let trim:StereoPannerNode|null=null;
  if('panningModel' in pan)try{trim=ctx.createStereoPanner();}catch{}
  if(trim)pan.connect(trim).connect(gain);else pan.connect(gain);gain.connect(this.master!);
  const nodes:AudioNode[]=[source,filter,pan,gain];if(trim)nodes.push(trim);
  let send:GainNode|null=null;
  if(reflection>0&&this.space){send=ctx.createGain();send.gain.value=reflection;gain.connect(send).connect(this.space);nodes.push(send);}
  return {nodes,pan,gain,filter,send,trim};
 }
 private locate(l:Chain,p:SourceProfile,volume:number,low:number,z=0,reflection=.10,lag=.055,initial=false){
  const t=this.ctx!.currentTime,aim=(a:AudioParam,v:number)=>{if(initial)a.value=v;else set(a,v,t,lag);};
  set(l.gain.gain,clamp(volume*p.gain,0,.7),t,lag);
  set(l.filter.frequency,Math.max(180,Math.min(low,p.cutoff)),t,lag);
  const pan=l.pan;
  if('positionX' in pan){aim(pan.positionX,p.ox);aim(pan.positionY,z);aim(pan.positionZ,p.oz);}
  else if('setPosition' in pan)(pan as PannerNode).setPosition(p.ox,z,p.oz);
  else if('pan' in pan)aim(pan.pan,p.pan);
  if(l.trim)aim(l.trim.pan,p.pan*.34);
  if(l.send)set(l.send.gain,clamp(reflection+p.cover*.24,0,.82),t,lag);
 }
 private makeBed(name:string,id:string,point=true,offset=0){
  const existing=this.beds.get(name);if(existing)return existing;
  const buffer=this.buffers.get(id);if(!buffer){if(!this.loading.has(id)&&!this.failed.has(id))void this.get(id);return;}
  const ctx=this.ctx!,source=ctx.createBufferSource();
  const bed={source,...this.chain(source,point,0)};source.buffer=buffer;source.loop=true;
  // Ambience buffers already have a seamless boundary; never trim that edit.
  // Leave the native motor loop bounds untouched.
  try{source.start(0,Math.max(0,offset*buffer.duration));}
  catch{unplug(bed.nodes);return;}
  this.beds.set(name,bed);return bed;
 }
 private bed(name:string,id:string,point:Point|null,gain:number,cutoff:number,range:number,offset:number,rate=1,walls=true,aim?:XY){
  const s=this.state;
  const p=point?audioProfile(s,point,range,s.occluders,walls):{gain:1,cutoff,pan:0,ox:0,oz:-.6,cover:0};
  if(gain*p.gain<=.001&&!this.beds.has(name))return;
  const b=this.makeBed(name,id,point!==null,offset);if(!b)return;
  if(aim)Object.assign(p,direction(s,aim));
  this.locate(b,p,gain,cutoff,point?.z??0,0,.14);
  set(b.source.playbackRate,rate,this.ctx!.currentTime,.14);
 }
 private foliage(s:IslandAudioState,outside:boolean,t:number){
  let level=0,pan=0,ox=0,oz=0,z=0,cutoff=0;
  if(outside)for(const [point,volume,range,low,offset] of groves){
   const p=audioProfile(s,point,range,s.occluders),w=p.gain*volume*(.86+.14*Math.sin(t*.78+offset*7));
   level+=w;pan+=p.pan*w;ox+=p.ox*w;oz+=p.oz*w;z+=point.z*w;cutoff+=Math.min(p.cutoff,low)*w;
  }
  if(level<=.001&&!this.beds.has('leaves'))return;
  const bed=this.makeBed('leaves','forest',true,.45);if(!bed)return;
  // Share one graph on low-power phones. Both stand weights fade to zero
  // before the source becomes silent, so a walk between groves doesn't pop.
  if(level>1e-8)this.locate(bed,{gain:1,cutoff:cutoff/level,pan:pan/level,ox:ox/level,oz:oz/level,cover:0},Math.min(.13,level),5000,z/level,0,.14);
  else set(bed.gain.gain,0,this.ctx!.currentTime,.14);
 }
 private drop(v:Voice,stopNow:boolean){if(!this.voices.delete(v))return;v.source.onended=null;if(stopNow)stop(v.source);unplug(v.nodes);}
 private render(cue:Cue,point:Point,buffer:AudioBuffer,energy:number){
  const ctx=this.ctx;if(!ctx||this.disposed||this.muted||this.paused||ctx.state!=='running')return;
  const p=audioProfile(this.state,point,cue.range,this.state.occluders),volume=cue.gain*energy,priority=p.gain*volume;
  if(priority<.004)return;
  if(this.voices.size>=18){
   let quiet:Voice|undefined;for(const v of this.voices)if(!quiet||v.priority<quiet.priority)quiet=v;
   if(!quiet||quiet.priority>priority)return;this.drop(quiet,true);
  }
  try{
   const source=ctx.createBufferSource(),chain=this.chain(source,true,cue.reflect??0);
   const v={source,...chain,cue,point,priority,energy};
   source.buffer=buffer;source.playbackRate.value=cue.rate*(.944+.112*energy);
   this.locate(v,p,volume,cue.low??15800,point.z??cue.elev??0,cue.reflect,.014,true);
   this.voices.add(v);source.onended=()=>this.drop(v,false);try{source.start();}catch{this.drop(v,true);}
  }catch{}
 }
 play(kind:string,x=this.state.x,y=this.state.y){
  const ctx=this.ctx;
  if(!ctx||ctx.state==='closed'||this.disposed||this.muted||this.paused||!finite(x,y))return;
  const name=aliases[kind]??kind,base=sounds[name];if(!base||projected(x-this.state.x,y-this.state.y)>base.range)return;
  const wet=name==='step_sand'?clamp(this.state.wetFeet??0):0;
  // Water-darkened prints outlive wading. Damp the same sand recording
  // briefly after exit rather than playing a second step or a fake splash.
  const cue=wet>0?{...base,low:mix(base.low??15800,4350,wet),rate:base.rate*(1-.09*wet),gain:base.gain*(1-.13*wet)}:base;
  const t=ctx.currentTime;if(t-(this.lastCue.get(name)??-Infinity)<(name.startsWith('step')?.065:.095))return;
  this.lastCue.set(name,t);
  this.serial++;const n=(Math.imul(this.serial,1664525)+1013904223)>>>0,r=(n&65535)/65536;
  let take=1+Math.floor(cue.takes*r);if(this.previous.get(name)===take)take=take%cue.takes+1;
  this.previous.set(name,take);const id=cue.clip+take,point={x,y,z:cue.elev};
  const b=this.buffers.get(id)??this.buffers.get(cue.clip+'1');
  if(b){this.render(cue,point,b,.86+r*.25);if(!this.buffers.has(id)&&!this.failed.has(id))void this.get(id);return;}
  const when=globalThis.performance.now(),epoch=this.cueEpoch;
  void this.get(id).then(buffer=>{if(buffer&&this.ctx===ctx&&epoch===this.cueEpoch&&globalThis.performance.now()-when<240)this.render(cue,point,buffer,.86+r*.25);});
 }
 update(state:IslandAudioState){
  if(this.disposed||!finite(state.x,state.y)||!Number.isFinite(state.time))return;
  this.state=state;
  if(this.muted||this.paused||!this.ctx||this.ctx.state!=='running'){this.lastRide=!!state.riding;return;}
  const t=state.time;
  if(t+.1<this.lastT){this.updateAt=-Infinity;this.gullAt=t+3;this.creakAt=t+1.6;this.lapAt=t+1;}
  this.lastT=t;if(t<this.updateAt)return;this.updateAt=t+.095;
  const outside=state.outdoors!==false || !!state.onBoat;
  const wet=clamp(state.immersion??0);
  const silent=outside?1:0;
  const terrain=nearestKordaWater(state.x,state.y);
  for(const [name,q,volume,range,offset,base,width] of [
   ['ocean',terrain.ocean,.33,1080,.19,10900,82],['lagoon',terrain.lagoon,.22,665,.56,7400,62],['creek',terrain.creek,.075,265,.79,5400,35],
  ] as const){
   const phase=coastPhase(q.x,q.y);
   const crest=clamp((tideHeight(phase,t-.25)-tideHeight(phase,t))/11,0,1);
   const aim=outside&&q.distance<range?spreadKordaWater(state,name,q,width):undefined;
   this.bed(name,'waves',q,(volume*(.76+crest*.24)+wet*.018)*silent,base*(1-wet*.23),range,offset,1,true,aim);
  }
  const air=kordaAir(state);
  this.bed('wind','wind',null,(.060+.018*Math.sin(t*.62))*air.gain*silent,air.cutoff,1,.27);
  this.foliage(state,outside,t);
  const rpm=state.riding?clamp((state.speed??(state.moving?260:0))/398):0;
  if(state.riding&&!this.lastRide)this.play('motor_start',state.x,state.y);
  this.lastRide=!!state.riding;
  const motorPoint={x:state.x+3,y:state.y+17,z:.15},roll=state.riding?1:0;
  this.bed('idle','motor0',motorPoint,roll*mix(.19,.035,rpm),2800+2000*rpm,315,.12,.92+rpm*.45);
  this.bed('engine','motor1',motorPoint,roll*mix(0,.15,rpm),3500+1700*rpm,320,.31,.72+rpm*.56);
  if(outside){
   const q=terrain.ocean.distance<terrain.lagoon.distance?terrain.ocean:terrain.lagoon;
   if(t>=this.gullAt){
    this.gullAt=t+7.5+3*(.5+.5*Math.sin(t*1.6));
    if(q.distance<565&&!state.onBoat){
     const a=t*.66;
     this.play('gull',q.x+85*Math.cos(a),q.y+68*Math.sin(a));
    }
   }
   let dock:XY=state;let best=Infinity;
   for(const p of docks){const d=projected(p.x-state.x,p.y-state.y);if(d<best){best=d;dock=p;}}
   if(state.onBoat){dock={x:state.x-22,y:state.y+13};best=25;}
   if(best<310&&t>=this.creakAt){this.creakAt=t+3.1+2.7*(.5+.5*Math.sin(t*1.93));this.play('boat',dock.x,dock.y);}
   if(best<228&&t>=this.lapAt){this.lapAt=t+2.7+1.8*(.5+.5*Math.cos(t*2.7));this.play('dock_lap',dock.x+18,dock.y+16);}
  }
  for(const v of this.voices){
   const p=audioProfile(state,v.point,v.cue.range,state.occluders);
   // Smooth direction when the listener walks past a long call or impact.
   this.locate(v,p,v.cue.gain*v.energy,v.cue.low??15800,v.point.z??0,v.cue.reflect);
   v.priority=p.gain*v.cue.gain*v.energy;
  }
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this.resumeToken++;this.abort.abort();
  for(const v of [...this.voices])this.drop(v,true);
  for(const b of this.beds.values()){stop(b.source);unplug(b.nodes);}
  this.beds.clear();unplug(this.bus);this.bus=[];this.buffers.clear();this.loading.clear();this.failed.clear();
  const ctx=this.ctx;this.ctx=undefined;this.master=undefined;this.space=undefined;
  if(ctx&&ctx.state!=='closed')try{void ctx.close().catch(()=>{});}catch{}
 }
}
