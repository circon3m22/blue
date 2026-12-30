// North coast film. Model units are metres. Static details are merged once,
// leaving the gantry, beacon, birds, ropes and moving craft free to animate.
function northCoastSets({T,group,box,rod,batch},bus,ship){
  const {sin,cos,PI}=Math,iron=0x26374b,gold=0xf2ad3e,ivory=0xffedc4,red=0xbc432e
  const details=group(bus),bridge=group(ship)
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const x=-3.64+i*1.04
      rod(details,iron,[x,3,s*.92],[x,3.28,s*.92],.031)
      for(let j=0;j<4;j++)box(details,0xb7bdba,x+.18*j,.69,s*1.297,.036,.034,.022)
    }
    rod(details,iron,[-3.73,3.28,s*.92],[3.77,3.28,s*.92],.045)
    rod(details,iron,[3.98,2.52,s*1.22],[4.28,2.52,s*1.67],.044)
    box(details,iron,4.26,2.28,s*1.67,.12,.43,.21)
    box(details,0xacc5cf,4.19,2.28,s*1.67,.016,.37,.17)
    // Deck ladders, ventilation cowls and steel wheelhouse sills.
    for(let i=0;i<10;i++)box(bridge,ivory,-4.74,2.17+i*.18,1.56*s,.39,.035,.092)
    for(const x of [-4.94,-4.54])rod(bridge,iron,[x,2.09,s*1.55],[x,4.23,s*1.55],.025)
    for(let j=0;j<6;j++)box(bridge,0xacaca1,-4.18+j*.856,2.81,s*1.55,.78,.045,.15)
    for(const x of [-5.4,4.4]){
      rod(bridge,0x536273,[x,2.1,s*.99],[x,2.74,s*.99],.13)
      rod(bridge,red,[x,2.7,s*.99],[x+.28,2.7,s*.99],.17)
    }
    for(let i=0;i<8;i++)box(bridge,ivory,-5.7+i*.89,1.61,s*1.84,.49,.038,.045)
  }
  for(let i=0;i<6;i++){
    const x=-2.84+.94*i
    box(details,[0x485663,0x874238,0x5d745a][i%3],x,3.26,.15,.86,.37,1.18)
    for(const d of [-.26,.26])box(details,0x513932,x+d,3.27,.15,.057,.4,1.21)
    box(details,0xfffaff,x,3.48,.15,.88,.07,1.19)
  }
  for(let i=0;i<11;i++)box(details,iron,4.322,.78+i*.034,0,.03,.016,1.17)
  for(const x of [-3.8,3.8])box(details,gold,x,2.78,-1.27,.23,.09,.055)
  batch(details);batch(bridge)

  function sign(parent,word,x,y,z,width,height){
    const c=document.createElement('canvas');c.width=256;c.height=48
    const ctx=c.getContext('2d')
    ctx.fillStyle='#192837';ctx.fillRect(0,0,256,48)
    ctx.fillStyle='#ffc45b';ctx.font='bold 34px monospace';ctx.textAlign='center';ctx.fillText(word,128,36,247)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const m=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}))
    m.position.set(x,y,z);m.rotation.y=PI;parent.add(m)
  }
  sign(bus,'07  ПОРТ',2.97,2.76,-1.29,1.8,.34)
  sign(ship,'КОРДА',-2,3.82,-1.72,1.85,.35)
  const quay=new T.Group(),yard=group(quay)
  box(yard,0x51515a,0,-.8,32,115,3.9,34)
  box(yard,0xdddbea,0,1.13,32,115,.17,34)
  for(let i=0;i<15;i++){
    const x=i*7-48,h=4+3*sin(i*8.15)**2
    box(yard,[0x9a4531,0x55647c,0x997759,0x39495e][i%4],x,1+h*.5,25,6.65,h,9)
    for(const side of [-1,1]){
      box(yard,0xeeeef1,x+side*1.74,h+1.54,25,3.87,.34,9.6).rotation.z=-side*.33
      rod(yard,iron,[x+side*3,1,20.36],[x+side*3,1+h,20.36],.067)
    }
    for(let j=0;j<6;j++){
      box(yard,iron,x-2.52+j,h-.06,20.42,.77,1.21,.16)
      box(yard,(j+i)%3?0xffbe66:0x43506a,x-2.52+j,h-.06,20.31,.59,1.03,.08)
      box(yard,iron,x-2.52+j,h-.06,20.26,.61,.063,.07)
    }
    for(let j=0;j<6;j++)box(yard,iron,x,1.44+j*.34,20.36,3.31,.31,.14)
    box(yard,iron,x+1,h+2.28,25,.6,2.7,.64)
    box(yard,red,x+1,h+3.46,25,.77,.24,.77)
  }
  // Twin lattice cranes behind the quay and alternating rows of freight.
  for(const x of [-22,18,32]){
    for(const s of [-1,1]){
      rod(yard,iron,[x+s*2,1.1,17],[x+s*.74,13,17],.21)
      for(let j=0;j<6;j++)rod(yard,gold,[x+1.2*s,2*j+1,17],[x-1.2*s,2*j+3,17],.074)
      rod(yard,red,[x+2,12+s*.46,18],[x-10,17+s*.46,7],.15)
    }
    for(let j=0;j<12;j++)rod(yard,red,[x+2-j,12+j*.416-.46,18-j*.916],[x+1-j,12+(j+1)*.416+.46,18-(j+1)*.916],.064)
    box(yard,gold,x,11.44,17,3.47,1.7,2.5)
    box(yard,iron,x,11.66,15.7,3.22,.72,.07)
    rod(yard,iron,[x-9.9,17,7],[x-9.9,6.2,7],.042)
    box(yard,gold,x-9.9,6.2,7,.54,.79,.41)
  }
  for(let j=0;j<17;j++){
    const x=(j%9-4)*5.6
    if(Math.abs(x)<4)continue
    const y=2.28+Math.floor(j/9)*2.12
    box(yard,[red,0x175960,0xd18e32,0x496676][j%4],x,y,16.9,5.46,2.04,2.45)
    for(let k=0;k<15;k++)box(yard,0x513c46,x-2.42+k*.346,y,15.66,.038,1.94,.035)
    box(yard,0xefe9e2,x,y+1.06,16.9,5.38,.074,2.53)
  }
  for(let j=0;j<2;j++){
    const x=-8-3*j
    for(let k=0;k<9;k++)rod(yard,k%2?ivory:red,[x,2+1.85*k,26],[x,3.85+1.85*k,26],.94-k*.054,.89-k*.054,14)
  }
  for(let i=0;i<19;i++){
    const x=i*4-36
    rod(yard,iron,[x,-2,15],[x,1.8,15],.22)
    rod(yard,gold,[x,1.77,15],[x,1.91,15],.26)
    if(i%3)continue
    rod(yard,iron,[x,1,15],[x,7,15],.072)
    rod(yard,iron,[x,7,15],[x,7,13.7],.068)
    box(yard,0xffcd6b,x,6.83,13.7,.71,.24,.56)
  }
  batch(yard)
  sign(quay,'СЕВЕРНЫЙ ПОРТ',1,5.08,19.86,7.2,1.24)
  const light=group(quay,-24,0,-9),tower=group(light)
  rod(tower,0x39465c,[0,-2,0],[0,2,0],4.7,3,13)
  for(let i=0;i<6;i++)rod(tower,i%2?red:ivory,[0,2+i*1.6,0],[0,3.6+i*1.6,0],1.52-i*.1,1.42-i*.1,16)
  rod(tower,iron,[0,11.6,0],[0,11.85,0],1.65,1.65,20)
  rod(tower,0xffda73,[0,11.85,0],[0,13.17,0],.85,.85,16)
  rod(tower,iron,[0,13.17,0],[0,14.18,0],1.36,.1,16)
  for(let i=0;i<12;i++){
    const a=PI*i/6
    rod(tower,iron,[.88*cos(a),11.7,.88*sin(a)],[.88*cos(a),13.3,.88*sin(a)],.056)
  }
  batch(tower)
  const beacon=group(light,0,12.5,0)
  const cone=new T.Mesh(new T.ConeGeometry(2.4,29,24,1,true),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying float v;void main(){gl_FragColor=vec4(1.,.75,.39,.14*v*v*v);}'
  }))
  cone.rotation.z=PI/2;cone.position.x=14.5;beacon.add(cone)
  const birds=Array.from({length:14},(_,i)=>{
    const bird=group(quay)
    const wings=[-1,1].map(s=>{const wing=group(bird);box(wing,ivory,s*.29,0,0,.64,.04,.17);box(wing,iron,s*.68,0,.075,.2,.043,.105);batch(wing);return wing})
    return t=>{
      bird.position.set(17*sin(.21*t+i),8+i*.38+.28*sin(2*t+i),7+9*cos(t*.21+i))
      bird.rotation.y=t*.21+i
      wings.forEach((wing,k)=>wing.rotation.z=(k?1:-1)*(.18+.45*sin(t*5+i)*Math.max(0,cos(t+i))))
    }
  })
  return {quay,harbour(t){beacon.rotation.y=t*.82;for(const fly of birds)fly(t)}}
}

