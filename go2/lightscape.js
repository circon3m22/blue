// Shared world-space footprint of the playable overhead camera.
function islandView(T){
 const ray=new T.Vector3(),sweep=new T.Vector3()
 return {
   active:false,radius:0,area:0,
   update(camera){
     this.camera=camera
     this.active=!!camera?.isOrthographicCamera
     this.radius=this.area=0
     if(!this.active)return
     const m=camera.projectionMatrix.elements
     const halfWidth=1/m[0],halfHeight=1/m[5]
     const down=Math.max(.35,-camera.getWorldDirection(ray).y)
     // Include slopes, crowns and camera tracking lag at the far edge.
     this.radius=Math.ceil(Math.hypot(halfWidth,(halfHeight+10*Math.hypot(ray.x,ray.z))/down)+3)
     this.area=4*halfWidth*halfHeight/down
   },
   // Test a sphere swept along the direction of the cast shadow. Objects
   // just outside the image can still shade a visible receiver at sunset.
   sees(fr,sphere,key){
     if(fr.intersectsSphere(sphere))return true
     if(!this.active)return false
     sweep.copy(key).multiplyScalar(-(2*sphere.radius+2)/Math.max(.3,key.y))
     for(const plane of fr.planes)
       if(plane.distanceToPoint(sphere.center)+Math.max(0,plane.normal.dot(sweep)) < -sphere.radius)return false
     return true
   }
 }
}

// A 48 m world lattice. Move only whole cells beyond the fade radius.
// Neither camera matrices nor player height enter a particle trajectory.
const overheadParticle=`
 vec2 worldCell(vec2 seed,vec2 origin){
   return seed+48.*floor((origin-seed)/48.+.5);
 }
 float cellFade(vec2 delta){
   return 1.-smoothstep(19.,23.95,max(abs(delta.x),abs(delta.y)));
 }
`
function particleTerrain(T,heights,w,h,x,z,step){
  // Pack survey elevation into two linearly filtered bytes (1/128 m).
  const bytes=new Uint8Array(w*h*4)
  for(let i=0;i<w*h;i++){
    const v=Math.max(0,Math.min(65535,Math.round((heights[i]+96)*128)))
    bytes[4*i]=v>>8;bytes[4*i+1]=v&255
  }
  const map=new T.DataTexture(bytes,w,h)
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
  return {soilMap:{value:map},survey:{value:new T.Vector4(x-step/2,z-step/2,1/(step*w),1/(step*h))}}
}

