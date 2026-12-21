import {waterDetail,waterGLSL} from './water-detail.js'
import * as T from 'three'
import {snowRandom} from '../snow/src/snow-random'

// A repeating field of short wind strokes, rime, and crystals. Paint into
// texels once, so fine marks do not crawl over the world when the camera moves.
let atlas
function frostAtlas(){
 if(atlas)return atlas
 const n=512,rand=snowRandom(67211),data=new Uint8Array(n*n*4)
 const index=(x,y)=>4*((x&511)+n*(y&511))
 const {sin,cos,PI,floor}=Math
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=index(x,y),u=x*PI/256,v=y*PI/256
   const warp=v+.051*sin(5*u+v)+.094*cos(3*u-v)
   const ridge=sin(9*warp+u*2)+.55*cos(21*warp+5*u)+.33*sin(39*warp+8*u)
   const bank=sin(u*3+v*5)+cos(v*9-u*4)+.74*sin(17*u+19*v)+.53*cos(33*v-41*u)
   data[k]=125+floor(ridge*2)*16+floor(bank*1.35)*5
   data[k+1]=125+floor(bank*1.45)*18
   data[k+2]=128;data[k+3]=0
 }
 function dash(x,y,len,light){
   for(let j=0;j<len;j++){
     const off=index(x+j,y-Math.floor(j*.23))
     data[off+2]=light
   }
 }
 for(let i=0;i<630;i++){
   const x=floor(rand()*n),y=floor(rand()*n),span=2+floor(rand()**3*16)
   for(let j=0;j<3+span*.43;j++){
     const a=x+floor(rand()*span),b=y+floor(rand()*span*.57)
     const w=1+floor(rand()*span*.42)
     dash(a,b,w,39+rand()*55)
     dash(a+1,b+1,w,177+rand()*73)
   }
 }
 for(let i=0;i<460;i++){
   const x=floor(rand()*n),y=floor(rand()*n)
   data[index(x,y)+3]=255
   if(i%6===0)for(const d of [-1,1]){
     data[index(x+d,y)+3]=126
     data[index(x,y+d)+3]=148
   }
 }
 atlas=new T.DataTexture(data,n,n)
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping
 atlas.magFilter=T.NearestFilter;atlas.minFilter=T.LinearMipmapLinearFilter
 atlas.generateMipmaps=true;atlas.needsUpdate=true
 return atlas
}

// Dark fissures with a white sunward lip, silt clouds and gas bubbles sit at
// different depths. Generate once and sample in each plate's original frame.
let inclusions
function trappedAir(){
 if(inclusions)return inclusions
 const N=512,data=new Uint8Array(N*N*4),rand=snowRandom(39937)
 const {sin,cos,hypot,floor,abs,max,PI}=Math
 function pixel(x,y,k,value){
   const i=((floor(x)&511)+(floor(y)&511)*N)*4+k
   data[i]=max(data[i],value)
 }
 function hair(x,y,angle,n,strength){
   for(let j=0;j<n;j++){
     const a=angle+(rand()-.5)*1.24,len=4+rand()*20
     for(let i=0;i<len;i+=.55){
       const X=x+cos(a)*i,Y=y+sin(a)*i
       pixel(X,Y,0,strength*(1-j/n))
       pixel(X,Y+1,1,strength*.76*(1-j/n))
     }
     if(n>=6&&rand()<.25)hair(x,y,a+rand()*2.2-1.1,3,strength*.62)
     x+=cos(a)*len;y+=sin(a)*len
   }
 }
 for(let i=0;i<34;i++)hair(rand()*N,rand()*N,rand()*PI*2,5+floor(rand()*13),rand()*117+119)
 for(let i=0;i<139;i++){
   const X=rand()*N,Y=rand()*N
   for(let j=0;j<7;j++){
     const x=X+rand()*17,y=Y+rand()*18,r=1+rand()**3*2.7
     for(let b=-4;b<=4;b++)for(let a=-4;a<=4;a++){
       const d=hypot(a,b)
       if(d<r)pixel(x+a,y+b,2,abs(d-r)<.93&&b<=0?239:77)
     }
   }
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const a=x*PI/256,b=y*PI/256
   const warp=.19*cos(a*3+sin(b*5))+.095*sin(11*b+4*a)
   const f=sin(5*a+2*b+warp*8)+cos(7*b-2*a+warp)+.68*sin(11*a+11*b+warp*7)+.41*sin(37*b+28*a+warp*25)
   pixel(x,y,3,Math.min(255,128+f*57))
 }
 inclusions=new T.DataTexture(data,N,N)
 inclusions.wrapS=inclusions.wrapT=T.RepeatWrapping
 inclusions.magFilter=T.LinearFilter;inclusions.minFilter=T.LinearMipmapLinearFilter
 inclusions.generateMipmaps=true;inclusions.needsUpdate=true
 return inclusions
}

