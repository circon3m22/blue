// Slots follow the combat effect queue (up to five live detonations).
// The cards face the viewer, but their centres and turbulence stay in world space.
function grenadeClouds(T, scene) {
  const pool = []
  let noise, quad, lobes
  function init() {
    const data = new Uint8Array(32 ** 3 * 4)
    let seed = 7981
    for (let i=0; i<data.length; ++i) {
      seed = (Math.imul(seed,1664525)+1013904223) >>> 0
      data[i] = seed >>> 24
    }
    noise = new T.Data3DTexture(data,32,32,32)
    noise.minFilter = noise.magFilter = T.LinearFilter
    noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping
    noise.needsUpdate = true
    quad = new T.PlaneGeometry(2,2)
    lobes = new T.InstancedBufferGeometry().copy(quad)
    lobes.instanceCount = 11
  }
  function create() {
    if (!noise) init()
    const root = new T.Group()
    scene.add(root)
    const uniforms = {age:{value:0}, phase:{value:0}, field:{value:noise}}
    function layer(geometry, vertexShader, fragmentShader, order) {
      const mat = new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
        transparent:true,depthWrite:false,side:T.DoubleSide,
        blending:order===14 ? T.NormalBlending : T.AdditiveBlending})
      mat.forceSinglePass = true
      const mesh = new T.Mesh(geometry,mat)
      mesh.frustumCulled = false
      mesh.renderOrder = order
      root.add(mesh)
      return mesh
    }
    layer(lobes,`
      uniform float age,phase;
      varying vec2 uv0;
      varying vec3 flow;
      varying float fuel;
      void main(){
        float id=float(gl_InstanceID);
        float a=id*2.4+phase;
        fuel=.5+.5*sin(id*13.2+phase);
        float t=max(0.,age-.047*fuel);
        float spread=1.-exp(-10.*t);
        float radius=(.25+spread)*(.92+.36*fuel);
        float d=sqrt(id*.1)*spread*1.72;
        vec3 p=vec3(cos(a)*d+.34*t,.18+spread*(1.28-.076*id)+t*(.55+fuel*.68),sin(a)*d);
        uv0=position.xy;
        flow=vec3(phase,id*.43,-.09*t)+vec3(0.,-.18*t,0.);
        vec4 center=modelViewMatrix*vec4(p,1.);
        center.xy+=uv0*radius;
        gl_Position=projectionMatrix*center;
      }`,`
      uniform highp sampler3D field;
      uniform float age;
      varying vec2 uv0;
      varying vec3 flow;
      varying float fuel;
      void main(){
        float r=dot(uv0,uv0);
        if(r>1.) discard;
        vec3 p=flow+vec3(uv0,sqrt(1.-r))*.096;
        vec3 swirl=texture(field,p).rgb-.5;
        vec3 n=texture(field,p*2.7+swirl*.082).rgb-.5;
        float detail=texture(field,p*7.6+n*.07).r-.5;
        float turbulence=swirl.x*.82+n.y*.49+detail*.27;
        float fade=smoothstep(.57,1.88,age);
        float body=.67-r+turbulence-.53*fade;
        float alpha=smoothstep(-.16,.31,body)*(1.-smoothstep(.72,1.,r))*(1.-fade);
        float heat=1.24-age*2.08+.34*fuel-.92*r+turbulence+swirl.z*.77;
        vec3 soot=mix(vec3(.009,.006,.014),vec3(.132,.12,.155),
                      clamp(.25+swirl.y*.64+n.x*.56+detail*.25+uv0.y*.38+fade*.36,0.,1.));
        vec3 fire=mix(soot,vec3(.96,.036,.002),smoothstep(.16,.67,heat));
        fire=mix(fire,vec3(1.,.51,.018),smoothstep(.64,1.,heat));
        fire=mix(fire,vec3(1.,.98,.67),smoothstep(.94,1.36,heat));
        gl_FragColor=vec4(fire,alpha);
        #include <colorspace_fragment>
      }`,14)
    const ring=layer(quad,`
      varying vec2 q;
      uniform float age;
      void main(){
        q=position.xy;
        float s=4.35*(1.-exp(-6.*age));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q.x*s,.14,q.y*s,1.);
      }`,`
      varying vec2 q;
      uniform float age;
      void main(){
        float d=length(q)-.91;
        float w=max(.006,fwidth(d));
        float a=.83*exp(-abs(d)/w)+.17*exp(-abs(d)*17.);
        gl_FragColor=vec4(1.,.79,.45,a*(1.-smoothstep(.16,.56,age)));
      }`,13)
    const flash=layer(quad,`
      varying vec2 q;
      void main(){
        q=position.xy;
        vec4 p=modelViewMatrix*vec4(0.,1.,0.,1.);
        p.xy+=q*5.8;
        gl_Position=projectionMatrix*p;
      }`,`
      varying vec2 q;
      uniform float age;
      void main(){
        float t=max(0.,age-.043),r=length(q);
        float halo=2.3*exp(-4.3*r-10.*t);
        float core=4.*exp(-14.*r*r-25.*t);
        float flare=1.6*exp(-125.*abs(q.y)-2.4*abs(q.x)-18.*t);
        gl_FragColor=vec4(vec3(1.,.5,.12)*halo+vec3(1.,.93,.7)*(core+flare),1.-smoothstep(.68,1.,r));
      }`,15)
    return {root,uniforms,ring,flash}
  }
  return {
    clear(){for(const fx of pool) fx.root.visible=false},
    draw(index,blast){
      while(pool.length<=index) pool.push(create())
      const fx=pool[index]
      fx.root.visible=true
      fx.root.position.copy(blast.p)
      fx.uniforms.age.value=blast.age
      fx.uniforms.phase.value=blast.seed
      fx.ring.visible=blast.age<.56
      fx.flash.visible=blast.age<.48
    }
  }
}

