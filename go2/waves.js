// One surface for buoyancy, wet sand, wave forces and the displaced water mesh.
// Keep these kernels scalar and float-only so the exact same equations run in GLSL.
const IslandWaves=(()=>{
  const {sin,cos,min,max,exp,sqrt,floor,asin}=Math
  function smoothstep(a,b,x){
    const u=max(0,min(1,(x-a)/(b-a)))
    return u*u*(3-2*u)
  }
  // Korda's refracted swell. Run the entire wave train on one clock,
  // stretched to ~4.8 s per crest to give the sheet time to drain.
  function tideClock(t){
    return .60*t;
  }
  function incoming(u,tide){
    return 2.19*tide+.20*sin(.195*u+.31*tide)+.24*sin(.118*u-.43*tide);
  }
  function envelope(u,tide){
    return .82+.135*cos(.39*tide-.071*u)+.105*cos(.57*tide+.058*u);
  }
  // At the shoreline (s=0, shoal=1), phase pi/2 is the run-up
  // maximum at 40% of a turn. Low-pass short ripples at the waterline.
  function surfCycle(x,t){
    return .15+(incoming(x-1090.,tideClock(t))+.2465*(sqrt(17.)-2.)+.56)/6.2831853;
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
    const exposed=smoothstep(0.,.024,age-drained);
    return exposed*smoothstep(.004,.016,high-bed)*(1.-smoothstep(0.,3.,dry))*exp(-.59*dry);
  }
  function sandMoisture(x,cycle,bed,wind){
    return max(max(sandTrace(x,cycle,bed,wind,0.),sandTrace(x,cycle,bed,wind,1.)),
      max(sandTrace(x,cycle,bed,wind,2.),sandTrace(x,cycle,bed,wind,3.)));
  }
  function beach(x,s,t,bed,wind){
    const along=x-1090.;
    const depth=max(0.,-bed);
    const cycle=surfCycle(x,t);
    const head=swashHead(x,cycle,wind);
    // The thin tongue follows the beach grade. Above its tip the mesh
    // stays below the terrain, including on steep banks at the river mouth.
    const film=bed+(head-bed)*(.32+.46*smoothstep(0.,.63,depth));
    if(depth<=.18)return film;
    const tide=tideClock(t);
    const shoal=1.-smoothstep(.15,3.8,depth);
    const phase=.2465*(s-2.+sqrt((s-2.)*(s-2.)+13.))+incoming(along,tide)+.56*shoal;
    const group=envelope(along,tide);
    const front=sin(phase-.28*shoal*cos(phase));
    const crest=front+(.16+.13*shoal)*(2.*front*front-1.);
    const crossSea=.113*sin(.235*along+.72*s+2.71*tide)+.046*sin(.81*along+1.23*s+3.72*tide);
    const deep=group*(.376+.146*shoal)*crest+crossSea*(1.-.49*shoal);
    const swash=group*(.035+.333*sin(phase+.24*cos(phase)))+.024*cos(.89*along+tide);
    const swell=(deep+(swash-deep)*smoothstep(-.73,.11,bed))*(1.+.22*wind);
    // Keep a connected film even in the trough of a breaking wave.
    const blend=smoothstep(.18,.59,depth);
    return film+(max(swell,bed+.035)-film)*blend;
  }
  // Signed current along the beach normal. A draining sheet can carry a
  // wading character seaward even while the surface is above mean sea level.
  function current(x,s,t,bed,wind){
    const h=beach(x,s,t,bed,wind)
    const dh=(beach(x,s,t+.04,bed,wind)-h)*25
    const bore=dh*2.7
    const swell=1.43*h+.57*dh+.52*max(0,h-.16)-.065
    if(h-bed<=.018)return 0
    return max(-1.36,min(2.36,bore+(swell-bore)*smoothstep(.15,.85,-bed)))*smoothstep(.018,.28,h-bed)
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
    return h/sqrt(1.+ratio*ratio);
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
  return {beach,current,surfCycle,swashHead,sandMoisture,ocean,spring,impulse,coastShader:[tideClock,incoming,envelope,surfCycle,surfHigh,swashHead,sandTrace,sandMoisture,beach,impulse].map(shader).join('\n'),oceanShader:shader(ocean)}
})()
