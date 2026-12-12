export type SnowSurface='crust'|'powder'|'wood';

function noise(seed:number){
  let state=seed>>>0;
  return ()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/2147483648-1;
  };
}

function pcm(ctx:AudioContext,seconds:number,paint:(samples:Float32Array,rate:number)=>void){
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
  paint(buffer.getChannelData(0),rate);
  return buffer;
}

export function snowWindLoop(ctx:AudioContext){
  return pcm(ctx,5.4,(samples,rate)=>{
    const white=noise(108089);
    const fade=Math.floor(rate*.22),wave=new Float32Array(samples.length+fade);
    let low=0,mid=0,air=0,surge=1;
    for(let i=0;i<wave.length;i++){
      const n=white(),t=i/rate;
      low+=.0055*(n-low);
      mid+=.023*(n-mid);
      air+=.11*(n-air);
      if(i%128===0)surge=.83+.10*Math.sin(t*2.7)+.07*Math.sin(t*6.8+1.4);
      wave[i]=Math.tanh((3.4*low+1.1*(mid-low)+.40*(air-mid))*surge);
    }
    for(let i=0;i<samples.length;i++){
      const blend=Math.min(1,i/fade);
      samples[i]=i<fade?wave[i]*blend+wave[i+samples.length]*(1-blend):wave[i];
    }
  });
}

export function snowStepClip(ctx:AudioContext,surface:SnowSurface,variant:number){
  const wood=surface==='wood',soft=surface==='powder';
  return pcm(ctx,soft?.26:wood?.17:.21,(samples,rate)=>{
    const white=noise(3019+variant*5407+(wood?121:soft?86:39));
    let low=0,mid=0,grain=0;
    const resonance=wood?99+variant*6:72+variant*4;
    for(let i=0;i<samples.length;i++){
      const t=i/rate,n=white();
      low+=.031*(n-low);
      mid+=(soft?.08:.18)*(n-mid);
      grain+=.12*(Math.abs(n)-grain);
      const a=Math.min(1,t/(soft?.014:.006))*Math.exp(-t*(soft?19:wood?30:23));
      const body=wood
        ? .77*Math.sin(2*Math.PI*resonance*t)*Math.exp(-t*51)+.38*mid
        : low*.81+(mid-low)*(soft?1.09:1.55)*(grain*.65+.64)+(soft?.035:.09)*(n-mid);
      samples[i]=Math.tanh(body*a*1.24);
    }
  });
}

export const SNOW_SLIDE_SOUND_SECONDS=4.2;

export function snowSlideClip(ctx:AudioContext){
  return pcm(ctx,SNOW_SLIDE_SOUND_SECONDS,(samples,rate)=>{
    const white=noise(71751);
    let deep=0,body=0,crust=0,crack=0,scraping=0,impact=0,tail=0,grains=1;
    for(let i=0;i<samples.length;i++){
      const n=white(),t=i/rate;
      deep+=.004*(n-deep);
      body+=.027*(n-body);
      crust+=.15*(n-crust);
      if(i%64===0){
        crack=.29*Math.exp(-((t-.47)**2)/.0038);
        scraping=.57*Math.exp(-((t-1.11)**2)/.35);
        impact=.97*Math.exp(-((t-1.59)**2)/.26);
        tail=Math.max(0,1-t/4.18)**1.5*Math.min(1,Math.max(0,t-.65));
        grains=.85+.15*Math.sin(t*22+1.7*Math.sin(t*8));
      }
      const mix=(crust-body)*(crack*2.9+scraping*.65)*grains
        +(body-deep)*(scraping*.76+impact*.72)
        +deep*(impact*4.6+tail*2.4);
      samples[i]=Math.tanh(mix);
    }
  });
}
