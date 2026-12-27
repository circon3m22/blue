// Both ends of the beach chapter run in the live island scene. The simulation
// holds the walker while the camera owns the shot, including on touch devices.
function coastFilm(T,duration,name,lines,frame,finish){
  const cam=new T.PerspectiveCamera(42,1,.055,1100)
  const overlay=document.createElement('div')
  overlay.id='landfall'
  overlay.innerHTML='<button>Пропустить</button><span></span><p></p>'
  overlay.style.boxShadow='inset 0 4vh #090c19,inset 0 -4vh #090c19'
  document.body.append(overlay)
  const title=overlay.querySelector('span'),sub=overlay.querySelector('p')
  title.textContent=name;sub.style.bottom='6vh'
  let age=0,skip=false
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
    age=skip?duration:age+dt
    if(age>=duration){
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
    sub.hidden=!line;sub.textContent=line?.[1]||''
    title.style.opacity=String(1-ease(2,3))
    overlay.style.backgroundColor='rgba(6,11,23,'+Math.max(1-ease(0,1.3),ease(duration-.75,duration))+')'
    frame(cam,age,ease,dt,time)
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
    const up=ease(2.5,4.7),lift=ease(4.44,5.51),pull=ease(17,24)
    p.set(x,y+.35*(1-up),z)
    player.dog.rotation.set(0,.35+.38*up,-1.47*(1-up),'YXZ')
    player.seatedPose(t,0,0,lift,up)
    radio.position.set(x+.76-.16*lift,y+.13+.79*lift,z+.39-.36*lift)
    radio.rotation.set(-1.5*(1-lift),.49,.18*(1-lift))
    lamp.material.color.setHex(t<5&&Math.sin(t*14)<0?0x197068:0x9fffea)
    if(t>ring&&t<5){audio.play('signal',p,.29,1.45);ring+=1.46}
    if(t<5.4){
      cam.position.set(x+1.3+ease(1,5),y+5.4-4.25*ease(0,4),z+2.35)
      cam.lookAt(x+.46,y+.3+up*.62,z)
    }else if(t<13){
      cam.position.set(x+2.34-.18*(t-5),y+1.37,z+2.42)
      cam.lookAt(x+.15,y+1,z)
    }else{
      cam.position.set(x-3.4+3.4*pull,y+2.57+6*pull,z+2.3+3.7*pull)
      cam.lookAt(x+1.14,y+.86,z-.42)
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

// Distant rotating wall cloud. Layered noise in a translucent vertical
// section leaves the actual waterline, foreground and sky visible.
function pierEnding(T,scene,friend,dog,audio,finish){
  const player=dog.position,heading=dog.rotation.y
  const p=friend.position,bank=new T.Mesh(new T.PlaneGeometry(129,43),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{age:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec2 v;uniform float age;
    float hash(vec2 p){return fract(sin(dot(p,vec2(71.3,154.7)))*4357.3);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
    }
    void main(){
      vec2 p=vec2((v.x-.5)*2.,v.y);
      float r=abs(p.x),t=age*.16;
      vec2 uv=vec2(p.x*7.+t-p.y*2.,p.y*9.+r*1.6);
      float n=.5*noise(uv)+.28*noise(uv*2.35-t)+.14*noise(uv*5.)+.08*noise(uv*13.);
      float top=.6-.58*r*r+.36*(n-.4);
      float base=.05+r*.23+.065*sin(n*6.);
      float cover=smoothstep(base-.065,base+.04,p.y)*(1.-smoothstep(top-.06,top+.02,p.y));
      float curtain=(1.-smoothstep(.2,.62,r))*(.21+.53*noise(vec2(p.x*120.+t,p.y*3.)));
      float flash=exp(-abs(age-13.6)*6.)*exp(-abs(p.x+.12)*7.);
      vec3 col=mix(vec3(.027,.033,.088),vec3(.39,.42,.55),smoothstep(.32,.91,n+p.y*.37));
      col+=vec3(.66,.34,.19)*smoothstep(top-.084,top,p.y)+vec3(.63,.74,1.)*flash;
      gl_FragColor=vec4(col,max(cover,curtain*(1.-smoothstep(.03,.34,p.y)))*smoothstep(0.,.04,p.y)*.96);
    }`
  }))
  const ax=.447,az=.894
  bank.position.set(p.x+ax*91,21,p.z+az*91);bank.rotation.y=Math.atan2(ax,az)
  bank.renderOrder=8;scene.add(bank)
  let thunder=false
  return coastFilm(T,18,'РАКУШКИ  ·  ПИРС',[
    [.86,'Черемша · Ты нашёл все три! Врач уже ждёт.'],
    [4.1,'Кнопик · А корабль?'],
    [6.24,'Черемша · Волны разнесли его о скалы. Ничего не осталось.'],
    [10.33,'Черемша · Видишь там, за мысом? Циклон всё ещё бушует.'],
    [15.36,'КОНЕЦ ПРОЛОГА']
  ],(cam,t,ease)=>{
    bank.material.uniforms.age.value=t
    const q=ease(9.54,16)
    const headingToPier=Math.atan2(p.x-player.x,p.z-player.z)
    dog.rotation.y=headingToPier
    friend.rotation.y=headingToPier+Math.PI
    friend.rotation.x=.04*Math.sin(t*4)
    if(t<9.54){
      const pan=ease(0,9)
      cam.position.set(p.x+2.28-pan*1.3,p.y+1.95-pan*.66,p.z+3.26)
      cam.lookAt((player.x+p.x*2)/3,p.y+.88,(player.z+p.z*2)/3)
    }else{
      cam.position.set(p.x-ax*4+ax*q*9,p.y+2.42+q*2,p.z-az*4+az*q*9)
      cam.lookAt(p.x+ax*85,10+q*6,p.z+az*85);cam.fov-=q*9
      if(t>14&&!thunder){audio.play('thunder',player,.69);thunder=true}
    }
  },()=>{dog.rotation.y=heading;scene.remove(bank);bank.geometry.dispose();bank.material.dispose();finish()})
}
