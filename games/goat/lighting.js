import * as T from 'three'

// Shared world-space cloud field and leaf motion. The depth pass follows
// the same displacement as the colour pass, including the cast shadows.
export function lighting(){
 const clock={value:0},paws={value:new T.Vector3()}
 function animate(shader){
   shader.uniforms.seconds=clock
   shader.vertexShader='uniform float seconds; attribute float flex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float phase=seconds*1.53+position.x*.82+position.z*.53;
     float gust=sin(phase)+.42*sin(phase*2.35+seconds*.67);
     transformed+=vec3(.132,.093,.055)*gust*flex;
   `)
 }
 function apply(material,vegetation=false){
   material.customProgramCacheKey=()=>vegetation?'palms':'island'
   material.onBeforeCompile=shader=>{
     if(vegetation)animate(shader)
     shader.uniforms.seconds=clock
     shader.vertexShader='varying vec3 islandPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       islandPoint=(modelMatrix*vec4(transformed,1.)).xyz;
       #include <project_vertex>
     `)
     shader.uniforms.paws=paws
     shader.fragmentShader='uniform vec3 paws; varying vec3 islandPoint; uniform float seconds;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       vec2 p=islandPoint.xz+islandPoint.y*vec2(.91,-.26)-seconds*vec2(.32,.08);
       float cloud=sin(p.x*.62+sin(p.y*.59))+.61*sin(p.y*.81+p.x*.18)+.21*cos(p.y*2.-p.x*1.2);
       float shade=smoothstep(.57,1.58,cloud);
       outgoingLight*=mix(vec3(1.055,1.02,1.),vec3(.63,.78,.94),shade);
       float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
       outgoingLight+=vec3(1.,.72,.35)*rim*.09*smoothstep(.2,.8,diffuseColor.g);
       vec3 delta=islandPoint-paws;
       float contact=exp(-dot(delta.xz,delta.xz)*7.-abs(delta.y)*3.2);
       outgoingLight*=1.-contact*vec3(.5,.53,.42);
       float wash=-1.42+.11*sin(islandPoint.x*1.6+seconds)+.07*sin(islandPoint.z*2.+seconds*1.5);
       float wet=1.-smoothstep(wash,wash+.39,islandPoint.y);
       outgoingLight=mix(outgoingLight,outgoingLight*vec3(.46,.59,.78)+vec3(.016,.043,.08)*rim,wet);
       #include <opaque_fragment>
     `)
   }
   return material
 }
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 depth.onBeforeCompile=animate
 return {clock,apply,depth,paws}
}

// Bake elliptical waterline distances once, independently of screen size.
function reefField(stones){
 const size=512,unit=48/size,data=new Uint8Array(size*size).fill(255)
 for(const {position:p,scale:s} of stones){
   const u=(p.x+24)/unit,v=(p.z+28)/unit
   const span=Math.ceil((Math.max(s.x,s.z)+1.2)/unit)
   for(let j=Math.max(0,Math.floor(v-span));j<Math.min(size,v+span);j++){
     for(let i=Math.max(0,Math.floor(u-span));i<Math.min(size,u+span);i++){
       const r=Math.hypot((i+.5-u)/s.x,(j+.5-v)/s.z)*unit
       const distance=(r-.87)*Math.min(s.x,s.z)
       data[i+j*size]=Math.min(data[i+j*size],Math.max(0,Math.round(distance*215)))
     }
   }
 }
 const tex=new T.DataTexture(data,size,size,T.RedFormat)
 tex.magFilter=tex.minFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}

export function ocean(stones){
 const material=new T.ShaderMaterial({
 uniforms:{t:{value:0},reefs:{value:reefField(stones)}},
 vertexShader:`
 uniform float t;varying vec3 p;
 void main(){
   p=position;
   p.y=-1.52+.095*sin(p.x*1.6+t)+.071*sin(p.z*2.+t*1.5)+.07*sin(p.x*.6+p.z*.8-t*.93);
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:`
 uniform float t;varying vec3 p;uniform sampler2D reefs;
 float wave(vec2 q){
   return .38*sin(q.x*1.7+t+sin(q.y*3.))+.55*sin(q.y*3.5-t*1.6+cos(q.x*.74))+
     .2*sin(q.y*9.+q.x*3.+t*2.)+.07*sin(q.y*19.-q.x*7.+t*3.);
 }
 float terrain(vec2 q){
   return .16*sin(q.x*.52)+.18*cos(q.y*.53)+.055*sin(q.x+q.y)+max(0.,-q.y)*.072
     -max(0.,length(vec2(q.x*.99,q.y+4.))-14.8)*.72;
 }
 void main(){
   vec2 q=p.xz;
   float h=wave(q),depth=max(0.,p.y-terrain(q));
   vec3 N=normalize(vec3(h-wave(q+vec2(.05,0.)),.62,h-wave(q+vec2(0.,.05))));
   vec3 V=isOrthographic?normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])):normalize(cameraPosition-p);
   vec3 R=reflect(-V,N);
   float fresnel=pow(1.-max(0.,dot(N,V)),3.);
   vec3 c=mix(vec3(.09,.76,.55),vec3(.013,.146,.36),smoothstep(.2,8.,depth+.34*h));
   c+=.063*h+vec3(.15,.16,.09)*exp(-depth*1.2);
   c=mix(c,mix(vec3(1.,.53,.32),vec3(.12,.46,.74),smoothstep(0.,.6,R.y)),.09+.68*fresnel);
   float gleam=max(0.,dot(R,normalize(vec3(-.24,.222,-1.))));
   c+=vec3(1.,.77,.35)*(.44*pow(gleam,19.)+1.6*pow(gleam,180.));
   float foam=depth+.14*h-.12*sin(t*2.1+q.x*.9);
   float gap=texture2D(reefs,(q+vec2(24.,28.))/48.).r;
   float breaker=gap-.15*h-.075*sin(4.*t+q.x+q.y);
   c*=mix(vec3(.39,.66,.72),vec3(1.),smoothstep(.0,.62,gap));
   if(breaker<.09||abs(breaker-.26)<.04&&h>.0)c=vec3(.8,.99,.97);
   if(foam<.13||abs(foam-.46)<.046||h>1.02)c=vec3(.85,1.,.92);
   c=mix(c,vec3(1.,.55,.37),smoothstep(29.,95.,isOrthographic?length(q):distance(p,cameraPosition)));
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`})
 return new T.Mesh(new T.PlaneGeometry(240,240,240,240).rotateX(-Math.PI/2),material)
}