// Event lights never change Three's light count. The same three slots feed the
// same shader on the beach, inland and at the summit, including when muted.
function islandLight(T,clock){
 const pulses=Array.from({length:3},()=>({point:new T.Vector4(),until:0,start:0,power:0,kind:''}))
 const uniforms={islandClock:clock,lamps:{value:pulses.map(p=>p.point)},lightCount:{value:0}}
 function flash(kind,p,source){
   if(!p||!Number.isFinite(p.x+p.y+p.z))return
   const warm=kind==='fire',blast=kind==='boom',white=kind==='flash'
   const slot=pulses.reduce((a,b)=>a.until<=b.until?a:b)
   const seconds=white?.32:warm?4.7:blast?.54:.135
   slot.source=source;slot.start=clock.value;slot.until=slot.start+seconds;slot.kind=kind
   slot.point.set(p.x,p.y+(warm?.62:blast?.92:.28),p.z,0)
   slot.power=white?-4:warm?.83:blast?2.45:.61
 }
 function update(receiver){
   let live=0
   const free=[]
   for(const p of pulses){
     const dt=clock.value-p.start
     const f=Math.max(0,1-dt/(p.until-p.start||1))
     const flutter=.81+.11*Math.cos(23*dt)+.08*Math.sin(13*dt)
     if(p.source)p.point.copy(p.source)
     p.point.w=p.kind==='fire'?(p.source?.w??1)*p.power*flutter*Math.min(1,f*4):p.power*f*f
     if(Math.abs(p.point.w)>.001)live++
     else free.push(p.point)
   }
   // The existing fixed three slots also illuminate sustained game camp
   // fires. Actual action flashes always take precedence; no new renderer
   // light program, shadows, geometry, or combat rules.
   if(free.length&&receiver){
     const camp=globalThis.FieldCampArt?.lightSources?.(receiver)||[]
     for(let i=0;i<Math.min(camp.length,free.length);i++){
       const q=camp[i],flicker=.90+.064*Math.sin(clock.value*8.2+i*2.7)+.035*Math.cos(clock.value*13.9+i);
       free[i].set(q.x,q.y,q.z,.94*q.power*flicker);live++
     }
   }
   uniforms.lightCount.value=live
 }
 const shader=`
 uniform float islandClock,lightCount;
 uniform vec4 lamps[3];
 vec3 relight(vec3 col,vec3 world){
   if(lightCount<.5)return col;
   for(int i=0;i<3;i++){
     vec3 toBulb=world-lamps[i].xyz;
     float energy=abs(lamps[i].w);
     float r2=dot(toBulb,toBulb);
     float attenuation=energy*(1.-smoothstep(3.,16.+energy*18.,r2))/(1.+.39*r2);
     col+=(lamps[i].w<0.?vec3(.77,.91,1.):vec3(1.,.361,.065))*attenuation*(.36+col*.85);
   }
   return col;
 }
 // Approximate diffuse interreflection from local colour at similar depths.
 vec3 indirectTap(vec2 d,float z0){
   vec2 q=clamp(v+d*px,0.,1.);
   float dz=z0-linearDepth(texture2D(depth,q).r);
   float weight=smoothstep(.03,.4,dz)*(1.-smoothstep(.85,2.4,dz));
   return texture2D(img,q).rgb*weight;
 }
 vec3 radiance(vec3 c,float eye,float ao){
   if(eye>68.||ao<.03)return c;
   vec2 d=vec2(4.,3.);
   vec3 tap=indirectTap(d,eye)+indirectTap(-d,eye)+indirectTap(vec2(-d.x,d.y),eye)+indirectTap(vec2(d.x,-d.y),eye);
   return c+.061*tap*min(1.,ao)*(1.-smoothstep(30.,68.,eye))*(1.-smoothstep(.07,.53,c));
 }`
 return {flash,uniforms,update,shader}
}

