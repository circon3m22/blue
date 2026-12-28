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
 const wakingDuration=8.6
 let morning
 function dawn(e,cam,draw,mode,audio,T,plant,paint,sky){
   if(e.chapter!=='waking')return false
   const t=e.time-e.storyAt
   if(t>=wakingDuration){
     if(morning){
       document.body.classList.remove('sailing')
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
     morning={scene,grove,dome,snow,dust,sun,domeMesh,veils,track}
     document.body.classList.add('sailing')
     EagleSight.hide()
   }
   const u=min(1,max(0,t/wakingDuration)),lift=smooth((u-.22)/.78)
   cam.photo=true;cam.fixedView=false;cam.fov=55-12*lift+max(0,1.28-cam.aspect)*23
   cam.updateProjectionMatrix()
   morning.dust.position.set(t*.32,-.22*t,0)
   morning.track.getPoint(.58*u+.42*smooth(u),cam.position)
   const {x,y,z}=cam.position
   cam.lookAt(x-1.6-10.4*smooth(u),y+.51+lift*.43,z-18)
   cam.rotateZ(.023*sin(2*PI*u))
   cam.updateMatrixWorld();morning.dome(cam,5,t,0);morning.veils.update(t)
   document.querySelector('#fadeWinter').style.opacity=String(1-smooth(t/.85)*smooth((wakingDuration-t)/.91))
   draw(morning.scene,mode,cam)
   return true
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
   const fir=forest.children.find(o=>o.isInstancedMesh)
   const trees=new T.InstancedMesh(fir.geometry,fir.material,116)
   const color=new T.Color()
   for(let j=0;j<trees.count;j++){
     const z=(j%2?1:-1)*(16+18*sin(j*91.44)**2)
     obj.position.set(j*.94-53,-.35,z)
     obj.rotation.set(0,j*7,0);obj.scale.setScalar(.74+.71*sin(j*3.82)**2);obj.updateMatrix()
     trees.setMatrixAt(j,obj.matrix)
   }
   forest.add(trees)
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
 const shots=[
   [8.8,'Северный перевал','Кнопик · Подождите! Мне до порта!'],
   [5.6,'','Черемша  /  по рации · Третий причал. Увидишь красную трубу.'],
   [11.5,'Северный порт','Черемша · Держи трос! Медленно… вот так.'],
   [6.1,'Шестой день в пути','Кнопик · Земля! Вон там, за тучей.'],
   [19,'','Черемша · Держись за поручень!']
 ]
function passage(avatar,island,audio,{T,road,valley,coach,vessel,port,group,sky,crossingWater,ease,box,rod,batch,cargo}){
 const scene=new T.Scene(),{dog,legs,arms,body}=avatar
 const strip=road(scene);strip.position.set(-1.85,0,0)
 const forest=valley(scene),{bus,drive}=coach(scene)
 const {ship,flag,radar,load}=vessel(scene),pier=port(scene)
 const mate=group(ship,2.77,2.09,.61),coat=group(mate)
 coat.add(globalThis.createCheremsha(T))
 const crates=[load,cargo(ship,3.35,2.53,.75),cargo(ship,2.26,2.53,.75)]
 const sling=group(ship),pallet=group(ship)
 // The travelling hoist spans the dock. Its timber pallet stays under
 // the medicine when the empty tackle lifts off.
 const gantry=group(pier)
 for(const x of [-.65,7.36]){
   rod(gantry,0xbe5133,[x,-2,7.8],[x,11,7.8],.15)
   rod(gantry,0xbe5133,[x,6.8,7.8],[x,10.5,2.2],.109)
   box(gantry,0xc3782c,x,10.5,3.7,.29,.45,10.4)
 }
 for(const z of [.75,7.8])box(gantry,0xcc882f,3.36,10.77,z,8.34,.45,.32)
 batch(gantry)
 for(const side of [-1,1])rod(sling,0x332935,[side*1.56,0,0],[0,1.62,0],.04)
 const winch=group(ship)
 box(winch,0xbd5831,0,0,0,1.26,.68,1.14)
 box(winch,0xe29b3d,-.85,.45,0,7.84,.22,.46)
 batch(winch)
 const cable=group(ship)
 rod(cable,0x302a31,[0,0,0],[0,1,0],.04);batch(cable)
 box(pallet,0x996543,0,-.4,0,3.54,.08,1.05);batch(pallet);batch(sling)
 const raft=group(ship)
 for(let j=-5;j<=5;j++){
   const w=1.47-.029*j*j
   box(raft,0x784327,j*.36,0,0,.37,.18,w)
   for(const s of [-1,1]){
     box(raft,0xe85827,j*.36,.23,s*w*.5,.39,.45,.17)
     box(raft,0xffeab7,j*.36,.42,s*w*.5,.39,.08,.2)
   }
   if(j%3===0)box(raft,0xc8884f,j*.36,.28,0,.27,.11,w)
 }
 batch(raft);raft.position.set(-1.52,2.22,2.18)
 const pump=group(ship,3.85,2.12,-.79)
 box(pump,0x263552,0,.39,0,.73,.77,.62)
 rod(pump,0xc7312c,[0,.78,0],[0,.94,0],.26)
 rod(pump,0xeacf8d,[-.5,.98,0],[.5,.98,0],.058)
 rod(pump,0x414754,[0,.39,0],[0,.39,-1.23],.13)
 batch(pump)
 const outlet=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xbce7ff}),44)
 outlet.frustumCulled=false;ship.add(outlet);outlet.visible=false
 const lower=tackle(T,ship,raft,group,rod,batch)
 const squall=offshoreSquall(T,scene)
 squall.wall.position.set(28,18,-57);squall.wall.scale.set(126,38,1);squall.wall.rotation.y=-.44
 const drift=driftSnow(T,scene)
 const swell=(x,z,t)=>{
   const a=x*.303-z*.181-1.68*t,b=z*.59+x*.43+2.17*t
   const surge=1.84*Math.exp(-((z-2-(t-15.56)*5)**2)/5.5)
   return .08+surge+(.69+.62*ease(0,4,t))*(sin(a)-.17*cos(2*a)+.32*sin(b)+.12*cos(1.52*x+z*.84-t*3))
 }
 const effect=weatherDeck(T,scene,bus,forest,ship,group,box,batch,swell)
 const burst=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xd9edff,opacity:.68,transparent:true,depthWrite:false}),310)
 burst.frustumCulled=false;scene.add(burst)
 const dome=sky(scene)
 const ocean=new T.PlaneGeometry(144,144,168,168).rotateX(-PI/2),surf=ocean.attributes.position
 const {material,seaState}=crossingWater(),water=new T.Mesh(ocean,material)
 const hemi=new T.HemisphereLight(0xfff2ee,0x869ec7,1.2),sun=new T.DirectionalLight(0xffdcac,2)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.4,far:68})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;sun.shadow.bias=-.00023
 scene.add(hemi,sun,sun.target,water,dog)
 scene.fog=new T.Fog(0x899ac1,12,56)
 const drops=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xc2dcff,transparent:true,opacity:.49,depthWrite:false}),620)
 scene.add(drops);drops.frustumCulled=false
 const mist=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,opacity:.35,depthWrite:false}),90)
 scene.add(mist);mist.frustumCulled=false
 const o=new T.Object3D(),label=document.createElement('div')
 label.style.cssText='position:fixed;left:50%;bottom:max(5.4vh,env(safe-area-inset-bottom));transform:translateX(-50%);width:94%;text-align:center;font:clamp(12px,1.85vw,17px)/1.4 Tiny,sans-serif;color:white;text-shadow:1px 2px 2px #121427;pointer-events:none'
 const title=document.createElement('div')
 title.style.cssText='position:fixed;top:max(24px,6vh);left:4vw;color:#fff4cc;font:clamp(14px,2vw,18px) Tiny,sans-serif;text-shadow:1px 2px 2px #121427;letter-spacing:1px'
 document.body.append(label,title)
 // A fresh tab needs a gesture to start Web Audio. Arrival from the bus
 // already has one, so only the standalone replay waits for the viewer.
 let waiting=location.hash==='#voyage'
 if(waiting){
   const play=document.createElement('button')
   play.className='gold'
   play.textContent='▶  Путь на Корду'
   play.style.cssText='position:fixed;bottom:15%;left:50%;transform:translateX(-50%);white-space:nowrap;z-index:5'
   play.onclick=()=>{waiting=false;play.remove()}
   document.body.append(play)
 }
 const fade=document.querySelector('#fadeWinter')
 let shot=0,t=0,ended=false,foley=0,cue=0
 const sounds=[[[.15,'diesel',.55]],[[0,'diesel',.36],[1.1,'signal',.24]],[[.24,'foghorn',.58]],[[1.4,'foghorn',.29],[5.3,'thunder',.53]],[[3.18,'thunder',.91],[3.92,'boom',.52],[5.7,'splash',.93],[7.09,'splash',.86],[9.55,'thunder',1],[12.68,'splash',1],[15.8,'thunder',1],[16.19,'splash',1]]]

 function update(dt,cam){
   if(ended)return
   if(waiting)dt=0
   t+=dt
   while(t>=shots[shot][0]){
     t-=shots[shot][0];shot++;cue=0;foley=0
     if(shot===shots.length){ended=true;island();return}
   }
   const [length,name,text]=shots[shot],u=t/length,storm=shot===4,crossing=shot===3,night=shot===1
   if(crossing)KordaScore.prepare('fracture')
   if(!waiting)KordaScore.enter(storm||crossing&&t>4.86?'fracture':'voyage')
   mate.position.x=2.74
   mate.position.z=-.49;mate.rotation.y=storm?.28:-.24-.48*ease(3.6,6.6,t)
   coat.rotation.z=.049*sin(t*3)
   coat.position.y=.024*sin(t*4)
   const line=storm?
     t<3.6?text:t<7.22?'Черемша · Пробоина! Вода в трюме!':
     t<9.3?'Кнопик · Лекарства! Все три ящика за бортом!':
     t<12.5?'Черемша · Спускай шлюпку! Я запущу помпу!':
     t<15.7?'Кнопик · Давай руку! Вместе, на счёт три…':
     t<17.5?'Черемша · КНОПИК!':''
     :shot===2&&t>6.36?(t<8.9?'Кнопик · Все три на борту!':'Черемша · Следующая остановка — Корда.'):text
   if(label.textContent!==line||title.textContent!==name.toUpperCase()){
     if(shot===1)globalThis.FieldRadio?.quote(line)
     else if(label.hidden)globalThis.FieldRadio?.hide()
     label.hidden=shot===1
     title.textContent=name.toUpperCase()
     label.innerHTML='<span style="padding:3px 8px;background:#0b1528b8;box-decoration-break:clone">'+line+'</span>'
   }
   title.style.opacity=String(1-ease(2.4,3.8,t))
   label.style.opacity=String(ease(.61,1.1,t)*(1-ease(length-.68,length-.25,t)))
   fade.style.backgroundColor="#060b17";fade.style.opacity=storm&&t>16?String(ease(16,17.4,t)):waiting?"0":String(max(0,1-min(t,length-t)*3.3))
   cam.fixedView=false;cam.photo=true
   const flash=storm?.51*Math.exp(-abs(t-2.78)*22)+Math.exp(-abs(t-3)*10)+.78*Math.exp(-abs(t-9.2)*11)+Math.exp(-abs(t-15.67)*8):0
   scene.fog.color.setHex([0xffd2b7,0x303f68,0xffd0ac,0x96a6b6,0x435f7a][shot])
   squall.wall.visible=crossing||storm
   squall.animate(storm?6.1+t:t,crossing?Math.exp(-abs(t-4.89)*8):flash)
   scene.fog.near=storm?11:21;scene.fog.far=crossing?124:storm?72:104
   sun.intensity=storm?.6+flash*5:night?.48:2.27
   sun.color.setHex(storm||night?0xc1dcff:0xffe1ae)
   hemi.intensity=storm?.76+flash:night?.59:1.41
   forest.visible=strip.visible=bus.visible=shot<2
   strip.userData.stop.visible=shot===0
   ship.visible=shot>=2;water.visible=shot>=2;pier.visible=shot===2
   burst.visible=storm;lower(0);drift(0,0,0)
   dog.visible=true
   drops.visible=shot<3||storm
   mist.visible=shot>=2
   dog.rotation.set(0,0,0)
   let walk=0,brace=0
   function look(x,y,z,a,b,c,fov=38,roll=0){
     cam.fov=2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,Math.min(2.05,1.22/cam.aspect)))*180/PI
     cam.updateProjectionMatrix()
     cam.position.set(x,y,z);cam.lookAt(a,b,c);cam.rotateZ(roll)
     sun.target.position.set(a,0,c);sun.position.set(a+8,17,c+9)
   }
   if(shot===0){
     const x=-2.55-21*(1-ease(-.8,3.48,t))**1.4+16*ease(6.31,9.24,t)
     const open=ease(3.12,3.96,t)-ease(5.84,6.32,t)
     drive(x,open);drift(x,t,1-ease(2,3.94,t)+ease(6.34,7.7,t))
     const f=ease(3.85,5.87,t)
     dog.position.set(-1.38*(1-f),.57*ease(.48,.97,f),-2.85+1.92*f)
     dog.visible=f<.93
     dog.rotation.y=-1.24+1.87*ease(1.7,3.85,t)-.63*f
     walk=sin(f*13)
     if(t<3.12){
       // The bus brakes across the frame. The shelter sits behind the dog.
       const a=ease(0,3.12,t)
       look(9-2*a,4.9-a*2.35,-8.2,x*.58,1.45,-1.15,41)
     }else if(t<6.31){
       const a=ease(3.12,6.31,t)
       look(8.35-a*1.63,2.44+.73*a,-6.7,-1.45,1.47,-1.52,39)
     }else{
       const a=ease(6.31,8.8,t)
       look(-8.6,6.2+5*a,-8.25,x*.68,1.21,.06,40)
     }
   }else if(night){
     const x=-16+32*u;drive(x,0);drift(x,t,.9);dog.visible=false
     // Track the coach across the pass, keeping both axles above the captions.
     if(t<2.54)look(x+13-3*u,2.85+1.65*u,-5.7,x+1,.78,0,39)
     else look(x-9-6*u,13+7*u,-15-4*u,x+1,.64,0,38,-.022*sin(PI*u))
   }else if(shot===2){
     ship.position.y=.054*sin(t*2.5)
     const z=10.4-9.42*ease(.38,7.36,t)
     dog.position.set(2.05,1.35+.74*ease(4.4,1.78,z),z);dog.rotation.y=PI-ease(6.3,7.5,t)*.86
     walk=sin(t*10)*ease(.38,1.32,t)*(1-ease(6.54,7.36,t))
     const lift=ease(.65,6.6,t)
     for(const [j,crate] of crates.entries()){
       crate.position.set(5.24-j*1.05,1.84+.69*lift+2.6*sin(PI*lift),6.2-5.45*lift)
     }
     pallet.position.copy(crates[1].position)
     sling.position.copy(crates[1].position);sling.position.y+=ease(6.6,8.7,t)*5
     winch.position.set(4.19,10.14,sling.position.z)
     cable.position.copy(sling.position);cable.position.y+=1.62
     cable.scale.y=10.14-cable.position.y
     if(t<4.2)look(23-12*u,15-11*u,-11+7*u,1.45,3.9,3.81,39)
     else if(t<8.2){
       const a=ease(4.2,8.2,t)
       look(15.2-3*a,6.15+1.8*a,-3.6-3*a,2.42,3.26,2.1-1.6*a,40)
     }else{
       const a=ease(8.2,11.5,t)
       look(15-7*a,6.4+5.4*a,-18-5*a,.25,3,0,39)
     }
   }else if(crossing){
     // The first distant rumble cuts off the travelling music.
     sling.visible=cable.visible=winch.visible=false
     ship.position.y=.12*sin(t*1.8);ship.rotation.x=.038*sin(t*1.75)
     ship.updateMatrix()
     dog.position.set(1.67,2.09,.78).applyMatrix4(ship.matrix)
     dog.rotation.y=2.57
     mate.rotation.y=2.32
     const reveal=ease(0,6.1,t)
     look(-17+8*reveal,6.8-3.1*reveal,21+2*reveal,3.2+2*reveal,5.2+1.2*reveal,-4,40-.8*reveal)
   }else if(storm){
     sling.visible=cable.visible=winch.visible=false
     const force=ease(0,2,t),sink=ease(4,18,t),crash=ease(14.8,16.9,t)
     // Sample buoyancy across the hull. The bow settles and the starboard
     // rail dips progressively as the flooded hold takes on water.
     const bow=swell(4,0,t),stern=swell(-4,0,t),mid=swell(0,0,t)
     const tilt=Math.atan2(swell(0,-2,t)-swell(0,2,t),4)
     ship.position.set(0,.35*mid+.325*(bow+stern)-sink*1.11,0)
     ship.rotation.set(.61*tilt+.51*crash,0,Math.atan2(bow-stern,8)-.215*sink)
     ship.updateMatrix()
     const run=ease(7.7,10,t),jump=ease(14.9,16.55,t)
     dog.position.set(1.36-2.54*run,2.09,1.05+.68*ease(0,.27,run)).applyMatrix4(ship.matrix)
     // Once swept clear, follow the breaking wave instead of rotating
     // around the sinking ship. The loose raft is drifting beyond reach.
     if(jump>0){
       dog.position.z+=jump*3.15
       const fall=smooth((jump-.33)/.67)
       dog.position.y+=1.36*sin(PI*jump)+(swell(dog.position.x,dog.position.z,t)-.94-dog.position.y)*fall
     }
     dog.quaternion.copy(ship.quaternion);dog.rotateY(-1.23*sin(PI*run)+.45*(1-run));dog.rotateX(jump*1.85)
     const pumpTime=ease(4.4,6.4,t)
     mate.position.x=2.74+.28*pumpTime
     mate.rotation.y+=1.56*pumpTime
     coat.rotation.x=pumpTime*(.16+.14*sin(t*6))
     outlet.visible=t>6.4
     if(outlet.visible){
       for(let j=0;j<outlet.count;j++){
         const k=(j*.179+1.86*t)%1
         o.position.set(3.85+.22*k*sin(j),2.51+.7*k-4*k*k,-2.02-3.1*k)
         o.scale.setScalar(.043+.046*k);o.updateMatrix();outlet.setMatrixAt(j,o.matrix)
       }
       outlet.instanceMatrix.needsUpdate=true
     }
     brace=.85*force;walk=sin(t*12)*(run>0&&run<1)
     for(const [j,crate] of crates.entries()){
       const f=ease(4.05+j*.64,6.1+j*.64,t)
       crate.position.set(5.24-j*1.05-.73*f,2.53+1.21*sin(PI*f)-2.36*f*f*f,.75+4.4*f)
       if(f<1||crate.parent===ship)crate.rotation.set(-f*3.42,.8*f,j*f)
       if(f===1){
         if(crate.parent===ship){scene.attach(crate);crate.userData.origin=crate.position.clone()}
         const start=crate.userData.origin,drift=t-6.1-j*.64
         const x=start.x-drift*.96,z=start.z+drift*.65
         crate.position.set(x,start.y+(swell(x,z,t)+.25-start.y)*smooth(drift*2),z)
         crate.rotation.x=-PI+.23*sin(t*2.3+j)
         crate.rotation.y=.8+drift*.36
       }
     }
     const launch=ease(9.7,12.58,t)
     raft.position.set(-1.52,2.22+sin(PI*launch)*.41-2.25*launch,2.18+2.63*launch)
     lower(launch)
     for(let j=0;j<burst.count;j++){
       const f=(j*.618+t*1.18)%1,side=j%2?1:-1
       const x=6.7-12.5*(j%73)/73,z=side*(1.71+f*1.41)
       const h=swell(x,z,t),foam=ease(.55,1.66,h-ship.position.y)
       const spray=foam*(.5+.5*sin(j*114))
       o.position.set(x-f*2.75,h+sin(PI*f)*spray*2.2,z)
       o.scale.setScalar(.082*spray*(1-f));o.updateMatrix();burst.setMatrixAt(j,o.matrix)
     }
     burst.instanceMatrix.needsUpdate=true
     if(launch===1){
       if(raft.parent===ship){scene.attach(raft);raft.userData.origin=raft.position.clone()}
       const f=t-12.58
       const start=raft.userData.origin,x=start.x-f*.57,z=start.z+f*.79
       raft.position.set(x,start.y+(swell(x,z,t)-start.y)*smooth(f*3),z)
       raft.rotation.set(.27*sin(t*3),.15*f,.26*cos(t*2))
     }
     // Cut on the first strike, then follow the loose cargo, evacuation
     // and last breaking wave. The camera never crosses the deck.
     const roll=.032*sin(1.63*t)
     if(t<3.64)look(-12+t*1.9,4.75-.91*sin(1.6*t),24-t,1.8,5.4,-3,40,roll)
     else if(t<7.7){
       const a=ease(3.64,7.7,t)
       look(16-6*a,7+3*a,12+6*a,3.55-a,2.88-1.56*a,1.8+1.7*a,44,roll)
     }else if(t<10.36){
       const a=ease(7.7,10.36,t)
       look(17-3*a,9.1-a*3,-13-3*a,1.15,2.77,-.32,38,-roll)
     }else if(t<14.76){
       const a=ease(10.36,14.76,t)
       look(5.2-11*a,8.15-3.35*a,19.5+a*2,-.92,2.15-.72*a,1.76+a,40,roll)
     }else{
       const a=ease(14.76,18,t)
       look(13.71+3*a,4.8+8*a,13+7*a,-.8,1.43,1.46,41,.115*crash)
     }
   }
   flag.rotation.y=.19*sin(t*5);radar.rotation.y=t*1.9
   const hail=shot===0?ease(.24,.83,t)*(1-ease(2.62,3.43,t)):0
   const reach=storm?ease(9.4,10.43,t)*(1-ease(12.6,13.4,t)):0
   const hold=crossing?ease(.12,1.24,t):0
   const lean=storm?ship.rotation.z:0
   body.position.y=.54+.049*abs(walk)-.065*brace-.08*reach
   body.rotation.set(.12*abs(walk)+.2*reach,0,-.55*lean)
   avatar.head.rotation.set(-.11+.056*sin(t*2)+.21*reach,.13*sin(t*1.6)+.4*reach,-.055*cos(t*2)-.29*lean)
   avatar.tail.rotation.y=.42*sin(t*5)
   for(let i=0;i<2;i++){
     const side=i?1:-1
     legs[i].rotation.x=side*(walk*.75+.29*brace)
     legs[i].rotation.z=side*brace*.19
     arms[i].rotation.set(-legs[i].rotation.x*.72-brace*.76-reach*.53-(i?hold*2.32:0),0,
       side*(.15+.63*brace+(i?hail*(2.43+.4*sin(t*10)):0)))
     if(avatar.elbows?.[i])avatar.elbows[i].rotation.x=-.26-.44*reach
     avatar.eyes[i].scale.y=max(.06,min(1,abs((t%3.8)-2.7)*12)*(1-.66*brace*flash))
   }
   // Keep the horizon and spray in the same light as the lightning.
   effect(shot,t,flash)
   dome(cam,storm?3:crossing?4:shot,t,flash)
   if(drops.visible){
     for(let i=0;i<drops.count;i++){
       const s=.014+.021*(i%13)/13
       o.scale.set(s,storm?.48:s,s)
       const x=i*14.23+t*(storm?6:.46),z=i*8.371+t*(storm?1.57:.13)
       o.position.set(x+48*Math.round((cam.position.x-x)/48),13-((i*3.743+t*(storm?17:1.32))%14),z+48*Math.round((cam.position.z-z)/48))
       o.rotation.z=storm?.33:0;o.updateMatrix();drops.setMatrixAt(i,o.matrix)
     }
     drops.instanceMatrix.needsUpdate=true
   }
   if(water.visible){
     seaState.value.set(t,+storm,flash,0)
     water.material.color.setHex(storm?0x135174:0x427ea3)
     for(let i=0;i<surf.count;i++){
       const x=surf.getX(i),z=surf.getZ(i)
       surf.setY(i,storm?swell(x,z,t):.11*(sin(x*.48-2.4*t+sin(z))+.37*sin(z*.94+x*.9+t*3)))
     }
     surf.needsUpdate=true;ocean.computeVertexNormals()
     for(let j=0;j<mist.count;j++){
       const f=(j*.618+t*(storm?1.17:.51))%1
       if(!storm){
         o.position.set(-3.73-f*3,6+f*4,sin(j)*.42);o.scale.setScalar(.31+.62*f)
       }else{
         const size=(.03+.16*sin(j*27)**2)*(1-f)
         o.scale.set(size*1.7,size,size)
         o.position.set(7.3-f*6,.18+sin(f*PI)*2.36*abs(sin(j*6.56)),(j%2?1:-1)*(.48+f*2.56))
       }
       o.updateMatrix();mist.setMatrixAt(j,o.matrix)
     }
     mist.material.color.setHex(!storm?0x63708e:0xe6fcff);mist.instanceMatrix.needsUpdate=true
   }
   cam.updateMatrixWorld()
   audio.tick(dt,dog.position,cam,{storm:storm?1:.1,river:water.visible?1:0,speed:night?.95:.23})
   const next=sounds[shot][cue]
   if(!waiting&&next&&t>=next[0]){audio.play(next[1],dog.position.clone(),next[2]);cue++}
   foley-=dt
   if(foley<0&&abs(walk)>.5){
     audio.play(shot===0?'powder':shot===2?'deck':'grit',dog.position,.23)
     foley=.29
   }
 }
 return {scene,update}
}

 return {call,radio,antenna,dawn,passage,wakingDuration}
})()