// A reflected camera for the sheltered basin. Clip at the water plane so
// submerged hulls and pilings cannot lie over the reflection of the quay.
function harbourMirror(T,water,ship){
  const mirror=new T.PerspectiveCamera(),clip=new T.Plane(new T.Vector3(0,1,0),0)
  const map=new T.WebGLRenderTarget(1,1)
  const uniforms={quayMap:{value:map.texture},quayProjection:{value:new T.Matrix4()},quayVisible:{value:false},
    vesselXZ:{value:new T.Vector2()}}
  const shader=water.material.onBeforeCompile
  water.material.onBeforeCompile=function(s,r){
    shader.call(this,s,r)
    Object.assign(s.uniforms,uniforms)
    s.fragmentShader=`uniform sampler2D quayMap;uniform mat4 quayProjection;
      uniform bool quayVisible;uniform vec2 vesselXZ;\n`+s.fragmentShader
      .replace('q-vec2(seaState.w,0.)','q-vesselXZ')
      .replace('vec2 local=q-vesselXZ;',`
        if(quayVisible){
          vec4 point=quayProjection*vec4(q.x,0.,q.y,1.);
          vec2 uv=point.xy/max(.001,point.w)*.5+.5;
          uv+=vec2(.009,.025)*wave.rg+vec2(.001,.008)*sin(11.*q.x+5.*q.y+2.6*t);
          vec2 border=smoothstep(vec2(0.),vec2(.055),min(uv,1.-uv));
          vec3 reflected=texture2D(quayMap,uv).rgb;
          float amount=(.29+.48*fresnel)*border.x*border.y;
          outgoingLight=mix(outgoingLight,reflected*vec3(.86,.95,1.),amount);
        }
        vec2 local=q-vesselXZ;`)
  }
  const look=new T.Vector3()
  return (renderer,scene,cam,active)=>{
    uniforms.vesselXZ.value.set(ship.position.x,ship.position.z)
    uniforms.quayVisible.value=active
    if(!active)return
    const width=KordaPro.desktop?960:480
    map.setSize(width,Math.min(1024,Math.round(width/cam.aspect)))
    mirror.copy(cam,false)
    mirror.position.y*=-1
    cam.getWorldDirection(look);look.y*=-1
    mirror.up.set(0,1,0).applyQuaternion(cam.quaternion)
    mirror.up.y*=-1
    mirror.lookAt(look.add(mirror.position))
    mirror.updateMatrixWorld()
    uniforms.quayProjection.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const target=renderer.getRenderTarget(),planes=renderer.clippingPlanes,shadows=renderer.shadowMap.enabled
    try{
      renderer.shadowMap.enabled=false
      renderer.clippingPlanes=[clip]
      water.visible=false
      renderer.setRenderTarget(map)
      renderer.render(scene,mirror)
    }finally{
      renderer.setRenderTarget(target)
      water.visible=true
      renderer.clippingPlanes=planes
      renderer.shadowMap.enabled=shadows
    }
  }
}

