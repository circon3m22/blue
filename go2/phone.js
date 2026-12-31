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
  let notice,art,frame,previous=0
  function paint(now){
    if(!notice.open)return
    if(!art&&typeof blueReel==='function')art=blueReel(notice.querySelector('canvas'))
    if(art&&(!previous||now-previous>=50)){
      art.horizon(now/1000,true)
      previous=now
      if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
    }
    frame=requestAnimationFrame(paint)
  }
  function rotate(){
    if(!notice){
      const style=document.createElement('link')
      style.rel='stylesheet'
      style.href='./turn.css?v=qa-72a0b3dbaa8a'
      document.head.append(style)
      notice=document.createElement('dialog')
      notice.id='turnDevice'
      notice.setAttribute('aria-labelledby','turnPrompt')
      notice.oncancel=e=>e.preventDefault()
      notice.innerHTML=`<canvas width="224" height="252" aria-hidden="true"></canvas>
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
          <div id="turnPrompt">Поверните <span>устройство</span></div>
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
      notice.showModal()
      previous=0
      frame=requestAnimationFrame(paint)
    }
  }
  function update(){
    const blocked=vertical()
    if(window===top&&document.body){
      if(blocked&&!window.go2PortraitMenu&&(!shell||window.Go2CloudGate?.ready))rotate()
      else if(notice?.open){cancelAnimationFrame(frame);notice.close()}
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
