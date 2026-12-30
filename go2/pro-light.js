// Shared render profile. Keep the original pixel and PRO save IDs.
const KordaPro=(()=>{
  const desktop=matchMedia('(any-pointer:fine)').matches || !matchMedia('(pointer:coarse)').matches
  const labels=Object.freeze({1:'MEDIUM',4:'PRO'})
  const read=(key='go2-south-graphics')=>{
    try{
      const value=localStorage.getItem(key)
      // Legacy clear/pixel presets share MEDIUM. Cinematic upgrades to PRO.
      if(value!=null && /^[0-4]$/.test(value))return Number(value)>=3?4:1
    }catch{}
    return desktop?4:1
  }
  const next=mode=>mode===4?1:4
  // The print grid follows CSS pixels. Device DPR only affects lighting detail.
  function cell(width,height,winter=false){
    return Math.max(1,Math.round(Math.min(height/(winter?372:334),width/206)))
  }
  // Blend across print grid boundaries instead of halving both dimensions
  // on a one-pixel resize. MEDIUM shades once per output texel.
  function medium(w,h,winter=false){
    const target=Math.min(h/(winter?372:334),w/206)
    const whole=Math.floor(target),blend=Math.max(0,Math.min(1,(target-whole-.25)*2))
    return Math.max(1,whole+blend,Math.sqrt(w*h/840000),Math.max(w,h)/4096)
  }
  function supersample(renderer,width,height){
    const limit=renderer.capabilities.maxTextureSize
    const budget=renderer.economy?840000:desktop?6200000:2560000
    return width*height*4<=budget&&2*Math.max(width,height)<=limit?2:1
  }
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
      float radius=1.89+min(10.5,gap/max(count,1.)*210.);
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
  // The HDR target is opaque. During its colour pass only, reserve alpha
  // for surface reflectivity. Transparent overlays naturally attenuate it.
  const surfaces={value:false}
  function coating(material,amount){
    material.uniforms.proSurfaces=surfaces
    material.fragmentShader='uniform bool proSurfaces;\n'+material.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\n if(proSurfaces)gl_FragColor.a=1.-clamp('+amount+',0.,1.);')
  }
  // Distances are reconstructed in metres, including in the top-down camera.
  // Pick the shorter tangent at silhouettes to avoid normals across depth gaps.
  const shader=`
    // Split tone before palette quantisation. Keep paper whites neutral.
    vec3 kordaGrade(vec3 rgb){
      float y=clamp(dot(rgb,vec3(.2126,.7152,.0722)),0.,1.);
      float mid=4.*y*(1.-y);
      vec3 tint=mix(vec3(-.028,.009,.046),vec3(.052,.012,-.037),smoothstep(.24,.76,y));
      return clamp(mix(vec3(y),rgb,1.+.065*mid)+mid*(tint+.056*(y-.5)),0.,1.);
    }
    uniform bool proMode,photoPrint;
    uniform mat4 proProjection,proClip;
    uniform vec3 proKey,proTint;
    uniform highp sampler2D proAir;
    uniform bool airEnabled,bloomEnabled,proIndoor;
    uniform highp sampler2D proSun,proBloom,proHalo;
    uniform mat4 sunFromView;
    uniform vec3 proUp;
    uniform float sunStrength;
    #include <packing>
    // The same shadow projection as the fog. Fade to neutral lighting where
    // the moving shadow atlas ends, including in wide travelling shots.
    float sunTap(vec3 q,vec2 offset){
      float depthAt=unpackRGBAToDepth(texture2D(proSun,q.xy+offset));
      return smoothstep(-.00042,.00012,depthAt-q.z);
    }
    float visibilityAt(vec3 p,vec3 n){
      if(sunStrength<=0.)return .5;
      vec3 q=(sunFromView*vec4(p+n*.034,1.)).xyz;
      vec3 edge=abs(q-.5);
      float border=max(edge.z,max(edge.x,edge.y));
      if(border>=.5)return .5;
      vec2 d=vec2(1.38,.67)/vec2(textureSize(proSun,0));
      vec2 e=vec2(-d.y,d.x);
      float lit=.25*(sunTap(q,d)+sunTap(q,-d)+sunTap(q,e)+sunTap(q,-e));
      return mix(lit,.5,smoothstep(.415,.5,border));
    }
    vec3 diffusion(highp sampler2D layer){
      vec2 d=vec2(.82)/vec2(textureSize(layer,0));
      vec2 e=vec2(d.x,-d.y);
      vec3 c=.36*texture2D(layer,v).rgb+.16*(texture2D(layer,v+d).rgb+
        texture2D(layer,v-d).rgb+texture2D(layer,v+e).rgb+texture2D(layer,v-e).rgb);
      return 4.*c*c;
    }
    // Bilateral reconstruction. A nearby shoulder must not inherit haze
    // from a bright clearing behind it, even at a one-pixel silhouette.
    vec3 inScattering(float eye){
      if(!airEnabled)return vec3(0.);
      ivec2 size=textureSize(proAir,0);
      vec2 tex=v*vec2(size)-.5,f=fract(tex);
      float z=clamp(log2(1.+eye)/8.,0.,1.);
      vec3 sum=vec3(0.);
      float total=0.;
      for(int y=0;y<2;y++)for(int x=0;x<2;x++){
        ivec2 tap=clamp(ivec2(floor(tex))+ivec2(x,y),ivec2(0),size-1);
        vec4 a=texelFetch(proAir,tap,0);
        float w=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y);
        float diff=(z-a.a)*126.;
        w/=1.+diff*diff;
        sum+=w*a.rgb*a.rgb;total+=w;
      }
      return sum/max(.18,total);
    }
    // Resolve linear HDR within the print cell. The depth/lighting buffer
    // stays at full resolution, independent of the visible ink grid.
    vec3 proSample(bool hero){
      vec2 span=px*(hero?.5:1.);
      vec2 taps=span*vec2(textureSize(img,0));
      if(min(taps.x,taps.y)<1.5)return texture2D(img,v).rgb;
      vec2 d=span*.25;
      return .25*(texture2D(img,v-d).rgb+texture2D(img,v+d).rgb+
        texture2D(img,v+vec2(-d.x,d.y)).rgb+texture2D(img,v+vec2(d.x,-d.y)).rgb);
    }
    vec3 proPoint(vec2 uv){
      // Even-sized cells straddle texels. Reconstruct the centre of the
      // texel actually read, or tangent estimates can stripe flat water.
      ivec2 size=textureSize(depth,0);
      ivec2 sampleAt=clamp(ivec2(floor(uv*vec2(size)+.001)),ivec2(0),size-1);
      vec2 centre=(vec2(sampleAt)+.5)/vec2(size);
      // View space avoids subtracting two large island coordinates on mobile.
      vec4 p=proProjection*vec4(centre*2.-1.,texelFetch(depth,sampleAt,0).r*2.-1.,1.);
      return p.xyz/max(p.w,.000001);
    }
    vec3 proTangent(vec3 p,vec2 centre,vec2 du){
      vec3 a=p-proPoint(centre-du),b=proPoint(centre+du)-p;
      return dot(a,a)<dot(b,b)?a:b;
    }
    // Trace only coated fragments. Use a growing stride and refine the
    // first depth crossing. Misses retain the underlying sky or local probe.
    vec2 projectView(vec3 p){
      vec4 q=proClip*vec4(p,1.);
      return q.xy*(.5/max(.0001,q.w))+.5;
    }
    vec3 reflectedScene(vec3 base,vec3 p,vec3 n,float gloss,vec2 texel){
      vec3 incident=ortho?vec3(0.,0.,-1.):normalize(p);
      float cosine=clamp(-dot(incident,n),0.,1.);
      vec3 ray=reflect(incident,n),origin=p+n*.036;
      float nearT=.034;
      const int count=${desktop?18:11};
      for(int k=1;k<=count;k++){
        float f=float(k)/float(count);
        float farT=.06+f*(.81+5.25*f);
        vec3 q=origin+ray*farT;
        vec2 st=projectView(q);
        if(q.z>=-.05||max(abs(st.x-.5),abs(st.y-.5))>.498)break;
        float gap=proPoint(st).z-q.z;
        if(gap>.018){
          // Do not reflect the back of a wall from across a depth gap.
          if(gap>2.65)break;
          for(int j=0;j<4;j++){
            float mid=(nearT+farT)*.5;
            vec3 hit=origin+ray*mid;
            vec2 uv=projectView(hit);
            if(proPoint(uv).z>hit.z){farT=mid;st=uv;}
            else nearT=mid;
          }
          float dz=proPoint(st).z-origin.z-ray.z*farT;
          float visibility=1.-smoothstep(.38,2.,dz);
          visibility*=1.-smoothstep(3.,6.,farT);
          visibility*=1.-smoothstep(.435,.499,max(abs(st.x-.5),abs(st.y-.5)));
          // Broader reflections on rough stone than on clear ice.
          vec2 b=texel*(1.+farT*(2.-1.4*gloss));
          vec3 echo=texture2D(img,st).rgb*.4;
          echo+=.15*(texture2D(img,st+b).rgb+texture2D(img,st-b).rgb
               +texture2D(img,st+b*vec2(-1.,1.)).rgb+texture2D(img,st+b*vec2(-1.,1.)).rgb);
          float fresnel=.33+.52*pow(1.-cosine,4.);
          return mix(base,min(echo,vec3(3.5)),gloss*fresnel*visibility);
        }
        nearT=farT;
      }
      return base;
    }
    // Keep lighting at native resolution. Share a little colour within
    // each pixel block, fading out at depth breaks to preserve silhouettes.
    vec3 proPixel(vec3 col){
      float block=clamp(floor(1./(px.y*650.)+.5),2.,4.);
      vec2 anchor=(floor(v/(px*block))*block+floor(block*.5)+.5)*px;
      anchor=clamp(anchor,px*.5,1.-px*.5);
      float dz=abs(proPoint(anchor).z-proPoint(v).z);
      float amount=.28*(1.-smoothstep(.055,.32,dz));
      return col+amount*clamp(texture2D(img,anchor).rgb-col,vec3(-.32),vec3(.32));
    }
    vec3 proLight(vec3 rgb,float eye,float farClip){
      vec3 col=max(vec3(0.),rgb);
      vec2 texel=1./vec2(textureSize(depth,0));
      mat2 spin=mat2(-.737369,.67549,-.67549,-.737369);
      vec2 dir=vec2(.8,.6);
      if(eye<min(125.,farClip*.998)){
        vec2 centre=(floor(v/texel+.001)+.5)*texel;
        vec3 p=proPoint(centre);
        vec3 dx=proTangent(p,centre,vec2(2.*texel.x,0.))*.5,dy=proTangent(p,centre,vec2(0.,2.*texel.y))*.5;
        vec3 n=cross(dx,dy);
        n/=max(length(n),.0000001);
        float gloss=clamp(1.-texture2D(img,centre).a,0.,1.);
        if(gloss>.04&&eye<68.)col=reflectedScene(col,p,n,gloss,texel);
        float radius=clamp(1.48/max(.001,min(length(dx),length(dy))),4.,96.);
        float ao=0.;
        vec3 bounceLight=vec3(0.);
        for(int k=0;k<${desktop?24:12};k++){
          float r=(float(k)+.5)/${desktop?24:12}.;
          vec2 uv=clamp(centre+dir*texel*(1.5+radius*r*r),texel,1.-texel);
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
        col*=exp(-vec3(.129,.116,.099)*${desktop?1:2}.*ao*fade);
        col+=sqrt(col)*bounceLight*${desktop?".061":".122"}*fade;
        // Fresnel catches on grazing facets. Link the rim to the actual
        // sun direction and the local occlusion, including in top view.
        vec3 viewDir=ortho?vec3(0.,0.,1.):normalize(-p);
        float grazing=1.-clamp(dot(n,viewDir),0.,1.);
        float key=max(0.,dot(proKey,n));
        float lit=visibilityAt(p,n);
        float exposure=fade/(1.+${desktop?".42":".84"}*ao);
        vec3 reflected=reflect(-viewDir,n);
        float sky=smoothstep(-.12,.8,dot(proUp,reflected));
        float fresnel=grazing*grazing;
        // Skylight in the shade, direct light on the exposed side only.
        vec3 shadow=vec3(.65,.78,.96);
        vec3 direct=vec3(1.)+vec3(.52,.36,.15)*(.32+.68*key);
        col*=mix(vec3(1.),mix(shadow,direct,lit),sunStrength*fade);
        float flash=pow(clamp(dot(reflected,proKey),0.,1.),mix(24.,86.,gloss));
        col+=proTint*lit*exposure*key*(.56*fresnel*sqrt(col)+flash*(.032+1.24*gloss));
        if(!proIndoor)col+=vec3(.14,.26,.42)*sky*gloss*exposure*sunStrength*(.13+.87*fresnel);
      }
      col+=inScattering(eye);
      if(bloomEnabled){
        vec3 nearGlow=diffusion(proBloom),farGlow=diffusion(proHalo);
        vec3 glow=nearGlow*.15+farGlow*vec3(.24,.205,.18);
        col+=glow*(proIndoor?1.32:1.)/(1.+col);
      }
      float y=dot(col,vec3(.2126,.7152,.0722));
      float toe=1.-smoothstep(.055,.34,y);
      col*=1.135-vec3(.375,.304,.227)*toe;
      col+=sqrt(col)*vec3(.009,.013,.021)*toe;
      float peak=max(col.r,max(col.g,col.b));
      float shoulder=max(0.,peak-.58);
      col*=(min(peak,.58)+shoulder/(1.+shoulder/.42))/max(.00001,peak);
      col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),.21*smoothstep(.76,3.8,y));
      return col;
    }
  `
  return {labels,desktop,read,next,scale,cell,medium,supersample,shadow,penumbra,surfaces,coating,shader}
})()
