// GO2 mixer: existing recordings, no new music. Separate faders and a single
// last-stage soft ceiling. Both winter and island use the same safe gait window.
;(function(global){
  'use strict';
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
  function footstepWindow(duration,slot,length=.48){
    const d=Math.max(0,Number(duration)||0),span=Math.min(d,Math.max(.001,length));
    // Long files store three edits at .5s spacing. A short one-shot must
    // always play from the beginning, never seek beyond its decoded buffer.
    const offset=Math.min(Math.max(0,d-span),.5*(Math.abs(Math.floor(slot)||0)%3));
    return {offset,duration:Math.min(span,d-offset)};
  }
  function interior({keep=false,eyrie=false,cape=false,cedar=false,cove=false,wild=false,house=false,harbour=false}={}){
    return !!(keep||eyrie||cape||cedar||cove||wild||house||harbour);
  }
  // Measured integrated LUFS and true peaks of the repository's original tracks.
  // Small trim only: preserve the artist's dynamic range, don't regenerate audio.
  const trackStats=Object.freeze({
    island:[-17.1,-1.3],'island-b':[-18.1,-2.2],harbour:[-16.1,-1.6],'harbour-b':[-18.5,-2.3],
    mangrove:[-17.1,-8.1],'mangrove-b':[-17.6,-4.2],marsh:[-17.7,-4.7],'marsh-b':[-18.1,-2.8],
    dunes:[-19.2,-5.1],'dunes-b':[-19.6,-6.4],winter:[-15.9,-2.8],'winter-b':[-16.4,-3.7],
    meadow:[-18.7,-4.7],'meadow-b':[-19.1,-5.1],coast:[-19.4,-6.7],'coast-b':[-19.8,-7.8],
    canopy:[-18.7,-9.7],'canopy-b':[-19.2,-7.4],vault:[-17.6,-4.2],'vault-b':[-18.1,-2.8],
    echoes:[-19.5,-2.3],'echoes-b':[-19.9,-6.0],dawn:[-18.7,-4.6],'dawn-b':[-19.2,-7.6],
    battle:[-17.9,-1.1],siege:[-18.0,-4.1],fracture:[-20.2,-3.8],talons:[-19.1,-4.5],voyage:[-18.8,-4.4]
  });
  function musicTrim(name){const v=trackStats[name];if(!v)return 1;return 10**(Math.min(2.5,Math.max(-2.5,-18.5-v[0]),-1.25-v[1])/20)}
  function level(kind){const c=global.Campaign;
    // Campaign is a top-level lexical const in the game, not a window property.
    const prefs=typeof Campaign!=='undefined'?Campaign:c;
    const val=prefs?.[kind+'Level'];return Number.isFinite(val)?clamp(val):1;
  }
  let curve;const masters=new WeakMap();
  function ceilingCurve(){
    if(curve)return curve;
    // -1.5dBFS ceiling leaves headroom for intersample peaks. Linear below
    // knee and continuously compressed near the ceiling; no global loud boost.
    const n=4097,knee=.61,ceiling=.84;curve=new Float32Array(n);
    for(let i=0;i<n;i++){const x=i*2/(n-1)-1,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=knee?a:knee+(ceiling-knee)*Math.tanh((a-knee)/(ceiling-knee)));}
    return curve;
  }
  function connectMaster(ctx,node){
    if(masters.has(node))return;
    if(typeof ctx.createWaveShaper!=='function'){node.connect(ctx.destination);return;}
    const limiter=ctx.createWaveShaper();limiter.curve=ceilingCurve();try{limiter.oversample='2x'}catch{}
    node.connect(limiter).connect(ctx.destination);masters.set(node,limiter);
  }
  function detachMaster(node){const v=masters.get(node);if(v){v.disconnect();masters.delete(node)}}
  const contexts=new Map();
  function setup(ctx){
    let c=contexts.get(ctx);if(c)return c;
    c={destinations:new WeakMap(),faders:[],reverbs:[],room:false};contexts.set(ctx,c);return c;
  }
  function impulse(ctx){
    const n=Math.max(1,Math.floor(ctx.sampleRate*.52)),b=ctx.createBuffer(1,n,ctx.sampleRate),data=b.getChannelData(0);let seed=100849;
    for(let i=Math.floor(ctx.sampleRate*.021);i<n;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      data[i]=(seed/2147483648-1)*Math.exp(-11.8*i/ctx.sampleRate)*.52;
    }
    return b;
  }
  function channel(ctx,dest,kind,withRoom=false){
    const row=setup(ctx);let destMap=row.destinations.get(dest);if(!destMap){destMap=new Map();row.destinations.set(dest,destMap)}
    const key=kind+(withRoom?':room':'');if(destMap.has(key))return destMap.get(key);
    const input=ctx.createGain();input.gain.value=level(kind);input.connect(dest);
    row.faders.push({kind,input});destMap.set(key,input);
    if(withRoom&&typeof ctx.createConvolver==='function'){
      const reverb=ctx.createConvolver(),wet=ctx.createGain(),low=ctx.createBiquadFilter();reverb.buffer=impulse(ctx);low.type='lowpass';low.frequency.value=2900;wet.gain.value=row.room?.085:0;
      input.connect(low).connect(reverb).connect(wet).connect(dest);row.reverbs.push({wet});
    }
    return input;
  }
  function room(ctx,inside){const c=contexts.get(ctx);if(!c||c.room===!!inside)return;c.room=!!inside;
    for(const {wet} of c.reverbs)wet.gain.setTargetAtTime(c.room?.085:0,ctx.currentTime,.11);
  }
  function applyGain(param,value,ctx,seconds=.045){
    const now=ctx.currentTime
    param.cancelScheduledValues(now)
    // A suspended context is the pause menu and the phone lock screen.
    // A target ramp booked at a frozen clock never becomes the new level.
    if(ctx.state==='running')param.setTargetAtTime(value,now,seconds)
    else param.setValueAtTime(value,now)
  }
  function sync(){for(const [ctx,c] of contexts){if(ctx.state==='closed'){contexts.delete(ctx);continue}for(const {kind,input} of c.faders)applyGain(input.gain,level(kind),ctx)}}
  if(typeof addEventListener==='function'){
    addEventListener('go2volume',sync);
    addEventListener('pagehide',e=>{if(!e.persisted){for(const c of contexts.values())for(const {input} of c.faders)input.disconnect();contexts.clear();}});
  }
  global.KordaMix=Object.freeze({footstepWindow,interior,musicTrim,trackStats,ceilingCurve,connectMaster,detachMaster,channel,room,sync,applyGain});
})(globalThis);
