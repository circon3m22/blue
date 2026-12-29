// The same storm viewed from the boat and from the far side of the harbour.
// Two channels contain adjacent slices of a periodic lattice, so each 3D
// noise sample needs only one bilinear lookup.
function offshoreSquall(T,scene,sunset=false){
  let seed=7834
  const pixels=new Uint8Array(256*256*4)
  for(let i=0;i<65536;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    pixels[i*4]=seed>>>24
  }
  for(let i=0;i<65536;i++)
    pixels[i*4+1]=pixels[4*((((i>>8)+17)&255)*256+((i+37)&255))]
  const field=new T.DataTexture(pixels,256,256)
  field.magFilter=field.minFilter=T.LinearFilter
  field.wrapS=field.wrapT=T.RepeatWrapping;field.needsUpdate=true
  const uniforms={field:{value:field},age:{value:0},flash:{value:0}}
  const shader=new T.ShaderMaterial({
    defines:sunset?{PIER_DUSK:1}:{},
    uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec2 v;
    uniform sampler2D field;
    uniform float age,flash;
    float noise(vec3 p){
      vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      vec2 n=texture2D(field,(i.xy+f.xy+i.z*vec2(37.,17.)+.5)/256.).rg;
      return mix(n.r,n.g,f.z);
    }
    // Broad shelf, two rising cells and a wind-sheared anvil. The coordinates
    // are fixed in the squall. Advection runs faster above the freezing level.
    float cell(vec3 p,vec3 c,vec3 size){
      return 1.-length((p-c)/size);
    }
    float cloud(vec3 p){
      vec3 q=p;
      q.x+=.12*p.y+.05*sin(3.*p.z+age*.068)-.09;
      #ifdef PIER_DUSK
      // Two overlapping rain cells, with high ice streaming downwind.
      // Keep the darkest part of the storm off the horizon.
      float core=cell(q,vec3(-.085,.408,.02),vec3(.38,.334,.58));
      float side=cell(q,vec3(.29,.404,-.18),vec3(.26,.26,.46));
      float shelf=cell(q,vec3(.08,.292,.12),vec3(.74,.136,.59));
      float veil=cell(q,vec3(.13,.60,-.26),vec3(.49,.092,.42));
      float roll=cell(q,vec3(.145,.394,.43),vec3(.245,.17,.22));
      vec3 w=q*vec3(5.2,6.7,3.8)-age*vec3(.032+.049*p.y,.013,.008);
      w.y+=.36*noise(w*.63);
      float n=.54*noise(w)+.26*noise(2.16*w)+.14*noise(4.65*w)+.06*noise(10.3*w);
      float shape=max(max(core,side),max(max(.62*shelf,.37*veil),roll*.71));
      return smoothstep(-.18,.44,shape+1.54*(n-.52))*smoothstep(.085,.225,p.y);
      #else
      float tower=cell(q,vec3(.11,.504,.0),vec3(.37,.354,.6));
      tower=max(tower,cell(q,vec3(-.32,.42,.12),vec3(.32,.288,.36)));
      float crown=cell(q,vec3(.23,.717,-.14),vec3(.59,.145,.56));
      float shelf=cell(q,vec3(-.02,.332,.21),vec3(.874,.136,.63));
      vec3 w=p*vec3(6.7,4.2,3.8)-age*vec3(.044+.051*p.y,.032,.018);
      float billow=noise(w);
      w+=billow*.63;
      float n=.5*billow+.28*noise(w*2.15+1.32)+.15*noise(w*4.86)+.07*noise(w*11.7);
      float shape=max(max(tower,crown*.72),shelf*.78);
      return smoothstep(-.12,.32,shape+1.74*(n-.53));
      #endif
    }
    float bolt(vec2 p,float dx,float h,float seed){
      float y=p.y;
      float branch=dx+.077*(y-h)+.067*(noise(vec3(y*19.,seed,9.))-.5)
        +.019*(noise(vec3(y*76.,seed,2.))-.5)+.008*(noise(vec3(y*183.,seed,7.))-.5);
      float d=abs(p.x-branch);
      float fork=abs(p.x-branch-.52*(y-h*.53));
      float mask=(1.-smoothstep(.0,.012,y-h*.53))*smoothstep(.032,.16,y);
      return (exp(-d*398.)+.23*exp(-d*72.)+.52*exp(-fork*564.)*mask)*(1.-smoothstep(h-.07,h,y));
    }
    void main(){
      vec2 p=vec2(2.*v.x-1.,v.y);
      float x=p.x+.127*p.y-age*.007;
      float wet=noise(vec3(x*157.,p.y*4.+age*1.2,age*.11));
      float shafts=noise(vec3(x*13.,p.y*1.4,age*.08));
      float sheets=(1.-smoothstep(.23,.82,abs(p.x-.04)))*(.31+wet*.2+.53*shafts)*(1.-smoothstep(.24,.47,p.y));
      vec4 col=vec4(0.);
      float spark=age<11.?.136:-.207;
      vec3 center=vec3(spark,.34,.36);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      for(int j=0;j<20;j++){
        vec3 u=vec3(p,1.-.10*(float(j)+jitter));
        float d=cloud(u);
        if(d<.012)continue;
        #ifdef PIER_DUSK
        // Low grazing sunlight from the bright (left) side of the bay.
        // Match the rose-coloured air between the cape and the viewer.
        float incident=cloud(u+vec3(.072,.067,-.036));
        float exposure=clamp(.24+1.1*(d-incident),0.,1.);
        float high=smoothstep(.22,.74,p.y);
        float rim=exposure*smoothstep(.18,.56,p.y+.065*p.x);
        vec3 shadow=mix(vec3(.067,.058,.112),vec3(.29,.155,.224),high);
        vec3 c=mix(shadow,vec3(.94,.49,.282),.175*high+.67*rim);
        c=mix(c,vec3(.79,.387,.255),.064+.39*(1.-smoothstep(.09,.32,p.y)));
        #else
        float lit=clamp(.17+1.12*(d-cloud(u+vec3(-.046,.072,.036))),0.,1.);
        float top=smoothstep(.22,.88,p.y);
        vec3 dark=mix(vec3(.033,.052,.096),vec3(.138,.18,.255),top);
        vec3 c=dark+mix(vec3(.13,.162,.2),vec3(.83,.741,.632),top)*lit;
        c+=vec3(.34,.21,.122)*lit*lit*top;
        #endif
        c+=flash*vec3(.86,1.08,1.66)*exp(-length(u-center)*5.);
        #ifdef PIER_DUSK
        float a=d*.46*(1.-col.a);
        #else
        float a=d*.68*(1.-col.a);
        #endif
        col+=vec4(c,1.)*a;
        if(col.a>.984)break;
      }
      #ifdef PIER_DUSK
      col+=vec4(.32,.204,.248,1.)*sheets*.74*(1.-col.a);
      #else
      col+=vec4(.114,.162,.24,1.)*sheets*(1.-col.a);
      #endif
      if(flash>.018){
        float arc=flash*bolt(p,spark,.35,age<11.?4.:7.);
        col.rgb+=vec3(.79,.88,1.)*arc;
        col.a=max(col.a,min(1.,arc));
      }
      float edge=smoothstep(0.,.065,p.y)*(1.-smoothstep(.8,1.,abs(p.x)))*(1.-smoothstep(.882,1.,p.y));
      #ifdef PIER_DUSK
      edge*=.94*smoothstep(.0,.13,p.y)*(1.-smoothstep(.56,.98,abs(p.x)));
      #endif
      gl_FragColor=vec4(col.rgb/max(.001,col.a),col.a*edge);
      #include <colorspace_fragment>
    }`
  })
  const wall=new T.Mesh(new T.PlaneGeometry(1,1),shader)
  wall.renderOrder=6;scene.add(wall)
  return {
    wall,
    animate(t,flash){uniforms.age.value=t;uniforms.flash.value=flash},
    dispose(){scene.remove(wall);wall.geometry.dispose();field.dispose();shader.dispose()}
  }
}

// Billows at fixed world positions, with two independently drifting noise
// scales. Depth testing lets roofs, branches and quays cut through the fog.
function dawnVeils(T,scene,patches,tint,opacity=1){
  const root=new T.Group(),geo=new T.PlaneGeometry(1,1)
  const material=new T.ShaderMaterial({
    uniforms:{opacity:{value:opacity},age:{value:0},tint:{value:new T.Color(tint)}},
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;
      varying vec3 local;
      void main(){
        st=uv;
        vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
        local=vec3(modelMatrix[3].xz,-c.z);
        vec2 size=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
        c.xy+=position.xy*size;
        gl_Position=projectionMatrix*c;
      }`,
    fragmentShader:`
      uniform float age,opacity;uniform vec3 tint;
      varying vec2 st;
      varying vec3 local;
      float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float noise(vec2 p){
        vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=st*2.-1.,q=p*vec2(5.,1.75)+local.xy*.18;
        float vapor=.58*noise(q-vec2(age*.102,0.))+.42*noise(q*2.7-vec2(age*.18,age*.035));
        float a=(1.-smoothstep(.0,1.,dot(p,p)))*smoothstep(2.,11.,local.z);
        gl_FragColor=vec4(tint,opacity*a*(.075+.35*vapor));
        #include <colorspace_fragment>
      }`
  })
  for(const [x,y,z,w,h] of patches){
    const sheet=new T.Mesh(geo,material)
    sheet.position.set(x,y,z);sheet.scale.set(w,h,1)
    sheet.renderOrder=5;root.add(sheet)
  }
  scene.add(root)
  return {update:t=>material.uniforms.age.value=t,dispose(){
    scene.remove(root);geo.dispose();material.dispose()
  }}
}
