// Shared render profile. Keep the original pixel and PRO save IDs.
const KordaPro=(()=>{
  const desktop=matchMedia('(any-pointer:fine)').matches || !matchMedia('(pointer:coarse)').matches
  const labels=Object.freeze({1:'MEDIUM',4:'PRO',5:'PRO+'})
  const read=(key='go2-south-graphics')=>{
    try{
      const value=localStorage.getItem(key)
      if(value==="5")return 5
      // Legacy clear/pixel presets share MEDIUM. Cinematic upgrades to PRO.
      if(value!=null && /^[0-4]$/.test(value))return Number(value)>=3?4:1
    }catch{}
    return desktop?4:1
  }
  const next=mode=>mode===4?5:mode===5?1:4
  // The print grid follows CSS pixels. Device DPR only affects lighting detail.
  function cell(width,height,winter=false){
    return Math.max(1,Math.round(Math.min(height/(winter?372:334),width/206)))
  }
  // Desktop PRO uses a finer, continuous print grid, not a larger GPU
  // framebuffer. Keep the existing mobile and photo/free-camera ink grid.
  function gameplayCell(width,height,winter=false){
    if(!desktop)return cell(width,height,winter)
    return Math.max(1,height/720,width/1280)
  }
  // Blend across print grid boundaries instead of halving both dimensions
  // on a one-pixel resize. MEDIUM shades once per output texel.
  function medium(w,h,winter=false){
    const target=Math.min(h/(winter?372:334),w/206)
    const whole=Math.floor(target),blend=Math.max(0,Math.min(1,(target-whole-.25)*2))
    return Math.max(1,whole+blend,Math.sqrt(w*h/840000),Math.max(w,h)/4096)
  }
  function supersample(renderer,width,height,plus=false){
    const limit=renderer.capabilities.maxTextureSize
    const budget=renderer.economy?840000:plus?(desktop?9600000:3200000):desktop?6200000:2560000
    return width*height*4<=budget&&2*Math.max(width,height)<=limit?2:1
  }
  function scale(renderer,photo=false,plus=false){
    const limit=renderer.capabilities.maxTextureSize
    const budget=!desktop||limit<8192?2560000:8388608
    // Prefer a complete 2x pass when a fractional scale would lose it.
    const dpr=Math.max(1,devicePixelRatio)
    const boost=plus&&!renderer.economy&&supersample(renderer,innerWidth*dpr,innerHeight*dpr,true)===1
    return Math.min(Math.max(photo?2:boost?1.35:1,dpr),Math.sqrt(budget/(innerWidth*innerHeight)),limit/Math.max(innerWidth,innerHeight))
  }
  const base=new WeakMap()
  function shadow(renderer,light,on,normalSize,plus=false){
    const s=light.shadow
    if(!base.has(s))base.set(s,{size:s.mapSize.x,radius:s.radius})
    const original=base.get(s)
    const limit=renderer.capabilities.maxTextureSize
    const size=on?Math.min(limit,!desktop||limit<8192?2048:4096):normalSize??original.size
    // Radii above 9 opt this directional light into the blocker search.
    s.radius=on?(plus?16:12):original.radius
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
      // No blocker in the search disk, so the filter stays inside two
      // texels. Eight taps cover that disk; tall penumbrae keep the full
      // kernel, including the wider PRO+ set.
      int samples=count==0.?8:shadowRadius>14.?${desktop?48:24}:${desktop?28:12};
      float visibility=0.;
      for(int k=0;k<samples;k++){
        vec2 tap=dir*sqrt((float(k)+.5)/float(samples));
        visibility+=texture2DCompare(shadowMap,shadowCoord.xy+tap*texel*radius,shadowCoord.z-.000021*length(tap)*radius);
        dir=spin*dir;
      }
      return mix(1.,visibility/float(samples),shadowIntensity);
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
    vec3 kordaGrade(vec3 rgb,bool winter,float duskAmount,bool hero){
      vec3 c=clamp(rgb,0.,1.);
      float y=dot(c,vec3(.2126,.7152,.0722));
      float range=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
      float mid=4.*y*(1.-y);
      float dusk=clamp(duskAmount,0.,1.);
      vec3 shadow=winter?vec3(-.033,.001,.058):mix(vec3(-.027,.012,.042),vec3(.008,-.011,.062),dusk);
      vec3 sun=winter?vec3(.038,.013,-.012):mix(vec3(.056,.018,-.033),vec3(.078,.008,-.045),dusk);
      vec3 tint=mix(shadow,sun,smoothstep(.22,.80,y));
      // Leave saturated ink, white snow and skin markings intact.
      float vibrance=(1.-smoothstep(.21,.76,range))*mid;
      float paper=1.-smoothstep(.72,.99,y);
      vec3 graded=c+(c-y)*vibrance*.10+mid*(paper*tint+.084*(y-.46));
      return clamp(mix(c,graded,hero?.45:1.),0.,1.);
    }
    uniform bool proMode,photoPrint;
    uniform bool proPlus,proSunEnabled,proGlowEnabled,proIndoor;
    uniform mat4 proShadow;
    uniform highp sampler2D proSun,proBloom;
    uniform vec3 proUp;
    uniform int proCount;
    uniform vec4 proBulbs[6];
    uniform vec3 proEmission[6];
    uniform mat4 proProjection,proClip;
    uniform vec3 proKey,proTint;
    uniform highp sampler2D proAir;
    uniform bool airEnabled;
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
    // Match Three's RGBA shadow packing. The post camera is a fullscreen
    // quad, so use the scene's view-to-light transform, including in photo.
    float litFacet(vec3 p,vec3 n,float cosine){
      if(!proSunEnabled)return 1.;
      vec3 coord=(proShadow*vec4(p+n*.034,1.)).xyz;
      float edge=max(abs(coord.x-.5),abs(coord.y-.5));
      if(edge>=.5||coord.z<0.||coord.z>1.)return 1.;
      vec2 texel=1./vec2(textureSize(proSun,0));
      vec4 decode=vec4(255./256.,255./65536.,255./16777216.,1./16777216.);
      float sum=0.;
      float bias=.00022+.00055*(1.-cosine);
      for(int i=0;i<4;i++){
        vec2 shift=vec2(i<2?-1.:1.,i%2==0?-1.:1.);
        float dz=dot(texture2D(proSun,coord.xy+texel*shift*1.35),decode)-coord.z;
        sum+=smoothstep(-bias-.00055,-bias+.00014,dz);
      }
      return mix(sum*.25,1.,smoothstep(.425,.5,edge));
    }
    // Finite local sources share the same positions and emission as the
    // volume integral. Reject lights occluded between the hit and the lamp.
    vec3 lampResponse(vec3 p,vec3 n,vec3 eyeDir,float gloss,vec3 albedo){
      vec3 result=vec3(0.);
      for(int i=0;i<6;i++){
        if(i>=proCount)break;
        vec3 delta=proBulbs[i].xyz-p;
        float d2=dot(delta,delta);
        float radius=proBulbs[i].w*1.94;
        if(d2>=radius*radius||d2<.001)continue;
        vec3 l=delta*inversesqrt(d2);
        float cosine=max(0.,dot(n,l));
        if(cosine<.01)continue;
        float visibility=1.;
        for(int j=1;j<=6;j++){
          vec3 q=p+n*.04+delta*(float(j)/7.);
          vec2 uv=projectView(q);
          if(q.z>=-.05||max(abs(uv.x-.5),abs(uv.y-.5))>.498)break;
          float dz=proPoint(uv).z-q.z;
          visibility=min(visibility,1.-smoothstep(.05,.16,dz)*(1.-smoothstep(.45,1.25,dz)));
        }
        float rough=1.-gloss;
        float spec=pow(clamp(dot(n,normalize(l+eyeDir)),0.,1.),mix(14.,88.,gloss));
        float strength=(1.-smoothstep(.36,1.,d2/(radius*radius)))/(1.+.29*d2);
        vec3 diffuse=sqrt(albedo)*(1.2+.65*rough)*cosine;
        result+=strength*proEmission[i]*(diffuse+spec*(1.7+gloss*34.))*(.13+.87*visibility);
      }
      return result;
    }
    vec3 lensLight(){
      float level=clamp(log2(float(textureSize(proBloom,0).y)/96.),-1.,2.);
      vec3 core=textureLod(proBloom,v,max(0.,level)).rgb;
      vec3 soft=textureLod(proBloom,v,level+1.6).rgb;
      vec3 wide=textureLod(proBloom,v,level+3.1).rgb;
      return .34*core*core+.32*soft*soft+.24*wide*wide;
    }
    vec3 reflectedScene(vec3 base,vec3 p,vec3 n,float gloss,vec2 texel){
      vec3 incident=ortho?vec3(0.,0.,-1.):normalize(p);
      float cosine=clamp(-dot(incident,n),0.,1.);
      vec3 ray=reflect(incident,n),origin=p+n*.036;
      float nearT=.034;
      int count=proPlus?${desktop?36:22}:${desktop?18:11};
      for(int k=1;k<=count;k++){
        float f=float(k)/float(count);
        float farT=.06+f*(.81+(proPlus?8.8:5.25)*f);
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
          visibility*=1.-smoothstep(proPlus?5.:3.,proPlus?9.5:6.,farT);
          visibility*=1.-smoothstep(.435,.499,max(abs(st.x-.5),abs(st.y-.5)));
          // Broader reflections on rough stone than on clear ice.
          vec2 b=texel*(1.+farT*(2.-1.4*gloss));
          vec3 echo=texture2D(img,st).rgb*.4;
          echo+=.15*(texture2D(img,st+b).rgb+texture2D(img,st-b).rgb
               +texture2D(img,st+b*vec2(-1.,1.)).rgb+texture2D(img,st+b*vec2(1.,-1.)).rgb);
          float fresnel=.33+.52*pow(1.-cosine,4.);
          if(proPlus){
            // Preserve narrow silhouettes on polished tiles and ice.
            echo=mix(echo,texture2D(img,st).rgb,.51*gloss);
            fresnel+=.16*gloss*(1.-fresnel);
          }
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
      float sheet=proPlus?go2WaterDepth(v):0.;
      bool water=sheet>0.&&sheet<eye+.04;
      if(water)eye=sheet;
      if(eye<min(125.,farClip*.998)){
        vec2 centre=(floor(v/texel+.001)+.5)*texel;
        vec3 p=proPoint(centre);
        vec3 dx=proTangent(p,centre,vec2(2.*texel.x,0.))*.5,dy=proTangent(p,centre,vec2(0.,2.*texel.y))*.5;
        vec3 n=cross(dx,dy);
        n/=max(length(n),.0000001);
        float gloss=clamp(1.-texture2D(img,centre).a,0.,1.);
        // Translucent waves do not write scene depth. Use their own
        // depth for occlusion, retaining fine ripples from the water shader.
        if(water){
          if(ortho)p.z=-sheet;
          else p*=sheet/max(.001,-p.z);
          n=proUp;
          gloss=.42;
        }
        if(gloss>.04&&eye<68.)col=reflectedScene(col,p,n,gloss,texel);
        float radius=clamp(1.48/max(.001,min(length(dx),length(dy))),4.,96.);
        float ao=0.,contact=0.;
        vec3 bounceLight=vec3(0.);
        int taps=proPlus?${desktop?44:24}:${desktop?24:12};
        if(water)taps=8;
        for(int k=0;k<taps;k++){
          float r=(float(k)+.5)/float(taps);
          vec2 uv=clamp(centre+dir*texel*(1.5+radius*r*r),texel,1.-texel);
          vec3 delta=proPoint(uv)-p;
          float d=length(delta);
          float angle=max(0.,(dot(n,delta)-.012)/max(d,.001)-.06);
          float weight=angle*(1.-smoothstep(.14,1.8,d));
          ao+=weight;
          if(proPlus)contact+=angle*(1.-smoothstep(.025,.35,d));
          bounceLight+=min(texture2D(img,uv).rgb,vec3(2.))*weight;
          dir=spin*dir;
        }
        float norm=${desktop?24:12}./float(taps);
        ao*=norm;
        bounceLight*=norm;
        float fade=1.-smoothstep(68.,125.,eye);
        // Keep transparent water above the depth of the seabed luminous.
        fade*=1.-.72*go2WaterAt(v);
        col*=exp(-vec3(.082,.076,.065)*${desktop?1:2}.*ao*fade);
        col+=sqrt(col)*bounceLight*${desktop?".043":".086"}*fade;
        // Fresnel catches on grazing facets. Link the rim to the actual
        // sun direction and the local occlusion, including in top view.
        vec3 viewDir=ortho?vec3(0.,0.,1.):normalize(-p);
        float grazing=1.-clamp(dot(n,viewDir),0.,1.);
        float key=clamp(dot(proKey,n),0.,1.);
        float exposure=fade/(1.+.42*ao);
        float sunlight=1.;
        if(proPlus){
          sunlight=litFacet(p,n,key);
          // Short view-space sun rays resolve occluders smaller than a shadow
          // texel. Reject off-screen hits and unrelated foreground silhouettes.
          float shade=0.;
          if(key>.08 && exposure>.02 && eye<55. && sunlight>.05 && !water){
            for(int j=1;j<=9;j++){
              float t=float(j)*float(j)*.009;
              vec3 probe=p+n*.026+proKey*t;
              vec2 uv=projectView(probe);
              if(probe.z>=-.05||max(abs(uv.x-.5),abs(uv.y-.5))>.49)break;
              float dz=proPoint(uv).z-probe.z;
              shade=max(shade,smoothstep(.012,.049,dz)*(1.-smoothstep(.09,.24,dz))*(1.-t));
            }
          }
          float local=exposure*(1.-smoothstep(36.,55.,eye));
          sunlight*=1.-shade;
          float outdoor=proIndoor?0.:1.;
          float upper=clamp(dot(n,proUp),0.,1.);
          float occlusion=contact/float(taps);
          // Cooler skylight under cover, warm penumbra on backlit edges.
          // Keep the fill proportional to local illumination at night.
          float sky=clamp(max(proTint.r,proTint.b),0.,1.)*outdoor;
          vec3 fill=vec3(.014,.042,.092)*sky*(.34+.66*upper);
          float wrap=smoothstep(-.4,.28,dot(n,proKey));
          float edge=grazing*grazing*wrap;
          col*=exp(-vec3(1.68,1.48,1.18)*occlusion*fade);
          col*=1.-.29*shade*key*local;
          col*=1.-vec3(.24,.17,.085)*sky*(1.-sunlight)*fade;
          col+=local*sqrt(col)*(fill*(1.-sunlight*key)+
            proTint*sunlight*(.072*key*key+.37*edge));
          col+=bounceLight*sqrt(col)*${desktop?".028":".056"}*fade;
          if(proCount>0)col+=lampResponse(p,n,viewDir,gloss,col)*fade;
          if(gloss>.04){
            float glint=clamp(dot(reflect(-viewDir,n),proKey),0.,1.);
            col+=proTint*sunlight*gloss*pow(glint,13.)*.16;
            col+=vec3(.036,.073,.12)*sky*gloss*upper*(.22+grazing);
          }
        }
        vec3 reflected=reflect(-viewDir,n);
        float flash=pow(max(0.,dot(reflected,proKey)),48.);
        col+=proTint*sunlight*exposure*key*(.26*grazing*grazing*sqrt(col)+flash*(.021+.58*gloss));
      }
      // Scatter only highlights, before tone mapping the linear HDR buffer.
      if(proPlus&&proGlowEnabled){
        col+=lensLight()*(proIndoor?1.26:.78);
      }else{
        vec3 glow=vec3(0.);
        for(int k=0;k<16;k++){
          float f=(float(k)+.5)/16.;
          vec3 sampleLight=texture2D(img,v+dir*texel*(2.+f*f*.027/texel.y)).rgb;
          glow+=min(max(sampleLight-.78,vec3(0.)),vec3(3.))*(1.-.63*f);
          dir=spin*dir;
        }
        col+=glow*.009;
      }
      col+=inScattering(eye)*(proPlus?1.24:1.);
      if(proPlus){
        // Compress bright sand and snow before the final paper palette.
        float luma=dot(col,vec3(.2126,.7152,.0722));
        col*=mix(.91,1.03,smoothstep(.04,.31,luma))-.15*smoothstep(.41,1.2,luma);
      }
      float y=dot(col,vec3(.2126,.7152,.0722));
      float toe=1.-smoothstep(.055,.34,y);
      col*=1.082-vec3(.247,.208,.161)*toe;
      col+=sqrt(col)*vec3(.009,.013,.021)*toe;
      float peak=max(col.r,max(col.g,col.b));
      float shoulder=max(0.,peak-.58);
      col*=(min(peak,.58)+shoulder/(1.+shoulder/.42))/max(.00001,peak);
      col=mix(col,vec3(dot(col,vec3(.2126,.7152,.0722))),.21*smoothstep(.76,3.8,y));
      return col;
    }
  `
  return {labels,desktop,read,next,scale,cell,gameplayCell,medium,supersample,shadow,penumbra,surfaces,coating,shader}
})()
// Specialize render profiles before compiling the full-screen shader. A
// MEDIUM frame never enables the PRO branch, so it needn't compile its
// raymarches, HDR lighting and samplers at all.
const KordaCompat=(()=>{
  const originals=new WeakMap()
  function specialize(material,pro,block=KordaPro.shader){
    let state=originals.get(material)
    if(!state){
      const full=material.fragmentShader
      const mark=block.indexOf('uniform bool proMode,photoPrint;')
      if(mark<0||!full.includes(block))throw new Error('GO2 profile shader signature changed')
      // Retain the common palette function, photograph flag and constant
      // disabled branches. Stubs are unreachable in MEDIUM and let both
      // winter and island share their existing pixel/post arithmetic.
      const mediumBlock=block.slice(0,mark)+`
        const bool proMode=false;
        const bool airEnabled=false;
        uniform bool photoPrint;
        vec3 proSample(bool hero){return texture2D(img,v).rgb;}
        vec3 proPixel(vec3 col){return col;}
        vec3 proLight(vec3 col,float eye,float clip){return col;}
      `
      state={full,medium:full.replace(block,mediumBlock),pro:null}
      originals.set(material,state)
    }
    if(state.pro===pro)return
    state.pro=pro
    material.fragmentShader=pro?state.full:state.medium
    material.needsUpdate=true
  }

  // Last-resort material only. Not a game graphics preset. It has a separate
  // raw shader pair and is independent of Three's MeshBasic/shadow chunk
  // program cache. Preserve texture, vertex/instance tint and alpha cutouts.
  const vertex=`
precision highp float;
uniform mat4 projectionMatrix, modelViewMatrix;
in vec3 position;
#if GO2_INSTANCE
in mat4 instanceMatrix;
#endif
#if GO2_COLOR==4
in vec4 color;
#elif GO2_COLOR==3
in vec3 color;
#endif
#if GO2_INSTANCE_COLOR
in vec3 instanceColor;
#endif
#if GO2_MAP
in vec2 uv;
uniform mat3 uvTransform;
out highp vec2 st;
#endif
out mediump vec4 tint;
void main(){
  vec4 p=vec4(position,1.);
#if GO2_INSTANCE
  p=instanceMatrix*p;
#endif
  gl_Position=projectionMatrix*modelViewMatrix*p;
  tint=vec4(1.);
#if GO2_COLOR==4
  tint*=color;
#elif GO2_COLOR==3
  tint.rgb*=color;
#endif
#if GO2_INSTANCE_COLOR
  tint.rgb*=instanceColor;
#endif
#if GO2_MAP
  st=(uvTransform*vec3(uv,1.)).xy;
#endif
}
`
  const fragment=`
precision mediump float;
uniform vec3 ink;
uniform float opacity,cutout;
in mediump vec4 tint;
#if GO2_MAP
in highp vec2 st;
uniform sampler2D diffuseMap;
#endif
out vec4 painted;
void main(){
  vec4 c=vec4(ink,opacity)*tint;
#if GO2_MAP
  c*=texture(diffuseMap,st);
#endif
  if(c.a<cutout)discard;
  // Direct default framebuffer: convert the game's linear colors to sRGB.
  vec3 rgb=max(c.rgb,vec3(0.));
  rgb=mix(rgb*12.92,1.055*pow(rgb,vec3(.41666667))-.055,step(vec3(.0031308),rgb));
  painted=vec4(clamp(rgb,0.,1.),c.a);
}
`
  function material(T,source,object){
    const attrs=object.geometry?.attributes||{}
    const color=source.color??source.uniforms?.ink?.value??source.uniforms?.swampDeep?.value
    const ink=color?.isColor?color.clone():color?.isVector3?new T.Color(color.x,color.y,color.z):new T.Color(typeof color==='number'?color:0x497e89)
    const map=source.map&&attrs.uv?source.map:null
    if(map?.matrixAutoUpdate)map.updateMatrix()
    return new T.RawShaderMaterial({
      name:'GO2_Emergency_Surface',
      glslVersion:T.GLSL3,
      uniforms:{ink:{value:ink},opacity:{value:source.opacity??1},cutout:{value:source.alphaTest??0},
        diffuseMap:{value:map},uvTransform:{value:map?.matrix??new T.Matrix3()}},
      defines:{GO2_INSTANCE:object.isInstancedMesh?1:0,GO2_INSTANCE_COLOR:object.instanceColor?1:0,
        GO2_COLOR:source.vertexColors&&attrs.color?(attrs.color.itemSize===4?4:3):0,GO2_MAP:map?1:0},
      side:source.side,transparent:!!source.transparent,depthWrite:source.depthWrite,
      depthTest:source.depthTest,colorWrite:source.colorWrite,blending:source.blending,
      polygonOffset:source.polygonOffset,polygonOffsetFactor:source.polygonOffsetFactor,
      polygonOffsetUnits:source.polygonOffsetUnits,toneMapped:false,
      vertexShader:vertex,fragmentShader:fragment
    })
  }
  return {specialize,material}
})()
