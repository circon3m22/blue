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
 function pines(T,plant,paint,count,place){
   const trees=new T.InstancedMesh(plant('fir',3),paint,count),o=new T.Object3D()
   for(let i=0;i<count;i++){
     place(o.position,i)
     o.scale.setScalar(.54+.56*sin(i*9.34)**2)
     o.rotation.y=i*2.39;o.updateMatrix();trees.setMatrixAt(i,o.matrix)
   }
   trees.castShadow=trees.receiveShadow=true
   return trees
 }
 let grove,morning
 function trail(scene,center,road,sea,U,T,plant,paint){
   if(grove)return
   grove=pines(T,plant,paint,182,(p,i)=>{
     const z=i%26*2.14
     p.set(center/U+(i%2?-1:1)*(2.4+Math.floor(i/26)*2.68+sin(i*4.6))+sin(z*.15)*1.32,
       sea+.1,(road-230)/U-z)
   })
   scene.add(grove)
 }
 function dawn(e,cam,draw,mode,audio,T,plant,paint,sky){
   if(e.chapter!=='waking')return false
   const t=e.time-e.storyAt
   if(t>=6.2){
     if(morning){
       document.body.classList.remove('sailing')
       morning.trees.dispose();morning.trees.geometry.dispose()
       morning=null
     }
     return false
   }
   if(!morning){
     const scene=new T.Scene(),dome=sky(scene)
     const trees=pines(T,plant,paint,230,(p,i)=>p.set((i%2?1:-1)*(2.5+i%13*1.7+sin(i*41)),0,15-(i*3.77)%48))
     const snow=new T.Mesh(new T.PlaneGeometry(120,120),new T.MeshLambertMaterial({color:0xd9e6ff}))
     snow.rotation.x=-PI/2;snow.receiveShadow=true
     const sun=new T.DirectionalLight(0xffc48a,3.8)
     sun.position.set(-6,4,-12);sun.castShadow=true
     Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,far:48})
     sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.03
     scene.add(trees,snow,sun,new T.HemisphereLight(0xffe6ee,0x8772ae,1.52))
     scene.fog=new T.FogExp2(0xffc39e,.047)
     morning={scene,trees,dome}
     document.body.classList.add('sailing')
     EagleSight.hide()
   }
   const u=smooth(t/6.2)
   cam.photo=true;cam.fixedView=false;cam.fov=49;cam.updateProjectionMatrix()
   cam.position.set(1.3-2*u,1.2+8*u,11-16*t/6.2)
   cam.lookAt(-.4-12*u,1.62+10*u,-14)
   cam.updateMatrixWorld();morning.dome(cam,2,t,0)
   document.querySelector('#fadeWinter').style.opacity=String(1-smooth(t/.85)*smooth((6.2-t)/.8))
   draw(morning.scene,mode,cam)
   return true
 }
 const shots=[
   [7.6,'Северный перевал','Кнопик · Стойте! До порта один!'],
   [5.6,'Ночной экспресс','Черемша · Вижу огни автобуса. Встречаю!'],
   [11,'Третий причал','Черемша · Сюда! Помоги с лебёдкой.'],
   [19,'К югу от Корды','Кнопик · Вижу остров! Черемша, что это за туча?']
 ]