// Both sides of the pass and the mainland behind the docks use the winter
// nursery. Terrain and roots sample the same surface, including the snowbanks.
function northLandscape(T,parent,plant,paint,coast){
  const {sin,cos,abs,min,max}=Math
  let seed=coast?472:157
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function rise(a,b,x){
    const t=min(1,max(0,(x-a)/(b-a)))
    return t*t*(3-2*t)
  }
  function ground(x,z){
    const d=coast?z-37+max(0,abs(x)-32)*.36+3*sin(.17*x):abs(z)
    const shoulder=coast?-3+4*rise(-4,6,d):-.025+.36*rise(2.18,3.8,d)*(.73+.24*sin(x*1.6)+.25*cos(3*z))
    return shoulder+rise(6,23,d)*(2.1+1.23*sin(.16*x+.11*z)+.77*sin(.39*z)+.24*cos(x*.89-z))+
      rise(14,54,d)*(13+5*sin(.18*x+.21*z)+4*cos(.09*x-.16*z)+1.2*sin(x*.69+z*.43))+
      rise(44,78,abs(x))*(coast?rise(-3,19,d):rise(1,8,d))*(11+4*cos(.24*z))
  }
  const geo=new T.PlaneGeometry(208,coast?104:184,208,coast?104:184).rotateX(-Math.PI/2)
  if(coast)geo.translate(0,0,58)
  const pos=geo.attributes.position,colors=[],hue=new T.Color(),stone=new T.Color(0x515375)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),h=ground(x,z)
    const slope=abs(h-ground(x+1,z))+abs(h-ground(x,z+1))
    pos.setY(i,h)
    hue.setHex(0xe4eeff).lerp(stone,min(1,rise(.72,2.4,slope)+.065*rand()+(coast&&h<1?.74:0)))
    colors.push(hue.r,hue.g,hue.b)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  const bank=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
  bank.receiveShadow=true;parent.add(bank)
  const obj=new T.Object3D()
  for(const [kind,id,count] of [['fir',0,124],['fir',2,108],['fir',5,128],['tree',1,32],['rock',2,92],['understory',2,106]]){
    const tall=kind==='fir'||kind==='tree'
    const mesh=new T.InstancedMesh(plant(kind,id),paint,count)
    let n=0
    for(let i=0;i<count;i++){
      const x=rand()*142-71
      const z=coast?33+rand()*43:(rand()<.5?-1:1)*((tall?5.8:3.3)+rand()**1.5*41)
      if(coast?(ground(x,z)<.85||z<34&&abs(x)<55):
        z<0&&abs(x)<33&&z>-18||abs(x)<7&&z<0&&z>-6)continue
      const s=tall?.62+rand()**1.6*1.13:.36+rand()*.8
      obj.position.set(x,ground(x,z)-.19,z)
      obj.rotation.set(0,rand()*6.28,(rand()-.5)*.11)
      obj.scale.set(s,s*(.89+rand()*.24),s)
      obj.updateMatrix();mesh.setMatrixAt(n++,obj.matrix)
    }
    mesh.count=n;mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh)
  }
}
