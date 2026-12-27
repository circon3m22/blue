// Orographic clouds use a repeating density volume. March only the portion of
// the view ray inside the mountain belt, up to the nearest opaque surface.
function mountainAir(T,clock){
  const n=48,data=new Uint8Array(n**3)
  let seed=21757
  for(let i=0;i<data.length;i++)data[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24
  const volume=new T.Data3DTexture(data,n,n,n)
  volume.format=T.RedFormat
  volume.minFilter=volume.magFilter=T.LinearFilter
  volume.wrapS=volume.wrapT=volume.wrapR=T.RepeatWrapping
  volume.needsUpdate=true
  const uniforms={cloudTex:{value:volume},mountainEye:{value:new T.Vector3()}}
  const shader=`
  uniform highp sampler3D cloudTex;
  uniform vec3 mountainEye;
  float vapour(vec3 p){
    vec3 advect=vec3(islandClock*.7,0.,islandClock*.29);
    vec3 q=(p-advect)*vec3(.033,.073,.036)/48.;
    float billow=texture(cloudTex,q).r*.63+texture(cloudTex,q*2.83).r*.25+texture(cloudTex,q*7.7).r*.12;
    float center=83.+9.*sin(.037*p.x-.029*p.z)+13.*sin(.019*p.z+.046*p.x);
    float base=1.-smoothstep(8.,29.,abs(p.y-center));
    float range=length((p.xz-vec2(1096.,1941.))*vec2(.55,1.14));
    return smoothstep(.34,.66,billow)*base*(1.-smoothstep(98.,157.,range));
  }
  vec3 cloudPass(vec3 c,vec3 world){
    if(mountainEye.z>2240.||mountainEye.y>345.)return c;
    vec4 n=inverseView*vec4(v*2.-1.,-1.,1.);
    vec3 start=n.xyz/n.w;
    vec3 ray=world-start;
    float reach=length(ray);
    if(reach<7.)return c;
    ray/=reach;
    float dy=abs(ray.y)<.0001?.0001:ray.y;
    vec2 cuts=(vec2(31.,135.)-start.y)/dy;
    float entry=max(ortho?2.:4.,min(cuts.x,cuts.y));
    float end=min(min(reach-2.,340.),max(cuts.x,cuts.y));
    if(end<=entry)return c;
    float ds=(end-entry)*.0833333;
    float through=1.;
    vec3 fog=vec3(0.);
    for(int i=0;i<12;i++){
      float d=entry+ds*(float(i)+.5);
      vec3 p=start+ray*d;
      float rho=vapour(p);
      if(rho<.03)continue;
      float sky=vapour(p+vec3(-4.2,6.,2.7));
      float silver=clamp(.53+.81*(rho-sky)+.23*(1.-sky),0.,1.);
      vec3 light=mix(vec3(.228,.269,.41),vec3(.986,.916,.876),silver);
      float haze=1.-exp(-.054*rho*ds*smoothstep(2.,21.,reach-d));
      fog+=light*haze*through*mix(vec3(1.),vec3(.19,.28,.52),dayPhase.z)*(1.-.43*weather.w);
      through*=1.-haze;
      if(through<.055)break;
    }
    return c*through+fog;
  }`
  // A local 16 m field of compressed snow. Shift it in whole texels as the
  // walker moves, without attaching tracks to the camera or rotating the map.
  const size=192,marks=new Uint8Array(size*size),scratch=new Uint8Array(marks.length)
  const trail=new T.DataTexture(marks,size,size,T.RedFormat)
  trail.magFilter=trail.minFilter=T.LinearFilter;trail.needsUpdate=true
  const patch=new T.Vector2(-100,-100)
  function press(x,z){
    if(Math.max(Math.abs(x-patch.x),Math.abs(z-patch.y))>6){
      const dx=Math.round((x-patch.x)*12),dz=Math.round((z-patch.y)*12)
      scratch.set(marks);marks.fill(0)
      for(let j=0;j<size;j++){
        const a=j+dz
        if(a<0||a>=size||Math.abs(dx)>=size)continue
        const src=a*size+Math.max(0,dx),dst=j*size+Math.max(0,-dx)
        marks.set(scratch.subarray(src,src+size-Math.abs(dx)),dst)
      }
      patch.x+=dx/12;patch.y+=dz/12
    }
    const u=(x-patch.x)*12+96,v=(z-patch.y)*12+96
    for(let i=Math.floor(u)-4;i<=u+4;i++)for(let j=Math.floor(v)-4;j<=v+4;j++){
      const index=i+j*size
      marks[index]=Math.max(marks[index],Math.min(255,366*Math.exp(-.226*((u-i)**2+(v-j)**2))))
    }
    trail.needsUpdate=true
  }
  const powder={snowMarks:{value:trail},snowCenter:{value:patch}}
  function flurry(scene,view){
    const pos=new Float32Array(5900*3)
    for(let i=0;i<pos.length;i++)pos[i]=data[i]*.167
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(pos,3))
    const center={value:new T.Vector3()}
    const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock,center,particleSpan:{value:view.sheet}},vertexShader:overheadParticle+`
      uniform float clock;uniform vec3 center;varying float alpha;
      void main(){
        float t=clock*(.73+.315*sin(position.z));
        vec3 delta=position+vec3(1.37*t+.46*sin(t*2.+position.x),-1.6*t,.37*t+.33*cos(t));
        vec3 q=mod(delta-center+vec3(13.,6.,13.),vec3(26.,15.,26.))-vec3(13.,6.,13.);
        alpha=(isOrthographic?1.:1.-smoothstep(6.,13.,length(q.xz)))*smoothstep(0.,2.,9.-q.y)*smoothstep(71.,98.,center.y);
        vec3 flake=center+q;
        if(isOrthographic)flake=wrapSheet(position,delta.xz-position.xz,flake.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(flake,1.);
        gl_PointSize=clamp((1.87+sin(position.x))*12./max(8.,gl_Position.w),1.,4.);
      }`,fragmentShader:`varying float alpha;
      void main(){gl_FragColor=vec4(.91,.966,1.,alpha*.9);}`})
    const flakes=new T.Points(geo,m)
    flakes.name="Снег на перевале";flakes.frustumCulled=false;flakes.visible=false;scene.add(flakes)
    return p=>{
      flakes.visible=!!(p&&p.z<2100&&p.y>71&&p.y<179)
      if(flakes.visible){
        center.value.copy(p)
        geo.setDrawRange(0,view.active?Math.min(5900,Math.ceil(view.sheetArea*1.53+140)):1500)
      }
    }
  }
  return {shader,uniforms,powder,press,flurry}
}
