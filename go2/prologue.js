// The winter bundle supplies its existing Three instance, rig, scenery and post pass.
const WinterFilm=(()=>{
 const {sin,cos,PI,abs,min,max}=Math
 const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t)}
 function call(e){
   e.transmission=[
     ['Черемша','Кнопик! Наконец-то! Я нашёл корабль. В Ракушках кончаются лекарства, а на Корду никто не идёт.'],
     ['Кнопик','Ты собираешься вести корабль один?'],
     ['Черемша','Вот и я думаю, что без помощника не справлюсь. Можешь выехать прямо сейчас? Третий причал, Северный порт.'],
     ['Кнопик','У меня тут такая метель, что с крыльца не видно лыж. Переночую в приюте и на рассвете выдвинусь.'],
     ['Черемша','Договорились. Я пока заберу груз. До утра, друг!']
   ]
   e.say('Кнопик','Черемша, это Кнопик. Как слышно? Приём.')
 }
 function radio(g,box,rod){
   box(g,0x26374a,0,1.3,0,1.38,.61,.66)
   box(g,0x677780,0,1.62,0,1.4,.06,.65)
   box(g,0x71ffd1,.28,1.41,.34,.54,.17,.04)
   for(let i=0;i<6;i++)box(g,0x090f22,-.56+i*.083,1.31,.34,.04,.42,.04)
   for(const x of [.13,.43])rod(g,0xe9ac52,[x,1.17,.33],[x,1.17,.42],.077)
   rod(g,0x899ca1,[-.54,1.62,0],[-.85,2.38,0],.025)
 }
 function antenna(g,box,rod,group,batch){
   const array=group(g,0,4.84,0)
   rod(array,0x394358,[0,0,-1.24],[0,0,1.24],.064)
   for(let i=-3;i<=3;i++){
     const w=1.27-i*.18
     rod(array,0xe6e5d7,[-w,0,i*.38],[w,0,i*.38],.039)
   }
   for(const s of [-1,1])rod(array,0x889da7,[0,-1.6,0],[s*1.9,-5,1.2],.018)
   box(array,0xe7583b,0,.62,0,.16,.28,.16)
   box(array,0x324760,0,-3.65,.18,.59,.79,.42)
   batch(array)
   const cable=group(g,0,1.61,.3)
   rod(cable,0xf7a437,[0,0,0],[0,.86,0],.045)
   box(cable,0x22243e,0,.84,0,.16,.21,.17)
   return (stage,time)=>{cable.rotation.z=stage==='wind'||stage==='journal'?1.93+.17*sin(time*4):0}
 }
 // The final part of the flight runs over the real cabin and gameplay rig.
 const trackEnd=8.6,overlap=1.35,wakingDuration=11
 function descent(e){
   return e.chapter==='waking'?1-smooth((e.time-e.storyAt-trackEnd+overlap)/(wakingDuration-trackEnd+overlap)):0
 }
 function composite(renderer){
   if(!morning?.blend)return
   const {screen,eye}=morning.blend,auto=renderer.autoClear
   renderer.autoClear=false
   try{renderer.render(screen,eye)}finally{renderer.autoClear=auto}
 }
 let morning,inFlight=false
 function dawn(e,cam,draw,mode,renderer,T,plant,paint,sky){
   if(e.chapter!=='waking'&&!inFlight)return false
   const t=e.chapter==='waking'?e.time-e.storyAt:wakingDuration
   if(t>=trackEnd){
     if(t>=wakingDuration){document.body.classList.remove('sailing');inFlight=false}
     if(morning){
       if(morning.blend){
         const {plate,target}=morning.blend
         plate.geometry.dispose();plate.material.dispose();target.dispose()
       }
       for(const object of morning.grove){
         object.dispose();object.geometry.dispose()
       }
       for(const object of [morning.snow,morning.dust,morning.domeMesh]){
         object.geometry.dispose();object.material.dispose()
       }
       morning.veils.dispose()
       morning.sun.shadow.dispose()
       morning=null
     }
     return false
   }
   if(!morning){
     const scene=new T.Scene(),dome=sky(scene),domeMesh=scene.children[0]
     const trail=z=>1.5*sin(z*.23)+min(0,z+10)*.51
     const height=(x,z)=>{
       const slope=smooth((abs(x-trail(z))-2)/17)
       const ridge=smooth((-z-12)/42)
       return .29*sin(.28*x+.13*z)+.27*cos(.45*z-.17*x)+.06*cos(x*1.6+z*.8)
          +slope*(.9+.74*sin(z*.17+.21*x)+.37*sin(x*.53+z*.27))
          +ridge*(2+slope*(6+4*sin(.17*x+.09*z)+1.4*cos(.31*x-.13*z)))
          -.35*(1-smooth(abs(x-trail(z))/2.4))
     }
     let seed=33871
     const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
     const grove=[]
     for(const [kind,v,count] of [['fir',0,158],['fir',2,134],['fir',4,144],['fir',5,128],
        ['tree',1,59],['tree',3,55],['rock',2,92],['understory',2,127],['shrub',0,117]]){
       const mesh=new T.InstancedMesh(plant(kind,v),paint,count),o=new T.Object3D()
       const tall=kind==='fir'||kind==='tree'
       for(let i=0;i<count;i++){
         const z=16-rand()*(tall?78:45)
         const side=rand()<.5?1:-1
         const x=trail(z)+side*((tall?4.6:2.4)+rand()**1.18*(tall?42:16))
         const size=tall?.63+rand()**1.55*1.06:.24+rand()*.56
         o.position.set(x,height(x,z)-.13,z)
         o.scale.set(size,size*(.85+.44*rand()),size)
         o.rotation.set(0,6.28*rand(),.14*(rand()-.5))
         o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
       }
       mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);grove.push(mesh)
     }
     const floor=new T.PlaneGeometry(148,117,214,180).rotateX(-PI/2).translate(0,0,-34)
     const pos=floor.attributes.position,colors=[],hue=new T.Color(),shade=new T.Color(0x7d90bd)
     for(let i=0;i<pos.count;i++){
       const x=pos.getX(i),z=pos.getZ(i)
       pos.setY(i,height(x,z))
       hue.setHex(0xf0f6ff).lerp(shade,.13+.25*rand()+.32*smooth(abs(x-trail(z))/9))
       colors.push(hue.r,hue.g,hue.b)
     }
     floor.setAttribute('color',new T.Float32BufferAttribute(colors,3));floor.computeVertexNormals()
     const snow=new T.Mesh(floor,new T.MeshLambertMaterial({vertexColors:true}))
     snow.receiveShadow=true
     const sun=new T.DirectionalLight(0xffbf89,3.68)
     sun.position.set(-23,10,-43);sun.target.position.set(0,0,-8);sun.castShadow=true
     Object.assign(sun.shadow.camera,{left:-24,right:24,top:21,bottom:-21,far:91})
     sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.027
     const crystals=new T.BufferGeometry(),pts=[]
     for(let i=0;i<1170;i++)pts.push(21*sin(i*7.9),i*2.35%18,14-(i*17.82)%49)
     crystals.setAttribute('position',new T.Float32BufferAttribute(pts,3))
     const dust=new T.Points(crystals,new T.PointsMaterial({color:0xffe6b6,size:.044,transparent:true,opacity:.77,depthWrite:false,blending:T.AdditiveBlending}))
     scene.add(snow,sun,sun.target,dust,new T.HemisphereLight(0xffe6ee,0x8772ae,1.56))
     scene.fog=new T.FogExp2(0xf5b6ab,.028)
     const veils=dawnVeils(T,scene,[[2,1,-7,26,3],[-1,2,-18,46,5],[-10,4,-32,54,9],[-21,7,-46,61,11],[-28,12,-60,81,12]],0xffdac1)
     const track=new T.CatmullRomCurve3([[1.1,1.16,12],[-.65,1.48,6],[1.3,2.77,-1],[-.3,5.45,-8],[-4.8,9.25,-14],[-10.6,13.43,-20]].map(p=>new T.Vector3(...p)))
     inFlight=true;morning={scene,grove,dome,snow,dust,sun,domeMesh,veils,track}
     document.body.classList.add('sailing')
     EagleSight.hide()
   }
   const u=min(1,max(0,t/trackEnd)),lift=smooth((u-.22)/.78)
   cam.photo=true;cam.fixedView=false;cam.fov=55-12*lift+max(0,1.28-cam.aspect)*23
   cam.updateProjectionMatrix()
   morning.dust.position.set(t*.32,-.22*t,0)
   morning.track.getPoint(.58*u+.42*smooth(u),cam.position)
   const {x,y,z}=cam.position
   cam.lookAt(x-1.6-10.4*smooth(u),y+.51+lift*.43,z-18)
   cam.rotateZ(.023*sin(2*PI*u))
   cam.updateMatrixWorld();morning.dome(cam,5,t,0);morning.veils.update(t)
   document.querySelector('#fadeWinter').style.opacity=String(1-smooth(t/.85))
   if(t<trackEnd-overlap){draw(morning.scene,mode,cam);return true}
   // Blend two live renders. Keep the shot camera independent of player zoom.
   if(!morning.blend){
     const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
     const screen=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
     const plate=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
       uniforms:{image:{value:target.texture},weight:{value:1}},
       vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
       fragmentShader:'varying vec2 v;uniform sampler2D image;uniform float weight;void main(){gl_FragColor=vec4(texture2D(image,v).rgb,weight);}',
       transparent:true,depthWrite:false,depthTest:false
     }))
     screen.add(plate);morning.blend={target,screen,eye,plate}
   }
   const {target,plate}=morning.blend,old=renderer.getRenderTarget()
   target.setSize(renderer.domElement.width,renderer.domElement.height)
   plate.material.uniforms.weight.value=smooth((trackEnd-t)/overlap)
   renderer.setRenderTarget(target)
   try{draw(morning.scene,mode,cam)}finally{renderer.setRenderTarget(old)}
   return false
 }
 function tackle(T,ship,raft,group,rod,batch){
   const posts=group(ship),ropes=[]
   for(const x of [-2.84,-.2]){
     rod(posts,0x354659,[x,2.1,1.52],[x,4.35,1.64],.074)
     rod(posts,0xa45231,[x,3.54,1.58],[x,4.42,2.48],.048)
     rod(posts,0xead8ae,[x,4.35,1.64],[x,4.47,2.86],.059)
     const cable=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:11},()=>new T.Vector3())),new T.LineBasicMaterial({color:0x17192b}))
     cable.frustumCulled=false;ship.add(cable)
     ropes.push({x,cable})
   }
   batch(posts)
   return launch=>{
     for(const {x,cable} of ropes){
       const pos=cable.geometry.attributes.position
       for(let i=0;i<11;i++){
         const f=i*.1,free=smooth((launch-.85)/.15)
         pos.setXYZ(i,x,4.47+(raft.position.y-4.18)*f-.23*sin(PI*f)+free*f*2.7,
           2.86+(raft.position.z-2.86)*f*(1-free))
       }
       pos.needsUpdate=true
     }
   }
 }
 function driftSnow(T,scene){
   const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.32,color:0xbbd8ff}),128)
   mesh.frustumCulled=false;scene.add(mesh)
   const o=new T.Object3D()
   return (x,t,force)=>{
     mesh.visible=force>0
     for(let i=0;i<128;i++){
       const f=(t*1.52+i*.618)%1,side=i%2?1:-1
       o.position.set(x-3-7*f,.09+.47*f*(sin(19*i)+1),side*(1.34+.85*f)+.28*sin(i))
       o.scale.setScalar(.24*force*(1-f)*(.4+f))
       o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
     }
     mesh.instanceMatrix.needsUpdate=true
   }
 }
 // Layers behind the existing roadside trees, lamps on the coach and
 // navigation lights on the vessel. All three live in their parents' frames.
 function weatherDeck(T,scene,bus,forest,ship,group,box,batch,swell){
   const line=group(forest)
   for(let j=-13;j<=13;j++){
     const x=j*3.7
     for(const z of [-2.32,2.38]){
       if(z<0&&abs(x)<6)continue
       box(line,0x35384b,x,.39,z,.084,.78,.084)
       box(line,0xf5c777,x,.73,z,.087,.15,.087)
     }
   }
   batch(line)
   const obj=new T.Object3D()
   const color=new T.Color()
   const lamps=[]
   function lamp(parent,x,y,z,tint,size){
     const m=new T.ShaderMaterial({
       uniforms:{tint:{value:new T.Color(tint)},strength:{value:1}},
       depthWrite:false,transparent:true,blending:T.AdditiveBlending,
       vertexShader:`varying vec2 v;void main(){
         vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
         v=uv-.5;p.xy+=position.xy*length(modelMatrix[0].xyz);
         gl_Position=projectionMatrix*p;
       }`,
       fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float strength;
         void main(){float r=length(v);
           float g=.28*exp(-r*9.)+.8*exp(-r*39.)+.095*exp(-abs(v.y)*94.);
           gl_FragColor=vec4(tint,strength*g*(1.-smoothstep(.31,.5,r)));
         }`
     })
     const mesh=new T.Mesh(new T.PlaneGeometry(1,1),m)
     mesh.position.set(x,y,z);mesh.scale.setScalar(size);mesh.frustumCulled=false
     parent.add(mesh);lamps.push(m.uniforms.strength)
   }
   for(const z of [-.92,.92]){
     lamp(bus,4.49,.96,z,0xffd898,2.15)
     lamp(bus,-4.41,1.08,z,0xff372a,.87)
   }
   lamp(ship,1.25,2.86,1.85,0x6fffbe,1.28)
   lamp(ship,1.25,2.86,-1.85,0xff3826,1.28)
   // The shoal comes into the bow wave as the vessel pitches down.
   const reef=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({roughness:.48,flatShading:true}),17)
   reef.castShadow=true;scene.add(reef)
   for(let j=0;j<reef.count;j++){
     const h=.68+.63*sin(j*5.42)**2
     obj.position.set(7.7+sin(j*6.82)*1.31,-.42-.35*cos(j*2.75),-1.11-j*.39)
     obj.scale.set(.7+.43*cos(j*5.31),h*1.52,1.08)
     obj.rotation.set(j*.13,2.71*j,.37);obj.updateMatrix()
     reef.setMatrixAt(j,obj.matrix);reef.setColorAt(j,color.setHex(j%2?0x334453:0x202c3a))
   }
   const wood=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),24)
   wood.frustumCulled=false;scene.add(wood)
   return (shot,t,flash)=>{
     for(const [j,l] of lamps.entries())l.value=j<4?(shot===1?1.52:.28):(.95+.22*flash)
     reef.visible=shot===4;wood.visible=reef.visible&&t>=3.9
     if(!reef.visible)return
     reef.position.x=9*(1-smooth(t/4.15))
     if(!wood.visible)return
     for(let j=0;j<wood.count;j++){
       const d=max(0,t-3.9-j*.036),x=6.7-d*(.68+.54*sin(13*j)**2),z=(j%2?-1:1)*(.89+(1.43+.4*sin(j))*min(2,d)+.47*d)
       const surface=swell(x,z,t)
       const y=max(surface,1+(4+sin(j)*2)*d-4.9*d*d)
       obj.position.set(x,y,z)
       obj.scale.set(d>0?.19+.83*sin(4.21*j)**2:0,.071,.135)
       obj.rotation.set(.24*sin(2*t+j),j*7+d*.24,y>surface?d*5:.24*cos(1.7*t+j))
       obj.updateMatrix();wood.setMatrixAt(j,obj.matrix)
       wood.setColorAt(j,color.setHex(j%3?0xb4693c:0xedc892))
     }
     wood.instanceMatrix.needsUpdate=true
   }
 }
 function passage(avatar,island,audio,api){
   return northbound(avatar,island,audio,api,{weatherDeck,driftSnow,tackle})
 }
 return {call,radio,antenna,dawn,descent,composite,passage,wakingDuration}
})()
