import {abs,clamp,cos,hypot,sin} from './math';
import {shore,swash} from './tide';
import type {World} from './world';

declare global { interface Window {knopikAudio?:Record<string,string>;knopikCredits?:string} }

const takes:Record<string,number>={snow:5,sand:3,splash:5,water:3,tool:3,choppy:3,cracky:3,gull:3,ice:3};
type Bed={gain:GainNode;pan:StereoPannerNode;filter:BiquadFilterNode};
export class AudioScene {
  constructor(private forestOnly=false){}
  private ctx?:AudioContext;
  private master!:GainNode;
  private space!:GainNode;
  private buffers=new Map<string,AudioBuffer>();
  private beds:Record<string,Bed>={};
  private last:Record<string,number>={};
  private listenerX=0;private listenerY=0;
  private gullAt=6;
  private updateAt=0;
  private clock=0;
  private voices=0;
  muted=false;
  paused=false;
  private volume(){
    if(!this.ctx)return;
    this.master.gain.setTargetAtTime(this.paused||this.muted?0:.85,this.ctx.currentTime,.065);
  }
  mute(on:boolean){this.muted=on;this.volume()}
  pause(on:boolean){this.paused=on;this.volume()}
  start(){
    if(this.muted)return;
    if(this.ctx){if(this.ctx.state!=='running')void this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext({latencyHint:'interactive'});
    void ctx.resume();
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-12;limiter.ratio.value=5;limiter.knee.value=9;limiter.release.value=.14;
    this.master=ctx.createGain();this.master.connect(limiter).connect(ctx.destination);this.volume();
    // Two decorrelated early-reflection tails. Only point sources send here.
    const reverb=ctx.createConvolver();
    const impulse=ctx.createBuffer(2,Math.floor(ctx.sampleRate*.65),ctx.sampleRate);
    for(let i=0;i<2;i++){
      const channel=impulse.getChannelData(i);
      for(let j=0;j<channel.length;j++){
        const s=j/ctx.sampleRate;
        if(s>.024)channel[j]=(Math.random()*2-1)*Math.exp(-s*9);
      }
    }
    reverb.buffer=impulse;
    this.space=ctx.createGain();this.space.gain.value=.1;
    this.space.connect(reverb).connect(this.master);
    const files=['waves','forest','wind',...Object.entries(takes).flatMap(([name,n])=>Array.from({length:n},(_,i)=>name+(i+1)))];
    for(const id of files){
      if(this.forestOnly&&!/^(snow|forest|wind|tool|cracky|choppy|sand)/.test(id))continue;

      void this.load(ctx,id).catch(err=>console.warn('Sound',id,err));
    }
  }
  private async load(ctx:AudioContext,id:string){
    const res=await fetch(window.knopikAudio?.[id]??'./audio/'+id+'.mp3');
    if(!res.ok)throw Error(res.statusText);
    const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
    if(ctx!==this.ctx)return;
    this.buffers.set(id,buffer);
    if(!['waves','forest','wind'].includes(id))return;
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
    source.buffer=buffer;source.loop=true;gain.gain.value=0;
    filter.type='lowpass';filter.frequency.value=12000;filter.Q.value=-3;
    source.connect(filter).connect(pan).connect(gain).connect(this.master);
    source.start(0,Math.random()*buffer.duration);
    this.beds[id]={gain,pan,filter};
  }
  play=(id:string,x:number,y:number,volume:number,rate=1)=>{
    if(!this.ctx||this.muted||this.paused||this.voices>28)return;
    if(id==='boom'){
      this.play('cracky',x,y,volume*1.1,.36);
      this.play('tool',x,y,volume*.87,.48);
      this.play('choppy',x,y,volume*.83,.29);
      this.play('snow',x,y,volume*.62,.36);return;
    }
    if(id==='rattle'){
      this.play('cracky',x,y,volume*1.04,1.76);
      this.play('tool',x,y,volume*.52,.91);return;
    }
    if(id==='thump'){
      this.play('choppy',x,y,volume*1.25,.42);
      this.play('cracky',x,y,volume*1.3,.73);
      this.play('sand',x,y,volume*.65,.62);return;
    }
    if(id==='clack'){
      this.play('tool',x,y,volume,1.43);
      this.play('ice',x,y,volume*.41,1.68);return;
    }
    if(id==='pop'){
      this.play('cracky',x,y,volume*1.35,1.34);
      this.play('choppy',x,y,volume,.57);return;
    }
    if(id==='swing'){this.play('sand',x,y,volume,1.72);return}
    const n=takes[id];
    let take=1+Math.floor(Math.random()*n);
    if(this.last[id]===take)take=take%n+1;
    this.last[id]=take;
    const buffer=this.buffers.get(id+take);
    if(!buffer)return;
    const ctx=this.ctx,source=ctx.createBufferSource(),p=ctx.createPanner(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    const dx=(x-this.listenerX)/45,dy=(y-this.listenerY)/32,distance=hypot(dx,dy);
    source.buffer=buffer;
    source.playbackRate.value=rate*(.94+.13*Math.random());
    p.panningModel='HRTF';
    p.distanceModel='inverse';p.refDistance=1.35;p.rolloffFactor=.67;
    p.positionX.value=dx;p.positionY.value=id==='gull'?2:0;p.positionZ.value=dy-.83;
    filter.type='lowpass';filter.frequency.value=15000/(1+distance*.26);filter.Q.value=-3;
    gain.gain.value=volume*(.9+.13*Math.random());
    source.connect(filter).connect(p).connect(gain);
    gain.connect(this.master);gain.connect(this.space);
    this.voices++;
    source.onended=()=>{this.voices--;gain.disconnect()};
    source.start();
  };
  close(){
    void this.ctx?.close();this.ctx=undefined;
    this.beds={};this.buffers.clear();
  }
  forest(wind:number,cover:number,inside:boolean,underwater:number,playing:boolean){
    if(playing===this.paused)this.pause(!playing);
    if(!this.ctx||!playing||this.muted)return;
    const time=this.ctx.currentTime;
    const shelter=inside?.16:1-.49*cover,open=shelter*(1-underwater*.9);
    this.space.gain.setTargetAtTime(inside?.05:.18,time,.25);
    for(const id of ['forest','wind']){
      const bed=this.beds[id];if(!bed)continue;
      const gust=id==='wind';
      bed.gain.gain.setTargetAtTime(gust?wind*.38*open:(.14+cover*.23)*open,time,.42);
      bed.filter.frequency.setTargetAtTime(560+open*(6200+wind*4800),time,.32);
      bed.pan.pan.setTargetAtTime(gust?.43*sin(time*.45):-.18*cos(time*.33),time,.35);
    }
  }
  tick(w:World,dt:number){
    const ctx=this.ctx;
    if(!ctx||this.muted||this.paused)return;
    this.listenerX=w.x;this.listenerY=w.y;
    this.clock+=dt;
    if(this.clock<this.updateAt)return;
    this.updateAt=this.clock+.052;
    const t=ctx.currentTime;
    const set=(name:string,volume:number,pan:number,cutoff:number)=>{
      const bed=this.beds[name];if(!bed)return;
      bed.gain.gain.setTargetAtTime(volume,t,.37);
      bed.pan.pan.setTargetAtTime(pan,t,.18);
      bed.filter.frequency.setTargetAtTime(cutoff,t,.24);
    };
    const dist=shore(w.x)-w.y,close=clamp(1-Math.max(0,dist)/290);
    const breaking=.5+swash(w.x,w.time)/34;
    const side=clamp((shore(w.x-38)-shore(w.x+38))/125,-.7,.7);
    set('waves',w.winter?0:(.07+.38*close)*(.8+.34*breaking),side,1900+close*12100);
    set('wind',w.wind*(w.winter?.37:.081),sin(w.time*.71)*.54,3600+6600*w.wind);
    let wood=0,pan=0;
    if(w.winter)for(const o of w.objects){
      if(o.kind!=='fir'||abs(o.x-w.x)>130)continue;
      const weight=clamp(1-hypot(o.x-w.x,o.y-w.y)/120);
      wood+=weight;pan+=weight*(o.x-w.x)/86;
    }
    set('forest',clamp(wood*.33)*.32,clamp(pan/(wood+.1),-.8,.8),4800+w.wind*7000);
    this.space.gain.setTargetAtTime(w.winter?.19:.075,t,.3);
    if(!w.winter&&this.clock>this.gullAt){
      this.gullAt=this.clock+13+Math.random()*21;
      this.play('gull',w.x+cos(w.time)*144,w.y-60,.17);
    }
  }
}
