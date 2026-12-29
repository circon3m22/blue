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
    if(on){taught=true;notify('Фиолетовый путь — задание · Жёлтый — метка',2.55)}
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
  // Keep the HUD and the lens in sync, including the activation ripple.
  function lens(r2){
    const kick=4*amount*(1-amount),r=Math.sqrt(r2)
    return amount*r2*(.11+.062*r2)+kick*r2*(.17+.11*Math.cos(21*r-10*amount))
  }
  const highlights=new Float32Array(24*4)
  const highlightCount={value:0}
  function tint(signal,player){
    highlightCount.value=0
    if(!signal||amount<.005)return
    const list=[]
    function collect(points,kind){
      if(!points)return
      for(const p of points){
        const d=player.distanceToSquared(p)
        if(d>48*48)continue
        const c=screen(p,.55)
        if(c&&c[0]>-70&&c[1]>-70&&c[0]<w+70&&c[1]<h+70)list.push({p,d,kind})
      }
    }
    collect(signal.enemies,-1)
    collect(signal.hints,1)
    list.sort((a,b)=>a.kind-b.kind||a.d-b.d)
    highlightCount.value=Math.min(24,list.length)
    for(let i=0;i<highlightCount.value;i++){
      const {p,kind}=list[i],j=i*4
      highlights[j]=p.x;highlights[j+1]=p.y;highlights[j+2]=p.z;highlights[j+3]=kind
    }
  }
  const surfaceKinds={chest:1,key:1,food:1,relic:1,barrel:2,note:3,free:4,friend:4,torch:5}
  const keepSurfaces=new Float32Array(4*4)
  const keepUniforms={highlights:{value:highlights},highlightCount,keepSurfaces:{value:keepSurfaces},keepSurfaceCount:{value:0},keepLightClock:{value:0}}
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
      const purple=amount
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
  function hide(){root.hidden=true;last=0;amount=0;highlightCount.value=0;syncSurfaces(null)}
  function screen(p,dy=0){
    point.copy(p);point.y+=dy
    point.applyMatrix4(cam.matrixWorldInverse)
    if(point.z>=-cam.near)return null
    point.applyMatrix4(cam.projectionMatrix)
    let scale=1
    if(amount&&!directMode&&Math.max(Math.abs(point.x),Math.abs(point.y))<=1.2){
      const r2=.25*(point.x*point.x+point.y*point.y)
      for(let i=0;i<3;i++)scale=1/(1-lens(Math.min(.5,r2*scale*scale)))
    }
    return [(1+point.x*scale)*w/2,(1-point.y*scale)*h/2]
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
  // Diffuse cues stay visible behind cover. Only the objective gets a reticle.
  function glow(p,hostile){
    const base=screen(p),head=screen(p,hostile?1.65:1.24)
    if(!base||!head)return
    const x=(base[0]+head[0])*.5,y=(base[1]+head[1])*.5
    if(x< -70||x>w+70||y< -70||y>h+70)return
    const size=Math.max(11,Math.min(65,Math.hypot(head[0]-base[0],head[1]-base[1])*.91))
    const light=ctx.createRadialGradient(x,y,0,x,y,size)
    light.addColorStop(0,hostile?'#ff2638be':'#d069ffa6')
    light.addColorStop(.55,hostile?'#e716294a':'#a230ff55')
    light.addColorStop(1,hostile?'#ed0b2000':'#8500ff00')
    ctx.fillStyle=light;ctx.fillRect(x-size,y-size,size*2,size*2)
  }
  function path(points,fixed,pinned){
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
    for(const [color,width] of pinned?[['#ffb20f61',10],['#ab6208',5],['#ffda36',3],['#fffbd9',1.65]]:[['#8e35fd5c',10],['#6a18bd',5],['#d98dff',3],['#fff2ff',1.65]]){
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
    tint(signal,player)
    syncSurfaces(signal?.items,signal?.sealedChest)
    if(!signal)return
    const {target,route,hints,pinned,mission=true}=signal
    if(amount>.02){
      ctx.globalAlpha=amount
      if(hints)for(const p of hints)if(Math.hypot(p.x-player.x,p.z-player.z)<48)glow(p,false)
      if(signal.enemies)for(const p of signal.enemies)glow(p,true)
      if(mission||pinned)path(route,signal.fixedEnd,pinned)
      if(target&&mission)marker(target,signal.fixedEnd)
      ctx.globalAlpha=1
    }
    if(mission||pinned)arrow(player,signal.heading||target)
  }
  const shader=`
    uniform float eagle;
    vec2 sightUV(vec2 uv){
      vec2 d=uv-.5;
      if(eagle<=.0)return uv;
      float r2=dot(d,d),kick=4.*eagle*(1.-eagle);
      float bend=eagle*r2*(.11+.062*r2);
      if(kick>.0)bend+=kick*r2*(.17+.11*cos(21.*sqrt(r2)-10.*eagle));
      return uv-d*bend;
    }
    vec3 sightInk(vec3 col){
      float y=dot(col,vec3(.2126,.7152,.0722));
      float edge=smoothstep(.048,.51,dot(screen-.5,screen-.5));
      float vignette=1.-.49*edge;
      return mix(col,vec3(max(.018,(y-.38)*1.12+.405)*vignette)*mix(vec3(1.),vec3(.86,.82,1.12),edge),eagle);
    }`
  // Only the island postprocess includes this function. Pass the *visible*
  // surface reconstructed from its depth sample, not the HUD projection: a
  // hero or wall in front of a chest must never acquire its highlight.
  const keepShader=`
    uniform int highlightCount;
    uniform vec4 highlights[24];
    uniform int keepSurfaceCount;
    uniform vec4 keepSurfaces[4];
    uniform float keepLightClock;
    vec3 keepSurfaceInk(vec3 c,vec3 worldPos,bool actor){
      if(actor)return c;
      if(eagle>.001){
        for(int i=0;i<24;i++){
          if(i>=highlightCount)break;
          vec3 q=worldPos-highlights[i].xyz;
          bool enemy=highlights[i].w<0.;
          float r2=dot(q.xz,q.xz);
          if(r2>.94||q.y>(enemy?2.36:2.55)||q.y<(enemy?-.76:.035))continue;
          float weight=(1.-smoothstep(.23,.94,r2))*(enemy?smoothstep(-.76,-.15,q.y):smoothstep(.035,.18,q.y));
          vec3 ink=enemy?vec3(1.,.045,.085):vec3(.64,.18,1.);
          c=mix(c,ink*(.55+.58*c)+.19*c,eagle*weight*.86);
          break;
        }
      }
      if(keepSurfaceCount==0)return c;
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
        if(eagle>.001){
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
