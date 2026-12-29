// Interior floor plates share a 72 × 68 m footprint; the island exterior is unchanged. Rows run from north to south.
function keepPlan(){
  const rooms={},edges=[]
  // Shared partition lines keep opposite door jambs coincident. The outer
  // stairwells meet on both storeys even when internal bays change width.
  const plates={
    b:[[16,24,14,18],[22,20,26]],
    c:[[18,14,22,18],[22,26,20]],
    l:[[18,24,14,16],[20,28,20]],
    g:[[18,16,22,16],[20,26,22]],
    r:[[18,18,18,18],[22,24,22]]
  }
  // Old saves contain island coordinates, not offsets in a room. Keep the
  // original plate definition to restore the same place in the same room.
  const platesV2={
    b:[[12,20,10,14],[18,16,20]],c:[[14,10,18,14],[18,20,16]],
    l:[[14,20,10,12],[16,22,16]],g:[[14,12,18,12],[16,20,18]],
    r:[[14,14,14,14],[18,18,18]]
  }
  const sum=a=>a.reduce((x,y)=>x+y,0)
  function bounds(plan,id){
    const [cols,bands]=plan[id[0]],i=Number(id.slice(1)),merged=id==='r5'
    const col=i%4,row=merged?0:i>>2,span=merged?2:1
    const w=sum(cols.slice(col,col+span)),d=sum(bands.slice(row,row+span))
    return {x:sum(cols.slice(0,col))+w/2-sum(cols)/2,
      z:sum(bands.slice(0,row))+d/2-sum(bands)/2,w,d}
  }
  function remapV2(id,x,z){
    const next=rooms[id]
    if(!next||!Number.isFinite(x)||!Number.isFinite(z))return null
    const old=bounds(platesV2,id)
    return {x:next.x+(x-old.x)*next.w/old.w,z:next.z+(z-old.z)*next.d/old.d}
  }
  function floor(code,level,rows){
    rows.forEach(([name,style,army='',prop='',text=''],i)=>{
      if(!name)return // The throne hall spans the four middle-northern roof cells.
      const id=code+i
      rooms[id]={id,level,name,style,army,prop,text,...bounds(plates,id),doors:[]}
    })
  }
  floor('b',-1,[
    ['Родник под скалой','well','sa','tap','Холодная вода смывает чёрную краску. На дне чаши проступают три знака.'],
    ['Цистерна','pipes','','p213','Уровень воды упал. За решёткой блестит ключ от камер.'],
    ['Зал допросов','office','hs','note','В приказе вместо подписи отпечаток короны. «Всю медь из колоколов доставить наверх».'],
    ['Колодец цепей','stairs','J','up','Тюремщик забыл снять с пояса связку ключей.'],
    ['Камера лоцмана','cell','s','free','Лоцман · Это я велел Черемше зажечь маяк. Король отвечает на свет бурей.'],
    ['Караул решёток','hall','ms','ambush'],
    ['Камера медника','cell','sa','free','Медник · Я отлил ему корону. Внутри три камертона. Они поют, когда море злится.'],
    ['Коллектор','pipes','','trap'],
    ['Канализация','pipes','','note','Схема стоков. За восточной дверью склад. Оттуда иди на север через караул к цистерне. Открой вентили по порядку — центр, запад, восток.'],
    ['Склад конфиската','store','m','chest'],
    ['Старая штольня','mine','','lever','Цепь уходит под стену. За обвалом открылся лаз.'],
    ['Контрабандный тайник','gold','a','relic','Морская печать · Рельеф старой гавани, ещё без стен.']
  ])
  floor('c',0,[
    ['Северная казарма','beds','mms','chest'],
    ['Копейная галерея','hall','ssb','ambush'],
    ['Пороховой погреб','store','bh','lever','Засов оружейной отходит.'],
    ['Надвратная караулка','stairs','m','note','Штурманская запись · Комендант унесёт ключ от парадной лестницы к знамени.'],
    ['Кузница','forge','hh','anvil','Накладки медника укрепили оружие. Только в замке каждый удар наносит на единицу больше урона.'],
    ['Плац знамён','yard','mbs','ambush'],
    ['Двор у коновязи','yard','ab','trap'],
    ['Южная казарма','beds','gmm','chest'],
    ['Парадная лестница','stairs','C','up'],
    ['Оружейная','arms','gh','key','Из ножен выпал бронзовый ключ с гербом коменданта.'],
    ['Галерея щитов','arms','ggs','trap'],
    ['Амбар','store','','relic','Книга поставок · Весь хлеб острова три года свозили в эту крепость.']
  ])
  floor('l',1,[
    ['Чертоги астронома','stars','w','p312','На потолке вспыхнула карта звёзд. Между полок раздался щелчок.'],
    ['Большая библиотека','books','wb','note','Из дневника · «Мой сын не вернулся из моря. Если нельзя вернуть его, я остановлю волны».'],
    ['Архив под печатью','office','aa','key','В чертежах короны отмечены резонаторы. Красный круг на полу означает скорый разряд.'],
    ['Винтовая башня','stairs','W','up'],
    ['Тайная типография','books','','lever','Поддельные приказы о крушениях. Повернув литеру, ты открыл ход в архив.'],
    ['Трапезная','table','hmb','ambush'],
    ['Кухня','oven','m','food','Тёплый суп и сухари. Запас зелий пополнен.'],
    ['Холодная кладовая','store','a','relic','Письмо сына · «Не жди меня. Моя шлюпка идёт за выжившими».'],
    ['Хоры','stairs','','note','Звездочёт · В обсерватории сначала взойдёт правая звезда, затем левая и средняя.'],
    ['Скрипторий','books','wa','trap'],
    ['Спальни писцов','beds','ms','chest'],
    ['Капелла','glass','wg','note','Медник · Поймай тишину между ударами. Щиты гвардии открываются при замахе.']
  ])
  floor('g',2,[
    ['Западный бастион','roof','bbs','lever','Опущена западная цепь подъёмного моста.'],
    ['Стена соколов','roof','aba','trap'],
    ['Комнаты послов','beds','eg','chest'],
    ['Дозорная башня','stairs','e','note','Приказ · Закрыть обе цепи. Ни одна живая душа не должна услышать последний звон.'],
    ['Лазарет','well','wg','food','В шкафчике нашлись целебные настои.'],
    ['Галерея предков','glass','ee','ambush'],
    ['Львиный мост','roof','wbs','trap'],
    ['Восточный бастион','roof','eh','lever','Восточная цепь снята. Открывается зал присяги.'],
    ['Лестница короны','stairs','eg','up'],
    ['Зал присяги','arms','G','key','Маршал · Я охранял его от людей. Кто теперь защитит людей от него?'],
    ['Покои маршала','office','ea','relic','Орден верности · На обороте выцарапано имя лоцмана.'],
    ['Склад доспехов','forge','hg','chest']
  ])
  floor('r',3,[
    ['Западный шпиль','roof','web','lever','Западный колокол умолк. Первый витраж над троном погас.'],
    [],[],['Башня отлива','roof','eas','lever','Восточный колокол умолк. Печать трона треснула.'],
    ['Королевская спальня','beds','ea','note','На краю кровати стоит детский кораблик. Парус сшит из того же полотна, что знамёна.'],
    ['Зал штормовой короны','throne','K','throne'],[],['Сокровищница','gold','eg','relic','Вместо золота в ларце лежат письма, которые так и не дошли до семей моряков.'],
    ['Лунная терраса','stairs','','food','Последний привал. Черемша · Мы у подножия. Погаси оба колокола!'],
    ['Зимний сад','yard','aw','chest'],
    ['Зеркальный коридор','glass','ew','trap'],
    ['Личная стража','arms','ee','ambush']
  ])
  function link(a,b,lock='',secret=false){
    const u=rooms[a],v=rooms[b]
    function side(p,q){
      const stairs=q.level-p.level
      const x=stairs?0:Math.abs(q.x-p.x)>=p.w/2+q.w/2-.1?Math.sign(q.x-p.x):0
      const z=stairs?0:x?0:Math.sign(q.z-p.z)
      const dx=stairs?0:x?x*(p.w/2-.68):p.w>q.w?q.x-p.x:0
      const dz=stairs?(stairs>0?-4.5:4.5):z?z*(p.d/2-.68):0
      p.doors.push({to:q.id,x:dx,z:dz,dx:x,dz:z,stairs,lock,secret})
    }
    side(u,v);side(v,u);edges.push([a,b])
  }
  function paths(f,...routes){
    for(const run of routes)for(let i=1;i<run.length;i++)link(f+run[i-1],f+run[i])
  }
  paths('b',[8,9,5,1,0],[9,10],[5,6,2,1])
  link('b10','b11','b10',true);link('b5','b4','b1');link('b6','b7','b4 b6');link('b7','b3')
  link('b3','c3','b3!')
  paths('c',[3,2,1,0,4,5,6,7,3],[1,5],[7,11,10,6])
  link('c10','c9','c2');link('c9','c8','c9 c0! c7! c5!')
  link('c8','l8','c8!')
  paths('l',[8,9,5,1,0],[5,6,7,11,10,6],[9,10])
  link('l0','l4','l0',true);link('l1','l2','l4 l1');link('l2','l3','l2')
  link('l3','g3','l3!')
  paths('g',[3,2,1,0,4,5,6,7,3],[6,10,11,7],[2,6])
  link('g5','g9','g0 g7 g5!');link('g9','g8','g9')
  link('g8','r8','g8!')
  paths('r',[0,4,8,9,10,11,7,3])
  link('r9','r5','r0 r3')
  return {rooms,edges,remapV2}
}
