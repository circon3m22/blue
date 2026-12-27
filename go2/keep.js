function createKeep(T,scene,art,api){
  const {rooms}=keepPlan(),design=keepArt(T,art)
  const {hypot,sin,cos,PI,abs,max,min}=Math,X=api.x,Z=api.z,base=53
  const key='go2.keep.1',blank=()=>({seen:{},dead:{},used:{},opened:{},loot:{},flags:{},potions:3,attempts:0})
  let save=blank()
  try{Object.assign(save,JSON.parse(localStorage.getItem(key))||{})}catch{}
  const persist=()=>{try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
  const exterior=design.outside(),stage=new T.Group()
  exterior.position.set(X,base,Z);exterior.castShadow=true;scene.add(exterior,stage)
  const ui=document.createElement('div')
  ui.id='citadel';ui.hidden=true
  ui.innerHTML='<header><b></b><small></small><progress hidden></progress></header><aside><button id="keepAid" aria-label="Выпить лечебное зелье"></button></aside><button id="keepAct" hidden></button><section hidden></section><div id="keepShade"></div>'
  document.getElementById('southBeachHud').append(ui)
  const $=s=>ui.querySelector(s),label=$('b'),task=$('small'),boss=$('progress'),btn=$('#keepAct'),popup=$('section'),shade=$('#keepShade')
  const chapters=['У стены','Те, кто слышит море','Под чужим знаменем','Письма из глубины','Последняя присяга','Сердце шторма']
  const ground={name:'Южный барбакан',id:'out',level:0,army:'msg',doors:[],x:0,z:0,w:64,d:64}
  let R=null,origin=new T.Vector3(),hero,targets=[],props=[],blocks=[],doors=[],pending,dialog,clock=0,until=0,tip='',phase=0,trap=0,shake=0,transition=0,wasFixed=false,active=false
  const inside=()=>R&&R!==ground
  const distance=(p,q)=>hypot(p.x-q.x,p.z-q.z)
  const pos=(x,z)=>new T.Vector3(origin.x+x,origin.y,origin.z+z)
  const clear=id=>!!save.flags[id+'!']
  function say(text,t=3){tip=text;until=clock+t}
  let lastTone=-1
  function tone(n,strong=false){
    const ctx=api.sound()
    if(!ctx||ctx.state!=='running'||clock-lastTone<.04&&!strong||!api.enabled())return
    lastTone=clock
    const time=ctx.currentTime
    for(let i=0;i<3;i++){
      const osc=ctx.createOscillator(),gain=ctx.createGain(),start=time+i*(R?.style==='throne'?.19:.083)
      osc.type=strong?'triangle':'sine'
      osc.frequency.setValueAtTime(n,start);osc.frequency.exponentialRampToValueAtTime(n*(strong?.33:.92),start+.23)
      gain.gain.setValueAtTime((strong?.13:.052)*.32**i,start)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.39)
      osc.connect(gain).connect(ctx.destination);osc.start(start);osc.stop(start+.4)
    }
  }
  function panel(title,body,actions){
    popup.replaceChildren();popup.hidden=false
    const head=document.createElement('h2');head.textContent=title;popup.append(head)
    const p=document.createElement('p');p.textContent=body;popup.append(p)
    for(const [text,fn] of actions){
      const b=document.createElement('button');b.textContent=text;b.onclick=fn;popup.append(b)
    }
    dialog=actions.length===1?actions[0][1]:()=>{}
    api.stop()
  }
  function close(){popup.hidden=true;dialog=null}
  function story(lines,done=()=>{}){
    let i=0
    function next(){
      if(i===lines.length){close();done();return}
      const [speaker,line]=lines[i++]
      tone(280+37*i)
      panel(speaker,line,[[i<lines.length?'Дальше ›':'Продолжить',next]])
    }
    next()
  }
  function map(level=R.level){
    const floor=level===-1?'Подземелье':'Этаж '+(level+1)
    panel(floor,'◆ Кнопик　✓ Чисто　✦ Запись　◇ Бой',[
      ['↓',()=>map(max(-1,level-1))],['↑',()=>map(min(3,level+1))],['Вернуться',close],...(inside()&&clear(R.id)?[['К воротам',()=>enter('out',R.id)]]:[])])
    const grid=document.createElement('div');grid.className='keepGrid'
    for(const r of Object.values(rooms))if(r.level===level&&save.seen[r.id]){
      const cell=document.createElement('span')
      const i=+r.id.slice(1)
      cell.style.gridColumn=r.id==='r5'?'2 / 4':String(i%4+1)
      cell.style.gridRow=r.id==='r5'?'1 / 3':String(1+Math.floor(i/4))
      cell.textContent=(r===R?'◆ ':clear(r.id)?'✓ ':'◇ ')+r.name
      if(r===R)cell.className='here'
      if(save.flags[r.id]&&r.text){
        cell.textContent+=' ✦';cell.classList.add('noted')
        cell.onclick=()=>story([[r.name,r.text]],()=>map(level))
      }
      for(const d of r.doors)if(save.seen[d.to]&&save.opened[[r.id,d.to].sort().join('-')]){
        if(d.stairs)cell.textContent+=d.stairs>0?' ↑':' ↓'
        else cell.style['border'+(d.dx>0?'Right':d.dx<0?'Left':d.dz<0?'Top':'Bottom')]='2px solid #8ad2bf'
      }
      grid.append(cell)
    }
    popup.insertBefore(grid,popup.querySelector('button'))
  }
  $('#keepAid').onclick=()=>{if(!dialog&&save.potions&&api.heal()){save.potions--;persist();tone(722)}}
  const canAct=()=>active&&!api.paused()
  btn.onclick=()=>{if(canAct()&&!dialog){const action=pending;pending=null;btn.hidden=true;action?.()}}
  addEventListener('keydown',e=>{
    if(!canAct()||e.repeat)return
    if(dialog){
      if(e.code==='Escape'&&popup.querySelectorAll('button').length>1)close()
      else if(['KeyE','Enter','Space'].includes(e.code))dialog()
    }else if(e.code==='KeyE')btn.click()
    else if(e.code==='KeyH')$('#keepAid').click()
    else if(e.code==='KeyM')map()
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  const cache=new Map()
  function model(key,draw){
    if(!cache.has(key))cache.set(key,art(draw,key))
    const m=cache.get(key).clone();m.castShadow=true;stage.add(m);return m
  }
  function solid(x,z,w,d){
    const block={x:origin.x+x,z:origin.z+z,w:w/2,d:d/2}
    blocks.push(block);return block
  }
  function collide(p,r=.32){
    if(!R)return
    if(R===ground){
      const x=p.x-X,z=p.z-Z
      if(abs(x)<28.7&&z<24.15&&z> -28.42){
        if(28.7-abs(x)<(z<0?28.42:24.15)-abs(z))p.x=X+Math.sign(x||1)*28.7
        else p.z=Z+(z<0?-28.42:24.15)
      }
      return
    }
    const w=R.w/2-r-.25,d=R.d/2-r-.25
    p.x=origin.x+max(-w,min(w,p.x-origin.x));p.z=origin.z+max(-d,min(d,p.z-origin.z))
    for(const b of blocks){
      const x=p.x-b.x,z=p.z-b.z,dx=b.w+r-abs(x),dz=b.d+r-abs(z)
      if(dx>0&&dz>0){
        if(dx<dz)p.x+=Math.sign(x||1)*dx
        else p.z+=Math.sign(z||1)*dz
      }
    }
  }
  function blocked(a,b){
    const n=ceilDist(a,b)
    for(const obj of blocks){
      if(abs(a.x-obj.x)>obj.w+n||abs(a.z-obj.z)>obj.d+n)continue
      for(let j=1;j<n;j++){
        const t=j/n
        if(abs(a.x+(b.x-a.x)*t-obj.x)<obj.w&&abs(a.z+(b.z-a.z)*t-obj.z)<obj.d)return true
      }
    }
    return false
  }
  const ceilDist=(a,b)=>Math.ceil(distance(a,b)*2)
  function floor(x,z){
    if(!inside())return null
    const stairs=R.doors.find(d=>d.stairs)
    const sx=min(1,R.w/14),sz=min(1,R.d/18)
    if(!stairs||abs(x-origin.x)>1.24*sx||abs(z-origin.z)>4.78*sz)return origin.y
    return origin.y+stairs.stairs*max(0,min(5,(3.5-(z-origin.z)/sz*stairs.stairs)*.625))
  }
  function item(id,x,z,kind,title,fn){
    const p=pos(x,z)
    const group=model('prop:'+kind,({box,rod,pole,bud,cone})=>{
      const gold=0xffbf50,oak=0x8e452a,dark=0x312741
      if(kind==='torch'){
        pole(oak,0,1.28,0,.134,2.56,.134)
        for(let i=0;i<6;i++)cone(i%2?gold:0xdf551e,.24*cos(i),2.75,.24*sin(i),.22,.74+.42*sin(i),.22)
      }else if(kind==='free'||kind==='friend'){
        bud(0xc7834e,0,.53,0,.41,.58,.35);bud(0xffda93,0,1.14,0,.49,.43,.43)
        for(const s of [-1,1]){cone(0xd38c46,s*.28,1.55,0,.19,.57,.19);bud(dark,s*.18,1.23,.39,.048,.067,.05)}
        box(0x579a93,0,.84,0,.88,.16,.68)
        if(kind==='free')for(let i=-2;i<=2;i++)pole(dark,i*.33,1,.59,.041,2,.041)
      }else if(kind==='barrel'){
        pole(oak,0,.53,0,.46,1.06,.46)
        for(let y of [.15,.89])pole(dark,0,y,0,.48,.082,.48)
      }else if(['chest','key','food','relic'].includes(kind)){
        box(oak,0,.39,0,1.41,.78,.85)
        for(let i of [-1,1])box(gold,i*.49,.41,0,.11,.86,.92)
        box(gold,0,.54,.48,.24,.31,.06)
      }else{
        box(dark,0,.54,0,1,1.08,.93);box(gold,0,1.06,0,1.14,.11,1.12)
        if(kind==='note')for(let s of [-1,1])box(0xffecb2,s*.32,1.26,0,.66,.085,.89,0,0,.22*s)
        else{rod(oak,[0,1,0],[.35,1.65,0],.09);bud(gold,.35,1.67,0,.23,.23,.23)}
      }
    })
    group.position.copy(p)
    const obj={id,p,kind,title,group,fn}
    props.push(obj)
    return obj
  }
  function remove(o){
    o.group.visible=false
    if(o.block)blocks=blocks.filter(b=>b!==o.block)
    save.used[o.id]=true;persist()
  }
  const rewards={tap:'Напиться',note:'Прочесть',free:'Освободить',lever:'Повернуть рычаг',key:'Взять ключ',anvil:'Усилить оружие',relic:'Найти реликвию',chest:'Открыть сундук',food:'Пополнить запасы'}
  function collect(o){
    const kind=o.kind,finish=()=>{
      remove(o);save.flags[R.id]=true
      if(kind==='chest'||kind==='food'||kind==='tap'){save.potions+=2;api.heal()}
      if(kind==='relic'||kind==='chest')for(let i=0;i<5;i++)api.coin()
      if(kind==='relic')save.loot[R.id]=R.text
      if(kind==='anvil')save.potions+=2
      persist();tone(621);doorsNow()
      if(R.text)story([[R.name,R.text]])
      else say('Два зелья · пять дублонов')
    }
    if(['r0','r3','g0','g7'].includes(R.id)){
      const west=R.id==='r0'||R.id==='g0',bell=R.level===3
      if(bell){
        // Recreate the bell's rhythm. No reliance on audio or reaction speed.
        const pattern=west?[0,1,1,0]:[1,0,1,0,0]
        let index=0
        function play(){
          function strike(n){
            tone(n?486:203,true)
            if(n!==pattern[index])index=0
            else if(++index===pattern.length){close();finish();return}
            play()
          }
          panel('Колокол '+(west?'прилива':'отлива'),'Повтори зарубки. Латунь звучит высоко ✦, медь низко ●.\n'+pattern.map((v,i)=>i<index?'✓':v?'✦':'●').join('  '),[['Медь',()=>strike(0)],['Латунь',()=>strike(1)],['Отойти',close]])
        }
        play()
      }else{
        let gears=west?[0,1,2]:[0,2,1]
        function turn(){
          const crank=i=>{
            gears[i]=(gears[i]+1)%3
            gears[(i+1)%3]=(gears[(i+1)%3]+2)%3
            tone(160+i*40)
            if(gears.every(n=>n===(west?2:0))){close();finish();return}
            turn()
          }
          panel('Подъёмный мост','Совмести три метки '+(west?'▼':'▲')+'. Соседнее колесо справа вращается обратно, последнее связано с первым.\n'+gears.map(n=>'▲◆▼'[n]).join('   '),
           [['I',()=>crank(0)],['II',()=>crank(1)],['III',()=>crank(2)],['Отойти',close]])
        }
        turn()
      }
      return
    }
    if(!kind.startsWith('p'))return finish()
    const symbols=kind==='p213'?['Запад','Центр','Восток']:['Луна','Солнце','Звезда']
    let input=''
    function show(){
      const press=i=>{
        input+=i+1;tone(320+i*70)
        if(!kind.slice(1).startsWith(input)){input='';tone(79,true)}
        if(input.length===3){close();finish()}else show()
      }
      panel(R.name,kind==='p213'?'На камне высечено III. Вспомни зарубки у лаза.':'На хорах записан порядок восхода светил.',
        [...symbols.map((v,i)=>[(input.includes(String(i+1))?'◆ ':'')+v,()=>press(i)]),['Отойти',close]])
    }
    show()
  }
  const stats={
    m:['Дружинник',4,2.4,1.65,.53,146],g:['Щитоносец',7,1.95,1.8,.73,102],
    s:['Копейщик',5,2.32,3.15,.85,176],b:['Лучник',4,2.4,10,1.06,433],
    h:['Молотобоец',10,1.7,2.66,1.15,78],w:['Заклинатель',6,1.8,9,1.18,580],
    a:['Тень',4,4.2,2,.48,305],e:['Гвардеец',10,2.8,2.44,.68,128],
    J:['Ключник',18,2,2.95,1.06,64],C:['Комендант',21,2.38,3,.94,90],
    W:['Звездочёт',19,2.55,12,.91,635],G:['Маршал',25,2.8,3.2,.83,107],
    K:['Король Сахур',72,2.1,3.31,1,57]
  }
  const ringShape=new T.RingGeometry(.93,1,40)
  function ring(color){
    const mesh=new T.Mesh(ringShape,new T.MeshBasicMaterial({color}))
    mesh.rotation.x=-PI/2;mesh.visible=false;stage.add(mesh);return mesh
  }
  const pool=[],warnings=[]
  function spawn(role,id,x,z){
    const tag=R.id+'.'+id
    if(save.dead[tag])return
    const big='JCWGK'.includes(role)
    let g=pool.find(v=>v.role===role&&!v.busy)
    if(!g){
      g=api.enemy();g.role=role;g.keep=true
      g.root.add(design.gear(role,false))
      if(g.grip){g.grip.clear();g.grip.add(design.gear(role,true))}
      g.root.scale.setScalar(role==='K'?1.91:big?1.39:role==='h'?1.19:1)
      g.p=g.root.position;pool.push(g)
    }
    const health=stats[role][1]
    Object.assign(g,{tag,hp:health,max:health,hit:0,timer:1+targets.length*.53,swing:0,wind:0,busy:true,alert:false,turn:0,home:pos(x,z),big})
    g.p.copy(g.home);collide(g.p)
    g.root.visible=true;stage.add(g.root);targets.push(g)
    return g
  }
  function hazard(p,r,delay,source,color=0xff532e){
    const mesh=ring(color);mesh.position.copy(p);mesh.position.y=floor(p.x,p.z)??base
    mesh.position.y+=.16;mesh.scale.setScalar(r);mesh.visible=true
    let shot
    if(source&&'bwW'.includes(source.role)){
      const mage=source.role!=='b'
      shot=model(mage?'orb':'arrow',({box,bud,rod})=>{
        if(mage){
          bud(0x9b41cd,0,0,0,.24,.24,.24)
          for(let i=0;i<3;i++)box(0x9affff,0,0,0,.55,.055,.055,0,i,i*.75)
        }else{
          rod(0xe9a654,[0,0,-.55],[0,0,.4],.044);bud(0xffecbd,0,0,.42,.093,.092,.17)
        }
      })
      shot.position.copy(source.p);shot.position.y+=1.17
      shot.lookAt(mesh.position)
    }
    warnings.push({mesh,r,t:delay,delay,source,shot,start:shot?.position.clone()})
  }
  function hurt(){if(!api.dodge()&&!api.peace()&&api.hurt()){tone(67,true);shake=.18}}
  function discard(w){w.shot?.removeFromParent();w.mesh.removeFromParent();w.mesh.material.dispose()}
  function damage(g,n){
    if(dialog||!g.hp||api.peace())return 0
    if(g.role==='g'&&!g.wind&&g.timer<.7&&distance(g.p,hero)>1.4){tone(790);say('Щит! Бей во время замаха',1.2);return 0}
    const power=n+(save.flags.c4?1:0)
    return g.role==='K'?min(power,g.hp-(phase===1?48:phase===2?24:0)):power
  }
  function struck(g){
    if(!g.keep)return
    if(!g.hp){
      g.root.visible=false;save.dead[g.tag]=true;if(g.role!=='K')persist()
      if(g.role==='K')victory()
    }else if(g.role==='K'&&g.hp<=72-phase*24&&phase<3){
      phase++;shake=.38;tone(53,true)
      if(phase===2){say('II · Гвардия прилива',4);spawn('e',20,-6,-5);spawn('g',21,6,-5)}
      else{
        say('III · Разлом короны',4);fall()
        for(let i=0;i<12;i++){
          const x=(i%2?1:-1)*(7+i%4),z=-9+i*1.72
          const rock=model('rubble',({bud})=>bud(0x674556,0,.42,0,.93,.84,.71))
          rock.position.copy(pos(x,z));solid(x,z,1.54,1.25)
        }
      }
    }
  }
  function attack(g){
    const role=g.role,king=role==='K',range=stats[role][3]
    const magic='wW'.includes(role)
    const at=magic||role==='b'||role==='a'||role==='s'?hero:g.p
    const delay=stats[role][4]-(king?.115*(phase-1):0)
    g.wind=delay;g.turn++;tone(stats[role][5],g.big)
    hazard(at,magic?1.8:role==='b'?.94:role==='s'?1.29:role==='a'?1.12:range,delay,g)
    if('WJG'.includes(role)||king){
      for(const s of [-1,1]){
        const v=hero.clone();v.x+=s*(role==='J'?2.3:3.1)
        hazard(v,1.48,delay+.52,g,0xff9926)
      }
    }
    if(king||role==='C')hazard(hero,1.91,delay+.84,g)
    if(king&&phase>1){
      for(let i=0;i<(phase===3?8:4);i++){
        const t=i*.7854+g.turn*.71
        hazard(pos(5.4*sin(t),5.4*cos(t)),1.62,delay+.16*i,g,0xb857ff)
      }
    }
  }
  // Build one shared distance field per destination cell, only when cover
  // actually interrupts a pursuit. The footprint includes a guard's radius.
  let field=null
  function detour(g,dir){
    if(!inside())return
    const W=R.w,D=R.d,N=W*D
    const cell=p=>max(0,min(W-1,Math.floor(p.x-origin.x+W/2)))+W*max(0,min(D-1,Math.floor(p.z-origin.z+D/2)))
    const dest=cell(hero)
    if(!field||field.goal!==dest||field.count!==blocks.length){
      const dist=new Int16Array(N),line=new Int16Array(N)
      for(let j=0;j<N;j++){
        const x=origin.x+j%W-W/2+.5,z=origin.z+Math.floor(j/W)-D/2+.5
        dist[j]=blocks.some(b=>abs(x-b.x)<b.w+.4&&abs(z-b.z)<b.d+.4)?-1:0
      }
      dist[dest]=1;line[0]=dest
      let tail=1
      for(let i=0;i<tail;i++){
        const v=line[i]
        for(const n of [v-1,v+1,v-W,v+W]){
          if(dist[n]!==0||abs(n%W-v%W)>1)continue
          dist[n]=dist[v]+1;line[tail++]=n
        }
      }
      field={goal:dest,count:blocks.length,dist}
    }
    const a=cell(g.p),m=field.dist
    let best=a
    for(const n of [a-1,a+1,a-W,a+W])if(abs(n%W-a%W)<2&&m[n]>0&&(m[best]<=0||m[n]<m[best]))best=n
    dir.set(origin.x+best%W-W/2+.5-g.p.x,0,origin.z+Math.floor(best/W)-D/2+.5-g.p.z).normalize()
  }
  function stageLight(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=64
    const c=canvas.getContext('2d'),g=c.createRadialGradient(32,32,1,32,32,32)
    g.addColorStop(0,'#fff');g.addColorStop(.24,'#ffffff8a');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
    const tex=new T.CanvasTexture(canvas)
    return new T.Sprite(new T.SpriteMaterial({map:tex,color:0xff9a42,transparent:true,opacity:.59,blending:T.AdditiveBlending,depthWrite:false}))
  }
  const lamp=stageLight()
  let lights=[]
  function reveal(dt){
    for(const d of doors){
      if(!d.mesh)continue
      const p=d.mesh.position
      const near=p.x-hero.x>-.68&&p.z-hero.z>-.66&&distance(p,hero)<3.05
      const unbarred=!locked(d)&&(clear(R.id)||save.seen[d.to]||d.to==='out')
      const opening=unbarred&&distance(p,hero)<2.05
      const scale=opening?.046:near?.26:1
      d.mesh.scale.y+=(scale-d.mesh.scale.y)*(1-Math.exp(-dt*17))
    }
    for(const [i,l] of lights.entries()){
      const s=3.41+.34*sin(clock*7+i)+.17*sin(clock*13)
      l.scale.set(s,s,1)
    }
  }
  let tension=0
  function combat(dt){
    const alive=targets.filter(g=>g.hp)
    const chief=alive.find(g=>g.big)
    boss.hidden=!chief
    if(chief){boss.max=chief.max;boss.value=chief.hp;label.textContent=stats[chief.role][0]+' · '+chief.hp+' / '+chief.max}
    if(R.prop==='ambush'&&alive.length<=1&&!save.flags[R.id+'+']){
      spawn('a',12,-4,4);spawn('s',13,4,4);save.flags[R.id+'+']=true;persist();say('Засада! Подкрепление у входа.')
    }
    if(!targets.some(g=>g.hp)&&!clear(R.id)){
      save.flags[R.id+'!']=true;persist();doorsNow()
      if(R.army)say(R.name+' · Путь свободен')
      const scenes={
        b3:['Ключник','Забирай связку. Пока стучит его корона, никто из нас не выйдет отсюда. На первом этаже ищи кузницу.'],
        c8:['Комендант','Я держал здесь гарнизон, пока он запирал наших родных внизу. Отыщи в библиотеке дневник. Узнай, когда он перестал быть королём.'],
        l3:['Звездочёт','Я предсказывал бури, а он научился их вызывать. Цепи на бастионах держат мост к маршалу. Сбей их обе.'],
        g8:['Черемша','Я вижу две башни. С каждым ударом колоколов волна подходит ближе. Передай, как только наверху станет тихо.']
      }
      if(scenes[R.id])story([scenes[R.id]])
    }
    if(api.peace()){
      for(const g of alive)g.root.visible=false
      if(alive.length)say('Включи врагов в меню паузы для боя',.35)
      return
    }
    for(const g of alive)g.root.visible=true
    const alarm=phase>0||alive.some(g=>distance(g.p,hero)<(g.big?20:9)||g.hit>0)
    if(alarm||alive.some(g=>g.alert))tension=clock+4
    for(const [i,g] of alive.entries()){
      if(g.gearStun){g.wind=0;g.timer=.55;continue}
      const [,,speed,range]=stats[g.role],role=g.role
      const d=distance(g.p,hero),ranged=range>6
      g.timer-=dt;g.hit-=dt;g.wind=max(0,g.wind-dt);g.alert||=alarm
      const dir=hero.clone().sub(g.p);dir.y=0;dir.normalize()
      const guard=role==='g'&&alive.find(a=>'bw'.includes(a.role))
      if(!g.alert)dir.copy(g.home).add(new T.Vector3(2*sin(clock+i),0,1.3*cos(clock*.7))).sub(g.p).normalize()
      else if(guard&&d>3)dir.copy(guard.p).lerp(hero,.36).sub(g.p).normalize()
      g.root.rotation.y=Math.atan2(dir.x,dir.z)
      const sight=!blocked(g.p,hero)
      if(!g.wind&&g.alert&&g.timer<=0&&d<=range&&sight&&abs(g.p.y-hero.y)<1.48){
        attack(g);g.timer=g.wind+(role==='e'&&g.turn%2?.34:ranged?2.16:role==='K'?1.84-phase*.24:1.28)
      }
      const move=!g.wind&&(!g.alert||!sight||d>(ranged?6:1.28)||ranged&&d<3)
      if(move){
        if(!sight)detour(g,dir);else if(role==='a'&&d>3)dir.applyAxisAngle(new T.Vector3(0,1,0),i%2?.86:-.86)
        g.p.addScaledVector(dir,dt*(g.hit>0?-1.5:!g.alert?1:sight&&ranged&&d<3?-speed:speed))
        for(const other of alive)if(g!==other&&distance(g.p,other.p)<1.17)g.p.addScaledVector(g.p.clone().sub(other.p).normalize(),dt*2.7)
        collide(g.p,.45)
        if(R===ground){
          g.p.z=max(Z+24.7,min(Z+31,g.p.z));g.p.x=max(X-23,min(X+23,g.p.x))
        }
        g.p.y=floor(g.p.x,g.p.z)??base
      }
      g.pose(clock*(role==='a'?16:6+speed),move?1:0,g.wind?1.5*sin(PI*g.wind/stats[role][4]):0,false)
      g.root.rotation.z=g.hit>0?.16:g.wind&&'hJ'.includes(role)?-.24:0
      const flourish=sin(PI*g.wind/stats[role][4])
      g.root.rotation.x=flourish*({s:.36,a:.59,w:-.26,W:-.34,b:-.19,g:.21,K:phase===3?-.46:-.28}[role]||.09)
      if(role==='K'||role==='e')g.root.rotation.y+=flourish*(g.turn%2?1:-1)*.92
      if(g.grip)g.grip.rotation.z=.24+flourish*(role==='s'?.95:role==='b'?-.78:.27)
    }
    if(R.prop==='trap'||phase>1){
      trap-=dt
      if(trap<=0){
        trap=phase===3?2.7:4.2
        for(let j=-2;j<=2;j++)hazard(pos(j*2.52,phase?hero.z-origin.z:0),1.27,1+.11*j,null)
      }
    }
    for(let j=warnings.length-1;j>=0;j--){
      const w=warnings[j];w.t-=dt
      if(w.shot){
        const t=max(0,min(1,1-w.t/w.delay*1.6))
        w.shot.position.lerpVectors(w.start,w.mesh.position,t)
        w.shot.position.y+=.74*sin(t*PI)
      }
      if(w.t<.28)w.mesh.material.color.setHex(0xffe994)
      if(w.t<=0||w.source&&!w.source.hp){
        if(w.t<=0&&(!w.source||w.source.hp)&&distance(w.mesh.position,hero)<w.r&&abs(w.mesh.position.y-hero.y)<1.34)hurt()
        discard(w);warnings.splice(j,1)
      }
    }
  }
  let shell,broken=[],entry,focus=null,friend,trophy,shards=[],pillars=[]
  const locked=d=>d.lock&&d.lock.split(' ').find(k=>!save.flags[k])
  const pair=d=>[R.id,d.to].sort().join('-')
  const dustGeo=new T.BufferGeometry(),dots=[]
  for(let i=0;i<120;i++)dots.push(12*sin(i*16.36),4*Math.random(),16*cos(i*24.57))
  dustGeo.setAttribute('position',new T.Float32BufferAttribute(dots,3))
  const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xffe1ae,size:.043,transparent:true,opacity:.66}))
  function hall(){
    for(const s of [-1,1])for(const side of [-1,1]){
      const x=s*7,z=side*6.4
      const shaft=model('pillar',({pole,bud})=>{
        pole(0x80798c,0,2.4,0,.62,4.8,.62)
        for(const y of [.23,.7,4.1,4.66])pole(0xf1ac3e,0,y,0,.84,.27,.84)
        bud(0x4abde0,0,5.25,0,.58,.72,.58)
      })
      shaft.position.copy(pos(x,z));pillars.push(shaft);solid(x,z,1.3,1.3)
    }
    if(save.end)fall()
  }
  function fall(){
    for(const shaft of pillars){
      shaft.visible=false
      for(let i=0;i<8;i++){
        const m=model('shard',({bud})=>bud(0x837283,0,0,0,.42,.49,.35))
        m.position.copy(shaft.position);m.position.x+=1.24*sin(i*5);m.position.z+=.69*cos(i*4)
        m.position.y+=.21+(save.end?0:i*.7);shards.push(m)
      }
    }
  }
  const beam=new T.Mesh(new T.ConeGeometry(1,1,16),new T.MeshBasicMaterial({transparent:true,opacity:.066,color:0xffdf8b,depthWrite:false,blending:T.AdditiveBlending}))
  function atmosphere(){
    dust.position.copy(origin);dust.scale.set(R.w/27,1,R.d/37);stage.add(dust)
    for(const s of [-1,1])for(const j of [-1,1]){
      const light=lamp.clone()
      light.position.copy(pos(s*(R.w/2-.67),j*3.35));light.position.y+=2.08
      stage.add(light);lights.push(light)
    }
    if(R.style==='roof'||R.style==='yard')return
    for(const s of [-1,1]){
      const ray=beam.clone()
      ray.position.copy(pos(s*(R.w/2-2.55),-R.d/2+2.67));ray.position.y+=2.08
      ray.scale.set(1.38,7,1.52);ray.rotation.x=-.83;stage.add(ray)
    }
  }
  function doorsNow(){
    for(const d of doors){
      if(d.stairs)continue
      if(d.mesh)d.mesh.removeFromParent()
      const hidden=d.secret&&locked(d),open=save.opened[pair(d)]
      const key=hidden?'wall':open?'arch':locked(d)?'lock':'door'
      d.mesh=model(key,({box,bud})=>{
        if(hidden){
          for(let i=0;i<4;i++)for(let j=-1;j<=1;j++)box(0x756579,j,i*.8+.39,0,.98,.78,.42)
          return
        }
        if(!open){
          for(let j=-3;j<=3;j++)box(j%2?0x693736:0x864531,j*.34,1.04,0,.32,2.1,.2)
          for(const y of [.36,1.67])box(0x332b40,0,y,0,2.4,.15,.25)
          box(key==='lock'?0xff8447:0x83ffcc,0,1.05,0,.46,.51,.36)
        }
        for(const s of [-1,1])bud(0x85e2dc,s*1.04,.18,0,.085,.19,.085)
      })
      d.mesh.position.copy(pos(d.x,d.z));d.mesh.rotation.y=d.dx?PI/2:0
    }
  }
  // Only a silhouette is built for the adjacent cell. It has no scene,
  // collision bodies, actors or pickups to accidentally reveal.
  function shadows(){
    const plate=model('shadow:'+R.id,({box})=>{
      for(const q of Object.values(rooms)){
        if(q===R||q.level!==R.level)continue
        const x=q.x-R.x,z=q.z-R.z
        const dx=abs(x)-(R.w+q.w)/2,dz=abs(z)-(R.d+q.d)/2
        if(!((dx===0&&dz<0)||(dz===0&&dx<0)))continue
        box(0x161628,x,-.32,z,q.w-.15,.37,q.d-.15)
        for(const side of [-1,1]){
          box(0x3c354e,x,-.02,z+side*(q.d/2-.16),q.w-.25,.38,.28)
          box(0x3c354e,x+side*(q.w/2-.16),-.02,z,.28,.38,q.d-.25)
          box(0x232039,x,-.11,z+side*(q.d/2-.7),q.w-1,.06,.12)
          box(0x232039,x+side*(q.w/2-.7),-.11,z,.12,.06,q.d-1)
        }
      }
    })
    plate.position.copy(origin);plate.castShadow=false
  }
  function reset(){
    api.stop();shell?.geometry.dispose();shell=null;stage.clear()
    for(const g of pool){g.busy=false;g.root.visible=false}
    warnings.forEach(discard);warnings.length=0
    targets=[];props=[];broken=[];blocks=[];doors=[];pending=null
    field=null;lights=[];shards=[];pillars=[];trophy=null;phase=0;focus=null;boss.hidden=btn.hidden=true;trap=3;until=0
    close()
  }
  function victory(){
    phase=0;save.end=true;save.flags['r5!']=true
    const king=targets.find(g=>g.role==='K')
    trophy=model('fallen crown',({pole,cone,bud})=>{
      pole(0xe4a044,0,.24,0,.77,.41,.77)
      for(let n=0;n<10;n++)cone(0xffcf5a,.64*cos(n*PI/5),.64,.64*sin(n*PI/5),.21,.73,.21)
      bud(0x63e9ef,0,.39,.78,.14,.23,.17)
    })
    trophy.position.copy(king.p);trophy.rotation.z=-.49
    focus={p:trophy.position}
    for(const g of targets){g.hp=0;g.root.visible=false;save.dead[g.tag]=true}
    warnings.forEach(discard);warnings.length=0;boss.hidden=true;persist()
    tone(476,true)
    story([['Король Сахур','Когда гаснет последний камертон, я снова слышу его. Это он зовёт меня с моря?'],
      ['Кнопик',save.loot.l7?'Вот его письмо. Он ушёл за теми, кто не успел в шлюпки. А ты топил их корабли.':'Это лоцман. Он ведёт домой корабли, которые ты удерживал в шторме.'],
      ['Медник','Корону я переплавлю. Колокол будет один. Чтобы с моря знали, куда возвращаться.']],()=>{
      api.heal();enter('out','r5')
      focus={p:pos(-1,26)}
      story([
      ['Ракушки · рассвет','Черемша встречает первые лодки. Лоцман выводит караван из Пасти. Из открытых амбаров в Лесной Стан везут хлеб.'],
      ['Черемша','Я оставила у причала два места. Одно для тебя, другое для того, кого мы найдём в следующем плавании.'],
      ['KNOPIK GO 2  ·  Финал','Шторм стих. Крепость открыта для исследования. Найдено реликвий '+Object.keys(save.loot).length+' из 5.']],
      ()=>{focus=null})
    })
  }
  function march(){
    for(const [i,role] of [...R.army].entries()){
      if(R===ground)spawn(role,i,[-8,-3.6,6][i],25.3)
      else spawn(role,i,R.style==='stairs'?-3:i===0?0:i%2?-3:3,role==='K'?-8:R.style==='stairs'?-.42:-4+i*.62)
    }
    if(R.prop==='ambush'&&save.flags[R.id+'+']){spawn('a',12,-4,4);spawn('s',13,4,4)}
    if(R.id==='r5'&&!save.end){
      phase=1;focus=targets[0]
      story([['Тронный зал','Под сводом качается расплавленный колокол. Каждый удар отзывается рокотом прибоя.'],
        ['Король Сахур','Скажи мне, маленький капитан, сколько кораблей забрало море, пока вы искали меня?'],
        ['Кнопик','Я видел твои приказы. Ты гасил маяки и гнал суда на скалы.'],
        ['Король Сахур','Я хотел отдать морю всё, что у меня было. Взамен одного мальчика.'],
        ['Кнопик','Ты отдавал чужое. Сегодня мы разорвём сделку.'],
        ['Черемша · по рации','Когда круг пожелтеет, уходи перекатом! Медник, бей в колокол!']],()=>{focus=null})
    }
  }
  function supply(){
    const id=R.id,kind=R.prop
    if(!save.used[id]&&(rewards[kind]||kind.startsWith('p'))){
      const o=item(id,2.6,-2.36,kind,rewards[kind]||'Настроить',()=>collect(o))
      o.block=solid(2.6,-2.36,1,.75)
    }
    if(id==='r5'||R.style==='roof')return
    const barrel=id+'-cask'
    if(save.used[barrel])return
    const o=item(barrel,-4,2,'barrel','Разбить бочку',smash)
    function smash(){
      if(!o.hp)return false
      o.hp=0;remove(o);tone(116,true)
      if(R.army&&Number(R.id.slice(1))%3===0){save.potions++;say('Зелье · +1')}else{api.coin();say('Дублон · +1')}
      persist();return true
    }
    Object.assign(o,{wild:true,hp:1,radius:.58,damage:smash,block:solid(-4,2,.75,.75)});broken.push(o)
  }
  function enter(id,from,restore){
    const previous=inside()
    reset();R=id==='out'?ground:rooms[id]
    origin.set(X+R.x,base+5.5*R.level,Z+R.z)
    exterior.visible=R===ground
    document.body.toggleAttribute('data-chamber',!!inside())
    if(inside()){
      if(!previous)wasFixed=api.fixed()
      if(!save.seen[id]&&(!rooms[from]||rooms[from].level!==R.level))say('Глава '+(R.level+3)+' · '+chapters[R.level+2],4)
      doors=R.doors.map(d=>({...d,z:d.stairs?d.z*min(1,R.d/18):d.z}))
      if(id==='b8')doors.push({x:0,z:R.d/2-.68,dx:0,dz:1,to:'out'})
      shadows()
      const sx=Math.min(1,R.w/14),sz=Math.min(1,R.d/18)
      const template={...R,w:R.w/sx,d:R.d/sz}
      const scaled=doors.map(d=>({...d,x:d.x/sx,z:d.z/sz}))
      shell=design.room(template,(x,z,w,d)=>solid(x*sx,z*sz,w*sx,d*sz),scaled)
      shell.scale.set(sx,1,sz)
      shell.position.copy(origin);shell.receiveShadow=shell.castShadow=true;stage.add(shell)
      doorsNow();atmosphere();if(id==='r5')hall();supply()
      const d=doors.find(d=>d.to===from)
      entry=restore||(!d?pos(0,6):d.stairs?pos(0,-d.z):pos(d.x-d.dx*2.35,d.z-d.dz*2.35))
      collide(entry);entry.y=floor(entry.x,entry.z)
      api.travel(entry,true);save.layout=2;save.seen[id]=true;save.last=id;save.entry=entry.toArray()
      march()
    }else{
      if(from)api.travel(pos(from==='r5'?0:-15,26.5),from==='r5'||wasFixed)
      march()
      if(save.end){
        friend??=globalThis.createCheremsha(T)
        friend.position.copy(pos(-2.44,25.9));friend.rotation.y=.96;stage.add(friend)
        for(const s of [-1,1]){
          const o=item('friend'+s,4*s,26,'friend',s<0?'Лоцман':'Медник',()=>story([[o.title,s<0?'Первые три судна прошли Пасть без огней. Шторм больше не вернётся.':'Слышишь? Это колокол гавани. В нём больше нет голоса короны.']]))
        }
      }
      if(!save.flags.watch){
        const fire=item('watch',30.54,10,'torch','Осмотреть дозорный огонь',()=>{
          remove(fire);save.flags.watch=true;persist()
          story([['Угли на ветру','Под жаровней нашёлся тюремный жетон с вырезанным трезубцем. Такой же знак ты видел на колесе телеги у ворот.']])
        })
      }
      if(!save.flags.cart){
        const o=item('cart',13.5,26.4,'lever','Снять цепь',()=>{
          if(!save.flags.watch){say('Ищи жетон у огня за правой башней');return}
          remove(o);save.flags.cart=true;persist()
          story([['Тайный ход','За телегой нашлась лебёдка. На западном конце стены из водостока хлынула вода. Теперь туда можно пролезть.']])
        })
      }
    }
    if(from){tone(143,true);transition=.35;shade.style.opacity=1}
    persist()
  }
  const wishes=[
    'Подойди к воротам у красного знамени',
    'Настрой цистерну и освободи двух пленников',
    'Сними засов в погребе. Захвати казармы и плац',
    'Найди дневник и тайный ход в обсерватории',
    'Опусти обе цепи и пройди галерею предков',
    'Останови оба колокола у покоев и сокровищницы'
  ]
  function hint(){
    const f=save.flags
    if(save.end)return 'Море свободно · исследуй тайники'
    if(R===ground)return !save.started?wishes[0]:!clear('out')?'Одолей дозор у ворот':!f.watch?'Обойди правую башню. Найди огонь дозора':!f.cart?'Осмотри телегу справа от ворот':'Войди в водосток слева от ворот'
    if(phase)return ['','I · Отступай после удара','II · Берегись рун на полу','III · Уходи из колец'][phase]
    if(R.army&&!clear(R.id))return 'Осталось врагов · '+targets.filter(g=>g.hp).length
    if(props.some(o=>o.kind!=='barrel'&&!save.used[o.id]))return 'Осмотри находку справа от центра'
    if(R.level<0&&f.b1&&!f.b4)return 'Камера лоцмана к западу от караула'
    if(R.level<0&&f.b4&&!f.b6)return 'Освободи медника к востоку от караула'
    if(R.level<0&&f.b4&&f.b6)return 'Через коллектор к Ключнику'
    if(R.level===0&&f.c2)return f.c9?'Захвати плац и обе казармы. На запад!':'Ключ в оружейной на юге'
    if(R.level===1&&f.l4)return 'Найди чертежи в архиве за библиотекой'
    if(R.level===2&&f.g9)return 'За маршалом · лестница короны'
    if(R.level===3&&f.r0&&f.r3)return 'Через зимний сад к трону'
    return wishes[R.level+2]
  }
  function interact(){
    pending=null;let nearest=Infinity
    function offer(p,title,fn,r=2.28){
      const d=distance(hero,p)
      if(d>r||d>=nearest)return
      nearest=d;pending=fn;btn.textContent=title
    }
    if(R===ground){
      if(!save.started)offer(pos(0,25),'Начать главу',()=>{
        save.started=true;persist()
        story([['Черемша','Каждый удар колокола поднимает морское дно. Вспомни риф под «Ласточкой». Наших лоцмана и медника держат здесь.'],
          ['Кнопик','Уберу дозор. Цепь у телеги тянется прямо в стену. Может, за ней есть ход?']])
      },5.2)
      if(save.flags.cart)offer(pos(-15,24.4),'В водосток',()=>enter('b8','out'),3)
      if(save.last)offer(pos(0,25),save.end?'Вернуться в замок':'К контрольной точке',()=>enter(save.last,'out',save.layout===2?new T.Vector3().fromArray(save.entry):null),4)
    }
    for(const o of props)if(!save.used[o.id]&&(R!==ground||save.started)){
      offer(o.p,o.title,()=>o.kind==='barrel'||clear(R.id)?o.fn():say('Сначала обезвредь стражу'))
    }
    for(const d of doors){
      const key=locked(d)
      if(key&&d.secret)continue
      const p=pos(d.x,d.z)
      const inDoor=d.stairs?distance(hero,p)<.85:
        abs((hero.x-p.x)*d.dz+(hero.z-p.z)*d.dx)<.98&&
        (hero.x-p.x)*d.dx+(hero.z-p.z)*d.dz>-.36
      if(!inDoor||dialog)continue
      if(key){say('Нужно · '+rooms[key.replace('!','')].name,.85);continue}
      if(!clear(R.id)&&!save.seen[d.to]&&d.to!=='out'){say('Сначала одолей стражу',.85);continue}
      save.opened[pair(d)]=true
      enter(d.to,R.id)
      return
    }
    btn.hidden=!pending||!!dialog||transition>0
  }
  function idle(dt){
    if(R!==ground||active)return
    clock+=dt
    for(const [i,g] of targets.entries()){
      if(!g.hp)continue
      g.root.visible=!api.peace()
      const a=clock*.56+i*2.08,home=g.home.clone()
      home.x+=sin(a)*2.12;home.z+=cos(a)*.69
      const v=home.sub(g.p);v.y=0
      if(v.length()>.015){
        g.root.rotation.y=Math.atan2(v.x,v.z)
        g.p.add(v.clampLength(0,dt*1.95))
      }
      g.pose(clock*7,.7,0,false)
    }
  }
  function tick(p,dt,walking){
    hero=p
    const near=walking&&(inside()||abs(p.x-X)<35&&abs(p.z-Z)<34)
    if(!near){
      if(active){
        if(inside())enter('out')
        active=false;tension=0;ui.hidden=true;exterior.visible=true;pending=null;transition=0
        warnings.forEach(discard);warnings.length=0;close()
        for(const g of targets){g.alert=false;g.wind=0;g.timer=1}
        document.body.removeAttribute('data-keep');document.body.removeAttribute('data-chamber')
      }
      idle(dt)
      return
    }
    if(!active){
      ui.hidden=false;active=true;document.body.setAttribute('data-keep','')
      if(!R)enter('out')
      if(!inside()&&abs(p.x-X)<28&&abs(p.z-Z)<24)api.travel(pos(0,27),api.fixed())
      collide(hero)
    }
    clock+=dt
    if(trophy)trophy.rotation.y+=dt*.42
    for(const m of shards)if(m.position.y>origin.y+.21){
      m.position.y=max(origin.y+.21,m.position.y-7*dt);m.rotation.x+=dt*6
    }
    if(R===ground&&friend&&save.end)friend.position.y=base+.025*sin(clock*3)
    transition=max(0,transition-dt);shade.style.opacity=transition/.35
    shake=max(0,shake-dt)
    const n=R===ground?0:R.level+2
    label.textContent=(save.end?'✦ ':n+1+' · ')+(R===ground?chapters[0]:R.name)
    if(!dialog&&transition===0){
      combat(dt)
      if(inside()){
        reveal(dt);dust.position.y=origin.y+.32*sin(clock);dust.rotation.y=.048*sin(.41*clock)

      }
      interact()
    }
    task.textContent=clock<until?tip:hint()
    $('#keepAid').textContent='✚ '+save.potions
  }
  // Search the unlocked graph, never highlighting inhabitants beyond a door.
  function signal(){
    if(!R||dialog)return null
    const f=save.flags
    const hints=props.filter(o=>!save.used[o.id]&&o.kind!=='barrel').map(o=>o.p)
    const enemies=EagleSight.active?targets.filter(g=>g.hp&&g.root.visible).map(g=>g.p):[]
    let target=null,route=[]
    if(R===ground){
      if(!save.started||!clear('out'))target=pos(0,25)
      else if(!target&&!save.end)target=!f.watch?pos(30.54,10):!f.cart?pos(13.5,26.4):pos(-15,24.4)
      if(target){
        const x=hero.x-X,z=hero.z-Z
        route=[hero]
        const s=x<0?-1:1
        if(z< -27)route.push(pos(31*s,-30))
        if(z<24||target.z<Z+24){
          if(z<24)route.push(pos(s*31,27))
          if(target.z<Z+24)route.push(pos(31,27))
        }
        route.push(target)
      }
    }else{
      const gates=doors.filter(d=>!locked(d))
      if(!target)target=hints[0]
      if(!target&&!save.end){
        const goals=['b1','b4','b6','b3!','c2','c0!','c5!','c7!','c9','c8!','l1','l0','l4','l2','l3!','g0','g7','g5!','g9','g8!','r0','r3','r5!']
        const want=goals.find(k=>!f[k])?.replace('!','')
        const seen=new Set([R.id]),queue=gates.map(d=>[d,d])
        for(let i=0;i<queue.length;i++){
          const [door,first]=queue[i],next=rooms[door.to]
          if(!next||seen.has(next.id))continue
          if(next.id===want){target=pos(first.x,first.z);break}
          seen.add(next.id)
          for(const d of next.doors)if(!locked(d))queue.push([d,first])
        }
      }
      for(const d of gates)if(d.secret||d.stairs)hints.push(pos(d.x,d.z))
      if(target&&EagleSight.active){
        // Reuse the same obstacle field the sentries use for chasing.
        const cursor={p:target.clone()},dir=new T.Vector3()
        route.push(target)
        for(let i=0;i<56&&distance(hero,cursor.p)>1.3&&blocked(cursor.p,hero);i++){
          detour(cursor,dir)
          if(!dir.lengthSq())break
          cursor.p.addScaledVector(dir,.72)
          if(route.length>2&&distance(cursor.p,route.at(-2))<.32)break
          route.push(cursor.p.clone())
        }
        route.push(hero);route.reverse()
      }
    }
    return {target,hints,route,enemies}
  }
  return {stage,tick,signal,prepare:()=>enter('out'),idle,floor,blocked,collide,damage,struck,map,
    restore(id,data,p){
      save=Object.assign(blank(),data||{});persist()
      hero=p
      if(rooms[id])enter(id,null,save.layout===2?p.clone():null);else enter('out')
    },
    revive(){
      save.attempts++;persist()
      warnings.forEach(discard);warnings.length=0
      for(const g of targets)if(g.hp){g.p.copy(g.home);collide(g.p);g.timer=2;g.wind=0;g.alert=false}
      say('Контрольная точка · '+R.name)
    },
    get targets(){return targets.concat(broken)},get inside(){return !!inside()},get active(){return active},
    get roomId(){return active?R?.id:null},get name(){return active?R?.name:null},get data(){return save},
    get fighting(){return phase>0||clock<tension},get phase(){return phase},get frozen(){return dialog||transition>0},
    get focus(){return focus?.p},get shake(){return shake}}
}