// The dynamic contact shadow uses the actual surface under the paws and
// disappears when swimming, airborne or buried in a drift.
export function frostMaterial(e,plate=false){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:plate?T.DoubleSide:T.FrontSide,flatShading:plate})
 const foot={value:new T.Vector4()},clock={value:0}
 mat.customProgramCacheKey=()=>plate?'alpine-floe':'alpine-snow'
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{foot,waterDetail:{value:waterDetail()},iceSkin:{value:trappedAir()},frost:{value:frostAtlas()},clock})
   shader.vertexShader='attribute float iceWeight; varying float frozen; varying vec3 terrainPoint; varying vec2 grain;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     frozen=iceWeight;
     terrainPoint=(modelMatrix*vec4(position,1.)).xyz;
     grain=${plate?'uv':'terrainPoint.xz'};
   `)
   shader.fragmentShader=waterGLSL+'uniform sampler2D iceSkin; varying float frozen; varying vec3 terrainPoint; varying vec2 grain; uniform vec4 foot; uniform float clock; uniform sampler2D frost;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec4 frostTex=texture2D(frost,grain/16.);
     float lee=frostTex.r-.5;
     float dents=frostTex.b-.5;
     float bank=frostTex.g-.5;
     float crystal=frostTex.a;
     float pulse=sin(clock*1.63+floor(grain.x*32.)*.92+floor(grain.y*32.)*.43);
     vec3 cold=vec3(.39,.60,.92);
     float drift=lee*.37+bank*.18+dents*.49;
     outgoingLight*=1.+drift*vec3(1.,.79,.52);
     outgoingLight+=cold*max(0.,lee)*.18;
     if(frozen>.002){
       vec2 iceUV=grain/13.;
       vec4 thin=texture2D(iceSkin,iceUV);
       vec2 flow=terrainPoint.xz-vec2(.28*clock,.04*sin(1.3*clock));
       vec4 stream=facets(flow,clock*.35);
       float under=stream.b+.21*stream.y;
       vec3 view=waterView(terrainPoint);
       vec3 iceNormal=normalize(vec3((lee+.2*bank)*.13,1.,bank*.18));
       float rim=1.-clamp(dot(iceNormal,view),0.,1.);
       vec4 depthLayer=texture2D(iceSkin,mat2(.52,-.26,.26,.52)*iceUV+.12);
       float rime=smoothstep(.58,.93,thin.a*.71+.31*depthLayer.a+.44*bank+.12*dents);
       float sunStrip=smoothstep(.75,.99,sin(grain.y*2.7+grain.x*1.22+lee*.9+depthLayer.a))*depthLayer.a;
       vec3 glass=outgoingLight*vec3(.39,.73,.96)*(.44+.26*under+.20*thin.a+.49*depthLayer.a);
       glass+=vec3(.052,.093,.132)*sunStrip*(.57+bank);
       glass=mix(glass,vec3(.62,.8,.99),(.05+.76*rim*rim)*(1.-.7*rime));
       glass+=vec3(.41,.57,.65)*sunPath(reflect(-view,iceNormal),normalize(vec3(-.11,.63,-.77)),185.)*(.45+.56*thin.a);
       glass+=vec3(.006,.041,.046)*stream.a*(1.-thin.a);
       glass+=vec3(.22,.27,.25)*(thin.b+.25*depthLayer.b);
       glass+=vec3(.05,.12,.17)*(depthLayer.g-depthLayer.r);
       glass*=1.-thin.r*.62;
       glass+=vec3(.48,.62,.68)*thin.g;
       glass=mix(glass,vec3(.87,.971,1.)*outgoingLight.b*(1.+dents*.43),rime*.77);
       outgoingLight=mix(outgoingLight,glass,frozen);
     }
     // Four-point pinpricks of sunlight on the larger crystals.
     outgoingLight+=vec3(1.,.985,.88)*sparkle(grain,clock)*smoothstep(.27,.79,outgoingLight.b);
     float glimmer=smoothstep(.86,1.,pulse);
     outgoingLight+=crystal*(.12+1.12*glimmer)*vec3(1.,.94,.76);
     vec3 rel=terrainPoint-foot.xyz;
     float occlusion=(1.-smoothstep(.0,.32,dot(rel.xz,rel.xz)))*(1.-smoothstep(.11,.41,abs(rel.y)));
     outgoingLight*=1.-vec3(.57,.48,.32)*occlusion*foot.w;
     #include <opaque_fragment>
   `)
 }
 mat.onBeforeRender=()=>{
   clock.value=e.time
   const {x,y}=e.player
   foot.value.set(x/36,mat.contactY,y/36,e.riverRun?.swimming||e.inside?0:Math.max(0,1-e.jumpLift/32-e.sink/25))
 }
 return mat
}

