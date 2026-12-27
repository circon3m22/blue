// One state machine for the winter pass and Korda. The post pass only affects
// the scene. Clue outlines and the path are composited below the game HUD.
const EagleSight=(()=>{
  const root=document.createElement('div')
  root.id='eagle';root.hidden=true
  root.innerHTML=`<canvas></canvas><button type="button" aria-label="Орлиное зрение (V)" title="Орлиное зрение · V">
    <svg viewBox="0 0 24 16" shape-rendering="crispEdges" aria-hidden="true">
     <path fill="currentColor" d="M0 1h3v2h4V2h10v1h4V1h3v4h-2v3h-2v2h-2v2h-3v2H9v-2H6v-2H4V8H2V5H0Z"/>
     <path fill="#292039" d="M4 5h16v2h-2v2h-2v2h-2v1h-4v-1H8V9H6V7H4Z"/>
     <path fill="#c68aff" d="M9 5h6v4h-1v1h-4V9H9Z"/><path fill="#fffada" d="M10 5h2v2h-2Z"/>
    </svg><i></i></button><span hidden></span>`
  document.body.append(root)
  const button=root.querySelector('button'),bar=button.querySelector('i'),tip=root.querySelector('span')
  const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  let charge=1,on=false,amount=0,cooling=false,at=0,last=0,until=0,taught=false,tutorial=0
  let w=0,h=0,cam,point
  const pause=()=>!!document.querySelector('#southMenu:not([hidden]),#menu:not([hidden]),#folio[open],#wheel.open,#citadel section:not([hidden])')
  function notify(s,d=3){tip.textContent=s;tip.hidden=false;until=at+d}
  function toggle(){
    if(root.hidden||button.hidden||pause())return
    if(cooling){notify('Зрение восстанавливается',1.3);return}
    on=!on
    if(on){taught=true;notify('Орлиное зрение · фиолетовый след ведёт к цели',2.55)}
    else tip.hidden=true
  }
  for(const name of ['pointerdown','pointerup','touchstart','touchend'])button.addEventListener(name,e=>e.stopPropagation())
  button.onclick=toggle
  addEventListener('keydown',e=>{
    if(e.code!=='KeyV'||e.repeat||root.hidden||e.ctrlKey||e.altKey||e.metaKey||pause())return
    e.preventDefault();e.stopImmediatePropagation();toggle()
  },true)
  function hide(){root.hidden=true;last=0;amount=0}
  function screen(p,dy=0){
    point.copy(p);point.y+=dy
    point.applyMatrix4(cam.matrixWorldInverse)
    if(point.z>=-cam.near)return null
    point.applyMatrix4(cam.projectionMatrix)
    return [(1+point.x)*w/2,(1-point.y)*h/2]
  }
  function arrow(p,target){
    if(!target||p.distanceToSquared(target)<1.9)return
    const a=screen(p,.55)
    if(!a)return
    const dx=target.x-p.x,dz=target.z-p.z,mat=cam.matrixWorld.elements
    const angle=Math.atan2(-dx*mat[4]-dz*mat[6],dx*mat[0]+dz*mat[2])
    ctx.save();ctx.translate(...a);ctx.rotate(angle);ctx.translate(Math.max(38,Math.min(w,h)*.109),0)
    ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(-5,-8);ctx.lineTo(9,0);ctx.lineTo(-5,8);ctx.lineTo(-2,0);ctx.closePath()
    ctx.lineWidth=4;ctx.strokeStyle='#271930';ctx.stroke();ctx.fillStyle='#ffda7d';ctx.fill();ctx.restore()
  }
  function marker(p){
    const c=screen(p,.64)
    if(!c||c[0]<-24||c[0]>w+24||c[1]<-24||c[1]>h+24)return
    const [x,y]=c
    ctx.save();ctx.translate(x,y)
    const s=reduce?1:1+Math.sin(at*4)*.08
    ctx.scale(s,s)
    const light=ctx.createRadialGradient(0,0,1,0,0,29)
    light.addColorStop(0,'#e593ffb0');light.addColorStop(1,'#8500ff00')
    ctx.fillStyle=light;ctx.fillRect(-30,-30,60,60)
    ctx.beginPath()
    for(let i=0;i<4;i++){ctx.moveTo(-5,-11);ctx.lineTo(0,-16);ctx.lineTo(5,-11);ctx.rotate(Math.PI/2)}
    ctx.strokeStyle='#7612d2';ctx.lineWidth=5;ctx.stroke()
    ctx.strokeStyle='#f8caff';ctx.lineWidth=2;ctx.stroke();ctx.restore()
  }
  function enemy(p){
    const c=screen(p,.84)
    if(!c||c[0]<-50||c[0]>w+50||c[1]<-50||c[1]>h+50)return
    const base=screen(p),head=screen(p,1.7)
    if(!base||!head)return
    const size=Math.max(11,Math.min(50,Math.hypot(head[0]-base[0],head[1]-base[1])*.86))
    ctx.save();ctx.translate(...c)
    const light=ctx.createRadialGradient(0,0,0,0,0,size*1.35)
    light.addColorStop(0,'#c644ffaf');light.addColorStop(.58,'#8e1ae874');light.addColorStop(1,'#8500ff00')
    ctx.fillStyle=light;ctx.fillRect(-2*size,-2*size,4*size,4*size)
    ctx.translate(0,-size-4)
    ctx.beginPath();ctx.moveTo(-7,-5);ctx.lineTo(0,0);ctx.lineTo(7,-5)
    ctx.lineWidth=6;ctx.strokeStyle='#490d78';ctx.stroke()
    ctx.lineWidth=3;ctx.strokeStyle='#ec9fff';ctx.stroke();ctx.restore()
  }
  function path(points){
    if(!points?.length)return
    ctx.beginPath()
    let fresh=true
    for(const p of points){
      const xy=screen(p,.15)
      if(!xy){fresh=true;continue}
      if(fresh)ctx.moveTo(...xy);else ctx.lineTo(...xy)
      fresh=false
    }
    ctx.lineCap=ctx.lineJoin='round'
    for(const [color,width] of [['#8e35fd5c',10],['#6a18bd',5],['#d98dff',3],['#fff2ff',1.65]]){
      if(width<2){ctx.setLineDash([4,13]);ctx.lineDashOffset=reduce?0:-at*23}
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
    }
    ctx.setLineDash([])
  }
  function draw(camera,player,signal,lesson=false){
    if(!camera||!player||pause()){last=0;return}
    cam=camera;point??=player.clone()
    const now=performance.now()/1000,dt=last?Math.min(.2,now-last):0
    last=now;at+=dt
    if(!lesson||taught)button.hidden=false
    if(lesson&&!taught){
      tutorial+=dt
      button.hidden=tutorial<2.8
      if(tutorial-dt<2.8)notify('Нажми на глаз или V. Орлиное зрение покажет тропу и тайники.',8)
    }
    root.hidden=false
    if(on){
      charge=Math.max(0,charge-dt/15)
      if(charge===0){on=false;cooling=true;notify('Орлиное зрение · перезарядка',2.1)}
    }else if(charge<1){
      charge=Math.min(1,charge+dt/24)
      if(charge===1)cooling=false
    }
    amount=reduce?Number(on):amount+(Number(on)-amount)*(1-Math.exp(-dt*12))
    if(amount<.005)amount=0
    if(at>until)tip.hidden=true
    root.classList.toggle('watch',on);root.classList.toggle('empty',cooling)
    button.setAttribute('aria-pressed',String(on))
    bar.style.setProperty('--charge',Math.round(100*charge)+'%')
    if(w!==innerWidth||h!==innerHeight){
      w=canvas.width=innerWidth;h=canvas.height=innerHeight
    }
    ctx.clearRect(0,0,w,h)
    if(!signal)return
    const {target,route,hints}=signal
    if(amount>.02){
      ctx.globalAlpha=amount
      if(signal.enemies)for(const p of signal.enemies)enemy(p)
      path(route)
      if(target)marker(target)
      if(hints)for(const p of hints)if(p!==target)marker(p)
      ctx.globalAlpha=1
    }
    if(!on||target&&!screen(target)||target&&pointOutside(target))arrow(player,target)
  }
  function pointOutside(p){
    const a=screen(p)
    return !a||a[0]<18||a[0]>w-18||a[1]<18||a[1]>h-18
  }
  const shader=`
    uniform float eagle;
    vec2 sightUV(vec2 uv){
      vec2 d=uv-.5;
      return uv-eagle*d*dot(d,d)*.072;
    }
    vec3 sightInk(vec3 col){
      float y=dot(col,vec3(.2126,.7152,.0722));
      float vignette=1.-.44*smoothstep(.04,.53,dot(screen-.5,screen-.5));
      return mix(col,vec3(max(.018,(y-.38)*1.12+.405)*vignette),eagle);
    }`
  return {draw,hide,shader,get value(){return amount},get active(){return on&&!root.hidden}}
})()
