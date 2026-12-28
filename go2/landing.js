// Both ends of the beach chapter run in the live island scene. The simulation
// holds the walker while the camera owns the shot, including on touch devices.
function coastFilm(T,duration,name,lines,frame,finish){
  const cam=new T.PerspectiveCamera(42,1,.055,1100)
  cam.photo=true
  const overlay=document.createElement('div')
  overlay.id='landfall'
  overlay.innerHTML='<button>Пропустить</button><span></span><p></p>'
  overlay.style.boxShadow='inset 0 4vh #090c19,inset 0 -4vh #090c19'
  document.body.append(overlay)
  const title=overlay.querySelector('span'),sub=overlay.querySelector('p')
  title.textContent=name;sub.style.bottom='5.4vh';sub.style.fontSize='clamp(12px,1.88vw,17px)'
  let age=0,skip=false,finished=false,lastLine
  const receiver=name.startsWith("ЮЖНЫЙ")
  const bypass=()=>{skip=true}
  function key(e){
    if(['Escape','Enter','Space'].includes(e.code)&&!e.repeat)bypass()
    e.stopImmediatePropagation();e.preventDefault()
  }
  overlay.querySelector('button').onclick=bypass
  addEventListener('keydown',key,true)
  document.body.classList.add('landing')
  const ease=(a,b)=>{const u=Math.min(1,Math.max(0,(age-a)/(b-a)));return u*u*(3-2*u)}
  return {tick(dt,time){
    if(finished)return null
    age=skip?duration:age+dt
    if(age>=duration){
      finished=true
      if(receiver)globalThis.FieldRadio?.hide()
      removeEventListener('keydown',key,true)
      document.body.classList.remove('landing')
      overlay.replaceChildren();overlay.style.pointerEvents='none'
      overlay.style.transition='opacity .52s';overlay.style.opacity='0'
      setTimeout(()=>overlay.remove(),560)
      finish()
      return null
    }
    cam.aspect=innerWidth/innerHeight
    cam.fov=cam.aspect<1?63:42
    const line=lines.filter(([at])=>age>=at).at(-1)
    if(line!==lastLine){
      lastLine=line
      sub.hidden=!line?.[1]||!!(receiver&&globalThis.FieldRadio?.quote(line[1]))
      sub.textContent=line?.[1]||''
    }
    title.style.opacity=String(1-ease(2,3))
    overlay.style.backgroundColor='rgba(6,11,23,'+Math.max(1-ease(0,1.3),ease(duration-.75,duration))+')'
    frame(cam,age,ease,dt,time)
    if(cam.harbourPass){
      title.textContent='РАКУШКИ'
      title.style.cssText='left:6%;top:auto;bottom:12%;letter-spacing:.23em;font-size:clamp(20px,4vw,48px);color:#fff3cb'
      title.style.opacity=ease(16.45,17.41)*(1-ease(19.3,20.72))
    }
    if(cam.harbourCut&&age>15&&age<16.8)
      overlay.style.backgroundColor='rgba(16,14,31,'+(ease(15,15.8)*(1-ease(15.8,16.8)))+')'
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    return cam
  }}
}
function southLanding(T,scene,player,shore,ground,audio,finish){
  const x=1080,z=shore(x)-4.8,y=ground(x,z),p=player.p
  const radio=new T.Group(),cube=new T.BoxGeometry()
  function part(color,x,y,z,w,h,d){
    const m=new T.Mesh(cube,new T.MeshLambertMaterial({color}))
    m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;radio.add(m)
    return m
  }
  part(0x22263c,0,0,0,.24,.39,.13)
  part(0xf9aa41,0,.055,.07,.22,.21,.03)
  const lamp=part(0x71ffd1,0,.085,.09,.16,.08,.02)
  for(let i=0;i<3;i++)part(0x535f68,0,-.055-i*.04,.07,.15,.016,.02)
  part(0x181b30,-.07,.34,0,.033,.36,.04)
  scene.add(radio)
  player.combat('setActive',false)
  let ring=1.6
  const film=coastFilm(T,24,'ЮЖНЫЙ ПЛЯЖ  ·  05:48',[
    [5.4,'Черемша · Кнопик! Ответь! Ты цел?'],
    [8.6,'Кнопик · Кажется, да… Я на песке. А ты где?'],
    [12,'Черемша · В Ракушках. Меня подобрали рыбаки.'],
    [15.6,'Черемша · Проверь берег. Может, ящики с лекарствами вынесло на пляж.'],
    [20,'Черемша · Жду на пирсе. Осторожнее там, у пальм видели сахуров.']
  ],(cam,t,ease,dt,time)=>{
    const stow=ease(20.8,22.3),up=ease(2.75,4.94),lift=ease(4.35,5.51)*(1-stow),pull=ease(16,24)
    p.set(x-.12*(1-up),y+.34*(1-up)-.24*Math.sin(up*Math.PI),z)
    player.dog.rotation.set(0,.35+.38*up+1.79*ease(13,16)-2.46*ease(19.8,22),-1.47*(1-up),'YXZ')
    player.seatedPose(t,0,0,lift,up)
    const yaw=player.dog.rotation.y-.68
    const sand=1-lift-stow,reach=.55*lift+.37*stow
    radio.position.set(x+.76*sand+reach*Math.cos(yaw),y+.13+.76*lift+.32*stow+.015*Math.sin(t*4),
      z+.39*sand-reach*Math.sin(yaw))
    radio.scale.setScalar(1-ease(21.86,22.25))
    radio.rotation.set(-1.5*sand,.49+yaw,.18*sand)
    lamp.material.color.setHex(t<5&&Math.sin(t*14)<0?0x197068:0x9fffea)
    if(t>ring&&t<5){audio.play('signal',p,.29,1.45);ring+=1.46}
    if(t<2.78){
      // A low lens at the edge of the wash. Hold on the blinking radio.
      cam.position.set(x+2.35-t*.29,y+.56,z+1.92)
      cam.lookAt(x+.55,y+.37,z+.18)
    }else if(t<6.2){
      const pan=ease(2.78,6.2)
      cam.position.set(x+2.12-pan*.72,y+.9+pan*.64,z+2.98)
      cam.lookAt(x+.18,y+.56+.36*pan,z)
    }else if(t<13.2){
      const pan=ease(6.2,13.2)
      cam.position.set(x+1.66-1.95*pan,y+1.33,z+2.96-.55*pan)
      cam.lookAt(x+.12,y+1.04,z)
      cam.fov-=3*pan
    }else if(t<18){
      // Reverse angle with Knopik in the foreground facing open water.
      cam.position.set(x-1.78+.18*(t-13),y+1.8,z-2.37)
      cam.lookAt(x+2.23,y+1.24,z+2.19)
    }else{
      cam.position.set(x-3.4+3.4*pull,y+2.46+7*pull,z+3.7+3.7*pull)
      cam.lookAt(x+2.2-pull,y+.86,z-1.74)
    }
    cam.updateMatrixWorld()
    player.update(cam.position,time,dt,true,0,cam.rotation.x,0,0,false,false,{photo:true,frame:()=>cam})
  },()=>{
    scene.remove(radio);cube.dispose();radio.children.forEach(m=>m.material.dispose())
    p.set(x,y,z);player.dog.rotation.set(0,Math.PI,0);player.seatedPose(0,0,0)
    player.combat('setActive',true)
    history.replaceState(null,'','#beach')
    finish()
  })
  return film
}