// Both the pollen and the night insects drift in world space. No per-frame
// buffer uploads and no change to the physical foliage or the combat layers.
function makeBreeze(T,scene,clock,sky,terrain){
 const center={value:new T.Vector3()},travel=new T.Vector3()
 const data={...sky.shared,...terrain,center,t:clock,travel:{value:travel}}
 let previous=clock.value
 let seed=21771
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function field(count,lines,vertexShader,fragmentShader,name){
   const geo=new T.BufferGeometry(),pts=[],end=[]
   for(let i=0;i<count;i++){
     const x=139*random(),y=random()*91,z=201*random()
     pts.push(x,y,z);end.push(0)
     if(lines){pts.push(x,y,z);end.push(1)}
   }
   geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   geo.setAttribute('tail',new T.Float32BufferAttribute(end,1))
   const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:data,
    vertexShader:sky.uniforms+tradeWind+overheadParticle+`
     uniform sampler2D soilMap;uniform vec4 survey;
     float surveyedAltitude(vec2 xz){
       return dot(texture2D(soilMap,(xz-survey.xy)*survey.zw).rg,vec2(510.,1.9921875))-96.;
     }
     float altitude(vec2 xz){return max(0.,surveyedAltitude(xz));}
     // Terrestrial insects, pollen and shed leaves never float out over
     // deep ocean. Rain uses the original (sea-level-clamped) altitude.
     float terrestrialMotes(vec2 xz){return smoothstep(.025,.25,surveyedAltitude(xz));}
     attribute float tail;uniform vec3 center,travel;uniform float t;varying vec4 tint;
    `+vertexShader,
    fragmentShader:'varying vec4 tint;'+fragmentShader})
   const mesh=lines?new T.LineSegments(geo,mat):new T.Points(geo,mat)
   mesh.name=name;mesh.frustumCulled=mesh.visible=false;mesh.renderOrder=5;scene.add(mesh)
   return mesh
 }
 const motes=field(720,false,`
 void main(){
   float flutter=.5+.5*sin(position.z+1.7*t);
   float dark=dayPhase.z,tag=step(.73,fract(position.x)),leaf=tag*(1.-dark);
   vec2 offset=vec2(.35,.113)*(t+tag*.7*travel.z)+vec2(.46*sin(.9*t+position.y),.33*flutter);
   vec2 xz=worldCell(position.xz+offset,center.xz);
   float y=mod(position.y-travel.z*.78*tag,4.7)+.21*flutter;
   vec3 p=vec3(xz.x,altitude(xz)+y,xz.y);
   p.x+=.39*leaf*windField(p.xz,t);
   float f=cellFade(xz-center.xz)*smoothstep(.0,.44,y)*(1.-smoothstep(3.9,4.72,y));
   float pulse=.14+.86*pow(flutter,3.);
   vec3 color=mix(mix(vec3(1.,.79,.325),vec3(.633,.28,.05),leaf),vec3(1.37,1.98,.39),dark);
   tint=vec4(color,f*terrestrialMotes(p.xz)*(.2+.49*pulse+.24*leaf+.21*dark)*(1.-.85*weather.x));
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   gl_PointSize=clamp(2.+dark*6.+leaf*(1.9+3.*flutter),1.,10.);
 }`,`
 void main(){
   vec2 q=gl_PointCoord-.5;
   float halo=step(1.,tint.g);
   float a=mix(1.-smoothstep(.14,.46,length(q)),exp(-15.*dot(q,q)),halo);
   gl_FragColor=vec4(tint.rgb,a*tint.a);
 }`,'Светлячки, листва и пыльца')
 const rain=field(5900,true,`
 void main(){
   float speed=10.4+3.1*fract(position.z);
   float dust=squall.x;
   float speedScale=1.+.38*squall.y;
   vec3 velocity=vec3(2.+1.35*weather.w,-speed*speedScale,.91);
   float lift=sin(t*2.9+position.y);
   vec3 drift=vec3(travel.x,-speed*travel.y,.91*t)+vec3(1.,0.,.39)*squall.w;
   velocity+=vec3(1.,0.,.39)*squall.z*13.;
   if(dust>.01){
     drift.y=0.;
     velocity.y=lift*1.45;
   }
   vec2 xz=worldCell(position.xz+drift.xz,center.xz);
   float height=altitude(xz);
   float y=mod(position.y+drift.y-height,19.)-1.;
   if(dust>.01)y=fract(position.z)*fract(position.z)*5.2+.49*lift+.15;
   vec3 drop=vec3(xz.x,height+y,xz.y);
   float fade=cellFade(xz-center.xz)*smoothstep(-1.,.18,y)*(1.-smoothstep(15.,18.,y));
   float a=fade*min(1.13,weather.x)*(.46-.31*tail);
   tint=vec4(.64,.796,.91,a*(1.+squall.y*.32));
   if(dust>.01)tint=vec4(mix(vec3(.86,.47,.21),vec3(1.,.88,.59),fract(position.x))*(1.-dayPhase.z*.54),
     fade*dust*(.62-.49*tail)*(1.-smoothstep(1.,5.,y)));
   gl_Position=projectionMatrix*viewMatrix*vec4(drop+velocity*tail*mix(.026,.015,dust),1.);
 }`,'void main(){gl_FragColor=tint;}','Ливень')
 return (p,open)=>{
   if(p)center.value.copy(p)
   // Integrate changing wind, fall speed and daylight. Multiplying the
   // latest velocity by total elapsed time caused jumps during storms.
   const dt=Math.max(0,clock.value-previous)
   previous=clock.value
   travel.x+=dt*(2+1.35*sky.rain.w)
   travel.y+=dt*(1+.38*(sky.squall?.y||0))
   travel.z+=dt*(1-(sky.solar?.z||0))
   const force=sky.squall?.z||0
   motes.visible=!!(p&&open&&force<.1&&p.y<65&&p.z>1910&&p.z<2520&&p.y>-.6&&sky.region.z<.4)
   rain.visible=!!(p&&open&&(sky.rain.x>.01||sky.squall?.x>.01)&&p.y<146)
 }
}
// All materials share these uniform objects. A change of hour, rain intensity or
// quality is an update of numbers only, including when a district first appears.
function islandSky(T,clock){
 const solar=new T.Vector4(),rain=new T.Vector4(),region=new T.Vector4()
 const sun=new T.Vector3(),key=new T.Vector3(),tone=new T.Color()
 const squall=new T.Vector4()
 const shared={squall:{value:squall},sunAxis:{value:sun},dayPhase:{value:solar},weather:{value:rain},biome:{value:region}}
 const uniforms=`
 uniform vec3 sunAxis;
 uniform vec4 dayPhase,weather,biome,squall;
 // DayPhase = daylight, horizon glow, moonlight, dawn. Weather = drops,
 // retained surface water, lightning and cloud cover.
 `
 const {sin,cos,PI,min,max,exp,abs}=Math
 const smooth=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const times=['Цикл','Рассвет','День','Закат','Ночь'],skies=['Авто','Ясно','Дождь','Гроза','Ураган','Песчаная буря']
 const setting=[0,0]
 let dt=0,previous=0
 function control(i,names,id){
   const el=document.getElementById(id)
   const label=i?'Погода':'Время'
   function sync(){el.textContent=label+' · '+names[setting[i]]}
   function change(){setting[i]=(setting[i]+1)%names.length;sync()}
   el.onclick=change;sync()
   return change
 }
 const nextTime=control(0,times,'daySetting'),nextWeather=control(1,skies,'rainSetting')
 document.addEventListener('keydown',e=>{
   if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||!e.shiftKey||KordaTitle.active)return
   if(e.code==='KeyT')nextTime()
   if(e.code==='KeyY')nextWeather()
 })
 let sunrise
 function update(p,wet,desert,indoors,landfall=false,harbourPass=false,seaFront=0){
   const time=clock.value
   dt=max(0,min(.25,time-previous));previous=time
   if(landfall&&!harbourPass)sunrise=time
   const hour=harbourPass?6.46:landfall?6.24:[((sunrise==null?14.55+time/48:6.24+(time-sunrise)/48))%24,6.35,13.8,17.68,22][setting[0]]
   const angle=(hour-6)*PI/12,alt=sin(angle)
   const night=1-smooth(-.29,.046,alt)
   const glow=(1-smooth(.065,.52,abs(alt)))*(1-night)
   const dawn=glow*smooth(-.1,.3,cos(angle))
   solar.set(1-night,glow,night,dawn)
   const peak=(1-smooth(1995,2160,p.z))*smooth(24,93,p.y)
   const wood=exp(-(((p.x-1118)/128)**2+((p.z-2240)/101)**2))
   region.set(wood*(1-wet),wet,desert,peak)
   const front=.5+.5*cos((time-175)*2*PI/341+.007*(p.x-1080)-.003*(p.z-2480))
   // Two independent fronts. Integrate drift so particles do not teleport
   // when a gust arrives or the player crosses a biome boundary.
   const mode=landfall||harbourPass?1:setting[1],auto=mode===0
   const cyclone=.5+.5*cos((time-440)*2*PI/863)
   const sand=indoors?0:mode===5?1:auto?smooth(.48,.92,desert)*smooth(.81,.985,front):0
   const hurricane=indoors?0:max(seaFront,mode===4?1:auto?smooth(.951,.999,cyclone)*smooth(.83,.986,front)*(1-sand):0)
   const gust=(.72+.18*sin(time*1.52)+.1*sin(time*3.13))*(sand+hurricane)*(reduced.matches?.42:1)
   squall.set(sand,hurricane,gust,squall.w+dt*gust*13)
   const rainfall=auto?smooth(.87,.981,front)*(1-.92*desert)*(1-sand):mode===2?.72:mode===3||mode===4?1:0
   const raininess=max(hurricane,rainfall)
   const thunder=mode===3||hurricane>.7||(auto&&front>.967&&desert<.56)
   const snow=smooth(69,92,p.y)*(1-smooth(2050,2120,p.z))
   const strength=raininess*(1-snow)*(1+.74*hurricane)
   const cover=max(.78*sand,hurricane,auto?.34*peak:0,auto?smooth(.68,.982,front)*(.89-.64*desert):raininess)
   const beat=(time+4.4)%(hurricane>.7?9.8:16.7)
   const lightning=thunder&&!indoors&&!reduced.matches?exp(-6*beat)+.52*exp(-16*abs(beat-.35)):0
   rain.set(indoors?0:strength,max(min(1,strength),rain.y*exp(-dt*(1/32+sand*.45)))*(indoors?0:1),lightning,cover)
   // Keep the solar and shadow directions close at low sun without letting
   // the shadow camera graze the ground. Rotate towards moonlight at twilight.
   sun.set(.89*cos(angle)-.27*alt,max(.065,alt),.48+.44*abs(cos(angle)))
   sun.lerp(key.set(-.42,.66,-.81),night).normalize()
   key.copy(sun);key.y=max(.34,key.y);key.normalize()
 }
 function paint(scene,hemi,direct){
   const night=solar.z,dawn=solar.w,glow=solar.y,storm=rain.w
   const hue=(dst,hex,t)=>dst.lerp(tone.setHex(hex),t)
   const sky=hemi.color.setHex(0xc0e1ff),bounce=hemi.groundColor.setHex(0xf0cdab)
   hue(sky,0xacc7ff,region.w);hue(sky,0xadf1da,region.y*.54)
   hue(sky,0xffaca2,glow*.42);hue(sky,0xdbbcff,dawn*.46)
   hue(sky,0x9dafe7,night);hue(sky,0xaabbd5,.65*storm)
   hue(bounce,0x91c996,region.x*.77);hue(bounce,0x738b92,region.y*.85)
   hue(bounce,0xafcafa,region.w);hue(bounce,0xffb76a,region.z)
   hue(bounce,0x625e97,night)
   hemi.intensity=(1.61-.84*night+.19*storm)*(1-.06*region.x)+rain.z*.88
   const solarColor=direct.color.setHex(0xffedcb)
   hue(solarColor,0xffb06d,glow);hue(solarColor,0xffceb7,dawn)
   hue(solarColor,0xb4cfff,night);hue(solarColor,0xc0dcfa,storm*.61)
   direct.intensity=(2.76-.25*glow-1.85*night)*(1-.75*storm)+rain.z*2.35
   const fog=scene.fog.color.setHex(0xb9dbef)
   hue(fog,0x74bebb,region.y*.76);hue(fog,0xdbe0ff,region.w)
   hue(fog,0xffdea6,region.z*.79);hue(fog,0xffb592,glow*.89)
   hue(sky,0xf2bc87,squall.x*.86);hue(solarColor,0xffad59,squall.x)
   hue(sky,0x687d97,squall.y*.8)
   hue(fog,0x997ec0,dawn*.42);hue(fog,0x8292ae,storm*.8);hue(fog,0xd59457,squall.x);hue(fog,0x58768b,squall.y);hue(fog,0x253469,night*.92)
 }
 return {shared,uniforms,sun,key,solar,region,rain,squall,paint,update}
}