// A spill is a field of independent ignition sites. Wet fuel never reignites,
// even if a second wave is smaller. The damage test uses the same sites.
function fuelSpill(T, scene, impact, floor, water, wind){
  const count=48, life=4.7
  const samples=[], origin=impact.clone(), light=new T.Vector4()
  origin.y=floor(origin)+.02
  const geometry=new T.PlaneGeometry(1,1)
  const data=new T.InstancedBufferAttribute(new Float32Array(count*3*3),3)
  geometry.setAttribute('fuel',data)
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},gust:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 fuel;
      uniform float clock,gust;
      varying vec2 uv0;
      varying vec4 state;
      void main(){
        float layer=floor(float(gl_InstanceID)/${count}.);
        float seed=fuel.x;
        float age=clock-fuel.y;
        float soaked=clock-fuel.z;
        float steam=step(0.,soaked);
        // Share the smoke layer with sparks. Wet sites only emit steam.
        if(layer<.5 && steam<.5 && gl_InstanceID%2==1)layer=3.;
        float heat=smoothstep(-.01,.07,age)*(1.-smoothstep(3.35+.47*seed,4.7,clock))*(1.-steam);
        float smoke=mix(heat*smoothstep(.03,.6,age),1.-smoothstep(.0,.73,soaked),steam);
        float opacity=layer>2.5&&clock<.64?1.:(layer<.5?smoke:heat);
        if(opacity<.002){gl_Position=vec4(3.,3.,3.,1.);return;}
        uv0=uv;
        state=vec4(layer,seed,opacity,steam);
        vec3 base=instanceMatrix[3].xyz;
        vec2 shift=vec2(.34+gust,.18);
        float pulse=sin(age*11.+seed*21.)*.12+sin(7.*age-31.*seed)*.09;
        float bloom=exp(-5.*max(age,.0));
        float radius=length(base.xz);
        float surge=sin(base.x*2.7+age*5.+sin(base.z*2.6-age*3.1));
        float pool=1.-smoothstep(.38,2.4,radius);
        float height=(.65+seed*.48+pool*(.75+.48*surge)+.31*surge+pulse+1.74*bloom)*sqrt(heat);
        vec3 p=base;
        vec2 width=vec2(viewMatrix[0][0],viewMatrix[2][0]);
        if(layer>2.5){
          float flight=.32+seed*.32;
          float t=clock/flight;
          float size;
          if(t<1.){
            // Short arcing streaks from the broken bottle.
            p.xz*=t*1.41;
            p.y+=t*(1.-t)*(2.2+seed*3.8);
            size=.095*(1.-t*t);
            state.z=1.-smoothstep(.64,1.,t);
          }else{
            t=fract((clock-flight)*(.54+seed*.31)+seed*4.);
            p.y+=t*(2.5+seed*1.7);
            p.xz+=shift*t*t*2.9+vec2(.17*sin(11.*t+seed*50.),.22*cos(8.*t));
            size=.063*(1.-.6*t);
            state.z*=smoothstep(.09,.31,t)*(1.-smoothstep(.67,1.,t));
          }
          vec4 mv=modelViewMatrix*vec4(p,1.);
          mv.xy+=vec2(position.x+position.y*.28,position.y*1.96)*size;
          gl_Position=projectionMatrix*mv;
        }else if(layer<.5){
          float t=steam>.5?soaked:fract(.43*age+seed);
          if(steam<.5)state.z*=smoothstep(0.,.16,t)*(1.-smoothstep(.67,1.,t));
          p.y+=.21+t*(steam>.5?1.5:2.84);
          p.xz+=shift*t*1.63;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          mv.xy+=position.xy*(1.+1.47*t);
          gl_Position=projectionMatrix*mv;
        }else{
          if(layer<1.5){
            p.xz+=position.xy*(1.56+.38*bloom);
            p.y+=.026;
          }else{
            float y=uv.y*height;
            p.y+=y;
            p.xz+=width*position.x*(1.13+.59*bloom+.24*seed)
              +shift*y*(.31+.33*uv.y)+width*.24*uv.y*sin(age*7.+seed*41.+uv.y*4.);
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 uv0;
      varying vec4 state;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 k=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),
                   mix(hash(k+vec2(0,1)),hash(k+1.),f.x),f.y);
      }
      void main(){
        vec2 q=uv0*2.-1.;
        float seed=state.y,t=clock*(1.+.31*seed),alpha=state.z;
        vec3 color;
        if(state.x>2.5){
          alpha*=1.-smoothstep(.04,1.,dot(q,q));
          color=vec3(1.,.31+.51*alpha,.045)*1.8;
        }else if(state.x<.5){
          vec2 uv=q*1.9+vec2(seed*71.,-t*.81);
          float billow=noise(uv)*.66+.34*noise(uv*2.7);
          float cloud=1.-smoothstep(.09,.95,dot(q,q)+.62*(.5-billow));
          alpha*=cloud*mix(.18,.4,state.w);
          color=mix(vec3(.048,.036,.042)*(.6+billow),vec3(.72,.81,.88),state.w);
        }else if(state.x<1.5){
          float r=dot(q,q);
          alpha*=(1.-smoothstep(.0,1.,r))*.49;
          color=mix(vec3(1.,.24,.013),vec3(.51,.037,.002),r);
        }else{
          float y=uv0.y;
          vec2 flow=vec2(q.x*1.6+seed*57.,y*3.1-t*3.7);
          float curl=noise(flow*.77)-.5;
          flow.x+=.63*sin(flow.y*2.+seed*39.+clock*3.)*y;
          flow.y+=.36*sin(flow.x*3.+t*2.);
          float n=.63*noise(flow+curl*1.8)+.26*noise(flow*2.5)+.11*noise(flow*5.7);
          float edge=abs(q.x+curl*y*.87);
          float core=1.-edge*1.32-y*1.33+(n-.49)*(.86+1.44*y);
          float hot=smoothstep(.0,.93,core);
          alpha*=smoothstep(.0,.11+.1*n,y)*smoothstep(-.21,.17,core)*(1.-smoothstep(.77,1.,abs(q.x)))*(1.-smoothstep(.77,1.,y));
          color=mix(vec3(.63,.012,.001),vec3(1.24,.235,.005),smoothstep(.03,.61,hot));
          color=mix(color,vec3(1.62,1.04,.41),smoothstep(.37,.95,hot));
          color*=1.+1.65*exp(-8.*clock);
        }
        if(alpha<.012)discard;
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  })
  material.forceSinglePass=true
  const mesh=new T.InstancedMesh(geometry,material,count*3)
  mesh.frustumCulled=false;mesh.renderOrder=14;mesh.position.copy(origin)
  scene.add(mesh)
  const matrix=new T.Matrix4()
  for(let i=0;i<count;i++){
    const seed=(i*.754877+.39)%1,angle=i*2.399963,r=Math.sqrt(i/count)*(1.96+.38*seed)
    const p=origin.clone()
    p.x+=r*Math.cos(angle);p.z+=r*Math.sin(angle);p.y=floor(p)
    const start=r*.115
    const site={p,start,end:life}
    samples.push(site)
    // Keep fuel off walls and out of the water at the instant of impact.
    if(Math.abs(p.y-origin.y)>.9||water(p)>p.y+.001)site.end=-10
    matrix.makeTranslation(p.x-origin.x,p.y+.02-origin.y,p.z-origin.z)
    for(let k=i;k<mesh.count;k+=count){
      mesh.setMatrixAt(k,matrix)
      data.setXYZ(k,seed,start,site.end)
    }
  }
  function update(age){
    material.uniforms.clock.value=age
    material.uniforms.gust.value=wind?.z||0
    let visible=false,x=0,y=0,z=0,live=0
    for(const [i,site] of samples.entries()){
      if(site.end===life&&water(site.p)>site.p.y+.001){
        site.end=age>=site.start?age:-10
        for(let k=i;k<mesh.count;k+=count)data.setZ(k,site.end)
        data.needsUpdate=true
      }
      if(age<site.end+.73)visible=true
      if(age>=site.start&&age<site.end){
        x+=site.p.x;y+=site.p.y;z+=site.p.z;live++
      }
    }
    // Centre the light on surviving patches as the tide sweeps through.
    if(live)light.set(x/live,y/live+.72,z/live,Math.sqrt(live/count)+1.85*Math.exp(-age*9))
    else light.w=0
    return visible
  }
  function burns(p,age){
    if(water(p)>floor(p)+.001)return false
    return samples.some(s=>age>=s.start&&age<s.end&&Math.abs(p.y-s.p.y)<1.9&&
      (p.x-s.p.x)**2+(p.z-s.p.z)**2<.58**2)
  }
  update(0)
  return {mesh,life,update,burns,light}
}