function passage(avatar,island,audio,{T,road,valley,coach,vessel,port,group,sky,crossingWater,ease,box,rod,batch,cargo}){
 const scene=new T.Scene(),{dog,legs,arms,body}=avatar
 const strip=road(scene);strip.position.set(-1.85,0,0)
 const forest=valley(scene),{bus,drive}=coach(scene)
 const {ship,flag,radar,load}=vessel(scene),pier=port(scene)
 const mate=group(ship,2.77,2.09,.61),coat=group(mate)
 coat.add(globalThis.createCheremsha(T))
 const crates=[load,cargo(ship,3.35,2.53,.75),cargo(ship,2.26,2.53,.75)]
 const sling=group(ship)
 for(const side of [-1,1])rod(sling,0x332935,[side*1.56,0,0],[0,1.62,0],.04)
 rod(sling,0x302a31,[0,1.62,0],[0,13,0],.045)
 box(sling,0x996543,0,-.4,0,3.54,.08,1.05);batch(sling)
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
 const swell=(x,z,t)=>.17+(1.45*ease(0,5,t)+.12)*(sin(x*.45-z*.19-2.15*t)+.48*sin(z*.86+x*.43+2.81*t)+.19*cos(1.52*x+z*.84-t*4))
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
 label.style.cssText='position:fixed;left:50%;bottom:max(4vh,env(safe-area-inset-bottom));transform:translateX(-50%);width:94%;text-align:center;font:clamp(14px,2.2vw,18px)/1.4 Tiny,sans-serif;color:white;text-shadow:1px 2px 2px #121427;pointer-events:none'
 const title=document.createElement('div')
 title.style.cssText='position:fixed;top:max(18px,5vh);left:4vw;color:#fff4cc;font:clamp(14px,2vw,18px) Tiny,sans-serif;text-shadow:1px 2px 2px #121427;letter-spacing:1px'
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
 const sounds=[[[.15,'diesel',.55]],[[0,'diesel',.36],[1.1,'signal',.24]],[[.24,'foghorn',.58]],[[3.18,'thunder',.91],[5.7,'splash',.93],[7.09,'splash',.86],[9.55,'thunder',1],[12.68,'splash',1],[15.8,'thunder',1],[16.19,'splash',1]]]

 function update(dt,cam){
   if(ended)return
   if(waiting)dt=0
   t+=dt
   while(t>=shots[shot][0]){
     t-=shots[shot][0];shot++;cue=0;foley=0
     if(shot===shots.length){ended=true;island();return}
   }
   const [length,name,text]=shots[shot],u=t/length,storm=shot===3,night=shot===1
   if(!waiting)KordaScore.enter(storm&&t>4?'fracture':'voyage')
   mate.position.x=2.74
   mate.position.z=-.49;mate.rotation.y=storm?.28:-.24-.38*ease(3.6,6.6,t)
   coat.rotation.z=.049*sin(t*3)
   coat.position.y=.024*sin(t*4)
   const line=storm?
     t<3.6?text:t<6.4?'Черемша · Пробоина! Вода в трюме!':
     t<9.3?'Кнопик · Лекарства! Все три ящика за бортом!':
     t<12.5?'Черемша · Спускай шлюпку! Я запущу помпу!':
     t<15.7?'Кнопик · Давай руку! Вместе, на счёт три…':
     t<17.5?'Черемша · КНОПИК!':''
     :shot===2&&t>4.8?(t<8?'Кнопик · Три ящика. Закрепил!':'Черемша · Отдать швартовы! Курс на Корду.'):text
   if(label.textContent!==line){
     title.textContent=name.toUpperCase()
     label.innerHTML='<span style="padding:3px 8px;background:#0b1528b8;box-decoration-break:clone">'+line+'</span>'
   }
   title.style.opacity=String(1-ease(2.4,3.8,t))
   label.style.opacity=String(ease(.61,1.1,t)*(1-ease(length-.68,length-.25,t)))
   fade.style.backgroundColor="#060b17";fade.style.opacity=storm&&t>16?String(ease(16,17.4,t)):waiting?"0":String(max(0,1-min(t,length-t)*3.3))
   cam.fixedView=false;cam.photo=true
   const flash=storm?Math.exp(-abs(t-3)*10)+.78*Math.exp(-abs(t-9.2)*11)+Math.exp(-abs(t-15.67)*8):0
   scene.fog.color.setHex([0xffc7b1,0x373f72,0xffccb3,0x536e91,0xabe7ed][shot])
   sun.intensity=storm?.6+flash*5:night?.48:2.27
   sun.color.setHex(storm||night?0xc1dcff:0xffe1ae)
   hemi.intensity=storm?.83+flash:night?.67:1.55
   forest.visible=strip.visible=bus.visible=shot<2
   ship.visible=shot===2||storm;water.visible=shot>=2;pier.visible=shot===2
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
     const x=waiting?-2.55:-2.55-19*(1-ease(0,3.12,t))**2+13*ease(5.83,8.48,t)
     drive(x,ease(2.69,3.44,t)-ease(5.03,5.62,t))
     const f=ease(3.21,5.12,t)
     dog.position.set(-2.2*(1-f),.57*ease(.48,.97,f),-3.1+2.05*f);dog.visible=f<.94
     dog.rotation.y=.78*(1-f)
     walk=sin(f*13)
     if(t<1.6)look(-3,1.25,-2.14,x+2,1.48,0,41)
     else if(t<3.17)look(.4,.42,-2.41,x+2,.85,-1,36)
     else if(t<5.53)look(3-u*2,1.48,-5.88,-1+f,1.19,-1.92,36)
     else look(-8.2,2.46+u,-7.8,x-.78,1.37,0)
   }else if(night){
     const x=-16+32*u;drive(x,0);dog.visible=false
     if(t<2.1)look(x-3,.6,3,x+3,1.3,.5,55)
     else look(x+13-16*u,3+8*u,12+7*u,x,3,0,38,-.048*sin(PI*u))
   }else if(shot===2){
     ship.position.y=.054*sin(t*2.5)
     const z=10.4-9.83*ease(.38,7.36,t)
     dog.position.set(2.05,1.35+.74*ease(4.4,1.78,z),z);dog.rotation.y=PI-ease(7,8,t)*1.87
     walk=sin(t*10)*ease(.38,1.32,t)*(1-ease(6.54,7.36,t))
     const lift=ease(.65,6.6,t)
     for(const [j,crate] of crates.entries()){
       crate.position.set(5.44-j*1.09,1.84+.69*lift+2.6*sin(PI*lift),6.2-5.45*lift)
     }
     sling.visible=t<7.7
     sling.position.copy(crates[1].position);sling.position.y+=ease(6.6,7.7,t)*4
     if(t<3.2)look(17-10*u,8-u*6,17,1.55,3,2,38)
     else if(t<6.7)look(8-u,4.73,6.4,3.3,crates[1].position.y,crates[1].position.z,41)
     else if(t<8.7)look(2.07-.35*u,3.64,4.48,2.54,3.13,.14,42)
     else look(14,3+7*ease(8.7,11,t),-9,1,2.4,0,37)
   }else if(storm){
     sling.visible=false
     const force=ease(.4,4,t),sink=ease(4,18,t),crash=ease(14.8,16.9,t)
     ship.position.set(0,swell(0,0,t)-sink*1.9,0)
     ship.rotation.set(.21*force*sin(1.8*t)+.47*crash,0,.25*force*cos(t*2.15)-.39*sink)
     ship.updateMatrix()
     const run=ease(7.7,10,t),jump=ease(14.9,16.55,t)
     dog.position.set(1.2-2.38*run,2.09+jump*1.5,1.15+.46*run+jump*2.7).applyMatrix4(ship.matrix)
     dog.quaternion.copy(ship.quaternion);dog.rotateY(-1.07*run+.62);dog.rotateX(jump*2.8)
     const pumpTime=ease(4.4,6.4,t)
     mate.position.x=2.74+.28*pumpTime
     mate.rotation.y+=1.17*pumpTime
     coat.rotation.x=pumpTime*(.16+.14*sin(t*6))
     outlet.visible=t>6.4
     if(outlet.visible){
       for(let j=0;j<outlet.count;j++){
         const k=(j*.179+1.86*t)%1
         o.position.set(3.85+.22*k*sin(j),2.51+.7*k-4*k*k,-2.02-3.1*k)
         o.scale.setScalar(.095+.08*k);o.updateMatrix();outlet.setMatrixAt(j,o.matrix)
       }
       outlet.instanceMatrix.needsUpdate=true
     }
     brace=.85*force;walk=sin(t*12)*(run>0&&run<1)
     for(const [j,crate] of crates.entries()){
       const f=ease(4.05+j*.64,6.1+j*.64,t)
       crate.position.set(5.44-j*1.09-1.8*f,2.53+sin(PI*f)-2.36*f,.75+4.4*f)
       crate.rotation.set(-f*3.42,.8*f,j*f)
       if(f===1){
         if(crate.parent===ship){scene.attach(crate);crate.userData.origin=crate.position.clone()}
         const start=crate.userData.origin,drift=t-6.1-j*.64
         const x=start.x-drift*.96,z=start.z+drift*.65
         crate.position.set(x,start.y+(swell(x,z,t)+.25-start.y)*smooth(drift*2),z)
       }
     }
     const launch=ease(9.7,12.58,t)
     raft.position.set(-1.52,2.22+sin(PI*launch)*1.27-2.25*launch,2.18+2.63*launch)
     if(launch===1){
       if(raft.parent===ship){scene.attach(raft);raft.userData.origin=raft.position.clone()}
       const f=t-12.58
       const start=raft.userData.origin,x=start.x-f*.57,z=start.z+f*.79
       raft.position.set(x,start.y+(swell(x,z,t)-start.y)*smooth(f*3),z)
       raft.rotation.set(.27*sin(t*3),.15*f,.26*cos(t*2))
     }
     if(t<3.28)look(23-t*3,5.2-t*.66,17,1,3.8,0,38)
     else if(t<5.17)look(5.86,dog.position.y+2.32,5.73,1.9,dog.position.y+1.11,.65,40,.07*sin(t*2))
     else if(t<8.08)look(6,2.3+sin(t),8.1,2,1.7,3.75,46,.13*sin(t*2))
     else if(t<10.3)look(6,ship.position.y+4,-5.7,3.16,ship.position.y+3.03,-.74,40)
     else if(t<13)look(2,5.82,8.79,-1.48,1.76,3.34,48,.09*sin(t))
     else if(t<15.2)look(-3,1.94,8,-1.36,dog.position.y+1,1.65,46,.13*sin(t*2))
     else look(3.55,2.75,8-crash*3,-1.4,dog.position.y+.54,dog.position.z,49,crash*1.2)
   }
   flag.rotation.y=.19*sin(t*5);radar.rotation.y=t*1.9
   body.position.y=.54+.049*abs(walk)-.065*brace
   avatar.head.rotation.set(-.06+.075*sin(t*2),.19*sin(t*1.6),-.055*cos(t*2))
   avatar.tail.rotation.y=.42*sin(t*5)
   for(let i=0;i<2;i++){
     legs[i].rotation.x=(i?1:-1)*walk*.75
     arms[i].rotation.x=-legs[i].rotation.x*.72-brace*1.32
     avatar.eyes[i].scale.y=max(.06,min(1,abs((t%3.8)-2.7)*12))
   }
   dome(cam,shot,t,flash)
   if(drops.visible){
     for(let i=0;i<drops.count;i++){
       const s=.014+.021*(i%13)/13
       o.scale.set(s,storm?.48:s,s)
       o.position.set(cam.position.x+((i*14.23+t*(storm?6:.46))%32-16),13-((i*3.743+t*(storm?17:1.32))%14),cam.position.z+i*8.371%32-16)
       o.rotation.z=storm?.33:0;o.updateMatrix();drops.setMatrixAt(i,o.matrix)
     }
     drops.instanceMatrix.needsUpdate=true
   }
   if(water.visible){
     seaState.value.set(t,+storm,0,0)
     water.material.color.setHex(storm?0x135174:0x427ea3)
     for(let i=0;i<surf.count;i++){
       const x=surf.getX(i),z=surf.getZ(i)
       surf.setY(i,storm?swell(x,z,t):.11*(sin(x*.48-2.4*t+sin(z))+.37*sin(z*.94+x*.9+t*3)))
     }
     surf.needsUpdate=true;ocean.computeVertexNormals()
     for(let j=0;j<mist.count;j++){
       const f=(j*.618+t*(storm?1.17:.51))%1
       if(shot===2){
         o.position.set(-3.73-f*3,6+f*4,sin(j)*.42);o.scale.setScalar(.31+.62*f)
       }else{
         const size=(.03+.16*sin(j*27)**2)*(1-f)
         o.scale.set(size*1.7,size,size)
         o.position.set(7.3-f*6,.18+sin(f*PI)*2.36*abs(sin(j*6.56)),(j%2?1:-1)*(.48+f*2.56))
       }
       o.updateMatrix();mist.setMatrixAt(j,o.matrix)
     }
     mist.material.color.setHex(shot===2?0x63708e:0xe6fcff);mist.instanceMatrix.needsUpdate=true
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

 return {call,radio,antenna,dawn,trail,passage}
})()
