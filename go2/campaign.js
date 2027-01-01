// Runs before either world reads its save. Only GO 2 owns these keys.
const Campaign=(()=>{
  const winter=location.pathname.endsWith('/winter.html')
  const progress=['go2.armory.1','go2.rescue.1','go2.delivery.2','go2.journal.1','go2.keep.1','go2.started','go2.save.auto','go2.storyjournal.1','go2.outposts.2','go2.world-events.1','go2.destruction.1']
  const storage=globalThis.Go2Storage
  const atomic=(fn)=>storage?storage.transaction(fn,{allowVolatile:true}):fn()
  const validateSlot=data=>storage?storage.validateSlot(data):!!data&&(typeof data.winter==='string'||Array.isArray(data.p)&&data.p.length===3&&data.p.every(Number.isFinite)&&Array.isArray(data.state)&&data.state.length===3)
  const checkpoint='go2.winter.1',version='go2.campaign.1'
  const cameraKey='go2-camera-view'
  let sessionCamera
  function cameraTop(){return sessionCamera??get(cameraKey)!=='3d'}
  function setCamera(top){
    sessionCamera=!!top
    try{localStorage.setItem(cameraKey,top?'top':'3d')}catch{}
    document.dispatchEvent(new CustomEvent('go2camera',{detail:{top:!!top}}))
  }
  const get=k=>{try{return localStorage.getItem(k)}catch{return null}}
  function reset(all){
    return atomic(()=>{
      for(const key of [...progress,checkpoint,'go2.winter.date'])localStorage.removeItem(key)
      if(all)localStorage.removeItem('go2.save.manual')
      localStorage.setItem(version,'winter')
    })
  }
  if(!get(version)){
    try{
      if(storage){
        // A missing phase is not consent to start over. In particular a
        // confirmed legacy transfer may have already removed its local copy.
        // Infer only the route; keep every other key in the selected branch.
        let slot
        try{slot=JSON.parse(get('go2.save.auto')||'null')}catch{}
        const island=validateSlot(slot)&&slot?.p||get('go2.delivery.2')||get('go2.keep.1')||
          !get(checkpoint)&&(get('go2.started')==='1'||Number(get('go2.rescue.1'))>0)
        atomic(()=>localStorage.setItem(version,island?'island':'winter'))
      }else reset(!new URLSearchParams(location.search).has('chapterStart'))
    }catch{}
  }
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
    ['mission6','06  Эхо перевала'],['castle','Замок'],['nests','Гнёзда скебобов'],
    ['rail','Последняя смена'],['tide','Под обратной волной'],['zenith','Небо под ногами'],['beacon','Финал · Город под маяком']]
  const lineStages=['rail','tide','zenith']
  const valid=(list,id)=>list.some(([key])=>key===id)
  function unlocked(id){
    if(id!=='beacon'&&!lineStages.includes(id)&&!/^mission|^(castle|nests)$/.test(id))return true
    try{
      const data=JSON.parse(get('go2.delivery.2')),keep=JSON.parse(get('go2.keep.1'))
      if(id==='beacon')return !!(keep?.eyrie?.line?.complete||keep?.ending?.complete)
      if(!data?.done)return false
      if(lineStages.includes(id))return !!keep?.eyrie?.done&&(keep.eyrie.line?.chapter||0)>=lineStages.indexOf(id)
      if(id==='nests')return !!keep?.end
      if(id==='castle')return data.next>=7||!!keep?.started
      return Number(id.slice(7))<=(data.next||2)
    }catch{return false}
  }
  const winterPoint=id=>winterStages.find(([key])=>key===id)
  const stamp='go2.winter.date'
  function markWinter(stage){
    atomic(()=>{localStorage.setItem(checkpoint,stage);localStorage.setItem(stamp,String(Date.now()))})
  }
  function winterAuto(){
    const point=winterPoint(get(checkpoint))
    if(point&&get(version)==='winter')return {winter:point[0],place:'Пролог · '+point[1],date:Number(get(stamp))}
  }
  function restoreWinter(data){
    // Winter precedes the island. Even legacy slots must start with a clean coast.
    const apply=()=>{
      const wallet=storage?.restoreJournal?.(null)??null
      progress.forEach(k=>localStorage.removeItem(k))
      if(wallet!==null)localStorage.setItem('go2.journal.1',wallet)
      if(data.arsenal)localStorage.setItem('go2.armory.1',JSON.stringify(data.arsenal))
      if(data.storyJournal!=null)localStorage.setItem('go2.storyjournal.1',data.storyJournal)
      markWinter(data.winter)
      localStorage.setItem(version,'winter')
    }
    if(storage)return atomic(apply)
    const keys=[...progress,checkpoint,version,stamp],before=keys.map(get)
    try{apply()}catch(error){
      keys.forEach(k=>localStorage.removeItem(k))
      before.forEach((v,i)=>{if(v!==null)localStorage.setItem(keys[i],v)})
      throw error
    }
  }
  function saveWinter(){
    const [stage,name]=winterPoint(get(checkpoint))||winterPoint(location.hash.slice(1))||winterStages[0]
    try{
      localStorage.setItem('go2.save.manual',JSON.stringify({schema:2,winter:stage,place:'Пролог · '+name,date:Date.now(),arsenal:Arsenal.state,storyJournal:get('go2.storyjournal.1')}))
      return !storage||storage.canWrite
    }catch{return false}
  }
  if(winter&&new URLSearchParams(location.search).has('manual')){
    try{
      const data=JSON.parse(get(new URLSearchParams(location.search).get('slot')==='previous'?'go2.save.previous':'go2.save.manual'))
      if(validateSlot(data)&&winterPoint(data?.winter)&&String(data.date)===new URLSearchParams(location.search).get('manual')){
        restoreWinter(data)
        history.replaceState(null,'',route(location.pathname+'#'+data.winter))
      }
    }catch{}
  }
  function route(target){
    const next=new URL(target,location.href),current=new URL(location.href)
    for(const key of ['v','go2.r','go2.retry'])
      if(!next.searchParams.has(key)&&current.searchParams.has(key))
        next.searchParams.set(key,current.searchParams.get(key))
    return next.pathname+next.search+next.hash
  }
  // An import or mode switch commits a new active branch. A fragment-only
  // navigation would leave this document pinned to the old branch/epoch.
  function navigateReload(target){
    const next=new URL(route(target),location.href),current=new URL(location.href)
    const destination=next.pathname+next.search+next.hash
    if(typeof window!=='undefined'&&window.go2Journey?.navigate?.(window,next.href))return
    if(next.origin===current.origin&&next.pathname===current.pathname&&next.search===current.search){
      history.replaceState(null,'',destination)
      location.reload()
    }else location.assign(next.href)
  }
  // Destructive "new game" is only authorised by the confirmed menu action.
  // Shared links and browser history must not silently erase the current run.
  const newIntentKey='go2.newgame.intent'
  function readNewIntent(){
    try{const data=JSON.parse(sessionStorage.getItem(newIntentKey)||'null');if(data)return data}catch{}
    try{return window.top.__go2NewGameIntent||null}catch{return null}
  }
  function clearNewIntent(){try{sessionStorage.removeItem(newIntentKey)}catch{}try{delete window.top.__go2NewGameIntent}catch{}}
  function newGameRoute(){
    const token=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
    const data={token,until:Date.now()+600000,mode:storage?.mode||'campaign'}
    try{sessionStorage.setItem(newIntentKey,JSON.stringify(data))}catch{}
    try{window.top.__go2NewGameIntent=data}catch{}
    if(storage&&readNewIntent()?.token!==token)return null
    return route('./winter.html?chapterStart=new&go2.newToken='+encodeURIComponent(token)+'#intro:approach')
  }
  const linked=!!location.hash
  let hash=location.hash.slice(1)
  const chapterParams=new URLSearchParams(location.search)
  const stageSelection=chapterParams.get('chapterStart')==='select'
  let newAuthorized=true
  if(storage&&chapterParams.get('chapterStart')==='new'){
    const intent=readNewIntent(),token=chapterParams.get('go2.newToken')
    newAuthorized=!!token&&intent?.token===token&&Number.isFinite(intent.until)&&Date.now()<=intent.until&&intent.mode===storage.mode
    if(newAuthorized)clearNewIntent()
    else{
      hash=''
      if(get(version)==='island')location.replace(route('./'+destination()))
      else{hash=valid(winterStages,get(checkpoint))?get(checkpoint):'';history.replaceState(null,'',route(location.pathname+(hash?'#'+hash:'')))}
    }
  }
  if(!winter&&!unlocked(hash)&&!stageSelection){
    hash=''
    history.replaceState(null,'',route(location.pathname))
  }
  if(newAuthorized&&chapterParams.has('chapterStart')&&valid(winter?winterStages:islandStages,hash)){
    // One storage transaction includes branch selection, checkpoint backup,
    // reset and initial mission state. Explicit replays never touch campaign.
    try{
      atomic(()=>{
        if(storage&&(stageSelection||new URLSearchParams(location.search).get('chapterStart')!=='new')){
          const result=storage.enterMode('replay',{activate:true});if(!result.ok)throw Error(result.message)
        }
        const keep=get('go2.keep.1'),carry={}
        if(stageSelection){
          const last=winterAuto()
          let arsenal
          try{arsenal=JSON.parse(get('go2.armory.1'))}catch{}
          const snapshot=last?JSON.stringify({...last,arsenal,storyJournal:get('go2.storyjournal.1')}):get('go2.save.auto')
          if(snapshot)localStorage.setItem('go2.save.previous',snapshot)
          let book
          try{book=JSON.parse(get('go2.delivery.2'))}catch{}
          for(const field of ['med','opened','outposts'])if(book?.[field]!=null)carry[field]=book[field]
          for(const key of ['go2.rescue.1','go2.delivery.2','go2.keep.1','go2.started','go2.save.auto','go2.storyjournal.1',checkpoint])localStorage.removeItem(key)
          localStorage.setItem(version,winter?'winter':'island')
          if(Object.keys(carry).length)localStorage.setItem('go2.delivery.2',JSON.stringify({...carry,stage:-1}))
        }else reset(false)
        if(!winter&&hash!=='arrival'&&hash!=='beach'){
          const next=Number(hash.slice(7))||7
          if(hash==='beacon'&&stageSelection){
            localStorage.setItem('go2.keep.1',JSON.stringify({end:true,started:true,bossHP:0,flags:{'r5!':true},
              eyrie:{saved:7,dead:{boss:true,court4:true,'court-4':true},done:true,line:{chapter:2,step:6,complete:true}},ending:{step:0}}))
          }else if(lineStages.includes(hash)&&stageSelection){
            const chapter=lineStages.indexOf(hash)
            localStorage.setItem('go2.keep.1',JSON.stringify({end:true,started:true,bossHP:0,flags:{'r5!':true},
              eyrie:{saved:7,dead:{boss:true,court4:true,'court-4':true},done:true,line:{chapter,step:0}}}))
          }else if(hash==='nests'&&stageSelection){
            localStorage.setItem('go2.keep.1',JSON.stringify({end:true,started:true,bossHP:0,flags:{'r5!':true},eyrie:{saved:0,dead:{},done:false}}))
          }else if(next===7&&keep&&!stageSelection)localStorage.setItem('go2.keep.1',keep)
          localStorage.setItem('go2.rescue.1','15')
          localStorage.setItem('go2.delivery.2',JSON.stringify({...carry,done:true,club:true,dead:31,next,stage:-1}))
        }
      })
      history.replaceState(null,'',route(location.pathname+'#'+hash))
    }catch(error){
      // A refused write cannot leave a half-initialised new mission URL.
      console.warn('GO2 stage selection was not saved',error?.message||error)
      hash='';history.replaceState(null,'',route(location.pathname))
    }
  }
  // The journal script precedes Campaign in both game documents. A chapter
  // transaction may switch branches, restore a winter slot or reset the run.
  // Read its committed journal before the first new objective/radio is written.
  globalThis.StoryJournal?.reload?.()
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
    if(validateSlot(slot)&&Array.isArray(slot.p))return '#load-auto'
    return get('go2.delivery.2')?'#beach':'#arrival'
  }
  if(!winter&&linked){
    if(!hash){
      const target=destination()
      if(target.startsWith('#'))history.replaceState(null,'',target)
      else location.replace(route(target))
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
  const values={resolution:90,master:100,music:100,intro:100,sfx:100,ambient:100,radio:100,look:100,vertical:100,swipe:100,invert:0,motion:1,classicPixels:0,explicitTouch:0,uiScale:100,fullscreen:0}
  const limits={resolution:[50,100],look:[25,200],vertical:[25,200],swipe:[50,175],invert:[0,1],motion:[0,1],classicPixels:[0,1],explicitTouch:[0,1],uiScale:[100,130],fullscreen:[0,1]}
  let challenge=get('go2.pref.challenge')==='challenge'?'challenge':'story'
  function setChallenge(mode){challenge=mode==='challenge'?'challenge':'story';try{localStorage.setItem('go2.pref.challenge',challenge)}catch{} }
  for(const key in values){
    const value=Number(get('go2.pref.'+key)??values[key])
    const [min,max]=limits[key]||[0,100]
    if(Number.isFinite(value))values[key]=Math.max(min,Math.min(max,value))
  }
  function applyUI(){
    const root=globalThis.document?.documentElement
    root?.classList?.toggle?.('go2-explicit-touch',!!values.explicitTouch)
    root?.style?.setProperty?.('--go2-ui-scale',values.uiScale/100)
  }
  applyUI()
  const buses=new Map()
  function writeGain(param,value,ctx,seconds=.025){
    if(globalThis.KordaMix?.applyGain)KordaMix.applyGain(param,value,ctx,seconds)
    else{const now=ctx.currentTime;param.cancelScheduledValues(now);param.setValueAtTime(value,now)}
  }
  function master(context){
    if(!buses.has(context)){
      const node=context.createGain()
      node.gain.value=window.go2Standby?0:values.master/100
      if(window.go2Standby)window.addEventListener('go2land',()=>{
        writeGain(node.gain,values.master/100,context,.12)
      },{once:true})
      // Pause suspends this context, so a slider move is silent until play
      // continues. Put the saved levels back the moment audio actually runs.
      context.addEventListener('statechange',()=>{
        if(context.state!=='running'||window.go2Standby)return
        writeGain(node.gain,values.master/100,context,.02)
        window.dispatchEvent(new Event('go2volume'))
      })
      if(globalThis.KordaMix)KordaMix.connectMaster(context,node);else node.connect(context.destination)
      // The shell outlives this document. Detach loops on chapter changes.
      window.addEventListener('pagehide',event=>{if(!event.persisted){globalThis.KordaMix?.detachMaster?.(node);node.disconnect()}})
      buses.set(context,node)
    }
    return buses.get(context)
  }
  function change(key,value){
    values[key]=value
    try{localStorage.setItem('go2.pref.'+key,value)}catch{}
    if(key==='master')for(const [ctx,bus] of buses){
      if(ctx.state==='closed')buses.delete(ctx)
      else writeGain(bus.gain,value/100,ctx)
    }
    if(['music','master','intro','sfx','ambient','radio'].includes(key))window.dispatchEvent(new Event('go2volume'))
    if(key==='classicPixels')window.dispatchEvent(new Event('go2ink'))
    if(key==='explicitTouch'||key==='uiScale')applyUI()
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
      <div class="mast">
      <button class="leave" aria-label="Закрыть настройки" title="Закрыть">
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M0 0h3v2h2v2h2V2h2V0h3v3h-2v2H8v2h2v2h2v3H9v-2H7V8H5v2H3v2H0V9h2V7h2V5H2V3H0Z"/></svg>
      </button></div>
      <div class="settingsBody">
        <nav aria-labelledby="goHeading"><h2 id="goHeading" aria-label="Настройки"><svg viewBox="0 0 262 52">${brand()}</svg></h2>
          ${Object.entries(categories).map(([id,[label,path]])=>`<button data-tab="${id}" aria-controls="prefs-${id}" aria-expanded="false">
            <svg viewBox="0 0 16 16" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/></svg>${label.toUpperCase()}<i></i></button>`).join('')}
        </nav>
        <div class="stage">
          ${Object.entries(categories).map(([id,[label]])=>`<section id="prefs-${id}" hidden aria-label="${label}">
            <div class="rows"></div></section>`).join('')}
        </div>
      </div></div>`
    document.body.append(panel)
    const reduce=matchMedia('(prefers-reduced-motion: reduce)')
    panel.classList.toggle('still',!values.motion)
    let closing=false
    const tabs=[...panel.querySelectorAll('[data-tab]')]
    function select(tab){
      if(closing)return
      for(const button of tabs){
        button.setAttribute('aria-expanded',String(tab===button))
        const section=by('prefs-'+button.dataset.tab)
        section.hidden=tab!==button
        if(!section.hidden)section.scrollTop=0
      }
    }
    function close(){
      if(closing)return
      closing=true
      panel.classList.add('closing')
      const finish=()=>{panel.close();panel.remove();back()}
      if(reduce.matches||!values.motion)finish()
      else setTimeout(finish,165)
    }
    for(const tab of tabs)tab.onclick=()=>select(tab)
    panel.querySelector('.leave').onclick=close
    panel.oncancel=e=>{e.preventDefault();close()}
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
        if(leave){panel.close();panel.remove();KordaTitle.leaveSettings()}
        source.click()
      })
    }
    const title=mode==='title'
    range('audio','master','Общая громкость')
    if(!title)proxy('audio',winter?'audio':'southAudio','Звук')
    proxy('audio',title?'titleMusic':'music','Музыка')
    range('audio','music','Громкость музыки')
    range('audio','intro','Громкость заставки')
    range('audio','sfx','Звуковые эффекты')
    range('audio','ambient','Окружение')
    range('audio','radio','Рация')
    const graphics=by(winter?'fx':title?'titleGraphics':'southGraphics')
    const picker=add('video','<label class="profile">Графика<select data-setting="profile" aria-label="Графика"></select></label>').querySelector('select')
    Object.entries(KordaPro.labels).forEach(([i,text])=>picker.add(new Option(text,i)))
    picker.value=KordaPro.read()
    picker.onchange=()=>graphics.setProfile(Number(picker.value))
    range('video','resolution','Масштаб рендера')
    option('video','classicPixels','Классическая сетка пикселей',()=>values.classicPixels?'Вкл':'Выкл',()=>change('classicPixels',1-values.classicPixels))
    add('video','<small>MEDIUM — классические пиксели. PRO — объёмный свет и отражения. PRO+ — более точные тени, лучи и отражения. Высокая нагрузка на графику.</small>')
    const cam=add('video','<label class="profile">Камера<select data-setting="camera" aria-label="Камера"><option value="top">Сверху</option><option value="3d">3D</option></select></label>').querySelector('select')
    cam.value=cameraTop()?'top':'3d'
    cam.onchange=()=>setCamera(cam.value==='top')
    add('video','<small>3D: нажмите на игровое поле для управления мышью, ESC освобождает курсор. На телефоне ведите пальцем по свободной правой части экрана.</small>')
    option('general','photo','Фоторежим',()=> '→',()=>{
      panel.close();panel.remove()
      KordaTitle.photo()
    })
    const storage=globalThis.Go2Storage
    if(storage){
      const modes={campaign:'Кампания',replay:'Повтор главы',creative:'Творческий режим'}
      add('general','<small class="activeMode">Режим: '+(modes[storage.mode]||modes.campaign)+'</small>')
      if(storage.mode!=='campaign')option('general','returnCampaign','Вернуться к кампании',()=> '→',()=>{
        const result=storage.returnCampaign();if(result.ok)navigateReload('./');else add('general','<small role="status"></small>').textContent=result.message
      })
      const saveTools=add('general','<details><summary>Облачные сохранения BLUE</summary><p role="status" class="saveHealthText"></p><div class="saveTools"><button type="button" data-save="retry">Повторить запись</button><button type="button" data-save="export">Скачать сейв</button><label class="importSlot">Импортировать сейв<input data-save="import" type="file" accept=".json,application/json"></label></div><small>Копия содержит все три режима: кампанию, повтор главы и творчество. Импорт заменяет прогресс всех режимов. Текущий баланс дублонов в кампании не меняется. Сначала скачайте текущую копию.</small></details>')
      const health=saveTools.querySelector('.saveHealthText'),retry=saveTools.querySelector('[data-save=retry]'),input=saveTools.querySelector('input'),download=saveTools.querySelector('[data-save=export]')
      const state=()=>{const v=storage.status;health.textContent=v.state==='ok'?'Прогресс синхронизируется с аккаунтом BLUE.':v.message||'Запись пока недоступна.';retry.hidden=v.state==='ok'}
      addEventListener('go2storagehealth',state);addEventListener('go2storagechange',state);panel.addEventListener('close',()=>{removeEventListener('go2storagehealth',state);removeEventListener('go2storagechange',state)},{once:true});state()
      retry.onclick=async()=>{const r=await storage.retry();state();if(r?.message)health.textContent=r.message}
      download.onclick=()=>{try{const blob=new Blob([storage.exportSave()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='KNOPIK_GO2-save-all.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){health.textContent='Не удалось скачать сейв. '+String(e.message||e)}}
      input.onchange=async()=>{const file=input.files?.[0];if(!file)return;try{if(file.size>16*1024*1024)throw Error('Файл слишком большой');const json=await file.text();if(!confirm('Импортировать эту копию игры? Будет заменён весь прогресс KNOPIK GO2 во всех трёх режимах: кампания, повтор главы и творчество. Баланс дублонов в кампании останется текущим. Рекомендуем сначала скачать текущий сейв. Продолжить?'))return;const r=await storage.importSave(json);health.textContent=r.message;if(r.ok)navigateReload('./')}catch(e){health.textContent=String(e.message||e)}finally{input.value=''}}
    }
    const chapters=add('general','<details><summary>Повтор главы · возможны спойлеры</summary><div class="journey"><select aria-label="Этап"></select><button class="launch">Перейти</button></div><small>Доступны все главы, включая непройденные. Повтор идёт отдельно от основной кампании.</small></details>')
    const stage=chapters.querySelector('select')
    for(const [path,name,list] of [['winter.html','Зимний пролог',winterStages],['','Остров Корда',islandStages]]){
      const group=document.createElement('optgroup')
      group.label=name
      for(const [id,label] of list)group.append(new Option(label,'./'+path+'?chapterStart=select#'+id))
      stage.append(group)
    }
    stage.value='./'+(winter?'winter.html':'')+'?chapterStart=select#'+(winter?get(checkpoint)||winterStages[0][0]:hash||'arrival')
    if(!stage.value)stage.selectedIndex=0
    chapters.querySelector('button').onclick=()=>{
      if(confirm('Повторить выбранную главу? Возможны спойлеры. Основной прогресс останется в кампании.')){const launch=()=>navigateReload(stage.value);if(window.go2LandscapeAction)window.go2LandscapeAction(launch);else launch()}
    }
    const root=location.ancestorOrigins?.[0]===location.origin?window.parent.document:document
    if(root.fullscreenEnabled){
      const sync=option('video','fullscreen','На весь экран',()=>root.fullscreenElement?'Вкл':'Выкл',()=>{
        const result=root.fullscreenElement?root.exitFullscreen():root.documentElement.requestFullscreen()
        result.then(sync,()=>{add('video','<small>Браузер заблокировал полноэкранный режим.</small>')})
      })
      root.addEventListener('fullscreenchange',sync)
      panel.addEventListener('close',()=>root.removeEventListener('fullscreenchange',sync),{once:true})
    }
    option('controls','explicitTouch','Явные кнопки бега / прыжка / переката',()=>values.explicitTouch?'Вкл':'Выкл',()=>change('explicitTouch',1-values.explicitTouch))
    range('general','uiScale','Размер интерфейса')
    option('general','challenge','Сложность боя',()=>challenge==='challenge'?'Сложный':'Обычный',()=>setChallenge(challenge==='challenge'?'story':'challenge'))
    add('general','<small>Обычный — сахуры медленнее, урон боссу сохраняется. Сложный — быстрые атаки, после поражения фаза босса начинается заново. Кольчуга и панцирь замедляют бег на 6% и 10%.</small>')
    option('general','autoFullscreen','Полный экран при запуске',()=>values.fullscreen?'Вкл':'Выкл',()=>change('fullscreen',1-values.fullscreen))
    range('controls','look','Камера по горизонтали')
    range('controls','vertical','Камера по вертикали')
    if(!KordaPro.desktop||navigator.maxTouchPoints)range('controls','swipe','Длина свайпа')
    option('general','motion','Анимация меню',()=>values.motion?'Вкл':'Выкл',()=>{
      change('motion',1-values.motion)
      panel.classList.toggle('still',!values.motion)
    })
    option('controls','invert','Инверсия по вертикали',()=>values.invert?'Вкл':'Выкл',()=>change('invert',1-values.invert))
    const hints=KordaPro.desktop?Go2UI.desktop:Go2UI.touch
    add('controls','<dl>'+hints.map(([what,key])=>'<dt>'+what+'</dt><dd>'+key+'</dd>').join('')+'</dl>')
    if(mode==='game'){
      proxy('general','daySetting','Время')
      proxy('general','rainSetting','Погода')
      proxy('general','southPeace','Без врагов')
    }
    if(!winter)proxy('general',title?'titleFly':'southExit','Свободная камера',true)
    chapters.ontoggle=()=>{if(chapters.open)chapters.scrollIntoView({block:"nearest"})}
    // Item grants are never available in the canonical story or replay mode.
    if(storage&&storage.mode!=='creative')option('general','creative','Творческий режим',()=> '→',()=>{
      if(!confirm('Открыть отдельную творческую копию? Основная кампания останется нетронутой.'))return
      const result=storage.enterMode('creative');if(result.ok)navigateReload('./');else add('general','<small role="status"></small>').textContent=result.message
    })
    if(storage?.mode==='creative'){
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
    creative.ontoggle=()=>{
      if(creative.open&&creative.closest('dialog[open]'))creative.scrollIntoView({block:'nearest'})
    }
    rows('general').append(creative)
    }
    if(storage&&window.top.Go2CloudGate?.resetAndExit){
      const reset=add('general','<button class="option" data-setting="resetProgress"><span>Полный сброс прогресса</span><output>×</output></button>')
      reset.onclick=()=>{
        const prompt=document.createElement('dialog')
        prompt.id='resetProgress';prompt.className='palmScreen'
        prompt.setAttribute('aria-labelledby','resetHeading')
        prompt.innerHTML=`<section><h2 id="resetHeading">Сбросить весь прогресс?</h2>
          <p>Из облака BLUE исчезнут все сохранения GO2, включая повтор глав, творчество, предметы и дублоны. Отменить сброс нельзя.</p>
          <p>Вы вернётесь в лаунчер. При следующем запуске игра начнётся с заставки и зимнего пролога.</p>
          <div><button autofocus>Отмена</button><button data-erase>Сбросить и выйти</button></div></section>`
        panel.append(prompt)
        prompt.onclose=()=>{prompt.remove();window.go2PanelLight?.()}
        prompt.querySelector('button').onclick=()=>prompt.close()
        prompt.querySelector('[data-erase]').onclick=()=>{
          prompt.close()
          window.top.Go2CloudGate.resetAndExit()
        }
        prompt.showModal();window.go2PanelLight?.()
      }
    }
    panel.showModal()
    select(tabs[0])
    tabs[0].focus({preventScroll:true})
  }
  window.addEventListener('keydown',e=>{
    if(!document.getElementById('goSettings')||document.getElementById('resetProgress'))return
    e.stopImmediatePropagation()
    if(e.key==='Escape'){
      e.preventDefault()
      const panel=document.getElementById('goSettings')
      if(!e.repeat)panel.querySelector('.leave').click()
    }
    const nav=e.target.closest?.('[data-tab]')
    if(nav&&['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      const buttons=[...document.querySelectorAll('#goSettings [data-tab]')]
      buttons[(buttons.indexOf(nav)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()
    }
  },true)
  return {route,validateSlot,newGameRoute,cameraTop,setCamera,get resolution(){return values.resolution/100},winterPoint,saveWinter,markWinter,winterAuto,settings,ready,destination,brand,master,
    get masterLevel(){return values.master/100},get musicLevel(){return values.music/100},
    get introLevel(){return values.intro/100},get sfxLevel(){return values.sfx/100},get ambientLevel(){return values.ambient/100},get radioLevel(){return values.radio/100},get classicPixels(){return !!values.classicPixels},get autoFullscreen(){return !!values.fullscreen},get sahurPace(){return challenge==='challenge'?1:.79},get challenge(){return challenge},get motion(){return !!values.motion},
    get swipe(){return values.swipe/100},
    get lookX(){return values.look/100},get lookY(){return values.vertical/(values.invert?-100:100)}}
})()
