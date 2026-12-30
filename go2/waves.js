// One surface for buoyancy, wet sand, wave forces and the displaced water mesh.
// Keep these kernels scalar and float-only so the exact same equations run in GLSL.
const IslandWaves=(()=>{
  const {sin,cos,min,max,exp,sqrt,floor,asin}=Math
  function smoothstep(a,b,x){
    const u=max(0,min(1,(x-a)/(b-a)))
    return u*u*(3-2*u)
  }
  // Korda's refracted swell. Run the entire wave train on one clock,
  // stretched to ~5.05 s per crest to give the sheet time to drain.
  function tideClock(t){
    return .568*t;
  }
  function incoming(u,tide){
    return 2.19*tide+.20*sin(.195*u+.31*tide)+.24*sin(.118*u-.43*tide);
  }
  function envelope(u,tide){
    return .82+.135*cos(.39*tide-.071*u)+.105*cos(.57*tide+.058*u);
  }
  // Run-up peaks at 40% of a turn. Vary arrival time along the bay.
  function surfCycle(x,t){
    return .15+(incoming(x-1090.,tideClock(t))+1.08334)/6.2831853;
  }
  function surfHigh(x,turn,wind){
    const u=x-1090.;
    const crestTime=(6.2831853*(turn+.25)-1.08334)/2.19;
    return .035+(.368+.072*wind)*envelope(u,crestTime);
  }
  function swashHead(x,cycle,wind){
    const turn=floor(cycle);
    const age=cycle-turn;
    const rise=min(1.,age/.40);
    const fall=max(0.,(age-.40)/.60);
    // Decelerate against gravity up the slope, pause, and drain for
    // longer. Round off the reversal when the next bore meets the return.
    const arc=rise*rise*(3.-2.*rise)-fall*fall*(3.-2.*fall);
    return -.16+(.16+surfHigh(x,turn,wind))*arc;
  }
  // Recover the age of the last inundation by inverting the falling limb.
  // This is independent of frame rate, camera movement and tile visibility.
  function sandTrace(x,cycle,bed,wind,offset){
    const turn=floor(cycle)-offset;
    const high=surfHigh(x,turn,wind);
    const age=cycle-turn;
    const fraction=max(0.,min(1.,(high-bed)/(.16+high)));
    const drained=.4+.6*(.5-sin(asin(1.-2.*fraction)/3.));
    const dry=max(0.,age-drained);
    // Record a new stain only as the film retreats from this elevation.
    // The advancing translucent mesh and terrain interpolate different beds.
    const exposed=smoothstep(0.,.0004,age-drained);
    return exposed*smoothstep(.004,.016,high-bed)*(1.-smoothstep(0.,3.,dry))*exp(-.59*dry);
  }
  function sandMoisture(x,cycle,bed,wind){
    return max(max(sandTrace(x,cycle,bed,wind,0.),sandTrace(x,cycle,bed,wind,1.)),
      max(sandTrace(x,cycle,bed,wind,2.),sandTrace(x,cycle,bed,wind,3.)));
  }
  // Travel time in turns. Integrate inverse shallow-water speed over the
  // sloping shelf, then approach the deep-water wavelength offshore.
  function shorePhase(cycle,s){
    const run=max(0.,s-1.6);
    // The breaking crest reaches the toe before the run-up stops.
    // 1/sqrt(g*h) gives the delay per metre over the sloping bar.
    return cycle-.255+.241*(sqrt(run+1.85)-sqrt(1.85))+.019*run;
  }
  function beach(x,s,t,bed,wind){
    const cycle=surfCycle(x,t);
    const depth=max(0.,-bed);
    const crestTime=shorePhase(cycle,s);
    const head=swashHead(x,cycle+.17*smoothstep(.15,.37,depth),wind);
    // A thinning film on the upslope. The toe stays attached to the bed.
    // A shallow hydraulic jump runs up behind the tip. It collapses on
    // reversal instead of raising the entire wetted beach at once.
    const age=cycle-floor(cycle);
    const run=max(0.,head-bed);
    const front=smoothstep(.02,.16,age)*(1.-smoothstep(.22,.42,age));
    const drain=smoothstep(.4,.68,age)*(1.-smoothstep(.84,1.,age));
    const curl=run*exp(-9.8*run)*1.32*front;
    const film=bed+(head-bed)*(.255+.44*smoothstep(0.,.54,depth)-.105*drain)+curl;
    if(depth<=.16)return film;
    const phase=6.2831853*crestTime;
    const shoal=1.-smoothstep(.48,2.4,depth);
    const u=x-1090.;
    const group=envelope(u,tideClock(t));
    // Steep leading face, rounded spilling crest and a long trailing trough.
    const skew=phase+.39*shoal*(cos(phase)-1.);
    const ridge=cos(skew);
    const shape=ridge+(.12+.1*shoal)*(2.*ridge*ridge-1.);
    const height=group*(.46+.104*wind)*(1.+.26*shoal);
    const limit=.463*depth;
    const amplitude=height*limit/sqrt(height*height+limit*limit);
    const chop=.052*sin(.47*u+.92*s+2.35*t)+.028*cos(.72*u-.53*s-1.67*t);
    const swell=amplitude*shape+chop*(1.-shoal)+.031*shoal;
    // Merge the bore into the film over several metres. Never uncouple
    // the wet edge from the elevation used for buoyancy and wet sand.
    const arrival=smoothstep(.16,.47,depth);
    return film+(swell-film)*arrival;
  }
  function current(x,s,t,bed,wind){
    const h=beach(x,s,t,bed,wind)
    if(h-bed<=.012)return 0
    const rate=(beach(x,s,t+.035,bed,wind)-beach(x,s,t-.035,bed,wind))/.07
    const sheet=rate*3.8
    const drift=h*1.52+rate*.39-.046
    const velocity=sheet+(drift-sheet)*smoothstep(.19,.89,-bed)
    return max(-1.28,min(2.12,velocity))*smoothstep(.012,.19,h-bed)
  }
  // An impulse displaces water in both directions. The slower trailing
  // packet spreads out and loses energy as the circumference grows.
  function impulse(r,age){
    const u=r-4.4*age;
    const v=r-3.1*age;
    const loss=(1.-age/1.6)/sqrt(1.+.38*r);
    return loss*((1.-3.8*u*u)*exp(-2.15*u*u)+.27*sin(5.1*v)*exp(-1.32*v*v));
  }
  // Directional swell trains travel at independent gravity-wave speeds.
  // The shorter cross sea meets the longer swell at the wreck.
  // Local coordinates match Fl/Nf. Both shores share the same tide;
  // the depth gradient reverses the propagation on the fishing side.
  function bayWeight(u,v){
    const town=(1.-smoothstep(80.,108.,max(u,-u)))*smoothstep(-18.,-7.,v)*(1.-smoothstep(16.,32.,v));
    const village=smoothstep(-114.,-89.,u)*(1.-smoothstep(-46.,-17.,u))*smoothstep(42.,60.,v)*(1.-smoothstep(80.,99.,v));
    return max(town,village);
  }
  function bayCycle(u,v,t){
    return t*.185+.008*u+.061*sin(.23*u+.42*t)+.18*smoothstep(27.,48.,v);
  }
  function bayHead(turn,wind){
    const age=turn-floor(turn);
    const high=.29+.06*sin(floor(turn)*1.78)+.054*wind;
    return -.115+(.115+high)*(smoothstep(0.,.38,age)-smoothstep(.38,1.,age));
  }
  function ocean(x,z,t,b,bed,wind){
    const dx=x-1476.666667;
    const dz=z-2602.666667;
    const shoal=1.-smoothstep(1.,14.,b);
    const reef=1.-smoothstep(34.,77.,sqrt(dx*dx+dz*dz));
    const a=.298*dx+.242*dz+1.9407*t;
    const c=-.196*dx+.536*dz+2.366*t;
    const pulse=.5+.5*cos(.097*dx-.033*dz+.172*t);
    const mainSea=(.217+.085*pulse)*sin(a)-.036*cos(2.*a)+.107*sin(c)+.047*sin(1.13*dx-.51*dz+3.487*t);
    const peak=.215*dx+.512*dz+2.334*t+.21*sin(.12*dx-.37*t);
    const crossSea=.66*dx-.21*dz-2.607*t;
    const rogue=(.49+.32*pulse)*sin(peak-.33*cos(peak))-.126*cos(2.*peak)+.235*sin(crossSea);
    const rush=.86*b+.112*dx+.083*dz+1.87*t+.37*sin(.19*dx-.074*dz);
    const surf=.35*cos(rush)+.104*cos(2.*rush);
    const fetch=smoothstep(.22,1.65,wind)*(1.-shoal);
    const swell=.43*sin(.115*dx+.194*dz+1.49*t)+.18*sin(.247*dx-.136*dz+1.71*t);
    const h=((1.-.63*shoal)*mainSea+reef*rogue+shoal*surf+fetch*swell)*(1.+.34*wind);
    const limit=.19+.39*max(0.,-bed);
    const ratio=h/limit;
    const openSea=h/sqrt(1.+ratio*ratio);
    if(x<1290.||x>1570.||z<2180.||z>2410.)return openSea;
    const u=(2.*(x-1423.33333)-(z-2262.66667))*.4472135955;
    const v=((x-1423.33333)+2.*(z-2262.66667))*.4472135955;
    const weight=bayWeight(u,v);
    if(weight<=0.)return openSea;
    const turn=bayCycle(u,v,t);
    const depth=max(0.,-bed);
    const film=bed+(bayHead(turn,wind)-bed)*(.43+.48*smoothstep(.04,.52,depth));
    const phase=6.2831853*(turn-.38+.104*b);
    const crest=cos(phase+.31*(cos(phase)-1.));
    const inletSwell=(.21+.047*wind)*(crest+.23*(2.*crest*crest-1.));
    const nearSea=film+(max(bed+.03,inletSwell)-film)*smoothstep(.15,.64,depth);
    return openSea+(nearSea-openSea)*weight;

  }
  function shader(fn){
    return fn.toString().replace(/^function (\w+)\(([^)]*)\)/,(_,name,args)=>
      'float '+name+'('+args.split(',').map(a=>'float '+a).join(',')+')')
      .replace(/\bconst /g,'float ')
  }
  // Exact damped spring step for one degree of freedom of a floating hull.
  function spring(){
    let x,v=0
    return (target,dt,rate)=>{
      if(x===undefined||dt>.35){x=target;v=0;return x}
      const d=x-target,e=exp(-rate*dt),k=(v+rate*d)*dt
      x=target+(d+k)*e
      v=(v-rate*k)*e
      return x
    }
  }
  return {beach,current,surfCycle,swashHead,sandMoisture,ocean,spring,impulse,bayShader:[bayWeight,bayCycle,bayHead].map(shader).join('\n'),coastShader:[bayWeight,bayCycle,bayHead,tideClock,incoming,envelope,surfCycle,surfHigh,swashHead,sandTrace,sandMoisture,shorePhase,beach,impulse].map(shader).join('\n'),oceanShader:[bayWeight,bayCycle,bayHead,ocean].map(shader).join('\n')}
})()
