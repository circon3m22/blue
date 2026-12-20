const {sin,cos,hypot,max,min}=Math
export const level=-1.52
export function height(x,z){
 const island=.16*sin(x*.52)+.18*cos(z*.53)+.055*sin(x+z)+max(0,-z)*.072-max(0,hypot(x*.99,z+4)-14.8)*.72
 const rim=hypot(.84*x,z-8)+1.2*sin(x*.33)+.67*cos(.6*z+.23*x)
 const beach=-.23+.082*sin(.62*x+.47*z)+.058*cos(.72*z)-.135*max(0,rim-10)-.34*max(0,rim-19)-.68*max(0,1-z)
 return max(island,beach)
}
// Short-crested swell and crossing chop. The same phase and shoaling
// function drive the rendered surface, immersion, drift and projectiles.
export function surface(x,z,t,ground=height(x,z)){
 const a=sin(.96*z+.17*x+2.42*t+.58*sin(.63*x+.56*t)+.39*sin(.25*z-.55*x-.82*t))
 const b=sin(.86*x-.71*z-2.03*t)
 const c=cos(1.81*z-.69*x+3.26*t+sin(.73*x+.47*z))
 const scale=min(1,max(.33,.51+(level-ground)*.36))
 return level+scale*(.44*a+.115*(2*a*a-1)+.19*b+.082*c)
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
   float a=sin(.96*q.y+.17*q.x+2.42*t+.58*sin(.63*q.x+.56*t)+.39*sin(.25*q.y-.55*q.x-.82*t));
   float b=sin(.86*q.x-.71*q.y-2.03*t);
   float c=cos(1.81*q.y-.69*q.x+3.26*t+sin(.73*q.x+.47*q.y));
   return -1.52+clamp(.51+(-1.52-ground)*.36,.33,1.)*(.44*a+.115*(2.*a*a-1.)+.19*b+.082*c);
 }
`
