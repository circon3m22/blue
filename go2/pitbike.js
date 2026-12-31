// North Cape • natural dirt circuit. World metres, +Z is the front of the bike.
const PitBike=(()=>{
  const {sin,cos,hypot,abs,min,max,atan2,PI}=Math, tau=2*PI
  const X=1161,Z=1837,rx=27,rz=14,home=[X-5,Z-2],label='Мототрасса «Северный вираж»'
  const clamp=(n,a=0,b=1)=>max(a,min(b,n)),smooth=n=>clamp(n)**2*(3-2*clamp(n))
  const reserved=(x,z,r=0)=>abs(x-X)<34+r&&abs(z-Z)<21+r
  // Phase zero is on the home straight. Match the tyre grooves, gates and race clock.
  function path(a,d=0){return [X+(rx+d)*sin(a),Z+(rz+d)*cos(a)]}
  function field(x,z){
    const u=(x-X)/rx,v=(z-Z)/rz,a=atan2(u,v),d=(hypot(u,v)-1)*hypot(rx*sin(a),rz*cos(a))
    const jump=(c,w,h)=>h*(1-smooth(abs(x-X-c)/w))
    const ramp=v>.42?jump(11,5.6,1.8):v<-.42?jump(-8,5,1.36)+jump(5,4,.86):0
    const base=51.6+1.9*clamp(v,-1,1)-1.9*clamp(u,-1,1)
    const road=base+ramp+clamp(d,-2,3)*sin(a)**4*.26
    const yard=max(abs(x-home[0])-3,abs(z-home[1]-2)-7)
    const weight=1-smooth((abs(d)-3.4)/6)
    return {d,a,road,yard,weight}
  }
  function grade(grid,x0,z0,step,width,pixels=null,surface=null){
    for(let j=Math.floor((Z-26-z0)/step);j<=(Z+26-z0)/step;j++)
      for(let i=Math.floor((X-39-x0)/step);i<=(X+39-x0)/step;i++){
        const x=x0+i*step,z=z0+j*step,k=i+j*width,{d,road,yard,weight}=field(x,z)
        const pad=1-smooth(yard/6)
        if(!pixels){
          const h=grid[k]+weight*(road-grid[k])
          grid[k]=h+pad*(52-h)
        }else{
          const mix=max(1-smooth((abs(d)-2.15)/1.15),pad*.86)
          if(!mix)continue
          const grit=sin(k*37)*10+cos(k*.95)*7-23*(1-smooth(abs(abs(d)-1.1)/.66))
          for(let c=0;c<3;c++)pixels[k*4+c]+=mix*([174,115,73][c]+grit-pixels[k*4+c])
          surface[k*4+2]=mix*255
        }
      }
  }
  const key='go2.pitbike.1'
  let world,rig,wheels,door,roof,park,front,body,hud,action,terrain,motor,fx,clock=0,opening=0
  let unlocked=false,riding=false,best=0,race=null,buttonText='',state
  function save(){
    try{localStorage.setItem(key,JSON.stringify({unlocked,best,park}))}catch{}
  }
  function load(){
    let value
    try{value=JSON.parse(localStorage.getItem(key))}catch{}
    unlocked=value?.unlocked===true
    best=Number.isFinite(value?.best)&&value.best>0?value.best:0
    park={x:home[0],z:home[1],yaw:0}
    const p=value?.park
    if(unlocked&&p&&[p.x,p.z,p.yaw].every(Number.isFinite)&&p.x>657&&p.x<1674&&p.z>1646&&p.z<2835&&terrain(p.x,p.z)>.4)park=p
    opening=Number(unlocked)
  }
  function contact(p){
    const dx=p.x-home[0],dz=p.z-home[1]
    if(abs(dx)>2.1||abs(dz)>3.8)return
    if(abs(dx)<1.86&&dz> -3.4&&dz<3.4){
      if(!unlocked||opening<.86){
        if(1.86-abs(dx)<3.4-abs(dz))p.x=home[0]+Math.sign(dx||1)*1.86
        else p.z=home[1]+Math.sign(dz||1)*3.4
      }else if(dz< -2.85)p.z=home[1]+(dz< -3.1?-3.4:-2.85)
      else if(abs(dx)>1.24)p.x=home[0]+Math.sign(dx)*(abs(dx)>1.56?1.86:1.24)
    }
  }
  function chassis(yaw){return {yaw,speed:0,steer:0,vy:0,air:0,pitch:0,lean:0,spin:0,spring:0,compression:0}}
  // Fixed small substeps prevent tunnelling past thin rails on a slow frame.
  function drive(s,p,dx,dz,dt,sample,collide,brake){
    const throttle=min(1,hypot(dx,dz)),n=max(1,Math.ceil(dt*120)),h=dt/n
    let floor=sample(p.x,p.z).floor
    for(let i=0;i<n;i++){
      const target=atan2(dx,dz)-s.yaw,angle=atan2(sin(target),cos(target))
      const turn=throttle>.06?clamp(angle*2.7,-1,1):0
      const grip=s.air>.04?.09:1
      s.steer+=(turn-s.steer)*(1-Math.exp(-h*12))
      const rate=s.steer*min(3.65,24/max(1,s.speed))*grip
      s.yaw+=rate*h
      const sx=sin(s.yaw),sz=cos(s.yaw)
      // Let the rider pivot at walking speed, including inside the narrow shed.
      const pivot=s.speed<2.6&&abs(angle)>.56
      const want=brake||pivot?0:throttle*17*(1-.82*smooth((abs(angle)-.32)/1.65))
      const accel=want>s.speed?10.6:brake?24:throttle>.08?15:8
      s.speed+=clamp(want-s.speed,-accel*h*grip,accel*h*grip)
      const x=p.x,z=p.z,y=p.y,step=s.speed*h
      p.x+=sx*step;p.z+=sz*step
      collide()
      const f=sample(p.x,p.z),rise=f.floor-floor
      if(!Number.isFinite(f.floor)||f.waterDepth>.31||rise>step*.98+.018||rise< -step*1.35-.055||hypot(p.x-x-sx*step,p.z-z-sz*step)>.004){
        p.x=x;p.z=z;s.speed*=.19
      }else{
        floor=f.floor
        const slope=step>.002?rise/step:0
        s.speed=clamp(s.speed-h*grip*(slope*11+(f.waterDepth>.05?5:0)),0,19)
        s.pitch+=(-Math.atan(slope)-s.pitch)*(1-Math.exp(-h*(grip*13+1)))
      }
      s.vy-=22*h
      const free=y+s.vy*h
      if(free<=floor+.004){
        if(s.air>.04)s.spring+=min(2.4,-s.vy*.24)
        s.vy=s.air>.004?0:clamp((floor-y)/h,-8,7.6);s.air=0;p.y=floor
      }else{p.y=free;s.air=free-floor}
      s.spring+=(-175*s.compression-18*s.spring)*h
      s.compression=clamp(s.compression+s.spring*h,-.04,.115)
      s.lean+=(-.49*Math.tanh(rate*s.speed/17)-s.lean)*(1-Math.exp(-h*8))
      s.spin+=s.speed*h/.315
    }
  }
  function lap(p,dt,toast){
    if(!reserved(p.x,p.z)){race=null;return}
    const {a,d}=field(p.x,p.z)
    if(abs(d)>4.8){race=null;return}
    if(!race){race={last:a,time:0,next:0};return}
    const r=race,delta=atan2(sin(a-r.last),cos(a-r.last)),gate=r.next*tau/8
    const gap=atan2(sin(gate-r.last),cos(gate-r.last))
    r.last=a
    if(r.next)r.time+=dt
    if(delta>0&&gap>=0&&gap<=delta){
      if(r.next===8){
        const record=!best||r.time<best
        if(record){best=r.time;save()}
        toast((record?'Рекорд':'Круг')+' · '+r.time.toFixed(2)+' с')
        r.next=0
      }
      if(!r.next)r.time=0
      r.next++
    }
  }
  function build(T,scene,height){
    const dark=0x232033,steel=0x9295a2,white=0xffeed2,red=0xef4424,gold=0xffb521,rust=0x984025
    const cube=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.72})
    function group(parent,x=0,y=0,z=0){
      const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
    }
    function batch(parent){
      const list=[]
      parent.box=(color,x,y,z,w,h,d,pitch=0,yaw=0,roll=0)=>list.push({color,x,y,z,w,h,d,pitch,yaw,roll})
      return ()=>{
        const mesh=new T.InstancedMesh(cube,mat,list.length),o=new T.Object3D()
        list.forEach(({color,x,y,z,w,h,d,pitch,yaw,roll},i)=>{
          o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(pitch,yaw,roll,'YXZ');o.updateMatrix()
          mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(color))
        })
        mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);delete parent.box
      }
    }
    world=group(scene,X,0,Z)
    const finish=batch(world),b=world.box
    // Direction chevrons face the approaching rider on the outside of each bend.
    for(const a of [1.1,1.58,2.1,4.24,4.72,5.25]){
      const [x,z]=path(a,4.3),y=height(x,z),yaw=atan2(sin(a)*rz,cos(a)*rx)
      b(dark,x-X,y+1,z-Z,2.25,.84,.13,0,yaw)
      for(const i of [-1,0,1])for(const side of [-1,1]){
        const u=.68*i
        b(gold,x-X+cos(yaw)*u,y+1+side*.155,z-Z-sin(yaw)*u,.47,.136,.16,0,yaw,-side*.75)
      }
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8,[x,z]=path(a),angle=atan2(rx*cos(a),-rz*sin(a)),y=height(x,z)
      for(const side of [-1,1]){
        const u=x-X+side*cos(angle)*3.1,v=z-Z-side*sin(angle)*3.1,h=height(X+u,Z+v)
        b(dark,u,h+1.1,v,.16,2.7,.16)
        for(let j=0;j<4;j++)b(j%2?white:red,u,h+.38+j*.43,v,.175,.24,.175)
        b(gold,u,h+2.32,v,.5,.38,.09,0,angle)
        if(!i)b(dark,u,y+1.5,v,.2,3.8,.2)
      }
      if(!i)for(let j=0;j<20;j++)for(let r=0;r<2;r++)b((j+r)%2?dark:white,x-X,y+3.1+.31*r,z-Z+(j-9.5)*.32,.19,.32,.32)
    }
    for(let i=0;i<64;i++){
      const a=tau*i/64
      if(abs(sin(a))<.55||i===48)continue
      const [x,z]=path(a,3.8),y=height(x,z)
      b(dark,x-X,y+.42,z-Z,.16,1.14,.16)
      b(i%2?white:red,x-X,y+.84,z-Z,.22,.21,.22)
    }
    // Container with recessed ribs, rusty corners, locking bars and salvage inside.
    const shed=group(world,home[0]-X,52,home[1]-Z),seal=batch(shed),box=shed.box
    box(0x513744,0,.026,0,3.16,.09,6.2)
    box(0xbd7115,0,1.27,-3,3.16,2.54,.12)
    roof=group(shed,0,2.58);const cover=batch(roof)
    roof.box(gold,0,0,0,3.26,.12,6.29)
    for(let j=0;j<15;j++)roof.box(j===4||j===11?rust:0xd89014,0,.075,j*.408-2.85,3,.04,.16)
    cover()
    door=[]
    for(const side of [-1,1]){
      box(0xcb8412,side*1.52,1.27,0,.12,2.54,6.14)
      for(let j=0;j<18;j++){
        const z=j*.33-2.8
        box(gold,side*1.59,1.3,z,.07,2.32,.18)
        if(j%3===0)box(rust,side*1.64,.18,z,.02,.1+j*.018,.14)
      }
      for(const z of [-3,3])box(rust,side*1.53,1.28,z,.19,2.64,.19)
      const leaf=group(shed,side*1.54,0,3.08),close=batch(leaf)
      door.push({leaf,side})
      leaf.box(gold,-side*.77,1.28,0,1.52,2.54,.11)
      for(let j=0;j<2;j++){
        const x=-side*(.29+j*.94)
        leaf.box(steel,x,1.27,.09,.07,2.39,.07)
        leaf.box(dark,x,.85,.14,.21,.1,.09)
      }
      for(let j=0;j<5;j++)leaf.box(dark,-side*(.16+j*.3),2.27,.065,.15,.3,.04,0,0,-.5)
      leaf.box(rust,-side*.76,.14,.072,1.48,.15,.035)
      leaf.box(white,-side*.76,1.42,.07,.61,.5,.04)
      leaf.box(red,-side*.76,1.42,.095,.34,.34,.025,0,0,.78)
      close()
    }
    for(let i=0;i<3;i++)box(0x825232,i-.97,.34,-2,.87,.68,.91)
    seal();finish()
    rig=group(scene);body=group(rig);const weld=batch(body),part=body.box
    wheels=[]
    for(const side of [-1,1]){
      const pivot=group(rig,0,.315,side*.62)
      if(side>0)front=pivot
      const wheel=group(pivot),join=batch(wheel)
      wheels.push(wheel)
      for(let i=0;i<20;i++){
        const a=i*tau/20
        wheel.box(dark,0,.262*cos(a),.262*sin(a),.17,.094,.1,a)
        wheel.box(0x383440,0,.308*cos(a),.308*sin(a),.19,.027,.057,a)
        wheel.box(gold,0,.208*cos(a),.208*sin(a),.09,.025,.074,a)
        if(i%2===0)wheel.box(steel,0,.11*cos(a),.11*sin(a),.025,.2,.016,a)
      }
      wheel.box(steel,0,0,0,.24,.112,.112);join()
      part(steel,side*.102,.51,-.08,.06,.12,.91,-.44)
      part(red,side*.133,.62,.03,.046,.09,.72,.48)
      part(steel,side*.12,.59,.53,.048,.67,.05,-.3)
      part(gold,side*.12,.82,.46,.062,.36,.065,-.3)
      part(dark,side*.268,1.04,.35,.21,.06,.065)
      part(white,side*.159,.694,-.31,.04,.16,.34,.31)
      part(dark,side*.183,.694,-.31,.016,.105,.04,.31)
    }
    part(dark,0,.44,0,.31,.25,.35)
    for(let i=0;i<5;i++)part(steel,0,.41+i*.04,.094,.35,.019,.19)
    part(red,0,.73,.173,.34,.25,.42,-.22)
    part(dark,0,.79,-.205,.273,.104,.57,.084)
    part(red,0,.82,-.63,.24,.083,.46,.15)
    part(red,0,.735,.707,.224,.069,.48,-.18)
    part(steel,.21,.61,-.58,.119,.125,.49,.28)
    part(dark,.21,.68,-.832,.085,.085,.04)
    part(white,0,.899,.54,.32,.241,.077,-.22)
    part(dark,0,.91,.591,.234,.134,.027)
    part(0xffda73,0,.913,.612,.187,.079,.026)
    part(steel,0,1.04,.35,.66,.044,.044)
    part(steel,0,.359,-.085,.56,.05,.07)
    weld()
    rig.position.set(park.x,height(park.x,park.z)+.065,park.z)
    rig.rotation.y=park.yaw
    fx=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xeac498,transparent:true,opacity:.58}),18)
    fx.frustumCulled=false;fx.visible=false;scene.add(fx)
    const mote=new T.Object3D()
    return (p,s)=>{
      rig.position.copy(p);rig.rotation.y=s.yaw
      body.rotation.set(s.pitch,0,s.lean);body.position.y=-s.compression
      for(const [j,w] of wheels.entries()){
        w.rotation.x=s.spin
        w.parent.position.y=.315+(j?-.62:.62)*sin(s.pitch)
      }
      front.rotation.y=.35*s.steer
      fx.visible=s.speed>5&&s.air<.03
      if(!fx.visible)return
      for(let i=0;i<18;i++){
        const t=(clock*2.7+i/18)%1,l=.7+s.speed*t*.16,r=sin(i*132)*t*.55
        mote.position.set(p.x-sin(s.yaw)*l+r,p.y+.13+t*(.4+abs(cos(i))*.44),p.z-cos(s.yaw)*l-r)
        mote.scale.setScalar((1-t)*.125);mote.rotation.set(i,clock+i,t);mote.updateMatrix()
        fx.setMatrixAt(i,mote.matrix)
      }
      fx.instanceMatrix.needsUpdate=true
    }
  }
  let pose,rider,sound,allowed,notify,lastDust=0
  function mountAudio(){
    try{startMotor()}catch{motor=null}
  }
  function startMotor(){
    if(document.hidden)return
    const ctx=sound.unlock()
    if(!ctx?.createOscillator)return
    const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),osc=ctx.createOscillator()
    osc.type='sawtooth';osc.frequency.value=38;filter.frequency.value=230;gain.gain.value=0
    osc.connect(filter);filter.connect(gain);gain.connect(KordaMix.channel(ctx,Campaign.master(ctx),'sfx'))
    osc.start()
    motor=(speed,stop=false)=>{
      const now=ctx.currentTime
      osc.frequency.setTargetAtTime(38+speed*3.9+sin(clock*26)*1.6,now,.065)
      gain.gain.setTargetAtTime(stop?0:.055+.003*speed,now,.035)
      if(stop){osc.stop(now+.16);osc.onended=()=>gain.disconnect()}
    }
  }
  function stop(){
    if(!riding)return
    riding=false;race=null;motor?.(0,true);motor=null
    document.body.classList.remove('pitRiding')
    rider.bikePose(null)
    fx.visible=false
    rig.position.set(park.x,terrain(park.x,park.z)+.03,park.z)
    rig.rotation.y=park.yaw;body.rotation.set(0,0,.085);body.position.y=0
    for(const wheel of wheels)wheel.parent.position.y=.315
    action.hidden=hud.hidden=true
    save()
  }
  function act(){
    if(action.hidden||!allowed())return false
    const p=rider.p
    if(!unlocked){
      unlocked=true;save();action.hidden=true;sound.play('action4',p,.5,.68)
      notify('В контейнере — питбайк. Подойди к седлу.')
    }else if(riding){
      if(state.air>.04||state.speed>1.3){notify('Остановись, чтобы спешиться');return true}
      stop();rider.stepOff(park.yaw)
    }else if(hypot(p.x-park.x,p.z-park.z)>2.25){
      park={x:home[0],z:home[1],yaw:0}
      rig.position.set(park.x,52.07,park.z);rig.rotation.y=0;save()
      notify('Питбайк вернулся в контейнер')
    }else{
      rider.cancel();riding=true;state=chassis(park.yaw)
      p.copy(rig.position);p.y=terrain(p.x,p.z)
      document.body.classList.add('pitRiding')
      mountAudio()
      notify('Двигайся джойстиком или WASD · отпусти для торможения')
    }
    return true
  }
  function init(T,scene,height,audio,canUse,toast){
    terrain=height;sound=audio;allowed=canUse;notify=toast
    load();pose=build(T,scene,height)
    const root=document.getElementById('southBeachHud')
    action=document.createElement('button');action.id='pitAction';action.type='button'
    hud=document.createElement('output');hud.id='pitSpeed'
    action.hidden=hud.hidden=true;root.append(action,hud)
    TouchPlay.button(action,act)
    addEventListener('keydown',e=>{
      if(e.code==='KeyE'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&act()){
        e.preventDefault();e.stopImmediatePropagation()
      }
    },true)
    addEventListener('visibilitychange',()=>{if(document.hidden){motor?.(0,true);motor=null}})
  }
  function draw(hero,live,dt){
    if(!action)return
    const p=hero.p
    if(riding&&(rider!==hero||!live&&hypot(p.x-rig.position.x,p.z-rig.position.z)>2))stop()
    rider=hero
    const dx=p.x-home[0],dz=p.z-home[1],inYard=abs(dx)<4&&abs(dz)<6
    world.visible=hypot(p.x-X,p.z-Z)<210
    rig.visible=riding||hypot(p.x-park.x,p.z-park.z)<120
    if(unlocked)opening=min(1,opening+dt*1.55)
    for(const {leaf,side} of door)leaf.rotation.y=side*smooth(opening)*1.77
    roof.visible=!(unlocked&&inYard)
    const near=unlocked&&opening>.86&&hypot(p.x-park.x,p.z-park.z)<2.25&&abs(p.y-rig.position.y)<2.4
    const atDoor=abs(dx)<2.25&&dz>=3&&dz<5.55
    const recall=atDoor&&unlocked&&hypot(park.x-home[0],park.z-home[1])>6
    action.hidden=!live||!allowed()||!(riding||near||atDoor&&!unlocked||recall)
    hud.hidden=!live||!riding
    if(!action.hidden){
      const text=(riding?'Слезть':near?'Сесть на питбайк':recall?'Вернуть питбайк':'Открыть контейнер')+(matchMedia('(pointer:coarse)').matches?'':' · E')
      if(text!==buttonText)action.textContent=buttonText=text
    }
    if(!hud.hidden){
      const info=race?.next?' · '+race.time.toFixed(1)+' с · '+race.next+'/8':reserved(p.x,p.z)?' · Старт →':''
      const text=Math.round(state.speed*3.6)+' км/ч'+info+(best&&info?' · ★ '+best.toFixed(2):'')
      if(text!==hud.textContent)hud.textContent=text
    }
  }
  function step(p,dx,dz,dt,sample,collide,brake){
    if(hypot(p.x-rig.position.x,p.z-rig.position.z)>3){stop();return}
    clock+=dt
    drive(state,p,dx,dz,dt,sample,collide,brake)
    if(!state.air)park={x:p.x,z:p.z,yaw:state.yaw}
    pose(p,state);rider.bikePose(state);lap(p,dt,notify)
    if(!motor&&!document.hidden)mountAudio()
    motor?.(state.speed)
    if(clock-lastDust>.4){lastDust=clock;FieldStealth.noise(p,12+state.speed,'engine')}
  }
  return {init,draw,step,stop,contact,reserved,grade,path,label,home,drive,chassis,
    get riding(){return riding},get speed(){return state?.speed||0},get airborne(){return riding&&state.air>.04},
    checkpoint(){if(riding)save()},mute(){motor?.(0,true);motor=null}}
})()
