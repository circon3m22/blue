// One magazine per gun, shared by every walker and combat scene.
const Arsenal=(()=>{
  const key='go2.armory.1', guns=['paw','pistol','club','uzi','revolver','volley','carbine','twin'], throws=['frag','fire','smoke','flash','c4']
  const craftCost=5
  // The key 'carcass' belongs to old saves; its unidentified contents keep their old value.
  const gamePrices=Object.freeze({carcass:2,game_crab:2,game_purple:7,game_squirrel:4,
    game_hedgehog:6,game_rabbit:5,game_iguana:8,game_lizard:3,game_toad:1,game_worm:9,game_coati:11,game_dartfrog:10})
  const gameNames={crab:'краба',purple:'фиолетового краба',squirrel:'белки',hedgehog:'ежа',
    rabbit:'кролика',iguana:'игуаны',lizard:'пустынной ящерицы',toad:'жабы',worm:'болотного червя',coati:'носухи',dartfrog:'древолаза'}
  function trophyFor(target){
    const species=target.crab?(target.purple?'purple':'crab'):
      target.rabbit?(target.species||'rabbit'):target.wild?target.species:null
    return species&&Object.hasOwn(gameNames,species)?'game_'+species:null
  }
  // KORDA • shop pieces are permanent, cosmetic and use the standard slots.
  const collection={
    skipper:['Фуражка «Бриз»',14,'head','efe6cd','233659','Лаковый козырёк, золотой шнур'],
    reefs:['Панама «Риф»',8,'head','29998f','f5db88','Лён с контрастной строчкой'],
    summit:['Шапка «Перевал»',7,'head','a53849','ffe8c9','Рельефная вязка и помпон'],
    canyon:['Шляпа «Бархан»',12,'head','b97c41','532e31','Широкие поля и перо'],
    aviator:['Шлем «Пилот»',18,'head','61362d','71c9d3','Кожа и очки в медной оправе'],
    neon:['Козырёк «Волна»',9,'head','503485','65f1cd','Мятная окантовка и открытый верх'],
    varsity:['Бомбер «Клуб 02»',16,'body','8e253f','ffe8bc','Светлые рукава и нашивка K'],
    diver:['Гидрокостюм «Глубина»',15,'body','20374a','23ccc0','Бирюзовые вставки и баллон'],
    palmprint:['Рубашка «Оазис»',10,'body','f17a55','215f58','Пальмовый принт и костяные пуговицы'],
    officer:['Китель «Адмирал»',25,'body','202947','eabd59','Эполеты и два ряда латунных пуговиц'],
    trek:['Жилет «Атлас»',13,'body','8a904b','e6be78','Накладные карманы и походный ранец'],
    glacier:['Пуховик «Иней»',19,'body','5088c0','e6f4f3','Стёганый нейлон и меховой ворот'],
    street:['Худи «Сирень»',12,'body','9061bd','ffcbdf','Объёмный капюшон и карман кенгуру'],
    regatta:['Поло «Регата»',9,'body','f0e2b9','245ac1','Диагональная полоса и номер 2'],
    ember:['Косуха «Искра»',21,'body','30283b','ff6845','Косая молния и огненная вышивка'],
    court:['Кеды «Корт»',6,'feet','f0e5cd','3c897c','Зелёные полосы и резиновый носок'],
    alpine:['Ботинки «Склон»',11,'feet','90502f','ffd151','Рифлёная подошва и жёлтые шнурки'],
    tide:['Сапоги «Прилив»',8,'feet','e4a126','29435a','Высокие голенища с манжетами'],
    dash:['Кроссовки «Импульс»',13,'feet','303260','ff5683','Клинья на пятках и яркий рант'],
    deck:['Топсайдеры «Яхта»',9,'feet','336395','f0c897','Плетёный кант и кожаные завязки']
  }
  const catalog={
    ...Object.fromEntries(Object.entries(collection).map(([id,[name,price,slot,c,,detail]])=>[id,[name,price,1,detail,slot,0,c]])),
    ...Object.fromEntries(Object.entries(gameNames).map(([id,name])=>[
      'game_'+id,['Тушка '+name,0,1,'Скупщик · '+gamePrices['game_'+id]+' ◈ за штуку']])),
    // Keep the old item key so existing purchases become bottles.
    tea:['Живчик',18,1,'20 с · скорость +40% · урон ×2 · защита от одного удара · −1 дополнительное сердце'],
    carcass:['Тушка',0,1,'Скупщик в лавке · 2 дублона'],
    hemp:['Конопля',0,1,'Волокно для пошива одежды'],
    berry:['Клюква',0,1,craftCost+' ягод → 1 шприц'],
    apple:['Гнилое яблоко',0,1,craftCost+' яблок → 1 Живчик'],
    club:['Дубинка',0,1,'Ближний бой · ломает деревья'],
    pistol:['Пистолет',32,1,'Универсальный · урон 1 · магазин 17'],
    uzi:['УЗИ',74,1,'Быстрые очереди · высокий расход · магазин 32'],
    revolver:['Револьвер',60,1,'Экономит патроны · урон 3 · барабан 6'],
    volley:['Тройник',69,1,'Широкий залп · до 3 патронов за раз'],
    carbine:['Карабин «Риф»',87,1,'Максимальная дальность · урон 2 · магазин 12'],
    twin:['Обрез «Шквал»',78,1,'Вблизи · 5 дробин / 1 патрон · 2 заряда'],
    beret:['Берет портового мастера',0,1,'Голова · шерстяной берет','head',0,'913858'],
    stripe:['Тельняшка',0,1,'Одежда · матросский воротник','body',0,'e7e2c8'],
    slicker:['Штормовка',0,1,'Одежда · защита от кустов','body',0,'dfa52e'],
    ammo:['Патроны 9 мм',3,8,'Для всего огнестрельного оружия'],
    frag:['Осколочная',4,1,'Взрыв по площади'],
    fire:['Коктейль Молотова',3,1,'Оставляет огонь'],
    smoke:['Дымовая',2,1,'Скрывает от врагов'],
    flash:['Светошумовая',4,1,'Оглушает на 10 секунд'],
    c4:['Заряд C4',7,1,'Повторное нажатие — подрыв'],
    cap:['Кепка разведчика',4,1,'Голова · лёгкая кепка','head',0,'527166'],
    helm:['Стальной шлем',12,1,'Голова · 2 удара','head',2,'667176'],
    coat:['Куртка моряка',5,1,'Одежда · защита от кустов','body',0,'a44432'],
    hide:['Кожаная броня',8,1,'Броня I · 3 удара','body',3,'84502f'],
    steel:['Кольчуга',17,1,'Броня II · 6 ударов · бег −6% в Испытании','body',6,'717b7f'],
    gold:['Панцирь стража',30,1,'Броня III · 10 ударов · бег −10% в Испытании','body',10,'a0824f'],
    boots:['Сапоги следопыта',7,1,'Обувь · +10% к бегу на острове','feet',0,'634532'],
    snow:['Снегоступы',9,1,'Обувь · легче идти по снегу','feet',0,'f0b164']
  }
  const slots={head:'Голова',body:'Корпус',feet:'Обувь'}
  let state,batch=0,deferredPersist=false
  function restore(value){
    const fresh={loadoutVersion:2,bag:{},wear:{},hp:{},clips:guns.map(()=>0),opened:{},weapon:0}
    state=value?.bag&&typeof value.bag==='object'&&!Array.isArray(value.bag)?value:fresh
    // Version each snapshot independently, including manual and cloud saves.
    if((state.loadoutVersion??0)<2){
      for(const id of [...guns,...throws,'ammo'])delete state.bag[id]
      state.bag.club=1
      state.weapon=guns.indexOf('club')
      state.clips=[]
      state.loadoutVersion=2
    }
    if(!Array.isArray(state.clips))state.clips=[]
    state.opened??={}
    state.thermalHearts=Math.min(6,Math.max(0,Number.isFinite(state.thermalHearts)?Math.floor(state.thermalHearts):0))
    if(!state.pendingDrops||typeof state.pendingDrops!=="object"||Array.isArray(state.pendingDrops))state.pendingDrops={}
    if(!Number.isSafeInteger(state.dropSerial)||state.dropSerial<0)state.dropSerial=0
    for(const id of Object.keys(state.pendingDrops)){
      const d=state.pendingDrops[id],n=Number(id.split(':')[1]);
      if(!d||!Array.isArray(d.p)||d.p.length!==3||!d.p.every(Number.isFinite)||!d.items||typeof d.items!=='object'){delete state.pendingDrops[id];continue}
      if(Number.isSafeInteger(n))state.dropSerial=Math.max(state.dropSerial,n)
    }
    if(!state.fieldBodies||typeof state.fieldBodies!=="object"||Array.isArray(state.fieldBodies))state.fieldBodies={}
    state.wear??={}
    state.hp??={}
    // Old inventories can predate the separate durability table. Preserve
    // partial durability, and only initialise owned pieces without a value.
    for(const [id,item] of Object.entries(catalog)){
      if(!item[5]||!qty(id))continue
      const hp=state.hp[id]
      state.hp[id]=Number.isFinite(hp)?Math.min(item[5],Math.max(0,Math.floor(hp))):item[5]
    }
    for(const [slot,id] of Object.entries(state.wear)){
      if(!qty(id)||catalog[id]?.[4]!==slot||catalog[id][5]&&!state.hp[id])delete state.wear[slot]
    }
    // Keep the original four slot numbers when loading an older campaign.
    state.clips=guns.map((_,i)=>Math.max(0,Math.floor(state.clips[i]||0)))
    if(!allowed(state.weapon))state.weapon=0
    persist()
  }
  function persist(){
    if(batch){deferredPersist=true;return}
    try{localStorage.setItem(key,JSON.stringify(state))}catch{}
    if(typeof FieldBook!=='undefined')FieldBook.inventory(state.bag)
    api.changed?.();renderThermalHearts()
  }
  const qty=id=>state.bag[id]||0
  const allowed=i=>i===0||qty(guns[i])>0
  function give(id,n=catalog[id]?.[2]){
    const item=catalog[id]
    if(!item||!Number.isSafeInteger(n)||n<=0)return false
    if(item[4]||guns.includes(id)){
      if(qty(id)&&(!item[5]||state.hp[id]===item[5]))return false
      state.bag[id]=1
      state.hp[id]=item[5]||0
    }else state.bag[id]=qty(id)+n
    persist()
    return true
  }
  const patterns={cap:2,coat:4,boots:3,beret:2,stripe:3,slicker:5}
  function sew(id){
    const cost=patterns[id]
    if(!Number.isInteger(cost)||qty('hemp')<cost||qty(id))return false
    state.bag.hemp-=cost
    if(!qty('hemp'))delete state.bag.hemp
    return give(id)
  }
  function craft(id,med){
    const cost=id==='berry'||id==='apple'?craftCost:0
    if(!cost||qty(id)<cost||id==='berry'&&!med)return false
    state.bag[id]-=cost
    if(!qty(id))delete state.bag[id]
    if(id==='berry')med.give(1)
    else state.bag.tea=qty('tea')+1
    persist()
    return true
  }
  function drink(){
    if(!qty('tea')||state.energy>0)return false
    if(!--state.bag.tea)delete state.bag.tea
    state.energy=20;state.guard=true
    if(state.thermalHearts>0)state.thermalHearts--
    persist()
    return true
  }
  function advanceEnergy(dt){
    if(!(state.energy>0&&dt>0))return
    const before=Math.ceil(state.energy)
    state.energy=Math.max(0,state.energy-dt)
    if(state.energy<1e-6){state.energy=0;state.guard=false}
    if(Math.ceil(state.energy)!==before)persist()
  }
  function chest(items,roll=Math.random()){
    collect(roll<.08?{...items,tea:1}:items)
  }
  function power(damage){return state.energy>0?damage*2:damage}
  function wear(id){
    const slot=catalog[id]?.[4]
    if(!slot||!qty(id))return
    state.wear[slot]=state.wear[slot]===id?null:id
    persist()
  }
  function absorb(){
    if(state.energy>0&&state.guard){
      state.guard=false;persist();api.note?.('Живчик · удар поглощён')
      return true
    }
    for(const slot of ['body','head']){
      const id=state.wear[slot]
      if(!state.hp[id])continue
      if(!--state.hp[id]){
        state.wear[slot]=null
        delete state.bag[id]
        api.note?.(catalog[id][0]+' · сломано')
      }else api.note?.('Защита · '+state.hp[id]+' / '+catalog[id][5])
      persist()
      return true
    }
    if(state.thermalHearts>0){
      state.thermalHearts--;persist();api.note?.('Дополнительное сердце · удар поглощён');return true
    }
    return false
  }
  function gainThermal(){
    if(state.thermalHearts>=6)return false;
    state.thermalHearts++;persist();return true
  }
  function renderThermalHearts(){
    if(typeof document==='undefined')return;
    const hearts=document.getElementById?.('hearts'),base=hearts?.querySelector?.('.heart');if(!hearts||!base)return;
    let group=hearts.querySelector('#thermalHearts');
    if(!state.thermalHearts&&!group?.children?.length)return;
    if(!group){group=document.createElement('span');group.id='thermalHearts';group.setAttribute('role','img');hearts.append(group);}
    if(!group.children||typeof group.replaceChildren!=='function')return;
    if(group.children.length!==state.thermalHearts){
      group.replaceChildren();
      for(let i=0;i<state.thermalHearts;i++){
        const heart=base.cloneNode(true);heart.setAttribute('class','thermal-heart');heart.style.cssText='width:clamp(13px,3.8vw,20px);height:clamp(13px,3.8vw,20px);color:#e5ae49';
        const highlights=heart.querySelectorAll('.glint');if(highlights[0])highlights[0].setAttribute('fill','#f8c76d');if(highlights[1])highlights[1].setAttribute('fill','#ffe1a0');
        group.append(heart);
      }
    }
    group.setAttribute('aria-label','Дополнительные сердца: '+state.thermalHearts+' из 6');
  }
  function reload(i,capacity){
    if(!allowed(i)||!capacity)return 0
    const n=Math.min(qty('ammo'),Math.max(0,capacity-state.clips[i]))
    if(n){state.bag.ammo-=n;state.clips[i]+=n;persist()}
    return state.clips[i]
  }
  function fire(i){return spend(i,1)>0}
  function spend(i,requested){
    if(!allowed(i)||!state.clips[i])return 0
    const n=Math.min(state.clips[i],requested)
    globalThis.CombatLedger?.event('shoot',guns[i],n)
    state.clips[i]-=n;persist();globalThis.CombatLedger?.observe();return n
  }
  function volley(i){
    const n=spend(i,i===5?3:1)
    if(i===7&&n)return [0,-.076,.076,-.155,.155]
    // Keep the first round on the crosshair, including a partial magazine.
    return [0,-.139,.139].slice(0,n)
  }
  function gunIcon(i){return i>=4?guns[i]:i}
  function shoot(i,origin,axis,scene,box,core,shots){
    const spread=volley(i)
    for(const delta of spread){
      const dir=axis.clone()
      if(delta){
        const x=dir.x,z=dir.z,c=Math.cos(delta),s=Math.sin(delta)
        dir.x=x*c-z*s;dir.z=x*s+z*c
      }else if(i===3){
        dir.x+=(Math.random()-.5)*.045;dir.y+=(Math.random()-.5)*.038;dir.z+=(Math.random()-.5)*.045
        dir.normalize()
      }
      const w=i===4?.053:.034
      const m=box(scene,16768324,...origin,w,w,i===4?.94:i===5?.49:.68)
      m.material=core;m.lookAt(origin.clone().add(dir))
      shots.push({m,p:origin.clone(),dir,life:i===7?.28:i===5?.42:.75,damage:i===6?2:i===4?3:1,speed:i===6?52:i===4?43:32})
    }
    return spread.length
  }
  function sparks(emit,p){
    const colors=[[0xfff0a2,0xf86b31],[0xfffcdd,0x93d9ff],[0xffae33,0xffdb83]]
    emit(p,3+Math.floor(Math.random()*5),colors[Math.floor(Math.random()*colors.length)],2.3+Math.random()*1.7)
  }
  function sidearms(parent,group,box,tube){
    const brass=0xe7a542,steel=0x465575,dark=0x252338
    const cylinder=group(parent),triple=group(parent)
    for(const gun of [cylinder,triple]){
      box(gun,0x803e32,0,-.004,0,.118,.218,.14).rotation.x=.26
      box(gun,dark,0,.119,.06,.133,.121,.34)
      box(gun,brass,0,.076,.139,.058,.094,.035)
      box(gun,0xe26632,0,.212,.43,.018,.036,.034)
    }
    const drum=group(cylinder,0,.136,.091)
    tube(drum,brass,0,0,0,.118,.118,.201,10).rotation.x=Math.PI/2
    for(let i=0;i<6;i++)box(drum,dark,.106*Math.sin(i*Math.PI/3),.106*Math.cos(i*Math.PI/3),0,.028,.03,.127)
    tube(cylinder,steel,0,.153,.351,.056,.056,.326,8).rotation.x=Math.PI/2
    box(cylinder,brass,0,.194,.347,.047,.034,.327)
    for(let i=-1;i<=1;i++){
      tube(triple,steel,i*.091,.136,.361,.048,.048,.503,8).rotation.x=Math.PI/2
      tube(triple,dark,i*.091,.136,.619,.036,.036,.016,8).rotation.x=Math.PI/2
    }
    for(const z of [.158,.518])box(triple,brass,0,.136,z,.294,.122,.042)
    box(triple,0x955033,0,.051,.345,.21,.076,.243)
    const rifle=group(parent),short=group(parent)
    for(const gun of [rifle,short]){
      const long=gun===rifle,wood=long?0x824227:0x9b5430
      box(gun,wood,0,.005,-.022,.113,.246,.136).rotation.x=.29
      box(gun,dark,0,.119,.122,.151,.133,.39)
      box(gun,wood,0,.078,.35,.168,.083,.32)
      for(const z of [.206,.46])box(gun,brass,0,.111,z,.178,.141,.029)
      for(const x of long?[0]:[-.055,.055]){
        tube(gun,steel,x,.149,.48,.052,.052,long?.69:.36,10).rotation.x=Math.PI/2
        tube(gun,dark,x,.149,long?.811:.65,.06,.06,.04,10).rotation.x=Math.PI/2
      }
    }
    box(rifle,0x854829,0,.092,-.198,.115,.139,.321)
    box(rifle,steel,0,-.041,.121,.092,.225,.124).rotation.x=-.19
    box(rifle,dark,0,.209,.122,.063,.078,.15)
    tube(rifle,dark,0,.268,.122,.061,.061,.302,10).rotation.x=Math.PI/2
    tube(rifle,0x64ced5,0,.268,.277,.047,.047,.011,10).rotation.x=Math.PI/2
    return (slot,load,remaining)=>{
      rifle.visible=slot===6;short.visible=slot===7
      cylinder.visible=slot===4;triple.visible=slot===5
      if(slot===4)drum.rotation.z=load*Math.PI*2+Math.min(1,remaining*7)*Math.PI/3
    }

  }
  function toss(i){
    const id=throws[i]
    if(!qty(id)){api.note?.('Нет в рюкзаке · '+catalog[id][0]);return false}
    globalThis.CombatLedger?.event('throw',id)
    --state.bag[id];persist();globalThis.CombatLedger?.observe();return true
  }
  function reward(n){
    const gifts=[null,null,{pistol:1,ammo:17},{smoke:2,frag:2,hide:1},{uzi:1,ammo:24,flash:2},{c4:2,fire:3,revolver:1},{gold:1,volley:1}][n]
    if(!gifts||state.opened['mission'+n])return
    state.opened['mission'+n]=true
    collect(gifts)
  }
  function collect(items){
    const earned=[]
    for(const [id,n] of Object.entries(items)){
      if(give(id,n))earned.push(catalog[id][0]+(n>1?' ×'+n:''))
      else{give('ammo',2);earned.push('9 мм ×2')}
    }
    api.note?.(earned.join('  ·  '))
  }
  // Keep the unclaimed rewards of the actual defeated actors in the same
  // save payload as inventory. Mesh streaming and room changes may remove a
  // visible drop, but never its ownership record.
  function storeDrop(data){
    const p=data?.p,items=data?.items;
    if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||!items||typeof items!=="object")return null;
    const valid=Object.fromEntries(Object.entries(items).filter(([id,n])=>catalog[id]&&Number.isSafeInteger(n)&&n>0));
    if(!Object.keys(valid).length&&!data.prize)return null;
    const id='drop:'+(++state.dropSerial);
    state.pendingDrops[id]={p:p.slice(),items:valid,prize:['Дублон','Перо','Янтарь'].includes(data.prize)?data.prize:null,room:typeof data.room==='string'?data.room:false,rotation:Number.isFinite(data.rotation)?data.rotation:0};
    persist();return id;
  }
  function storeBody(row){if(!row?.id||!Array.isArray(row.p)||row.p.length!==3||!row.p.every(Number.isFinite)||typeof row.role!=="string")return false;state.fieldBodies[row.id]=row;persist();return true}
  function clearBodies(campId){let changed=false;for(const [id,b] of Object.entries(state.fieldBodies))if(String(b.campId)===String(campId)){delete state.fieldBodies[id];changed=true}if(changed)persist()}
  function claimSnapshot(){return JSON.parse(JSON.stringify({bag:state.bag,hp:state.hp,pendingDrops:state.pendingDrops}))}
  function restoreClaim(snapshot){
    if(!snapshot)return;state.bag=snapshot.bag;state.hp=snapshot.hp;state.pendingDrops=snapshot.pendingDrops;
    deferredPersist=false;api.changed?.();
  }
  function claimDrop(id){
    const record=state.pendingDrops[id];if(!record)return null;
    batch++;
    try{delete state.pendingDrops[id];if(Object.keys(record.items).length)collect(record.items);persist();return record}
    finally{if(!--batch&&deferredPersist){deferredPersist=false;persist()}}
  }
  function gameQuote(){
    let count=0,value=0
    for(const [id,price] of Object.entries(gamePrices)){
      const n=qty(id)
      if(Number.isSafeInteger(n)&&n>0){count+=n;value+=n*price}
    }
    return {count,value}
  }
  function sellGame(id){
    if(id!==undefined){
      if(!Object.hasOwn(gamePrices,id))return 0
      const count=qty(id)
      if(!Number.isSafeInteger(count)||count<1)return 0
      if(count===1)delete state.bag[id]
      else state.bag[id]=count-1
      persist()
      return gamePrices[id]
    }
    const {value}=gameQuote()
    if(!value||!Number.isSafeInteger(value))return 0
    for(const id of Object.keys(gamePrices))delete state.bag[id]
    persist()
    return value
  }
  function melee(target,damage,from){
    api.impact?.(from,target)
    const powerHit=power(damage)
    if(target.air||target.wild||target.worm||target.crab||target.rabbit||target.king||target.hp>6)return powerHit
    // The mercy rule applies only on the fresh target’s first club strike.
    // Switching weapons must never renew protection on an already hurt foe.
    const maxHP=target.maxHp??target.max??target.combatMaxHP??target.hp;
    if(target.hp<2||target.hp<maxHP)return powerHit
    const dealt=Math.min(target.hp-1,Math.max(Math.ceil(target.hp/2),powerHit))
    target.combatMaxHP=maxHP
    return dealt
  }
  function buy(id,coins){
    if(!catalog[id]||!catalog[id][1]||coins<catalog[id][1]||!give(id))return 0
    return catalog[id][1]
  }
  function landSpeed(running,drag,boots=true){
    const brush=['coat','slicker'].includes(state.wear.body)?1:1-drag
    // Challenge only: heavier armour trades sprint speed for protection.
    // Walking, swimming, roll mechanics and Story are unchanged.
    const challenge=typeof Campaign!=='undefined'&&Campaign.challenge==='challenge';
    const load=challenge&&running&&boots?(state.wear.body==='gold'?.90:state.wear.body==='steel'?.94:1):1;
    return brush*(state.energy>0?1.4:1)*(running&&boots&&state.wear.feet==='boots'?1.1:1)*load
  }
  const api={collection,storeDrop,claimDrop,claimSnapshot,restoreClaim,storeBody,clearBodies,trophyFor,gamePrices,gameQuote,craftCost,patterns,sew,sellGame,melee,craft,landSpeed,catalog,guns,gunIcon,shoot,volley,sparks,sidearms,throws,slots,qty,drink,advanceEnergy,power,chest,allowed,give,wear,absorb,reload,fire,toss,reward,collect,buy,restore,persist,
    gainThermal,renderThermalHearts,get thermalHearts(){return state.thermalHearts},get state(){return state},get weapon(){return state.weapon},
    select(i){if(allowed(i)&&state.weapon!==i){state.weapon=i;persist()}},
    get clips(){return state.clips},get outfit(){return state.wear},
    get protection(){return Object.values(state.wear).reduce((s,id)=>s+(state.hp[id]||0),0)}}
  let saved
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  restore(saved)
  return api
})()