function pierEnding(T,scene,friend,dog,audio,finish,port){
  const player=dog.position,heading=dog.rotation.y
  const p=friend.position,bank=offshoreSquall(T,scene)
  const ax=.447,az=.894
  // Block the dialogue across the pier, independent of the direction
  // from which the player entered the interaction radius.
  const resume=player.clone()
  player.set(p.x+az*1.98,p.y,p.z-ax*1.98)
  bank.wall.scale.set(129,36,1)
  bank.wall.position.set(p.x+ax*94,18,p.z+az*94);bank.wall.rotation.y=Math.atan2(ax,az)
  let thunder=false,city
  return coastFilm(T,port?34:18,'РАКУШКИ  ·  ПИРС',[
    [.86,'Черемша · Ты нашёл все три! Врач уже ждёт.'],
    [4.1,'Кнопик · А корабль?'],
    [6.24,'Черемша · Волны разнесли его о скалы. Ничего не осталось.'],
    [10.33,'Черемша · Видишь там, за мысом? Циклон всё ещё бушует.'],
    [14.97,''],[port?30.4:15.36,'КОНЕЦ ПРОЛОГА']
  ],(cam,t,ease)=>{
    cam.harbourCut=!!port
    if(port&&t>=15.8){
      bank.wall.visible=false
      city??=harbourDawn(T,scene,port)
      city.fly(cam,t)
      return
    }
    bank.animate(t,Math.exp(-Math.abs(t-13.6)*8)+.6*Math.exp(-Math.abs(t-13.94)*10))
    const q=ease(9.54,16)
    const headingToPier=Math.atan2(p.x-player.x,p.z-player.z)
    const turn=ease(7.36,9.54)
    dog.rotation.y=headingToPier*(1-turn)+.465*turn
    const from=headingToPier+Math.PI
    friend.rotation.y=from+Math.atan2(Math.sin(.465-from),Math.cos(.465-from))*turn
    friend.rotation.x=.04*Math.sin(t*4)
    if(t<4.55){
      const pan=ease(0,4.55)
      cam.position.set(p.x+2.34+.8*pan,p.y+1.66-.29*pan,p.z+4.15-pan)
      cam.lookAt(p.x+.85,p.y+.88,p.z-.41)
      cam.fov-=pan*3
    }else if(t<9.54){
      const pan=ease(4.55,9.54)
      cam.position.set(p.x+3.38-.71*pan,p.y+1.42,p.z+1.1+.36*pan)
      cam.lookAt(p.x+.33,p.y+1.04,p.z-.18)
      cam.fov-=8
    }else{
      cam.position.set(p.x-ax*4+ax*q*9,p.y+2.42+q*2,p.z-az*4+az*q*9)
      cam.lookAt(p.x+ax*85,10+q*6,p.z+az*85);cam.fov-=q*9
      if(t>14&&!thunder){audio.play('thunder',player,.69);thunder=true}
    }
  },()=>{player.copy(resume);dog.rotation.y=heading;city?.dispose();bank.dispose();finish()})
}

