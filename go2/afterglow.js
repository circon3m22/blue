// The railway, tidal works and observatory share the flight grid used by the caves.
// Coordinates are metres relative to the underground origin. Paths also build the floor.
const Afterglow=(()=>{
  const names=['Последняя смена','Под обратной волной','Небо под ногами']
  const codes=['rail','tide','zenith']
  const mine=[1202,2155]
  function headframe({box,pole,rod,bud}){
    const timber=0x77412e,rust=0x984736,iron=0x384051
    for(let i=0;i<24;i++){
      const a=i*.78,r=2.5+i%4*.44
      bud([0x554950,0x806565,0x68595b][i%3],Math.sin(a)*r,1.1+Math.cos(a),-5.3+Math.cos(a)*2,1.54,2.18,1.49,.18,a)
    }
    box(0x1d1b2b,0,1.22,-2.14,3.8,4,.34)
    for(let i=0;i<10;i++)box(timber,0,.03,2-i*.47,2,.14,.23)
    for(const d of [-1,1]){
      box(iron,d*.61,.12,0,.11,.14,4.7)
      box(timber,d*1.83,1.27,-1.7,.43,4.6,.46)
      for(const h of [.4,2.83])box(iron,d*1.83,h,-1.7,.49,.21,.53)
      rod(timber,[d*1.83,2,-1.7],[d*.86,3.09,-1.7],.17)
      rod(timber,[d*2.7,-1,-4],[d*.92,6,-3],.19)
      box(iron,d*1.53,2.36,-1.35,.32,.61,.32)
      box(0xffbf55,d*1.53,2.36,-1.29,.29,.45,.32)
    }
    box(timber,0,3.22,-1.7,4.8,.46,.54)
    box(iron,0,5.92,-3,3.17,.23,.55)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      rod(rust,[Math.sin(a),6+Math.cos(a),-3],[Math.sin(a+Math.PI/8),6+Math.cos(a+Math.PI/8),-3],.094)
      if(j%2===0)rod(iron,[0,6,-3],[Math.sin(a),6+Math.cos(a),-3],.048)
    }
    pole(iron,0,6,-3,.24,.68,.24,Math.PI/2)
    for(const d of [-1,1])rod(0xe4ab58,[-.42*d,2.96,-1.35],[.42*d,3.54,-1.35],.067)
  }
  const plans=[
    {rooms:[[0,31,6],[-19,20,7],[0,13,6],[18,1,7],[0,-8,6],[-14,-19,6],[0,-31,8],
       [-33,4,8],[-31,-17,8],[30,-18,9],[26,-33,6],[24,22,7]],

     links:[[0,2],[0,1],[1,2],[2,4],[2,3],[3,4],[4,5],[5,6],[4,6],[1,7],[7,8],[8,5],[2,7],[0,11],[11,3],[3,9],[9,10],[9,4],[10,6]],
     tasks:[
      [24,22,'Возьми рукоять в ремонтном депо','Взять рукоять','Кнопик · На табеле вчерашняя дата. Кто-то ходит сюда каждую ночь.'],
      [0,13,'Вставь рукоять в стрелку','Перевести стрелку','Черемша · Отсюда рельсы уходят под бухту. Проводи вагонетку до подъёмника.'],
      [0,12,'Встань рядом с вагонеткой','Снять тормоз','Кнопик · На ящиках наш портовый штамп. В эту смену разгружали мой пароход.'],
      [18,1,'Сними блокировку в будке','Поднять шлагбаум','Черемша · Дальше путь свободен. Держись рядом с грузом.'],
      [0,-29,'Сверь груз на весовой','Сверить накладную','Кнопик · По накладной — уголь. А в щелях этот жёлтый свет.'],
      [-31,-17,'Запусти вентиляцию западной штольни','Включить вытяжку','Черемша · Тяга пошла. Проверь голоса за стеной, в старой раздевалке.'],
      [-33,4,'Выведи последнюю смену из ловушки','Открыть убежище','Горняк · Мы спрятались, когда они пригнали состав. Бери наш ключ от дробилки.'],
      [30,-18,'Останови дробилку в восточном карьере','Вставить ключ','Кнопик · Кто-то спрятал передатчик прямо под зубьями!'],
      [26,-33,'Забери передатчик из отстойника','Снять передатчик','Черемша · На нём номер насоса из Заводи. Вези его наверх.'],
      [0,-34,'Подними клеть с уликами','Выйти из шахты','']],
     guards:[[15,3],[19,-2],[-2,-25],[3,-29]]},
    {rooms:[[0,30,6],[-17,16,7],[17,16,7],[0,0,9],[-21,-13,7],[21,-13,7],[0,-29,8]],
     links:[[0,1],[0,2],[1,3],[2,3],[1,4],[2,5],[3,4],[3,5],[4,6],[5,6]],
     tasks:[
      [0,0,'Прочти шкалу прилива','Открыть щит','Фонарщик · Сначала западный тормоз. Восточный держи до отлива.'],
      [-21,-13,'Освободи западную турбину','Снять тормоз','Фонарщик · Дождись, пока спадёт вода. Латунный поплавок должен опуститься.'],
      [21,-13,'Включи восточную турбину в отлив','Замкнуть цепь','Черемша · У меня на рации опять ваш сигнал бедствия. Кнопик, там слышно тебя.'],
      [0,0,'Воспроизведи запись на щите в центре','Включить запись','Кнопик · Это я кричу с палубы. Слышишь гудок? Он прозвучал за секунду до удара.'],
      [-17,16,'Отведи воду из кабельного канала','Открыть сброс','Фонарщик · Напор падает. Перекрой второй контур на малой воде.'],
      [17,16,'Перекрой восточный контур в отлив','Закрыть затвор','Кнопик · Кабель ведёт к Северному маяку. Заберу запись с собой.'],
      [0,-29,'Вернись на поверхность с катушкой','Выйти к насосу','']],
     guards:[[-17,-12],[-22,-15],[18,-13],[22,-10],[2,3],[-3,-2]]},
    {relay:[11,7],rooms:[[0,30,6],[0,13,6],[-22,0,7],[0,-22,7],[22,0,7],[0,0,8],[-29,-23,7],[29,-23,7],[0,-36,6]],
     links:[[0,1],[1,5],[2,5],[3,5],[4,5],[1,2],[1,4],[2,6],[4,7],[6,3],[7,3],[6,8],[7,8],[3,8]],
     tasks:[
      [0,13,'Установи запись в проектор','Вставить катушку','Катрол · На каждой линзе есть риска. Совмести луч с золотой меткой на полу.'],
      [-22,0,'Западная линза','Запустить привод','Кнопик · Вижу огни Пасти. Это же наш последний курс.'],
      [0,-22,'Северная линза','Повернуть вручную','Черемша · Над гаванью погасли звёзды. У тебя там что происходит?'],
      [22,0,'Восточная линза','Зафиксировать отражённый луч','Кнопик · Эти огоньки, что разбегались по лесу… Они все слетаются сюда.'],
      [0,0,'Войди в свет под куполом','Прослушать ответ','Черемша · Слышал? Три коротких, три длинных. Нам ответили из-под маяка.'],
      [0,5,'Забери координаты источника','Забрать пластину','Кнопик · Черемша, я разглядел огни внизу. Там целый город. Координаты зашифрованы. Открою три шлюза проектора!'],
      [-29,-23,'Пробейся к западному шлюзу','Открыть западный шлюз','Фонарщик · Вижу на карте первый квартал. Перевожу насосы на восток.'],
      [29,-23,'Освободи восточную галерею','Затопить отводной канал','Катрол · Оба канала открыты. На северной плотине загорелись огни.'],
      [0,-36,'Сними блокаду северной плотины','Поднять последний шлюз','Черемша · Вода уходит! На пластине проступают цифры. Останови разряд в центре!'],
      [0,0,'Удержи площадь и погаси резонанс','Заземлить источник','Кнопик · Это Северный маяк. Я вижу координаты люка!'],
      [0,30,'Пластина расшифрована · к подъёмнику','Выйти к мельнице','']],
     guards:[]}
  ]
  function layout(i){
    const {rooms,links}=plans[i],grid=new Uint8Array(97*97)
    const disk=(x,z,r)=>{
      for(let u=Math.floor(x-r);u<=x+r;u++)for(let v=Math.floor(z-r);v<=z+r;v++)
        if((u-x)**2+(v-z)**2<=r*r)grid[u+48+(v+48)*97]=1
    }
    for(const [x,z,r] of rooms)disk(x,z,r)
    for(const [a,b] of links){
      const [x,z]=rooms[a],[X,Z]=rooms[b]
      for(let j=0;j<=60;j++)disk(x+(X-x)*j/60,z+(Z-z)*j/60,2.1)
    }
    if(i===2)for(let j=0;j<180;j++)disk(22*Math.cos(j*.035),22*Math.sin(j*.035),2.1)
    return grid
  }
  function build(T,art,origin,i){
    const {sin,cos,PI}=Math,tau=2*PI
    const plan=plans[i],grid=layout(i),rail=i===0,tide=i===1
    const root=new T.Group(),local=new T.Group()
    root.add(local);local.position.copy(origin);root.name=names[i]
    const iron=0x354153,gold=0xd79c54,trim=0xffdb88,wood=0x965237
    const colors=[[0x885349,0x71423b,0x935e47],[0x436269,0x395663,0x547379],[0x514976,0x453e64,0x39375a]][i]
    let seed=812+i
    const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const add=(m,x=0,y=0,z=0)=>{local.add(m);m.position.set(x,y,z);return m}
    const make=(name,fn,...at)=>add(art(fn,name),...at)
    const band=(rod,x,y,z,r,c,w,vertical=false)=>{
      const p=a=>[x+sin(a)*r,y+(vertical?cos(a)*r:0),z+(vertical?0:cos(a)*r)]
      for(let j=0;j<40;j++)rod(c,p(j*tau/40),p((j+1)*tau/40),w)
    }
    const moving=[]
    make(names[i],({box,pole,bud,rod,cone,tri})=>{
      for(let k=0;k<grid.length;k++){
        if(!grid[k])continue
        const x=k%97-48,z=Math.floor(k/97)-48,c=colors[rng()<.7?1:Math.floor(rng()*3)]
        const a=[x-.5,0,z-.5],b=[x+.5,0,z-.5],d=[x-.5,0,z+.5],e=[x+.5,0,z+.5]
        tri(c,a,e,b);tri(c,a,d,e)
        if(rail){
          // Weathered planking and fishplates along the narrow gauge.
          if(Math.abs(x)>1&&rng()<.65){
            tri(0x643a36,[x-.5,.012,z+.46],[x+.5,.012,z+.5],[x+.5,.012,z+.45])
            if(rng()<.14)box(0xb78a60,x-.38,.018,z+.37,.071,.036,.071)
          }
        }else if(tide&&x%3===0&&z%3===0){
          box(iron,x,.017,z,1.37,.04,.81)
          for(let l=-4;l<=4;l++)box(0x597c81,x+l*.147,.055,z,.063,.05,.79)
        }
        if(rail&&rng()<.1)bud(0xb28160,x,.012,z,.09,.04,.11)
        for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
          if(grid[k+dx+dz*97])continue
          const X=x+dx*.49,Z=z+dz*.49
          if(rail){
            const r=1.2+rng()
            bud(0x503642,x+dx*1.1,-2.16,z+dz*1.1,r,1.91,r,.52,rng())
            if((x+z)%2===0)bud(0x332d41,x+dx*2,-4.45,z+dz*2,r*2,2.1,r*2,.4,rng())
          }
          box(iron,X,-.66,Z,dx?.14:1.04,1.49,dz?.14:1.04)
          box((x+z)%4?colors[2]:gold,X,.074,Z,dx?.21:1.01,.14,dz?.21:1.01)
          if((x+z)%4===0){
            pole(iron,X,.44,Z,.088,.91,.088);pole(trim,X,.89,Z,.123,.14,.123)
            if(rail)bud(c,x+dx*1.7,-.9,z+dz*1.7,1.36,1.25+rng(),1.42,.37,rng())
            if(tide)rod(0x447f85,[X,-1,Z],[X,.53,Z],.17)
          }
        }
      }
      for(let j=0;j<94;j++){
        const a=tau*j/94,r=40+rng()*6,x=sin(a)*r,z=cos(a)*r
        if(rail||tide){
          for(let l=0;l<4;l++)bud(colors[l%3],x,l*2-3,z,3+rng(),2.1,3.8,.24,rng())
          if(tide)cone(0x448483,x,4,z,1.4,8*rng(),1.4)
        }else{
          pole(0x282b50,x,-7,z,1.8,12+rng()*5,1.8)
          for(let l=0;l<7;l++)box(trim,x+sin(l),-l*1.5,z-cos(l),.22,.47,.21)
        }
      }
      if(rail){
        for(let z=-34;z<=32;z++){
          box(0x502f32,0,.033,z,2.56,.075,.29)
          for(const s of [-1,1])box(gold,s*.78,.1,z,.23,.09,.13)
          if(z%6===0)for(const s of [-1,1]){
            const x=s*2.7
            box(wood,x,1.6,z,.31,4,.32)
            rod(gold,[x,2.2,z],[x+s*.91,3.37,z],.13)
            rod(iron,[x,3.2,z],[x,2.91,z+3],.036)
            rod(iron,[x,2.91,z+3],[x,3.2,z+6],.036)
            box(trim,x,2.51,z,.26,.4,.32)
          }
        }
        for(const x of [-.78,.78])box(0xaca19a,x,.114,-1,.12,.17,67)
        for(const [x,z] of [[-19,20],[18,1],[0,-31]]){
          for(let j=-4;j<=4;j++){
            if(z!==-31||Math.abs(j)>1)box(j%2?wood:0xbe7351,x+j,1.37,z-4,.93,2.78,.3)
            box(iron,x+j,3,z-3.85,1.08,.24,1.47,.24)
          }
          for(let j=0;j<5;j++){
            const X=x+3.9,Y=.53+Math.floor(j/3),Z=z+j%3
            box(wood,X,Y,Z,.98,.98,.98)
            for(const s of [-1,1])rod(gold,[X-.46,Y-.45*s,Z+.51],[X+.46,Y+.45*s,Z+.51],.05)
          }
          for(const h of [.3,2.5])box(iron,x,h,z-3.8,9,.13,.16)
        }
      }else if(tide){
        for(const s of [-1,1]){
          for(let n=0;n<3;n++){
            const x=s*(25+n*.91)
            rod(n===1?gold:0x398383,[x,-2,-28],[x,2,-20],.4)
            rod(0x398383,[x,2,-20],[x,2,12],.4)
            for(let z=-19;z<12;z+=3)pole(iron,x,2,z,.49,.21,.49,PI/2)
          }
          for(let z=-10;z<=10;z+=4){
            box(iron,10*s,1.3,z,.58,5,.65)
            for(let n=0;n<5;n++)box(n%2?gold:wood,10*s,2.8+n*.23,z,.69,.14,.8)
          }
        }
        for(let j=0;j<4;j++)band(rod,0,.03,0,2+j*1.4,j%2?gold:iron,.065)
      }else{
        for(const [x,z] of plan.rooms.slice(6)){
          for(const d of [-1,1]){
            box(iron,x+d*3,1.95,z-2,1.2,4.9,1.45)
            for(let k=0;k<5;k++)box(gold,x+d*3,.7+k*.78,z-2,1.31,.16,1.6)
            bud(0x86fff5,x+d*3,4.5,z-2,.46,.64,.46)
          }
          for(let k=-4;k<=4;k++)box(iron,x+k*.62,1.47,z-2,.29,3.16,.41)
          box(gold,x,3.4,z-2,7.6,.58,1.72)
        }
        for(let j=1;j<=7;j++)band(rod,0,.026,0,[1.6,3,5,7,20.5,22,23.5][j-1],j%2?gold:trim,.04)
        for(let j=0;j<96;j++){
          const a=j*tau/96
          rod(gold,[21*sin(a),.04,21*cos(a)],[(j%4?21.6:22.6)*sin(a),.04,(j%4?21.6:22.6)*cos(a)],.074)
          if(j%6)continue
          const x=27*sin(a),z=27*cos(a)
          pole(0x72618c,x,1,z,.73,5,.73)
          for(const h of [0,2.8,3.5])pole(gold,x,h,z,.91,.21,.91)
          cone(0x53476e,x,4.7,z,.98,2.4,.98)
          bud(trim,x,6,z,.23,.23,.23)
        }
      }
    })
    // Moving mechanisms use individual pivots. Static masonry stays in one batch.
    const light=(color,power,r,...at)=>add(new T.PointLight(color,power,r,1.35),...at)
    const lamp=light([0xffbc87,0x93f6ff,0xd4c4ff][i],11,13,0,3,0)
    const beacon=light(0xffcb43,9,7)
    const hot=new T.MeshBasicMaterial({color:0xffe267})
    const dot=add(new T.Mesh(new T.OctahedronGeometry(.27),hot))
    let fan,crusher,miners,cart,gate,flood,core,city,foam,relay,relayLight,relayBeam
    const wheels=[],lenses=[],beams=[]
    const ray=(width,len,color)=>{
      const m=add(new T.Mesh(new T.BoxGeometry(width,width,len),new T.MeshBasicMaterial({color,transparent:true,opacity:.76,depthWrite:false})))
      return m
    }
    // A turquoise hoist marks the return point in all three sets.
    make('Клеть подъёмника',({box,rod,pole})=>{
      const z=plan.rooms[0][1]+1.8
      for(const x of [-1.6,1.6]){
        box(iron,x,1.42,z,.28,2.9,.26)
        box(0x74ffdf,x,1.7,z,.32,.49,.32)
        rod(gold,[x,2.9,z],[x,7,z],.05)
      }
      for(let j=0;j<9;j++)box(j%2?iron:gold,j*.41-1.64,2.88,z,.41,.26,.27)
      pole(iron,0,.026,z,1.59,.065,1.59)
    })
    const consoles=[]
    for(const [x,z] of plan.tasks){
      if(consoles.some(p=>p.x===x&&p.z===z))continue
      consoles.push({x,z})
      make('Пульт',({box,pole,bud})=>{
        pole(iron,0,.37,0,.41,.76,.41)
        pole(gold,0,.73,0,.49,.09,.49)
        box(iron,0,.91,0,.9,.32,.58,.21)
        for(let l=-1;l<=1;l++)bud(l?trim:0x83ffcc,l*.21,1.086,.01,.071,.05,.083)
        pole(wood,.33,1.17,.23,.05,.44,.05)
        bud(0xf35039,.33,1.42,.23,.098,.1,.098)
      },x+.85,0,z)
    }
    // The hand crank, freight bill and recording actually leave their stands.
    const cacheSite=[[-14,-19],[17,16],[13,18]][i]
    const cache=make('Сейф с красной пломбой',({box,rod})=>{
      box(iron,0,.62,0,1.58,1.24,1.16)
      for(const x of [-.67,.67])box(gold,x,.62,0,.13,1.34,1.23)
      for(const z of [-.61,.61])for(const d of [-1,1])rod(0xff4432,[-.44,.63+d*.43,z],[.44,.63-d*.43,z],.081)
      box(0xe44932,0,1.29,0,.66,.08,.56)
    },cacheSite[0],0,cacheSite[1])
    const props=[]
    function exhibit(step,name,fn,x,z){
      const prop=make(name,fn,x+.85,1.3,z)
      props.push({step,prop})
    }
    if(rail){
      exhibit(0,'Съёмная рукоять',({rod,bud})=>{
        rod(trim,[-.39,0,0],[.09,.47,0],.073)
        rod(iron,[.09,.47,0],[.09,.47,.42],.078)
        bud(0xf55428,.09,.47,.43,.12,.12,.14)
      },24,22)
      exhibit(4,'Грузовая ведомость',({box})=>{
        box(0xffe6aa,0,.3,0,.73,.81,.053,-.25)
        for(let l=0;l<4;l++)box(wood,-.04,.18+l*.112,.064-l*.028,.5,.031,.034)
        box(0xb04839,.14,.036,.105,.17,.165,.029)
      },0,-29)
    }
    if(tide||i===2){
      exhibit(tide?3:0,'Бортовая запись',({pole,box})=>{
        box(iron,0,.33,0,1.32,.82,.16)
        for(const x of [-.32,.32]){
          pole(trim,x,.38,.13,.282,.1,.282,PI/2)
          pole(wood,x,.38,.2,.205,.07,.205,PI/2)
          pole(gold,x,.38,.26,.071,.07,.071,PI/2)
        }
        box(gold,0,.093,.21,.69,.031,.05)
      },0,tide?0:13)
    }
    if(i===2)exhibit(5,'Координаты',({box,rod})=>{
      box(gold,0,.4,0,.84,.83,.08)
      for(let j=0;j<4;j++)rod(trim,[-.29,.15+j*.15,.06],[.28,.27+j*.15,.06],.025)
    },0,5)
    if(rail){
      // Service galleries branch off the freight line.
      make('Подземная узкоколейка',({box,rod,pole,bud})=>{
        for(const [a,b] of plan.links){
          const [x,z]=plan.rooms[a],[X,Z]=plan.rooms[b]
          if(!x&&!X)continue
          const len=Math.hypot(X-x,Z-z),dx=(X-x)/len,dz=(Z-z)/len
          const at=(u,v,h)=>[x+dx*u+dz*v,h,z+dz*u-dx*v]
          for(const d of [-1,1])rod(iron,at(0,d*.64,.09),at(len,d*.64,.09),.072)
          for(let m=1;m<len;m+=1.35)rod(wood,at(m,-1,.052),at(m,1,.052),.089)
          for(let m=5;m<len-2;m+=7){
            const [u,,v]=at(m,1.81,0)
            pole(iron,u,1.19,v,.1,2.38,.1)
            box(trim,u,2.25,v,.34,.47,.34)
            box(iron,u,2.53,v,.48,.13,.48)
          }
        }
        for(const [x,z] of plan.rooms.slice(7)){
          for(let j=0;j<20;j++){
            const a=j*2.39
            bud(j%4?0x67454a:0xf6a04b,x+4.6*sin(a),.21,z+4.6*cos(a),.43,.38,.48,a,0,.4)
          }
          for(const d of [-1,1])box(wood,x+d*2.44,1.74,z-2,.46,3.54,.46)
          box(wood,x,3.55,z-2,5.7,.54,.49)
          for(let j=0;j<9;j++)box(j%2?iron:gold,x+(j-4)*.43,3.53,z-1.72,.34,.23,.09)
        }
      })
      fan=make('Вытяжная турбина',({box,pole})=>{
        pole(iron,0,0,0,.51,.73,.51,PI/2)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          box(j%2?gold:0x96a7ab,1.12*cos(a),1.12*sin(a),0,1.43,.44,.17,0,0,a+.27)
        }
      },-31,1.91,-19)
      crusher=make('Зубья дробилки',({box,cone})=>{
        box(iron,0,0,0,3.65,.88,1.31)
        for(let j=-3;j<=3;j++)cone(j%2?trim:gold,j*.47,-.61,0,.25,.78,.28,PI)
      },30,2,-20)
      miners=make('Последняя смена',({box,bud,pole})=>{
        for(const x of [-1.6,-.3,1.15]){
          for(const d of [-1,1])box(iron,x+d*.17,.21,0,.27,.39,.31)
          box(x<0?0x376681:0xc56a34,x,.63,0,.66,.68,.39)
          bud(0xffc28c,x,1.13,0,.4,.4,.37)
          bud(0xc0ad95,x,.96,.23,.37,.31,.23)
          for(const d of [-1,1])box(0x261c30,x+d*.15,1.2,.35,.088,.12,.064)
          pole(gold,x,1.47,0,.48,.19,.48)
          bud(gold,x,1.54,0,.39,.26,.4)
          box(trim,x,1.59,.41,.19,.19,.1)
        }
      },-33,0,2.6)
      make('Тросовые лебёдки',({box,rod,pole,bud})=>{
        for(const [x,z] of [[-19,20],[18,1],[0,-31]]){
          const X=x-3
          for(const d of [-1,1]){
            rod(iron,[X+d,0,z],[X,4,z],.14)
            pole(gold,X+d*.82,1,z,.91,.16,.91,0,0,PI/2)
          }
          for(let j=0;j<12;j++)pole(j%2?wood:iron,X+j*.13-.7,1,z,.64,.13,.64,0,0,PI/2)
          rod(gold,[X,4,z],[X+3,4,z-1],.17)
          rod(iron,[X,2.1,z],[X+3,4,z-1],.11)
          rod(iron,[X+3,4,z-1],[X+3,2,z-1],.04)
          bud(trim,X+3,2,z-1,.16,.23,.16)
        }
        // The middle of the loading bay remains clear for the shaft entrance.
        for(let j=0;j<34;j++){
          const x=(j%2?1:-1)*(5+rng()*2),z=28-j*1.72
          if(grid[Math.round(x)+48+(Math.round(z)+48)*97])continue
          bud(0x694544,x+.5,-1.7,z+.5,1.7,1.91,1.84,.12,rng())
          pole(0x382738,x+.5,-6,z+.5,1.05,9,1.05)
          for(let n=0;n<3;n++)bud(n===2?trim:gold,x+rng(),.13,z+rng(),.23,.86*rng(),.26,.37,rng())
        }
      })
      cart=make('Вагонетка',({box,pole,rod,bud})=>{
        box(iron,0,.38,0,2,.34,2.4)
        for(const s of [-1,1]){
          for(const z of [-.78,.78])pole(iron,s*.81,.266,z,.28,.22,.28,0,0,PI/2)
          for(let j=0;j<3;j++){
            box(wood,s*.88,.58+j*.24,0,.15,.21,2.25)
            box(wood,0,.58+j*.24,s*1.07,1.86,.21,.15)
          }
          for(const z of [-1,1])rod(gold,[s*.95,.42,z],[s*.95,1.26,z],.081)
        }
        for(let j=0;j<27;j++)bud(j%3?trim:gold,rng()*1.41-.7,.97+rng()*.33,rng()*1.7-.85,.21,.23,.26)
      })
      gate=make('Семафор',({box})=>{
        for(let j=0;j<8;j++)box(j%2?trim:0xbe4238,.25+j*.5,0,0,.5,.18,.18)
      },-2,.94,-5)
    }else if(tide){
      make('Медная магистраль',({rod,box,pole})=>{
        for(const s of [-1,1]){
          for(const off of [-.22,.22]){
            rod(gold,[off,.05,0],[21*s+off,.05,-13],.064)
            rod(gold,[21*s+off,.05,-13],[off,.05,-29],.064)
          }
          for(let j=0;j<13;j++){
            const x=s*(16+j*.81)
            box(iron,x,1,-18.7,.76,5,.57)
            for(let n=0;n<4;n++)box(n%2?0x73c6cd:0x347880,x,.7+n*.65,-18.4,.51,.46,.12)
          }
          for(let j=0;j<7;j++)pole(j%2?trim:iron,19*s,.25*j,-14,.16,.25,.16)
        }
      })
      flood=add(new T.Mesh(new T.PlaneGeometry(88,88,84,84),new T.MeshPhongMaterial({color:0x17748a,emissive:0x082b44,shininess:85,flatShading:true})))
      flood.rotation.x=-PI/2
      foam=make('Пена у колёс',({bud})=>{
        for(const s of [-1,1])for(let n=0;n<135;n++){
          const a=rng()*tau,r=2+rng()*2
          bud(n%3?0xb7edf0:0x78a9c5,s*21+r*sin(a),rng()*.23,-17.4+r*cos(a),.24,.088,.32)
        }
      })
      for(const s of [-1,1]){
        wheels.push(make('Приливное колесо',({box,rod,pole})=>{
          for(const z of [-.64,.64])band(rod,0,0,z,3.04,gold,.12,true)
          for(let j=0;j<14;j++){
            const a=j*tau/14
            rod(iron,[0,0,0],[3*sin(a),3*cos(a),0],.118)
            box(0x7bb5ae,3*sin(a),3*cos(a),0,.19,.81,1.62,0,0,-a)
          }
          pole(gold,0,0,0,.64,2.11,.64,PI/2)
        },21*s,1.86,-17.4))
      }
      moving.push(make('Поплавок',({pole})=>{
        for(let j=0;j<5;j++)pole(j%2?trim:0xff4a39,0,j*.21,0,.21,.206,.21)
      },19,0,-13))
    }else{
      for(const [x,z] of plan.tasks.slice(1,4)){
        lenses.push(make('Гелиостат',({pole,rod,bud,box})=>{
          pole(iron,0,.55,0,.33,1.16,.33)
          band(rod,0,1.82,0,1.1,gold,.112,true)
          bud(0x55cccf,0,1.82,0,1.02,1.02,.16)
          box(trim,0,1.82,.33,.31,.23,.43)
        },x,0,z))
        beams.push(ray(.103,1,0xffdb53))
      }
      // The eastern lens receives a separate real relay on the gallery. No
      // third identical timer minigame: restore this reflector first.
      const [rx,rz]=plan.relay;relay=make('Промежуточный отражатель',({pole,rod,box,bud})=>{
        pole(iron,0,.51,0,.32,1.05,.32);pole(gold,0,1.03,0,.5,.13,.5);
        rod(gold,[-.62,1.34,0],[.62,2.1,0],.065);box(0x71b9c9,0,1.71,0,.19,.95,.97,0,.72,.44);
        bud(trim,0,2.25,0,.19,.18,.19)
      },rx,0,rz);
      relayLight=light(0x7affdd,2,6,rx,2.27,rz);relayBeam=ray(.072,1,0xffdb53);
      // A brass sight on each radial mark and a relief of the city under the bay.
      make('Знаки наведения',({box,rod})=>{
        for(const [x,z] of plan.tasks.slice(1,4)){
          const a=Math.atan2(-x,-z)
          for(let j=0;j<7;j++)box(trim,x*(.85-j*.026),.055,z*(.85-j*.026),.24,.088,.4,0,a)
          for(const side of [-1,1])rod(trim,[x*.69,.09,z*.69],[x*.74+side*cos(a)*.67,.09,z*.74-side*sin(a)*.67],.105)
        }
      })
      city=make('Город под маяком',({box,pole,cone,bud,rod})=>{
        for(let j=0;j<76;j++){
          const a=j*2.4,r=2.9+Math.sqrt(j/76)*3.9,x=r*sin(a),z=r*cos(a)
          const h=.55+1.93*rng()
          box(0x524579,x,h/2,z,.61,h,.67,0,a)
          cone(gold,x,h+.32,z,.51,.67,.51,0,a)
          for(let n=0;n<3;n++)box(trim,x,h*(.26+n*.23),z,.64,.059,.695,0,a)
          if(j%3===0)rod(gold,[x,h,z],[x,h+1.26,z],.035)
        }
        for(let j=0;j<7;j++)pole(j%2?0xbb4739:trim,0,j*.57,-4.4,.95-j*.069,.59,.95-j*.069)
        pole(iron,0,4,-4.4,.97,.18,.97)
        bud(trim,0,4.52,-4.4,.51,.52,.51)
        cone(gold,0,5.25,-4.4,.88,.72,.88)
      })
      city.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.84,depthWrite:true})
      core=add(new T.Mesh(new T.IcosahedronGeometry(.77,1),hot),0,2,0)
      for(let j=0;j<3;j++){
        const ring=add(new T.Mesh(new T.TorusGeometry(1.43+j*.37,.044,6,54),hot),0,2,0)
        ring.rotation.x=j*1.03;moving.push(ring)
      }
    }
    const stars=new T.BufferGeometry(),pts=[]
    for(let j=0;j<940;j++)pts.push(rng()*74-37,rng()*(i===2?18:6)-(i===2?14:1),rng()*76-38)
    stars.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    const dust=add(new T.Points(stars,new T.PointsMaterial({color:[0xffaf69,0x83eaea,0xffea92][i],size:.081})))
    function animate(p,t,state,target,water,dt,spin=0){
      lamp.position.copy(p).sub(origin);lamp.position.y+=3
      dot.position.copy(target).sub(origin);dot.position.y=2.3+.16*sin(t*3);dot.rotation.y=t*2
      beacon.position.copy(dot.position);beacon.intensity=10+2*sin(4*t)
      dust.position.y=.35*sin(t*.71)
      const step=state.step
      for(const {step:until,prop} of props)prop.visible=step<=until
      if(rail){
        fan.rotation.z+=dt*(step>5?5:.13)
        crusher.position.y=step>7?2.45:1.75+.71*cos(t*3)
        miners.visible=step<=6
        miners.position.y=.044*Math.abs(sin(t*4))
        cart.position.z=state.z??12
        gate.rotation.z=step>=4?1.52:0
      }else if(tide){
        flood.position.y=-1.05+water*.83
        foam.position.y=flood.position.y+.04;foam.position.z=.19*sin(t*3)
        const a=flood.geometry.attributes.position
        for(let j=0;j<a.count;j++)a.setZ(j,.076*sin(a.getX(j)+t*2)+.07*cos(a.getY(j)*1.8+t*2.7))
        a.needsUpdate=true;flood.geometry.computeVertexNormals()
        moving[0].position.y=.12+water
        wheels.forEach((m,j)=>m.rotation.z+=((step>=j+2?1:.04)*(j?1:-1))*dt)
      }else{
        city.visible=step>=5;city.scale.y=step>=10?1:step>=6?.14:1
        lenses.forEach((m,j)=>{
          const a=Math.atan2(-m.position.x,-m.position.z)+(step>j+1?0:-[2,3,1][j]*PI/4+(step===j+1?spin:0))
          m.rotation.y=a
          const beam=beams[j],len=step>j+1?22:5
          beam.visible=step>=j+1;beam.scale.z=len;beam.rotation.y=a
          beam.position.set(m.position.x+sin(a)*len/2,1.82,m.position.z+cos(a)*len/2)
        })
        relay.rotation.y=state.relay?-.74:0;relayLight.intensity=state.relay?8:1;
        if(relayBeam){const [x,z]=plan.relay;relayBeam.visible=step>=3&&!!state.relay;relayBeam.position.set(x*.5,1.82,z*.5);relayBeam.rotation.y=Math.atan2(-x,-z);relayBeam.scale.z=Math.hypot(x,z)}
        core.visible=step>=4&&step<10;core.rotation.y=t;core.scale.setScalar((step>=5?1.37:.76)+.09*sin(t*4))
        moving.forEach((ring,j)=>{ring.visible=step>=4&&step<10;ring.rotation.y=t*(.3+j*.24);ring.rotation.z=t*.31})
      }
    }
    function dispose(){
      root.removeFromParent()
      city?.material.dispose()
      local.traverse(m=>{
        m.geometry?.dispose()
        if(m.material&&!m.geometry?.attributes.color)m.material.dispose()
      })
    }
    return {root,grid,animate,dispose,city,cache,cacheSite}
  }
  return {plans,names,codes,layout,build,mine,headframe}
})()
