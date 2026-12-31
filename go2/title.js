// The title screen can show, play its theme and open settings without building the island.
const KordaTitle=(()=>{
  function winterTrip(url){
    if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>winterTrip(url));return}
    window.go2Journey?.sound(true)
    const target=new URL(url,location.href)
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
  <button id="unlockReel" hidden>Нажмите, чтобы продолжить</button>
  <button id="skipReel" hidden title="Удерживайте 0,7 с или нажмите Enter">Пропустить <span aria-hidden="true">›</span></button>
  <div id="introStatus" role="status" hidden></div>
  <div id="introFailure" hidden>
   <button id="introRetry">Повторить заставку</button>
   <button id="introExit">В меню</button>
  </div>
 </div>
 <button id="replay" aria-label="Повторить заставку" title="Повторить заставку"><svg viewBox="0 0 16 16"><path d="M5 1h7v1h2v2h1v2h1v5h-1v2h-2v1h-2v1H6v-1H4v-2H3v-2h2v1h1v1h2v1h3v-1h1v-1h1V9h1V6h-1V5h-1V4h-1V3H6v1H5v1h3v2H1V1h2v2h1V2h1Z"/></svg></button>
 <button id="menuSound" aria-label="Музыка"><svg viewBox="0 0 16 16"><path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1Z"/><path class="loud" d="M10 5h1v1h1v4h-1v1h-1V9h1V7h-1zM12 3h1v1h1v2h1v4h-1v2h-1v1h-1v-2h1V5h-1z"/><path class="quiet" d="M10 6h1v1h2V6h1v2h-1v1h1v2h-1v-1h-2v1h-1V9h1V8h-1z"/></svg></button>
 <output id="titleModeTag" hidden></output>
 <div class="titleLockup">
  <h1 aria-label="KNOPIK GO 2"><svg id="brand" viewBox="0 0 262 52"></svg></h1>
  <div id="titleActions">
   <button id="gameStart" class="sun"><svg viewBox="0 0 16 16"><path d="M3 1h2v1h2v1h2v2h2v1h2v1h2v2h-2v1h-2v1H9v2H7v1H5v1H3Z"/></svg>ИГРАТЬ</button>
   <button id="saveSlot" aria-live="polite" hidden><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1 1h12l2 2v12H1ZM4 1v5h7V1H9v3H7V1ZM4 9v5h8V9Z"/></svg>СОХРАНИТЬ</button>
   <button id="titleLoad"><svg viewBox="0 0 16 16"><path d="M0 3h7v2h8v2H3v2H2v4H0ZM4 8h12l-2 6H2Z"/></svg>ЗАГРУЗИТЬ</button>
   <button id="titleOptions"><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M6 0h4v2h2V1h2v1h1v2h-1v2h2v4h-2v2h1v2h-1v1h-2v-1h-2v2H6v-2H4v1H2v-1H1v-2h1v-2H0V6h2V4H1V2h1V1h2v1h2ZM6 5v1H5v4h1v1h4v-1h1V6h-1V5z"/></svg>НАСТРОЙКИ</button>
   <button id="titleBook"><svg viewBox="0 0 16 16"><path fill-rule="evenodd" d="M1 1h5v1h4V1h5v12h-5v1H6v-1H1ZM3 3v8h3v1h1V4H6V3ZM9 4v8h1v-1h3V3h-3v1Z"/></svg>КОЛЛЕКЦИИ</button>
   <button id="titleJournal"><svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="M2 1h12v14H2ZM5 4v2h6V4ZM5 8v2h6V8ZM5 12v1h4v-1Z"/></svg>ДНЕВНИК</button>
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
  const title=by('titleScene'),game=by('gameStart'),opening=by('opening'),unlock=by('unlockReel'),skip=by('skipReel')
  // Use one media element so the gesture that starts the film also unlocks the theme on iOS.
  let launch=!winter&&!location.hash&&new URLSearchParams(location.search).get('launch')==='blue'
  let silentClock=false
  const theme=new Audio()
  theme.preload='auto'
  const introTrack='./audio/blue-intro.mp3?v=classic-f6f7714'
  const menuTrack='./audio/title.mp3?v=afterdark1'
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let film=false,view,frame=0,last=0,clock=0,revision=0
  const identTime=3,filmTime=identTime+12
  let scene,drawScene,hold=false,faulted=false,recovering=false,cutSeeked=false
  let sceneWait=0,stallAge=0,lastMedia=0,audioAttempts=0,audioAbort,audioUrl,skipTimer,holdSkip,skipPointer=null,skipStarted=false
  const status=by('introStatus'),failure=by('introFailure')
  const message=text=>{if(status.textContent!==text)status.textContent=text;if(status.hidden!==!text)status.hidden=!text}
  let page='titleActions',selected=game,bookOpen=false
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}}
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
  const hidden=()=>document.hidden||(film&&window.go2Portrait)
  function setVolume(){
    theme.volume=Campaign.masterLevel*(film ? .79*Campaign.introLevel : .57*Campaign.musicLevel)
  }
  addEventListener('go2volume',setVolume)
  function play(){
    if(active&&!film&&!hidden()&&enabled())theme.play().catch(sync)
    else theme.pause()
    sync()
  }
  theme.onplaying=theme.onpause=sync
  function visibility(){
    if(!active)return
    if(hidden()){revision++;theme.pause();cancelAnimationFrame(frame)}
    else{
      if(film){if(unlock.hidden&&!faulted&&!recovering&&!hold)playFilm()}
      else play()
      animate()
    }
  }
  document.addEventListener('visibilitychange',visibility)
  addEventListener('go2orientation',visibility)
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
  // A media element may stay in HAVE_CURRENT_DATA forever without raising
  // an error (the HTTP stream or decoder stopped after the opening frames).
  // Do not advance the mandatory visual reel from wall time in this state.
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
  }
  function failIntro(text){
    if(!film||faulted)return
    revision++;faulted=true;recovering=hold=false
    theme.onended=theme.onerror=null;theme.pause();theme.removeAttribute('src');theme.load()
    cancelAnimationFrame(frame);releaseAudio();releaseScene()
    clearSkip();unlock.hidden=true;failure.hidden=false
    message(text)
    view?.opening(2.45)
    by('introRetry').focus({preventScroll:true})
  }
  async function recoverAudio(reason){
    if(!film||faulted||recovering)return
    if(audioAttempts++){
      failIntro('Звук заставки недоступен. Повторите загрузку или вернитесь в меню.')
      return
    }
    console.warn('GO 2 intro audio stalled:',reason)
    revision++;recovering=true;hold=false;unlock.hidden=true;theme.pause()
    message('Восстанавливаем звук заставки…')
    const controller=new AbortController()
    audioAbort=controller
    const timeout=setTimeout(()=>controller.abort(),12000)
    try{
      // The sound is only 348 KB. Download a complete copy instead of
      // trusting the stalled media/range stream or moving the timeline.
      const res=await fetch(introTrack,{signal:controller.signal,cache:'reload'})
      if(!res.ok)throw Error('audio HTTP '+res.status)
      const blob=await res.blob()
      if(!blob.size)throw Error('empty audio')
      if(audioAbort!==controller||!film||faulted)return
      audioUrl=URL.createObjectURL(blob)
      theme.src=audioUrl
      audioAbort=null
      clock=lastMedia=stallAge=0;cutSeeked=false
      if(scene)scene.hidden=true
      recovering=false;message('')
      if(!hidden())playFilm()
      animate()
    }catch(error){
      if(audioAbort===controller&&film&&!faulted){
        console.warn('GO 2 intro audio recovery',error)
        failIntro('Не удалось восстановить звук заставки. Повторите загрузку или вернитесь в меню.')
      }
    }finally{clearTimeout(timeout)}
  }
  // Start synchronously inside the gesture, also on iOS. A slow cold
  // response is not a failure until the bounded stall watchdog expires.
  function playFilm(){
    if(!film||faulted||recovering)return
    const id=++revision
    if(!launch)allowSkip()
    lastMedia=theme.currentTime;stallAge=0
    if(theme.error)theme.load()
    if(silentClock)theme.currentTime=clock
    const playback=theme.play()
    if(silentClock)playback.then(()=>{if(id===revision)silentClock=false},()=>{})
    unlock.hidden=true
    message('')
    playback.catch(error=>{
      if(id!==revision||!film||hidden()||hold||recovering||faulted)return
      if(error.name==='NotAllowedError'||error.name==='AbortError'&&!theme.error){
        // iOS may discard the launcher gesture on navigation. Keep both
        // films running and join their soundtrack on the first real touch.
        if(launch){silentClock=true;return}
        unlock.hidden=false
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
        if(hold){
          hold=false;clock=identTime
          if(!recovering){
            try{cutSeeked=true;theme.currentTime=identTime}catch(error){recoverAudio('seek after loading');return}
            if(!hidden())playFilm()
          }
        }
      }catch(error){
        if(scene!==element||faulted)return
        console.warn('GO 2 intro',error)
        failIntro('Не удалось загрузить графику заставки. Повторите загрузку или вернитесь в меню.')
      }
    }
    element.onerror=()=>{if(scene===element)failIntro('Не удалось загрузить заставку. Повторите загрузку.')}
    element.src='./intro/index.html?v=classic-f6f7714'
    opening.before(element)
  }
  function tick(now){
    if(!active||hidden()||bookOpen)return
    const dt=last?Math.max(0,now-last):0
    if(dt>=(film&&unlock.hidden?15:32)||!last){
      last=now
      if(film){
        if(faulted){view.opening(2.45);return}
        if(!drawScene){
          sceneWait+=dt
          if(sceneWait>45000){failIntro('Графика заставки не загрузилась. Повторите загрузку или вернитесь в меню.');return}
        }
        if(recovering){if(clock<identTime)view.opening(clock)}
        else if(!unlock.hidden)view.horizon(now/1000)
        else if(hold)view.opening(2.45)
        else{
          const media=silentClock?clock+dt/1000:theme.currentTime
          if(Math.abs(media-lastMedia)>.014){lastMedia=media;stallAge=0;message('')}
          else stallAge+=dt
          if(stallAge>10000){
            recoverAudio('playback clock stopped');return requestNext()
          }
          if(stallAge>1500)message('Буферизация заставки…')
          clock=silentClock&&scene?.hidden?Math.min(media,identTime):media
          if(clock===0)view.horizon(now/1000)
          else if(clock<identTime)view.opening(clock)
          else if(!drawScene){
            // Preserve the cut: pause at BLUE and wait for actual textures.
            hold=true;clock=identTime
            theme.pause()
            message('Загружаем графику заставки…')
            view.opening(2.45)
          }else if(scene.hidden){
            // Even if shader compilation consumed wall time, the collage
            // must begin with its original first frame, not jump ahead.
            if(!silentClock&&!cutSeeked&&clock>identTime+.08){
              cutSeeked=true
              try{theme.currentTime=identTime;clock=identTime;lastMedia=identTime;stallAge=0;if(theme.paused)playFilm()}
              catch(error){recoverAudio('seek at collage')}
              return requestNext()
            }
            // Some Chromium media engines report zero or remain seeking
            // while resetting the clock. Keep BLUE visible until the seek
            // really settles, never expose a static collage during it.
            if(!silentClock&&theme.seeking){view.opening(2.45);return requestNext()}
            if(clock>identTime+.65){recoverAudio('collage seek did not settle');return requestNext()}
            scene.hidden=false
          }else if(clock>=filmTime){finish(true);return}
          else try{drawScene(clock-identTime)}catch(error){
            console.warn('GO 2 intro frame',error)
            failIntro('Не удалось отрисовать заставку. Повторите загрузку или вернитесь в меню.')
            return
          }
        }
      }else view.menu(reduce.matches||!Campaign.motion||window.go2Portrait?0:now/1000,now)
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
  function clearSkip(){clearTimeout(skipTimer);clearTimeout(holdSkip);skipTimer=holdSkip=null;skipPointer=null;skipStarted=false;skip.hidden=true;skip.classList.remove('holding')}
  function allowSkip(){
    if(skipStarted)return
    skipStarted=true;skipTimer=setTimeout(()=>{if(film&&!faulted)skip.hidden=false},3000)
  }
  function skipFilm(){if(film&&!skip.hidden&&!faulted)finish(false,true)}
  skip.onpointerdown=e=>{if(e.button!==0||skip.hidden)return;e.stopPropagation();skipPointer=e.pointerId;skip.setPointerCapture?.(e.pointerId);skip.classList.add('holding');holdSkip=setTimeout(skipFilm,700)}
  function endSkip(e){if(skipPointer!==e.pointerId)return;clearTimeout(holdSkip);holdSkip=null;skipPointer=null;skip.classList.remove('holding')}
  skip.onpointerup=skip.onpointercancel=skip.onlostpointercapture=endSkip
  skip.onclick=e=>{e.stopPropagation();if(e.detail===0)skipFilm()}
  function intro(replay=false){
    if(window.go2Portrait&&window.go2LandscapeAction){window.go2LandscapeAction(()=>{window.go2Journey?.titleState?.(window,true);intro(replay)});return}
    if(film&&!faulted)return
    silentClock=false;clearSkip();film=true;faulted=recovering=hold=cutSeeked=false
    clock=sceneWait=stallAge=lastMedia=audioAttempts=0
    failure.hidden=true;message('')
    title.classList.add('showReel')
    unlock.hidden=replay;opening.hidden=false
    theme.pause();theme.loop=false;setVolume()
    theme.src=introTrack
    prepareScene()
    theme.onerror=()=>{
      if(film&&theme.error&&unlock.hidden&&!hidden()&&!recovering&&!faulted)
        recoverAudio('media error '+theme.error.code)
    }
    theme.onended=()=>{
      if(film&&theme.ended&&theme.currentTime+.12<filmTime&&!recovering&&!faulted)
        recoverAudio('truncated audio')
    }
    if(replay&&!hidden())playFilm()
    animate()
  }
  function finish(watched,skipped=false){
    if(!film)return
    // A genuine load/render error exposes recovery; it never records a
    // successful viewing. The next fresh entry still requires the reel.
    if(watched)try{localStorage.setItem('go2.ident.v5.seen','1')}catch{}
    // Skipped is not a false claim of watching. A genuine fault still does not mark either.
    if(skipped)write('go2.ident.v5.dismissed','1')
    clearSkip();revision++;film=false;faulted=recovering=hold=false
    releaseAudio();releaseScene()
    theme.onended=theme.onerror=null;theme.pause()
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
    message('');failure.hidden=true;opening.hidden=true;title.classList.remove('showReel')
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
  function options(next='titleActions',focus=true){
    page=next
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
  by('titleJournal').onclick=()=>{
    if(bookOpen||!StoryJournal.open())return
    bookOpen=true;cancelAnimationFrame(frame)
    by('storyJournal').addEventListener('close',()=>{bookOpen=false;if(active&&!hidden())animate()},{once:true})
  }
  by('titleGallery').onclick=()=>KordaTitle.photo()
  by('titleOptions').onclick=()=>{sync();Campaign.settings(winter?'winter':returnToGame?'game':'title',()=>by('titleOptions').focus())}
  by('titleBack').onclick=by('loadBack').onclick=()=>options()
  by('titleExit').onclick=()=>location.assign('../')
  const saveButton=by('saveSlot')
  saveButton.onclick=()=>{
    const ok=winter?Campaign.saveWinter():returnToGame?.()
    saveButton.lastChild.textContent=ok?'Игра сохранена':'Не сохранено'
  }
  by('newGame').onclick=()=>{
    if(confirm('Начать заново с зимнего пролога? Текущий прогресс и автосохранение будут заменены. Ручное сохранение останется.')){const target=Campaign.newGameRoute();if(target)winterTrip(target);else by('newGame').textContent='Не удалось подтвердить новую игру'}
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
        if(winter){location.assign(Campaign.route('./#load-'+slot));return}
        if(returnToGame){history.replaceState(null,'',Campaign.route('./#load-'+slot));location.reload();return}
        enter(data)
      }
    }
    options('slots')
  }
  function show(resume){
    title.classList.remove("leaving-reel","showReel")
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
    if(!resume&&!get('go2.ident.v5.seen')&&!get('go2.ident.v5.dismissed')&&!window.go2Portrait){intro();return}
    if(!resume){options();theme.src=menuTrack;theme.loop=true;setVolume();animate();play();return}
    game.lastChild.textContent='ПРОДОЛЖИТЬ'
    options()
    theme.src=menuTrack;theme.loop=true;setVolume()
    animate();play()
  }
  function dismiss(){
    document.documentElement.classList.remove("blue-entry")
    title.classList.remove("leaving-reel","showReel")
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
        keys.forEach((key,i)=>mode.state[i]===null?localStorage.removeItem(key):localStorage.setItem(key,mode.state[i]))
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
      if(silentClock&&!hold&&!hidden())playFilm()
    }
    if(!film&&!e.target.closest('#menuSound,#titleMusic,#replay'))play()
  })
  document.addEventListener('keydown',e=>{
    if(!active||hidden()||document.getElementById('fieldBook')||document.getElementById('storyJournal')||(typeof KordaPhotoGallery!=='undefined'&&KordaPhotoGallery.isOpen))return
    e.stopImmediatePropagation()
    const activate=e.code==='Space'||e.code==='Enter'
    if(film){
      if(e.target===skip&&!skip.hidden&&activate)return // use native button activation
      if(e.code==='Escape'&&!skip.hidden&&!e.repeat){e.preventDefault();skipFilm();return}
      if(activate||e.code==='Escape')e.preventDefault()
      // First activation unlocks audio. The explicit Skip is available
      // after BLUE, not before, and keeps normal playback unchanged.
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