// Layer seams follow the rock, including during the orbit camera pass.
// A single piece of granite keeps the same grain across all its facets.
export function granite(){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
 mat.onBeforeCompile=shader=>{
   shader.uniforms.frost={value:frostAtlas()}
   shader.vertexShader='varying vec3 vein;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vein=position;
   `)
   shader.fragmentShader='varying vec3 vein; uniform sampler2D frost;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 st=vein.xz+vec2(.55,1.8)*vein.y;
     vec3 stone=texture2D(frost,st*.28).rgb-.5;
     float height=vein.y+.17*vein.x-.114*vein.z+.146*stone.x+.065*stone.y;
     float seam=fract(height*3.9);
     float layer=step(.79,seam)*smoothstep(-.25,.04,stone.y);
     float quartz=step(.93,seam)*smoothstep(.0,.24,stone.x);
     float exposed=1.-smoothstep(.35,.76,diffuseColor.b);
     float facet=vein.x+.61*vein.z-.21*height+.35*stone.r+.12*stone.g;
     float joint=1.-smoothstep(.01,.058,abs(fract(facet*1.75)-.5));
     float strata=floor((sin(height*6.7)+cos(height*13.4+stone.g))*2.)*.064;
     outgoingLight*=1.+.42*stone.z+exposed*(stone.x*.46-layer*.39+strata-joint*.42);
     outgoingLight+=vec3(.16,.095,.044)*step(.19,stone.y)*smoothstep(.07,.24,stone.x)*exposed;
     outgoingLight+=vec3(.042,.056,.091)*step(.71,seam)*(1.-layer)*exposed;
     outgoingLight+=vec3(.18,.22,.26)*quartz*exposed;
     #include <opaque_fragment>
   `)
 }
 return mat
}

export function woodland(){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
 mat.onBeforeCompile=shader=>{
   shader.uniforms.frost={value:frostAtlas()}
   shader.vertexShader='varying vec3 twig;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     twig=position;
   `)
   shader.fragmentShader='varying vec3 twig; uniform sampler2D frost;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 dust=texture2D(frost,(twig.xz+twig.y*vec2(.24,1.12))*.18).rgb-.5;
     float height=smoothstep(.04,4.7,twig.y);
     float snowy=smoothstep(.49,.8,diffuseColor.b);
     float grain=dot(dust,vec3(.29,.33,.72));
     outgoingLight*=vec3(.72,.74,.92)+height*vec3(.35,.34,.19)+grain;
     outgoingLight+=vec3(.09,.16,.18)*step(.285,dust.z)*step(.03,grain)*(1.-snowy);
     outgoingLight+=vec3(.057,.039,.013)*height*snowy;
     #include <opaque_fragment>
   `)
 }
 return mat
}
