import {inkTable} from '../inks.js'
import * as T from 'three'
// The GOAT prototype's print pass, for walking/photo on the south beach only.
export function createSouthBeachRender(r){
 const winter=false,display=new T.Vector2(),origin=new T.Vector3()
 const rt=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthTexture:new T.DepthTexture(1,1)})
 rt.texture.name='goat-south-print-color'
 const hero=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 hero.texture.name='goat-south-print-hero'
 const silhouette=new T.MeshBasicMaterial({colorWrite:false})
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const mat=new T.ShaderMaterial({
 uniforms:{clipNear:{value:.06},clipFar:{value:160},alpine:{value:winter},offset:{value:new T.Vector2()},heroDepth:{value:hero.depthTexture},waterline:{value:-100},inverseView:{value:new T.Matrix4()},overhead:{value:false},raw:{value:false},inks:{value:inkTable(winter)},ortho:{value:false},img:{value:rt.texture},depth:{value:rt.depthTexture},px:{value:new T.Vector2()}},
 vertexShader:'varying vec2 screen;void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 screen; uniform vec2 offset; vec2 v;
 uniform vec2 px;uniform bool ortho;uniform float clipNear,clipFar;
 uniform sampler2D img,depth,heroDepth;
 uniform bool raw,overhead,alpine;uniform mat4 inverseView;uniform float waterline;
 float linearDepth(float d){return ortho?mix(clipNear,clipFar,d):clipNear*clipFar/(clipFar-d*(clipFar-clipNear));}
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
 float z(vec2 d){float vDepth=texture2D(depth,v+px*d).r;return ortho?vDepth*clipFar:1./(clipFar/(clipFar-clipNear)-vDepth);}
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
 if(!character)col+=(alpine?vec3(.058,.024,.016):vec3(.133,.065,.044))*smoothstep(.48,.91,dot(halo,vec3(.3,.6,.1)));
 col=pow(max(col,vec3(0)),vec3(.4545));
 float lum=dot(col,vec3(.28,.61,.11));
 col=mix(vec3(.05,.13,.245),col,smoothstep(.04,.67,lum)*.24+.76);
 col+=(alpine?vec3(.022,.0,.011):vec3(.065,.022,-.038))*smoothstep(.42,.91,lum);
 float nearZ=min(min(l,r),min(u,b));
 float crease=ortho?smoothstep(.19,.62,a-nearZ):smoothstep(.04,.18,(a-nearZ)/a);
 float rim=ortho?smoothstep(.24,1.2,max(u,l)-a):smoothstep(.055,.19,(max(u,l)-a)/a);
 float sun=rim*smoothstep(.45,.87,lum);
 if(!ortho){float air=smoothstep(42.,94.,z0);line*=1.-air;sun*=1.-air;crease*=1.-air;}
 col*=1.-.13*crease;
 col=mix(col,vec3(.113,.087,.19),line*.57);
 if(character){
   // Warm copper key against the cold shadows. No bloom in the silhouette.
   col=(col-vec3(.41))*1.12+vec3(.45,.418,.396);
   float rimPx=.5;
   if(outside(vec2(rimPx,0.))||outside(vec2(0.,-rimPx)))col=mix(col,vec3(.18,.08,.14),.44);
 }else{
   col+=sun*(alpine?vec3(.15,.14,.12):vec3(.29,.2,.08));
   // Two related print palettes. Split the light into a cool ink
   // shadow and a warm paper highlight before mapping the midtones.
   float shade=1.-smoothstep(.17,.72,lum);
   col=(col-vec3(.44))*1.105+.44;
   col+=shade*(alpine?vec3(.038,.011,.078):vec3(.066,.002,.078));
   col+=smoothstep(.68,.96,lum)*(alpine?vec3(.064,.031,-.018):vec3(.034,.009,-.038));
   if(alpine){
     float cold=(1.-smoothstep(.0,.28,col.r-col.b));
     col+=vec3(-.055,.006,.052)*cold*(1.-smoothstep(.62,.95,lum));

   }
 }
 col*=1.025-.2*dot(v-.5,v-.5);

 // Snap colour bands in the same pixel grid used for the scene.
 vec3 key=clamp(col,0.,1.)*31.;
 vec3 block=texelFetch(inks,ivec3(floor(key+.5)),0).rgb;
 vec3 graded=texture(inks,(key+.5)/32.).rgb;
 vec3 printColor=mix(graded,block,character?.18:.69);

 gl_FragColor=vec4(mix(printColor,col,character?.69:alpine?.26:.27),1.);
 }`})
 scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat))

 // Three's lazy link handler runs synchronously inside render(). Never
 // re-enter it there. Match this precise shader without changing its source
 // or name on the healthy path. Ignore identical reports in other passes.
 // Three resolves the colorspace include before gl.shaderSource. The two
 // long shader-body segments on either side are unchanged by this step.
 const exactFragment=mat.fragmentShader.split('#include <colorspace_fragment>').map(part=>part.trim())
 let pass='',state='normal',postFailed=false,otherFailed=false
 function noteShaderError(gl,program,vertex,fragment){
  if(!pass)return false
  if(pass==='composite'){
   // getShaderSource includes Three's version/defines prefix. The complete
   // original body must still be identifiable, not just a generic define.
   let source=''
   try{source=gl.getShaderSource(fragment)||''}catch{}
   if(exactFragment.every(part=>part&&source.includes(part))){postFailed=true;return true}
  }
  otherFailed=true
  return false
 }
 function inPass(name,scene,camera){
  pass=name
  try{r.render(scene,camera)}finally{pass=''}
 }
 function screen(name,scene,camera,gl){
  const info=r.info,frame=info.render.frame
  const screenTarget=r.getRenderTarget()===null
  inPass(name,scene,camera)
  return screenTarget&&r.getRenderTarget()===null&&r.info===info&&
   info.render.frame>frame&&info.render.calls>0&&!gl.isContextLost()
 }
 function paintEffects(world,mode,camera,gl){
 mat.uniforms.ortho.value=!!camera.isOrthographicCamera
 mat.uniforms.overhead.value=!!camera.fixedView
 mat.uniforms.raw.value=!mode
 mat.uniforms.clipNear.value=camera.near;mat.uniforms.clipFar.value=camera.far
 mat.uniforms.waterline.value=camera.occlusionFloor??(camera.waterline> -10?camera.waterline:-1000)
 mat.uniforms.inverseView.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
 // Use CSS dimensions, just like GOAT; this keeps the print pixel pitches
 // identical on a high-DPR screen and avoids allocating a full Retina texture.
 r.getSize(display)
 const scale=!mode?1:Math.max(1,Math.round(Math.min(display.y/(mode===1?372:202),display.x/(mode===1?206:120))))
 const w=Math.max(1,Math.round(display.x/scale)),h=Math.max(1,Math.round(display.y/scale))
 // Resolve four subpixels per printed pixel. Keep the focal plane
 // sampling grid anchored to the world, then pan the print at display resolution.
 const samples=mode?2:1, projection=camera.projectionMatrix.elements
 const ix=camera.isOrthographicCamera?12:8,iy=ix+1
 const x=projection[ix],y=projection[iy],shift=mat.uniforms.offset.value.set(0,0)
 if(camera.fixedView&&mode){
   origin.set(0,0,0).applyMatrix4(camera.matrixWorldInverse)
   origin.z=-32;origin.applyMatrix4(camera.projectionMatrix)
   const u=origin.x*w*.5,v=origin.y*h*.5
   shift.set((Math.round(u)-u)/w,(Math.round(v)-v)/h)
   const sign=camera.isOrthographicCamera?2:-2
   projection[ix]+=sign*shift.x;projection[iy]+=sign*shift.y
 }
 const width=w*samples,height=h*samples
 mat.uniforms.px.value.set(1/w,1/h)
 const target=r.getRenderTarget(),mask=camera.layers.mask,shadows=r.shadowMap.autoUpdate,override=world.overrideMaterial
 try{
   if(rt.width!==width||rt.height!==height)rt.setSize(width,height)
   if(hero.width!==width||hero.height!==height)hero.setSize(width,height)
   r.setRenderTarget(rt);inPass('color',world,camera)
   // Keep the original sharper character mask and outline, but never render
   // it in photo mode or change the terrain/water layer visibility.
   camera.layers.set(1);world.overrideMaterial=silhouette;r.shadowMap.autoUpdate=false
   r.setRenderTarget(hero);if(camera.photo)r.clear();else inPass('hero',world,camera)
 }finally{
   projection[ix]=x;projection[iy]=y
   camera.layers.mask=mask;world.overrideMaterial=override;r.shadowMap.autoUpdate=shadows
   r.setRenderTarget(target)
 }
 return screen('composite',scene,cam,gl)
 }
 function direct(world,camera,gl){
  if(r.getRenderTarget()!==null)return 'failed'
  const drawn=screen('direct',world,camera,gl)
  if(gl.isContextLost())return 'lost'
  if(!drawn||otherFailed){state='failed';return state}
  state='degraded'
  return state
 }
 function paint(world,mode,camera){
  const gl=r.getContext()
  if(gl.isContextLost())return 'lost'
  if(state==='failed')return state
  postFailed=otherFailed=false
  if(state==='degraded')return direct(world,camera,gl)
  const drawn=paintEffects(world,mode,camera,gl)
  if(gl.isContextLost())return 'lost'
  if(otherFailed){state='failed';return state}
  if(!postFailed)return drawn?'normal':'pending'
  // paintEffects's finally has already restored target, layer mask, depth
  // override, pixel-snap projection and shadow state. Burn the single retry
  // before attempting it; thrown renderer errors are not recoverable here.
  state='failed'
  return direct(world,camera,gl)
 }
 paint.noteShaderError=noteShaderError
 paint.resetContext=()=>{state='normal';postFailed=otherFailed=false}
 return paint
}
