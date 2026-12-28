// Shared render profile. Keep the four existing save values stable.
const KordaPro=(()=>{
  const desktop=matchMedia('(any-pointer:fine)').matches || !matchMedia('(pointer:coarse)').matches
  const labels=['3D','Пиксели','Крупные пиксели','Cinematic']
  labels.push('PRO')
  const read=(key='go2-south-graphics')=>{
    try{
      const value=Number(localStorage.getItem(key)??(desktop?4:1))
      if(Number.isInteger(value)&&labels[value])return value
    }catch{}
    return desktop?4:1
  }
  const next=mode=>(mode+1)%labels.length
  function scale(renderer,photo=false){
    const limit=renderer.capabilities.maxTextureSize
    const budget=!desktop||limit<8192?2560000:8388608
    return Math.min(Math.max(photo?2:1,devicePixelRatio),Math.sqrt(budget/(innerWidth*innerHeight)),limit/Math.max(innerWidth,innerHeight))
  }
  const base=new WeakMap()
  function shadow(renderer,light,on,normalSize){
    const s=light.shadow
    if(!base.has(s))base.set(s,{size:s.mapSize.x,radius:s.radius})
    const original=base.get(s)
    const limit=renderer.capabilities.maxTextureSize
    const size=on?Math.min(limit,!desktop||limit<8192?2048:4096):normalSize??original.size
    // Radii above 9 opt this directional light into the blocker search.
    s.radius=on?12:original.radius
    if(s.mapSize.x===size)return
    s.map?.dispose()
    s.map=null
    s.mapSize.setScalar(size)
    s.needsUpdate=true
  }
  // Insert into Three's directional getShadow before its standard PCF branch.
  // Search for blockers in light space. Treetops cast broader penumbrae
  // than roots. No time-varying noise or jitter on camera movement.
  const penumbra=`
    #if !defined(SHADOWMAP_TYPE_VSM) && !defined(USE_REVERSED_DEPTH_BUFFER)
    if(shadowRadius>9.){
      vec2 texel=1./shadowMapSize;
      mat2 spin=mat2(-.737369,.67549,-.67549,-.737369);
      vec2 dir=vec2(1.,0.);
      float gap=0.,count=0.;
      for(int k=0;k<12;k++){
        vec2 uv=shadowCoord.xy+dir*texel*sqrt(float(k)) * 2.45;
        float blocker=unpackRGBAToDepth(texture2D(shadowMap,uv));
        float dz=shadowCoord.z-blocker;
        float hit=step(.00045,dz);
        gap+=hit*dz;
        count+=hit;
        dir=spin*dir;
      }
      float radius=1.35+min(9.5,gap/max(count,1.)*210.);
      float visibility=0.;
      for(int k=0;k<${desktop?28:12};k++){
        vec2 tap=dir*sqrt((float(k)+.5)/${desktop?28:12}.);
        visibility+=texture2DCompare(shadowMap,shadowCoord.xy+tap*texel*radius,shadowCoord.z-.000021*length(tap)*radius);
        dir=spin*dir;
      }
      return mix(1.,visibility/${desktop?28:12}.,shadowIntensity);
    }
    #endif
   `
  // Distances are reconstructed in metres, including in the top-down camera.
  // Pick the shorter tangent at silhouettes to avoid normals across depth gaps.
  const shader=`
    uniform bool proMode;
    vec3 proPoint(vec2 uv){
      vec4 p=inverseView*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
      return p.xyz/max(p.w,.000001);
    }
    vec3 proTangent(vec3 p,vec2 du){
      vec3 a=p-proPoint(v-du),b=proPoint(v+du)-p;
      return dot(a,a)<dot(b,b)?a:b;
    }
    vec3 proLight(vec3 rgb,float eye,float farClip){
      vec3 col=max(vec3(0.),rgb);
      mat2 spin=mat2(-.737369,.67549,-.67549,-.737369);
      vec2 dir=vec2(.8,.6);
      if(eye<min(125.,farClip*.998)){
        vec3 p=proPoint(v);
        vec3 dx=proTangent(p,vec2(px.x,0.)),dy=proTangent(p,vec2(0.,px.y));
        vec3 n=cross(dx,dy);
        n/=max(length(n),.0000001);
        float radius=clamp(1.48/max(.001,min(length(dx),length(dy))),4.,96.);
        float ao=0.;
        vec3 bounceLight=vec3(0.);
        for(int k=0;k<${desktop?24:12};k++){
          float r=(float(k)+.5)/${desktop?24:12}.;
          vec2 uv=clamp(v+dir*px*(1.5+radius*r*r),px,1.-px);
          vec3 delta=proPoint(uv)-p;
          float d=length(delta);
          float angle=max(0.,(dot(n,delta)-.012)/max(d,.001)-.06);
          float weight=angle*(1.-smoothstep(.14,1.8,d));
          ao+=weight;
          bounceLight+=min(texture2D(img,uv).rgb,vec3(2.))*weight;
          dir=spin*dir;
        }
        float fade=1.-smoothstep(68.,125.,eye);
        // Keep transparent water above the depth of the seabed luminous.
        fade*=1.-.72*smoothstep(.04,.34,min(col.g,col.b)-col.r);
        col*=exp(-vec3(.132,.12,.099)*${desktop?1:2}.*ao*fade);
        col+=sqrt(col)*bounceLight*${desktop?".043":".086"}*fade;
      }
      // Scatter only highlights, before tone mapping the linear HDR buffer.
      vec3 glow=vec3(0.);
      for(int k=0;k<16;k++){
        float f=(float(k)+.5)/16.;
        vec3 sampleLight=texture2D(img,v+dir*px*(2.+f*f*.027/px.y)).rgb;
        glow+=min(max(sampleLight-.78,vec3(0.)),vec3(3.))*(1.-.63*f);
        dir=spin*dir;
      }
      col+=glow*.012;
      float y=dot(col,vec3(.2126,.7152,.0722));
      col*=1.08;
      float peak=max(col.r,max(col.g,col.b));
      float shoulder=max(0.,peak-.58);
      col*=(min(peak,.58)+shoulder/(1.+shoulder/.42))/max(.00001,peak);
      col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),.21*smoothstep(.76,3.8,y));
      return col*(1.-.15*dot(v-.5,v-.5));
    }
  `
  return {labels,desktop,read,next,scale,shadow,penumbra,shader}
})()
