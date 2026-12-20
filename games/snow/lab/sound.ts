import recordings from './recordings.json';
import {abs,clamp,cos,hypot,sin} from './math';
import {onTrail,seaDistance} from './coast';
import {swash} from './tide';
import type {World} from './world';

declare global { interface Window {knopikAudio?:Record<string,string>;knopikCredits?:string} }

const takes:Record<string,number>={pop:2,rattle:2,thump:2,boom:1,starter:1,snow:5,sand:3,splash:5,water:3,tool:3,choppy:3,cracky:3,gull:3,ice:3};
type Bed={source:AudioBufferSourceNode;gain:GainNode;pan:StereoPannerNode;filter:BiquadFilterNode};
export class AudioScene {
  constructor(private forestOnly=false){}
  private ctx?:AudioContext;
  private master!:GainNode;
  private space!:GainNode;
  private buffers=new Map<string,AudioBuffer>();
  private pending=new Map<string,()=>void>();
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
    const files=['motor0','motor1','motor2','action1','action2','action3','action4','waves','forest','wind',...Object.entries(takes).flatMap(([name,n])=>Array.from({length:n},(_,i)=>name+(i+1)))];
    for(const id of files){
      if(this.forestOnly&&!/^(pop|rattle|thump|boom|action|snow|forest|wind|tool|cracky|choppy|sand|splash)/.test(id))continue;

      void this.load(ctx,id).catch(err=>console.warn('Sound',id,err));
    }
  }
  private async load(ctx:AudioContext,id:string){
    const res=await fetch(window.knopikAudio?.[id]??recordings[id as keyof typeof recordings]??'./audio/'+id+'.mp3');
    if(!res.ok)throw Error(res.statusText);
    const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
    if(ctx!==this.ctx)return;
    this.buffers.set(id,buffer);
    this.pending.get(id)?.();
    this.pending.delete(id);
    if(!['waves','forest','wind'].includes(id)&&!id.startsWith('motor'))return;
    this.loop(ctx,id,buffer);
    if(id==='motor0'){
      // Continuous tire contact. Filter width follows the surface and slip.
      const grit=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const samples=grit.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(.68+.32*sin(i*.00076));
      this.loop(ctx,'tires',grit);
    }
  }
  private loop(ctx:AudioContext,id:string,buffer:AudioBuffer){
    const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
    source.buffer=buffer;source.loop=true;gain.gain.value=0;
    filter.type='lowpass';filter.frequency.value=12000;filter.Q.value=-3;
    source.connect(filter).connect(pan).connect(gain).connect(this.master);
    source.start(0,Math.random()*buffer.duration);
    this.beds[id]={source,gain,pan,filter};
  }
  play=(id:string,x:number,y:number,volume:number,rate=1,ready?:string)=>{
    if(!this.ctx||this.muted||this.paused||this.voices>28)return;
    if(id==='signal'||id==='horn'){
      const ctx=this.ctx,horn=id==='horn';
      const pan=ctx.createStereoPanner();
      pan.pan.value=clamp((x-this.listenerX)/180,-.9,.9);
      pan.connect(this.master);
      const notes=horn?[146,219,293,440]:[587,880,1175];
      notes.forEach((freq,i)=>{
        const tone=ctx.createOscillator(),gain=ctx.createGain();
        const start=ctx.currentTime+(horn?i*.018:i*.115),end=start+(horn?1.9:.24);
        tone.type=horn?'triangle':'sine';
        tone.frequency.setValueAtTime(freq*rate,start);
        if(horn)tone.frequency.linearRampToValueAtTime(freq*.975,end);
        gain.gain.setValueAtTime(0,start);
        gain.gain.linearRampToValueAtTime(volume*.17/(horn?i+1:1),start+(horn?.18:.009));
        gain.gain.exponentialRampToValueAtTime(.0001,end);
        tone.connect(gain);gain.connect(pan);tone.start(start);tone.stop(end);
      });
      return;
    }
    if(id==='clack'){
      this.play('tool',x,y,volume,1.43);
      this.play('ice',x,y,volume*.41,1.68);return;
    }
    if(id==='swing'){this.play('sand',x,y,volume,1.72);return}
    const n=takes[id]??1;
    let take=1+Math.floor(Math.random()*n);
    if(this.last[id]===take)take=take%n+1;
    this.last[id]=take;
    const key=ready??(id.startsWith('action')?id:id+take);
    const buffer=this.buffers.get(key);
    if(!buffer){
      // A first click both unlocks Web Audio and fires. Replay only fresh cues.
      const started=performance.now();
      if(/^(starter|pop|thump|rattle|boom)/.test(id))this.pending.set(key,()=>{
        if(performance.now()-started<350)this.play(id,x,y,volume,rate,key);
      });
      return;
    }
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
    if(id==='boom'||id==='thump'||id==='pop'||id==='rattle'){
      // Short reflections from opposite sides, with the top end rolled off.
      const echo=ctx.createBufferSource(),tail=ctx.createGain(),low=ctx.createBiquadFilter(),pan=ctx.createStereoPanner();
      echo.buffer=buffer;echo.playbackRate.value=source.playbackRate.value*.92;
      low.frequency.value=id==='boom'?770:1950;
      pan.pan.value=dx<0?.58:-.58;tail.gain.value=volume*.14/(1+distance*.44);
      echo.connect(low).connect(pan).connect(tail).connect(this.master);
      echo.start(ctx.currentTime+(this.forestOnly?.128:.084));
      echo.onended=()=>tail.disconnect();
    }
  };
  close(){
    void this.ctx?.close();this.ctx=undefined;
    this.beds={};this.buffers.clear();this.pending.clear();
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
    const car=w.buggy;
    if(car){
      const boat=w.watch?.stage==='pilot'?w.watch.boat:null;
      const on=!!boat||car.driving,speed=boat?boat.speed/13:clamp(car.speed/260),gas=boat?speed*.55:car.throttle;
      const rpm=clamp(speed*.83+gas*.2);
      const layers=[clamp(1-rpm*2),1-abs(2*rpm-1),clamp(2*rpm-1)];
      for(let i=0;i<3;i++){
        const bed=this.beds['motor'+i];if(!bed)continue;
        const gain=on?Math.sqrt(layers[i])*(.21+gas*.15+speed*.08):0;
        bed.gain.gain.setTargetAtTime(gain,t,.085);
        bed.source.playbackRate.setTargetAtTime(.89+(rpm-i*.5)*.81+gas*.11,t,.09);
        bed.filter.frequency.setTargetAtTime(1900+3600*gas+1500*speed,t,.065);
        bed.pan.pan.setTargetAtTime(-.14*cos(car.yaw),t,.08);
      }
      const tires=this.beds.tires;
      if(tires){
        const road=onTrail(car.x,car.y),skid=clamp(car.slip/60+Number(car.brake)*speed);
        tires.gain.gain.setTargetAtTime(on&&!boat?speed*((road?.085:.19)+skid*.23):0,t,.05);
        tires.filter.frequency.setTargetAtTime((road?730:2600)+skid*2100,t,.045);
        tires.filter.Q.setTargetAtTime(road?skid*5-1:-3,t,.055);
        tires.pan.pan.setTargetAtTime(clamp(car.steer,-.4,.4),t,.12);
      }
    }
    if(w.watch?.lensView){
      const lamp=w.watch;
      set('waves',.32+.061*sin(w.time*1.41),lamp.boat.x*.61,3400+Math.abs(lamp.boat.velocity)*1400);
      set('wind',.17+.045*sin(w.time*1.72),sin(w.time*.61)*.46,4100);
      set('forest',0,0,500);return;
    }
    if(w.room){
      set('waves',w.room.home.tower?.12:.044,0,850);set('wind',w.room.upper?.18:.02,0,900);
      set('forest',0,0,500);return;
    }
    const dist=w.winter?0:-seaDistance(w.x,w.y),close=clamp(1-Math.max(0,dist)/290);
    const breaking=.5+swash(w.x,w.time)/34;
    const side=w.winter?0:clamp((seaDistance(w.x+38,w.y)-seaDistance(w.x-38,w.y))/125,-.7,.7);
    set('waves',w.winter?0:(.014+.44*close)*(.8+.34*breaking),side,1900+close*12100);
    set('wind',w.wind*(w.winter?.37:.081+.36*(w.rescue?.storm??0)),sin(w.time*.71)*.54,3600+6600*w.wind);
    let wood=0,pan=0;
    for(const o of w.nearby(w.x,w.y,135)){
      if((o.kind!=='fir'&&o.kind!=='palm')||abs(o.x-w.x)>130)continue;
      const weight=clamp(1-hypot(o.x-w.x,o.y-w.y)/120);
      wood+=weight;pan+=weight*(o.x-w.x)/86;
    }
    set('forest',clamp(wood*.33)*.32,clamp(pan/(wood+.1),-.8,.8),4800+w.wind*7000);
    this.space.gain.setTargetAtTime(w.winter?.19:.075,t,.3);
    if(!w.winter&&close>.32&&this.clock>this.gullAt){
      this.gullAt=this.clock+13+Math.random()*21;
      this.play('gull',w.x+cos(w.time)*144,w.y-60,.17);
    }
  }
}
