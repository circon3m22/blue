// One state machine for the winter pass and Korda. The post pass only affects
// the scene. Clue outlines and the path are composited below the game HUD.
const EagleSight=(()=>{
  const root=document.createElement('div')
  root.id='eagle';root.hidden=true
  root.innerHTML=`<canvas></canvas><div id="fieldTools"><button id="sightButton" type="button" aria-label="Орлиное зрение (F)" title="Орлиное зрение · F">
    <svg viewBox="0 0 24 16" shape-rendering="crispEdges" aria-hidden="true">
     <path fill="currentColor" d="M0 1h3v2h4V2h10v1h4V1h3v4h-2v3h-2v2h-2v2h-3v2H9v-2H6v-2H4V8H2V5H0Z"/>
     <path fill="#292039" d="M4 5h16v2h-2v2h-2v2h-2v1h-4v-1H8V9H6V7H4Z"/>
     <path fill="#c68aff" d="M9 5h6v4h-1v1h-4V9H9Z"/><path fill="#fffada" d="M10 5h2v2h-2Z"/>
    </svg><i></i></button></div><span hidden></span>`
  document.body.append(root)
  // The island and winter headers use different spacing and button counts.
  // Align with their measured left edge, including after a mode switch.
  const actions=document.getElementById('southHeaderActions')||document.getElementById('cam')
  if(actions){
    const tools=root.querySelector('#fieldTools')
    const desktop=matchMedia('(pointer:fine) and (min-width:600px)')
    function align(){
      const rect=actions.getBoundingClientRect()
      if(!desktop.matches||!rect.width){
        tools.style.removeProperty('right')
        tools.style.removeProperty('top')
        tools.style.removeProperty('--tile')
        return
      }
      tools.style.right=(innerWidth-rect.left+8)+'px'
      tools.style.top=rect.top+'px'
      tools.style.setProperty('--tile',rect.height+'px')
    }
    const observer=new ResizeObserver(align)
    observer.observe(actions)
    observer.observe(actions.parentElement)
    desktop.addEventListener('change',align)
    addEventListener('resize',align)
  }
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
    button.setAttribute('aria-pressed',String(on))
    root.classList.toggle('watch',on)
    if(on){taught=true;notify('Орлиное зрение · фиолетовый след ведёт к цели',2.55)}
    else tip.hidden=true
  }
  for(const name of ['pointerdown','pointerup','touchstart','touchend'])button.addEventListener(name,e=>e.stopPropagation())
  button.onclick=toggle
  addEventListener('keydown',e=>{
    if(!['KeyF','KeyV'].includes(e.code)||e.repeat||root.hidden||e.ctrlKey||e.altKey||e.metaKey||pause())return
    e.preventDefault();e.stopImmediatePropagation();toggle()
  },true)
  // The keep has at most four live props in its courtyard and two in a room.
  // Use the depth/colour pass we already have: real surface glints do not need
  // overlay sprites, glow planes, new render targets or per-frame materials.
  const surfaceKinds={chest:1,key:1,food:1,relic:1,barrel:2,note:3,free:4,friend:4,torch:5}
  const keepSurfaces=new Float32Array(4*4)
  const keepUniforms={keepSurfaces:{value:keepSurfaces},keepSurfaceCount:{value:0},keepLightClock:{value:0}}
  let directMode=false
  const directProps=new Map()
  function restoreDirect(mesh,rec){mesh.material=rec.base;rec.mat.dispose();directProps.delete(mesh)}
  function setDirectMode(value){
    if(directMode===value)return
    directMode=value
    if(!value)for(const [mesh,rec] of directProps)restoreDirect(mesh,rec)
  }
  // In driver-recovery mode the depth/print pass is unavailable. Shade only
  // the live mesh instances: no replacement geometries or always-on-top HUD.
  function syncDirect(items,sealed){
    if(!directMode)return
    for(const [mesh,rec] of directProps)if(rec.o!==sealed&&!items?.includes(rec.o))restoreDirect(mesh,rec)
    function shade(o,ready){
      const mesh=o.group
      if(!mesh.material?.emissive)return
      let rec=directProps.get(mesh)
      if(!rec){
        const base=mesh.material,mat=base.clone();mesh.material=mat
        rec={base,mat,o};directProps.set(mesh,rec)
      }
      const purple=(surfaceKinds[o.kind]||6)<=2?amount:0
      const phase=((at*.285+o.p.x*.127+o.p.z*.237)%1+1)%1
      const pearl=ready?(reduce?.045:Math.max(0,1-Math.abs(phase-.39)*7)*.078)*(1-amount):0
      rec.mat.color.setRGB(1-purple*.48,1-purple*.79,1)
      rec.mat.emissive.setRGB(pearl+.19*purple,pearl*.66+.036*purple,pearl*.32+.35*purple)
    }
    if(items)for(const o of items)shade(o,true)
    if(sealed)shade(sealed,false)
  }
  function syncSurfaces(items,sealedChest){
    syncDirect(items,sealedChest)
    const count=items?.length||0,n=Math.min(4,count+(sealedChest?1:0))
    keepUniforms.keepSurfaceCount.value=n
    keepUniforms.keepLightClock.value=reduce?-1:at
    for(let i=0;i<n;i++){
      const sealed=i===count,o=sealed?sealedChest:items[i],j=i*4
      keepSurfaces[j]=o.p.x;keepSurfaces[j+1]=o.p.y;keepSurfaces[j+2]=o.p.z
      keepSurfaces[j+3]=sealed?-1:(surfaceKinds[o.kind]||6)
    }
  }
  function hide(){root.hidden=true;last=0;amount=0;syncSurfaces(null)}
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
    const angle=Math.atan2(-dx*mat[2]+dz*mat[0],dx*mat[0]+dz*mat[2])
    ctx.save();ctx.translate(...a);ctx.rotate(angle);ctx.translate(Math.max(38,Math.min(w,h)*.109),0)
    ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(-5,-8);ctx.lineTo(9,0);ctx.lineTo(-5,8);ctx.lineTo(-2,0);ctx.closePath()
    ctx.lineWidth=4;ctx.strokeStyle='#271930';ctx.stroke();ctx.fillStyle='#ffda7d';ctx.fill();ctx.restore()
  }
  function marker(p,fixed=false){
    const c=screen(p,fixed?.23:.64)
    if(!c||c[0]<-24||c[0]>w+24||c[1]<-24||c[1]>h+24)return
    const [x,y]=c
    ctx.save();ctx.translate(x,y)
    const s=reduce||fixed?1:1+Math.sin(at*4)*.08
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
  function path(points,fixed){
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
      if(width<2){ctx.setLineDash([4,13]);ctx.lineDashOffset=reduce||fixed?0:-at*23}
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
    }
    ctx.setLineDash([])
  }
  function draw(camera,player,signal,lesson=false){
    if(!camera||!player||pause()){last=0;return}
    cam=camera;point??=player.clone()
    const now=performance.now()/1000,dt=last?Math.min(.2,now-last):0
    last=now;at+=dt
    if(lesson&&!taught){
      tutorial+=dt
      if(tutorial-dt<2.8)notify('Нажми на глаз или F. Орлиное зрение покажет тропу и тайники.',8)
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
    syncSurfaces(signal?.items,signal?.sealedChest)
    if(!signal)return
    const {target,route,hints}=signal
    if(amount>.02){
      ctx.globalAlpha=amount
      if(signal.enemies)for(const p of signal.enemies)enemy(p)
      path(route,signal.fixedEnd)
      if(target)marker(target,signal.fixedEnd)
      if(hints)for(const p of hints)if(p!==target&&Math.hypot(p.x-player.x,p.z-player.z)<48)marker(p)
      ctx.globalAlpha=1
    }
    arrow(player,signal.heading||target)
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
  // Only the island postprocess includes this function. Pass the *visible*
  // surface reconstructed from its depth sample, not the HUD projection: a
  // hero or wall in front of a chest must never acquire its highlight.
  const keepShader=`
    uniform int keepSurfaceCount;
    uniform vec4 keepSurfaces[4];
    uniform float keepLightClock;
    vec3 keepSurfaceInk(vec3 c,vec3 worldPos,bool actor){
      if(keepSurfaceCount==0||actor)return c;
      for(int i=0;i<4;i++){
        if(i>=keepSurfaceCount)break;
        vec4 item=keepSurfaces[i];
        vec3 p=worldPos-item.xyz;
        if(p.y<.038||p.y>3.32||abs(p.x)>.79||abs(p.z)>.68)continue;
        bool ready=item.w>0.;
        if(!ready&&eagle<.001)continue;
        float k=abs(item.w);
        // Tight local silhouettes of the underlying authored models:
        // chest/larder, cask, open book, prisoner, beacon, control.
        if(k==1.&&(p.y>.88||abs(p.x)>.73||abs(p.z)>.53))continue;
        if(k==2.&&(p.y>1.085||dot(p.xz,p.xz)>.248))continue;
        if(k==3.&&(p.y>1.39||abs(p.x)>.69||abs(p.z)>.57))continue;
        if(k==4.&&(p.y>2.025||abs(p.x)>.72||abs(p.z)>.65))continue;
        if(k==5.&&length(p.xz)>(p.y<2.34?.158:.49))continue;
        if(k==6.&&(p.y>1.93||abs(p.x)>.59||abs(p.z)>.58))continue;
        float lum=dot(c,vec3(.213,.715,.072));
        float phase=fract(dot(item.xz,vec2(.127,.237)));
        float t=keepLightClock<0.?.48:fract(keepLightClock*.285+phase);
        float plane=dot(p,vec3(.88,.306,.30));
        float streak=keepLightClock<0.?.28:
          1.-smoothstep(.045,.18,abs(plane-mix(-1.30,1.35,min(1.,t/.54))));
        // A brief champagne reflection crosses the wood/metal/paper. The
        // resting surface remains natural; reduced motion uses a still glint.
        c+=vec3(.21,.156,.085)*streak*(1.-.60*lum)*(ready?1.:0.)*(1.-eagle);
        if(k<=2.&&eagle>.001){
          float trim=k==1.?1.-smoothstep(.055,.105,abs(abs(p.x)-.49)):
            1.-smoothstep(.04,.087,min(abs(p.y-.15),abs(p.y-.89)));
          float top=smoothstep(k==1.?.70:.96,k==1.?.82:1.04,p.y);
          vec3 violet=vec3(.21,.062,.36)+lum*vec3(.75,.49,.77)
            +top*vec3(.064,.037,.074)+trim*vec3(.245,.147,.260);
          c=mix(c,min(violet,vec3(1.)),eagle*.93);
        }
        break;
      }
      return c;
    }`
  return {draw,hide,shader,keepShader,keepUniforms,setDirectMode,get value(){return amount},get active(){return on&&!root.hidden}}
})()
