// Южная бухта · 01. Progress is independent of combat resets and journal pins.
function createRescue(T,scene,shore,floor,audio,canAct,port,friend,command,coin,icon,world){
  const key='go2.rescue.1',root=new T.Group(),panel=document.getElementById('rescue')
  const label=panel.querySelector('span'),notice=panel.querySelector('.panel'),action=panel.querySelector('button')
  const replay=document.getElementById('rescueReplay'),touch=globalThis.matchMedia?.('(pointer:coarse),(hover:none)')
  let mask=0,current=null,reachable=false,until=0,message='',clock=0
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
    const group=new T.Group(),z=shore(x)-depth
    group.position.set(x,floor(x,z),z);root.add(group)
    {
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
    return {bit,group,pos:group.position}
  }
  const points=[objective(1084,7,1),objective(1063,5,2),objective(1103,8,4)]
  const particle=new T.Object3D()
  const stateKey='go2.delivery.2'
  let book={}
  try{book=JSON.parse(localStorage.getItem(stateKey))||{}}catch{}
  const state=Object.assign({dead:mask===15?31:0,club:mask===15,opened:0,med:0,ambush:!!(mask||book.dead||book.club),done:false},book)
  const save=()=>{
    try{const write=()=>{localStorage.setItem(key,String(mask));localStorage.setItem(stateKey,JSON.stringify(state))};if(globalThis.Go2Storage)Go2Storage.transaction(write,{allowVolatile:true});else write()}catch{}
    replay.hidden=!state.done
  }
  replay.hidden=!state.done
  replay.onclick=()=>{
    if(confirm('Начать заново с пляжа? Прогресс миссий и рюкзак будут сброшены.'))location.replace('./?chapterStart=1#arrival')
  }
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),vec=(x,z)=>new T.Vector3(x,floor(x,z),z)
  let team=[],guards=[],make,player,route=[],quest=[],drop,captain,peace=false,previous=0,ward=[]
  const target=(pos,name,kind)=>({pos,name,kind})
  const band=new T.Group();root.add(band)
  // The atlas, compass and sight share one path through the same checkpoints.
  const path=new T.CatmullRomCurve3(),bend=new T.Vector3(),sample=new T.Vector3()
  path.arcLengthDivisions=48
  function trace(p,goal){
    const end=goal.pos,points=path.points
    points.length=0;points.push(p)
    // Keep sharp corners on narrow footbridges. A curved spline can overshoot
    // the 1.425 m half width even when all of its control points are on deck.
    const boardwalk=chapter()===3&&!idle()
    path.curveType=boardwalk?'catmullrom':'centripetal'
    path.tension=boardwalk?0:.5
    const dx=end.x-p.x,dz=end.z-p.z
    if(goal.kind!=='pin'&&world&&goal.site){
      const hub=at('marsh'),south=at('sluice'),camp=at('camp')
      const turn=(x,z)=>{
        const q=vec(x,z)
        if(dist(q,points.at(-1))>.85&&dist(q,end)>.8)points.push(q)
      }
      if(chapter()===5&&dist(p,at('landing'))<60&&goal.site!=='boat'){
        // Thread the gap between the two halves instead of crossing the ribs.
        path.curveType='catmullrom';path.tension=0
        const {x,z}=at('core'),deck=at('landing')
        if(goal.site==='core'){
          if(p.z>z+7&&Math.abs(p.x-x)>1)turn(x,z+10)
          if(p.z>z+4)turn(x,z+2)
        }else{
          if(p.z<z+8)turn(x,z+10)
          if(goal.site==='landing'&&p.x>x-11)turn(x-11.6,deck.z)
          if(goal.site==='journal'&&p.x<x-13)turn(x-11.6,deck.z)
        }
      }else if(boardwalk&&goal.site==='bogfort'){
        // The west wheel and fortress entrance share the pump causeway.
        if(p.z<hub.z+10&&p.x>hub.x-32){
          const x=hub.x+(p.x>hub.x+20?24:-24)
          if(Math.abs(x-p.x)>2)turn(x,hub.z)
          turn(x,south.z)
        }else if(p.x>hub.x-33&&Math.abs(p.z-south.z)>1.3)turn(p.x,south.z)
        if(p.x>hub.x-46)turn(hub.x-46,south.z)
      }else if(boardwalk&&goal.site==='sluice'&&p.x<hub.x-31){
        if(p.x<hub.x-46)turn(hub.x-46,south.z)
      }else if(boardwalk){
        // Follow the rectangular boardwalk, including the corner at each
        // wheel. A straight line from the central pier crosses deep water.
        const side=goal.site==='west'?-1:goal.site==='east'?1:Math.sign(p.x-hub.x)||1
        const x=hub.x+side*24
        if(p.z<hub.z+10&&Math.abs(p.x-hub.x)<37){
          if(Math.abs(x-p.x)>2)turn(x,hub.z)
          if(goal.site==='sluice')turn(x,south.z)
        }else if(goal.site!=='sluice'&&Math.abs(x-p.x)>3){
          turn(p.x,south.z);turn(x,south.z)
        }else if(goal.site==='sluice'&&Math.abs(p.z-south.z)>1.4)turn(x,south.z)
      }else if(dist(p,end)>40){
        // Pick up the authored trail at the nearest forward bend.
        const lanes=world.lanes?.[chapter()===2?'camp':goal.site]
        if(lanes?.length){
          path.curveType='catmullrom';path.tension=0
          // Project onto segments. Choosing the nearest vertex points back
          // to a bend for the first half of each long stretch.
          let best=72,next=0,x=0,z=0
          for(let i=1;i<lanes.length;i++){
            const a=lanes[i-1],b=lanes[i],dx=b.x-a.x,dz=b.z-a.z
            const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
            const u=a.x+t*dx,v=a.z+t*dz,d=Math.hypot(u-p.x,v-p.z)
            if(d<best){best=d;next=i;x=u;z=v}
          }
          if(next&&Math.hypot(end.x-x,end.z-z)<dist(p,end)+25){
            if(best>6)turn(x,z)
            for(let i=next;i<lanes.length;i++){
              const q=lanes[i]
              if(dist(p,q)>2.25)turn(q.x,q.z)
            }
          }
        }
      }else if(chapter()===2&&p.z>camp.z+4&&Math.abs(p.x-camp.x)<15){
        turn(camp.x,camp.z+4)
      }
    }
    if(goal.stop>goal.near){
      for(let j=goal.near+1;j<goal.stop;j++){
        const q=route[j]
        if((q.x-p.x)*dx+(q.z-p.z)*dz>0&&dist(p,q)>1.4)points.push(q)
      }
    }
    // A soft bow to a single nearby target, with no overshoot at its feet.
    if(points.length===1&&!boardwalk){
      const offset=Math.min(.085,1.3/Math.max(1,dist(p,end)))
      points.push(bend.lerpVectors(p,end,.5))
      bend.x+=dz*offset;bend.z-=dx*offset
    }
    points.push(end);path.needsUpdate=true
  }
  const aid=document.createElement('button');aid.id='useMed';aid.title='Вылечиться (H)';document.getElementById('fieldTools').append(aid)
  const bottle=document.createElement('button')
  bottle.id='useDrink';bottle.title='Живчик (Z)';bottle.type='button';bottle.hidden=true
  bottle.setAttribute('aria-label','Выпить живчик (Z)')
  bottle.innerHTML=GearKit.icon('tea')+'<b></b>'
  const amount=bottle.querySelector('b')
  document.getElementById('fieldTools').append(bottle)
  function refreshDrink(){
    const left=Math.ceil(Arsenal.state.energy||0),n=Arsenal.qty('tea')
    bottle.hidden=!left&&!n
    const text=left?left+'с':String(n)
    if(amount.textContent!==text)amount.textContent=text
    bottle.classList.toggle('charged',left>0)
  }
  bottle.onclick=()=>{
    const extra=Arsenal.thermalHearts;
    if(!canAct()||document.querySelector('dialog[open]')||!Arsenal.drink())return
    refreshDrink();audio.play('heal',player,.52,1.35)
    say(extra?'Живчик · 20 с · −1 доп. сердце':'Живчик · 20 с',1.25)
  }
  const journal=(id,title,text,type='event')=>globalThis.StoryJournal?.record({id,title,text,type})
  const task=(n,text)=>globalThis.StoryJournal?.task({id:'mission-'+n,title:titles[n]||'Замок',text})
  const hintButton=document.createElement('button');hintButton.id='rescueHint';hintButton.hidden=true;hintButton.type='button';hintButton.textContent='Подсказка';hintButton.title='Повторить запись или получить помощь';
  // Inline, not a second fixed interaction button over the native control.
  notice.append(hintButton);hintButton.onclick=()=>askHint()
  function say(s,d=3){
    if(globalThis.FieldRadio?.quote(s,d)){until=0;return}
    message=s;until=clock+d
  }
  function treat(){
    if(!state.med||!canAct())return
    if(!command("recover"))return say("Здоровье уже полное",1.3)
    state.med--;save();audio.play("heal",player,.55);say("Здоровье восстановлено",1.6)
  }
  aid.innerHTML='<svg viewBox="0 0 24 24" width="27" shape-rendering="crispEdges" aria-hidden="true"><path fill="#ffe4dc" d="M14 3h3v2h2V3h2v2h-2v2h2v3h-3V8h-2v2h2v3h-2v2h-2v2h-2v2H7v-2H5v-5h2v-2h2V8h2V6h3v2h2V6h-2zM3 19h3v2H3v2H1v-2h2z"/><path fill="#ff354c" d="M7 13h3v-2h2V9h2v3h-2v3h-2v2H7z"/></svg><b></b>'
  const doses=aid.querySelector('b')
  aid.onclick=treat
  function showClub(p){
    const m=new T.Group();root.add(m)
    part(m,0x67322a,0,0,0,.14,.95,.14);part(m,0xe68833,0,.25,0,.26,.56,.25)
    for(let y of [.05,.4])part(m,cream,0,y,0,.28,.05,.28)
    drop={...target(p.clone(),"Взять дубинку дозорного","club"),m}
  }
  function setup(enemies,factory,homes,flyer){
    bird=flyer
    team=enemies;make=factory
    if(!drop&&!state.club&&state.clubDrop)showClub(new T.Vector3().fromArray(state.clubDrop))
    team.forEach((g,j)=>{
      g.id01=j;g.hp=state.dead>>j&1?0:j===0?1:3
      if(!j&&!state.club&&!g.hp&&!drop)g.hp=1
      g.root.visible=!idle()&&state.ambush&&!!g.hp&&(state.club||j===0)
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
    if(g.camp){raidsOnLand.struck(g);return}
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
        state.clubDrop=g.p.toArray()
        showClub(g.p)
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
    const start=cell(points[0].pos),goal=cell(vec(...port(0,-14))),from=new Map(),cost=new Map([[start,0]]),front=new Set([start])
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
    captain=friend()
    const [x,z]=port(-1.22,20)
    captain.position.set(x,route.at(-1).y,z)
    captain.rotation.y=2.65
    scene.add(captain)
  }
  function road(p){
    if(!route.length)plan()
    if(dist(p,route.at(-1))<2.6)return [target(route.at(-1),'Поговорить с Черемшой','finish')]
    let near=0
    for(let j=1;j<route.length;j++)if(dist(route[j],p)<dist(route[near],p))near=j
    const stop=Math.min(route.length-1,near+(dist(p,route[near])>12?0:3))
    return [{near,stop,...target(route[stop],'К Черемше на пирс Ракушек','walk')}]
  }
  function ashore(){
    if(chapter()===1&&idle()){step(0,'Осмотрись на берегу. Найди три ящика с лекарствами.');task(1,'Собрать три ящика с лекарствами и вернуться к Черемше на пирс.')}
  }
  // -1 is an invitation. Only an explicit interaction advances into a chapter.
  const titles=['','После шторма','Лесной стан','Затопленная Заводь','Солнечный телеграф','Последний промер','Эхо перевала']
  const starts=['','beach','port','marsh','sands','boat','north']
  const chapter=()=>state.done?(Number.isInteger(state.next)&&state.next>=2&&state.next<=7?state.next:2):1
  const number=()=>chapter()===1?'Пролог':'0'+chapter()
  const idle=()=>chapter()<=6&&state.stage===-1
  if(state.stage==null)state.stage=state.done?-1:mask||state.club||state.dead||state.opened||!world?0:-1
  // Legacy saves recorded a linear sequence. Convert only the current
  // chapter to the corresponding set of completed actions.
  const evidence=['journal','core','sounder']
  const mirrors=['dawn','noon','dusk']
  const rays=mirrors.map(()=>{
    const beam=part(root,0xffd865,0,0,0,.068,.068,1)
    beam.material=new T.MeshBasicMaterial({color:0xffe890,transparent:true,opacity:.85,depthWrite:false})
    beam.castShadow=beam.receiveShadow=beam.visible=false
    return beam
  })
  const aim=mirrors.map((site,i)=>{
    if(!world)return 0
    const [x,z]=world.sites[site],[u,v]=world.sites[mirrors[i+1]||'sands']
    return (8+Math.round(Math.atan2(u-x,z-v)*4/Math.PI))%8
  })
  // Old radio saves already defended the camp. Keep the rescue available.
  if(chapter()===2&&!state.post){
    if(state.stage>=2)state.stage=2
    state.post=true
  }
  if(chapter()===3){
    state.valves??=state.stage>=2?3:state.stage===1?1:0
    state.gates??={[state.stage===1?'east':'west']:state.fallen||0}
  }
  if(chapter()===5)state.finds??=(1<<Math.max(0,Math.min(3,state.stage-1)))-1
  const at=name=>vec(...world.sites[name])
  let bird,timer=0,phase='',pool=[]
  const go=(name,text,kind='task')=>({...target(at(name),text,kind),site:name})
  const bells=['low','middle','high']
  const notes=['низкий','средний','высокий']
  const calls=[[0,2,1,2],[2,1,0,1,2]]
  const melody=()=>calls[state.echo===1?1:0]
  const film=(name,site,lines,second)=>world.film?.(name,at(site),lines,second&&at(second))
  // Each green window has a leading and a trailing edge. Misses cost time only.
  const pressure=()=>Math.sin(timer*2.35)>.32
  const aligned=()=>Math.cos(((state.turn||0)-aim[state.stage])*Math.PI/4)>.946
  function optics(n){
    for(const [i,beam] of rays.entries()){
      beam.visible=n===4&&state.stage>=i
      if(!beam.visible)continue
      const locked=state.stage>i||state.stage===i&&!!state.mirrorLocked
      const start=world.devices[mirrors[i]].position
      const end=i===2?at('sands'):world.devices[mirrors[i+1]].position.clone()
      if(i===2)end.y+=1.36
      if(!locked){
        const angle=(state.turn||0)*Math.PI/4
        end.set(start.x+6*Math.sin(angle),start.y,start.z-6*Math.cos(angle))
      }
      beam.position.lerpVectors(start,end,.5);beam.scale.z=start.distanceTo(end)
      beam.lookAt(end);beam.material.color.setHex(locked?0xffdc64:0x84faff)
    }
  }
  function step(n,text){
    state.stage=n;state.fallen=0;timer=0;state.mirrorLocked=false;state.opticHold=0
    state.turn=chapter()===4&&n>=0&&n<3?(aim[n]+5+n%2)%8:0
    say(text,6);save()
    if(n>=0&&chapter()<=6)task(chapter(),text)
  }
  function finish(text){
    const n=chapter();globalThis.StoryJournal?.complete('mission-'+n)
    state.next=n+1
    state.med++;for(let j=0;j<5;j++)coin()
    world?.reward?.(state.next);step(-1,text);audio.play('delivery',player,.6)
  }
  function askHint(){
    if(!canAct()||idle())return false
    const n=chapter(),s=state.stage
    if(n===6){state.notesHint=true;save();say('Иней · '+melody().map(i=>notes[i]).join(', ')+'. Повтори '+notes[melody()[state.notes||0]]+' тон.',8);return true}
    if(n===4&&s<3){const q=s===1?'Вращай зеркало, пока луч не станет золотым. Затем закрепи положение.':s===2?'Зафиксируй золотой луч и оставайся у третьего зеркала, чтобы передать свет.':'Дождись золотого луча, направленного к следующей вышке.';say(q,7);return true}
    if(n===3&&s===3){say('Насос: нажимай только при зелёной лампе. Три удачных качка.',7);return true}
    return false
  }
  function interact(q){
    const n=chapter(),s=state.stage
    if(n>1)world.checkpoint?.()
    if(q.kind==='start'){
      if(n===2){
        state.post=true
        film('ПОСЛЕДНИЙ СЕАНС','port',['Катрол · Говорит Катрол. Меня заперли за домом лесника. У ворот двое часовых.','Черемша · У костра рация дозора. Передай ложный вызов, выманишь их со двора.'],'port')
      }
      if(n===3){state.valves=0;state.gates={};state.strokes=0}
      if(n===5){state.finds=0;state.courseChecked=false;state.echoes=false}
      if(n===6){state.notes=0;state.echo=0;state.notesHint=false}
      step(0,[
        '',"Черемша · Найди на берегу три ящика с лекарствами. Я на пирсе в Ракушках.",
        "Черемша · На этом запись обрывается. Иди к Лесному стану. Я останусь на связи.",
        "Фонарщик · Под настилом уже вода. Открой оба вентиля на мостках, потом запусти насос между ними.",
        "Катрол · Ветер сбивает зеркала. Наведи луч на следующую башню. Как только он станет золотым, закрепи зеркало.",
        "Черемша · Сигнал «Ласточки» идёт с Пасти. Обогни мыс на катере. Буйки отмечают глубокую воду.",
        "Иней · У замка тот же гул. Ответь колоколами по записи глубиномера. Если забудешь — попроси повторить запись."
      ][n])
      if(n>1){state.med++;save()}
      if(n===3)film('ЗАТОПЛЕННАЯ ЗАВОДЬ','marsh',['Фонарщик · Мостки ещё держатся. Видишь два затвора?','Открой оба. Только тогда насос вытянет воду из домов.'],'sluice')
      if(n===4)film('СОЛНЕЧНЫЙ ТЕЛЕГРАФ','sands',['Катрол · Маяк погас, но на вышках есть зеркала.','Верни луч сюда. Покажу, куда снесло «Ласточку».'],'dawn')
      if(n===6)film('ЭХО ПЕРЕВАЛА','north',['Иней · Перед толчком на перевале звонили колокола.','Низкий, высокий, средний, высокий. Это сигнал караула. Могу прокрутить ещё раз.'],'middle')
    }else if(n===2){
      if(q.kind==='decoy'){
        release()
        step(2,'Катрол · Дозор ушёл к переправе. Открывай решётку, пока не вернулись.')
        film('ЛОЖНЫЙ ВЫЗОВ','fire',['Кнопик · Всем постам! Катер замечен у переправы!','Дозорный · Второй пост, к мосту. Проверить оба берега.'],'cell')
      }else if(s===2){
        state.freed=true
        journal('ranger-map','Карта затворов','Катрол спрятал карту затворов в рации. Сахуры искали её; из Заводи поступил зов о помощи.','clue')
        film('ЛЕСНОЙ СТАН','cell',['Катрол · Они обыскали весь стан. А карту затворов я спрятал под батарейками в рации.','Кнопик · Погоди. Ты слышишь вызов?'],'fire')
        step(3,'Катрол · Узнаю позывной Заводи. Ответь им на втором канале у костра.')
      }else if(s===3){
        finish('Фонарщик · Катрол, приём. Вода уже у порога. Мне нужна помощь на центральном мосту.')
      }
    }else if(n===3){
      if(s===4&&q.site==='bogfort'){
        state.med++;world.lootChest?.()
        step(2,'Ключ у тебя. Вернись по мосту к насосу.')
        film('КЛЮЧ ОТ НАСОСА','bogfort',['Кнопик · Нашёл ключ. А это что за метка на ящике?','Фонарщик · Клеймо маяка. Запускай насос, посмотрим, что они прятали.'],'sluice')
      }
      else if(s===2)step(3,"Три качка. Нажимай, когда загорится зелёная лампа.")
      else if(s===3){
        if(!pressure()){say('Подожди зелёного сигнала',1);return}
        timer=-.32
        state.strokes=(state.strokes||0)+1
        if(state.strokes>=3){
          journal('pump-lens','Линза в насосе','В насосе обнаружилась линза с клеймом маяка; затворы и насос были выведены из строя намеренно.','clue')
          finish('Фонарщик · Отнеси линзу к телеграфу в Янтарных песках.')
          film('ОТЛИВ','sluice',['Фонарщик · Нашёл, что заклинило насос. В трубе застряла линза.','Кнопик · На ободке клеймо маяка. Катрол, встретимся у телеграфа.'],'east')
        }
      }
      else{
        state.valves|=q.site==='west'?1:2
        step(state.valves===3?4:1,state.valves===3?"Зачисти остров и верни ключ от насоса." :
          state.valves===1?"Поток пошёл. Остался восточный затвор.":"Вода уходит. Остался западный затвор.")
        if(state.valves===3){
          state.med++;world.lootChest?.();save()
          film('ЧЁРНАЯ КОЧКА','west',['Фонарщик · Сахуры сняли ключ с насоса. Видишь огни за западным мостом?','Кнопик · На острове целый гарнизон. Перейду по настилу и заберу ключ.'],'bogfort')
        }
      }
    }else if(n===4){
      if(s===3){
        step(4,'Катрол · На линзе соль. Прочти координаты у последнего зеркала, пока держится луч.')
      }else if(s===4){journal('telegraph-wreck','Сигнал с рифа','Три зеркала восстановили луч до линзы. У мыса видна мачта «Ласточки».','clue');finish("Черемша · Вижу обломки у рифа! Подходи к катеру в Ракушках.")}
      else{
        if(s===1&&!aligned()){state.turn=(Math.round(state.turn||0)+1)%8;audio.play('signal',player,.34,1);save();return}
        if(!aligned()){say('Мимо! Дождись золотого луча.',1);return}
        if(s===2){
          if(!state.mirrorLocked){state.turn=aim[s];state.mirrorLocked=true;state.opticHold=0;save();say('Удерживайся рядом — передаём свет к линзе.',3)}
          return
        }
        step(s+1,["Свет достиг второго зеркала. Вручную направь его по золотой метке.","Луч на третьем зеркале. Зафиксируй и оставайся у него."][s])
      }
    }else if(n===5){
      if(s===0){
        world.sail(false,()=>{
          step(1,"Черемша · Я привяжу катер. Осмотри корму и свежий скол у мачты.")
          film('ПАСТЬ','landing',['Кнопик · Видишь полосу на борту? Вода была гораздо выше.','Черемша · Или дно было ниже. Проверь, что записал капитан.'],'journal')
        })
      }else if(s<4){
        const i=evidence.indexOf(q.site)
        state.finds|=1<<i
        if(i>=0)journal('wreck-'+evidence[i],['Судовой журнал','Свежий скол рифа','Лента глубиномера'][i],["04:08 · Под килем девять метров. Курс верный.","На сколе нет ни одной ракушки; риф недавно раскололся.","04:10 первый толчок, через две минуты под килем метр. Риф поднялся, а курс был верен."][i],'clue')
        if(i===2){
          step(5,"Черемша · Сверь время толчка с журналом и сними ленту.")
          film('ЗАПИСЬ ГЛУБИНОМЕРА','sounder',['Кнопик · В 04:10 первый толчок. Через две минуты под килем всего метр!','Черемша · Корабль шёл верным курсом. Это риф поднялся со дна.'],'core')
        }else{
          const both=(state.finds&3)===3
          const clue=i===0?'04:08 · Под килем девять метров. Курс верный.':'Кнопик · На сколе нет ни одной ракушки. Камень раскололся совсем недавно.'
          step(both?3:2,clue)
          if(both)film('СЛЕД НА РИФЕ',q.site,[clue,'Черемша · Глубиномер ещё работает! Он у правого борта. Слышишь скебобов?'],'sounder')
        }
      }else if(s===4){
        step(5,"Черемша · Мне нужна сама лента. Сними её с глубиномера.")
      }else if(s===5&&q.site==='journal'){
        state.courseChecked=true
        step(5,"Курс верный. Забери ленту из глубиномера у правого борта.")
      }else if(s===5)step(6,"Кнопик · Вот он, толчок. На три минуты раньше удара. Возвращаюсь с лентой.")
      else world.sail(true,()=>{
        finish("Черемша · Отнеси запись Инею в Кедровый Звон.")
        film('ЧЕТЫРЕ УДАРА','boat',['Кнопик · На ленте четыре удара. Слышишь?','Черемша · Горные колокола. Иней из Кедрового Звона знает, что они означают.'],'port')
      })
    }else if(n===6){
      const tone=bells.indexOf(q.site)
      world.ring?.(tone)
      if(tone!==melody()[state.notes||0]){
        state.notes=0;say('Иней · Попробуй с начала. Слушай эхо.',4)
      }else if(++state.notes===melody().length){
        if(!state.echo){
          state.echo=1;state.notes=0
          film('ВСТРЕЧНЫЙ ЗВОН','high',['Иней · Тише! Со стены отвечают пятью ударами.','Кнопик · Высокий, средний, низкий, средний, высокий. Повторю!'],'low')
          save();return
        }
        journal('bell-answer','Ответ замка','Четыре удара зовут караул. Из замка ответили живые пленники; Черемша на связи.','clue')
        finish('Иней · Ступай к южным воротам замка. Черемша выйдет на связь.')
        film('ОТВЕТ ИЗ ЗАМКА','middle',['Кнопик · Слышишь? Из-за стены ответили!','Иней · Там ещё живые. Держи курс на южные ворота.'],'north')
      }else say('Ответ горы · '+state.notes+'/'+melody().length,1.2)
    }
    if(idle())return
    audio.play(q.kind==='start'?'medicine':'chest',player,.52);save()
  }
  const bombs=hostileBombs(T,root,floor,(...args)=>audio.play(...args),(a,b)=>world?.blocked?.(a,b))
  const specs={
    grenadier:[4,4.1,18,.56,1.48,0xe06129,'Гренадёр'],
    scout:[3,6.6,1.96,.24,.34,0x528e68,'Лазутчик'],
    spear:[4,5.1,3.18,.39,.45,0x347898,'Копейщик'],
    gun:[3,4.45,22,.55,.75,0x73569d,'Стрелок'],
    hammer:[6,3.95,2.58,.55,.54,0x9e393a,'Молотобоец'],
    captain:[10,5.3,3.36,.44,.49,0xc4323e,'Капитан Гром'],
    wing:[2,4.2,4,.78,2.5,0xffab42,'Скебоб']
  }
  function fighter(role,parent=band){
    const air=role==='wing',g=air?bird():make(role)
    g.air=air;g.role=role;g.p=g.root.position
    if(!air){
      const size=role==='captain'?1.31:role==='hammer'?1.13:1
      g.root.scale.setScalar(size)

      const grip=g.grip
      if(grip&&role!=='scout'){
        grip.clear()
        if(role==='grenadier'){
          const charge=bombs.payload()
          charge.position.y=.24;grip.add(charge);g.charge=charge
          for(const x of [-.24,0,.24]){
            part(g.root,iron,x,1.08,-.41,.2,.39,.2)
            part(g.root,red,x,1.1,-.41,.22,.094,.22)
          }
        }else if(role==='spear'){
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
    const ray=part(parent,0xff7c39,0,0,0,.075,.075,1)
    ray.castShadow=false;ray.visible=ring.visible=g.root.visible=false
    parent.add(g.root,ring)
    return Object.assign(g,{ring,ray})
  }
  function release(){
    for(const g of guards){g.root.visible=g.ring.visible=g.ray.visible=false;pool.push(g)}
    guards=[];phase=''
  }
  function battle(name,roles,p,dt){
    const bog=name==='bogfort',center=at(name),key=chapter()+'/'+state.stage+'/'+name
    if(chapter()===3&&phase!==key){
      state.fallen=state.gates?.[name]||0
    }
    if(peace||!roles.length||state.fallen===(1<<roles.length)-1){if(phase){release();say('Путь свободен!',1)}return null}
    if(dist(p,center)>(chapter()===2?64:34)&&phase)release()
    if(key!==phase){
      if(phase)release()
      if(dist(p,center)>(bog?24:chapter()===2?54:14)||!make||!bird)return [go(name,
        bog?'Зачисти остров Чёрная кочка':chapter()===2?'Доберись до Лесного стана':chapter()===3?(name==='west'?'Западный вентиль':'Восточный вентиль'):chapter()===5?'Вернись к глубиномеру':'Зеркало '+(state.stage+1)+' из 3','walk')]
      phase=key
      roles.forEach((role,i)=>{
        if(state.fallen&1<<i)return
        const index=pool.findIndex(g=>g.role===role&&!!g.bog===bog)
        const g=index<0?fighter(role):pool.splice(index,1)[0]
        g.landed=false;g.tactic=null;g.wallRoute=null;g.engaged=false
        g.turn=0;g.nextRush=0;g.attack=null
        g.hp=specs[role][0];g.id01=30+i;g.hit=0;g.timer=.27+i*.19;g.wind=false
        if(bog){
          if(!g.bog){
            g.bog=true
            g.root.scale.multiplyScalar(1.13)
            for(const sign of [-1,1]){
              part(g.root,0x345043,.42*sign,1.05,0,.33,.32,.61)
              part(g.root,0xb7984e,.42*sign,1.16,0,.36,.065,.63)
              part(g.root,0x647a3d,.25*sign,1.8,-.17,.16,.53,.17).rotation.z=-.54*sign
            }
          }
          g.hp=Math.ceil(g.hp*1.65)
          g.timer=.38+i*.25
        }
        g.p.copy(center)
        const line=name==='east'||name==='west'
        g.p.x+=line?0:(i%2?-1:1)*(2+i*.52);g.p.z+=line?i-1:1.55*i-1.6
        if(bog){
          const [x,z]=[[6,-1.7],[5,1.75],[-2,4.7],[-2,-4.7],[-6,0]][i]
          g.p.set(center.x+x,0,center.z+z)
        }else if(chapter()===2){
          const [x,z]=world.patrol[i+(state.stage===1?2:0)]
          g.p.set(x,0,z)
        }
        g.p.y=floor(g.p.x,g.p.z)+(g.air?6:0)
        g.root.visible=true;guards.push(g)
      })
    }
    const live=guards.filter(g=>g.hp)
    if(!live.length){release();return null}
    // A hit outside the normal patrol radius alerts the entire surviving squad.
    if(guards.some(g=>g.hit>0||g.engaged))for(const g of live)g.engaged=true
    for(const g of guards)fightGuard(g,live,p,dt,center)
    const closest=live.reduce((a,b)=>dist(p,a.p)<dist(p,b.p)?a:b)
    return [{...go(name,(bog?'Зачисти Чёрную кочку':chapter()===2?(state.stage?'Зачисти двор':'Обойди дозор к рации или сразись'):chapter()===5?'Отбейся от скебобов':'Устрани охрану')+' · '+live.length,'walk'),pos:closest.p}]
  }
  function fightGuard(g,live,p,dt,center){
    g.ring.visible=g.ray.visible=false
    if(!g.hp)return
    if(g.gearStun){g.wind=false;g.timer=.55;return}
    const [,speed,range,wind,rest,,title]=specs[g.role]
    const d=dist(g.p,p),dir=p.clone().sub(g.p);dir.y=0;dir.normalize()
    const thrower=g.role==='grenadier'
    if(g.charge)g.charge.visible=g.wind||g.timer<1.6
    const shot=g.role==='gun',ground=floor(g.p.x,g.p.z)
    const melee=!shot&&!thrower
    if(!g.air)dt*=(typeof Campaign==='undefined'?1:Campaign.sahurPace??1)
    const blocked=!!world?.blocked?.(g.p,p)
    if(world?.cover?.(g.p,p)){
      g.wind=false;g.timer=rest;return
    }
    if(g.wind&&(blocked||(!melee||g.attack==='rush')&&world?.blocked?.(g.p,g.aim))){g.wind=false;g.timer=.2}
    const move=(axis,step)=>{
      if(!g.air&&world?.guardWalk)world.guardWalk(g.p,axis.x*step,axis.z*step)
      else g.p.addScaledVector(axis,step)
    }
    if(!g.engaged&&dist(p,center)>(g.camp?g.camp.radius+38:25)){g.wind=false;return}
    if(!g.air&&!g.camp)g.engaged=true
    const rank=live.indexOf(g),side=rank%2?1:-1
    g.timer-=dt;g.hit-=dt
    const order=squadOrder(g,live,p,d,range,dt,stride,blocked)
    let swing=0,walking=false
    if(g.wind){
      // Track the runner, then commit to the telegraphed point so a late dodge still works.
      if(shot&&g.timer>.23){
        const aim=p.clone().addScaledVector(stride,.19)
        aim.y=floor(aim.x,aim.z)
        if(!world?.blocked?.(g.p,aim))g.aim.copy(aim)
      }
      const t=Math.max(0,g.timer/(g.duration||wind))
      // Commit to the marked landing point. Use normal collision for every step.
      if(g.attack==='rush'&&g.timer<.18){
        const delta=g.aim.clone().sub(g.p);delta.y=0
        const step=Math.min(delta.length(),dt*26)
        move(delta.normalize(),step)
        g.p.y=floor(g.p.x,g.p.z)
      }
      g.ring.visible=true;g.ring.material.color.setHex(t<.32?0xffdb53:0xf44331)
      g.ring.position.copy(thrower||shot||g.air||g.attack==='rush'?g.aim:g.p);g.ring.position.y+=.105
      const radius=g.attack==='quake'?4.2:g.attack==='rush'?1.65:thrower?2.16:shot?.91:g.air?1.32:range
      g.ring.scale.setScalar(radius)
      if(shot){
        const muzzle=g.p.clone();muzzle.y+=.93
        g.ray.visible=true;g.ray.position.lerpVectors(muzzle,g.aim,.5)
        g.ray.lookAt(g.aim);g.ray.scale.z=muzzle.distanceTo(g.aim)
      }
      if(g.air)g.p.lerpVectors(g.from,g.aim,1-t*t).y+=.74
      swing=1.48*Math.sin((1-t)*Math.PI)
      if(g.timer<=0){
        if(thrower){
          bombs.launch(g.p,g.aim)
          if(g.charge)g.charge.visible=false
        }else if((g.attack!=='rush'||dist(g.p,g.aim)<.5)&&!world?.blocked?.(g.p,p)&&dist(g.ring.position,p)<=radius&&Math.abs(g.ring.position.y-p.y)<1.55&&command('hurt'))say((g.bog&&g.role==='captain'?'Болотный атаман':title)+' · Уклоняйся от красного!',1.4)
        if(shot)audio.play('pop',g.p,.74,.92)
        // Each follow-up has its own warning and can be interrupted by cover or stun.
        if(g.attack==='burst'||g.attack==='combo'||g.attack==='slam'){
          g.duration=g.timer=g.attack==='slam'?.56:shot?.32:.29
          g.attack=g.attack==='slam'?'quake':'second'
          g.aim.copy(p);g.aim.y=floor(p.x,p.z)
          g.root.rotation.y=Math.atan2(dir.x,dir.z)
        }else{
          g.wind=false;g.timer=rest;g.landed=g.air
        }
      }
    }else{
      g.root.rotation.y=Math.atan2(dir.x,dir.z)
      if(g.landed&&g.timer>.52)g.p.y=ground+.79
      else{
        g.landed=false
        const rush=(g.role==='spear'||g.role==='scout')&&d>range&&d<5.2&&clock>=(g.nextRush||0)
        if(!blocked&&(d<range||rush)&&g.timer<=0&&(!order||order.attack)){
          g.turn=(g.turn||0)+1
          g.attack=rush?'rush':shot&&g.turn%2===0?'burst':
            g.role==='hammer'&&g.turn%2?'slam':
            (g.role==='captain'||g.role==='scout')&&g.turn%2?'combo':'normal'
          if(rush)g.nextRush=clock+3.2
          g.duration=rush?.52:wind
          g.wind=true;g.timer=g.duration
          g.from=g.p.clone();g.aim=p.clone()
          if(rush)g.aim.addScaledVector(dir,-.8)
          g.aim.y=floor(g.aim.x,g.aim.z)
          if(thrower||g.air){
            const point=p.clone().addScaledVector(stride,Math.min(thrower?.85:.43,3.8/Math.max(1,stride.length())))
            point.y=floor(point.x,point.z)
            if(Math.abs(point.y-p.y)<1.4&&!world?.blocked?.(g.p,point))g.aim.copy(point)
          }
          if(g.air)g.aim.addScaledVector(dir,-.62)
          KordaScore.combat()
        }else if(order&&(order.pace===0||order.x||order.z)){
          if(order.pace){
            dir.set(order.x,0,order.z).normalize()
            if(!g.air)world?.guardSteer?.(g,p,dir,clock)
            move(dir,dt*speed*order.pace*(d>10?1.32:g.hit>0?.44:1))
            walking=true
          }
        }else if(thrower&&d<4&&dist(g.p,center)<11){
          move(dir,-dt*speed*.84)
        }else if(blocked||d>(thrower?9:shot?10:1.04)){
          walking=true
          if(g.hit<=0&&!g.air&&world?.guardSteer){
            world.guardSteer(g,p,dir,clock)
            if(dir.lengthSq())g.root.rotation.y=Math.atan2(dir.x,dir.z)
          }
          move(dir,dt*(g.hit>0?(g.air?-2:speed*.44):speed*(!g.air&&d>10?1.32:1)))

        }
        else if(shot&&!blocked){
          const axis=dir.clone().set(side*dir.z,0,-side*dir.x)
          if(d<5)axis.addScaledVector(dir,-1.5).normalize()
          move(axis,dt*speed*.67)
        }
        for(const other of live)if(other!==g&&!other.arrival&&dist(g.p,other.p)<1.24){
          const away=g.p.clone().sub(other.p);away.y=0
          move(away.normalize(),dt*3.4)
        }
        g.p.y+=((floor(g.p.x,g.p.z)+(g.air?3.5+.34*Math.sin(clock*6):0))-g.p.y)*Math.min(1,dt*10)
      }
    }
    if(g.bog){
      const dx=g.p.x-center.x,dz=g.p.z-center.z,d=Math.hypot(dx,dz)
      if(d>10.2){g.p.x=center.x+dx*10.2/d;g.p.z=center.z+dz*10.2/d}
      world.contact(g.p)
    }
    if(g.air)g.pose(clock*16,g.landed)
    else g.pose(clock*9,walking||!order&&!g.wind&&d>1.3?1:0,swing,false)
  }
  const raidsOnLand=world?.raidSites&&SahurRaids.build(T,world.raidSites,{
    root,state,floor,save,say,fighter,clock:()=>clock,hp:role=>specs[role][0],fight:fightGuard,
    visible:(a,b)=>(world.sight?world.sight(a,b):!world.blocked?.(a,b))&&!world.cover?.(a,b),approach:(a,b)=>world.raidApproach?.(a,b)!==false,
    night:()=>world.night?.()||false,
    liberate:c=>world.liberate?.(c),
    airRaid(c){campRaidPending=true;campRaidOwner=c.id;nextRaid=0},
    airborne(c){return campRaidPending&&campRaidOwner===c.id},
    rescued(c,i){if(typeof FieldBook!=='undefined')FieldBook.mark('camp-rescue:'+c.id+':'+i);coin();state.med++;save();audio.play('chest',player,.5)},
    cleared(c){if(typeof FieldBook!=='undefined')FieldBook.mark('camp-clear:'+c.id);audio.play('delivery',player,.65)},
    reward(loot){
      Arsenal.chest(loot);state.med++
      for(let j=0;j<8;j++)coin()
      say('Припасы собраны · +8 дублонов · +1 шприц',2.4)
    }
  })
  function campaign(p,dt,inland){
    const n=chapter(),s=state.stage
    if(n>6){
      const dock=dist(p,at('landing'))<5?'landing':'boat'
      return dist(p,at(dock))<5?[go(dock,dock==='landing'?'В Ракушки':'В Пасть','ferry')]:[]
    }
    if(idle()){
      const q=go(starts[n],['','Осмотреть берег','Принять вызов Катрола','Ответить фонарщику','Установить линзу','Поговорить с Черемшой','Передать Инею запись'][n],'start')
      return [q]
    }
    band.visible=inland
    const fight=(name,...roles)=>inland?battle(name,roles,p,dt):[go(name,titles[n],'walk')]
    if(n===5&&s>0&&dist(p,at('landing'))>60)return [go('boat','Вернуться в Пасть','ferry')]
    if(n===2){
      const decoy=inland&&dist(p,at('fire'))<2.6
      const choice=q=>decoy?[go('fire','Передать ложный вызов','decoy')]:q
      if(s===0){
        const q=fight('camp','scout','spear')
        if(q)return choice(q)
        step(1,'Катрол · Я за решёткой у дома лесника. Осторожно, двор простреливается.')
        world.checkpoint?.()
      }
      if(state.stage===1){
        const q=fight('fire','hammer','scout','grenadier')
        if(q)return choice(q)
        step(2,'Двор свободен. Открой клетку у дома лесника.')
      }
      return state.stage===2?[go('cell','Освободить Катрола')]:[go('fire','Ответить по рации')]
    }
    if(n===3){
      if(s===3){
        const close=dist(p,at('sluice'))<3&&inland
        if(close)timer+=dt
        world.lamps.sluice.visible=close&&pressure()
        return [go('sluice',(pressure()?'🟢 Качай!':'Жди зелёного')+' · '+(state.strokes||0)+'/3')]
      }
      if(s===4)return fight('bogfort','spear','hammer','gun','grenadier','captain')||[go('bogfort','Забрать ключ от насоса')]
      if(s===2)return [go('sluice','Запустить насос')]
      const west=go('west','Открыть западный вентиль'),east=go('east','Открыть восточный вентиль')
      const gate=state.valves===1?east:state.valves===2?west:
        phase.endsWith('/east')?east:phase.endsWith('/west')?west:dist(p,west.pos)<=dist(p,east.pos)?west:east
      const q=gate===east?fight('east','grenadier','spear','wing'):fight('west','spear','scout')
      return q||[gate]
    }
    if(n===4){
      if(s===3)return [go('sands','Забрать линзу')]
      if(s===4)return fight('dusk','captain','scout','wing')||[go('dusk','Считать координаты рифа')]
      const name=mirrors[s]
      const battleGoal=fight(name,...[['scout','wing'],['gun','spear'],['hammer','grenadier','wing']][s])
      if(battleGoal)return battleGoal
      const near=dist(p,at(name))<4
      if(s===2&&state.mirrorLocked){
        state.opticHold=near?(state.opticHold||0)+dt:0
        if(state.opticHold>=2.4){
          step(3,'В линзе проявился силуэт корабля. Забери её.')
          film('СИГНАЛ С РИФА','dusk',['Катрол · За мысом блик. Чуть левее рифа.','Черемша · Узнаю мачту «Ласточки». Встречаемся у катера в Ракушках.'],'sands')
          return [go('sands','Забрать линзу')]
        }
        return [go(name,'Передача луча · '+Math.floor((state.opticHold||0)/2.4*100)+'% · оставайся рядом','walk')]
      }
      if(near&&s!==1){state.turn=((state.turn||0)+dt*(1.55+.24*s))%8}
      rays[s].material.color.setHex(aligned()?0xffd340:0x84faff)
      return [go(name,aligned()?'✦ Закрепить луч!':s===1?'Повернуть зеркало':'Жди золотого луча')]
    }
    if(n===6){
      const next=melody()[state.notes||0]
      const order=state.notesHint?[next,...bells.map((_,i)=>i).filter(i=>i!==next)]:bells.map((_,i)=>i)
      return order.map(i=>go(bells[i],'Ударить · '+notes[i]))
    }
    if(s===0)return [go('boat','Сесть за штурвал')]
    if(s<4){
      const clues=[]
      if(!(state.finds&1))clues.push(go('journal','Прочитать судовой журнал'))
      if(!(state.finds&2))clues.push(go('core','Исследовать свежий скол'))
      if(clues.length)return clues
      if(phase||dist(p,at('sounder'))<6){
        if(!state.echoes){
          const q=fight('sounder','wing','wing')
          if(q)return q
          state.echoes=true;save()
        }
      }
      return [go('sounder','Снять ленту глубиномера')]
    }
    if(s===4)return [go('landing','Обсудить улики')]
    if(s===5){
      if(!state.courseChecked)return [go('journal','Проверить курс')]
      return [go('sounder','Снять ленту глубиномера')]
    }
    return [go('landing','Вернуться в Ракушки')]
  }
  function act(){
    if(!current||!reachable||!canAct())return
    const {kind,bit,pos}=current
    if(kind==='resident'){world?.residents?.talk(current);current=null;reachable=false;action.hidden=true;return}
    if(kind==='raid'){
      if(raidsOnLand.claim(current.camp))audio.play('chest',pos,.62)
      current=null;reachable=false;action.hidden=true;return
    }
    if(kind==='pumpSupplies'){
      if(!state.pumpSupplies&&chapter()>3&&world.pump?.ready){
        state.pumpSupplies=true;save();world.pump.tick(true,0,true,true);
        world.lootChest?.();coin();say("Отстойник осушён · спасённые припасы · +1 дублон",3);audio.play('chest',pos,.62)
      }
      current=null;reachable=false;action.hidden=true;return;
    }
    if(kind==='rescueCaptive'){
      raidsOnLand.releaseCaptive(current.camp,current.prisoner)
      current=null;reachable=false;action.hidden=true;return
    }
    if(kind==='ferry'){
      world.sail(current.site==='landing',()=>{});current=null;reachable=false;action.hidden=true;return
    }
    if(kind==='start'||kind==='task'||kind==='decoy'){
      interact(current);current=null;reachable=false;action.hidden=true;return
    }
    if(kind==="club"){state.club=true;delete state.clubDrop;world?.reinforce?.();icon?.(2);world?.rush?.(team,player);drop.m.visible=false;drop=null;say("Дубинка дозорного · урон 3. Очисти берег!",2)}
    if(kind==="chest"){world?.lootChest?.();state.med++;state.opened|=1<<current.j;for(let j=0;j<3;j++)coin();say("+3 дублона · +1 шприц",2)}
    if(bit){
      mask|=bit
      const count=(mask&1)+((mask>>1)&1)+((mask>>2)&1)
      if(count===3){if(!state.club){state.club=true;delete state.clubDrop;world?.reinforce?.()}mask=15;state.dead=31;if(drop){drop.m.visible=false;drop=null}for(const g of team){g.hp=0;g.root.visible=false}}
      say(count===3?"Все лекарства целы! Иди на пирс Ракушек.":"Ящики с лекарствами · "+count+"/3",4)
    }
    if(kind==="finish"){
      globalThis.StoryJournal?.complete('mission-1');journal('medicine-delivered','Лекарства доставлены','Все три ящика переданы Черемше на пирсе Ракушек.')
      state.done=true;state.stage=-1;state.next=2;state.post=true;state.fallen=0;state.med++
      world?.epilogue?.(captain,()=>{captain.visible=false;world.reward?.(2);say("Черемша · Ящики забрали в аптеку. На портовую рацию пришёл обрывок вызова из Лесного стана. Послушай сам.",6)})
      if(!world?.epilogue)captain.visible=false
    }
    const cue=({club:"clubpick",box:"medicine",chest:"chest",finish:"delivery"})[kind]
    if(cue)audio.play(cue,pos,.55)
    save();action.hidden=true;reachable=false;current=null
  }
  action.onclick=act
  addEventListener("keydown",e=>{
    if(e.repeat||!canAct())return
    if(e.code==="KeyE")act()
    if(e.code==="KeyH")treat()
    if(e.code==="KeyZ"&&!e.ctrlKey&&!e.metaKey&&!e.altKey)bottle.click()
  })
  // Raids have no chapter IDs. Reuse up to three flyers across both battle systems.
  const flock=[],raidGroup=new T.Group()
  root.add(raidGroup)
  const circle=new T.RingGeometry(.96,1.08,32).rotateX(-Math.PI/2)
  const warning=new T.MeshBasicMaterial({color:0xff4b26,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide})
  let nextRaid=48+Math.random()*56,campRaidPending=false,campRaidOwner=null
  function raids(p,dt,indoor){
    raidGroup.visible=(state.done||campRaidPending)&&!peace&&!indoor&&!world?.mountainRaid?.()
    if(!raidGroup.visible){
      flock.forEach(SkebobFlight.hide)
      if(campRaidPending){campRaidPending=false;campRaidOwner=null}
      return
    }
    if(!canAct()||!bird)return
    if((nextRaid-=dt)<=0){
      const size=campRaidPending?3:state.club?1+Math.floor(Math.random()*3):1
      for(let i=0;i<size;i++){
        if(!flock[i]){
          const g=bird(),ring=new T.Mesh(circle,warning)
          raidGroup.add(g.root,ring)
          flock.push(Object.assign(g,{p:g.root.position,raid:true,air:true,ring,aim:new T.Vector3()}))
        }
      }
      SkebobFlight.launch(flock,size,bombs)
      nextRaid=70+Math.random()*76
      KordaScore.combat()
      say('Скебобы! Уходи из красного круга.',2.6)
    }
    SkebobFlight.tick(flock,p,dt,clock,floor,()=>command('hurt'),world?.cover,
      (...args)=>audio.play(...args))
    // A queued skebob has neither HP nor a visible mesh until its turn.
    if(campRaidPending&&nextRaid>0&&!flock.some(g=>g.flight)){campRaidPending=false;campRaidOwner=null}
  }
  // Interaction range and navigation have different lifetimes. Opening a
  // chest or walking past another crate must not move the mission waypoint.
  const lastSeen=new T.Vector3(),stride=new T.Vector3()
  let tracking=false
  let waypoint=null
  function update(p,heading,time,active,inland,indoor,quiet){
    refreshDrink()
    if(!active)tracking=false
    root.visible=active||!!world?.liberating;panel.hidden=!active;player=p;peace=quiet
    if(!active){world?.residents?.update(p,time,false);bombs.clear();reachable=false;hintButton.hidden=true;return}
    const dt=Math.max(0,Math.min(.08,time-previous));previous=clock=time
    if(tracking&&dt>0&&dist(p,lastSeen)<12*dt){
      const blend=Math.min(1,dt*14)
      stride.x+=( (p.x-lastSeen.x)/dt-stride.x)*blend
      stride.z+=( (p.z-lastSeen.z)/dt-stride.z)*blend
    }else stride.set(0,0,0)
    tracking=true;lastSeen.copy(p)
    if(indoor||peace)bombs.clear()
    else if(canAct())bombs.tick(p,dt,()=>command('hurt'))
    raids(p,dt,indoor||chapter()===5&&!idle())
    if(captain?.visible)captain.rotation.z=.021*Math.sin(time*1.7)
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
    aid.hidden=!state.med;doses.textContent=state.med
    for(const obj of points){
      obj.group.visible=!(mask&obj.bit)
    }
    const living=team.filter(g=>g.hp)
    if(drop){drop.m.position.copy(drop.pos);drop.m.position.y+=.15;drop.m.rotation.set(.12,.42,Math.PI/2)}
    if(world){
      world.pump?.tick(chapter()>3,canAct()?dt:0,false,state.pumpSupplies);
      optics(chapter())
      if(world.pumpKey){
        world.pumpKey.visible=chapter()===3&&state.stage===4
        if(world.pumpKey.visible){
          world.pumpKey.rotation.y=time*1.6
          world.pumpKey.rotation.x=.64+.09*Math.sin(time*3)
        }
      }
      if(world.ranger){
        const freed=chapter()>2||state.freed
        const destination=at('fire')
        if(freed){
          const q=world.ranger.position
          q.z+=Math.min(1,dt*2.7)*(destination.z+1.93-q.z)
          if(q.z>destination.z+1.42)q.x+=Math.min(1,dt*1.6)*(destination.x-1.2-q.x)
          q.y=floor(q.x,q.z)
        }
        const r=world.ranger.position
        const walking=freed&&Math.hypot(destination.x-1.2-r.x,destination.z+1.93-r.z)>.15
        world.ranger.pose(time,Number(walking))
        world.keeper.pose(time)
        world.ranger.rotation.y=walking?Math.atan2(destination.x-1.2-r.x,destination.z+1.93-r.z):.17*Math.sin(time*1.27)
      }
      for(const [name,m] of Object.entries(world.devices)){
        const index=mirrors.indexOf(name),n=chapter()
        if(index>=0){
          const bearing=n>4||n===4&&state.stage>index?aim[index]:n===4&&state.stage===index?state.turn||0:0
          m.rotation.y=Math.PI-bearing*Math.PI/4
        }
        else{
          const open=n>3||n===3&&(name==='sluice'?state.stage===3:state.valves&(name==='west'?1:2))
          if(world.lamps?.[name])world.lamps[name].visible=!!open
          if(name==='sluice'&&n===3&&open)m.rotation.z=timer*3
          else m.rotation.z+=(Number(!!open)*4.7-m.rotation.z)*Math.min(1,dt*4)
        }
      }
    }
    if(world&&(state.done||idle()))quest=campaign(p,dt,inland)
    else if(state.done)quest=[]
    else if(mask===15||mask===7)quest=road(p)
    else if(drop)quest=[drop]
    else {
      const remaining=points.filter(o=>!(mask&o.bit))
      if(!peace&&!state.ambush&&living.length&&remaining.some(o=>dist(p,o.pos)<3.15)){
        state.ambush=true
        world?.rush?.(team,p)
        say('Сахур у пальм! Ударь его и подбери дубинку.',4)
        save()
      }
      if(!peace&&state.ambush&&living.length){
        quest=living.filter(g=>state.club||!g.id01).map(g=>target(g.p||g.root.position,
          state.club?'Осталось сахуров · '+living.length:'Отбейся от сахура','walk'))
      }else quest=remaining.map(o=>({...o,name:'Забрать лекарства',kind:'box'}))
    }
    const bell=chapter()===6&&!idle()&&state.notesHint?quest[0]:null
    if(quest.length>1)quest.sort((a,b)=>dist(p,a.pos)-dist(p,b.pos))
    const keepCrate=waypoint?.kind==='box'&&quest.find(q=>q.bit===waypoint.bit)
    waypoint=idle()||chapter()>6?null:bell||keepCrate||quest[0]||null
    for(const box of ward){
      const opened=!!(state.opened&1<<box.j)
      box.lid.rotation.x=opened?-1.35:0
      if(indoor&&box.h.inside&&!opened&&!(idle()&&chapter()===1))quest=[box]
    }
    const prize=raidsOnLand?.update(p,canAct()?dt:0,inland&&!!make,peace)
    const pumpReward=!indoor&&inland&&chapter()>3&&!state.pumpSupplies&&world?.pump?.ready&&dist(p,world.pump.position)<2.4?target(world.pump.position,'Забрать спасённые припасы','pumpSupplies'):null;
    current=prize||pumpReward||quest[0]
    const actionable=q=>!!q&&["raid","rescueCaptive","pumpSupplies","chest","box","club","finish","start","task","decoy","ferry","resident"].includes(q.kind)&&dist(p,q.pos)<2.6&&Math.abs(p.y-q.pos.y)<3
    const resident=world?.residents?.update(p,time,!indoor&&canAct())
    // The voluntary story may use the native action button only when there is
    // no actual mission interaction in range; the waypoint is never changed.
    if(resident&&!actionable(current))current=resident
    const range=current?dist(p,current.pos):Infinity
    reachable=actionable(current)
    action.hidden=!reachable
    if(reachable&&current.kind==='club'&&range<1.8){act();return}
    if(reachable)action.textContent=(touch?.matches?"":"E · ")+current.name
    const objective=!!waypoint
    hintButton.hidden=idle()||!(chapter()===6||chapter()===4&&state.stage<3||chapter()===3&&state.stage===3)
    panel.hidden=time>=until&&!state.med&&!reachable&&!objective
    notice.hidden=time>=until&&!objective
    label.textContent=time<until?message:objective?objectiveText()+' · '+Math.round(dist(p,waypoint.pos))+' м':''
  }
  function mapGoal(){
    if(!world||chapter()>6)return null
    if(idle())return {pos:at(starts[chapter()]),name:titles[chapter()]}
    return waypoint&&{pos:waypoint.pos,name:objectiveText()}
  }
  function chart(ctx,sx,sy,rx,ry){
    if(!waypoint||idle()||chapter()>6)return
    const xy=p=>[sx(rx(p.x)),sy(ry(p.z))]
    const [x,y]=xy(waypoint.pos)
    ctx.save()
    if(dist(player,waypoint.pos)>=1.3){
      const gate=waypoint.kind==='gate'&&world?.routeTo&&dist(player,waypoint.pos)>25;
      const mapped=gate?world.routeTo(player,waypoint.pos):null;
      if(!gate)trace(player,waypoint);
      const [x0,y0]=xy(player),wash=ctx.createLinearGradient(x0,y0,x,y)
      wash.addColorStop(0,"#8123ed");wash.addColorStop(.63,"#d34cff");wash.addColorStop(1,"#ffdbff")
      ctx.beginPath();ctx.moveTo(x0,y0)
      if(gate){for(const q of mapped?.points||[])ctx.lineTo(...xy(q))}
      else for(let i=1;i<=36;i++)ctx.lineTo(...xy(path.getPoint(i/36,sample)))
      ctx.lineJoin="round"
      for(const [w,c] of [[6,"#552077"],[3,wash]]){ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()}
    }
    ctx.restore()
  }
  function signal(p,pin){
    const mission=chapter()<=6&&!idle()
    const goal=mission?waypoint:pin?target(vec(pin[0],pin[1]),'Метка','pin'):null
    const out={target:goal?.pos,hints:[],route:[],enemies:[],mission,pinned:!mission&&!!pin}
    let manual;
    if(goal&&dist(p,goal.pos)>.25){
      if((goal.kind==='pin'&&world?.pinGuide)||(goal.kind==='gate'&&world?.routeTo&&dist(p,goal.pos)>25)){
        manual=goal.kind==='pin'?world.pinGuide(p):world.routeTo(p,goal.pos);
        if(manual){
          const h=manual.heading;
          out.heading=new T.Vector3(h.x,h.y,h.z);
          const last=manual.points.at(-1);out.target=new T.Vector3(last.x,last.y,last.z);
        }
      }else{
        trace(p,goal);
        out.heading=path.points.find(q=>dist(p,q)>(chapter()===3?1.38:2.25))||goal.pos
      }
    }
    if(!EagleSight.active)return out
    if(!peace){
      for(const group of [team,guards,flock])for(const g of group){
        if(!g.hp||!g.root.visible||g.root.parent?.visible===false)continue
        const at=g.p||g.root.position
        if(dist(at,p)<36)out.enemies.push(at)
      }
    }
    if(raidsOnLand){
      for(const g of raidsOnLand.enemies)if(g.hp)out.enemies.push(g.p)
      raidsOnLand.hints(out.hints)
    }
    for(const o of ward)if(!(state.opened&1<<o.j))out.hints.push(o.pos)
    for(const o of points)if(o.group.visible)out.hints.push(o.pos)
    if(drop)out.hints.push(drop.pos)
    for(const q of quest)if(q!==goal&&q.kind!=='start')out.hints.push(q.pos)
    if(chapter()===3&&state.stage>=0&&state.stage<2){
      if(!(state.valves&1))out.hints.push(at('west'))
      if(!(state.valves&2))out.hints.push(at('east'))
      out.hints.push(at('sluice'))
    }
    if(mission&&chapter()===4)for(const m of [...mirrors,'sands'])out.hints.push(at(m))
    if((goal?.kind==='pin'&&world?.pinGuide)||(goal?.kind==='gate'&&world?.routeTo&&dist(p,goal.pos)>25)){
      if(manual)for(let i=1;i<manual.points.length;i++){
        const a=manual.points[i-1],b=manual.points[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/1.22));
        for(let j=1;j<=n&&out.route.length<300;j++){
          const f=j/n;out.route.push(new T.Vector3(a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f,a.z+(b.z-a.z)*f));
        }
      }
    }else if(goal&&dist(p,goal.pos)>.25){
      const count=Math.max(12,Math.min(220,Math.ceil(path.getLength()/1.22)))
      for(let i=0;i<=count;i++){
        const w=path.getPointAt(i/count)
        w.y=Math.max(.08,floor(w.x,w.z),w.y-.25)
        out.route.push(w)
      }
    }
    return out
  }
  function objectiveText(){
    if(idle())return ''
    if(!world||chapter()>6)return ''
    const n=chapter(),s=state.stage
    if(n===6&&!idle())return (state.notesHint?'Следующий тон · '+notes[melody()[state.notes||0]]:(state.echo?'Ответ со стены':'Зов караула'))+' · '+(state.notes||0)+'/'+melody().length
    const progress=n===3&&s===4?'Болотный гарнизон':n===3&&s<2?'Вентили '+(state.valves?'1':'0')+'/2':
      n===4&&s<3?'Зеркало '+(s+1)+'/3':n===5&&s>0&&s<4?'Улики '+(s-1)+'/3':titles[n]
    return idle()?number()+' · '+titles[n]:progress+' · '+(waypoint?.name||'')
  }
  const med={
    get count(){return state.med},
    button:aid,
    refresh(){aid.hidden=!state.med;doses.textContent=state.med},
    give(count){state.med+=count;this.refresh();save()},
  }
  return {med,ashore,askHint,get campCleared(){return !!state.freed||chapter()>2},get inMission(){return chapter()<=6&&!idle()},get chapter(){return chapter()},get pumpSupplies(){return !!state.pumpSupplies},get prologue(){return chapter()===1},get ambush(){return state.ambush&&!state.done&&mask!==15},signal,update,chart,mapGoal,setup,struck,objectiveText,get finale(){return chapter()>6},models(pair){make??=pair.sahur;bird??=pair.skebob},get club(){return state.club},get raiders(){return root.visible&&raidGroup.visible?flock.filter(g=>g.hp):[]},raidsOnLand,get guards(){return raidsOnLand?.enemies.length&&root.visible?guards.concat(raidsOnLand.enemies):guards},get waiting(){return chapter()===1&&(idle()||!state.ambush)},get duel(){return !state.club},get current(){return current}}
}
