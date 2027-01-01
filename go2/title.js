// The title screen can show, play its theme and open settings without building the island.
const KordaTitle=(()=>{
  function winterTrip(url){
    if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>winterTrip(url));return}
    window.go2Journey?.sound(true)
    const target=new URL(url,location.href)
    if(window.go2Journey?.navigate?.(window,target.href))return
    // A fragment-only assignment never rebuilds the winter simulation. In
    // particular, loading the very checkpoint on which we are paused would
    // leave the slots menu open indefinitely.
    if(target.origin===location.origin&&target.pathname===location.pathname&&target.search===location.search){
      history.replaceState(history.state,'',target.pathname+target.search+target.hash)
      location.reload()
    }else location.assign(target.href)
  }
  const winter=location.pathname.endsWith('/winter.html')
  document.body.insertAdjacentHTML('beforeend',`<main id="titleScene" aria-label="Главное меню" hidden>
 <canvas id="reel" aria-hidden="true"></canvas>
 <div id="opening" hidden aria-label="BLUE GAMES PRESENTS · вступительный ролик">
  <button id="unlockReel" class="palmScreen" hidden aria-label="Нажмите для старта"><span>Нажмите для старта</span></button>
  <div id="introStatus" role="status" hidden></div>
  <div id="introFailure" hidden>
   <button id="introRetry">Повторить заставку</button>
   <button id="introExit">В меню</button>
  </div>
 </div>
 <button id="replay" aria-label="Повторить заставку" title="Повторить заставку"><svg viewBox="0 0 16 16"><path d="M5 1h7v1h2v2h1v2h1v5h-1v2h-2v1h-2v1H6v-1H4v-2H3v-2h2v1h1v1h2v1h3v-1h1v-1h1V9h1V6h-1V5h-1V4h-1V3H6v1H5v1h3v2H1V1h2v2h1V2h1Z"/></svg></button>
 <button id="menuSound" aria-label="Музыка"><svg viewBox="0 0 16 16"><path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1Z"/><path class="loud" d="M10 5h1v1h1v4h-1v1h-1V9h1V7h-1zM12 3h1v1h1v2h1v4h-1v2h-1v1h-1v-2h1V5h-1z"/><path class="quiet" d="M10 6h1v1h2V6h1v2h-1v1h1v2h-1v-1h-2v1h-1V9h1V8h-1z"/></svg></button>
 <span id="titleTime" hidden></span>
 <output id="titleModeTag" hidden></output>
 <div class="titleLockup">
  <h1 aria-label="KNOPIK GO 2"><svg id="brand" viewBox="0 0 262 52"></svg></h1>
  <div id="titleActions">
   <button id="gameStart" class="sun"><svg viewBox="0 0 16 16"><path d="M3 1h2v1h2v1h2v2h2v1h2v1h2v2h-2v1h-2v1H9v2H7v1H5v1H3Z"/></svg>ИГРАТЬ</button>
   <button id="saveSlot" aria-live="polite" hidden><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1 1h12l2 2v12H1ZM4 1v5h7V1H9v3H7V1ZM4 9v5h8V9Z"/></svg>СОХРАНИТЬ</button>
   <button id="titleLoad"><svg viewBox="0 0 16 16"><path d="M0 3h7v2h8v2H3v2H2v4H0ZM4 8h12l-2 6H2Z"/></svg>ЗАГРУЗИТЬ</button>
   <button id="titleOptions"><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2ZM6 5v1H5v4h1v1h4v-1h1V6h-1V5z"/></svg>НАСТРОЙКИ</button>
   <button id="titleBook"><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1 1h5v1h4V1h5v12h-5v1H6v-1H1ZM3 3v8h3v1h1V4H6V3ZM9 4v8h1v-1h3V3h-3v1Z"/></svg>КОЛЛЕКЦИИ</button>
   <button id="titleGallery"><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1 2h14v12H1ZM3 4v8h10V4ZM4 10l3-4 3 3 2-1v3H4ZM10 5h2v2h-2Z"/></svg>ФОТОРЕЖИМ</button>
   <button id="titleExit"><svg viewBox="0 0 16 16"><path d="M1 1h9v3H8V3H3v10h5v-1h2v3H1Zm5 6h6V4h1v1h1v1h1v1h1v2h-1v1h-1v1h-1v1h-1V9H6Z"/></svg>ВЫЙТИ</button>
  </div>
  <div id="slots" hidden><button id="newGame">НОВАЯ ИГРА</button><button id="auto"></button><button id="manual"></button><button id="previous" hidden></button><button id="loadBack" class="sun">Назад</button></div>
  <div id="preferences" hidden>
   <button id="titleMusic"></button><button id="titleGraphics"></button>
   <button id="titleFly">Свободная камера</button><button onclick="location.assign('./winter.html')">Зимний пролог</button><button id="titleBack" class="sun">Назад</button>
  </div>
  <div id="launching" role="status" hidden>Загружаем остров<span>…</span></div>
 </div>
</main>`)
  const by=id=>document.getElementById(id)
  const title=by('titleScene'),game=by('gameStart'),opening=by('opening'),unlock=by('unlockReel')
  // Use one media element so the gesture that starts the film also unlocks the theme on iOS.
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}}
  let launch=!winter&&!location.hash&&(new URLSearchParams(location.search).get('launch')==='blue'||get('go2.freshStart')==='1')
  const theme=new Audio()
  theme.preload='auto'
  const introTrack='./audio/blue-intro.mp3?v=classic-f6f7714'
  const menuTrack='./audio/title.mp3?v=afterdark1'
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let film=false,view,frame=0,last=0,clock=0,revision=0
  const identTime=3,filmTime=identTime+12
  let scene,drawScene,faulted=false,recovering=false,cutSeeked=false
  let preparing=false,audioReady=false,started=false,automatic=false,prepareTimer
  let stallAge=0,lastMedia=0,audioAttempts=0,audioAbort,audioUrl
  const status=by('introStatus'),failure=by('introFailure')
  const message=text=>{if(status.textContent!==text)status.textContent=text;if(status.hidden!==!text)status.hidden=!text}
  let page='titleActions',selected=game,bookOpen=false,introCompleted=false,newGamePending=false
  const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
  let mode=KordaPro.read(),start,returnToGame
  let active=!winter&&!location.hash,loading=false
  const enabled=()=>by('music').getAttribute('aria-pressed')==='true'
  const sync=()=>{
    by('menuSound').setAttribute('aria-pressed',String(enabled()&&!theme.paused))
    by('menuSound').setAttribute('aria-label',theme.paused?'Включить музыку':'Выключить музыку')
    by('titleMusic').textContent=by('music').textContent
    by('titleGraphics').textContent='Графика · '+KordaPro.labels[mode]
  }
  const hidden=()=>window.go2CloudPaused||document.hidden||(film&&window.go2Portrait)
  let themeBus=null,volumeRoute=null
  function themeLevel(){
    return Campaign.masterLevel*(film ? .79*Campaign.introLevel : .57*Campaign.musicLevel)
  }
  // Phones keep the hardware volume and ignore audio.volume. A gain on the
  // same document is the only control that actually reaches the speaker.
  function openThemeBus(){
    if(themeBus)return themeBus
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return null
    try{
      const ctx=new Context(),gain=ctx.createGain()
      gain.gain.value=themeLevel()
      ctx.createMediaElementSource(theme).connect(gain).connect(ctx.destination)
      themeBus={ctx,gain}
      return themeBus
    }catch(error){
      console.warn('GO 2 menu volume',error)
      return null
    }
  }
  function armTheme(){
    if(volumeRoute==='bus'&&!themeBus)openThemeBus()
    if(themeBus&&themeBus.ctx.state==='suspended')themeBus.ctx.resume().catch(()=>{})
  }
  function setVolume(){
    const level=themeLevel()
    if(volumeRoute===null){
      const probe=level>0.5?0.2:0.8
      theme.volume=probe
      volumeRoute=Math.abs(theme.volume-probe)<0.001?'element':'bus'
    }
    if(volumeRoute==='bus'){
      const bus=openThemeBus()
      if(bus){
        const now=bus.ctx.currentTime
        bus.gain.gain.cancelScheduledValues(now)
        bus.gain.gain.setValueAtTime(level,now)
        if(bus.ctx.state==='suspended')bus.ctx.resume().catch(()=>{})
      }
    }
    theme.volume=level
  }
  addEventListener('go2volume',setVolume)
  function play(){
    armTheme()
    if(active&&!film&&!hidden()&&enabled())theme.play().catch(sync)
    else theme.pause()
    sync()
  }
  theme.onplaying=theme.onpause=sync
  function visibility(){
    if(!active)return
    if(hidden()){revision++;theme.pause();cancelAnimationFrame(frame)}
    else{
      if(film){if(!faulted&&!recovering&&!preparing){if(started||automatic)playFilm();else showGesture()}}
      else play()
      animate()
    }
  }
  document.addEventListener('visibilitychange',visibility)
  addEventListener('go2orientation',visibility)
  addEventListener('go2cloudpause',visibility)
  by('menuSound').onclick=()=>{
    if(!theme.paused||!enabled())by('music').click()
    play()
  }
  by('titleMusic').onclick=()=>{by('music').click();play()}
  by('titleGraphics').onclick=()=>by('titleGraphics').setProfile(KordaPro.next(mode))
  by('titleGraphics').setProfile=profile=>{
    mode=profile
    if(returnToGame)by('southGraphics').setProfile(mode)
    write('go2-south-graphics',mode);sync()
  }
  // Prepare the actual 960x540 artwork, shaders, first rendered frame and
  // complete small soundtrack before starting either part of the opening.
  // Downloads, image decode and GL compilation must never consume film time.
  function releaseScene(){
    const oldScene=scene
    scene=drawScene=null
    if(!oldScene)return
    oldScene.onload=oldScene.onerror=null
    try{oldScene.contentWindow?.release?.()}catch(error){console.warn('GO 2 intro cleanup',error)}
    oldScene.remove()
  }
  function releaseAudio(){
    audioAbort?.abort();audioAbort=null
    if(audioUrl){URL.revokeObjectURL(audioUrl);audioUrl=null}
    audioReady=false
  }
  function clearPreparation(){clearTimeout(prepareTimer);prepareTimer=null}
  function failIntro(text){
    if(!film||faulted)return
    revision++;faulted=true;recovering=preparing=started=false
    clearPreparation()
    theme.onended=theme.onerror=null;theme.pause();theme.removeAttribute('src');theme.load()
    cancelAnimationFrame(frame);releaseAudio();releaseScene()
    // This is a separate failure screen, not an overlay on the film. Retry
    // starts from the original first frame and never records a viewing.
    title.classList.add('reel-faulted','waiting-reel')
    unlock.hidden=true;failure.hidden=false;message(text)
    by('introRetry').focus({preventScroll:true})
  }
  function showGesture(){
    // Browser autoplay rules can discard the launcher gesture on navigation.
    title.classList.remove('waiting-reel')
    unlock.hidden=false
  }
  function prepared(){
    if(!film||faulted||!preparing||!drawScene||!audioReady)return
    clearPreparation();preparing=false
    if(hidden())return
    if(automatic)playFilm()
    else showGesture()
    animate()
  }
  async function prepareAudio(){
    const controller=new AbortController()
    audioAbort=controller
    const timeout=setTimeout(()=>controller.abort(),30000)
    try{
      // The authorized game track is only 348 KB. A complete Blob avoids
      // stalls on HTTP range streams, including offline/browser caches.
      const res=await fetch(introTrack,{signal:controller.signal,cache:'force-cache'})
      if(!res.ok)throw Error('audio HTTP '+res.status)
      const blob=await res.blob()
      if(!blob.size)throw Error('empty audio')
      if(audioAbort!==controller||!film||faulted)return
      audioUrl=URL.createObjectURL(blob)
      theme.src=audioUrl
      audioAbort=null;audioReady=true
      prepared()
    }catch(error){
      if(audioAbort===controller&&film&&!faulted){
        console.warn('GO 2 intro audio preload',error)
        failIntro('Не удалось подготовить звук заставки. Повторите загрузку или вернитесь в меню.')
      }
    }finally{clearTimeout(timeout)}
  }
  function recoverAudio(reason){
    if(!film||faulted||recovering)return
    if(audioAttempts++){
      failIntro('Звук заставки недоступен. Повторите загрузку или вернитесь в меню.')
      return
    }
    console.warn('GO 2 intro audio stalled:',reason)
    // The full bytes are already local. Restart the entire film once on
    // a genuine media-engine failure, not a shortened timeline.
    revision++;recovering=true;started=false;unlock.hidden=true;theme.pause()
    title.classList.add('waiting-reel')
    try{
      theme.load()
      clock=lastMedia=stallAge=0;cutSeeked=false
      if(scene)scene.hidden=true
      recovering=false
      if(!hidden())playFilm()
      animate()
    }catch(error){recovering=false;failIntro('Не удалось восстановить звук заставки. Повторите загрузку.')}
  }
  function playFilm(){
    if(!film||faulted||recovering||preparing||!drawScene||!audioReady)return
    const id=++revision
    started=true
    lastMedia=theme.currentTime;stallAge=0
    if(theme.error)theme.load()
    unlock.hidden=true
    armTheme()
    // The preflight wait has no film images, labels or progress overlay.
    // The first actual moving frame removes this blackout.
    const playback=theme.play()
    playback.catch(error=>{
      if(id!==revision||!film||hidden()||recovering||faulted)return
      if(error.name==='NotAllowedError'||error.name==='AbortError'&&!theme.error){
        started=false;automatic=false
        showGesture()
        return
      }
      recoverAudio(error.name||'play failed')
    })
  }
  function prepareScene(){
    const element=document.createElement('iframe')
    element.id='introScene'
    element.tabIndex=-1
    element.setAttribute('aria-hidden','true')
    // CSS gives the staging frame its real dimensions, at opacity zero.
    // display:none can defer decoding or obscure GPU readiness on mobile.
    element.hidden=true
    scene=element
    element.onload=async()=>{
      try{
        const canvas=element.contentDocument?.querySelector('canvas')
        canvas?.addEventListener('webglcontextlost',()=>{
          if(scene===element&&film)failIntro('Графический контекст заставки потерян. Повторите загрузку.')
        },{once:true})
        const draw=await element.contentWindow.prepare()
        if(scene!==element||faulted)return
        drawScene=draw
        prepared()
      }catch(error){
        if(scene!==element||faulted)return
        console.warn('GO 2 intro',error)
        failIntro('Не удалось подготовить графику заставки. Повторите загрузку или вернитесь в меню.')
      }
    }
    element.onerror=()=>{if(scene===element)failIntro('Не удалось загрузить заставку. Повторите загрузку.')}
    element.src='./intro/index.html?v=qa-3fdcaac4fa50'
    opening.before(element)
  }
  function tick(now){
    if(!active||hidden()||bookOpen)return
    const dt=last?Math.max(0,now-last):0
    if((film&&unlock.hidden)||dt>=32||!last){
      last=now
      if(film){
        if(faulted)return
        if(preparing||recovering){/* black, no timeline and no labels */}
        else if(unlock.hidden&&started){
          const media=theme.currentTime
          if(Math.abs(media-lastMedia)>.014){lastMedia=media;stallAge=0}
          else stallAge+=dt
          if(stallAge>10000){
            recoverAudio('playback clock stopped');return requestNext()
          }
          clock=media
          if(clock>0)title.classList.remove('waiting-reel')
          if(clock<identTime){if(clock>0)view.opening(clock)}
          else if(scene.hidden){
            // Preserve the authored cut even when a first draw is late:
            // no resource hold at BLUE and no mid-collage start.
            if(!cutSeeked&&clock>identTime+.08){
              cutSeeked=true
              try{theme.currentTime=identTime;clock=identTime;lastMedia=identTime;stallAge=0;if(theme.paused)playFilm()}
              catch(error){recoverAudio('seek at collage')}
              return requestNext()
            }
            if(theme.seeking){return requestNext()}
            if(clock>identTime+.65){recoverAudio('collage seek did not settle');return requestNext()}
            scene.hidden=false
          }else if(clock>=filmTime){finish(true);return}
          else try{drawScene(clock-identTime)}catch(error){
            console.warn('GO 2 intro frame',error)
            failIntro('Не удалось отрисовать заставку. Повторите загрузку или вернитесь в меню.')
            return
          }
        }
      }else if(!title.classList.contains('palmScreen'))view.menu(reduce.matches||!Campaign.motion||window.go2Portrait?0:now/1000,now)
    }
    requestNext()
  }
  function requestNext(){frame=requestAnimationFrame(tick)}
  function animate(){
    cancelAnimationFrame(frame)
    if(bookOpen)return
    last=0
    view??=blueReel(by('reel'))
    view.resize(film)
    tick(performance.now())
  }
  function intro(replay=false){
    if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>{window.go2Journey?.titleState?.(window,true);intro(replay)});return}
    if(film&&!faulted)return
    title.classList.remove('palmScreen')
    revision++;film=true;faulted=recovering=cutSeeked=started=false
    preparing=true;automatic=replay;audioReady=false
    clock=stallAge=lastMedia=audioAttempts=0
    failure.hidden=true;message('')
    title.classList.remove('reel-faulted')
    title.classList.add('showReel','waiting-reel')
    unlock.hidden=true;opening.hidden=false
    theme.pause();theme.loop=false;setVolume()
    releaseAudio();releaseScene()
    // A real failure has bounded recovery, but a successful preflight
    // never paints a progress message on either authored film.
    prepareTimer=setTimeout(()=>{if(preparing)failIntro('Не удалось подготовить заставку. Повторите загрузку или вернитесь в меню.')},45000)
    theme.onerror=()=>{
      if(film&&theme.error&&started&&!hidden()&&!recovering&&!faulted)
        recoverAudio('media error '+theme.error.code)
    }
    theme.onended=()=>{
      if(film&&theme.ended&&theme.currentTime+.12<filmTime&&!recovering&&!faulted)
        recoverAudio('truncated audio')
    }
    prepareScene()
    prepareAudio()
    animate()
  }
  // An accepted New Game confirmation only stages a request. Generate
  // its one-time destructive token AFTER the mandatory film actually ends;
  // failure, exit or cancelling portrait rotation cannot clear any save.
  function takeNewGame(watched){
    const pending=newGamePending;newGamePending=false
    if(!watched||!pending)return null
    const target=Campaign.newGameRoute()
    if(!target)by('newGame').textContent='Не удалось подтвердить новую игру'
    return target
  }
  function finish(watched){
    if(!film||!watched&&!faulted)return
    // Only the actual full media clock can record viewing. Fault recovery
    // may return to menu, but Play must retry the mandatory opening.
    if(watched){introCompleted=true;try{localStorage.setItem('go2.ident.v5.seen','1');localStorage.removeItem('go2.freshStart')}catch{}}
    revision++;film=false;faulted=recovering=preparing=started=false
    clearPreparation();releaseScene()
    theme.onended=theme.onerror=null;theme.pause();releaseAudio()
    const newTarget=takeNewGame(watched)
    if(newTarget){
      opening.hidden=true;title.classList.add('leaving-reel');title.inert=true
      cancelAnimationFrame(frame);winterTrip(newTarget);return
    }
    if(launch&&watched){
      opening.hidden=true
      title.classList.add("leaving-reel")
      launch=false
      title.inert=true
      cancelAnimationFrame(frame)
      startCampaign()
      return
    }
    launch=false
    message('');failure.hidden=true;opening.hidden=true;title.classList.remove('showReel','waiting-reel','reel-faulted')
    theme.src=menuTrack;theme.loop=true;setVolume()
    options('titleActions')
    animate();play()
  }
  opening.onclick=()=>{if(!unlock.hidden&&!hidden()&&!faulted)playFilm()}
  by('introRetry').onclick=e=>{e.stopPropagation();if(faulted)intro(true)}
  by('introExit').onclick=e=>{e.stopPropagation();if(faulted)finish(false)}
  by('replay').onclick=()=>intro(true)
  addEventListener('resize',()=>{if(active&&view)animate()})
  title.addEventListener('pointermove',e=>{
    if(!film&&!reduce.matches)view?.pointer(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)
  })
  function highlight(button){
    if(!button||button.disabled||!button.closest('.titleLockup'))return
    selected.classList.remove('selected')
    selected=button
    selected.classList.add('selected')
    if(page==='titleActions')view?.select(({gameStart:0,saveSlot:1,titleLoad:1,titleOptions:2,titleExit:3})[button.id]??0)
  }
  for(const name of ['pointerover','focusin'])title.addEventListener(name,e=>highlight(e.target.closest('button')))

  by('brand').innerHTML=Campaign.brand()
  const keys=['go2.rescue.1','go2.delivery.2','go2.journal.1']
  function save(slot,data){
    try{
      const payload={...data,schema:2,arsenal:Arsenal.state,date:Date.now(),state:keys.map(get),storyJournal:get('go2.storyjournal.1')}
      if(!Campaign.validateSlot(payload))return false
      localStorage.setItem('go2.save.'+slot,JSON.stringify(payload));return !globalThis.Go2Storage||Go2Storage.canWrite
    }catch{return false}
  }
  function read(slot){
    try{
      if(slot==='auto'&&Campaign.winterAuto())return Campaign.winterAuto()
      const data=JSON.parse(get('go2.save.'+slot))
      if(Campaign.validateSlot(data))return data
    }catch{}
  }
  function showTime(){
    const label=by('titleTime')
    const ms=window.parent.go2PlayedMs?.()
    label.hidden=!Number.isFinite(ms)
    if(label.hidden)return
    const minutes=Math.floor(ms/60000)
    label.textContent='Наиграно · '+(minutes>=60?Math.floor(minutes/60)+' ч ':'')+
      (minutes===0&&ms>0?'< 1':minutes%60)+' мин'
  }
  setInterval(()=>{if(active&&!document.hidden)showTime()},2000)
  function options(next='titleActions',focus=true){
    title.classList.toggle('palmScreen',next==='slots')
    page=next
    showTime()
    for(const id of ['preferences','titleActions','slots'])by(id).hidden=page!==id
    const first=by(page).querySelector('button:not([hidden]):not(:disabled)')
    highlight(first)
    if(focus){first.focus({preventScroll:true});first.scrollIntoView({block:'nearest',inline:'nearest'})}
  }
  by('titleBook').onclick=()=>{
    if(bookOpen)return
    FieldBook.open()
    const book=by('fieldBook')
    if(!book?.open)return
    bookOpen=true
    // Keep the theme playing; don't repaint the island reel behind the book.
    cancelAnimationFrame(frame)
    book.addEventListener('close',()=>{
      bookOpen=false
      if(active&&!hidden())animate()
    },{once:true})
  }
  by('titleGallery').onclick=()=>KordaTitle.photo()
  by('titleOptions').onclick=()=>{sync();Campaign.settings(winter?'winter':returnToGame?'game':'title',()=>by('titleOptions').focus())}
  by('titleBack').onclick=by('loadBack').onclick=()=>options()
  by('titleExit').onclick=()=>{if(window.go2Journey?.exit)window.go2Journey.exit();else location.assign('../')}
  const saveButton=by('saveSlot')
  saveButton.onclick=async()=>{
    saveButton.disabled=true;title.classList.add('savingGame','palmScreen');saveButton.lastChild.textContent='Сохранение…';
    try{const ok=winter?Campaign.saveWinter():returnToGame?.();const result=ok?await Go2Storage.flush():null;saveButton.lastChild.textContent=result?.ok?'Сохранено в BLUE':'Не подтверждено сервером'}
    catch{saveButton.lastChild.textContent='Не подтверждено сервером'}finally{saveButton.disabled=false;title.classList.remove('savingGame');if(page!=='slots')title.classList.remove('palmScreen')}
  }
  function beginNewGame(){
    newGamePending=true;launch=false
    intro(true)
  }
  by('newGame').onclick=()=>{
    if(!confirm('Начать заново с зимнего пролога? Текущий прогресс и автосохранение будут заменены. Ручное сохранение останется.'))return
    if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(beginNewGame);return}
    beginNewGame()
  }
  by('titleLoad').onclick=()=>{
    for(const slot of ['auto','manual','previous']){
      const button=by(slot),data=read(slot)
      if(slot==='previous')button.hidden=!data
      button.disabled=!data
      button.textContent=slot==='auto'?'Автосохранение':slot==='previous'?'До выбора этапа':'Ручное сохранение'
      const note=document.createElement('small')
      note.textContent=data&&!data.date?data.place:data?data.place+' · '+new Date(data.date).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Пусто'
      button.append(note)
      button.onclick=()=>{
        if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>button.click());return}
        if(data.winter){winterTrip(Campaign.route('./winter.html'+(slot==='auto'?'':'?manual='+data.date+'&slot='+slot)+'#'+data.winter));return}
        if(winter){const url=Campaign.route('./#load-'+slot);if(!window.go2Journey?.navigate?.(window,url))location.assign(url);return}
        if(returnToGame){const url=Campaign.route('./#load-'+slot);if(!window.go2Journey?.navigate?.(window,url)){history.replaceState(null,'',url);location.reload()}return}
        enter(data)
      }
    }
    options('slots')
  }
  function show(resume){
    title.classList.remove("leaving-reel","showReel","waiting-reel","reel-faulted")
    returnToGame=resume;active=true;window.go2Journey?.titleState?.(window,!launch)
    const modeTag=by('titleModeTag'),playMode=globalThis.Go2Storage?.mode
    modeTag.hidden=!playMode||playMode==='campaign';modeTag.textContent=playMode==='creative'?'ТВОРЧЕСКИЙ РЕЖИМ':playMode==='replay'?'ПОВТОР ГЛАВЫ':''
    saveButton.hidden=!resume
    saveButton.lastChild.textContent='СОХРАНИТЬ'
    if(resume)mode=KordaPro.read()
    title.hidden=false;title.inert=false
    by('menuSound').hidden=by('titleActions').hidden=false
    by('launching').hidden=true
    document.body.classList.add('at-title')
    if(!winter)by('southBeachHud').inert=true
    if(launch&&!resume){intro(true);return}
    if(!resume&&!get('go2.ident.v5.seen')&&!window.go2Portrait){intro();return}
    if(!resume){options();theme.src=menuTrack;theme.loop=true;setVolume();animate();play();return}
    game.lastChild.textContent='ПРОДОЛЖИТЬ'
    options()
    theme.src=menuTrack;theme.loop=true;setVolume()
    animate();play()
  }
  function dismiss(){
    document.documentElement.classList.remove("blue-entry")
    title.classList.remove("leaving-reel","showReel","waiting-reel","reel-faulted")
    window.go2Journey?.titleState?.(window,false);title.hidden=true;if(!winter)by('southBeachHud').inert=false
    document.body.classList.remove('at-title')
    loading=false
  }
  function enter(mode){
    if(film||loading||!active)return
    if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>enter(mode));return}
    if(mode?.p&&!returnToGame){
      if(!Campaign.validateSlot(mode))return
      const oldArsenal=JSON.parse(JSON.stringify(Arsenal.state))
      const apply=()=>{
        keys.forEach((key,i)=>{const value=i===2&&globalThis.Go2Storage?Go2Storage.restoreJournal(mode.state[i]):mode.state[i];value===null?localStorage.removeItem(key):localStorage.setItem(key,value)})
        if(Object.hasOwn(mode,'storyJournal'))mode.storyJournal===null?localStorage.removeItem('go2.storyjournal.1'):localStorage.setItem('go2.storyjournal.1',mode.storyJournal)
        if(mode.arsenal)Arsenal.restore(mode.arsenal)
      }
      try{if(globalThis.Go2Storage)Go2Storage.transaction(apply,{allowVolatile:true});else apply()}
      catch(error){Arsenal.restore(oldArsenal);console.warn('GO2 could not restore save',error?.message||error);return}
      if(Object.hasOwn(mode,'storyJournal'))globalThis.StoryJournal?.reload?.()
    }
    window.go2Journey?.titleState?.(window,false);active=false;cancelAnimationFrame(frame);play();options('titleActions',false)
    if(returnToGame){
      dismiss()
      if(mode==='fly')by('southExit').click()
      else by(winter?'resume':'southResume').click()
      return
    }
    loading=true;title.inert=true
    by('titleActions').hidden=true;by('menuSound').hidden=true
    by('launching').hidden=false
    if(mode?.p)history.replaceState(null,'',Campaign.route('./'))
    window.goatBoot.watch()
    requestAnimationFrame(()=>requestAnimationFrame(()=>start(mode||'play')))
  }
  game.onclick=startCampaign
  function startCampaign(){
    if(film)return
    if(window.go2Portrait&&window.go2LandscapeAction){if(!returnToGame)window.go2Journey?.sound(!Campaign.destination().startsWith('#'));window.go2LandscapeAction(()=>game.click());return}
    if(returnToGame){enter(false);return}
    if(!winter&&!introCompleted&&!get('go2.ident.v5.seen')){launch=true;intro(true);return}
    const target=Campaign.destination()
    if(!target.startsWith('#')){winterTrip(Campaign.route(target));return}
    window.go2Journey?.sound(false)
    if(target==='#load-auto'){enter(read('auto'));return}
    history.replaceState(null,'',target)
    enter(false)
  }
  by('titleFly').onclick=()=>enter('fly')
  title.addEventListener('pointerdown',e=>{
    if(launch&&film){
      window.go2Journey?.sound(!Campaign.destination().startsWith('#'))
      if(!unlock.hidden&&!hidden())playFilm()
    }
    if(!film&&!e.target.closest('#menuSound,#titleMusic,#replay'))play()
  })
  document.addEventListener('keydown',e=>{
    if(!active||hidden()||document.getElementById('goSettings')||document.getElementById('fieldBook')||document.getElementById('storyJournal')||(typeof KordaPhotoGallery!=='undefined'&&KordaPhotoGallery.isOpen))return
    e.stopImmediatePropagation()
    const activate=e.code==='Space'||e.code==='Enter'
    if(film){
      if(activate||e.code==='Escape')e.preventDefault()
      // An initial activation can unlock audio, but during the actual
      // film no key or pointer action changes its route or timeline.
      if(activate&&!e.repeat){
        if(faulted&&failure.contains(document.activeElement))document.activeElement.click()
        else if(!unlock.hidden)playFilm()
      }
      return
    }
    if(e.code==='Escape'){e.preventDefault();if(!e.repeat){if(returnToGame&&page==='titleActions')enter(false);else options()}return}
    if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      e.preventDefault()
      const items=[...by(page).querySelectorAll('button:not([hidden]):not(:disabled)')]
      const focused=items.includes(document.activeElement)?document.activeElement:selected
      const i=items.indexOf(focused)+(e.code==='ArrowDown'?1:-1)
      const next=items[(i+items.length)%items.length]
      next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',inline:'nearest'})
    }
    if(activate&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)selected.click()}
    if(!activate)play()
  },true)
  return {mount(fn){
     start=fn
     const slot=location.hash.match(/^#load-(auto|manual|previous)$/)?.[1]
     if(slot){active=true;const data=read(slot);if(data)enter(data);else{history.replaceState(null,'',Campaign.route('./'));show()}}
     else if(active)show()
     else fn(false)
    },show,save,
    photo(){
      if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>KordaTitle.photo());return}
      if(!returnToGame){
        const destination=Campaign.destination()
        if(!destination.startsWith('#')){
          // Never boot the island renderer (which marks the island campaign)
          // when the current player or a first-time player is still in winter.
          const target=new URL(Campaign.route(destination),location.href)
          target.searchParams.set('go2.photo','1');location.assign(target.href);return
        }
        const data=read('auto');enter(data?.p?{...data,photo:true}:'photo');return
      }
      enter(false)
      if(winter)by('cam').click()
      else document.dispatchEvent(new Event('go2photo'))
    },
    leaveSettings(){if(active&&returnToGame){active=false;cancelAnimationFrame(frame);play();dismiss()}},
    get active(){return active},
    ready(){if(loading)dismiss();if(document.body.classList.contains('walking'))write('go2.started','1')}}
})()
