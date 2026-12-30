// Northbound. A new stage, camera path and light rig for every cut. The
// travelling actors move between stages, keeping their poses across edits.
function northbound(avatar,island,audio,api,{weatherDeck,driftSnow,tackle}){
 const {T,road,valley,coach,vessel,port,group,sky,crossingWater,box,rod,batch,cargo}=api
 const {sin,cos,PI,abs,max,min}=Math
 const clamp=x=>max(0,min(1,x))
 const ease=(a,b,t)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)}
 const rig=new T.Group(),land=new T.Group(),sea=new T.Group()
 rig.add(land,sea)
 const strip=road(land),forest=valley(land),{bus,drive}=coach(land)
 strip.position.set(-1.85,0,0)
 const {ship,flag,radar,load}=vessel(sea)
 const {quay,harbour}=northCoastSets(api,bus,ship)
 sea.add(quay)
 northLandscape(T,quay,api.plant,api.paint,true)
 const pier=port(quay),mate=group(ship,2.77,2.09,.61)
 mate.add(globalThis.createCheremsha(T))
 const {dog,legs,arms,body}=avatar
 rig.add(dog)
 const shade=sky(rig),powder=driftSnow(T,land)
 const squall=offshoreSquall(T,sea)
 const crates=[load,cargo(ship,3.35,2.53,.75),cargo(ship,2.26,2.53,.75)]
 // Dock-mounted travelling bridge, cross bracing, hoist and lifting slings.
 const frame=group(pier),hook=group(pier),rope=group(pier),sling=group(pier)
 for(const x of [-.65,7.36]){
   rod(frame,0x964934,[x,-2,7.8],[x,11,7.8],.18)
   rod(frame,0xa45231,[x,6.8,7.8],[x,10.5,2.2],.109)
   for(let j=0;j<9;j++)rod(frame,0xca7729,[x,10,8-j],[x,10.76,7-j],.065)
   for(const y of [10,10.76])box(frame,0xe59b32,x,y,3.7,.28,.21,10.4)
 }
 for(const z of [.75,7.8])box(frame,0xcc882f,3.36,10.77,z,8.34,.45,.32)
 box(hook,0xe4a53a,0,0,0,8.21,.35,.46)
 box(hook,0x3c4656,.83,-.44,0,1.31,.63,1.01)
 rod(rope,0x312c39,[0,0,0],[0,1,0],.047)
 for(const side of [-1,1])rod(sling,0x332935,[side*1.56,0,0],[0,1.62,0],.039)
 for(const m of [frame,hook,rope,sling])batch(m)
 const raft=group(ship)
 for(let j=-6;j<=6;j++){
   const w=1.48-.023*j*j
   box(raft,0x784327,j*.31,0,0,.32,.18,w)
   for(const s of [-1,1]){
     box(raft,0xe85827,j*.31,.23,s*w*.5,.33,.45,.17)
     box(raft,0xffeab7,j*.31,.42,s*w*.5,.33,.08,.2)
   }
   if(j%3===0)box(raft,0xc8884f,j*.31,.28,0,.24,.11,w)
 }
 batch(raft)
 const lower=tackle(T,ship,raft,group,rod,batch)
 const swell=(x,z,t)=>{
   const a=x*.36-z*.215-1.94*t,b=z*.59+x*.43+2.17*t
   const crest=2.97*Math.exp(-((z+2-(t-15)*6.3)**2)/5.5)*Math.exp(-((x+1)**2)/105)
   return .08+crest+(.52+.92*ease(-2,4,t))*(sin(a)-.21*cos(2*a)+.34*sin(b)+.125*cos(1.52*x+z*.84-t*3))
 }
 const weather=weatherDeck(T,rig,bus,forest,ship,group,box,batch,swell)
 const ocean=new T.PlaneGeometry(166,166,224,224).rotateX(-PI/2)
 const surf=ocean.attributes.position,{material,seaState}=crossingWater(),water=new T.Mesh(ocean,material)
 sea.add(water);water.receiveShadow=true
 const reflection=harbourMirror(T,water,ship)
 const matrix=new T.Object3D()
 function particles(parent,geometry,n,color,opacity){
   const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false}),n)
   parent.add(mesh);mesh.frustumCulled=false;return mesh
 }
 const snow=particles(rig,new T.BoxGeometry(),1180,0xd3eaff,.54)
 const spindrift=particles(sea,new T.IcosahedronGeometry(1),680,0xd9f8ff,.71)
 const steam=particles(sea,new T.IcosahedronGeometry(1,1),62,0x394857,.18)
 const motes=particles(new T.Group(),new T.IcosahedronGeometry(1),220,0xbaeaff,.52)
 function place(mesh,i,x,y,z,w,h=w,d=w,roll=0){
   matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.z=roll;matrix.updateMatrix()
   mesh.setMatrixAt(i,matrix.matrix)
 }
 // Each row defines the out point and two ends of a dolly move: camera
 // position, point of interest, vertical field of view. Truck shots follow x.
 const cuts=[
   [3.7,'stop',[10,6,-14,-8,1,-1,42],[7,3.2,-11,-1,1,-1,39]],
   [7,'door',[10,4.7,-12,-1.7,1.42,-1,39],[7,3.5,-12,-1.7,1.5,-1,38]],
   [10,'depart',[-8,5.7,-12,0,1,0,39],[-5,6.4,-12,10,1,0,40]],
   [14.5,'pass',[11,4,-10,0,1,0,39],[3,7,-13,0,1,0,37]],
   [18.5,'harbour',[24,11,-30,-6,5,8,39],[15,8.2,-26,-1,4,6,38]],
   [22.5,'pier',[.6,8,16,2.4,2,7,48],[1,6.6,13,2.4,2,4,48]],
   [26,'winch',[17,10,-9,3,3.7,2,40],[14,7,-10,2.5,3,1,39]],
   [31,'channel',[-18,9,-18,0,4,2,42],[-12,6,-22,4,4,0,41]],
   [36,'front',[-18,6,22,4,6,-5,43],[-10,5,24,6,7,-5,41]],
   [40,'shoal',[-14,4,21,0,4,0,42],[-8,5.6,20,3,3,0,40]],
   [44,'impact',[18,7,14,4,2,1,43],[11,10,17,3,2,3,42]],
   [48.5,'lower',[-14,8,15,-1,2.6,1,41],[-6,6,18,-1,1.9,3,41]],
   [51.5,'breaker',[10,5,18,0,3,-1,44],[5,4,19,-1,2,2,41]],
   [55,'wreck',[13,9,19,0,2,2,43],[15,18,21,-1,1,3,44]],
   [58,'deep',[6,-6,9,0,-1,1,51],[5,-9,10,0,-3,1,48]]
 ]
 const scenes=cuts.map(([end,name,from,to],i)=>{
   const scene=new T.Scene()
   scene.name='North coast / '+name
   const night=i===3,storm=i>=9,wet=i>=8
   const fog=storm?0x405479:wet?0x849cad:night?0x283658:i<3?0xd4cde4:0xd9bfca
   scene.fog=new T.Fog(fog,storm?17:i<4?14:24,storm?82:i<4?76:98)
   const sun=new T.DirectionalLight(wet||night?0xc0dcff:i<3?0xffd3bf:0xffdbbb,1)
   const fill=new T.HemisphereLight(wet||night?0xaac7f3:0xc1d2ff,0x8977a6,1)
   sun.castShadow=true;sun.shadow.mapSize.setScalar(1536)
   const span=i===4?42:i===7?32:22
   Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.2,far:130})
   sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;sun.shadow.bias=-.00015
   scene.add(sun,sun.target,fill)
   const practical=new T.PointLight(i<8?0xffb358:0x9deaff,0,14,1.8)
   scene.userData.hazeSources=[practical]
   scene.add(practical)
   if(i===3){
     const rail=group(scene)
     for(const z of [-2.7,2.7]){
       box(rail,0x48576c,0,.46,z,57,.114,.13)
       for(let j=-12;j<=12;j++){
         box(rail,0x344459,j*2.35,.25,z,.13,.8,.14)
         box(rail,0xffb548,j*2.35,.61,z,.145,.12,.17)
       }
     }
     batch(rail)
   }
   if(i===14){
     scene.background=new T.Color(0x062b3d)
     scene.fog=new T.FogExp2(0x07415b,.086)
     const surface=new T.Mesh(new T.PlaneGeometry(95,95),new T.ShaderMaterial({
       uniforms:{clock:{value:0},deepWater:{value:scene.background}},side:T.DoubleSide,
       vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
       fragmentShader:`varying vec2 p;uniform float clock;uniform vec3 deepWater;
       void main(){
         float t=clock*2.;
         vec2 q=p*.57;
         float l=sin(q.x+t+sin(2.7*q.y+t))+.61*sin(3.21*q.y+t)+.36*cos(7.*q.x-4.*q.y-t);
         float light=exp(-.009*dot(p,p))*(.4+.12*l+.35*exp(-abs(l)*5.));
         vec3 lit=vec3(.015,.13,.22)+vec3(.39,.92,1.)*light;
         gl_FragColor=vec4(mix(lit,deepWater,smoothstep(9.,38.,length(p))),1.);
       }`
     }))
     surface.rotation.x=-PI/2;scene.add(surface,motes);scene.userData.ceiling=surface
   }
   return {end,scene,sun,fill,practical,from,to}
 })
 const captions=[
   [0,3.4,'Северный перевал'],[3.8,6.6,'Кнопик · До порта один, пожалуйста.'],
   [10,14.4,'Черемша · Я у третьего причала. Ищи судно с красной трубой.'],
   [14.6,18.3,'Северный порт'],[19,22.35,'Черемша · Осторожно на сходнях. С утра обледенели.'],
   [23,25.9,'Кнопик · Все три ящика здесь. Можно отчаливать.'],
   [31,33.55,'Шестые сутки в море'],[33.6,35.9,'Кнопик · Это уже Корда?'],
   [36,39.2,'Черемша · Нет. Смотри, как быстро идёт фронт.'],
   [40.1,43.6,'Черемша · Пробоина! Спускай шлюпку!'],
   [44,47.5,'Кнопик · Заклинило трос!'],[48.6,51.25,'Черемша · Брось его! Держись!'],
   [52,54.1,'Черемша · Кнопик!']
 ]
 const soundTrack=[[.1,'diesel',.62],[7.2,'diesel',.53],[10.05,'signal',.24],[14.78,'foghorn',.71],[26.5,'foghorn',.48],[35.8,'thunder',.53],[39.18,'thunder',.91],[39.92,'boom',.61],[41.7,'splash',.93],[43.09,'splash',.86],[45.55,'thunder',1],[48.68,'splash',1],[51.8,'thunder',1],[52.19,'splash',1],[55,'splash',.86]]
 const caption=document.createElement('div'),fade=document.querySelector('#fadeWinter')
 caption.className='crossingCaption';document.body.append(caption)
 let drift=0,clock=0,index=0,cue=0,last='',step=0,ended=false,waiting=location.hash==='#voyage'
 let play,skipRequested=false,boarded=false
 // A replay launched from an island save is not a new arrival. Preserve
 // the expedition and its bag rather than resetting it to the beach again.
 const replayTarget=waiting&&typeof Campaign!=='undefined'&&Campaign.destination()
 const returnRoute=typeof replayTarget==='string'&&replayTarget.startsWith('#')?'./'+replayTarget:null
 function embark(){
   if(boarded)return
   boarded=true
   if(returnRoute)return
   try{if(typeof Campaign!=='undefined')Campaign.markWinter('voyage')}catch{}
   if(!globalThis.go2Journey)return
   Arsenal.restore()
   globalThis.go2Journey.prepare(Campaign.route('./#arrival'))
 }
 function start(){
   waiting=false;play?.remove();embark()
 }
 const skip=document.createElement('button')
 skip.type='button';skip.className='go2-skip crossingSkip';skip.textContent='Пропустить ›'
 skip.setAttribute('aria-label','Пропустить сцену')
 function requestSkip(){
   if(ended||skipRequested)return
   if(waiting)start()
   skipRequested=true;skip.disabled=true
 }
 skip.onclick=e=>{e.stopPropagation();requestSkip()}
 document.body.append(skip)
 function skipKey(e){
   if(e.repeat||!(e.code==='Escape'||e.target===skip&&['Space','Enter'].includes(e.code)))return
   e.stopImmediatePropagation();e.preventDefault();requestSkip()
 }
 addEventListener('keydown',skipKey,true)
 function arrive(){
   if(ended)return
   ended=true;caption.remove();skip.remove();play?.remove()
   removeEventListener('keydown',skipKey,true)
   globalThis.FieldRadio?.hide()
   if(returnRoute)location.replace(Campaign.route(returnRoute))
   else island()
 }
 if(!waiting)embark()
 if(waiting){
   play=document.createElement('button')
   play.className='playCrossing';play.textContent='▶  Путь на Корду'
   play.onclick=start
   document.body.append(play)
 }
 // Loose medicine cases inherit the deck transform at release, then drift
 // independently at the local height of the moving sea.
 function release(obj,t,dx,dz,level){
   if(obj.parent===ship){
     sea.attach(obj)
     obj.userData.start=obj.position.clone()
   }
   const a=obj.userData.start,x=a.x+dx*t,z=a.z+dz*t
   obj.position.set(x,a.y+(swell(x,z,clock-36)+level-a.y)*ease(0,.37,t),z)
   const pitch=Math.atan2(swell(x, z-.55,clock-36)-swell(x,z+.55,clock-36),1.1)
   const roll=Math.atan2(swell(x+.55,z,clock-36)-swell(x-.55,z,clock-36),1.1)
   obj.rotation.set(.66*pitch,.21*t,.68*roll)
 }
 function update(dt,cam){
   if(ended)return
   if(skipRequested){
     // The same handoff used by the last natural frame, without racing the
     // hidden island's preparation or advancing the old winter controller.
     while(index<scenes.length)scenes[index++].sun.shadow.dispose()
     arrive()
     return
   }
   if(waiting)dt=0
   // If the island is still compiling shaders, keep the underwater shot
   // alive instead of holding a black frame or advancing the beach dialogue.
   if(clock>=56.6&&globalThis.go2Journey?.loading&&drift<24)drift+=dt
   else clock+=dt
   while(clock>=scenes[index].end){
     const old=scenes[index++]
     old.sun.shadow.dispose()
     if(index===scenes.length){arrive();return}
   }
   const {scene,sun,fill,practical,from,to,end}=scenes[index]
   const start=index?scenes[index-1].end:0
   const age=clock-start,u=age/(end-start),f=.65*u+.35*ease(0,1,u)
   const t=clock-36,night=index===3,portShot=index>=4&&index<8
   const storm=index>=9&&index<14,under=index===14,roadShot=index<4
   if(dog.parent!==scene)scene.add(dog)
   if(!under&&rig.parent!==scene)scene.add(rig)
   if(!waiting)KordaScore.enter(t>=-.8?'fracture':'voyage')
   if(index===8)KordaScore.prepare('fracture')
   const line=captions.find(([a,b])=>clock>=a&&clock<b)
   if(last!==(line?.[2]||'')){
     last=line?.[2]||''
     if(night&&last)globalThis.FieldRadio?.quote(last)
     else globalThis.FieldRadio?.hide()
     caption.textContent=night?'':last
     caption.classList.toggle('location',!last.includes('·'))
   }
   caption.style.opacity=line?min(ease(0,.25,clock-line[0]),ease(0,.32,line[1]-clock)):0
   fade.style.backgroundColor='#050e1d'
   fade.style.opacity=waiting?0:max(1-ease(0,.65,clock),ease(56.7,57.94,clock),
      index===3?ease(14,14.5,clock):index===4?1-ease(14.5,15,clock):0)
   const lightning=(at,rate)=>Math.exp(-abs(t-at)*rate)
   const flash=under?0:.65*lightning(-.67,12)+.51*lightning(2.78,22)+lightning(3,10)+.78*lightning(9.2,11)+lightning(15.67,8)
   sun.intensity=under?.42:storm?.83+flash*6:night?.58:index===8?1.47:roadShot?2.54:2.15
   fill.intensity=under?.52:storm?.82+flash:night?.94:roadShot?1.47:1.32
   land.visible=roadShot;sea.visible=!roadShot
   quay.visible=portShot
   strip.visible=true;strip.userData.stop.visible=!night
   dog.visible=true;dog.rotation.set(0,0,0)
   let walk=0,brace=0,reach=0
   const busX=night?-16+32*u:-2.55-21*(1-ease(-.8,3.54,clock))**1.4+19*ease(6.91,10.8,clock)
   const camera=from.map((x,j)=>x+(to[j]-x)*f)
   if(roadShot){
     const board=ease(4.05,6.52,clock)
     drive(busX,ease(3.43,4.27,clock)-ease(6.41,6.99,clock))
     powder(busX,clock,night?.85:1-ease(1.7,3.7,clock)+ease(7,8.5,clock))
     dog.position.set(-1.51*(1-board),.57*ease(.48,.97,board),-2.86+1.93*board)
     dog.rotation.y=-1.24+1.87*ease(1.7,4.1,clock)-.63*board
     dog.visible=board<.93
     walk=sin(board*PI*5)
     practical.position.set(busX+5.33,1.24,-.58);practical.intensity=night?22:4
     if(night){camera[0]+=busX;camera[3]+=busX}
   }else if(portShot){
     const h=clock-14.5,move=ease(11.5,16.5,h)
     harbour(h)
     // The gantry is bolted to the pier. Cargo clears the rail before
     // descending and the sling returns to shore before the ship moves.
     const lift=ease(3.35,5.25,h),travel=ease(5.2,8.6,h),down=ease(8.45,10.08,h)
     const unload=ease(10.08,11.38,h),returning=ease(11.38,15,h)
     const height=1.84+3.46*lift-2.77*down
     const rail=6.38-5.63*travel
     for(const [j,obj] of crates.entries())obj.position.set(5.24-j*1.05,height,rail)
     sling.position.set(4.19,height+5.1*unload,rail+5.63*returning)
     hook.position.set(3.36,10.14,sling.position.z)
     rope.position.copy(sling.position);rope.position.y+=1.62
     rope.scale.y=10.14-rope.position.y
     ship.position.set(6*move,.056*sin(h*2.52),-4.1*move)
     ship.rotation.y=.18*move
     ship.updateMatrix()
     const onBoard=ease(4.26,9.78,h)
     const z=11.2-10.3*onBoard
     dog.position.set(2.39,1.35+.74*ease(4.4,1.78,z),z)
     if(z<1.78)dog.position.applyMatrix4(ship.matrix)
     dog.rotation.y=PI-ease(9,11,h)*.86
     walk=sin(h*10)*ease(4.25,4.85,h)*(1-ease(9.1,9.8,h))
     raft.position.set(-1.52,2.22,2.18);lower(0)
     practical.position.set(2,7,5);practical.intensity=25
     mate.rotation.y=.1-.5*move
   }else if(!under){
     // Six days later. The hull samples four wave heights instead of
     // rotating about a fixed horizon. The flooded bow loses buoyancy.
     const force=ease(-4,1,t),sink=ease(4,18,t),crash=ease(14.8,16.9,t)
     const bow=swell(4,0,t),stern=swell(-4,0,t),mid=swell(0,0,t)
     const tilt=Math.atan2(swell(0,-2,t)-swell(0,2,t),4)
     ship.position.set(0,.35*mid+.325*(bow+stern)-sink*1.46,0)
     ship.rotation.set(.61*tilt+.58*crash,0,Math.atan2(bow-stern,8)-.248*sink)
     ship.updateMatrix()
     const run=ease(7.7,10,t),jump=ease(14.9,16.55,t)
     dog.position.set(1.36-2.54*run,2.09,1.05+.68*ease(0,.27,run)).applyMatrix4(ship.matrix)
     dog.position.z+=jump*3.35
     dog.position.y+=1.36*sin(PI*jump)+(swell(dog.position.x,dog.position.z,t)-.96-dog.position.y)*ease(.33,1,jump)
     dog.rotation.y=2.57-run*2.6
     dog.rotation.z=.47*ship.rotation.z-1.42*jump
     mate.rotation.y=2.4-2.9*ease(2,5,t)
     mate.rotation.z=-.49*ship.rotation.z
     brace=.82*force;reach=ease(9.4,10.43,t)-ease(12.6,13.4,t)
     walk=sin(t*12)*4*run*(1-run)
     for(const [j,obj] of crates.entries()){
       const time=t-j*.64,k=ease(4.05,6.1,time)
       if(k<1){
         obj.position.set(5.24-j*1.05-.73*k,2.53+1.21*sin(PI*k)-2.36*k*k*k,.75+4.4*k)
         obj.rotation.set(-k*3.42,.8*k,j*k)
       }else release(obj,time-6.1,-.96,.65,.25)
     }
     const launch=ease(9.7,12.58,t)
     if(launch<1)raft.position.set(-1.52,2.22+sin(PI*launch)*.41-2.25*launch,2.18+2.63*launch)
     else release(raft,t-12.58,-.57,.79,.06)
     lower(launch)
     practical.intensity=15+flash*40;practical.position.copy(ship.position).add(new T.Vector3(-1,4,1.7))
     camera[1]+=.31*sin(1.8*t)+.22*sin(4.7*t)*lightning(4,2)
   }else{
     dog.position.set(-u,-1.7-3.8*u,.74+u)
     dog.rotation.set(-.42-u,.37,-1.28+.46*u)
     scene.userData.ceiling.material.uniforms.clock.value=age+drift
     for(let j=0;j<motes.count;j++){
       const k=(j*.618+(age+drift)*.21)%1
       place(motes,j,sin(j*6.73)*k*4,-6+6*k,1+sin(j*3.7)*3,.009+.04*k)
     }
     motes.instanceMatrix.needsUpdate=true
     practical.intensity=48;practical.position.set(0,-.8,0)
   }
   flag.rotation.y=.33*sin(clock*5);radar.rotation.y=clock*1.9
   body.position.y=.54+.049*abs(walk)-.065*brace-.08*reach
   body.rotation.set(.12*abs(walk)+.2*reach,0,-.31*ship.rotation.z)
   avatar.head.rotation.set(-.11+.056*sin(clock*2)+.21*reach,.13*sin(clock*1.6)+.4*reach,-.055*cos(clock*2)-.29*ship.rotation.z)
   avatar.tail.rotation.y=.42*sin(clock*5)
   for(let i=0;i<2;i++){
     const side=i?1:-1
     legs[i].rotation.x=side*(walk*.75+.29*brace)
     legs[i].rotation.z=side*brace*.19
     arms[i].rotation.set(-legs[i].rotation.x*.72-brace*.76-reach*.53,0,
       side*(.15+.63*brace+(i?sin(PI*clamp(clock/3.3))*2.56:0)+(under?.88:0)))
     if(avatar.elbows?.[i])avatar.elbows[i].rotation.x=-.26-.44*reach
     avatar.eyes[i].scale.y=max(.06,min(1,abs((clock%3.8)-2.7)*12)*(1-.66*brace*flash))
   }
   const [cx,cy,cz,ax,ay,az,fov]=camera
   cam.fixedView=false;cam.photo=true
   cam.fov=2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,Math.min(2.4,1.31/cam.aspect)))*180/PI
   cam.updateProjectionMatrix();cam.position.set(cx,cy,cz);cam.lookAt(ax,ay,az)
   if(storm)cam.rotateZ(.038*sin(t*1.7)+.073*lightning(4,2))
   cam.updateMatrixWorld()
   sun.target.position.set(ax,ay,az)
   sun.position.set(ax+(index%2?16:13),ay+(night?26:19),az+(portShot?25:-19))
   if(roadShot&&!night)sun.position.set(ax-28,ay+14,az+35)
   if(!under){
     weather(storm?4:night?1:0,t,flash)
     shade(cam,storm?3:index===8?4:portShot?2:night?1:0,clock,flash)
     squall.wall.visible=index>=8
     squall.wall.position.set(18,16,-53);squall.wall.scale.set(156,39,1);squall.wall.rotation.y=-.31
     squall.animate(t+6,flash)
     snow.visible=roadShot||storm
     if(snow.visible){
       for(let j=0;j<snow.count;j++){
         const size=.012+.021*(j%13)/13
         const x=j*14.23+clock*(storm?6:.46),z=j*8.371+clock*(storm?1.57:.13)
         place(snow,j,x+48*Math.round((cx-x)/48),17-((j*3.743+clock*(storm?17:1.32))%18),z+48*Math.round((cz-z)/48),size,storm?.48:size,size,storm?.33:0)
       }
       snow.instanceMatrix.needsUpdate=true
     }
     if(sea.visible){
       seaState.value.set(clock,+storm,flash,0)
       material.color.setHex(storm?0x104266:0x326886)
       for(let i=0;i<surf.count;i++){
         const x=surf.getX(i),z=surf.getZ(i)
         const wave=portShot?.096*(sin(x*.48-2.4*clock+sin(z))+.37*sin(z*.94+x*.9+clock*3)):swell(x,z,t)
         surf.setY(i,wave)
       }
       surf.needsUpdate=true;ocean.computeVertexNormals()
       for(let j=0;j<steam.count;j++){
         const k=(j*.618+clock*.45)%1
         place(steam,j,ship.position.x-3.78-k*6,ship.position.y+6.2+4*k,ship.position.z+sin(j)*.41,.23+.63*k)
       }
       steam.instanceMatrix.needsUpdate=true
       spindrift.visible=!portShot||index===7
       if(spindrift.visible){
         for(let j=0;j<spindrift.count;j++){
           const k=(j*.618+clock*1.18)%1,side=j%2?1:-1
           const x=ship.position.x+7-16*(j%117)/117,z=ship.position.z+side*(1.71+k*1.84)
           const h=portShot?.07:swell(x,z,t),foam=portShot?.24:ease(-.22,1.64,h-ship.position.y)
           const spray=foam*(.5+.5*sin(j*114))
           place(spindrift,j,x-3*k,h+sin(PI*k)*spray*2.72,z,.116*spray*(1-k))
         }
         spindrift.instanceMatrix.needsUpdate=true
       }
     }
   }
   audio.tick(dt,dog.position,cam,{storm:storm?1:.1,river:sea.visible?1:0,speed:night?.95:.23})
   while(!waiting&&cue<soundTrack.length&&clock>=soundTrack[cue][0]){
     const [,name,volume]=soundTrack[cue++];audio.play(name,dog.position.clone(),volume)
   }
   step-=dt
   if(step<=0&&abs(walk)>.5){audio.play(roadShot?'powder':'deck',dog.position,.23);step=.29}
 }
 return {get ended(){return ended},reflect(renderer,cam,pro){
   reflection(renderer,this.scene,cam,pro&&index>=4&&index<8)
 },get scene(){return scenes[Math.min(index,scenes.length-1)].scene},update}
}
