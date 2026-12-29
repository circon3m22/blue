// The scenic pass owns its meshes only until the camera reaches the playable trail.
const WinterOpening=(()=>{
  const {sin,cos,PI,abs,max,min}=Math
  function ease(a,b,t){const u=max(0,min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
  function valley(T,plant,paint){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.08,285)
    camera.photo=true
    const clock={value:0},v=(...p)=>new T.Vector3(...p)
    let seed=127121
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const sunDir=v(-.19,.175,-1).normalize()
    scene.background=new T.Color(0xf8bbaf)
    scene.fog=new T.FogExp2(0xe4b6c1,.012)
    const dome=new T.Mesh(new T.SphereGeometry(224,40,22),new T.ShaderMaterial({
      depthWrite:false,side:T.BackSide,uniforms:{sun:{value:sunDir},t:clock},
      vertexShader:`
        varying vec3 ray;
        void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec3 ray;uniform vec3 sun;uniform float t;
        float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
        float cloud(vec2 p){
          vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
        }
        void main(){
          vec3 d=normalize(ray);float r=distance(d,sun);
          vec3 col=mix(vec3(1.,.51,.3),vec3(.32,.23,.55),smoothstep(.035,.36,d.y));
          col=mix(col,vec3(.028,.052,.23),smoothstep(.25,.78,d.y));
          vec2 p=d.xz/(.25+max(.0,d.y))*vec2(2.,11.)+vec2(t*.042,0.);
          float cloudbank=.69*cloud(p)+.21*cloud(p*2.)+.1*cloud(p*5.);
          col=mix(col,vec3(.94,.43,.48),smoothstep(.53,.8,cloudbank)*.51);
          col+=vec3(.75,.34,.1)*exp(-r*5.)+vec3(.95,.74,.29)*exp(-r*21.);
          col=mix(col,vec3(2.,1.62,.94),1.-smoothstep(.049,.052,r));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }))
    scene.add(dome)
    const bend=z=>sin(z*.071)*4.1+sin(.131*z)*1.24
    const height=(x,z)=>{
      const d=abs(x-bend(z))
      return .23*sin(x*.59+z*.17)+.29*cos(z*.33)+.09*sin(z*.94-x*.53)+.025*sin(x*3+z)+
        ease(3,29,d)*(5+2.7*sin(x*.25+z*.13)+2.1*cos(z*.28))+
        ease(17,68,d)*(16+9*cos(z*.12+x*.09))+
        ease(85,148,-z)*(20+8*cos(x*.18+z*.09)+4*sin(.45*x)+2*sin(z*.34+x*.61))
    }
    const floor=new T.PlaneGeometry(190,198,226,240).rotateX(-PI/2).translate(0,0,-66)
    const pos=floor.attributes.position,hue=new T.Color(),rock=new T.Color(0x655f88),colors=[]
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i),h=height(x,z)
      pos.setY(i,h)
      const crust=ease(.62,2.1,abs(height(x+1,z)-h)+abs(height(x,z+1)-h))
      hue.setHex(0xeef7ff).lerp(rock,min(.96,crust*.9+random()*.085))
      colors.push(hue.r,hue.g,hue.b)
    }
    floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));floor.computeVertexNormals()
    const snow=new T.Mesh(floor,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
    snow.receiveShadow=true;scene.add(snow)
    const object=new T.Object3D()
    for(const [kind,id,count] of [['fir',0,162],['fir',2,166],['fir',4,159],['fir',5,128],['tree',1,44],['rock',2,90],['understory',2,110]]){
      // Split at the trail and along its length so the frustum can discard
      // the forest behind the camera, including on the shadow pass.
      const geometry=plant(kind,id),cells=new Map()
      const tall=kind==='fir'||kind==='tree'
      for(let j=0;j<count;j++){
        const z=24-135*random(),side=random()<.5?-1:1
        const x=bend(z)+side*((tall?5.2:2.1)+random()**1.5*39)
        const s=tall?.66+random()**1.45*1.14:.28+random()*.88
        object.position.set(x,height(x,z)-.13,z)
        object.rotation.set(0,random()*2*PI,(random()-.5)*.11)
        object.scale.set(s,s*(.92+.25*random()),s)
        object.updateMatrix()
        const cell=side*(1+Math.floor((24-z)/30))
        if(!cells.has(cell))cells.set(cell,[])
        cells.get(cell).push(object.matrix.clone())
      }
      for(const matrices of cells.values()){
        const mesh=new T.InstancedMesh(geometry,paint,matrices.length)
        matrices.forEach((matrix,j)=>mesh.setMatrixAt(j,matrix))
        mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
      }
    }
    const sun=new T.DirectionalLight(0xffab68,4.2)
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
    Object.assign(sun.shadow.camera,{left:-22,right:22,top:21,bottom:-21,near:1,far:156})
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.021;sun.shadow.bias=-.00017
    scene.add(sun,sun.target,new T.HemisphereLight(0xc0cbff,0xa18acb,1.36))
    // Separate stationary glints on the crust and moving sheets of windblown snow.
    const dust=new T.BufferGeometry(),dots=[],params=[]
    for(let i=0;i<4800;i++){
      const z=23-random()*111,x=bend(z)+(random()-.5)*19
      dots.push(x,height(x,z)+.065,z);params.push(random(),i%3===0?0:1,random())
    }
    dust.setAttribute('position',new T.Float32BufferAttribute(dots,3))
    dust.setAttribute('seed',new T.Float32BufferAttribute(params,3))
    const crystals=new T.Points(dust,new T.ShaderMaterial({
      uniforms:{t:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        uniform float t;attribute vec3 seed;varying float alpha;
        void main(){
          vec3 p=position;float u=fract(t*(.36+seed.z*.14)+seed.x);
          float gust=.5+.5*sin(p.z*1.45+t*2.7);
          float lift=sin(3.14159*u);
          p.x+=seed.y*(u-.5)*7.;
          p.y+=seed.y*(.18+lift*(.38+gust*gust*1.03)*seed.z);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          float flash=pow(max(0.,cos(seed.x*163.+t*(2.+seed.z*3.))),24.);
          alpha=mix(flash,lift*(.2+.65*gust*gust),seed.y)*smoothstep(.55,1.6,-mv.z)*(1.-smoothstep(12.,44.,-mv.z));
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((8.+flash*16.)/max(1.,-mv.z),1.6,6.);
        }`,
      fragmentShader:`
        varying float alpha;
        void main(){
          vec2 d=abs(gl_PointCoord-.5);
          gl_FragColor=vec4(1.,.86,.68,alpha*(1.-smoothstep(.27,.56,d.x+d.y)));
        }`
    }))
    scene.add(crystals)
    // Paired hinged wings, swept tips and a staggered formation.
    const flock=[],dark=new T.MeshBasicMaterial({color:0x28213c,side:T.DoubleSide})
    const wing=new T.BufferGeometry(),body=new T.BoxGeometry(.14,.125,.51)
    wing.setAttribute('position',new T.Float32BufferAttribute([0,0,-.16,.41,.035,-.22,.78,-.08,.025,0,0,-.16,.78,-.08,.025,.14,0,.115],3))
    for(let j=0;j<11;j++){
      const bird=new T.Group()
      for(const sign of [-1,1]){
        const w=new T.Mesh(wing,dark);w.scale.x=sign;bird.add(w)
      }
      bird.add(new T.Mesh(body,dark));bird.rotation.y=-1.24
      bird.scale.setScalar(.68+.33*random());flock.push(bird);scene.add(bird)
    }
    const path=new T.CatmullRomCurve3([[0,1.04,10],[1,1.64,4],[.4,4.8,-3],[-1,10.5,-12],[-4,13.2,-26],[-2,10,-43],[3,7,-58],[4,5,-69]].map(p=>v(...p)))
    function render(t,aspect){
      clock.value=t;camera.aspect=aspect
      if(t<5.4){
        const u=t/5.4
        camera.position.set(-2.2+3.45*u,.95+.5*u,12-4.1*u)
        camera.lookAt(-.75+u*.88,.34+2.4*ease(1.7,5.4,t),1.5)
        camera.fov=49
      }else if(t<10.3){
        const u=(t-5.4)/4.9
        camera.position.set(-1.6+.94*u,3.8+2.2*u,7-3*u)
        camera.lookAt(-6+9*u,9.1+2*u,-23)
        camera.fov=41
      }else{
        const u=(t-10.3)/10.7
        path.getPoint(.23+.77*(.53*u+.47*ease(0,1,u)),camera.position)
        const {x,y,z}=camera.position,down=ease(.57,1,u)
        camera.lookAt(bend(z-13),y*(.95-.85*down)-1.4,z-18+15*down)
        camera.rotateZ(.035*sin(u*PI*2))
        camera.fov=56
      }
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      dome.position.copy(camera.position)
      sun.target.position.set(0,0,camera.position.z-9)
      sun.position.copy(sun.target.position).addScaledVector(sunDir,86)
      flock.forEach((b,j)=>{
        const side=j%2?1:-1,flap=.18+.49*sin(t*5.9+j*1.8)*ease(-.4,.48,sin(t*1.25+j*.52))
        b.position.set(-17+(t-5)*6.45-j*1.26,9.9+.62*sin(t+j)+j*.17,-26+side*j*1.24-(t-6)*1.2)
        b.children[0].rotation.z=-flap;b.children[1].rotation.z=flap
      })
      return camera
    }
    function dispose(){
      const shapes=new Set(),materials=new Set()
      scene.traverse(m=>{
        if(m.isInstancedMesh)m.dispose()
        if(m.geometry)shapes.add(m.geometry)
        if(m.material&&m.material!==paint)materials.add(m.material)
      })
      shapes.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());sun.shadow.dispose()
    }
    return {scene,render,dispose}
  }
  function start(T,plant,paint){
    const set=valley(T,plant,paint),root=document.documentElement
    let time=0
    return (dt,draw,mode,audio)=>{
      time=min(21,time+dt)
      const camera=set.render(time,innerWidth/innerHeight)
      audio.tick(dt,camera.position,camera,{storm:.22+.35*ease(1,4,time),inside:false,river:0,speed:0,glide:0})
      draw(set.scene,mode,camera)
      root.style.setProperty('--opening-black',1-ease(.55,2.75,time))
      root.style.setProperty('--mist',ease(19.65,21,time))
      if(time<21)return true
      set.dispose()
      return false
    }
  }
  return {start,valley}
})()
