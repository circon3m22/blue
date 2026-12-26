/*
 * Korda Cinema Live • real-time edition of Korda Cinema 1.0.
 * A single render of the playable scene. Its native walker-occlusion layer,
 * indexed print LUT, projected pixel grid, skydome, mirrors and shadows remain
 * authoritative. The cinema pass works at plate resolution, never at the
 * screen's full DPR. No external shader, timestamp jitter or hardware readback
 * in the frame loop. Bloom is optional and quarter-resolution.
 */
(function(world){
'use strict';
const vertex='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const shared='varying vec2 v;uniform sampler2D src;';
const extract=shared+`
uniform float threshold,sunVisible;
uniform sampler2D dep;
uniform vec2 sunUv,clip;
float depthMetres(float d){return clip.x*clip.y/(clip.x+(1.-d)*(clip.y-clip.x));}
void main(){
 vec3 c=max(texture2D(src,v).rgb,vec3(0));
 float y=max(max(c.r,c.g),c.b),k=.32;
 float x=clamp(y-threshold+k,0.,2.*k);
 // Alpha of the quarter-size bloom buffer is also a sunlight visibility
 // field. The short, fixed radial integral is stable on the pixel grid
 // and blocked by nearby geometry. No new render target or pass.
 float shaft=0.;
 if(sunVisible>.001){
   vec2 ray=sunUv-v;
   float reach=length(ray),flux=0.;
   for(int i=0;i<8;i++){
     float t=(float(i)+.55)*.115;
     vec2 q=v+ray*t;
     if(q.x>=0.&&q.y>=0.&&q.x<=1.&&q.y<=1.){
       float d=depthMetres(texture2D(dep,q).r);
       float open=smoothstep(26.,76.,d);
       vec3 sky=max(texture2D(src,q).rgb,vec3(0));
       float light=smoothstep(.22,.73,dot(sky,vec3(.27,.57,.16)));
       flux+=open*light*(1.-t*.44);
     }
   }
   shaft=clamp(flux/6.,0.,1.)*sunVisible*(1.-smoothstep(.16,1.08,reach));
 }
 gl_FragColor=vec4(c*clamp(max(x*x/(4.*k),y-threshold)/max(y,.001),0.,1.),shaft);
}`;
const blur=shared+`uniform vec2 axis;
void main(){vec4 c=texture2D(src,v)*.227027;
 c+=(texture2D(src,v+axis*1.384615)+texture2D(src,v-axis*1.384615))*.316216;
 c+=(texture2D(src,v+axis*3.230769)+texture2D(src,v-axis*3.230769))*.070270;
 gl_FragColor=c;}`;
const present=shared+`void main(){gl_FragColor=vec4(texture2D(src,v).rgb,1.);}`;
const composite=shared+`
uniform sampler2D dep,heroDepth,heroColor,glow;
uniform highp sampler3D ink;
uniform vec2 px,shift,clip;
uniform mat4 inverseView;
uniform vec3 fogInk,eye,sunDir,sunTint,cameraForward;
uniform float waterline,ortho,fogDensity,fogMax,fogBase,fogFalloff,shafts,exposure,sat,contrast,bloom,full;
float z(float d){return mix(clip.x*clip.y/(clip.x+(1.-d)*(clip.y-clip.x)),mix(clip.x,clip.y,d),ortho);}
float readZ(vec2 uv){return z(texture2D(dep,uv).r);}
// Mean exponential density along a vertical interval. Closed-form integral,
// not a noisy 3D raymarch. A shallow ground layer sits beneath the longer-range air.
float heightMedium(float a,float b,float scale){
 float lo=min(a,b),hi=max(a,b),delta=hi-lo;
 if(hi<=0.)return 1.;
 float p=max(lo,0.)*scale,q=max(hi,0.)*scale,positive=q-p;
 float above=positive>.005?(exp(-p)-exp(-q))/positive:exp(-(p+q)*.5);
 return delta>.005?mix(above,1.,clamp(-lo/delta,0.,1.)):above;
}
float ordered(vec2 p){
 vec2 a=mod(floor(p),2.),b=mod(floor(p*.5),2.);
 return ((2.*a.x+3.*a.y-4.*a.x*a.y)*4.+2.*b.x+3.*b.y-4.*b.x*b.y+.5)/16.-.5;
}
vec3 worldPos(vec2 uv,float d){
 vec4 wp=inverseView*vec4(uv*2.-1.,d*2.-1.,1.);
 return wp.xyz/(abs(wp.w)>.000001?wp.w:.000001);
}
float contact(vec2 p,float d,vec2 span){
 float a=d-readZ(p+span),b=d-readZ(p-span);
 // Opposed samples cancel continuous slopes. Disocclusions do not cast shadows.
 return smoothstep(.032,.39,a+b)*(1.-smoothstep(.42,1.55,max(abs(a),abs(b))));
}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 srgb(vec3 x){return mix(12.92*x,1.055*pow(max(x,vec3(.00001)),vec3(1./2.4))-.055,step(vec3(.0031308),x));}
void main(){
 vec2 uv=clamp((floor((v+shift)/px)+.5)*px,px*.5,1.-px*.5);
 float d=texture2D(dep,uv).r,z0=z(d),hd=texture2D(heroDepth,uv).r;
 bool character=hd<.999998;
 if(character&&waterline> -900.)character=worldPos(uv,hd).y>=waterline;
 bool hidden=character&&z(hd)>z0+.028;
 float grain=ordered(floor(v/px));
 vec3 c=max(texture2D(src,uv).rgb,0.);
 if(hidden){
   float outside=max(max(texture2D(heroDepth,uv+vec2(px.x,0)).r,texture2D(heroDepth,uv-vec2(px.x,0)).r),
                     max(texture2D(heroDepth,uv+vec2(0,px.y)).r,texture2D(heroDepth,uv-vec2(0,px.y)).r));
   if(outside>=.999998){gl_FragColor=vec4(1.,.945,.717,1.);return;}
   c=mix(c,texture2D(heroColor,uv).rgb,.73+.29*grain);
 }
 float water=smoothstep(.018,.11,min(c.g,c.b)-c.r)*smoothstep(.012,.095,c.b-c.r);
 float haze=0.,shaftGate=0.;
 if(d<.999998&&!character){
   vec3 W=worldPos(uv,d),ray=W-eye;
   float rayLength=max(.001,length(ray));
   vec3 direction=ortho>.5?cameraForward:ray/rayLength;
   // Ambient suspended dust and a deeper, low-lying layer mix continuously
   // along each real sight ray. Local altitude follows the authored biome.
   float a=eye.y-fogBase,b=W.y-fogBase;
   float scatter=.24+.76*heightMedium(a,b,fogFalloff);
   float mu=clamp(dot(direction,sunDir),-1.,1.);
   // Bounded anisotropy: more golden air when facing the actual light source.
   float phase=1.;
   if(full>.5){
     float q=1.16-.8*mu;
     phase=mix(1.,clamp(.84/(q*sqrt(q)),.55,2.1),.29);
   }else phase=.91+.22*smoothstep(.1,.94,mu);
   float glowPhase=smoothstep(.06,.98,mu);
   // Transparent water often contains the seabed depth, not the water depth:
   // suppress its contact terms and avoid drawing those polygons in the mist.
   float baseGuard=(1.-smoothstep(.15,2.1,W.y))*smoothstep(.02,.23,c.b-c.r)*smoothstep(.075,.27,c.g);
   water=max(water,baseGuard);
   // These samples have exactly zero contribution beyond 170m or on fully
   // guarded water; skip all eight depth fetches there, without a quality change.
   if(full>.5 && z0<170. && water<1.){
     vec2 stride=px*clamp(22./max(2.,z0),1.25,4.);
     float occ=contact(uv,z0,vec2(stride.x,0.))+contact(uv,z0,vec2(0.,stride.y));
     occ+=.65*contact(uv,z0,stride)+.65*contact(uv,z0,stride*vec2(1.,-1.));
     c*=1.-vec3(.105,.092,.068)*occ*(1.-water)*(1.-smoothstep(42.,170.,z0));
   }
   // Perspective uses actual length, orthographic uses its parallel depth.
   float distanceToSurface=mix(rayLength,z0,ortho);
   float optical=max(0.,distanceToSurface-3.)*fogDensity*scatter*phase;
   haze=min(fogMax,1.-exp(-optical))*(1.-water*.86);
   vec3 mist=mix(fogInk,sunTint,.18*glowPhase);
   c=mix(c,mist,haze);
   // Track near-depth opacity separately, so hidden/refracted seabed never
   // inherits a screen-space beam and the nearest objects remain in focus.
   shaftGate=smoothstep(5.,24.,distanceToSurface)*(1.-water)*smoothstep(.008,.20,haze);
 }
 if(full>.5&&!character){
   vec4 light=texture2D(glow,uv);
   c+=light.rgb*bloom;
   // Do not add a flat bright sheet to the already authored sky.
   c+=sunTint*light.a*shafts*shaftGate;
 }
 c=srgb(aces(c*exposure));float luma=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(luma),c,sat);c=(c-.50)*contrast+.50;
 c+=vec3(-.013,.002,.023)*(1.-smoothstep(.10,.52,luma));
 c+=vec3(.014,.004,-.013)*smoothstep(.48,.92,luma);
 vec2 center=(v-.5)*vec2(1.05,.91);c*=1.-.16*dot(center,center);
 if(hidden)c+=vec3(.040,.019,.005);
 c=clamp(c,0.,1.);
 // Keep the island's authored 32^3 ink table, not a generic retro palette.
 float lum=dot(c,vec3(.25,.65,.10)),steps=character?42.:35.;
 c=clamp(c+(floor(lum*steps+.5+grain*.80)/steps-lum)*(character?.42:.72),0.,1.);
 vec3 k=c*31.;
 vec3 inky=mix(texture(ink,(k+.5)/32.).rgb,texelFetch(ink,ivec3(floor(k+.5)),0).rgb,.35);
 gl_FragColor=vec4(mix(c,inky,character?.09:.20),1.);
}`;

function create({THREE:T,renderer,scene,key,hemi}){
 const gl=renderer.getContext(), hdr=!!gl.getExtension('EXT_color_buffer_float');
 const caps=world.KordaLiveBudget?.create(renderer);
 const root=document.documentElement;
 const quadScene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const geometry=new T.PlaneGeometry(2,2),quad=new T.Mesh(geometry);quad.frustumCulled=false;quadScene.add(quad);
 quad.material.dispose();
 const uniform=value=>({value}), V2=()=>new T.Vector2(), C=()=>new T.Color();
 function shader(name,frag,uniforms){return new T.ShaderMaterial({name:'Korda Cinema Live: '+name,
  vertexShader:vertex,fragmentShader:frag,uniforms,depthWrite:false,depthTest:false,
  toneMapped:false,blending:T.NoBlending});}
 function target(name,depth=false,smooth=false,useHDR=false){
   const filter=smooth?T.LinearFilter:T.NearestFilter;
   const opts={depthBuffer:depth,stencilBuffer:false,minFilter:filter,magFilter:filter,
    type:useHDR&&hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:false};
   if(depth)opts.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
   const v=new T.WebGLRenderTarget(1,1,opts);v.texture.name='Korda Live '+name;return v;
 }
 const col=target('HDR + Z',true,false,true),plate=target('native ink plate'),
  glow0=target('bloom A',false,true,true),glow1=target('bloom B',false,true,true);
 const brightest=shader('highlights + aerial visibility',extract,{src:uniform(col.texture),dep:uniform(col.depthTexture),
    threshold:uniform(.87),sunUv:uniform(V2()),clip:uniform(V2()),sunVisible:uniform(0)}),
  gaussian=shader('separable bloom',blur,{src:uniform(null),axis:uniform(V2())}),
  U={src:uniform(col.texture),dep:uniform(col.depthTexture),glow:uniform(glow0.texture),
    heroDepth:uniform(null),heroColor:uniform(null),ink:uniform(null),px:uniform(V2()),shift:uniform(V2()),clip:uniform(V2()),
    inverseView:uniform(new T.Matrix4()),fogInk:uniform(C()),eye:uniform(new T.Vector3()),waterline:uniform(-1000),
    sunDir:uniform(new T.Vector3()),sunTint:uniform(C()),cameraForward:uniform(new T.Vector3()),
    ortho:uniform(0),fogDensity:uniform(.0032),fogBase:uniform(.5),fogFalloff:uniform(.045),fogMax:uniform(.32),
    shafts:uniform(.12),exposure:uniform(.88),sat:uniform(1.10),
    contrast:uniform(1.055),bloom:uniform(.16),full:uniform(1)},
  grade=shader('film / aerial perspective / ink',composite,U), show=shader('nearest plate',present,{src:uniform(plate.texture)});
 let width=0,height=0,grid="",tier=0,broken=false,inside=false,error='',checked=new Set(),lastTime=null,practicals=null,active=false,closed=false,cleared=false;
 const rim=new T.DirectionalLight();rim.name='Korda Cinema • soft edge';rim.layers.enable(1);
 rim.castShadow=false;rim.visible=false;scene.add(rim,rim.target);
 const oldKey=C(),oldHemi=C(),oldGround=C(),oldPos=new T.Vector3(),lightDir=new T.Vector3(),projectSun=new T.Vector3();
 const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);};
 const look={}, dry={sky:0xbeceeb,ground:0x9e8774,key:0xffe1b5,rim:0xa5d4eb},
  sunset={sky:0x9aa9db,ground:0xa26b58,key:0xffba78,rim:0xf8ba93};
 const pal0=C(),pal1=C();
 let lastDusk=-1,lastFog,lastKey,lastSky,lastGround,lastRim,idle=false;
 const blendColor=(a,b,t)=>pal0.setHex(a).lerp(pal1.setHex(b),t).getHex();
 const ctx={camera:null,viewer:null,time:0,dt:0,walking:false,biome:null,tier:0,dusk:0,key,hemi,scene};
 function notes(state,grid){
   if(root.dataset.kordaCinema!==state)root.dataset.kordaCinema=state;
   if(grid&&root.dataset.kordaPlate!==grid)root.dataset.kordaPlate=grid;
   if(!grid&&root.dataset.kordaPlate)delete root.dataset.kordaPlate;
 }
 function asleep(){
   if(active){caps?.resetTiming();practicals?.setEnabled(false);active=false;lastTime=null;}
   scene.userData.kordaCinemaActive=false;rim.visible=false;
 }
 function leave(mode){asleep();notes(mode===2?'native-coarse':'native-raw',null);}
 function suspendTiming(){
   if(idle)return;idle=true;caps?.resetTiming();lastTime=null;
 }
 function clearGPU(){
   if(cleared)return;cleared=true;
   practicals?.dispose();practicals=null;scene.remove(rim,rim.target);
   for(const v of [col,plate,glow0,glow1,brightest,gaussian,grade,show,geometry])v.dispose();
   checked.clear();
 }
 function release(){
   if(closed)return;closed=true;asleep();caps?.dispose();clearGPU();
 }
 function checkTarget(rt){
   if(rt&&!checked.has(rt)){
     if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Unsupported render target');
     checked.add(rt);
   }
 }
 function size(rt,w,h){
   if(rt.width!==w||rt.height!==h){rt.setSize(w,h);checked.delete(rt);}
 }
 function targets(w,h){
   if(width!==w||height!==h){width=w;height=h;grid=w+'x'+h;size(col,w,h);size(plate,w,h);}
   if(tier===2){size(glow0,Math.max(1,w>>2),Math.max(1,h>>2));size(glow1,glow0.width,glow0.height);}
   return col;
 }
 function setDefaults(dusk){
   // Preserve the authored pigments. Mood comes from light, shadow and air,
   // not increasingly saturated colors as sunset approaches.
   look.exposure=.86-.025*dusk;look.contrast=1.035+.012*dusk;look.saturation=1.015+.025*dusk;
   look.bloom=.15+.045*dusk;look.fogDensity=.0030+.0008*dusk;look.fogMax=.295+.035*dusk;
   look.fogBase=.55;look.fogFalloff=.045;look.shafts=.115+.055*dusk;
   // Native dusk is often unchanged while exploring a district.
   if(dusk!==lastDusk){
     lastDusk=dusk;lastFog=blendColor(0xa6cbd6,0xf5ae93,dusk);
     lastKey=blendColor(dry.key,sunset.key,dusk);lastSky=blendColor(dry.sky,sunset.sky,dusk);
     lastGround=blendColor(dry.ground,sunset.ground,dusk);lastRim=blendColor(dry.rim,sunset.rim,dusk);
   }
   look.fogTint=lastFog;look.keyColor=lastKey;look.hemiSky=lastSky;
   look.hemiGround=lastGround;look.rimColor=lastRim;
   look.keyIntensity=3.10+.18*dusk;look.hemiIntensity=1.04-.16*dusk;look.rimIntensity=.47+.12*dusk;
 }
 function screen(mat,dest){
   renderer.setRenderTarget(dest);checkTarget(dest);quad.material=mat;inside=true;
   try{renderer.render(quadScene,camera);}finally{inside=false;}
   if(error)throw Error(error);
 }
 function compose(cam,hero,native,dest){
   U.heroDepth.value=hero.depthTexture;U.heroColor.value=hero.texture;U.ink.value=native.inks.value;
   U.shift.value.copy(native.offset.value);U.clip.value.set(cam.near,cam.far);
   U.inverseView.value.copy(native.inverseView.value);U.eye.value.copy(cam.position);
   U.waterline.value=native.waterline.value;U.ortho.value=cam.isOrthographicCamera?1:0;
   U.px.value.set(1/width,1/height);U.full.value=tier===2?1:0;
   U.exposure.value=look.exposure;U.sat.value=look.saturation;U.contrast.value=look.contrast;
   U.fogInk.value.setHex(look.fogTint);U.fogDensity.value=look.fogDensity;U.fogMax.value=look.fogMax;U.bloom.value=look.bloom;
   U.fogBase.value=look.fogBase;U.fogFalloff.value=look.fogFalloff;U.shafts.value=look.shafts;
   U.sunDir.value.copy(lightDir);U.sunTint.value.setHex(look.keyColor);
   U.cameraForward.value.set(0,0,-1).transformDirection(cam.matrixWorld);
   if(tier===2){
     const a=brightest.uniforms;
     a.clip.value.set(cam.near,cam.far);
     a.sunVisible.value=0;
     if(!cam.isOrthographicCamera&&look.shafts>.002){
       projectSun.copy(lightDir).transformDirection(cam.matrixWorldInverse);
       const facing=-projectSun.z;
       if(facing>.08){
         projectSun.applyMatrix4(cam.projectionMatrix);
         a.sunUv.value.set(projectSun.x*.5+.5,projectSun.y*.5+.5);
         const off=Math.max(0,-a.sunUv.value.x,-a.sunUv.value.y,a.sunUv.value.x-1,a.sunUv.value.y-1);
         a.sunVisible.value=smooth(.08,.38,facing)*(1-smooth(.06,.26,off));
       }
     }
     const u=gaussian.uniforms;screen(brightest,glow0);
     u.src.value=glow0.texture;u.axis.value.set(1/glow0.width,0);screen(gaussian,glow1);
     u.src.value=glow1.texture;u.axis.value.set(0,1/glow0.height);screen(gaussian,glow0);
     U.glow.value=glow0.texture;
   }else U.glow.value=col.texture;
   screen(grade,plate);
   const info=renderer.info,before=info.render.frame;screen(show,dest);
   return !dest&&renderer.getRenderTarget()===null&&renderer.info===info&&
     info.render.frame>before&&info.render.calls>0&&!gl.isContextLost();
 }
 function render(native,mode,cam,viewer,walking,biome,time,dusk){
   if(mode!==1){leave(mode);return native(scene,mode,cam);}
   if(gl.isContextLost())return 'lost';
   if(broken){notes('fallback',null);return native(scene,mode,cam);}
   if(!active){caps?.resetTiming();active=true;}
   idle=false;tier=caps?caps.tick(performance.now()):1;
   if(!tier){notes('native',null);practicals?.setEnabled(false);return native(scene,mode,cam);}
   const dest=renderer.getRenderTarget(),ki=key.intensity,hi=hemi.intensity,sky=scene.userData.kordaSkyDusk,oldSky=sky?.value;
   oldKey.copy(key.color);oldHemi.copy(hemi.color);oldGround.copy(hemi.groundColor);oldPos.copy(key.position);
   try{
     ctx.camera=cam;ctx.viewer=viewer;ctx.walking=walking;ctx.biome=biome;
     ctx.time=time;ctx.dusk=dusk;ctx.tier=tier;
     ctx.dt=lastTime===null?0:Math.min(.1,Math.max(0,time-lastTime));
     lastTime=time;
     setDefaults(dusk);look.skyDusk=oldSky??dusk;
     if(!practicals&&world.KordaPracticals)practicals=world.KordaPracticals.create(T,scene,{budget:2});
     world.KordaLiveLook?.sample(ctx,look);
     if(practicals){practicals.setEnabled(true);practicals.update(cam,time,ctx.dt,viewer);}
     key.color.setHex(look.keyColor);key.intensity=look.keyIntensity;
     hemi.color.setHex(look.hemiSky);hemi.groundColor.setHex(look.hemiGround);hemi.intensity=look.hemiIntensity;
     const dist=Math.max(8,oldPos.distanceTo(key.target.position));
     const sun=Math.max(0,Math.min(1,look.skyDusk));if(sky)sky.value=sun;
     lightDir.set(-.72+.4*sun,.91-.815*sun,.42+.58*sun).normalize();
     key.position.copy(key.target.position).addScaledVector(lightDir,dist);
     rim.color.setHex(look.rimColor);rim.intensity=look.rimIntensity;rim.visible=true;
     rim.position.set(.66,.32,-.88);scene.userData.kordaCinemaActive=true;
     const result=native(scene,mode,cam,api);
     if(result==='normal')notes((tier===2?'high':'balanced')+(hdr?'-hdr':'-ldr'),grid);
     if(result==='failed'||result==='degraded')throw Error('scene compatibility');
     return result;
   }catch(e){
     if(gl.isContextLost())return 'lost';
     broken=true;console.warn('Korda Cinema: using original pixel renderer.',e.message);
   }finally{
     scene.userData.kordaCinemaActive=false;rim.visible=false;if(sky)sky.value=oldSky;
     key.color.copy(oldKey);key.intensity=ki;key.position.copy(oldPos);key.updateMatrixWorld();
     hemi.color.copy(oldHemi);hemi.groundColor.copy(oldGround);hemi.intensity=hi;
     if(renderer.getRenderTarget()!==dest)renderer.setRenderTarget(dest);
   }
   caps?.dispose();clearGPU();notes('fallback',null);return native(scene,mode,cam);
 }
 const api={targets,checkTarget,compose,render,leave,suspendTiming,dispose:release,
   noteShaderError(msg){if(!inside)return false;error=String(msg||'Cinema shader rejected');return true;},
   resetTiming(){idle=false;caps?.resetTiming();lastTime=null;}};
 return api;
}
world.KordaCinemaLive={version:'1.2.0',create};
})(globalThis);
