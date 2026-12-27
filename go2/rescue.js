// Южная бухта · 01. Progress is independent of combat resets and journal pins.
function createRescue(T,scene,shore,floor,audio,canAct,port,friend,command,coin,icon,world){
  const key='go2.rescue.1',root=new T.Group(),panel=document.getElementById('rescue')
  const label=panel.querySelector('span'),notice=panel.querySelector('.panel'),action=panel.querySelector('button')
  const replay=document.getElementById('rescueReplay')
  let mask=0,current=null,reachable=false,until=0,message='',clock=0,flareAt=-10
  try{mask=Number(localStorage.getItem(key))&15}catch{}
  if(mask!==15)mask&=7
  scene.add(root)
  const cube=new T.BoxGeometry(),paint=new Map()
  function part(group,color,x,y,z,w,h,d){
    if(!paint.has(color))paint.set(color,new T.MeshLambertMaterial({color}))
    const mesh=new T.Mesh(cube,paint.get(color))
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
    return mesh
  }
  const cream=0xffefb4,red=0xe73529,iron=0x263249
  function objective(x,depth,bit){
    const group=new T.Group(),z=shore(x)-depth,station=bit===8
    group.position.set(x,floor(x,z),z);root.add(group)
    if(station){
      for(let j=0;j<10;j++)part(group,j%2?red:cream,0,.26+j*.5,0,.14,.53,.14)
      for(const s of [-1,1]){
        part(group,iron,s*.41,1.08,0,.07,2.4,.07).rotation.z=s*.36
        part(group,iron,0,1.08,s*.41,.07,2.4,.07).rotation.x=-s*.36
      }
      for(const y of [3.8,4.35,4.9])part(group,iron,0,y,0,1.27,.065,.09)
      part(group,iron,0,.96,0,1.23,.84,.72)
      for(const s of [-1,1]){
        part(group,0x33cead,-.17,1.08,s*.37,.61,.27,.03)
        part(group,red,.35,1.08,s*.38,.17,.17,.05)
        for(let i=0;i<5;i++)part(group,cream,i*.19-.38,.77,s*.37,.08,.08,.05)
      }
    }else{
      group.rotation.y=bit*.37
      part(group,0xff882b,0,.38,0,.98,.74,.87)
      for(const s of [-1,1]){
        part(group,iron,s*.35,.38,0,.072,.8,.91)
        part(group,0x97411c,0,.38+s*.32,0,1,.063,.89)
        part(group,cream,0,.4,s*.448,.51,.5,.03)
        part(group,red,0,.4,s*.47,.35,.105,.023)
        part(group,red,0,.4,s*.47,.105,.35,.023)
      }
      part(group,cream,0,.762,0,.49,.032,.49)
      part(group,red,0,.79,0,.34,.031,.1)
      part(group,red,0,.79,0,.1,.031,.34)
    }
    return {bit,group,station,pos:group.position}
  }
  const points=[objective(1084,7,1),objective(1063,5,2),objective(1103,8,4),objective(1080,25,8)]
  const tower=points[3],sparks=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xffb93c}),64)
  const particle=new T.Object3D()
  sparks.frustumCulled=false;root.add(sparks)
  const stateKey='go2.delivery.2'
  let book={}
  try{book=JSON.parse(localStorage.getItem(stateKey))||{}}catch{}
  const state=Object.assign({dead:mask===15?31:0,club:mask===15,opened:0,med:0,wave:0,done:false},book)
  const save=()=>{
    try{localStorage.setItem(key,String(mask));localStorage.setItem(stateKey,JSON.stringify(state))}catch{}
    replay.hidden=!state.done
  }
  replay.hidden=!state.done
  replay.onclick=()=>{if(!confirm('Стереть прогресс всех сюжетных миссий?'))return;try{localStorage.removeItem(key);localStorage.removeItem(stateKey);localStorage.removeItem('go2.keep.1')}catch{}history.replaceState(null,"","#arrival");location.reload()}
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),vec=(x,z)=>new T.Vector3(x,floor(x,z),z)
  let team=[],guards=[],make,player,route=[],quest=[],drop,boat,peace=false,previous=0,ward=[]
  const target=(pos,name,kind)=>({pos,name,kind})
  const band=new T.Group();root.add(band)
  // Mission routes are painted exclusively on the atlas.
  const path=new T.CatmullRomCurve3(),bend=new T.Vector3(),sample=new T.Vector3()
  path.arcLengthDivisions=48
  function trace(p,goal){
    const end=goal.pos,points=path.points
    points.length=0;points.push(p)
    const dx=end.x-p.x,dz=end.z-p.z
    if(goal.kind!=='pin'&&world&&chapter()===3&&!idle()){
      const hub=at('marsh'),west=at('west'),east=at('east'),south=at('sluice')
      const side=p.x<hub.x?west:east
      if(p.z<hub.z+14&&Math.abs(p.x-hub.x)<29&&Math.abs(p.z-hub.z)<15){
        const edge=goal.site==='west'?west:goal.site==='east'?east:side
        const joint=vec(edge.x,hub.z)
        if(dist(p,joint)>1.4&&Math.abs(p.z-hub.z)<3)points.push(joint)
        if(goal.site==='sluice')points.push(vec(edge.x,south.z))
      }
    }
    if(goal.stop>goal.near){
      for(let j=goal.near+1;j<goal.stop;j++){
        const q=route[j]
        if((q.x-p.x)*dx+(q.z-p.z)*dz>0&&dist(p,q)>1.4)points.push(q)
      }
    }
    // A soft bow to a single nearby target, with no overshoot at its feet.
    if(points.length===1){
      const offset=Math.min(.085,1.3/Math.max(1,dist(p,end)))
      points.push(bend.lerpVectors(p,end,.5))
      bend.x+=dz*offset;bend.z-=dx*offset
    }
    points.push(end);path.needsUpdate=true
  }
  const aid=document.createElement('button');aid.id='useMed';aid.title='Вылечиться (H)';panel.append(aid)
  function say(s,d=3){message=s;until=clock+d}
  function treat(){
    if(!state.med||!canAct())return
    if(!command("recover"))return say("Здоровье уже полное",1.3)
    state.med--;save();audio.play("heal",player,.55);say("Здоровье восстановлено",1.6)
  }
  aid.onclick=treat
  function setup(enemies,factory,homes,flyer){
    bird=flyer
    team=enemies;make=factory
    team.forEach((g,j)=>{
      g.id01=j;g.hp=state.dead>>j&1?0:j===0?1:3
      if(!j&&!state.club&&!g.hp&&!drop)g.hp=1
      g.root.visible=!idle()&&!!g.hp&&(state.club||j===0)
    })
    if(ward.length)return
    for(const [j,h] of homes.houses.entries()){
      const pos=vec(...h.point(-.49,-.41));pos.y=h.y+.65
      const m=new T.Group();m.position.copy(pos);root.add(m)
      part(m,0x84472d,0,.23,0,.77,.41,.49)
      const lid=new T.Group();m.add(lid);lid.position.set(0,.42,-.25)
      part(lid,0xb46632,0,.076,.25,.81,.16,.53)
      for(const x of [-.26,.26]){
        part(m,0xffb640,x,.23,0,.075,.46,.509)
        part(lid,0xffc749,x,.08,.25,.086,.18,.55)
      }
      part(lid,cream,0,.015,.54,.144,.143,.05)
      ward.push({...target(pos,"Открыть сундук","chest"),h,m,lid,j})
    }
  }
  const burst=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xffe185}),16)
  burst.frustumCulled=false;burst.visible=false;root.add(burst)
  let impact=-9
  function struck(g){
    if(g.raid&&!g.hp)g.root.visible=g.ring.visible=false
    if(g.id01==null&&!g.raid)return
    impact=clock;burst.position.copy(g.p);burst.position.y+=1
    const hit=document.getElementById('strike')
    if(hit){hit.textContent=g.hp?'✦':'✦  НОКАУТ';hit.animate([{opacity:1,transform:'translate(-50%,0) scale(1.38)'},{opacity:0,transform:'translate(-50%,-55px)'}],{duration:480})}
    if(g.raid)return
    if(!g.hp&&g.id01>=30){
      state.fallen|=1<<(g.id01-30)
      if(chapter()===3){state.gates??={};state.gates[phase.split('/')[2]]=state.fallen}
      g.root.visible=false;save()
    }
    if(!g.hp&&g.id01<5){
      state.dead|=1<<g.id01
      if(!g.id01){
        const m=new T.Group();root.add(m)
        part(m,0x67322a,0,0,0,.14,.95,.14);part(m,0xe68833,0,.25,0,.26,.56,.25)
        for(let y of [.05,.4])part(m,cream,0,y,0,.28,.05,.28)
        drop={...target(g.p.clone(),"Подобрать дубинку","club"),m}
        say("Подбери дубинку дозорного")
      }
      save()
    }
    KordaScore.combat()
  }
  // Find a dry corridor over the actual island. Penalise steep rises and swims.
  function plan(){
    const N=110,step=5,originX=980,originZ=2110
    const point=i=>vec(originX+i%N*step,originZ+Math.floor(i/N)*step)
    const cell=p=>Math.round((p.x-originX)/step)+N*Math.round((p.z-originZ)/step)
    const start=cell(tower.pos),goal=cell(vec(...port(0,-14))),from=new Map(),cost=new Map([[start,0]]),front=new Set([start])
    const nodes=Array.from({length:N*N},(_,i)=>point(i))
    while(front.size){
      let id,best=Infinity
      for(const i of front){const value=cost.get(i)+dist(nodes[i],nodes[goal]);if(value<best){id=i;best=value}}
      if(id===goal)break
      front.delete(id)
      for(const d of [1,-1,N,-N,N-1,N+1,1-N,-1-N]){
        const j=id+d,b=nodes[j],a=nodes[id]
        if(!b||dist(a,b)>8)continue
        const rise=Math.abs(b.y-a.y),price=cost.get(id)+dist(a,b)+rise*2+(rise>3?70:0)+(b.y<.51?150:0)
        if(price<(cost.get(j)??Infinity)){cost.set(j,price);from.set(j,id);front.add(j)}
      }
    }
    for(let i=goal;i!=null;i=from.get(i))route.unshift(nodes[i])
    for(let k=-10;k<=20;k+=5){const p=vec(...port(0,k));p.y=Math.max(p.y,1.48);route.push(p)}
    const ship=boat=new T.Group();root.add(ship)
    ship.position.copy(vec(...port(-4.95,20)));ship.rotation.y=Math.atan(.5)
    ship.position.y=0
    for(let k=-6;k<=6;k++){
      const r=4.5-Math.max(0,k-2)*.74
      part(ship,0x11657a,0,.62,k,r,1.95,1.04)
      part(ship,0xd95139,0,1.38,k,r+.08,.28,1.04)
      part(ship,0xb37347,0,1.69,k,r+.12,.18,1.04)
    }
    part(ship,cream,0,2.77,-3.3,3.8,2,4.6);part(ship,red,0,3.84,-3.3,4,.21,4.9)
    for(let s of [-1,1])for(let i=0;i<4;i++)part(ship,iron,1.92*s,3,-4.9+i,.09,.75,.76)
    part(ship,iron,0,5,-3,.16,4,.16);part(ship,red,.7,6.6,-3,1.4,.7,.1)
    // Port-side rail opens towards the landing. The two lifebuoys frame the gap.
    for(const s of [-1,1]){
      for(let j=-5;j<=2;j++){
        if(s===1&&j===0)continue
        part(ship,cream,s*2.15,2.13,j,.045,.72,.045)
        if(j<2&&!(s===1&&j===-1))for(let y of [2.16,2.47])part(ship,cream,s*2.15,y,j+.5,.04,.04,1.02)
      }
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6
        part(ship,j%3?red:cream,2.24,2.12,s*1.65+.29*Math.sin(a),.106,.108,.16).rotation.x=a
      }
      for(let j=0;j<6;j++)part(ship,iron,s*2.275,.95,j-4.5,.07,.29,.31)
      part(ship,iron,.91*s,4.38,-4.52,.62,1.23,.71)
      part(ship,red,.91*s,4.82,-4.52,.69,.22,.78)
      part(ship,0xffcf55,s*1.58,3.98,-1.23,.18,.21,.18)
    }
    for(let i=0;i<3;i++)part(ship,0x214158,(i-1)*1.12,3,-.974,.94,.76,.072)
    for(let i=0;i<3;i++){
      const x=-1.38+i*.9
      part(ship,0xb86a36,x,2.17,2.6,.83,.76,.75)
      part(ship,cream,x,2.17,2.215,.46,.42,.04)
      part(ship,red,x,2.17,2.18,.34,.098,.042)
      part(ship,red,x,2.17,2.18,.098,.34,.042)
    }
    const captain=friend();ship.add(captain);captain.position.set(1.51,1.82,.15);captain.rotation.y=1.6
  }
  function clearPatrol(){
    for(const g of guards){g.ring.geometry.dispose();g.ring.material.dispose()}
    guards=[];band.clear()
  }
  function road(p,dt,inland){
    if(!route.length)plan()
    const wave=state.wave,index=wave===3?route.length-1:Math.floor(route.length*[.36,.58,.79][wave])
    const spot=route[index]
    if(peace&&wave<3){
      if(guards.length)clearPatrol()
      return [target(route.at(-1),'Доставить лекарства',dist(p,route.at(-1))<2.6?'finish':'walk')]
    }
    if(wave<3&&!guards.length&&dist(p,spot)<19&&inland&&make){
      band.visible=true
      say(["Засада на тропе!","Сахуры перекрыли перевал!","Последний дозор · Берегись вожака!"][wave])
      for(let j=0;j<wave+2;j++){
        const g=make(),boss=wave===2&&!j
        g.p=g.root.position;g.p.copy(route[index+j]);g.hp=boss?7:3;g.id01=10+j;g.timer=0;g.hit=0
        g.root.scale.setScalar(boss?1.27:1)
        if(boss)part(g.root,red,0,1.45,0,.86,.14,.86)
        const ring=new T.Mesh(new T.RingGeometry(1.53,1.61,32),new T.MeshBasicMaterial({color:0xff442d}))
        ring.rotation.x=-Math.PI/2;g.ring=ring;band.add(g.root,ring);guards.push(g)
      }
    }
    if(guards.length){
      band.visible=inland
      let alive=guards.filter(g=>g.hp)
      if(!alive.length){
        clearPatrol();state.wave++;world?.checkpoint?.();save();say(["Первый дозор снят. Ищи брод.","Остался капитан у порта.","Встречай Черемшу на пирсе."][state.wave-1],3);return []
      }
      for(const g of guards){
        g.ring.visible=false
        if(!g.hp||!inland)continue
        if(g.gearStun){g.wind=false;g.timer=.68;g.ring.visible=false;continue}
        const d=dist(g.p,p),dir=p.clone().sub(g.p);dir.y=0;dir.normalize()
        g.root.rotation.y=Math.atan2(dir.x,dir.z);g.timer-=dt;g.hit-=dt
        let hit=0
        if(g.wind){
          g.ring.visible=true;g.ring.position.copy(g.p);g.ring.position.y+=.12
          g.ring.material.color.setHex(g.timer<.22?0xffdc57:0xff442d)
          hit=1.2*Math.sin(Math.max(0,g.timer)*4.3)
          if(g.timer<=0){if(d<1.8&&!peace&&command("hurt"))say("Кувырок спасает от замаха!",1.25);g.wind=false;g.timer=1.14}
        }else if(d<1.58&&g.timer<=0){g.wind=true;g.timer=.68;KordaScore.combat()}
        else if(d>1.17&&d<26){
          g.p.addScaledVector(dir,dt*(g.hit>0?-3:2.13))
          for(const other of alive)if(other!==g&&dist(other.p,g.p)<1.07)g.p.addScaledVector(g.p.clone().sub(other.p).normalize(),dt*2)
          g.p.y=floor(g.p.x,g.p.z)
        }
        g.pose(clock*9,d>1.4?1:0,hit,false)
      }
      // A wide detour is a valid escape with the cargo.
      if(dist(p,spot)>22&&dist(p,route.at(-1))+10<dist(spot,route.at(-1))){
        clearPatrol();state.wave++;save()
        say("Дозор потерял след. Груз цел.",3);return []
      }
      return [target(alive[0].p,"Отбейся или обойди дозор","walk")]
    }
    let near=0
    for(let j=1;j<=index;j++)if(dist(route[j],p)<dist(route[near],p))near=j
    if(wave<3&&dist(p,spot)>19&&dist(p,route.at(-1))+16<dist(spot,route.at(-1))){state.wave++;save();return []}
    const stop=Math.min(index,near+(dist(p,route[near])>12?0:3))
    return [{near,stop,...target(route[stop],wave===3?"Пристань Ракушек":"Тропа в Ракушки",stop===index&&wave===3&&dist(p,spot)<2.6?"finish":"walk")}]
  }
  // -1 is an invitation. Only an explicit interaction advances into a chapter.
  const titles=['','Аптечки на отливе','Голос в эфире','Затопленная Заводь','Солнечный телеграф','Последний промер']
  const starts=['','beach','port','marsh','sands','boat']
  const chapter=()=>state.done?(state.next||2):1
  const idle=()=>chapter()<=5&&state.stage===-1
  if(state.stage==null)state.stage=state.done?-1:mask||state.club||state.dead||state.opened||!world?0:-1
  // Legacy saves recorded a linear sequence. Convert only the current
  // chapter to the corresponding set of completed actions.
  const evidence=['journal','core','sounder']
  const mirrors=['dawn','noon','dusk']
  const bearings=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ']
  const aim=mirrors.map((site,i)=>{
    if(!world)return 0
    const [x,z]=world.sites[site],[u,v]=world.sites[mirrors[i+1]||'sands']
    return (8+Math.round(Math.atan2(u-x,z-v)*4/Math.PI))%8
  })
  if(chapter()===3){
    state.valves??=state.stage>=2?3:state.stage===1?1:0
    state.gates??={[state.stage===1?'east':'west']:state.fallen||0}
  }
  if(chapter()===5)state.finds??=(1<<Math.max(0,Math.min(3,state.stage-1)))-1
  const at=name=>vec(...world.sites[name])
  let bird,timer=0,phase='',pool=[]
  const go=(name,text,kind='task')=>({...target(at(name),text,kind),site:name})
  function step(n,text){
    state.stage=n;state.fallen=0;timer=0
    state.turn=chapter()===4&&n>=0&&n<3?(aim[n]+5+n%2)%8:0
    say(text,6);save()
  }
  function finish(text){
    state.next=chapter()+1
    state.med++;for(let j=0;j<5;j++)coin()
    step(-1,text);audio.play('delivery',player,.6)
  }
  function interact(q){
    const n=chapter(),s=state.stage
    if(n>1)world.checkpoint?.()
    if(q.kind==='start'){
      if(n===2)state.packets=0
      if(n===3){state.valves=0;state.gates={}}
      if(n===5)state.finds=0
      step(0,[
        '',peace?"Черемша · Найди три аптечки на берегу и дай сигнал у мачты.":"Черемша · Одолей дозорного и подбери дубинку. Найди три аптечки на берегу. Остальных можно обойти.",
        "Черемша · В ящике был обрывок шифра. Отнеси его Рыжику в Лесной Стан.",
        "Фонарщик · Дома заливает! Открой оба затвора в любом порядке. Насос на южном мосту.",
        "Рыжик · Направь свет от зеркала к зеркалу и обратно к линзе. Компас и направления есть на карте.",
        "Черемша · «Ласточка» налетела на риф. Сравним журнал, породу и запись глубиномера."
      ][n])
      if(n>1)state.med++
    }else if(n===2){
      if(s===0)step(1,"Рыжик · В шифре позывной фонарщика. Люди Грома нашли нас! Отбей радиостанцию.")
      else if(s===2)step(3,"Держись в четырёх метрах от рации. Нужно принять три фрагмента. При отходе теряется только текущий.")
      else finish("02 · Фонарщик услышал нас. Он ждёт у мостов Тихой Заводи.")
    }else if(n===3){
      if(s===2)step(3,"Насос гудит. Оставайся рядом, пока вода не сойдёт.")
      else{
        state.valves|=q.site==='west'?1:2
        step(state.valves===3?2:1,state.valves===3?"Оба канала открыты. Запусти насос на южном мосту.":
          state.valves===1?"Поток пошёл. Остался восточный затвор.":"Вода уходит. Остался западный затвор.")
      }
    }else if(n===4){
      if(s===3)finish("04 · В линзе видна Пасть. Черемша ждёт на пирсе Ракушек.")
      else{
        state.turn=((state.turn||0)+1)%8
        if(state.turn===aim[s])step(s+1,["Свет достиг второго зеркала.","Луч на третьем зеркале. Верни его к линзе.","В линзе проявился силуэт корабля. Забери её."][s])
        else say("Луч · "+bearings[state.turn]+"   Цель · "+bearings[aim[s]],1.8)
      }
    }else if(n===5){
      if(s===0){world.travel(at('landing'));step(1,"Проверь три улики в любом порядке. Я останусь у катера.")}
      else if(s<4){
        const i=evidence.indexOf(q.site)
        state.finds|=1<<i
        step(s+1,["Журнал · Вчера под килем было девять метров. Капитан шёл прежним курсом.",
          "Порода · На свежем изломе нет водорослей. Этот риф поднялся недавно.",
          "Глубиномер · Толчок в 04:10. В 04:12 глубина упала до метра. Удар в 04:13."][i]+(s===3?" Вернись к катеру.":""))
      }else if(s===4)step(5,"Черемша · Что случилось раньше? Подтверди толчок у глубиномера или ошибку капитана по журналу.")
      else if(q.site==='journal')say("Курс совпадает с картой. Сверь время толчка и удара на глубиномере.",5)
      else if(s===5)step(6,"Толчок поднял риф до удара. Забери запись и возвращайся к катеру.")
      else{world.travel(at('boat'));finish("05 · Причина крушения установлена. Толчок пришёл с севера. Встретимся у южных ворот замка.")}
    }
    if(idle())return
    audio.play(q.kind==='start'?'medicine':'chest',player,.52);save()
  }
  const specs={
    scout:[3,3.2,1.65,.42,1.1,0x528e68,'Лазутчик'],
    spear:[4,2.25,2.86,.8,1.55,0x347898,'Копейщик'],
    gun:[3,1.8,9,1.1,2.8,0x73569d,'Стрелок'],
    hammer:[6,1.72,2.32,1.02,1.8,0x9e393a,'Молотобоец'],
    captain:[10,2.08,3.12,.86,1.6,0xc4323e,'Капитан Гром'],
    wing:[2,4.2,4,.78,2.5,0xffab42,'Скебоб']
  }
  function fighter(role){
    const air=role==='wing',g=air?bird():make()
    g.air=air;g.role=role;g.p=g.root.position
    if(!air){
      const size=role==='captain'?1.31:role==='hammer'?1.13:1
      g.root.scale.setScalar(size)
      part(g.root,specs[role][5],0,1.56,0,.81,.145,.81)
      if(role==='captain'){
        for(let i=-1;i<=1;i++)part(g.root,0xffd251,i*.26,1.76,.31,.12,.33-.08*Math.abs(i),.13)
      }
      const grip=g.grip
      if(grip&&role!=='scout'){
        grip.clear()
        if(role==='spear'){
          part(grip,0x775033,0,.73,0,.077,2.18,.077)
          part(grip,0xc7e3ed,0,1.85,0,.21,.21,.08).rotation.z=.785
          part(grip,red,0,1.64,0,.14,.12,.13)
        }else if(role==='gun'){
          part(grip,0x704536,0,0,0,.14,.21,.25)
          part(grip,iron,0,.31,0,.17,.63,.17)
          part(grip,0xf5bd4a,0,.57,0,.19,.09,.19)
        }else{
          part(grip,0x724537,0,.44,0,.12,1.29,.12)
          part(grip,iron,0,1,0,.71,.42,.41)
          part(grip,0xfbc16d,0,1,0,.19,.45,.43)
        }
      }
    }
    const ring=new T.Mesh(new T.RingGeometry(.95,1,40),new T.MeshBasicMaterial({color:red}))
    ring.rotation.x=-Math.PI/2
    const ray=part(band,0xff7c39,0,0,0,.075,.075,1)
    ray.castShadow=false;ray.visible=ring.visible=g.root.visible=false
    band.add(g.root,ring)
    return Object.assign(g,{ring,ray})
  }
  function release(){
    for(const g of guards){g.root.visible=g.ring.visible=g.ray.visible=false;pool.push(g)}
    guards=[];phase=''
  }
  function battle(name,roles,p,dt){
    const center=at(name),key=chapter()+'/'+state.stage+'/'+name
    if(chapter()===3&&phase!==key){
      state.fallen=state.gates?.[name]||0
    }
    if(peace||!roles.length||state.fallen===(1<<roles.length)-1){if(phase){release();say('Путь свободен!',1)}return null}
    if(dist(p,center)>30&&phase)release()
    if(key!==phase){
      if(phase)release()
      if(dist(p,center)>13||!make||!bird)return [go(name,'Дойти до цели','walk')]
      phase=key
      roles.forEach((role,i)=>{
        if(state.fallen&1<<i)return
        const index=pool.findIndex(g=>g.role===role)
        const g=index<0?fighter(role):pool.splice(index,1)[0]
        g.landed=false
        g.hp=specs[role][0];g.id01=30+i;g.hit=0;g.timer=.5+i*.48;g.wind=false
        g.p.copy(center)
        const line=name==='east'||name==='west'
        g.p.x+=line?0:(i%2?-1:1)*(2+i*.52);g.p.z+=line?i-1:1.55*i-1.6
        g.p.y=floor(g.p.x,g.p.z)+(g.air?6:0)
        g.root.visible=true;guards.push(g)
      })
    }
    const live=guards.filter(g=>g.hp)
    if(!live.length){release();return null}
    for(const g of guards){
      g.ring.visible=g.ray.visible=false
      if(!g.hp)continue
      if(g.gearStun){g.wind=false;g.timer=.55;continue}
      const [,speed,range,wind,rest,,title]=specs[g.role]
      const d=dist(g.p,p),dir=p.clone().sub(g.p);dir.y=0;dir.normalize()
      const shot=g.role==='gun',ground=floor(g.p.x,g.p.z)
      if(dist(p,center)>25){g.wind=false;continue}
      g.timer-=dt;g.hit-=dt
      let swing=0
      if(g.wind){
        const t=Math.max(0,g.timer/wind)
        g.ring.visible=true;g.ring.material.color.setHex(t<.32?0xffdb53:0xf44331)
        g.ring.position.copy(shot||g.air?g.aim:g.p);g.ring.position.y+=.105
        g.ring.scale.setScalar(shot?.91:g.air?1.32:range)
        if(shot){
          const muzzle=g.p.clone();muzzle.y+=.93
          g.ray.visible=true;g.ray.position.lerpVectors(muzzle,g.aim,.5)
          g.ray.lookAt(g.aim);g.ray.scale.z=muzzle.distanceTo(g.aim)
        }
        if(g.air)g.p.lerpVectors(g.from,g.aim,1-t*t).y+=.74
        swing=1.48*Math.sin((1-t)*Math.PI)
        if(g.timer<=0){
          if(dist(g.ring.position,p)<=g.ring.scale.x&&Math.abs(g.ring.position.y-p.y)<1.55&&command('hurt'))say(title+' · Уклоняйся от красного!',1.4)
          if(shot)audio.play('pop',g.p,.74,.92)
          g.wind=false;g.timer=rest;g.landed=g.air
        }
      }else{
        g.root.rotation.y=Math.atan2(dir.x,dir.z)
        if(g.landed&&g.timer>.52)g.p.y=ground+.79
        else{
          g.landed=false
          if(d<range&&g.timer<=0){
            g.wind=true;g.timer=wind;g.aim=p.clone();g.aim.y=floor(p.x,p.z);g.from=g.p.clone();if(g.air)g.aim.addScaledVector(dir,-.62)
            KordaScore.combat()
          }else if(d>(shot?5:1.04)){
            g.p.addScaledVector(dir,dt*(g.hit>0?-2:speed))
            for(const other of live)if(other!==g&&dist(g.p,other.p)<.95)g.p.addScaledVector(g.p.clone().sub(other.p).normalize(),dt*2)
          }
          g.p.y+=((floor(g.p.x,g.p.z)+(g.air?3.5+.34*Math.sin(clock*6):0))-g.p.y)*Math.min(1,dt*10)
        }
      }
      if(g.air)g.pose(clock*16,g.landed)
      else g.pose(clock*9,d>1.3?1:0,swing,false)
    }
    return [go(name,'Бой · '+live.length,'walk')]
  }
  function campaign(p,dt,inland){
    const n=chapter(),s=state.stage
    if(n>5){
      const dock=dist(p,at('landing'))<5?'landing':'boat'
      return dist(p,at(dock))<5?[go(dock,dock==='landing'?'В Ракушки':'В Пасть','ferry')]:[]
    }
    if(idle()){
      const q=go(starts[n],'Начать 0'+n+' · '+titles[n],'start')
      return n===1||dist(p,q.pos)<8?[q]:[]
    }
    if(!inland)band.visible=false
    if(!inland&&n===5&&s>0)return [go('boat','Вернуться к катеру','walk')]
    band.visible=inland
    const fight=(name,...roles)=>inland?battle(name,roles,p,dt):[go(name,titles[n],'walk')]
    if(n===5&&s>0&&dist(p,at('landing'))>60)return [go('boat','Вернуться в Пасть','ferry')]
    if(n===2){
      if(s===0)return [go('camp','Спросить следопыта')]
      if(s===1){
        const q=fight('fire','scout','spear','wing')
        if(q)return q
        step(2,'В журнале частота фонарщика. Включи передатчик.')
      }
      if(s===3){
        const close=dist(p,at('fire'))<4&&inland
        const base=(state.packets||0)*3
        timer=close?Math.min(9,Math.max(timer,base)+dt):base
        if(timer>=base+3){
          state.packets=base/3+1
          audio.play('signal',p,.28);save()
          say(['«Заводь…»','«…вода выше настила…»','«…нужен насос!»'][state.packets-1],2.6)
        }
        const q=fight('fire','hammer','wing')
        if(timer>=9&&!q)step(4,'Связь есть! Забери ответ фонарщика.')
        else return [go('fire',!close?'Вернись к рации':timer>=9?'Защити рацию':'Радиограмма · '+(state.packets||0)+'/3','walk')]
      }
      return [go('fire',state.stage===4?'Прочесть ответ':'Включить рацию')]
    }
    if(n===3){
      if(s===3){
        const close=dist(p,at('sluice'))<3&&inland
        timer=Math.max(0,timer+(close?dt:-dt*.5))
        if(timer>=5){
          finish("03 · Насос спас Заводь. В решётке застряла линза. Отнеси её в Янтарные пески.")
          return []
        }
        return [go('sluice','Давление · '+Math.floor(timer*20)+'%','walk')]
      }
      if(s===2)return [go('sluice','Запустить насос')]
      const west=go('west','Открыть западный'),east=go('east','Открыть восточный')
      const gate=state.valves===1?east:state.valves===2?west:dist(p,west.pos)<=dist(p,east.pos)?west:east
      const q=gate===east?fight('east','gun','spear','wing'):fight('west','spear','scout')
      return q||[gate]
    }
    if(n===4){
      if(s===3)return [go('sands','Забрать линзу')]
      const name=mirrors[s]
      return fight(name,...[['scout','wing'],['gun','spear'],['hammer','gun','wing']][s])||
        [go(name,'Луч '+bearings[state.turn||0]+' → '+bearings[aim[s]]+' · повернуть')]
    }
    if(s===0)return [go('boat','Отплыть в Пасть')]
    if(s<4)return evidence.map((name,i)=>state.finds&(1<<i)?null:go(name,
      ['Прочитать журнал','Исследовать риф','Проверить глубиномер'][i])).filter(Boolean)
    if(s===4)return [go('landing','Обсудить улики')]
    if(s===5)return [go('sounder','Подтвердить толчок'),go('journal','Проверить курс')]
    return [go('landing','Вернуться в Ракушки')]
  }
  function act(){
    if(!current||!reachable||!canAct())return
    const {kind,bit,pos}=current
    if(kind==='ferry'){
      world.travel(at(current.site==='landing'?'boat':'landing'));current=null;reachable=false;action.hidden=true;return
    }
    if(kind==='start'||kind==='task'){
      interact(current);current=null;reachable=false;action.hidden=true;return
    }
    if(kind==="club"){state.club=true;icon?.(2);drop.m.visible=false;drop=null;say("Дубинка твоя! Очисти берег.",2)}
    if(kind==="chest"){state.med++;state.opened|=1<<current.j;for(let j=0;j<3;j++)coin();say("+3 дублона · +1 шприц",2)}
    if(bit){
      mask|=bit
      if(bit===8){if(peace){state.club=true;icon?.(2)}flareAt=clock;say("Черемша · Вижу ракету! Я пришвартовалась в Ракушках. Путь к пирсу отмечен на карте.",8)}
      else{
        const count=(mask&1)+((mask>>1)&1)+((mask>>2)&1)
        say(count===3?"Груз собран! Подай сигнал у мачты.":"Аптечки · "+count+"/3. Остальные отмечены на карте.",3)
      }
    }
    if(kind==="finish"){state.done=true;state.stage=-1;state.next=2;say("Миссия 01 завершена! Черемша · Ты успел! Лекарства доставлены.",9)}
    const cue=bit===8?"signal":({club:"clubpick",box:"medicine",chest:"chest",finish:"delivery"})[kind]
    if(cue)audio.play(cue,pos,.55)
    save();action.hidden=true;reachable=false;current=null
  }
  action.onclick=act
  addEventListener("keydown",e=>{
    if(e.repeat||!canAct())return
    if(e.code==="KeyE")act()
    if(e.code==="KeyH")treat()
  })
  // Raids have no chapter IDs. Reuse up to three flyers across both battle systems.
  const flock=[],raidGroup=new T.Group()
  root.add(raidGroup)
  const circle=new T.RingGeometry(.96,1.08,32).rotateX(-Math.PI/2)
  const warning=new T.MeshBasicMaterial({color:0xff4b26,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide})
  let nextRaid=48+Math.random()*56
  function raids(p,dt,indoor){
    raidGroup.visible=!peace&&!indoor
    if(!raidGroup.visible){
      for(const g of flock){g.hp=0;g.root.visible=g.ring.visible=false}
      return
    }
    if(!canAct()||!bird)return
    if((nextRaid-=dt)<=0){
      const size=state.club?1+Math.floor(Math.random()*3):1
      const angle=Math.random()*Math.PI*2
      for(let i=0;i<size;i++){
        if(!flock[i]){
          const g=bird(),ring=new T.Mesh(circle,warning)
          raidGroup.add(g.root,ring)
          flock.push(Object.assign(g,{p:g.root.position,raid:true,air:true,ring,aim:new T.Vector3(),from:new T.Vector3()}))
        }
        const g=flock[i]
        Object.assign(g,{phase:angle+i*2.4,age:-1.25*i,hit:0,hp:2,pass:0})
        g.root.visible=true;g.ring.visible=false
        g.p.copy(p).add(new T.Vector3(Math.sin(g.phase)*10,5,Math.cos(g.phase)*10))
      }
      nextRaid=70+Math.random()*76
      KordaScore.combat()
      say('Налёт скебобов! Уклоняйся от пикирования.',2.6)
    }
    for(const g of flock){
      if(!g.hp||g.gearStun)continue
      const t=g.age+=dt,a=g.phase+t*.85
      if(dist(p,g.p)>32||t>7.5){g.hp=0;g.root.visible=g.ring.visible=false;continue}
      g.hit=Math.max(0,g.hit-dt);g.root.scale.setScalar(1+g.hit)
      if(t<1.6){
        const radius=7-1.6*t
        g.p.set(p.x+radius*Math.sin(a),p.y+4+.4*Math.cos(a*2),p.z+radius*Math.cos(a))
        g.from.copy(g.p);g.aim.copy(p);g.aim.y=Math.max(p.y-.3,floor(p.x,p.z))
        g.root.rotation.y=Math.atan2(p.x-g.p.x,p.z-g.p.z)
      }else if(t<3.1){
        // Commit to the last position before the warning. No homing during a dive.
        const u=Math.max(0,(t-2.37)/.73)
        g.ring.visible=true;g.ring.position.copy(g.aim);g.ring.position.y+=.05
        g.ring.scale.setScalar(.98+.08*Math.sin(16*t))
        g.p.lerpVectors(g.from,g.aim,u*u);g.p.y+=.69*u
      }else if(t<5.2){
        if(g.ring.visible){
          g.ring.visible=false
          if(dist(g.aim,p)<1.07&&Math.abs(g.aim.y-p.y)<1.25)command('hurt')
        }
        g.p.copy(g.aim);g.p.y+=.78+.12*Math.sin(8*t)
        if(t>5&&g.pass++===0){g.age=0;g.phase+=2.2}
      }else{
        g.p.x+=dt*6*Math.sin(a);g.p.z+=dt*6*Math.cos(a)
        g.p.y+=dt*4;g.root.rotation.y=a
      }
      g.pose(clock*16,t>=3.1&&t<5.2)
    }
  }
  // Interaction range and navigation have different lifetimes. Opening a
  // chest or walking past another crate must not move the mission waypoint.
  let waypoint=null
  function update(p,heading,time,active,inland,indoor,quiet){
    root.visible=active;panel.hidden=!active;player=p;peace=quiet
    if(!active){reachable=false;return}
    const dt=Math.max(0,Math.min(.08,time-previous));previous=clock=time
    raids(p,dt,indoor)
    if(boat){boat.position.y=.069*Math.sin(time*1.56);boat.rotation.z=.021*Math.sin(time*1.32)}
    const age=time-flareAt
    const flash=(time-impact)/.31
    burst.visible=flash>=0&&flash<1
    if(burst.visible){
      for(let i=0;i<16;i++){
        const a=i*2.4,r=(.36+flash*.68)*(1+.18*Math.sin(i))
        particle.position.set(Math.sin(a)*r,r*Math.sin(i*12.23),Math.cos(a)*r)
        particle.rotation.set(0,a,0)
        particle.scale.set(.07*(1-flash),.09*(1-flash),.41*(1-flash))
        particle.updateMatrix();burst.setMatrixAt(i,particle.matrix)
      }
      burst.instanceMatrix.needsUpdate=true
    }
    sparks.visible=age<5
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const t=Math.max(0,age-i*.009),r=Math.max(0,t-1.6),a=i*2.4
        particle.rotation.set(0,0,0);particle.position.copy(tower.pos)
        particle.position.x+=r*Math.cos(a)*2.1
        particle.position.z+=r*Math.sin(a)*2.1
        particle.position.y+=5+Math.min(t,1.6)*8-r*r*1.35
        particle.scale.setScalar(.115*(1-age/5))
        particle.updateMatrix();sparks.setMatrixAt(i,particle.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
    aid.hidden=!state.med;aid.textContent='✚ '+state.med
    for(const obj of points){
      obj.group.visible=obj.station||!(mask&obj.bit)
    }
    const living=team.filter(g=>g.hp)
    if(drop){drop.m.position.copy(drop.pos);drop.m.position.y+=.15;drop.m.rotation.set(.12,.42,Math.PI/2)}
    if(world){
      const hull=world.cutter.position
      hull.y=.16+(world.swell?.(hull.x,hull.z,time)??.096*Math.sin(time*1.41))
      world.cutter.rotation.z=Math.atan(((world.swell?.(hull.x+2,hull.z,time)??0)-(world.swell?.(hull.x-2,hull.z,time)??0))/4)
      world.cutter.rotation.x=.043*Math.sin(clock*1.86)
      for(const [name,m] of Object.entries(world.devices)){
        const index=['dawn','noon','dusk'].indexOf(name),n=chapter()
        if(index>=0){
          const bearing=n>4||n===4&&state.stage>index?aim[index]:n===4&&state.stage===index?state.turn||0:0
          m.rotation.y=Math.PI-bearing*Math.PI/4
        }
        else{
          const open=n>3||n===3&&(name==='sluice'?state.stage===3:state.valves&(name==='west'?1:2))
          if(name==='sluice'&&n===3&&open)m.rotation.z=timer*3
          else m.rotation.z+=(Number(!!open)*4.7-m.rotation.z)*Math.min(1,dt*4)
        }
      }
    }
    if(world&&(state.done||idle()))quest=campaign(p,dt,inland)
    else if(state.done)quest=[]
    else if(mask===15)quest=road(p,dt,inland)
    else if(drop)quest=[drop]
    else if(!peace&&!state.club&&living.length)quest=[target(living[0].p||living[0].root.position,'Обезвредь дозорного','walk')]
    else quest=points.filter(o=>o.station?mask===7:!(mask&o.bit)).map(o=>({...o,name:o.station?"Передать сигнал":"Забрать ящик",kind:"box"}))
    if(quest.length>1)quest.sort((a,b)=>dist(p,a.pos)-dist(p,b.pos))
    const keepCrate=waypoint?.kind==='box'&&quest.find(q=>q.bit===waypoint.bit)
    waypoint=keepCrate||quest[0]||null
    for(const box of ward){
      const opened=!!(state.opened&1<<box.j)
      box.lid.rotation.x=opened?-1.35:0
      if(indoor&&box.h.inside&&!opened&&!(idle()&&chapter()===1))quest=[box]
    }
    current=quest[0]
    const range=current?dist(p,current.pos):Infinity
    reachable=!!current&&["chest","box","club","finish","start","task","ferry"].includes(current.kind)&&range<2.6&&Math.abs(p.y-current.pos.y)<3
    action.hidden=!reachable
    if(reachable)action.textContent="E · "+(current.kind==="finish"?"Отдать лекарства":current.name)
    if(!idle()&&world&&((chapter()===2&&state.stage===3)||(chapter()===3&&state.stage===3))&&time>=until&&waypoint){
      say(waypoint.name,.15)
    }
    panel.hidden=time>=until&&!state.med&&!reachable
    notice.hidden=time>=until
    label.textContent=message
  }
  function chart(ctx,sx,sy,rx,ry){
    const xy=p=>[sx(rx(p.x)),sy(ry(p.z))]
    if(world&&idle()){
      const n=chapter(),[x,y]=xy(at(starts[n]))
      ctx.save();ctx.translate(x,y)
      ctx.fillStyle='#212442';ctx.fillRect(-2,-36,4,36);ctx.fillRect(-2,-37,37,24)
      ctx.fillStyle='#ffcb53';ctx.fillRect(1,-34,31,18)
      ctx.font="bold 15px monospace";ctx.textAlign="center";ctx.textBaseline="middle"
      ctx.fillStyle='#352033';ctx.fillText('0'+n,16,-24)
      const title=titles[n],w=ctx.measureText(title).width
      ctx.fillStyle='#212442';ctx.fillRect(-w/2-6,-60,w+12,23)
      ctx.fillStyle='#ffe2a8';ctx.fillText(title,0,-48)
      ctx.restore();return
    }
    if(!waypoint)return
    if(chapter()===3&&!state.valves&&state.stage===0){
      const [a,b]=xy(at(waypoint.site==='west'?'east':'west'))
      ctx.fillStyle='#281838';ctx.fillRect(a-5,b-5,10,10)
      ctx.fillStyle='#ffeca1';ctx.fillRect(a-3,b-3,6,6)
    }
    for(const entry of quest){
      if(entry===waypoint||entry.kind==='chest')continue
      const [a,b]=xy(entry.pos)
      ctx.fillStyle='#281838';ctx.fillRect(a-5,b-5,10,10)
      ctx.fillStyle='#ffeca1';ctx.fillRect(a-3,b-3,6,6)
    }
    const [x,y]=xy(waypoint.pos)
    ctx.save()
    if(dist(player,waypoint.pos)>=1.3){
      trace(player,waypoint)
      const [x0,y0]=xy(player),wash=ctx.createLinearGradient(x0,y0,x,y)
      wash.addColorStop(0,"#8123ed");wash.addColorStop(.63,"#d34cff");wash.addColorStop(1,"#ffdbff")
      ctx.beginPath();ctx.moveTo(x0,y0)
      for(let i=1;i<=36;i++)ctx.lineTo(...xy(path.getPoint(i/36,sample)))
      ctx.lineJoin="round"
      for(const [w,c] of [[6,"#552077"],[3,wash]]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
    }
    ctx.fillStyle="#3a1c4d";ctx.fillRect(x-7,y-7,14,14);ctx.fillStyle="#ffcb44";ctx.fillRect(x-5,y-5,10,10);ctx.restore()
  }
  function signal(p,pin){
    // Only the player's own pin may leave the atlas.
    const goal=pin?target(vec(pin[0],pin[1]),'Метка','pin'):null
    const out={target:goal?.pos,hints:[],route:[],enemies:[]}
    if(!EagleSight.active)return out
    if(!peace){
      for(const group of [team,guards,flock])for(const g of group){
        if(!g.hp||!g.root.visible||g.root.parent?.visible===false)continue
        const at=g.p||g.root.position
        if(dist(at,p)<36)out.enemies.push(at)
      }
    }
    for(const o of ward)if(o.h.inside&&!(state.opened&1<<o.j))out.hints.push(o.pos)
    if(goal&&dist(p,goal.pos)>.25){
      trace(p,goal)
      const span=Math.min(1,48/Math.max(1,path.getLength()))
      for(let i=0;i<=52;i++){
        const w=path.getPointAt(span*i/52)
        w.y=Math.max(.08,floor(w.x,w.z),w.y-.25)
        out.route.push(w)
      }
    }
    return out
  }
  function objectiveText(){
    if(!world||chapter()>5)return ''
    return '0'+chapter()+' · '+(idle()?titles[chapter()]:waypoint?.name||titles[chapter()])
  }
  return {signal,update,chart,setup,struck,objectiveText,get finale(){return chapter()>5},models(pair){make??=pair.sahur;bird??=pair.skebob},get club(){return state.club},get raiders(){return root.visible&&raidGroup.visible?flock.filter(g=>g.hp):[]},get guards(){return guards},get waiting(){return chapter()===1&&idle()},get duel(){return !state.club},get current(){return current}}
}
