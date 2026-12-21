import * as T from 'three'
import {coastShader,surface,level} from '../coast.js'
import {waterDetail,waterGLSL} from '../water-detail.js'
const {min,max,sin}=Math
export function fade(n){n=min(1,max(0,n));return n*n*(3-2*n)}
export function shore(x){
 const u=x-1200
 return 2542+.00119*u*u+.0000000035*u**4+4.4*sin(u*.046)+1.2*sin(u*.15)+max(u,0)*.057
}
export function across(x,z){return (z-shore(x))/Math.sqrt(1+((shore(x+1)-shore(x-1))*.5)**2)}
export function sculpt(x,z,h){

 if(z<2350||x<825||x>1670)return h
 const s=across(x,z)
 const w=fade((Math.hypot(x-1080,z-2460)-22)/26)*fade((x-825)/55)*fade((1670-x)/60)*fade((s+115)/50)*fade((118-s)/58)
 if(!w)return h
 const dune=sin(.22*x+.13*z)*.17+.28*sin(.082*x-.16*z)
 const bed=s>0?-.094*s-.085*max(0,s-9):min(1.25,-s*.083)+max(0,-s-15)*.042+fade((-s-4)/18)*dune
 return h+(bed-h)*w
}
// The mini island's swash model in coast-relative coordinates. Negative
// inland offset keeps its radial branch off along this long curved beach.
export function wave(x,z,t){
 const s=across(x,z)
 return surface(x-1200,s-120,t,level-.095*s)-level
}
export function surf(scene){
 const time={value:0},paws={value:new T.Vector3()},tex=waterDetail()
 const mat=new T.ShaderMaterial({
  uniforms:{time,waterDetail:{value:tex},paws},transparent:true,side:T.DoubleSide,
  vertexShader:`
    uniform float time;
    varying vec3 wp;varying float margin;varying float sea;
    ${coastShader}
    void main(){
      margin=uv.x;
      vec3 p=position;
      sea=swell(vec2(p.x-1200.,margin-120.),time,-1.52-.095*margin)+1.52;
      p.y=sea;
      wp=p;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    uniform float time;uniform vec3 paws;
    varying vec3 wp;varying float margin;varying float sea;
    ${waterGLSL}
    void main(){
      vec2 p=wp.xz;
      float depth=sea+margin*.094;
      vec4 f=facets(p+vec2(.02,time*.29),time*.45);
      vec3 normal=normalize(cross(dFdx(wp),dFdy(wp)));
      if(normal.y<0.)normal=-normal;
      normal=normalize(normal+vec3(f.x,0.,f.y)*.54);
      vec3 eye=waterView(wp),reflection=reflect(-eye,normal);
      float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
      vec3 water=mix(vec3(.23,.89,.73),vec3(.008,.48,.54),smoothstep(.15,1.9,depth+.34*f.w));
      water=mix(water,vec3(.005,.095,.23),smoothstep(1.,6.,depth));
      water=mix(water,vec3(.60,.84,.99),rim*.71);
      float caustic=1.-smoothstep(.015,.081,abs(f.z-.5));
      water+=caustic*.093*(1.-smoothstep(.15,2.,depth));
      float wash=1.-smoothstep(.018,.119,depth+.059*f.x);
      float foam=smoothstep(.22,.48,sea+.18*f.x)*(1.-smoothstep(1.4,3.,depth));
      float ring=length(p-paws.xz);
      float trail=(1.-smoothstep(.3,1.5,ring))*max(0.,sin(18.*ring-8.*time))*paws.y;
      float bubbles=clamp(wash+foam+trail,0.,1.)*(.44+.69*f.z);
      water=mix(water,vec3(.9,1.,1.),min(1.,bubbles));
      water+=sunPath(reflection,normalize(vec3(-.65,.53,.45)),220.)*.93;
      float cut=smoothstep(830.,890.,p.x)*(1.-smoothstep(1600.,1660.,p.x))*(1.-smoothstep(45.,85.,margin));
      gl_FragColor=vec4(water,cut*clamp(.53+depth*.5+bubbles,.3,1.));
      #include <colorspace_fragment>
    }`
 })
 mat.forceSinglePass=true
 const strips=[]
 for(let a=830;a<1660;a+=40){
  const lod=[]
  for(const detail of [true,false]){
   const nx=detail?72:12,nz=detail?80:18
   const geo=new T.PlaneGeometry(1,1,nx,nz)
   const {position,uv}=geo.attributes
   for(let j=0,k=0;j<=nz;j++)for(let i=0;i<=nx;i++,k++){
    const x=a+40*i/nx,s=-9+94*(j/nz)**1.62
    const z=shore(x)+s*Math.sqrt(1+((shore(x+1)-shore(x-1))*.5)**2)
    position.setXYZ(k,x,0,z);uv.setXY(k,s,0)
   }
   const m=new T.Mesh(geo,mat)
   m.visible=false;scene.add(m);lod.push(m)
  }
  strips.push({x:a+20,lod})
 }
 return (pos,t,dog,moving)=>{
  time.value=t;paws.value.set(dog.x,moving?1:0,dog.z)
  for(const {x,lod} of strips){
   const d=Math.hypot(pos.x-x,pos.z-shore(x),pos.y)
   lod[0].visible=d<125;lod[1].visible=d>=125&&pos.y<850
  }
 }
}
