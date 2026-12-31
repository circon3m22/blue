// The field book follows the player across chapters, including the winter document.
const FieldBook=(()=>{
  const key='go2.fieldbook.1'
  function read(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
  const saved=read(key),seen=new Set(saved?.ids||[])
  let places=saved?.places||{},dirty=false
  const flora={rose:'Шиповник',fern:'Папоротник',flower:'Луговые цветы',coastGrass:'Береговой злак',hemp:'Конопля',fan:'Веерная пальма',bells:'Лесные колокольцы',yarrow:'Тысячелистник',panicle:'Сухая метёлка',berry:'Клюква',sage:'Шалфей',azalea:'Азалия',rosemary:'Розмарин',vine:'Виноград',
    grass:'Луговая трава',shrub:'Кустарник',gentian:'Горечавка',edelweiss:'Эдельвейс',heather:'Вереск',
    'water-spangles':'Сальвиния',saltwort:'Солянка','peat-tussock':'Болотная кочка',bogbean:'Вахта',
    'ghost-caps':'Белые грибы','fen-iris':'Болотный ирис','cotton-grass':'Пушица','water-lily':'Кувшинка',
    'sun-cup':'Калужница','brackish-sedge':'Осока',sphagnum:'Сфагнум','mire-grass':'Болотная трава',
    cattail:'Рогоз','marsh-fern':'Болотный папоротник'}
  const trees={ravenala:'Равенала',spruce:'Сизая ель',silverFir:'Пихта',birch:'Берёза',rowan:'Рябина',beachPine:'Прибрежная сосна',
    maple:'Клён',dwarf:'Стланик',frost:'Иней',almond:'Миндаль',hibiscus:'Гибискус',coconut:'Кокосовая пальма',kapok:'Капок',banana:'Банан',banyan:'Баньян',pandan:'Панданус',ironwood:'Железное дерево',treeFern:'Древовидный папоротник',apple:'Яблоня',pine:'Сосна',fir:'Ель',tree:'Лиственное дерево',palm:'Пальма',
    oak:'Дуб',orange:'Апельсин',cypress:'Кипарис',larch:'Лиственница',
    'red-mangrove':'Красный мангр','saltwind-shelf-mangrove':'Прибрежный мангр','black-mangrove':'Чёрный мангр',
    bruguiera:'Бругиера','ember-cypress':'Болотный кипарис','tidal-arch':'Арочный мангр','veil-willow':'Ива',
    'lightning-snag':'Сухостой','stilt-pandan':'Пандан','silver-buttonwood':'Серебристый конокарпус',
    'bog-paperbark':'Бумажное дерево','bog-larch':'Болотная лиственница'}
  const fauna={coati:'Носуха',dartfrog:'Древолаз',iguana:'Игуана',squirrel:'Белка',hedgehog:'Ёж',swallow:'Ласточка',sparrow:'Воробей',rabbit:'Кролик',hare:'Заяц',owl:'Сова',ptarmigan:'Куропатка',raven:'Ворон',toad:'Жаба',
    lizard:'Ящерица',crab:'Краб',purple:'Фиолетовый краб',butterfly:'Бабочка',firefly:'Светлячок'}
  const enemies={sahur:'Сахур',scout:'Лазутчик',spear:'Копейщик',hammer:'Молотобоец',gun:'Стрелок',
    grenadier:'Гренадёр',captain:'Капитан Гром',chief:'Старшина',watch:'Дозорный',guard:'Страж гнезда',
    wing:'Скебоб',bomber:'Скебоб-бомбардировщик',blue:'Синий скебоб',king:'Король скебобов',worm:'Болотный червь',
    m:'Дружинник',g:'Щитоносец',b:'Лучник',w:'Заклинатель',a:'Тень',e:'Гвардеец',J:'Ключник',
    C:'Комендант',W:'Звездочёт',G:'Маршал',K:'Король Сахур'}
  const weapons=['club','pistol','uzi','revolver','volley','carbine','twin','frag','fire','smoke','flash','c4']
  function flush(){
    if(!dirty)return
    try{localStorage.setItem(key,JSON.stringify({ids:[...seen],places}));dirty=false}catch{}
  }
  function mark(id){
    if(!id||seen.has(id))return
    seen.add(id)
    if(!dirty){dirty=true;queueMicrotask(flush)}
  }
  function inventory(bag){
    for(const id of weapons)if(bag[id])mark(id)
    if(bag.berry)mark('berry')
    if(bag.hemp)mark('hemp')
  }
  function actor(g,p){
    if(!g.hp||g.root?.visible===false||!g.p||Math.hypot(g.p.x-p.x,g.p.z-p.z)>19)return
    if(g.crab)return mark(g.purple?'purple':'crab')
    if(g.rabbit)return mark(g.species||'rabbit')
    if(g.king||g.type==='king')return mark('king')
    if(g.type==='blue')return mark('blue')
    if(g.air||g.flight||g.role==='wing')return mark(g.flight?.move?.name==='bomber'?'bomber':'wing')
    const role=g.keep?({s:'spear',h:'hammer'}[g.role]||g.role):g.role||g.type
    mark(g.worm?'worm':Object.hasOwn(enemies,role)?role:'sahur')
  }
  let structures=[]
  function buildings(rows){
    structures=rows
    for(const row of rows)places[row.id]=row.name
    dirty=true;flush()
  }
  function visit(p){
    for(const row of structures)if(!seen.has(row.id)&&(row.x-p.x)**2+(row.z-p.z)**2<=row.r**2)mark(row.id)
  }
  function journal(homes,capes,stamps,claims,extras={}){
    places={...places,...Object.fromEntries([...homes.map(h=>['home'+h.i,h.name]),...capes.map(l=>['cape'+l.id,l.label])]),...extras}
    for(const i of stamps)mark('home'+i)
    for(const id of claims)mark('cape'+id)
    dirty=true;flush()
  }
  // Row-major 96px portraits baked from the island and winter models.
  // Stable IDs keep a sorted or partially discovered book on the right tile.
  const specimens=[
    'rose','fern','flower','coastGrass','hemp','fan','bells','yarrow','panicle','berry',
    'sage','azalea','rosemary','vine','grass','shrub','gentian','edelweiss','heather','water-spangles',
    'saltwort','peat-tussock','bogbean','ghost-caps','fen-iris','cotton-grass','water-lily','sun-cup','brackish-sedge','sphagnum',
    'mire-grass','cattail','marsh-fern','spruce','silverFir','birch','rowan','beachPine','maple','dwarf',
    'frost','almond','hibiscus','coconut','kapok','banana','banyan','pandan','ironwood','treeFern',
    'apple','pine','fir','tree','palm','oak','orange','cypress','larch','red-mangrove',
    'saltwind-shelf-mangrove','black-mangrove','bruguiera','ember-cypress','tidal-arch','veil-willow','lightning-snag','stilt-pandan','silver-buttonwood','bog-paperbark',
    'bog-larch','iguana','squirrel','hedgehog','swallow','sparrow','rabbit','hare','owl','ptarmigan',
    'raven','toad','lizard','crab','purple','butterfly','firefly'
  ]
  function art(id,group,i){
    if(id==='coati'||id==='dartfrog')return GearKit.icon('game_'+id)
    if(id==='ravenala')return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="#c68e58" d="M7 5H9V15H7Z"/><path fill="#63c989" d="M7 10L1 5V2H4L7 7V1H9V7L12 2H15V5L9 10Z"/></svg>'
    if(group<3){
      const tile=specimens.indexOf(id)
      return '<i class="specimen" aria-hidden="true" style="background-position:'+((tile%10)*100/9)+'% '+(Math.floor(tile/10)*100/8)+'%"></i>'
    }
    if(group===3){
      const tile=Object.keys(enemies).indexOf(id)
      return '<i class="specimen enemy" aria-hidden="true" style="background-position:'+((tile%6)*20)+'% '+(Math.floor(tile/6)*25)+'%"></i>'
    }
    if(group===4)return GearKit.icon(Arsenal.guns.includes(id)?Arsenal.gunIcon(Arsenal.guns.indexOf(id)):4+Arsenal.throws.indexOf(id))
    const color=group===5?'#ffce60':['#fe696f','#ed9777','#c290ff'][i%3]
    const path=group===5?'M7 1h2v2h2v2h2v2h2v2h-2v6H9v-5H7v5H3V9H1V7h2V5h2V3h2Z':'M1 6h2V4h3V2h4v2h3v2h2v8H1ZM3 8v1h4v2h2V9h4V8Z'
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" fill="'+color+'" d="'+path+'"/><path fill="#fff6c7" opacity=".8" d="M6 3h3v1H6Z"/><path fill="#261941" opacity=".3" d="M4 12h8v1H4Z"/></svg>'
  }
  function open(){
    if(document.getElementById('fieldBook'))return
    inventory(Arsenal.state.bag)
    const buildings={},island={}
    for(const [id,name] of Object.entries(places)){
      const structure=/^(home\d+|house:|structure-|raid-|fortress$|keeper-house$|shell-fountain$|bogfort$|landmark:(8|mill)$)/.test(id)
      if(structure)buildings[id]=name
      else island[id]=name
    }
    const groups=[flora,trees,fauna,enemies,Object.fromEntries(weapons.map(id=>[id,Arsenal.catalog[id][0]])),buildings,island]
    const labels=['Растения','Деревья','Животные','Враги','Оружие','Постройки','Остров']
    const dialog=document.createElement('dialog')
    dialog.id='fieldBook';dialog.setAttribute('aria-label','Коллекции')
    dialog.innerHTML='<header>КОЛЛЕКЦИИ <small></small><button aria-label="Закрыть">×</button></header><nav></nav><section></section>'
    document.body.append(dialog)
    const list=dialog.querySelector('section'),tabs=dialog.querySelector('nav')
    dialog.querySelector('button').onclick=()=>dialog.close()
    dialog.onclose=()=>dialog.remove()
    let total=0,count=0
    groups.forEach((g,n)=>{
      const ids=Object.keys(g),found=ids.filter(id=>seen.has(id))
      total+=ids.length;count+=found.length
      const tab=document.createElement('button')
      tab.innerHTML=labels[n]+'<small>'+found.length+' / '+ids.length+'</small>'
      tabs.append(tab)
      tab.onclick=()=>{
        for(const t of tabs.children)t.setAttribute('aria-pressed',String(t===tab))
        list.replaceChildren();list.scrollTop=0
        if(!ids.length)list.textContent=n===5?'Исследуй постройки острова.':'Исследуй остров.'
        for(const id of [...found,...ids.filter(k=>!seen.has(k))]){
          const card=document.createElement('article'),known=seen.has(id)
          if(known)card.innerHTML=art(id,n,ids.indexOf(id))
          else {card.className='unknown';card.innerHTML='<b>?</b>'}
          const label=document.createElement('span')
          label.textContent=known?g[id]:'Не открыто'
          card.append(label);list.append(card)
        }
      }
    })
    dialog.querySelector('header small').textContent=count+' / '+total
    tabs.firstChild.click();dialog.showModal()
  }
  const cells=new Map()
  function plant(x,z,id){
    const key=Math.floor(x/16)*8192+Math.floor(z/16)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push({x,z,id})
  }
  function survey(p){
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const rows=cells.get((Math.floor(p.x/16)+i)*8192+Math.floor(p.z/16)+j)
      if(rows)for(const r of rows)if(!seen.has(r.id)&&(p.x-r.x)**2+(p.z-r.z)**2<72)mark(r.id)
    }
  }
  return {mark,has:id=>seen.has(id),actor,inventory,journal,buildings,visit,open,survey,plant}
})()
