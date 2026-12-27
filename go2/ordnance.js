// Back-to-front sections through one rolling volume. Opaque scenery clips
// individual slices at its actual depth. All throws share texture and buffers.
function ordnanceFX(T,sky){
  let seed=21771
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const data=new Uint8Array(32**3*4)
  for(let i=0;i<data.length;i++)data[i]=rand()*256
  const noise=new T.Data3DTexture(data,32,32,32)
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
  noise.needsUpdate=true
  function cards(n){
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
    g.instanceCount=n
    const values=[]
    for(let i=0;i<n;i++)values.push((i+.5)/n,rand(),rand(),rand())
    g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(values),4))
    return g
  }
  const slices=cards(20),sparks=cards(36),disc=new T.PlaneGeometry(2,2)
  return function start(scene,p,flash,life){
    const group=new T.Group(),clock={value:0}
    scene.add(group);group.position.copy(p)
    const uniforms={...sky.shared,age:clock,noiseMap:{value:noise},offset:{value:rand()*11},life:{value:life},burst:{value:+flash}}
    function draw(geo,vertexShader,fragmentShader,add=false){
      const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
        blending:add?T.AdditiveBlending:T.NormalBlending})
      const mesh=new T.Mesh(geo,mat)
      mesh.frustumCulled=false;mesh.renderOrder=add?24:23;group.add(mesh)
    }
    draw(slices,`
      attribute vec4 seed;
      uniform float age,burst;
      varying vec3 local;
      void main(){
        float size=mix(4.4,2.4,burst)*min(1.,.2+age*2.7);
        vec3 slice=vec3(position.xy,seed.x*2.-1.)*size;
        local=vec3(0.,size*.35,0.)+slice*mat3(modelViewMatrix);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,`
      uniform highp sampler3D noiseMap;
      uniform float age,life,burst,offset;
      uniform vec4 dayPhase,weather;
      uniform vec3 sunAxis;
      varying vec3 local;
      void main(){
        float t=age,shortLife=1.-step(2.,life);
        float spread=1.-exp(-t*3.4);
        float rad=(.2+2.55*spread)*mix(1.,.58,shortLife);
        vec3 p=local;
        p.xz-=vec2(.17,.066)*p.y*min(t,2.);
        float h=.32+spread*1.05+min(1.,t*.33);
        vec3 q=vec3(p.x/rad,(p.y-.56*h)/h,p.z/rad);
        if(dot(q,q)>2.02||p.y<-.32)discard;
        vec3 flow=p*.078+offset-vec3(.036,.054,.013)*t;
        vec3 roll=texture(noiseMap,flow*.55).rgb-.5;
        vec3 n=texture(noiseMap,flow+roll*.036).rgb;
        float fine=texture(noiseMap,flow*2.7+roll*.042).r;
        float field=1.-dot(q,q)+.74*roll.y+.47*(n.r-.5)+.19*(fine-.5);
        field+=sin(5.*atan(p.z,p.x)+offset+roll.x)*.32*exp(-2.5*t);
        float fade=smoothstep(.0,min(life*.72,1.82),life-t);
        float density=smoothstep(-.13,.7,field-.36*(1.-fade))*fade;
        float alpha=density*mix(.44,.135,shortLife)*smoothstep(-.3,.14,p.y);
        vec3 norm=normalize(q+roll*.78+.32*(n-.5));
        float illumination=clamp(.15+.225*p.y+.24*dot(norm,sunAxis)+.37*(n.y-.5)+.14*(fine-.5),0.,1.);
        vec3 col=mix(vec3(.085,.108,.16),vec3(.84,.91,.97),illumination);
        col*=mix(vec3(1.),vec3(.19,.28,.46),dayPhase.z)*(1.-weather.x*.24);
        col+=vec3(.73,.84,1.)*burst*exp(-t*10.);
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }`)
    if(flash){
      draw(disc,`
        varying vec2 q;
        uniform float age;
        void main(){
          q=position.xy;
          vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
          center.xy+=q*(2.3+min(age,.2)*8.);
          gl_Position=projectionMatrix*center;
        }`,`
        varying vec2 q;
        uniform float age;
        void main(){
          float r=length(q),t=max(0.,age-.05);
          float glow=exp(-4.8*r)*3.1*exp(-12.*t);
          float core=exp(-38.*r*r)*5.*exp(-22.*t);
          float flare=exp(-abs(q.y)*115.-abs(q.x)*3.)*exp(-17.*t);
          gl_FragColor=vec4(vec3(.52,.76,1.)*glow+vec3(1.,.95,.77)*core+flare,1.-smoothstep(.62,1.,r));
        }`,true)
      draw(sparks,`
        attribute vec4 seed;
        uniform float age,offset;
        varying vec2 q;
        varying float power;
        void main(){
          float angle=seed.x*6.283+offset;
          vec3 speed=vec3(cos(angle),seed.y*1.32,sin(angle))*(3.+seed.z*9.);
          float t=age;
          vec3 p=speed*(1.-exp(-3.2*t))*.3125;
          p.y-=6.*t*t;
          power=(1.-smoothstep(.07,.22+.47*seed.w,t))*smoothstep(-.34,.04,p.y);
          vec2 vel=(mat3(modelViewMatrix)*(speed*exp(-3.2*t)-vec3(0.,12.*t,0.))).xy;
          vec2 axis=normalize(vel+vec2(.0001));
          vec4 v=modelViewMatrix*vec4(p,1.);
          q=position.xy;
          v.xy+=axis*q.x*(.092+.048*length(vel))+vec2(-axis.y,axis.x)*q.y*.079;
          gl_Position=projectionMatrix*v;
        }`,`
        varying vec2 q;
        varying float power;
        void main(){gl_FragColor=vec4(mix(vec3(1.,.39,.12),vec3(1.,.96,.79),power),2.1*power*(1.-smoothstep(.12,1.,length(q))));}`,true)
    }
    return {group,update(t){clock.value=t;if(flash&&t>.7)group.children[1].visible=group.children[2].visible=false},
      dispose(){group.removeFromParent();for(const obj of group.children)if(obj.isMesh)obj.material.dispose()}}
  }
}
