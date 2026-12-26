// The title screen can show, play its theme and open settings without building the island.
const KordaTitle=(()=>{
  const by=id=>document.getElementById(id)
  const title=by('titleScene'),game=by('gameStart'),settings=by('preferences')
  const theme=new Audio('./audio/title.mp3')
  theme.loop=true;theme.volume=.57
  const get=key=>{try{return localStorage.getItem(key)}catch{return null}}
  const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
  let mode=Number(get('go2-south-graphics')??1),start,returnToGame
  let active=!location.hash,loading=false
  const enabled=()=>by('music').getAttribute('aria-pressed')==='true'
  const sync=()=>{
    by('menuSound').setAttribute('aria-pressed',String(enabled()&&!theme.paused))
    by('menuSound').setAttribute('aria-label',theme.paused?'Включить музыку':'Выключить музыку')
    by('titleMusic').textContent=by('music').textContent
    by('titleGraphics').textContent='Графика · '+['3D','Пиксели','Крупные пиксели','Cinematic'][mode]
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
    mode=(mode+1)%4
    if(returnToGame)by('southGraphics').click()
    write('go2-south-graphics',mode);sync()
  }
  let animate=()=>{}
  // BLUE pixel lettering, with the sequel lockup in sun yellow.
  const glyph={K:[17,18,20,24,20,18,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],I:[31,4,4,4,4,4,31],G:[14,17,16,23,17,17,14],2:[14,17,1,6,8,16,31]}
  const pixels=(word,left,step,pitch=4)=>[...word].map((letter,i)=>glyph[letter].map((bits,y)=>
    [0,1,2,3,4].map(x=>(bits&(16>>x))?'M'+(left+step*i+pitch*x)+' '+(9+4*y)+'h5v5h-5z':'').join('')).join('')).join('')
  const name=pixels('KNOPIK',5,25),go=pixels('GO2',166,29,5)
  by('brand').innerHTML='<path d="'+name+'" stroke="#2b1938" stroke-width="7" transform="translate(0 3)"/><path d="'+name+'" stroke="#2b1938" stroke-width="5"/><path d="'+name+'" fill="#fff3d4"/><path fill="#24172f" d="M162 0h90v4h5v42h-5v4h-90v-4h-5V4h5z"/><path fill="#e98622" d="M162 4h90v39h-90z"/><path fill="#ffd43f" d="M162 4h90v36h-90z"/><path fill="#fff39a" d="M162 4h90v2h-90z"/><path fill="#281933" d="'+go+'"/>'
  const keys=['go2.rescue.1','go2.delivery.2','go2.journal.1']
  function save(slot,data){
    try{
      const payload={...data,date:Date.now(),state:keys.map(get)}
      localStorage.setItem('go2.save.'+slot,JSON.stringify(payload));return true
    }catch{return false}
  }
  function read(slot){
    try{
      const data=JSON.parse(get('go2.save.'+slot))
      if(data?.p?.length===3&&data.p.every(Number.isFinite)&&data.state?.length===keys.length)return data
    }catch{}
  }
  function options(page='titleActions'){
    for(const id of ['preferences','titleActions','slots'])by(id).hidden=page!==id
    by(page).querySelector('button:not(:disabled)').focus({preventScroll:true})
  }
  by('titleOptions').onclick=()=>options('preferences')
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
    animate(true);play()
  }
  function dismiss(){
    title.hidden=true;by('southBeachHud').inert=false
    document.body.classList.remove('at-title')
    loading=false
  }
  function enter(mode){
    if(loading||!active)return
    active=false;play();options()
    if(returnToGame){
      dismiss()
      if(mode==='fly')by('southExit').click()
      else by('southResume').click()
      return
    }
    animate(false);loading=true;title.inert=true
    by('titleActions').hidden=true;by('menuSound').hidden=true
    by('launching').hidden=false
    if(mode?.p){
      try{keys.forEach((key,i)=>mode.state[i]===null?localStorage.removeItem(key):write(key,mode.state[i]))}catch{}
      history.replaceState(null,'','./')
    }
    if(!mode&&!get('go2.started')&&!get('go2.delivery.2'))history.replaceState(null,'','#arrival')
    window.goatBoot.watch()
    requestAnimationFrame(()=>requestAnimationFrame(()=>start(mode||'play')))
  }
  game.onclick=()=>enter(false)
  by('titleFly').onclick=()=>enter('fly')
  title.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#menuSound,#titleMusic'))play()
  })
  document.addEventListener('keydown',e=>{
    if(!active)return
    e.stopImmediatePropagation()
    if(e.code==='Escape'){e.preventDefault();options()}
    if(e.code==='Enter'&&(!title.contains(e.target)||e.target===title)){e.preventDefault();enter(false)}
    if(e.code!=='Enter'&&e.code!=='Space')play()
  },true)
  return {mount(fn,T,player,merge){
     let view
     animate=on=>{
       if(on&&!view)view=shoreScene(by('sunset'),T,player,merge)
       view?.(on)
     }
     start=fn
     const slot=location.hash.match(/^#load-(auto|manual)$/)?.[1]
     if(slot){active=true;enter(read(slot))}
     else if(active)show()
     else fn(false)
    },show,save,
    get active(){return active},
    ready(){if(loading)dismiss();if(document.body.classList.contains('walking'))write('go2.started','1')}}
})()
