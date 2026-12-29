// The shell waits for the real landscape viewport before loading either world.
;(()=>{
  const shell=location.pathname.endsWith('/landscape.html')
  const vertical=()=>innerWidth<innerHeight
  if(window===top&&!shell&&(vertical()||matchMedia('(pointer:coarse)').matches||
      navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<900)){
    const url=new URL('./landscape.html',location.href)
    url.searchParams.set('page',location.pathname.endsWith('/winter.html')?'winter':'island')
    url.searchParams.set('query',location.search)
    url.hash=location.hash
    window.stop()
    location.replace(url)
    return
  }
  let notice
  function rotate(){
    if(!notice){
      notice=document.createElement('dialog')
      notice.id='turnDevice'
      notice.setAttribute('aria-labelledby','turnPrompt')
      notice.oncancel=e=>e.preventDefault()
      notice.innerHTML=`<style>
        @font-face{font-family:Turn;src:url(./turn.woff2)}
        #turnDevice{margin:0;padding:0;border:0;max-width:none;max-height:none;width:100%;height:100%;
          background:radial-gradient(ellipse at center,#402956,#211731 74%);color:#fff1ca;text-align:center;
          font:clamp(25px,8vw,48px)/1 Turn,monospace;text-shadow:0 4px #171126;outline:0}
        #turnDevice[open]{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1em}
        #turnDevice::backdrop{background:#211731}
        #turnDevice svg{width:4.5em;fill:#ffd137;filter:drop-shadow(0 5px #171126)}
        #turnDevice g{transform-origin:32px 32px;transform:rotate(-90deg)}
        @media(prefers-reduced-motion:no-preference){
          #turnDevice g{animation:turnPhone 2.8s ease-in-out infinite}
          @keyframes turnPhone{0%,15%{transform:none}55%,88%{transform:rotate(-90deg)}88%{opacity:1}95%{opacity:0}100%{opacity:0;transform:none}}
        }
      </style>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M56 22h-4v-6h-4v-4h-6V8h-4l6-6h-6l-9 8 9 8h6l-6-6h3v4h5v4h3v5h7Z"/>
        <g><path fill="#fff1ca" fill-rule="evenodd" d="M22 14h20v2h2v32h-2v2H22v-2h-2V16h2Zm2 4v24h16V18Z"/>
        <path fill="#402956" d="M30 44h4v3h-4Z"/><path d="M26 38v-4h4v-4h4v3h4v5Z"/></g>
      </svg><div id="turnPrompt">Поверните устройство</div>`
      document.body.append(notice)
    }
    if(!notice.open)notice.showModal()
  }
  function update(){
    const blocked=vertical()
    if(window===top&&document.body){
      if(blocked)rotate()
      else notice?.close()
    }
    if(window.go2Portrait===blocked)return
    window.go2Portrait=blocked
    dispatchEvent(new Event('go2orientation'))
  }
  addEventListener('resize',update)
  addEventListener('pageshow',update)
  document.addEventListener('DOMContentLoaded',update)
  update()
})()