// A projected patch of wind. The same phase reaches blades, shrubs and crowns.
const tradeWind=`
 float windField(vec2 p,float t){
   float band=sin(dot(p,vec2(.183,.092))-1.61*t);
   float curl=cos(dot(p,vec2(.064,-.174))-t*.52);
   return .37+.33*band+.27*curl+.16*sin(.53*p.x+.28*p.y-t*3.3);
 }
`

// Ripple rings in world space, advected with the surface at river mouths.
const rainWater=`
 vec2 dropWave(vec2 pos,float t){
   if(weather.x<.01)return vec2(0.);
   vec2 cell=floor(pos*1.61),q=fract(pos*1.61)-.5;
   vec3 r=fract(cell.xyx*vec3(.1031,.11369,.13787));
   r+=dot(r,r.yzx+19.19);
   vec3 seed=fract((r.xxy+r.yzz)*r.zyx);
   float age=fract(t*1.32+seed.y);
   q-=(seed.xz-.5)*.24;
   float x=length(q)-age*.38;
   return weather.x*q/max(.04,length(q))*(1.-age)*exp(-310.*x*x)*sin(77.*x);
 }
 vec3 waterSky(vec3 r){
   float h=smoothstep(.02,.71,r.y);
   vec3 c=mix(vec3(.82,.92,1.),vec3(.076,.302,.71),h);
   c=mix(c,mix(vec3(1.,.51,.255),vec3(.23,.125,.32),h),dayPhase.y);
   c=mix(c,vec3(.23,.298,.42),.72*weather.w);
   return mix(c,vec3(.042,.077,.19),dayPhase.z);
 }
 vec3 lagoonLight(vec3 c){
   vec3 tint=mix(vec3(1.),vec3(.94,.735,.721),dayPhase.y);
   tint=mix(tint,vec3(.437,.559,.676),weather.w);
   return c*(mix(tint,vec3(.14,.226,.39),dayPhase.z)+weather.z*.47);
 }`

