// Event lights never change Three's light count. The same three slots feed the
// same shader on the beach, inland and at the summit, including when muted.
function islandLight(T,clock){
 const pulses=Array.from({length:3},()=>({point:new T.Vector4(),until:0,start:0,power:0,kind:''}))
 const uniforms={islandClock:clock,lamps:{value:pulses.map(p=>p.point)},lightCount:{value:0}}
 function flash(kind,p){
   if(!p||!Number.isFinite(p.x+p.y+p.z))return
   const warm=kind==='fire',blast=kind==='boom'
   const slot=pulses.reduce((a,b)=>a.until<=b.until?a:b)
   const seconds=warm?4.7:blast?.54:.135
   slot.start=clock.value;slot.until=slot.start+seconds;slot.kind=kind
   slot.point.set(p.x,p.y+(warm?.62:blast?.92:.28),p.z,0)
   slot.power=warm?.83:blast?2.45:.61
 }
 function update(){
   let live=0
   for(const p of pulses){
     const dt=clock.value-p.start
     const f=Math.max(0,1-dt/(p.until-p.start||1))
     const flutter=.81+.11*Math.cos(23*dt)+.08*Math.sin(13*dt)
     p.point.w=p.kind==='fire'?p.power*flutter*Math.min(1,f*4):p.power*f*f
     if(p.point.w>.001)live++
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
     float energy=lamps[i].w;
     float r2=dot(toBulb,toBulb);
     float attenuation=energy*(1.-smoothstep(3.,16.+energy*18.,r2))/(1.+.39*r2);
     col+=vec3(1.,.361,.065)*attenuation*(.36+col*.85);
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

// Drifting seeds among the flowers. One reused point buffer and no colliders.
function makeBreeze(T,scene,clock){
 const count=82,geo=new T.BufferGeometry(),v=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   v[3*i]=Math.sin(i*37.27)*104
   v[3*i+1]=Math.cos(i*13.476)*88
   v[3*i+2]=Math.cos(i*5.47)*231
 }
 geo.setAttribute('position',new T.BufferAttribute(v,3))
 const center={value:new T.Vector3()}
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:clock,center},vertexShader:`
 uniform float t;uniform vec3 center;varying float a;
 void main(){
   vec2 q=mod(position.xz-center.xz+vec2(.36,.09)*t+10.,20.)-10.;
   float y=mod(position.y,3.8)+.39*sin(t*.71+position.z);
   vec3 p=center+vec3(q.x+.52*sin(.9*t+position.y),y,q.y);
   a=(1.-smoothstep(5.,10.,length(q)))*(.4+.37*cos(t*2.35+position.y));
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   gl_PointSize=1.+2.*a;
 }`,fragmentShader:`varying float a;void main(){gl_FragColor=vec4(1.,.85,.41,a);
 #include <colorspace_fragment>
 }`})
 const motes=new T.Points(geo,mat);motes.frustumCulled=false;scene.add(motes)
 return (p,open)=>{
   motes.visible=!!(open&&p.y>1.3&&p.y<53&&p.z>1920&&p.z<2520)
   if(motes.visible)center.value.copy(p)
 }
}
