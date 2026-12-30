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
  const trees={spruce:'Сизая ель',silverFir:'Пихта',birch:'Берёза',rowan:'Рябина',beachPine:'Прибрежная сосна',
    maple:'Клён',dwarf:'Стланик',frost:'Иней',almond:'Миндаль',hibiscus:'Гибискус',coconut:'Кокосовая пальма',kapok:'Капок',banana:'Банан',banyan:'Баньян',pandan:'Панданус',ironwood:'Железное дерево',treeFern:'Древовидный папоротник',apple:'Яблоня',pine:'Сосна',fir:'Ель',tree:'Лиственное дерево',palm:'Пальма',
    oak:'Дуб',orange:'Апельсин',cypress:'Кипарис',larch:'Лиственница',
    'red-mangrove':'Красный мангр','saltwind-shelf-mangrove':'Прибрежный мангр','black-mangrove':'Чёрный мангр',
    bruguiera:'Бругиера','ember-cypress':'Болотный кипарис','tidal-arch':'Арочный мангр','veil-willow':'Ива',
    'lightning-snag':'Сухостой','stilt-pandan':'Пандан','silver-buttonwood':'Серебристый конокарпус',
    'bog-paperbark':'Бумажное дерево','bog-larch':'Болотная лиственница'}
  const fauna={iguana:'Игуана',squirrel:'Белка',hedgehog:'Ёж',swallow:'Ласточка',sparrow:'Воробей',rabbit:'Кролик',hare:'Заяц',owl:'Сова',ptarmigan:'Куропатка',raven:'Ворон',toad:'Жаба',
    lizard:'Ящерица',crab:'Краб',purple:'Фиолетовый краб',butterfly:'Бабочка',firefly:'Светлячок'}
  const enemies={sahur:'Сахур',scout:'Лазутчик',spear:'Копейщик',hammer:'Молотобоец',gun:'Стрелок',
    grenadier:'Гренадёр',captain:'Капитан Гром',chief:'Старшина',watch:'Дозорный',guard:'Страж гнезда',
    wing:'Скебоб',bomber:'Скебоб-бомбардировщик',blue:'Синий скебоб',king:'Король скебобов',worm:'Болотный червь',
    m:'Дружинник',g:'Щитоносец',b:'Лучник',w:'Заклинатель',a:'Тень',e:'Гвардеец',J:'Ключник',
    C:'Комендант',W:'Звездочёт',G:'Маршал',K:'Король Сахур'}
  const weapons=['club','pistol','uzi','revolver','volley','frag','fire','smoke','flash','c4']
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
    if(g.rabbit)return mark('rabbit')
    if(g.air||g.flight||g.role==='wing')return mark(g.flight?.move?.name==='bomber'?'bomber':'wing')
    const role=g.keep?({s:'spear',h:'hammer'}[g.role]||g.role):g.role||g.type
    mark(g.worm?'worm':Object.hasOwn(enemies,role)?role:'sahur')
  }
  function journal(homes,capes,stamps,claims){
    places=Object.fromEntries([...homes.map(h=>['home'+h.i,h.name]),...capes.map(l=>['cape'+l.id,l.label])])
    for(const i of stamps)mark('home'+i)
    for(const id of claims)mark('cape'+id)
    dirty=true;flush()
  }
  // Pixel silhouettes, shaded with the same three inks as the inventory.
  const shapes=[
    'M7 6h2v4h2V8h4v3h-2v2H9v2H7v-3H4v-2H2V7h3v2h2Z M6 1h4v1h2v3h-2v2H6V5H4V2h2Z',
    'M7 1h2v2h2v2h2v2h-2v1h2v2h2v2H9v3H7v-3H1v-2h2V8h2V7H3V5h2V3h2Z',
    'M5 1h2v5h2V1h2v2h1v4h2v5h-2v2H4v-2H2V7h2V3h1ZM4 8v2h2V8Zm6 0v2h2V8Z',
    'M2 2h3v2h6V2h3v10h-2v2H4v-2H2ZM4 7v2h3V7Zm5 0v2h3V7ZM6 11v1h4v-1Z',
    '', 'M7 1h2v2h2v2h2v2h2v2h-2v6H9v-5H7v5H3V9H1V7h2V5h2V3h2Z']
  function art(id,group,i){
    if(group===4)return GearKit.icon(Arsenal.guns.includes(id)?Arsenal.gunIcon(Arsenal.guns.indexOf(id)):4+Arsenal.throws.indexOf(id))
    if(id==='berry'||id==='apple'||id==='hemp')return GearKit.icon(id)
    const colors=[['#ed7eae','#9ca2ff','#ffbf53','#6eeac5'],['#7cd480','#54c9a7','#bac75f'],['#ffc985','#ef9167','#95ccff'],['#fe696f','#ed9777','#c290ff'],[],['#ffce60']]
    const color=colors[group][i%colors[group].length]
    let path=shapes[group]
    if(['palm','coconut','pandan','banana','treeFern'].includes(id))path='M7 15V7H5v2H3v2H1V7h2V5h3V4H2V2h5v1h2V2h5v2h-4v1h3v2h2v4h-2V9h-2V7H9v8Z'
    else if(group===1&&!['fir','pine','spruce','silverFir','beachPine','larch','dwarf','frost','cypress'].includes(id))path='M7 15v-4H3V9H1V5h2V3h2V1h6v2h2v2h2v4h-2v2H9v4Z'
    if(['crab','purple'].includes(id))path='M1 3h2v2h2V3h1v4H4v1h8V7h-2V3h1v2h2V3h2v4h-1v5h1v2h-2v-2H3v2H1v-2h1V7H1ZM5 9v1h1V9Zm5 0v1h1V9Z'
    if(['wing','bomber','blue','king','sparrow','ptarmigan','raven','swallow','owl'].includes(id))path='M1 4h3v2h2V3h4v3h2V4h3v5h-3v2h-2v2H6v-2H4V9H1ZM7 5v2h2V5Z'
    if(group===5&&id.startsWith('cape'))path='M1 6h2V4h3V2h4v2h3v2h2v8H1ZM3 8v1h4v2h2V9h4V8Z'
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" fill="'+color+'" d="'+path+'"/><path fill="#fff6c7" opacity=".8" d="M6 3h3v1H6Z"/><path fill="#261941" opacity=".3" d="M4 12h8v1H4Z"/></svg>'
  }
  function open(){
    if(document.getElementById('fieldBook'))return
    inventory(Arsenal.state.bag)
    const groups=[flora,trees,fauna,enemies,Object.fromEntries(weapons.map(id=>[id,Arsenal.catalog[id][0]])),places]
    const labels=['Растения','Деревья','Животные','Враги','Оружие','Места']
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
        if(!ids.length)list.textContent='Посетите дома Ракушки и тайники на южных мысах.'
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
  return {mark,actor,inventory,journal,open,survey,plant}
})()
