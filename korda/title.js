// The title screen can show, play its theme and open settings without starting WebGL.
const KordaTitle=(()=>{
  const by=id=>document.getElementById(id)
  const title=by('titleScene'),game=by('gameStart'),settings=by('preferences')
  const theme=new Audio('./audio/title.mp3')
  theme.loop=true;theme.volume=.57
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}}
  const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
  const graphics=value=>/^[012]$/.test(value)?Number(value):1
  let mode=graphics(get('korda-south-graphics')),start,returnToGame
  let active=!location.hash,loading=false
  const enabled=()=>by('music').getAttribute('aria-pressed')==='true'
  const sync=()=>{
    by('menuSound').setAttribute('aria-pressed',String(enabled()&&!theme.paused))
    by('menuSound').setAttribute('aria-label',theme.paused?'Включить музыку':'Выключить музыку')
    by('titleMusic').textContent=by('music').textContent
    by('titleGraphics').textContent='Графика · '+['3D','Пиксели','Крупные пиксели'][mode]
  }
  function play(){
    if(active&&!document.hidden&&enabled())theme.play().catch(sync)
    else theme.pause()
    sync()
  }
  theme.onplaying=theme.onpause=sync
  document.addEventListener('visibilitychange',play)
  by('menuSound').onclick=()=>{
    if(!theme.paused||!enabled())by('music').click()
    play()
  }
  by('titleMusic').onclick=()=>{by('music').click();play()}
  by('titleGraphics').onclick=()=>{
    mode=(mode+1)%3
    if(returnToGame)by('southGraphics').click()
    write('korda-south-graphics',mode);sync()
  }
  function options(show){
    settings.hidden=!show;by('titleActions').hidden=show
    ;(show?by('titleMusic'):game).focus({preventScroll:true})
  }
  by('titleOptions').onclick=()=>options(true)
  by('titleBack').onclick=()=>options(false)
  function show(resume){
    returnToGame=resume;active=true
    const veteran=get('korda.started')||get('korda.delivery.2')
    game.lastElementChild.textContent=resume||veteran?'Продолжить':'Играть'
    if(resume)mode=graphics(document.body.dataset.beachGraphics)
    title.hidden=false;title.inert=false
    by('launching').hidden=true;by('menuSound').hidden=false
    document.body.classList.add('at-title')
    by('southBeachHud').inert=true
    options(false)
    play()
  }
  function dismiss(){
    title.hidden=true;by('southBeachHud').inert=false
    document.body.classList.remove('at-title')
    loading=false
  }
  function enter(fly){
    if(loading||!active)return
    active=false;play();options(false)
    if(returnToGame){
      dismiss()
      if(fly)by('southExit').click()
      else by('southResume').click()
      return
    }
    loading=true;title.inert=true
    by('titleActions').hidden=true;by('menuSound').hidden=true
    by('launching').hidden=false
    if(!fly&&!get('korda.started')&&!get('korda.delivery.2'))history.replaceState(null,'','#arrival')
    window.goatBoot.watch()
    requestAnimationFrame(()=>requestAnimationFrame(()=>start(fly)))
  }
  game.onclick=()=>enter(false)
  by('titleFly').onclick=()=>enter(true)
  title.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#menuSound,#titleMusic'))play()
  })
  document.addEventListener('keydown',e=>{
    if(!active)return
    e.stopImmediatePropagation()
    if(e.code==='Escape'){
      e.preventDefault()
      if(!settings.hidden||!returnToGame)options(false)
      else enter(false)
      return
    }
    if(e.code==='Tab'){
      const buttons=[...title.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length)
      const first=buttons[0],last=buttons[buttons.length-1],focused=document.activeElement
      if(first&&(!buttons.includes(focused)||(e.shiftKey?focused===first:focused===last))){
        e.preventDefault();(e.shiftKey?last:first).focus({preventScroll:true})
      }
      return
    }
    if(e.code==='Enter'&&(!title.contains(e.target)||e.target===title)){e.preventDefault();enter(false)}
    if(e.code!=='Enter'&&e.code!=='Space')play()
  },true)
  // Pixel glints stay anchored to the water even when the artwork is cropped.
  for(let i=0;i<27;i++){
    const star=document.createElement('i')
    star.style.cssText='left:'+(49+(i*43%17))+'%;top:'+(54+(i*11%27))+'%;animation-delay:-'+i*.39+'s'
    by('glints').append(star)
  }
  return {mount(fn){start=fn;if(active)show();else fn(false)},show,
    get active(){return active},
    ready(){if(loading)dismiss();if(document.body.classList.contains('walking'))write('korda.started','1')}}
})()
