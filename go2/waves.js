// One surface for buoyancy, wet sand, wave forces and the displaced water mesh.
// Keep these kernels scalar and float-only so the exact same equations run in GLSL.
const IslandWaves=(()=>{
  const {sin,cos,min,max,exp,sqrt,log}=Math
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
  function beach(x,s,t,bed,wind){
    const along=x-1090.;
    const depth=max(0.,-bed);
    const shallow=1.-smoothstep(.15,3.8,depth);
    const phase=travelPhase(.324,s)+sqrt(9.81*.324)*t+.051*along+.26*sin(.14*along);
    const secondary=travelPhase(.492,s)+sqrt(9.81*.492)*t-.149*along;
    const packet=.34+.091*cos(secondary-phase)+.046*sin(.291*t+.062*along);
    const incident=packet*(1.+.38*wind)*(1.+.33*shallow);
    const breaking=1.-smoothstep(.62,.94,depth*.39/max(.08,incident));
    const amp=min(incident,.39*depth+.072);
    const front=sin(phase-(.12+.32*shallow)*cos(phase));
    const crest=front+(.095+.156*shallow)*(2.*front*front-1.);
    const chop=(.06+.052*wind)*sin(.61*s+.52*along+2.804*t)+.034*sin(1.09*s-.73*along+3.588*t);
    // A bore runs up the beach, stalls, then drains back against the next
    // wave. Roll off the oscillatory part before the bed becomes exposed.
    const arrival=sqrt(9.81*.324)*t+.051*along+.26*sin(.14*along)+1.08;
    const runup=(.255+.17*packet+.034*wind)*sin(arrival-.29*cos(arrival));
    const drainage=.058*sin(arrival-.49*max(0.,s)-.85);
    const sheet=.083+runup+drainage+.026*sin(secondary);
    const wash=1.-smoothstep(.0,.48,depth);
    return (amp*crest+chop*(1.-.84*shallow))*(1.-wash)
      +wash*sheet+.041*breaking*shallow;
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
  return {beach,ocean,spring,impulse,travelPhase,coastShader:[integralK,travelPhase,beach,impulse].map(shader).join('\n'),oceanShader:shader(ocean)}
})()
