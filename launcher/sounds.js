'use strict';
// A short glass attack, a lower body and a filtered breath. All cues are
// synthesized locally, with no samples to fetch or decode during navigation.
(() => {
  const motifs = {
    focus: [[0, 880, .055, .15], [0, 1320, .085, .045]],
    tap: [[0, 494, .1, .32, 588], [.012, 988, .13, .12]],
    step: [[0, 330, .13, .35, 392], [.018, 660, .16, .15], [.026, 988, .15, .06]],
    open: [[0, 247, .33, .3, 330], [.026, 494, .35, .19], [.082, 740, .42, .12]],
    back: [[0, 587, .16, .16, 494], [.045, 330, .26, .21, 294]],
    on: [[0, 659, .13, .21], [.042, 988, .23, .18]],
    off: [[0, 494, .105, .21], [.038, 370, .14, .17]],
    slide: [[0, 440, .085, .17]],
    error: [[0, 277, .14, .21], [.077, 220, .27, .23]],
    launch: [[0, 165, .36, .34, 247], [.03, 494, .4, .18], [.09, 740, .48, .16], [.132, 988, .5, .11]],
    success: [[0, 494, .36, .24], [.075, 659, .39, .17], [.15, 988, .54, .18]],
    award: [[0, 330, .44, .23], [.047, 659, .54, .18], [.128, 988, .6, .13], [.195, 1318, .68, .06]],
    aura: [[0, 165, .83, .25, 220], [.06, 330, .87, .16], [.18, 494, 1, .18], [.29, 740, 1.1, .1]]
  };
  let context, output, air, enabled=false, amount=.45, rollovers=true, transitions=true;
  let last=-Infinity, lastCue='';
  function wake(){
    if(!enabled)return;
    try{
      if(!context){
        context=new AudioContext();
        output=context.createGain();
        output.gain.value=amount;
        output.connect(context.destination);
        air=context.createBuffer(1,Math.floor(context.sampleRate*.36),context.sampleRate);
        const wave=air.getChannelData(0);
        for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1;
      }
      if(context.state==='suspended')void context.resume().catch(()=>{});
    }catch{context=null;}
  }
  function play(name,position=0,pitch=1){
    if(!enabled||!amount||!context||context.state==='closed'||document.hidden)return;
    if(name==='focus'&&!rollovers)return;
    const now=performance.now();
    if(now-last<(name==='focus'?88:name==='slide'?48:name===lastCue?48:12))return;
    if(name==='focus'&&lastCue!=='focus'&&now-last<240)return;
    last=now;lastCue=name;
    const t=context.currentTime+.006;
    const pan=context.createStereoPanner?.();
    const bus=pan||output;
    if(pan){pan.pan.value=Math.max(-.55,Math.min(.55,position));pan.connect(output);}
    function envelope(source,at,len,amplitude,attack=.006){
      const gain=context.createGain();
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(amplitude,at+attack);
      gain.gain.exponentialRampToValueAtTime(.00005,at+len);
      source.connect(gain);gain.connect(bus);
    }
    const long=['open','back','launch','award','aura','step'].includes(name);
    if(long&&!transitions)name='tap';
    for(const [offset,hz,duration,level,target] of motifs[name]||motifs.tap){
      const start=t+offset,osc=context.createOscillator();
      osc.frequency.setValueAtTime(hz*pitch,start);
      if(target)osc.frequency.exponentialRampToValueAtTime(target*pitch,start+duration*.48);
      envelope(osc,start,duration,level*.48);
      osc.start(start);osc.stop(start+duration+.01);
    }
    if(long&&transitions){
      const breath=context.createBufferSource(),filter=context.createBiquadFilter();
      breath.buffer=air;filter.type='bandpass';filter.Q.value=1.6;
      filter.frequency.setValueAtTime(name==='back'?1450:480,t);
      filter.frequency.exponentialRampToValueAtTime(name==='back'?370:2300,t+.21);
      breath.connect(filter);envelope(filter,t,.32,name==='step'?.046:.092,.035);
      breath.start(t);
    }
  }
  function configure(settings,volume){
    enabled=settings.snd;
    amount=enabled?volume/100:0;
    rollovers=settings.rollover;transitions=settings.transitions;
    if(output)output.gain.setTargetAtTime(amount,context.currentTime,.009);
  }
  for(const event of ['pointerdown','keydown','touchend'])addEventListener(event,wake,{capture:true,passive:true});
  const control=el=>el?.closest?.('button:not(:disabled),input:not(:disabled),a[href]');
  const position=el=>{const box=el.getBoundingClientRect();return ((box.left+box.width*.5)/innerWidth-.5)*.8;};
  document.addEventListener('pointerover',e=>{
    const button=control(e.target);
    if(e.pointerType==='mouse'&&button&&!button.contains(e.relatedTarget))play('focus',position(button));
  });
  document.addEventListener('focusin',e=>{
    const button=control(e.target);
    if(button&&button.matches(':focus-visible'))play('focus',position(button));
  });
  document.addEventListener('click',e=>{
    const b=control(e.target);
    if(!b||b.matches('.tile,.nav,.dots button,#back,#bAura,#aura-close,#bSet,#bAcc,#dClose,#play,#cont,.profile-game,.one-card,[role=switch],input'))return;
    play('tap',position(b));
  },true);
  document.addEventListener('input',e=>{
    if(e.target.type==='range'&&e.target.id!=='fx-volume')play('slide',0,.82+e.target.valueAsNumber/190);
  });
  window.BlueSounds={play,configure,wake};
})();
