import {inkTable} from './inks.js'
import * as T from 'three'
export function makeFilter(r){
 const rt=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthTexture:new T.DepthTexture(1,1)})
 const hero=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const silhouette=new T.MeshBasicMaterial({colorWrite:false})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const mat=new T.ShaderMaterial({
 uniforms:{heroDepth:{value:hero.depthTexture},raw:{value:false},inks:{value:inkTable()},ortho:{value:false},img:{value:rt.texture},depth:{value:rt.depthTexture},px:{value:new T.Vector2()}},
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 v;
 uniform vec2 px;uniform bool ortho;
 uniform sampler2D img,depth,heroDepth;
 uniform bool raw;
 float linearDepth(float d){return ortho?.06+d*159.94:.06/(1.-d*.999625);}
 bool outside(vec2 offset){return texture2D(heroDepth,v+offset*px).r>=1.;}
 bool outline(){
   float hero=texture2D(heroDepth,v).r;
   if(hero>=1.||linearDepth(hero)<linearDepth(texture2D(depth,v).r)+.028)return false;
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
 if(outline()){gl_FragColor=vec4(1.);return;}
 vec3 col=texture2D(img,v).rgb;
 float z0=linearDepth(texture2D(depth,v).r);
 vec2 stride=vec2(2.5,0.)*(raw?2.:1.);
 float ao=cavity(stride,z0)+cavity(stride.yx,z0)+cavity(vec2(stride.x,stride.x),z0)+cavity(vec2(stride.x,-stride.x),z0);
 col*=1.-vec3(.084,.092,.057)*ao;
 if(raw){
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
   return;
 }
 float a=z(vec2(0.)),l=z(vec2(-1,0)),r=z(vec2(1,0)),u=z(vec2(0,1)),b=z(vec2(0,-1));
 float edge=max(max(l,r),max(u,b))/a;
 float line=smoothstep(1.065,1.22,edge)*(1.-smoothstep(180.,420.,a));
 if(ortho)line=smoothstep(.22,.85,max(max(l,r),max(u,b))-a)*.79;
 vec2 p=mod(floor(v/px),2.);
 float d=(2.*abs(p.x-p.y)+p.y-1.5)/4.;
 // Tint bounce light toward indigo and leave a warm sun-facing rim.
 col=pow(max(col,vec3(0)),vec3(.4545));
 float lum=dot(col,vec3(.28,.61,.11));
 vec3 shade=vec3(.105,.066,.19);
 col=mix(shade,col,clamp(.65+lum*.53,.63,1.));
 col+=vec3(.046,.015,-.029)*smoothstep(.42,.91,lum);
 float nearZ=min(min(l,r),min(u,b));
 float crease=ortho?smoothstep(.19,.62,a-nearZ):smoothstep(.04,.18,(a-nearZ)/a);
 float rim=ortho?smoothstep(.24,1.2,max(u,l)-a):smoothstep(.055,.19,(max(u,l)-a)/a);
 float sun=rim*smoothstep(.45,.87,lum);
 col*=1.-.13*crease;
 col=mix(col,vec3(.113,.087,.19),line*.67);
 col+=sun*vec3(.39,.285,.12);
 col*=1.025-.2*dot(v-.5,v-.5);
 col+=d*.013;
 vec3 printColor=texture(inks,(clamp(col,0.,1.)*31.+.5)/32.).rgb;
 gl_FragColor=vec4(mix(printColor,col,.16),1.);
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))
 return (world,mode,camera)=>{
 mat.uniforms.ortho.value=!!camera.isOrthographicCamera
 mat.uniforms.raw.value=!mode
 const scale=!mode?1:Math.max(1,Math.round(Math.min(innerHeight/(mode===1?312:192),innerWidth/(mode===1?185:120))))
 const w=Math.round(innerWidth/scale),h=Math.round(innerHeight/scale)
 rt.setSize(w,h);mat.uniforms.px.value.set(1/w,1/h)
 hero.setSize(w,h)
 r.setRenderTarget(rt);r.render(world,camera)
 // Layer 1 contains only Knopik. Compare its nearest surface with the
 // full scene without modifying any occluder's visibility or material.
 const mask=camera.layers.mask,shadows=r.shadowMap.autoUpdate
 camera.layers.set(1);world.overrideMaterial=silhouette;r.shadowMap.autoUpdate=false
 r.setRenderTarget(hero);r.render(world,camera)
 camera.layers.mask=mask;world.overrideMaterial=null;r.shadowMap.autoUpdate=shadows
 r.setRenderTarget(null);r.render(scene,cam)
 }
}