// Grain on beams follows the planks. Cool grey masonry gets separate seams
// and mottling. Attach only to scenery, never to the character or pickups.
function islandSurface(material,sky){
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,sky.shared)
   shader.vertexShader='varying vec3 craftPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     vec4 craftV=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       craftV=instanceMatrix*craftV;
     #endif
     craftPosition=(modelMatrix*craftV).xyz;
     #include <project_vertex>`)
   shader.fragmentShader=sky.uniforms+`
     varying vec3 craftPosition;
     float craftHash(vec2 q){
       vec3 p=fract(q.xyx*vec3(.11369,.11951,.13787));
       p+=dot(p,p.yzx+19.19);
       return fract((p.x+p.y)*p.z);
     }
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 axis=normalize(cross(dFdx(craftPosition),dFdy(craftPosition))+vec3(.000001));
     float footprint=length(fwidth(craftPosition));
     float showDetail=1.-smoothstep(.043,.26,footprint);
     if(showDetail>.0){
       vec3 pigment=diffuseColor.rgb;
       float wood=smoothstep(.047,.154,pigment.r-pigment.b)*(1.-smoothstep(.49,.8,pigment.g));
       vec2 q=abs(axis.y)>.68?craftPosition.xz:vec2(abs(axis.x)>.68?craftPosition.z:craftPosition.x,craftPosition.y);
       float curl=sin(q.x*1.3+q.y*2.7)+.63*sin(q.x*.64-q.y*3.1);
       float streak=sin(q.y*66.+1.9*curl+.87*sin(q.y*14.37+q.x*.99));
       float fiber=craftHash(floor(vec2(q.x*3.,q.y*97.+curl)));
       float grain=(.048*streak+.17*(fiber-.5)+.047*curl)*(1.-smoothstep(.03,.126,footprint));
       vec2 brick=q*vec2(.91,2.4);
       brick.x+=floor(brick.y)*.5;
       vec2 seam=abs(fract(brick)-.5);
       float mortar=smoothstep(.468,.498,max(seam.x,seam.y));
       float block=craftHash(floor(brick));
       float pores=craftHash(floor(q*24.));
       float rock=.143*(block-.53)-.133*mortar+.136*(pores-.5);
       float mineral=1.-smoothstep(.013,.146,abs(pigment.r-pigment.g)+abs(pigment.b-pigment.g));
       outgoingLight*=1.+showDetail*(wood*grain+rock*min(mineral,1.-wood));
       float wet=weather.y*max(.18,axis.y);
       vec3 r=reflect(normalize(craftPosition-cameraPosition),axis);
       outgoingLight=outgoingLight*(1.-wet*.24)+wet*vec3(.063,.086,.117)*(.57+pow(max(.0,dot(r,sunAxis)),21.));
     }
     float lamp=smoothstep(.83,1.,diffuseColor.r)*smoothstep(.31,.53,diffuseColor.g)*(1.-smoothstep(.12,.48,diffuseColor.b));
     outgoingLight+=vec3(.91,.41,.079)*lamp*(dayPhase.z+.24*dayPhase.y);
     #include <opaque_fragment>`)
 }
 return material
}
function grassWind(material,sky,clock){
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,sky.shared,{leafClock:clock})
   shader.vertexShader=sky.uniforms+tradeWind+'uniform float leafClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec3 center=instanceMatrix[3].xyz;
     float gust=windField(center.xz,leafClock)*(1.+weather.w)+squall.z*1.8;
     float flex=max(0.,position.y);
     transformed.xz+=vec2(.348,.14)*flex*flex*gust;
     vColor.rgb*=mix(vec3(.69,.78,.76),vec3(1.13,1.04,.89),smoothstep(.02,.26,flex))*(1.-.14*weather.y);
   `)
 }
 return material
}
