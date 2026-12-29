// The title screen can show, play its theme and open settings without building the island.
const KordaTitle=(()=>{
  const by=id=>document.getElementById(id)
  const title=by('titleScene'),game=by('gameStart'),opening=by('opening'),unlock=by('unlockReel')
  // Use one media element so the gesture that starts the film also unlocks the theme on iOS.
  const theme=new Audio()
  theme.preload='auto'
  const introTrack='./audio/blue-intro.mp3?v=flight2'
  const menuTrack='./audio/title.mp3?v=afterdark1'
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let film=false,view,frame=0,last=0,clock=0,silent=false,revision=0
  const identTime=3,filmTime=identTime+12
  let scene,drawScene,hold=false,failed=false,timeout
  let page='titleActions',selected=game
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}}
  const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
  let mode=KordaPro.read(),start,returnToGame
  let active=!location.hash,loading=false
  const enabled=()=>by('music').getAttribute('aria-pressed')==='true'
  const sync=()=>{
    by('menuSound').setAttribute('aria-pressed',String(enabled()&&!theme.paused))
    by('menuSound').setAttribute('aria-label',theme.paused?'Включить музыку':'Выключить музыку')
    by('titleMusic').textContent=by('music').textContent
    by('titleGraphics').textContent='Графика · '+KordaPro.labels[mode]
  }
  const hidden=()=>document.hidden||window.go2Portrait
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
  by('titleGraphics').onclick=()=>{
    mode=KordaPro.next(mode)
    if(returnToGame)by('southGraphics').click()
    write('go2-south-graphics',mode);sync()
  }
  // Play synchronously inside the first gesture. Waiting for the first
  // packet can take seconds on a cold mobile connection. A buffering
  // delay must never switch the film to a silent wall clock.
  function playFilm(){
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
      if(theme.error)silent=true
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
        if(hold)finish()
      }
    }
    element.src='./intro/index.html'
    opening.before(element)
  }
  function tick(now){
    if(!active||hidden())return
    const dt=last?Math.max(0,now-last):0
    if(dt>=(film&&unlock.hidden?15:32)||!last){
      last=now
      if(film){
        if(!unlock.hidden)view.horizon(now/1000)
        else if(hold)view.opening(2.45)
        else{
          if(silent)clock+=dt/1000
          else clock=theme.currentTime
          if(clock>=filmTime){finish();return}
          if(clock===0)view.horizon(now/1000)
          else if(clock<identTime)view.opening(clock)
          else if(failed){finish();return}
          else if(drawScene){
            scene.hidden=false
            drawScene(clock-identTime)
          }else{
            // On slow connections keep the last BLUE frame and the audio
            // cut together until the first frame has actually been rendered.
            hold=true;clock=identTime
            timeout=setTimeout(finish,30000)
            if(!silent){
              theme.pause()
              if(theme.seekable.length&&theme.seekable.end(0)>=identTime)theme.currentTime=identTime
            }
            view.opening(2.45)
          }
        }
      }else view.menu(reduce.matches?0:now/1000,now)
    }
    frame=requestAnimationFrame(tick)
  }
  function animate(){
    cancelAnimationFrame(frame)
    last=0
    view??=blueReel(by('reel'))
    view.resize(film)
    tick(performance.now())
  }
  function intro(replay=false){
    film=true;silent=failed=false;clock=0
    title.classList.add('showReel')
    unlock.hidden=replay;opening.hidden=false
    theme.pause();theme.loop=false;theme.volume=.79
    theme.src=introTrack
    prepareScene()
    theme.onerror=()=>{if(film&&unlock.hidden&&!hidden())silent=true}
    theme.onended=()=>{if(film)finish()}
    if(replay&&!hidden())playFilm()
    animate()
  }
  function finish(){
    if(!film)return
    revision++;film=false;hold=false
    clearTimeout(timeout)
    if(drawScene)scene.contentWindow.release()
    scene.remove()
    scene=drawScene=null
    theme.pause();theme.onended=theme.onerror=null
    opening.hidden=true;title.classList.remove('showReel')
    theme.src=menuTrack;theme.loop=true;theme.volume=.57
    options('titleActions',false)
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
    if(page==='titleActions')view?.select([...by(page).children].indexOf(button))
  }
  for(const name of ['pointerover','focusin'])title.addEventListener(name,e=>highlight(e.target.closest('button')))

  // BLUE pixel lettering, with the sequel lockup in sun yellow.
  const glyph={K:[17,18,20,24,20,18,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],I:[31,4,4,4,4,4,31],G:[14,17,16,23,17,17,14],2:[14,17,1,6,8,16,31]}
  const pixels=(word,left,step,pitch=4)=>[...word].map((letter,i)=>glyph[letter].map((bits,y)=>
    [0,1,2,3,4].map(x=>(bits&(16>>x))?'M'+(left+step*i+pitch*x)+' '+(9+4*y)+'h5v5h-5z':'').join('')).join('')).join('')
  const name=pixels('KNOPIK',5,25),go=pixels('GO2',166,29,5)
  by('brand').innerHTML='<path d="'+name+'" stroke="#2b1938" stroke-width="7" transform="translate(0 3)"/><path d="'+name+'" stroke="#2b1938" stroke-width="5"/><path d="'+name+'" fill="#fff3d4"/><path fill="#24172f" d="M162 0h90v4h5v42h-5v4h-90v-4h-5V4h5z"/><path fill="#e98622" d="M162 4h90v39h-90z"/><path fill="#ffd43f" d="M162 4h90v36h-90z"/><path fill="#fff39a" d="M162 4h90v2h-90z"/><path fill="#281933" d="'+go+'"/>'
  const keys=['go2.rescue.1','go2.delivery.2','go2.journal.1']
  function save(slot,data){
    try{
      const payload={...data,arsenal:Arsenal.state,date:Date.now(),state:keys.map(get)}
      localStorage.setItem('go2.save.'+slot,JSON.stringify(payload));return true
    }catch{return false}
  }
  function read(slot){
    try{
      const data=JSON.parse(get('go2.save.'+slot))
      if(data?.p?.length===3&&data.p.every(Number.isFinite)&&data.state?.length===keys.length)return data
    }catch{}
  }
  function options(next='titleActions',focus=true){
    page=next
    for(const id of ['preferences','titleActions','slots'])by(id).hidden=page!==id
    const first=by(page).querySelector('button:not(:disabled)')
    highlight(first)
    if(focus)first.focus({preventScroll:true})
  }
  by('titleOptions').onclick=()=>{sync();Campaign.settings('title',()=>by('titleOptions').focus())}
  by('titleBack').onclick=by('loadBack').onclick=()=>options()
  by('titleExit').onclick=()=>location.assign('../')
  by('titleLoad').onclick=()=>{
    for(const slot of ['auto','manual']){
      const button=by(slot),data=read(slot)
      button.disabled=!data
      button.textContent=slot==='auto'?'Автосохранение':'Ручное сохранение'
      const note=document.createElement('small')
      note.textContent=data?data.place+' · '+new Date(data.date).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Пусто'
      button.append(note)
      button.onclick=()=>{
        if(returnToGame){location.replace('./#load-'+slot);location.reload();return}
        enter(data)
      }
    }
    options('slots')
  }
  function show(resume){
    returnToGame=resume;active=true
    if(resume)mode=Number(document.body.dataset.beachGraphics)
    title.hidden=false;title.inert=false
    by('menuSound').hidden=by('titleActions').hidden=false
    by('launching').hidden=true
    document.body.classList.add('at-title')
    by('southBeachHud').inert=true
    if(!resume){intro();return}
    game.lastChild.textContent='ПРОДОЛЖИТЬ'
    options('titleActions',false)
    theme.src=menuTrack;theme.loop=true;theme.volume=.57
    animate();play()
  }
  function dismiss(){
    title.hidden=true;by('southBeachHud').inert=false
    document.body.classList.remove('at-title')
    loading=false
  }
  function enter(mode){
    if(loading||!active)return
    active=false;cancelAnimationFrame(frame);play();options('titleActions',false)
    if(returnToGame){
      dismiss()
      if(mode==='fly')by('southExit').click()
      else by('southResume').click()
      return
    }
    loading=true;title.inert=true
    by('titleActions').hidden=true;by('menuSound').hidden=true
    by('launching').hidden=false
    if(mode?.p){
      if(mode.arsenal)Arsenal.restore(mode.arsenal)
      try{keys.forEach((key,i)=>mode.state[i]===null?localStorage.removeItem(key):write(key,mode.state[i]))}catch{}
      history.replaceState(null,'','./')
    }
    window.goatBoot.watch()
    requestAnimationFrame(()=>requestAnimationFrame(()=>start(mode||'play')))
  }
  game.onclick=()=>{
    if(returnToGame){enter(false);return}
    const target=Campaign.destination()
    if(!target.startsWith('#')){location.assign(target);return}
    if(target==='#load-auto'){enter(read('auto'));return}
    history.replaceState(null,'',target)
    enter(false)
  }
  by('titleFly').onclick=()=>enter('fly')
  title.addEventListener('pointerdown',e=>{
    if(!film&&!e.target.closest('#menuSound,#titleMusic,#replay'))play()
  })
  document.addEventListener('keydown',e=>{
    if(!active||hidden())return
    e.stopImmediatePropagation()
    const activate=e.code==='Space'||e.code==='Enter'
    if(film){
      if(activate||e.code==='Escape')e.preventDefault()
      if(activate&&!e.repeat&&!unlock.hidden)playFilm()
      return
    }
    if(e.code==='Escape'){e.preventDefault();options();return}
    if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      e.preventDefault()
      const items=[...by(page).querySelectorAll('button:not(:disabled)')]
      const i=items.indexOf(selected)+(e.code==='ArrowDown'?1:-1)
      items[(i+items.length)%items.length].focus({preventScroll:true})
    }
    if(activate&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)selected.click()}
    if(!activate)play()
  },true)
  return {mount(fn){
     start=fn
     const slot=location.hash.match(/^#load-(auto|manual)$/)?.[1]
     if(slot){active=true;enter(read(slot))}
     else if(active)show()
     else fn(false)
    },show,save,
    get active(){return active},
    ready(){if(loading)dismiss();if(document.body.classList.contains('walking'))write('go2.started','1')}}
})()
