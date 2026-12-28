// One magazine per gun, shared by every walker and combat scene.
const Arsenal=(()=>{
  const key='go2.armory.1', guns=['paw','pistol','club','uzi'], throws=['frag','fire','smoke','flash','c4']
  const catalog={
    club:['Дубинка',0,1,'Ближний бой · ломает деревья'],
    pistol:['Пистолет',14,1,'9 мм · магазин на 17'],
    uzi:['УЗИ',32,1,'9 мм · магазин на 32'],
    ammo:['Патроны 9 мм',3,20,'Для пистолета и УЗИ'],
    frag:['Осколочная',4,1,'Взрыв по площади'],
    fire:['Коктейль Молотова',3,1,'Оставляет огонь'],
    smoke:['Дымовая',2,1,'Скрывает от врагов'],
    flash:['Светошумовая',4,1,'Оглушает на 10 секунд'],
    c4:['Заряд C4',7,1,'Повторное нажатие — подрыв'],
    cap:['Кепка разведчика',4,1,'Голова · лёгкая кепка','head',0,'54c9af'],
    helm:['Стальной шлем',12,1,'Голова · 2 удара','head',2,'89a9d8'],
    coat:['Куртка моряка',5,1,'Одежда · защита от кустов','body',0,'e05745'],
    hide:['Кожаная броня',8,1,'Броня I · 3 удара','body',3,'ca814d'],
    steel:['Кольчуга',17,1,'Броня II · 6 ударов','body',6,'8da7c2'],
    gold:['Панцирь стража',30,1,'Броня III · 10 ударов','body',10,'ffc348'],
    boots:['Сапоги следопыта',7,1,'Обувь · +10% к бегу на острове','feet',0,'62bf95'],
    snow:['Снегоступы',9,1,'Обувь · легче идти по снегу','feet',0,'f0b164']
  }
  const slots={head:'Голова',body:'Корпус',feet:'Обувь'}
  let state
  function restore(value){
    const fresh={bag:{},wear:{},hp:{},clips:[0,0,0,0],opened:{},weapon:0}
    state=value?.bag&&value?.clips?value:fresh
    if(!allowed(state.weapon))state.weapon=0
    persist()
  }
  function persist(){
    try{localStorage.setItem(key,JSON.stringify(state))}catch{}
    api.changed?.()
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
  function wear(id){
    const slot=catalog[id]?.[4]
    if(!slot||!qty(id))return
    state.wear[slot]=state.wear[slot]===id?null:id
    persist()
  }
  function absorb(){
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
    return false
  }
  function reload(i,capacity){
    if(!allowed(i)||!capacity)return 0
    const n=Math.min(qty('ammo'),Math.max(0,capacity-state.clips[i]))
    if(n){state.bag.ammo-=n;state.clips[i]+=n;persist()}
    return state.clips[i]
  }
  function fire(i){
    if(!allowed(i)||!(state.clips[i]>0))return false
    --state.clips[i];persist();return true
  }
  function toss(i){
    const id=throws[i]
    if(!qty(id)){api.note?.('Нет в рюкзаке · '+catalog[id][0]);return false}
    --state.bag[id];persist();return true
  }
  function reward(n){
    const gifts=[null,null,{pistol:1,ammo:34},{smoke:2,frag:2,hide:1},{uzi:1,ammo:64,flash:2},{c4:2,fire:3},{gold:1}][n]
    if(!gifts||state.opened['mission'+n])return
    state.opened['mission'+n]=true
    collect(gifts)
  }
  function collect(items){
    const earned=[]
    for(const [id,n] of Object.entries(items)){
      if(give(id,n))earned.push(catalog[id][0]+(n>1?' ×'+n:''))
      else{give('ammo',8);earned.push('9 мм ×8')}
    }
    api.note?.(earned.join('  ·  '))
  }
  function buy(id,coins){
    if(!catalog[id]||!catalog[id][1]||coins<catalog[id][1]||!give(id))return 0
    return catalog[id][1]
  }
  const api={catalog,guns,throws,slots,qty,allowed,give,wear,absorb,reload,fire,toss,reward,collect,buy,restore,persist,
    get state(){return state},get weapon(){return state.weapon},
    select(i){if(allowed(i)&&state.weapon!==i){state.weapon=i;persist()}},
    get clips(){return state.clips},get outfit(){return state.wear},
    get protection(){return Object.values(state.wear).reduce((s,id)=>s+(state.hp[id]||0),0)}}
  let saved
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  restore(saved)
  return api
})()
