import {coastShader,surface,level} from '../coast.js'
const {min,max,sin,sqrt}=Math
export function fade(n){n=min(1,max(0,n));return n*n*(3-2*n)}
export function shore(x){
 const u=x-1200
 return 2542+.00119*u*u+.0000000035*u**4+4.4*sin(u*.046)+1.2*sin(u*.15)+max(u,0)*.057
}
export const shoreSlope=x=>(shore(x+1)-shore(x-1))*.5
export const across=(x,z)=>(z-shore(x))/sqrt(1+shoreSlope(x)**2)
const coastBed=s=>s>0?-.094*s-.085*max(0,s-9):min(1.25,-s*.083)+max(0,-s-15)*.042
export function sculpt(x,z,h){

 if(z<2350||x<825||x>1670)return h
 const s=across(x,z)
 const w=fade((Math.hypot(x-1080,z-2460)-22)/26)*fade((x-825)/55)*fade((1670-x)/60)*fade((s+115)/50)*fade((118-s)/58)
 if(!w)return h
 const dune=sin(.22*x+.13*z)*.17+.28*sin(.082*x-.16*z)
 const bed=coastBed(s)+fade((-s-4)/18)*dune
 return h+(bed-h)*w
}
// The prototype's run-up is measured around -1.52; the main map's
// mean tide is zero. Its across-shore phase follows this long curved bay.
export function wave(x,z,t,bed=coastBed(across(x,z))){
 return surface(x-1200,across(x,z)-120,t,level+bed)-level
}
// Same swash force and reversal as the prototype, turned along the
// local shoreline normal so the entire crescent drains into the sea.
export function drift(p,dt,t,bed,swimming){
 const y=wave(p.x,p.z,t,bed)
 const rise=(wave(p.x,p.z,t+.04,bed)-y)*25
 const flow=max(-1.25,min(2.1,1.56*y+.62*rise))*(swimming?.58:.88)
 const slope=shoreSlope(p.x),distance=sqrt(1+slope*slope)
 p.x+=dt*flow*slope/distance;p.z-=dt*flow/distance
}
export const southSurfGLSL=`
 ${coastShader}
 float beachLine(float x){
   float u=x-1200.,q=u*u;
   return 2542.+.00119*q+.0000000035*q*q+4.4*sin(u*.046)+1.2*sin(u*.15)+max(u,0.)*.057;
 }
 float beachSlope(float x){return (beachLine(x+1.)-beachLine(x-1.))*.5;}
 float beachMargin(vec2 p){
   float u=beachSlope(p.x);
   return (p.y-beachLine(p.x))*inversesqrt(1.+u*u);
 }
 float beachWave(float x,float s,float t,float bed){
   return swell(vec2(x-1200.,s-120.),t,bed-1.52)+1.52;
 }
 float beachExtent(float x){return smoothstep(830.,890.,x)*(1.-smoothstep(1600.,1660.,x));}
`
