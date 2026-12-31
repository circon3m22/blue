// The shell waits for the real landscape viewport before loading either world.
;(()=>{
  const shell=location.pathname.endsWith('/landscape.html')
  const mobile=matchMedia('(pointer:coarse)').matches||
      navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<900&&!matchMedia('(pointer:fine)').matches
  const vertical=()=>mobile&&innerWidth<innerHeight
  // The actual world requires landscape. A cold title menu, however, is a
  // lightweight accessible portrait entry; only a play action requests rotation.
  if(shell){const q=new URLSearchParams(location.search);window.go2PortraitMenu=q.get('page')!=='winter'&&!location.hash&&new URLSearchParams(q.get('query')).get('launch')!=='blue'}
  let pendingLandscape=null
  // Keep the launcher alive across the title -> winter -> island navigation.
  // A context owned by a navigated document would lose its user activation.
  const winter=location.pathname.endsWith('/winter.html')
  if(window===top&&!shell&&(mobile||winter||!location.hash)){
    const url=new URL('./landscape.html',location.href)
    url.searchParams.set('page',location.pathname.endsWith('/winter.html')?'winter':'island')
    url.searchParams.set('query',location.search)
    url.hash=location.hash
    window.stop()
    location.replace(url)
    return
  }
  window.go2Standby=!!window.frameElement?.hasAttribute('data-standby')
  const host=window.frameElement?parent:null
  window.go2Journey=host?.go2Journey
  window.go2LandscapeAction=run=>{
    if(!vertical()){run();return true}
    if(pendingLandscape)return false
    pendingLandscape=run
    window.go2Journey?.titleState?.(window,false)
    return false
  }
  window.go2CancelLandscapeAction=()=>{if(!pendingLandscape)return false;pendingLandscape=null;window.go2Journey?.titleState?.(window,true);return true}
  // One small light pass for all entry panels. Never allocate a graphics
  // context during world rendering, and keep the CSS fallback on weak GPUs.
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    let target,canvas,gl,program,timer,phase
    function paint(){
      if(!target||document.hidden)return
      gl.uniform1f(phase,performance.now()/1000)
      gl.drawArrays(gl.TRIANGLES,0,3)
      timer=setTimeout(paint,80)
    }
    function illuminate(next){
      if(target===next)return
      clearTimeout(timer)
      canvas?.remove()
      target=next
      if(!next){
        gl?.getExtension('WEBGL_lose_context')?.loseContext()
        gl=canvas=null
        return
      }
      if(!canvas){
        canvas=document.createElement('canvas')
        canvas.className='palmLight'
        canvas.setAttribute('aria-hidden','true')
        canvas.width=192;canvas.height=108
        gl=canvas.getContext('webgl',{antialias:false,depth:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true})
        if(!gl)return
        program=gl.createProgram()
        const attach=(type,source)=>{
          const shader=gl.createShader(type)
          gl.shaderSource(shader,source);gl.compileShader(shader)
          gl.attachShader(program,shader);gl.deleteShader(shader)
        }
        attach(gl.VERTEX_SHADER,`attribute vec2 p;varying vec2 uv;
          void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`)
        attach(gl.FRAGMENT_SHADER,`precision mediump float;varying vec2 uv;uniform float t;
          void main(){
            vec2 q=uv-.5;
            float rim=smoothstep(.22,.6,length(q));
            float ray=uv.x+.31*uv.y+.02*sin(uv.y*8.+t*.6);
            float light=sin(ray*19.-t*.7)+.4*sin(ray*41.+t);
            float a=rim*(.053+.036*light);
            gl_FragColor=vec4(vec3(.82,.53,1.)*a,a);
          }`)
        gl.linkProgram(program)
        if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl=null;return}
        gl.useProgram(program)
        const pos=gl.getAttribLocation(program,'p')
        gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW)
        gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0)
        canvas.onwebglcontextlost=e=>{if(e.target===canvas){clearTimeout(timer);gl=null}}
        phase=gl.getUniformLocation(program,'t')
      }
      if(gl){next.prepend(canvas);paint()}
    }
    document.addEventListener('visibilitychange',()=>{clearTimeout(timer);if(gl)paint()})
    const updateLight=()=>illuminate(document.querySelector('#turnDevice[open],#cloudGate:not([hidden]),#resetProgress[open],#unlockReel:not([hidden]),#titleScene.palmScreen:not([hidden]):not(.showReel)'))
    window.go2PanelLight=updateLight
    document.addEventListener('DOMContentLoaded',()=>{
      const observer=new MutationObserver(updateLight)
      for(const node of document.querySelectorAll('#cloudGate,#titleScene,#unlockReel'))
        observer.observe(node,{attributes:true,attributeFilter:['hidden','class']})
      updateLight()
    })
  }
  let notice
  function rotate(){
    if(!notice){
      notice=document.createElement('dialog')
      notice.id='turnDevice'
      notice.setAttribute('aria-labelledby','turnPrompt')
      notice.oncancel=e=>e.preventDefault()
      notice.className='palmScreen'
      notice.innerHTML=`
        <div class="turnCopy">
          <svg viewBox="0 0 96 80" aria-hidden="true">
            <path d="M37 9h6V6h19v3h8v4h6v5h5v7h4v11h-5V26h-4v-6h-5v-4h-5v-3H43v3h-6v4L26 12 37 4Z"/>
            <path d="M10 15h2v4h4v2h-4v4h-2v-4H6v-2h4ZM76 60h3v5h5v3h-5v5h-3v-5h-5v-3h5Z"/>
            <g>
              <path fill="#fff3cf" d="M36 17h24v2h3v42h-3v2H36v-2h-3V19h3Z"/>
              <path fill="#302251" d="M37 21h22v34H37ZM45 57h6v3h-6Z"/>
              <path fill="#9455b4" d="M39 23h18v30H39Z"/>
              <path fill="#f27187" d="M39 36h18v17H39Z"/>
              <path d="M44 38h2v-2h5v2h2v7h-9Z"/>
              <path fill="#48235f" d="M39 42h3v3h7v-2h4v-3h4v13H39Z"/>
              <path fill="#ffb772" d="M44 46h7v1h-7ZM46 49h4v1h-4Z"/>
            </g>
          </svg>
          <div id="turnPrompt">Поверните <span>экран</span></div>
          <button id="turnMenu" type="button">В меню</button>
        </div>`
      document.body.append(notice)
      notice.querySelector('#turnMenu').onclick=()=>{
        if(window.go2Journey?.cancelLandscape?.())return
        if(shell)window.go2Journey?.menu?.()
        else location.assign('./')
      }
    }
    if(!notice.open){
      notice.showModal();window.go2PanelLight?.()
    }
  }
  function update(){
    const blocked=vertical()
    if(window===top&&document.body){
      if(blocked&&!window.go2PortraitMenu&&(!shell||window.Go2CloudGate?.ready))rotate()
      else if(notice?.open){notice.close();window.go2PanelLight?.()}
    }
    if(window.go2Portrait===blocked)return
    window.go2Portrait=blocked
    dispatchEvent(new Event('go2orientation'))
    if(!blocked&&pendingLandscape){const run=pendingLandscape;pendingLandscape=null;run()}
  }
  window.go2RefreshOrientation=update
  addEventListener('resize',update)
  addEventListener('pageshow',update)
  addEventListener('go2cloudgate',update)
  document.addEventListener('DOMContentLoaded',update)
  update()
})()
