// The title screen can show, play its theme and open settings without building the island.
const KordaTitle=(()=>{
  function winterTrip(url){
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
 </div>
 <button id="replay" aria-label="Повторить заставку" title="Повторить заставку"><svg viewBox="0 0 16 16"><path d="M5 1h7v1h2v2h1v2h1v5h-1v2h-2v1h-2v1H6v-1H4v-2H3v-2h2v1h1v1h2v1h3v-1h1v-1h1V9h1V6h-1V5h-1V4h-1V3H6v1H5v1h3v2H1V1h2v2h1V2h1Z"/></svg></button>
 <button id="menuSound" aria-label="Музыка"><svg viewBox="0 0 16 16"><path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1Z"/><path class="loud" d="M10 5h1v1h1v4h-1v1h-1V9h1V7h-1zM12 3h1v1h1v2h1v4h-1v2h-1v1h-1v-2h1V5h-1z"/><path class="quiet" d="M10 6h1v1h2V6h1v2h-1v1h1v2h-1v-1h-2v1h-1V9h1V8h-1z"/></svg></button>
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
  const theme=new Audio()
  theme.preload='auto'
  const introTrack='./audio/blue-intro.mp3?v=classic-f6f7714'
  const menuTrack='./audio/title.mp3?v=afterdark1'
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let film=false,view,frame=0,last=0,clock=0,silent=false,revision=0
  const identTime=3,filmTime=identTime+12
  let scene,drawScene,hold=false,failed=false,audioFailed=false,timeout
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
  const hidden=()=>document.hidden||window.go2Portrait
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
      if(film){if(unlock.hidden&&!silent&&!hold)playFilm()}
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
  // Play synchronously inside the first gesture. Waiting for the first
  // packet can take seconds on a cold mobile connection. A buffering
  // delay must never switch the film to a silent wall clock.
  function playFilm(){
    if(!film)return
    const id=++revision
    if(theme.error)theme.load()
    const playback=theme.play()
    unlock.hidden=true
    playback.catch(error=>{
      if(id!==revision||!film||hidden()||hold)return
      if(error.name==='NotAllowedError'||error.name==='AbortError'){
        unlock.hidden=false
        return
      }
      // A genuinely undecodable file must not block the rest of the game.
      if(theme.error){silent=true;audioFailed=true}
      else unlock.hidden=false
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
          if(scene===element&&film){failed=true;finish(false)}
        },{once:true})
        const draw=await element.contentWindow.prepare()
        if(scene!==element)return
        clearTimeout(timeout)
        drawScene=draw
        if(hold){
          hold=false
          if(!silent&&!hidden())playFilm()
        }
      }catch(error){
        if(scene!==element)return
        console.warn('GO 2 intro',error)
        failed=true
        if(hold)finish(false)
      }
    }
    element.src='./intro/index.html?v=classic-f6f7714'
    opening.before(element)
  }
  function tick(now){
    if(!active||hidden()||bookOpen)return
    const dt=last?Math.max(0,now-last):0
    if(dt>=(film&&unlock.hidden?15:32)||!last){
      last=now
      if(film){
        if(!unlock.hidden)view.horizon(now/1000)
        else if(hold)view.opening(2.45)
        else{
          if(silent)clock+=dt/1000
          else clock=theme.currentTime
          // A first shader compilation can stall the entire frame across
          // the cut. Start from the prepared collage frame, even in this case.
          if(scene?.hidden && drawScene && clock>identTime+.08 && !failed){
            if(!silent && theme.seekable.length && theme.seekable.end(0)>=identTime){
              theme.currentTime=identTime
              clock=identTime
            }else if(silent)clock=identTime
          }
          if(clock>=filmTime){finish(!failed&&!audioFailed&&!!drawScene&&!scene.hidden);return}
          if(clock===0)view.horizon(now/1000)
          else if(clock<identTime)view.opening(clock)
          else if(failed){finish(false);return}
          else if(drawScene){
            if(scene.hidden)scene.hidden=false // prepare() already painted frame zero
            else try{drawScene(clock-identTime)}catch(error){console.warn('GO 2 intro frame',error);finish(false);return}
          }else{
            // On slow connections keep the last BLUE frame and the audio
            // cut together until the first frame has actually been rendered.
            hold=true;clock=identTime
            timeout=setTimeout(()=>finish(false),30000)
            if(!silent){
              theme.pause()
              if(theme.seekable.length&&theme.seekable.end(0)>=identTime)theme.currentTime=identTime
            }
            view.opening(2.45)
          }
        }
      }else view.menu(reduce.matches||!Campaign.motion?0:now/1000,now)
    }
    frame=requestAnimationFrame(tick)
  }
  function animate(){
    cancelAnimationFrame(frame)
    if(bookOpen)return
    last=0
    view??=blueReel(by('reel'))
    view.resize(film)
    tick(performance.now())
  }
  function intro(replay=false){
    if(film)return
    film=true;silent=failed=audioFailed=hold=false;clock=0
    title.classList.add('showReel')
    unlock.hidden=replay;opening.hidden=false
    theme.pause();theme.loop=false;setVolume()
    theme.src=introTrack
    prepareScene()
    theme.onerror=()=>{if(film&&theme.error&&unlock.hidden&&!hidden()){audioFailed=true;silent=true}}
    // A short/failed media stream must never count as a finished reel.
    // Finish the remaining visual timeline on the monotonic render clock.
    theme.onended=()=>{
      if(film&&theme.ended){clock=Math.max(clock,theme.currentTime);if(clock+0.1<filmTime)audioFailed=true;silent=true}
    }
    if(replay&&!hidden())playFilm()
    animate()
  }
  function finish(watched){
    if(!film)return
    // Only the normal completion of the full visual timeline is viewed.
    // A removed/failed frame or interrupted playback has an exit to the
    // menu, but must be replayed automatically on a later first visit.
    if(watched)try{localStorage.setItem('go2.ident.v5.seen','1')}catch{}
    revision++;film=false;hold=false
    clearTimeout(timeout)
    const oldScene=scene
    scene=drawScene=null
    if(oldScene){
      oldScene.onload=null
      try{oldScene.contentWindow?.release?.()}catch(error){console.warn('GO 2 intro cleanup',error)}
      oldScene.remove()
    }
    theme.onended=theme.onerror=null;theme.pause()
    opening.hidden=true;title.classList.remove('showReel')
    theme.src=menuTrack;theme.loop=true;setVolume()
    options('titleActions')
    animate();play()
  }
  opening.onclick=()=>{if(!unlock.hidden&&!hidden())playFilm()}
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
      const payload={...data,arsenal:Arsenal.state,date:Date.now(),state:keys.map(get)}
      localStorage.setItem('go2.save.'+slot,JSON.stringify(payload));return true
    }catch{return false}
  }
  function read(slot){
    try{
      if(slot==='auto'&&Campaign.winterAuto())return Campaign.winterAuto()
      const data=JSON.parse(get('go2.save.'+slot))
      if(data?.winter&&Campaign.winterPoint(data.winter))return data
      if(data?.p?.length===3&&data.p.every(Number.isFinite)&&data.state?.length===keys.length)return data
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
    if(confirm('Начать заново с зимнего пролога? Текущий прогресс и автосохранение будут заменены. Ручное сохранение останется.'))winterTrip(Campaign.route('./winter.html?chapterStart=new#intro:approach'))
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
        if(data.winter){winterTrip(Campaign.route('./winter.html'+(slot==='auto'?'':'?manual='+data.date+'&slot='+slot)+'#'+data.winter));return}
        if(winter){location.assign(Campaign.route('./#load-'+slot));return}
        if(returnToGame){history.replaceState(null,'',Campaign.route('./#load-'+slot));location.reload();return}
        enter(data)
      }
    }
    options('slots')
  }
  function show(resume){
    returnToGame=resume;active=true
    saveButton.hidden=!resume
    saveButton.lastChild.textContent='СОХРАНИТЬ'
    if(resume)mode=KordaPro.read()
    title.hidden=false;title.inert=false
    by('menuSound').hidden=by('titleActions').hidden=false
    by('launching').hidden=true
    document.body.classList.add('at-title')
    if(!winter)by('southBeachHud').inert=true
    if(!resume&&!get('go2.ident.v5.seen')){intro();return}
    if(!resume){options();theme.src=menuTrack;theme.loop=true;setVolume();animate();play();return}
    game.lastChild.textContent='ПРОДОЛЖИТЬ'
    options()
    theme.src=menuTrack;theme.loop=true;setVolume()
    animate();play()
  }
  function dismiss(){
    title.hidden=true;if(!winter)by('southBeachHud').inert=false
    document.body.classList.remove('at-title')
    loading=false
  }
  function enter(mode){
    if(film||loading||!active)return
    active=false;cancelAnimationFrame(frame);play();options('titleActions',false)
    if(returnToGame){
      dismiss()
      if(mode==='fly')by('southExit').click()
      else by(winter?'resume':'southResume').click()
      return
    }
    loading=true;title.inert=true
    by('titleActions').hidden=true;by('menuSound').hidden=true
    by('launching').hidden=false
    if(mode?.p){
      if(mode.arsenal)Arsenal.restore(mode.arsenal)
      try{keys.forEach((key,i)=>mode.state[i]===null?localStorage.removeItem(key):write(key,mode.state[i]))}catch{}
      history.replaceState(null,'',Campaign.route('./'))
    }
    window.goatBoot.watch()
    requestAnimationFrame(()=>requestAnimationFrame(()=>start(mode||'play')))
  }
  game.onclick=()=>{
    if(film)return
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
    if(!film&&!e.target.closest('#menuSound,#titleMusic,#replay'))play()
  })
  document.addEventListener('keydown',e=>{
    if(!active||hidden()||document.getElementById('fieldBook')||(typeof KordaPhotoGallery!=='undefined'&&KordaPhotoGallery.isOpen))return
    e.stopImmediatePropagation()
    const activate=e.code==='Space'||e.code==='Enter'
    if(film){
      if(activate||e.code==='Escape')e.preventDefault()
      // Only the deliberate first audio-unlock gesture is accepted.
      // No key advances or ends the film before the normal timeline end.
      if(activate&&!e.repeat&&!unlock.hidden)playFilm()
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
     if(slot){active=true;enter(read(slot))}
     else if(active)show()
     else fn(false)
    },show,save,
    photo(){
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
