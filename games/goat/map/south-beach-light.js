import * as T from 'three'
import {beachWalkFog} from './south-beach-reach.js'

// The mini-island sunset rig. It is installed only while walking on the
// southern beach; the island's flight lighting and sky stay untouched.
export function beachLight(scene,hemi,sun){
 const sky=new T.Mesh(new T.SphereGeometry(120,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}`,
fragmentShader:`varying vec3 v;
void main(){
 vec3 n=normalize(v);
 // Sunset bands with the edge of the disc cut by low haze.
 float h=clamp(n.y,0.,1.);
 float band=mix(h,floor(h*68.)/68.,.66);
 vec3 c=mix(vec3(1.,.48,.204),vec3(.86,.201,.233),smoothstep(.0,.21,band));
 c=mix(c,vec3(.185,.104,.38),smoothstep(.18,.48,band));
 c=mix(c,vec3(.035,.154,.369),smoothstep(.42,.85,band));
 vec3 sun=normalize(vec3(-.32,.095,1.));
 float d=distance(n,sun);
 float halo=exp(-d*6.);
 c+=vec3(.69,.325,.075)*halo;
 vec2 q=n.xz/max(.015,h+.019);
 float cloud=sin(q.x*.62+sin(q.y))+cos(q.y*.91+q.x*.45)+.45*sin(q.y*2.+q.x*1.72);
 float veil=smoothstep(.014,.092,h)*(1.-smoothstep(.23,.44,h));
 c=mix(c,vec3(.453,.165,.265)+halo*vec3(.5,.3,.2),smoothstep(1.05,1.18,cloud)*veil*.62);
 float bars=smoothstep(.039,.041,h)-smoothstep(.044,.046,h)
   +smoothstep(.056,.057,h)-smoothstep(.059,.060,h);
 c=mix(c,mix(vec3(1.,.59,.18),vec3(1.,1.,.684),smoothstep(.02,.117,h)),
       (1.-smoothstep(.068,.070,d))*(1.-bars));
 gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}))
 sky.frustumCulled=false;sky.renderOrder=-50;sky.visible=false;scene.add(sky)
 let current=false
 return (active,overhead,photo,port=false)=>{
  if(current!==active){
   current=active;sky.visible=active
   hemi.color.setHex(active?0xbde9ff:0xfffcf4)
   hemi.groundColor.setHex(active?0xff99a1:0xb7d4ee)
   hemi.intensity=active?1.62:1.76
   sun.color.setHex(active?0xffde9d:0xffefd7);sun.intensity=active?2.94:2.1
   scene.fog.color.setHex(active?0xffbda2:0xc9e7e9)
  }
  if(active)scene.fog.density=beachWalkFog(overhead,photo,port)
 }
}
