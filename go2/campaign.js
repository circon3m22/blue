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
  function settings(mode,back){
    const by=id=>document.getElementById(id)
    const panel=document.createElement('dialog')
    panel.id='goSettings'
    panel.dataset.screen=mode
    panel.setAttribute('aria-labelledby','goHeading')
    panel.innerHTML=`<div class="sheet"><div class="mast"><b>GO 2</b><h2 id="goHeading">НАСТРОЙКИ</h2><button class="leave">Назад</button></div>
      <div class="groups"></div><form><h3>ЭТАП ИГРЫ</h3><div class="journey"><select aria-label="Глава"></select><select aria-label="Этап"></select><button class="launch">Перейти ▸</button></div>
      <small>Переход заменит текущий прогресс. Ручное сохранение останется.</small></form></div>`
    const canvas=document.createElement('canvas')
    canvas.className='scenery'
    canvas.setAttribute('aria-hidden','true')
    panel.prepend(canvas)
    document.body.append(panel)
    const scenery=blueReel(canvas)
    scenery.resize(false)
    scenery.menu(2,performance.now()+500)
    const icons={
      sound:'M0 5H3V4H5V2H7V12H5V10H3V9H0Z M9 4H11V10H9Z M12 2H14V12H12Z',
      music:'M3 2H13V11H12V12H9V9H11V5H5V12H4V13H0V10H3Z',
      display:'M0 1H14V10H8V11H11V13H3V11H6V10H0ZM2 3V8H12V3Z',
      view:'M0 5H2V3H4V2H10V3H12V5H14V9H12V11H10V12H4V11H2V9H0ZM3 5V9H5V10H9V9H11V5H9V4H5V5ZM6 5H8V9H6Z',
      sun:'M6 0H8V3H6ZM6 11H8V14H6ZM0 6H3V8H0ZM11 6H14V8H11ZM4 5H5V4H9V5H10V9H9V10H5V9H4Z',
      cloud:'M0 5H3V3H5V2H9V4H11V5H14V9H0ZM2 10H4V13H2ZM6 10H8V12H6ZM10 10H12V13H10Z',
      arrow:'M2 1H5V3H7V5H9V6H11V8H9V9H7V11H5V13H2V10H4V8H6V6H4V4H2Z'
    }
    const symbols={audio:'sound',southAudio:'sound',music:'music',titleMusic:'music',southGraphics:'display',titleGraphics:'display',fx:'display',southView:'view',view:'view',daySetting:'sun',rainSetting:'cloud'}

    const close=()=>{panel.close();panel.remove();back()}
    panel.querySelector('.leave').onclick=close
    panel.oncancel=e=>{e.preventDefault();close()}
    const groups=panel.querySelector('.groups')
    function group(name,ids){
      const section=document.createElement('section')
      section.innerHTML='<h3>'+name+'</h3>'
      for(const id of ids){
        const source=by(id)
        if(!source||source.hidden)continue
        const proxy=document.createElement('button')
        proxy.dataset.setting=id
        proxy.innerHTML='<svg viewBox="0 0 14 14" aria-hidden="true"><path fill-rule="evenodd" d="'+icons[symbols[id]||'arrow']+'"/></svg><span></span><output></output>'
        const label=()=>{
          const text=['view','southView'].includes(id)
          ?'Камера · '+(source.classList.contains('on')?'сверху':'3D')
          :['audio','southAudio'].includes(id)
          ?'Звук · '+(source.getAttribute('aria-pressed')==='true'?'выкл':'вкл')
          :source.textContent.trim()||source.getAttribute('aria-label')||
           (symbols[id]==='display'?'Графика · '+KordaPro.labels[KordaPro.read()]:'Музыка')
          const [name,...value]=text.split(' · ')
          proxy.querySelector('span').textContent=name
          proxy.querySelector('output').textContent=value.join(' · ')
        }
        label()
        proxy.onclick=()=>{
          if(['southCam','southExit','titleFly','peace'].includes(id)){
            panel.close();panel.remove();source.click()
          }else{source.click();label()}
        }
        section.append(proxy)
      }
      groups.append(section)
    }
    if(mode==='winter')group('ЗВУК И ЭКРАН',['audio','music','fx','view'])
    else if(mode==='title')group('ЗВУК И ЭКРАН',['titleMusic','titleGraphics','titleFly'])
    else{
      group('ЗВУК И ЭКРАН',['southAudio','music','southGraphics','southView','southCam'])
      group('МИР',['daySetting','rainSetting','southPeace','southExit'])
    }
    const help=document.createElement('small')
    help.textContent=KordaPro.desktop?'Пробел — прыжок    ·    F — зоркий глаз    ·    O — фото    ·    P — графика':'PRO даёт объёмный свет, мягкие тени и отражения. При низкой частоте кадров выбери «Пиксели».'
    groups.after(help)
    const [region,stage]=panel.querySelectorAll('select')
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
    panel.querySelector('form').onsubmit=e=>{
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
    creative.ontoggle=()=>{if(creative.open)creative.scrollIntoView({block:'nearest'})}
    panel.querySelector('.sheet').append(creative)
    panel.showModal()
  }
  window.addEventListener('keydown',e=>{
    if(!document.getElementById('goSettings'))return
    e.stopImmediatePropagation()
    if(e.key==='Escape'){e.preventDefault();document.querySelector('#goSettings .leave').click()}
  },true)
  return {settings,ready,destination}
})()
