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
