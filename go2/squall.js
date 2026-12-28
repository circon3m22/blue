// The same storm viewed from the boat and from the far side of the harbour.
// Two channels contain adjacent slices of a periodic lattice, so each 3D
// noise sample needs only one bilinear lookup.
function offshoreSquall(T,scene){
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
    float cloud(vec3 p){
      float a=age*.08+p.y*1.6-length(p.xz)*1.5;
      float c=cos(a),s=sin(a);
      p.xz=mat2(c,s,-s,c)*p.xz;
      float r=length(p.xz);
      vec3 q=p*vec3(3.8,6.,3.8);
      float n=.56*noise(q)+.29*noise(q*2.15+1.3)+.15*noise(q*5.7);
      float cap=length(vec2(r*1.04,(p.y-.57)*3.2))-.76;
      float column=r-.17-.34*smoothstep(.02,.49,p.y);
      float base=max(column,.15-p.y);
      return smoothstep(-.04,.15,.55*(n-.47)-min(cap,base));
    }
    void main(){
      vec2 p=vec2(2.*v.x-1.,v.y);
      float wet=noise(vec3(p.x*117.+age,p.y*4.,age*.1));
      float sheets=(1.-smoothstep(.15,.55,abs(p.x+.14*p.y)))*(.61+wet*.23)*(1.-smoothstep(.17,.48,p.y));
      vec4 col=vec4(0.);
      for(int j=0;j<16;j++){
        vec3 u=vec3(p,.91-.12*float(j));
        float d=cloud(u);
        if(d<.01)continue;
        float lit=clamp(.19+1.21*(d-cloud(u+vec3(-.085,.087,.015))),0.,1.);
        vec3 c=mix(vec3(.045,.054,.14),vec3(.39,.38,.54),lit);
        c+=vec3(.78,.45,.25)*lit*lit*smoothstep(.33,.86,u.y);
        c+=flash*vec3(.48,.66,1.)*exp(-length(u-vec3(.18,.37,.31))*3.);
        float a=d*.74*(1.-col.a);
        col+=vec4(c,1.)*a;
        if(col.a>.985)break;
      }
      col+=vec4(.155,.19,.31,1.)*sheets*(1.-col.a);
      if(flash>.1){
        float x=.18+.105*(p.y-.22)+.04*noise(vec3(p.y*25.,9.,8.))+.015*wet;
        col.rgb+=flash*vec3(.71,.81,1.)*exp(-abs(p.x-x)*274.)*(1.-smoothstep(.26,.43,p.y));
      }
      float edge=smoothstep(.0,.08,p.y)*(1.-smoothstep(.83,1.,abs(p.x)));
      gl_FragColor=vec4(col.rgb/max(.001,col.a),col.a*edge);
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
function dawnVeils(T,scene,patches,tint){
  const root=new T.Group(),geo=new T.PlaneGeometry(1,1)
  const material=new T.ShaderMaterial({
    uniforms:{age:{value:0},tint:{value:new T.Color(tint)}},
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
      uniform float age;uniform vec3 tint;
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
        gl_FragColor=vec4(tint,a*(.075+.35*vapor));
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
