import {inkTable} from './inks.js'
import * as T from 'three'
export function makeFilter(r,winter=false){
 const rt=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthTexture:new T.DepthTexture(1,1)})
 const hero=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const silhouette=new T.MeshBasicMaterial({colorWrite:false})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const mat=new T.ShaderMaterial({
 uniforms:{alpine:{value:winter},offset:{value:new T.Vector2()},heroDepth:{value:hero.depthTexture},waterline:{value:-100},inverseView:{value:new T.Matrix4()},overhead:{value:false},raw:{value:false},inks:{value:inkTable(winter)},ortho:{value:false},img:{value:rt.texture},depth:{value:rt.depthTexture},px:{value:new T.Vector2()}},
 vertexShader:'varying vec2 screen;void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 screen; uniform vec2 offset; vec2 v;
 uniform vec2 px;uniform bool ortho;
 uniform sampler2D img,depth,heroDepth;
 uniform bool raw,overhead,alpine;uniform mat4 inverseView;uniform float waterline;
 float linearDepth(float d){return ortho?.06+d*159.94:.06/(1.-d*.999625);}
 bool outside(vec2 offset){return texture2D(heroDepth,v+offset*px).r>=1.;}
 bool outline(){
   float hero=texture2D(heroDepth,v).r;
   if(hero>=1.||linearDepth(hero)<linearDepth(texture2D(depth,v).r)+.028)return false;
   if(waterline> -900.){
     vec4 point=inverseView*vec4(v*2.-1.,hero*2.-1.,1.);
     if(point.y/point.w<waterline)return false;
   }
   float n=raw?2.:1.;
   return outside(vec2(n,0.))||outside(vec2(-n,0.))||outside(vec2(0.,n))||outside(vec2(0.,-n));
 }
 // Opposed samples cancel the depth slope of continuous ground.
 float cavity(vec2 delta,float z0){
   float p=z0-linearDepth(texture2D(depth,v+px*delta).r);
   float q=z0-linearDepth(texture2D(depth,v-px*delta).r);
   float range=max(abs(p),abs(q));
   return smoothstep(.025,.28,p+q)*(1.-smoothstep(.3,1.3,range));
 }
 uniform highp sampler3D inks;
 float z(vec2 d){float vDepth=texture2D(depth,v+px*d).r;return ortho?vDepth*160.:1./(1.000375-vDepth);}
 void main(){
 v=(floor((screen+offset)/px)+.5)*px;
 if(outline()){gl_FragColor=vec4(1.);return;}
 // Read the original two samples per axis on the character only. This
 // keeps one-pixel irises and fur markings clear without a second colour pass.
 vec2 fine=(floor((screen+offset)*2./px)+.5)*px*.5;
 float hd=texture2D(heroDepth,fine).r;
 bool character=!raw&&hd<1.&&linearDepth(hd)<=linearDepth(texture2D(depth,fine).r)+.027;
 if(character)v=fine;
 vec3 col=texture2D(img,v).rgb;
 float z0=linearDepth(texture2D(depth,v).r);
 vec2 stride=vec2(2.,0.)*(raw?2.:1.);
 float ao=cavity(stride,z0)+cavity(stride.yx,z0)+cavity(vec2(stride.x,stride.x),z0)+cavity(vec2(stride.x,-stride.x),z0);
 col*=1.-vec3(.058,.069,.043)*ao;
 if(raw){
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
   return;
 }
 float a=z(vec2(0.)),l=z(vec2(-1,0)),r=z(vec2(1,0)),u=z(vec2(0,1)),b=z(vec2(0,-1));
 float edge=max(max(l,r),max(u,b))/a;
 float line=smoothstep(1.065,1.22,edge)*(1.-smoothstep(180.,420.,a));
 if(overhead)line=smoothstep(.22,.85,(max(max(l,r),max(u,b))-a)*.06)*.79;
 if(ortho)line=smoothstep(.22,.85,max(max(l,r),max(u,b))-a)*.79;
 // Diffuse the brightest highlights, with amber halation and cool shadows.
 vec2 dx=vec2(3.*px.x,0.),dy=vec2(0.,3.*px.y);
 vec3 halo=.25*(texture2D(img,v+dx).rgb+texture2D(img,v-dx).rgb+
               texture2D(img,v+dy).rgb+texture2D(img,v-dy).rgb);
 if(!character)col+=(alpine?vec3(.058,.024,.016):vec3(.21,.105,.055))*smoothstep(.48,.91,dot(halo,vec3(.3,.6,.1)));
 col=pow(max(col,vec3(0)),vec3(.4545));
 float lum=dot(col,vec3(.28,.61,.11));
 col=mix(vec3(.05,.13,.245),col,smoothstep(.04,.67,lum)*.24+.76);
 col+=(alpine?vec3(.022,.0,.011):vec3(.065,.022,-.038))*smoothstep(.42,.91,lum);
 float nearZ=min(min(l,r),min(u,b));
 float crease=ortho?smoothstep(.19,.62,a-nearZ):smoothstep(.04,.18,(a-nearZ)/a);
 float rim=ortho?smoothstep(.24,1.2,max(u,l)-a):smoothstep(.055,.19,(max(u,l)-a)/a);
 float sun=rim*smoothstep(.45,.87,lum);
 col*=1.-.13*crease;
 col=mix(col,vec3(.113,.087,.19),line*.39);
 if(character){
   // Warm copper key against the cold shadows. No bloom in the silhouette.
   col=(col-vec3(.41))*1.12+vec3(.45,.418,.396);
   float rimPx=.5;
   if(outside(vec2(rimPx,0.))||outside(vec2(0.,-rimPx)))col=mix(col,vec3(.18,.08,.14),.44);
 }else{
   col+=sun*(alpine?vec3(.15,.14,.12):vec3(.29,.2,.08));
   if(alpine){
     float cold=(1.-smoothstep(.0,.28,col.r-col.b));
     col+=vec3(-.038,.004,.046)*cold*(1.-smoothstep(.62,.95,lum));
     col=mix(col,floor(col*26.+.5)/26.,.48);
   }
 }
 col*=1.025-.2*dot(v-.5,v-.5);

 vec3 printColor=texture(inks,(clamp(col,0.,1.)*31.+.5)/32.).rgb;
 gl_FragColor=vec4(mix(printColor,col,character?.72:alpine?.44:.66),1.);
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return (world,mode,camera)=>{
 mat.uniforms.ortho.value=!!camera.isOrthographicCamera
 mat.uniforms.overhead.value=!!camera.fixedView
 mat.uniforms.raw.value=!mode
 mat.uniforms.waterline.value=camera.occlusionFloor??(camera.waterline> -10?camera.waterline:-1000)
 mat.uniforms.inverseView.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
 const scale=!mode?1:Math.max(1,Math.round(Math.min(innerHeight/(mode===1?372:202),innerWidth/(mode===1?206:120))))
 const w=Math.round(innerWidth/scale),h=Math.round(innerHeight/scale)
 // Resolve four subpixels per printed pixel. Keep the focal plane
 // sampling grid anchored to the world, then pan the print at display resolution.
 const samples=mode?2:1, projection=camera.projectionMatrix.elements
 const ix=camera.isOrthographicCamera?12:8,iy=ix+1
 const x=projection[ix],y=projection[iy],shift=mat.uniforms.offset.value.set(0,0)
 if(camera.fixedView&&mode){
   const origin=new T.Vector3().applyMatrix4(camera.matrixWorldInverse)
   origin.z=-32;origin.applyMatrix4(camera.projectionMatrix)
   const u=origin.x*w*.5,v=origin.y*h*.5
   shift.set((Math.round(u)-u)/w,(Math.round(v)-v)/h)
   const sign=camera.isOrthographicCamera?2:-2
   projection[ix]+=sign*shift.x;projection[iy]+=sign*shift.y
 }
 rt.setSize(w*samples,h*samples);mat.uniforms.px.value.set(1/w,1/h)
 hero.setSize(w*samples,h*samples)
 r.setRenderTarget(rt);r.render(world,camera)
 // Layer 1 contains only Knopik. Compare its nearest surface with the
 // full scene without modifying any occluder's visibility or material.
 const mask=camera.layers.mask,shadows=r.shadowMap.autoUpdate
 camera.layers.set(1);world.overrideMaterial=silhouette;r.shadowMap.autoUpdate=false
 r.setRenderTarget(hero);if(camera.photo)r.clear();else r.render(world,camera)
 projection[ix]=x;projection[iy]=y
 camera.layers.mask=mask;world.overrideMaterial=null;r.shadowMap.autoUpdate=shadows
 r.setRenderTarget(null);r.render(scene,cam)
 }
}
