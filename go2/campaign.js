// Runs before either world reads its save. Only GO 2 owns these keys.
const Campaign=(()=>{
  const winter=location.pathname.endsWith('/winter.html')
  const progress=['go2.armory.1','go2.rescue.1','go2.delivery.2','go2.journal.1','go2.keep.1','go2.started','go2.save.auto']
  const checkpoint='go2.winter.1',version='go2.campaign.1'
  const get=k=>{try{return localStorage.getItem(k)}catch{return null}}
  function reset(all){
    try{
      for(const key of [...progress,checkpoint])localStorage.removeItem(key)
      if(all)localStorage.removeItem('go2.save.manual')
      localStorage.setItem(version,'winter')
    }catch{}
  }
  if(!get(version))reset(true)
  const winterStages=[
    ['intro:approach','Начало пути'],['intro:reveal','Конец тропы'],['intro:drift','Сугробы'],['intro:gorge','Ущелье'],
    ['intro:avalanche','Лавина'],['intro:whiteout','Метель'],['intro:shelter','Подход к хижине'],['intro:arrival','Вход в хижину'],
    ['chapter:journal','Рация'],['chapter:wind','Антенна'],['chapter:record','Вызов Черемши'],['chapter:sleep','Вечер в хижине'],
    ['chapter:sleeping','Ночёвка'],['chapter:waking','Рассвет'],['chapter:clean','Чистка лыж'],['chapter:equip','Надеть лыжи'],
    ['chapter:approach','К вершине'],['chapter:descent','Спуск'],['chapter:river','Берег реки'],['chapter:crossing','Тонкий лёд'],
    ['chapter:crossed','К остановке'],['voyage','Северный порт и шторм']
  ]
  const islandStages=[['arrival','Пробуждение на пляже'],['beach','Пролог · После шторма'],['mission2','02  Лесной стан'],
    ['mission3','03  Затопленная Заводь'],['mission4','04  Солнечный телеграф'],['mission5','05  Последний промер'],
    ['mission6','06  Эхо перевала'],['castle','Замок'],['nests','Гнёзда скебобов']]
  const valid=(list,id)=>list.some(([key])=>key===id)
  function unlocked(id){
    if(!/^mission|^(castle|nests)$/.test(id))return true
    try{
      const data=JSON.parse(get('go2.delivery.2')),keep=JSON.parse(get('go2.keep.1'))
      if(!data?.done)return false
      if(id==='nests')return !!keep?.end
      if(id==='castle')return data.next>=7||!!keep?.started
      return Number(id.slice(7))<=(data.next||2)
    }catch{return false}
  }
  const linked=!!location.hash
  let hash=location.hash.slice(1)
  if(!winter&&!unlocked(hash)){
    hash=''
    history.replaceState(null,'',location.pathname)
  }
  if(new URLSearchParams(location.search).has('chapterStart')&&valid(winter?winterStages:islandStages,hash)){
    // Reset on the destination page, after the old pagehide autosave.
    const keep=get('go2.keep.1')
    reset(false)
    history.replaceState(null,'',location.pathname+'#'+hash)
    if(!winter&&hash!=='arrival'&&hash!=='beach'){
      const next=Number(hash.slice(7))||7
      try{
        if(next===7&&keep)localStorage.setItem('go2.keep.1',keep)
        localStorage.setItem('go2.rescue.1','15')
        localStorage.setItem('go2.delivery.2',JSON.stringify({done:true,club:true,dead:31,next,stage:-1}))
      }catch{}
    }
  }
  if(winter&&!hash&&get(version)==='winter'&&valid(winterStages,get(checkpoint))){
    history.replaceState(null,'','#'+get(checkpoint))
  }
  // Opening the root always shows the film and menu. Resolve the save only
  // on Play, or when recovering from a link to a locked chapter.
  function destination(){
    if(get(version)!=='island'){
      const stage=get(checkpoint)
      return './winter.html'+(valid(winterStages,stage)?'#'+stage:'')
    }
    let slot
    try{slot=JSON.parse(get('go2.save.auto'))}catch{}
    if(slot?.p?.length===3&&slot.p.every(Number.isFinite)&&slot.state?.length===3)return '#load-auto'
    return get('go2.delivery.2')?'#beach':'#arrival'
  }
  if(!winter&&linked){
    if(!hash){
      const target=destination()
      if(target.startsWith('#'))history.replaceState(null,'',target)
      else location.replace(target)
    }
    document.documentElement.classList.add('boarding')
    if(hash==='arrival')document.documentElement.classList.add('landfall')
  }
  function ready(){
    document.documentElement.classList.remove('boarding')
    try{localStorage.setItem(version,'island')}catch{}
  }
  function brand(){
    // BLUE pixel lettering, with the sequel lockup in sun yellow.
    const glyph={K:[17,18,20,24,20,18,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],I:[31,4,4,4,4,4,31],G:[14,17,16,23,17,17,14],2:[14,17,1,6,8,16,31]}
    const pixels=(word,left,step,pitch=4)=>[...word].map((letter,i)=>glyph[letter].map((bits,y)=>
      [0,1,2,3,4].map(x=>(bits&(16>>x))?'M'+(left+step*i+pitch*x)+' '+(9+4*y)+'h5v5h-5z':'').join('')).join('')).join('')
    const name=pixels('KNOPIK',5,25),go=pixels('GO2',166,29,5)
    return '<path d="'+name+'" stroke="#2b1938" stroke-width="7" transform="translate(0 3)"/><path d="'+name+'" stroke="#2b1938" stroke-width="5"/><path d="'+name+'" fill="#fff3d4"/><path fill="#24172f" d="M162 0h90v4h5v42h-5v4h-90v-4h-5V4h5z"/><path fill="#e98622" d="M162 4h90v39h-90z"/><path fill="#ffd43f" d="M162 4h90v36h-90z"/><path fill="#fff39a" d="M162 4h90v2h-90z"/><path fill="#281933" d="'+go+'"/>'
  }
  // Preferences shared by the launcher, winter and island runtimes.
  const values={master:100,music:100,intro:100,look:100,vertical:100,swipe:100,invert:0,motion:1}
  const limits={look:[25,200],vertical:[25,200],swipe:[50,175],invert:[0,1],motion:[0,1]}
  for(const key in values){
    const value=Number(get('go2.pref.'+key)??values[key])
    const [min,max]=limits[key]||[0,100]
    if(Number.isFinite(value))values[key]=Math.max(min,Math.min(max,value))
  }
  const buses=new Map()
  function master(context){
    if(!buses.has(context)){
      const node=context.createGain()
      node.gain.value=values.master/100
      node.connect(context.destination)
      buses.set(context,node)
    }
    return buses.get(context)
  }
  function change(key,value){
    values[key]=value
    try{localStorage.setItem('go2.pref.'+key,value)}catch{}
    if(key==='master')for(const [ctx,bus] of buses){
      if(ctx.state==='closed')buses.delete(ctx)
      else bus.gain.setTargetAtTime(value/100,ctx.currentTime,.025)
    }
    if(['music','master','intro'].includes(key))window.dispatchEvent(new Event('go2volume'))
  }
  function settings(mode,back){
    const by=id=>document.getElementById(id)
    if(by('goSettings'))return
    const panel=document.createElement('dialog')
    panel.id='goSettings'
    panel.dataset.screen=mode
    panel.setAttribute('aria-labelledby','goHeading')
    const categories={
      general:['Общие','M1 2h3V0h2v2h9v2H6v2H4V4H1z M1 7h9V5h2v2h3v2h-3v2h-2V9H1z M1 12h4v-2h2v2h8v2H7v2H5v-2H1z'],
      audio:['Звук','M0 6h3V5h2V3h2V2h1v12H7v-1H5v-2H3v-1H0zM10 5h2v6h-2zM13 3h1v2h2v6h-2v2h-1z'],
      video:['Видео','M0 2h16v11H9v1h3v2H4v-2h3v-1H0z M2 4v7h12V4z'],
      controls:['Управление','M2 3h12v2h2v8h-2v1h-2v-2H4v2H2v-1H0V5h2zM3 6v1H2v2h1v1h2V9h1V7H5V6zM9 8v2h2V8zM12 6v2h2V6z']
    }
    panel.innerHTML=`<div class="preferences">
      <div class="mast"><svg role="img" aria-label="KNOPIK GO 2" viewBox="0 0 262 52">${brand()}</svg>
      <button class="leave" aria-label="Закрыть настройки" title="Закрыть">
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M0 0h3v2h2v2h2V2h2V0h3v3h-2v2H8v2h2v2h2v3H9v-2H7V8H5v2H3v2H0V9h2V7h2V5H2V3H0Z"/></svg>
      </button></div>
      <div class="settingsBody">
        <nav aria-labelledby="goHeading"><h2 id="goHeading">Настройки</h2>
          ${Object.entries(categories).map(([id,[label,path]])=>`<button data-tab="${id}" aria-controls="prefs-${id}" aria-expanded="false">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/></svg>${label}<i></i></button>`).join('')}
        </nav>
        <div class="stage">
          <canvas width="256" height="256" class="scenery" aria-hidden="true"></canvas>
          ${Object.entries(categories).map(([id,[label]])=>`<section id="prefs-${id}" hidden aria-label="${label}">
            <h3>${label}<button class="collapse" aria-label="Свернуть раздел"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M5 1h2v2H5v2H3v1h10v2H3v1h2v2h2v2H5v-2H3V9H1V5h2V3h2Z"/></svg></button></h3>
            <div class="rows"></div></section>`).join('')}
        </div>
      </div></div>`
    document.body.append(panel)
    const canvas=panel.querySelector('canvas'),scenery=blueReel(canvas,true)
    const contours=scenery.contours()
    contours.className='contours'
    contours.setAttribute('aria-hidden','true')
    panel.prepend(contours)
    const reduce=matchMedia('(prefers-reduced-motion: reduce)')
    panel.classList.toggle('still',!values.motion)
    let frame,last=0,active,closing=false
    function animate(now){
      if(!panel.open||active||closing)return
      if(!last||now-last>=40){scenery.emblem(reduce.matches||!values.motion?0:now/1000);last=now}
      if(!reduce.matches&&values.motion)frame=requestAnimationFrame(animate)
    }
    const tabs=[...panel.querySelectorAll('[data-tab]')]
    function select(tab){
      if(closing)return
      cancelAnimationFrame(frame)
      if(active===tab)tab=null
      active=tab
      for(const button of tabs){
        button.setAttribute('aria-expanded',String(tab===button))
        const section=by('prefs-'+button.dataset.tab)
        section.hidden=tab!==button
        if(!section.hidden)section.scrollTop=0
      }
      canvas.hidden=!!active
      if(!active){last=0;animate(performance.now())}
    }
    function close(){
      if(closing)return
      closing=true
      cancelAnimationFrame(frame)
      panel.classList.add('closing')
      const finish=()=>{panel.close();panel.remove();back()}
      if(reduce.matches||!values.motion)finish()
      else setTimeout(finish,165)
    }
    function collapse(){
      if(!active)return close()
      const tab=active
      select(null);tab.focus({preventScroll:true})
    }
    for(const tab of tabs)tab.onclick=()=>select(tab)
    for(const button of panel.querySelectorAll('.collapse'))button.onclick=collapse
    panel.querySelector('.leave').onclick=close
    panel.oncancel=e=>{e.preventDefault();collapse()}
    const rows=id=>by('prefs-'+id).querySelector('.rows')
    function add(id,html){
      rows(id).insertAdjacentHTML('beforeend',html)
      return rows(id).lastElementChild
    }
    function range(tab,key,label){
      const [min,max]=limits[key]||[0,100]
      const row=add(tab,`<label class="level"><span>${label}</span><output>${values[key]}%</output>
        <input type="range" min="${min}" max="${max}" step="1" aria-label="${label}" value="${values[key]}" data-setting="${key}Level"></label>`)
      const slider=row.querySelector('input')
      const paint=()=>{
        row.style.setProperty('--level',100*(values[key]-min)/(max-min)+'%')
        row.querySelector('output').textContent=values[key]+'%'
      }
      slider.oninput=()=>{change(key,slider.valueAsNumber);paint()}
      paint()
    }
    function option(tab,id,name,read,run){
      const button=add(tab,`<button class="option" data-setting="${id}"><span>${name}</span><output></output></button>`)
      const label=()=>{button.querySelector('output').textContent=read()}
      button.onclick=()=>{run();label()}
      label()
      return label
    }
    function proxy(tab,id,name,leave=false){
      const source=by(id)
      if(!source||source.hidden)return
      const value=()=>{
        if(leave)return '→'
        if(id==='view'||id==='southView')return source.classList.contains('on')?'Сверху':'3D'
        if(id==='audio'||id==='southAudio')return source.getAttribute('aria-pressed')==='true'?'Выкл':'Вкл'
        return source.textContent.split(' · ').slice(1).join(' · ')||'→'
      }
      option(tab,id,name,value,()=>{
        if(leave){cancelAnimationFrame(frame);panel.close();panel.remove()}
        source.click()
      })
    }
    const title=mode==='title'
    range('audio','master','Общая громкость')
    if(!title)proxy('audio',winter?'audio':'southAudio','Звук')
    proxy('audio',title?'titleMusic':'music','Музыка')
    range('audio','music','Громкость музыки')
    range('audio','intro','Громкость заставки')
    const graphics=by(winter?'fx':title?'titleGraphics':'southGraphics')
    const picker=add('video','<label class="profile">Графика<select data-setting="profile" aria-label="Графика"></select></label>').querySelector('select')
    Object.entries(KordaPro.labels).forEach(([i,text])=>picker.add(new Option(text,i)))
    picker.value=KordaPro.read()
    picker.onchange=()=>graphics.setProfile(Number(picker.value))
    add('video','<small>MEDIUM — классические пиксели. PRO — лёгкая пикселизация, объёмный свет, детальные тени и отражения.</small>')
    if(!title)proxy('video',winter?'view':'southView','Камера')
    if(mode==='game')proxy('video','southCam','Фоторежим',true)
    const root=location.ancestorOrigins?.[0]===location.origin?window.parent.document:document
    if(root.fullscreenEnabled){
      const sync=option('video','fullscreen','На весь экран',()=>root.fullscreenElement?'Вкл':'Выкл',()=>{
        const result=root.fullscreenElement?root.exitFullscreen():root.documentElement.requestFullscreen()
        result.then(sync,()=>{add('video','<small>Браузер заблокировал полноэкранный режим.</small>')})
      })
      root.addEventListener('fullscreenchange',sync)
      panel.addEventListener('close',()=>root.removeEventListener('fullscreenchange',sync),{once:true})
    }
    range('controls','look','Камера по горизонтали')
    range('controls','vertical','Камера по вертикали')
    if(!KordaPro.desktop||navigator.maxTouchPoints)range('controls','swipe','Длина свайпа')
    option('general','motion','Анимация меню',()=>values.motion?'Вкл':'Выкл',()=>{
      change('motion',1-values.motion)
      panel.classList.toggle('still',!values.motion)
    })
    option('controls','invert','Инверсия по вертикали',()=>values.invert?'Вкл':'Выкл',()=>change('invert',1-values.invert))
    const hints=KordaPro.desktop?
      [['Движение','W A S D'],['Бег','Shift'],['Прыжок','Пробел'],['Орлиное зрение','F'],['Шприц','H'],['Рюкзак','I'],['Камера','C'],['Фоторежим','O']]:
      [['Движение','Левый стик'],['Бег','Удерживай справа'],['Прыжок','Смахни вверх справа'],['Перекат','Смахни вниз справа'],['Рюкзак','Нажми на портрет']]
    add('controls','<dl>'+hints.map(([what,key])=>'<dt>'+what+'</dt><dd>'+key+'</dd>').join('')+'</dl>')
    if(mode==='game'){
      proxy('general','daySetting','Время')
      proxy('general','rainSetting','Погода')
      proxy('general','southPeace','Без врагов')
    }
    if(!winter)proxy('general',title?'titleFly':'southExit','Свободная камера',true)
    const chapters=add('general',`<details><summary>Этап игры</summary><form><div class="journey"><select aria-label="Глава"></select>
      <select aria-label="Этап"></select><button class="launch">Перейти →</button></div>
      <small>Переход заменит текущий прогресс. Ручное сохранение останется.</small></form></details>`)
    chapters.open=innerHeight>540
    const form=chapters.querySelector('form')
    const [region,stage]=form.querySelectorAll('select')
    region.add(new Option('Зимний пролог','winter'))
    region.add(new Option('Остров Корда','island'))
    region.value=winter?'winter':'island'
    region.onchange=()=>{
      const list=region.value==='winter'?winterStages:islandStages
      stage.replaceChildren(...list.map(([id,text])=>{
        const option=new Option(text,id)
        option.disabled=!unlocked(id)
        if(option.disabled)option.text+=' · закрыто'
        return option
      }))
      let current=winter?get(checkpoint):location.hash.slice(1)
      if(region.value==='island'&&!winter){
        try{
          const state=JSON.parse(get('go2.delivery.2'))
          if(state&&!state.done)current='beach'
          if(state?.next<=6)current='mission'+state.next
        }catch{}
      }
      if(valid(list,current))stage.value=current
    }
    region.onchange()
    form.onsubmit=e=>{
      e.preventDefault()
      if(!unlocked(stage.value))return
      if(!confirm('Перейти на этап «'+stage.selectedOptions[0].text+'» и заменить текущий прогресс?'))return
      location.replace((region.value==='winter'?'./winter.html':'./')+'?chapterStart=1#'+stage.value)
    }
    const creative=document.createElement('details')
    creative.innerHTML='<summary>Творческий режим · Выдать предмет</summary><div class="journey"><select aria-label="Предмет"></select><button>Выдать</button></div><small role="status"></small>'
    const list=creative.querySelector('select')
    for(const [id,[name,,count]] of Object.entries(Arsenal.catalog))
      list.add(new Option(name+(count>1?' ×'+count:''),id))
    if(Arsenal.coins)list.add(new Option('Дублоны ×20','coins'))
    creative.querySelector('button').onclick=()=>{
      const id=list.value
      if(id==='coins'){creative.querySelector('small').textContent='Дублоны · '+Arsenal.coins();return}
      creative.querySelector('small').textContent=Arsenal.give(id)?
        Arsenal.catalog[id][0]+' · в рюкзаке '+Arsenal.qty(id):'Уже есть'
    }
    for(const entry of [creative,chapters])entry.ontoggle=()=>{
      if(entry.open&&entry.closest('dialog[open]'))entry.scrollIntoView({block:'nearest'})
    }
    rows('general').append(creative)
    panel.showModal()
    animate(performance.now())
  }
  window.addEventListener('keydown',e=>{
    if(!document.getElementById('goSettings'))return
    e.stopImmediatePropagation()
    if(e.key==='Escape'){
      e.preventDefault()
      const panel=document.getElementById('goSettings')
      if(!e.repeat)(panel.querySelector('section:not([hidden]) .collapse')||panel.querySelector('.leave')).click()
    }
    const nav=e.target.closest?.('[data-tab]')
    if(nav&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      const buttons=[...document.querySelectorAll('#goSettings [data-tab]')]
      buttons[(buttons.indexOf(nav)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()
    }
  },true)
  return {settings,ready,destination,brand,master,
    get masterLevel(){return values.master/100},get musicLevel(){return values.music/100},
    get introLevel(){return values.intro/100},get motion(){return !!values.motion},
    get swipe(){return values.swipe/100},
    get lookX(){return values.look/100},get lookY(){return values.vertical/(values.invert?-100:100)}}
})()
