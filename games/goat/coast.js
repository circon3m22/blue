const {sin,cos,hypot,max,min}=Math
export const level=-1.52
export function height(x,z){
 const island=.16*sin(x*.52)+.18*cos(z*.53)+.055*sin(x+z)+max(0,-z)*.072-max(0,hypot(x*.99,z+4)-14.8)*.72
 const rim=hypot(.84*x,z-8)+1.2*sin(x*.33)+.67*cos(.6*z+.23*x)
 const beach=-.23+.082*sin(.62*x+.47*z)+.058*cos(.72*z)-.135*max(0,rim-10)-.34*max(0,rim-19)-.68*max(0,1-z)
 return max(island,beach)
}
// The phase follows the beach arc. Shortening wavelength and a steep
// leading face turn each incoming train into a shallow sheet of swash.
const sat=a=>max(0,min(1,a))
const smooth=a=>sat(a)**2*(3-2*sat(a))
export function surface(x,z,t,ground=height(x,z)){
 const depth=level-ground,shoal=smooth((2.7-depth)/2.9)
 const radial=hypot(.84*x,z-8)
 const front=z+smooth((z-3)/10)*.84*(radial+8-z)
 const phase=.68*front+1.54*t+.51*sin(.43*x+.34*t)+.18*cos(.73*z-.49*x)-.71*shoal
 const a=sin(phase-.39*cos(phase))
 const train=.82+.17*sin(.59*t+.21*x)+.07*cos(.37*t-.52*z)
 const chop=.139*sin(.9*x-.87*z-2.37*t)+.061*cos(1.7*z-.69*x+3.26*t+sin(.73*x+.47*z))
 const peak=.46*a+.10*(2*a*a-1)
 const swell=train*peak*(1+.4*shoal)+chop*(1-.64*shoal)
 const wash=1.54*t+16.8+.51*sin(.43*x+.34*t)-.54*sin(.33*x)+.025*(front-27)
 const runup=train*(.045+.425*sin(wash+.28*cos(wash)))+.017*sin(2.51*x+t)
 const mix=smooth((1.32-depth)/.99)
 return level+swell+(runup-swell)*mix
}
// Surface velocity near the swash front. Flow reverses as water drains.
export function drift(p,dt,t,bottom,swimming){
 const y=surface(p.x,p.z,t,bottom)
 const rise=(surface(p.x,p.z,t+.04,bottom)-y)*25
 const flow=max(-1.25,min(2.1,1.56*(y-level)+.62*rise))*(swimming?.58:.88)
 const front=p.z>3?hypot(p.x*.84,p.z-8):0
 p.x-=dt*flow*(front>.01?.75*p.x/front:.17)
 p.z-=dt*flow*(front>.01?(p.z-8)/front:1)
}
export const coastShader=`
 float terrain(vec2 q){
   float island=.16*sin(q.x*.52)+.18*cos(q.y*.53)+.055*sin(q.x+q.y)+max(0.,-q.y)*.072
     -max(0.,length(vec2(q.x*.99,q.y+4.))-14.8)*.72;
   float rim=length(vec2(.84*q.x,q.y-8.))+1.2*sin(q.x*.33)+.67*cos(.6*q.y+.23*q.x);
   float beach=-.23+.082*sin(.62*q.x+.47*q.y)+.058*cos(.72*q.y)-.135*max(0.,rim-10.)-.34*max(0.,rim-19.)-.68*max(0.,1.-q.y);
   return max(island,beach);
 }
 float swell(vec2 q,float t,float ground){
   float depth=-1.52-ground,shoal=smoothstep(0.,1.,(2.7-depth)/2.9);
   float radial=length(vec2(.84*q.x,q.y-8.));
   float front=q.y+smoothstep(3.,13.,q.y)*.84*(radial+8.-q.y);
   float phase=.68*front+1.54*t+.51*sin(.43*q.x+.34*t)+.18*cos(.73*q.y-.49*q.x)-.71*shoal;
   float a=sin(phase-.39*cos(phase));
   float train=.82+.17*sin(.59*t+.21*q.x)+.07*cos(.37*t-.52*q.y);
   float chop=.139*sin(.9*q.x-.87*q.y-2.37*t)+.061*cos(1.7*q.y-.69*q.x+3.26*t+sin(.73*q.x+.47*q.y));
   float peak=.46*a+.10*(2.*a*a-1.);
   float wash=1.54*t+16.8+.51*sin(.43*q.x+.34*t)-.54*sin(.33*q.x)+.025*(front-27.);
   float runup=train*(.045+.425*sin(wash+.28*cos(wash)))+.017*sin(2.51*q.x+t);
   return -1.52+mix(train*peak*(1.+.4*shoal)+chop*(1.-.64*shoal),runup,smoothstep(0.,1.,(1.32-depth)/.99));
 }
`
