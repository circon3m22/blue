// One surface for buoyancy, wet sand, wave forces and the displaced water mesh.
// Keep these kernels scalar and float-only so the exact same equations run in GLSL.
const IslandWaves=(()=>{
  const {sin,cos,min,max,exp,sqrt,log,floor,asin}=Math
  function smoothstep(a,b,x){
    const u=max(0,min(1,(x-a)/(b-a)))
    return u*u*(3-2*u)
  }
  // Integrate local wavenumber across the two slopes of the southern shelf.
  // k ~= k0/sqrt(1-exp(-k0*h)) matches both limits of w²=g k tanh(k h).
  // h includes a thin moving layer at the waterline. After a breaker
  // collapses, the swash runs up the exposed sand as a connected sheet.
  function integralK(k,h){
    const u=sqrt(1.-exp(-k*h));
    return k*h+2.*log(1.+u);
  }
  function travelPhase(k,s){
    const h=.19+.094*min(9.,max(0.,s));
    const offshore=max(0.,s-9.);
    return (integralK(k,h)-integralK(k,.19))/.094
      +(integralK(k,1.036+.179*offshore)-integralK(k,1.036))/.179;
  }
  // One turn per incident swell, with a slow group modulation. The
  // lateral delay bends the spilling crest around the beach in world space.
  function surfCycle(x,t){
    const u=x-1090.;
    return t*.125+.0056*u+.048*sin(.109*u)+.038*sin(.212*t+.064*u)
      +.012*sin(.47*u+.32*sin(.27*t))+.004*sin(1.43*u);
  }
  // Crest elevations in metres. Only the envelope changes between waves.
  function surfHigh(x,turn,wind){
    const u=x-1090.;
    return .343+.09*wind+.083*sin(1.83*turn+.052*u)+.042*cos(2.59*turn-.19*u)
      +.017*sin(.76*u+turn)+.008*sin(2.62*u);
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
    const peak=offset>0.?high:swashHead(x,turn+min(age,.4),wind);
    const fraction=max(0.,min(1.,(high-bed)/(.16+high)));
    const drained=.4+.6*(.5-sin(asin(1.-2.*fraction)/3.));
    const dry=max(0.,age-drained);
    return smoothstep(-.012,.013,peak-bed)*(1.-smoothstep(0.,3.,dry))*exp(-.59*dry);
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
    const shallow=1.-smoothstep(.15,4.2,depth);
    // Deep-water k = (2*pi/8)^2 / g. Refraction slows the approaching
    // swell. Limit its height by the local breaking index H / h ~ 0.78.
    const phase=travelPhase(.06288,s)+6.2831853*(cycle+.02);
    const secondary=travelPhase(.109,s)+1.034*t-.076*along;
    const packet=.313+.075*cos(secondary-phase)+.043*sin(.243*t+.055*along);
    const incident=packet*(1.+.32*wind)*(1.+.32*shallow);
    const amp=min(incident,.39*depth+.036);
    const front=sin(phase-(.12+.32*shallow)*cos(phase));
    const crest=front+(.09+.155*shallow)*(2.*front*front-1.);
    const chop=(.046+.036*wind)*sin(.61*s+.52*along+2.446*t)+.024*sin(1.09*s-.73*along+3.26*t);
    const wave=amp*crest+chop*(1.-.91*shallow)+.039*shallow;
    const blend=smoothstep(.18,.63,depth);
    return film+(wave-film)*blend;
  }
  // Signed current along the beach normal. A draining sheet can carry a
  // wading character seaward even while the surface is above mean sea level.
  function current(x,s,t,bed,wind){
    const h=beach(x,s,t,bed,wind)
    const dh=(beach(x,s,t+.04,bed,wind)-h)*25
    const bore=dh*3.4
    const swell=1.43*h+.57*dh-.065
    return max(-1.12,min(1.64,bore+(swell-bore)*smoothstep(.15,.85,-bed)))*smoothstep(.018,.28,h-bed)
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
    const h=((1.-.63*shoal)*mainSea+reef*rogue+shoal*surf)*(1.+.34*wind);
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
  return {beach,current,surfCycle,swashHead,sandMoisture,ocean,spring,impulse,travelPhase,coastShader:[integralK,travelPhase,surfCycle,surfHigh,swashHead,sandTrace,sandMoisture,beach,impulse].map(shader).join('\n'),oceanShader:shader(ocean)}
})()