// Town coordinates are measured from the foot of the pier, not the player.
// Cubic tracks carry velocity through each shot and separate the focus pull
// from the movement of the dolly.
function harbourDawn(T,scene,port){
  const world=([x,h,z])=>{
    const [u,v]=port(x,z)
    return new T.Vector3(u,h,v)
  }
  const track=(...points)=>new T.CubicBezierCurve3(...points.map(world))
  const shots=[
    [15.8,21.4,48,42,
     track([-32,6,42],[-21,7,32],[-9,11,22],[2,15,12]),
     track([3,5,-12],[4,6,-18],[1,8,-27],[-3,9,-35])],
    [21.4,26.8,45,51,
     track([-1,10,-22],[0,9,-32],[1,13,-39],[3,16,-47]),
     track([1,10,-45],[2,12,-52],[-2,14,-63],[-5,16,-75])],
    [26.8,34,50,43,
     track([-42,25,-74],[-31,31,-68],[-17,37,-61],[-2,40,-53]),
     track([3,10,-28],[6,9,-18],[11,8,-7],[19,7,7])]
  ]
  const fog=dawnVeils(T,scene,[
    [-32,3,5,106,9],[42,4,0,92,11],[-38,8,-29,72,8],[39,9,-38,75,10],
    [-24,12,-53,93,13],[25,14,-67,96,12],[-3,21,-93,155,25],
    [0,5,61,195,17],[49,8,90,222,22],[-47,27,-132,216,39]
  ].map(([x,h,z,w,d])=>[...world([x,h,z]).toArray(),w,d]),0xffd5bd)
  const flock=new T.Group(),wing=new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([0,0,.1,.38,.12,.02,0,0,-.12,.38,.12,.02,.69,.04,-.14,0,0,-.12],3))
  const ivory=new T.MeshBasicMaterial({color:0xffe6c6,side:T.DoubleSide})
  for(let i=0;i<8;i++){
    const gull=new T.Group()
    for(const s of [-1,1]){
      const m=new T.Mesh(wing,ivory);m.scale.x=s;gull.add(m)
    }
    flock.add(gull)
  }
  scene.add(flock)
  const target=new T.Vector3()
  return {fly(cam,t){
    const [start,end,wide,long,rail,aim]=shots.find(s=>t<s[1])||shots[2]
    const u=(t-start)/(end-start)
    rail.getPoint(u,cam.position);aim.getPoint(u,target)
    cam.lookAt(target)
    cam.rotateZ(.012*Math.sin(u*Math.PI)*(start===21.4?-1:1))
    cam.fov=wide+(long-wide)*u+Math.max(0,1.35-cam.aspect)*23
    cam.harbourPass=true
    cam.focusPoint=target
    cam.haze=start===21.4?.0108:.0072
    fog.update(t)
    flock.children.forEach((g,i)=>{
      const [x,z]=port(-24+(t-16)*4-i*1.35,-7+Math.sin(i*12.32)*5+(t-16)*.76)
      g.position.set(x,10+Math.sin(i*7.33)*1.8+.46*(t-16)+.28*Math.sin(t+i),z)
      g.rotation.y=1.84
      const beat=.22+.53*Math.sin(7*t+i*3)*Math.max(0,Math.sin(t+i))
      g.children[0].rotation.z=-beat;g.children[1].rotation.z=beat
    })
  },dispose(){fog.dispose();scene.remove(flock);wing.dispose();ivory.dispose()}}
}
