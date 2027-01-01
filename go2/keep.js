// Two authored non-boss encounters offer a stealth alternative. The alarm is
// physical and accessible only under native smoke cover; no rewards for skipped kills.
function keepDiversion(save,id,targets,concealed){
  if(!['c5','g5'].includes(id)||!concealed||save.flags[id+'!'])return false;
  save.flags[id+'!']=save.flags[id+'+']=save.flags[id+'-diverted']=true;
  // Mark the room and its possible reinforcements resolved, including a save
  // made before the ambush trigger. The same guard cannot spawn next visit.
  for(const g of targets){g.hp=0;g.root.visible=false;save.dead[g.tag]=true}
  for(const i of [12,13])save.dead[id+'.'+i]=true;
  return true;
}
function createKeep(T,scene,art,api){
  const {rooms,remapV2}=keepPlan(),design=keepArt(T,art)
  const {hypot,sin,cos,PI,abs,max,min}=Math,X=api.x,Z=api.z,base=53
  const key='go2.keep.1',blank=()=>({seen:{},dead:{},used:{},opened:{},loot:{},flags:{},potions:3,attempts:0})
  let save=blank()
  try{Object.assign(save,JSON.parse(localStorage.getItem(key))||{})}catch{}
  const persist=()=>{try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
  const perimeter=keepPerimeter(X,Z)
  const exterior=design.outside(),stage=new T.Group()
  exterior.position.set(X,base,Z);exterior.castShadow=true;scene.add(exterior,stage)
  // Test the actual exterior masonry only when a low photo ray can reach it.
  // Three offset rays keep the perspective near plane on the player side of a wall.
  let photoRay,photoDir,photoSide,photoFrom;
  function trimPhotoWall(anchor,eye){
    if(!exterior.visible||Math.abs(anchor.x-X)>55||Math.abs(anchor.z-Z)>58)return;
    if(!photoRay){photoRay=new T.Raycaster();photoDir=new T.Vector3();photoSide=new T.Vector3();photoFrom=new T.Vector3()}
    const length=photoDir.subVectors(eye,anchor).length();if(length<.1)return;
    photoDir.multiplyScalar(1/length);
    photoSide.set(photoDir.z,0,-photoDir.x).normalize().multiplyScalar(.09);
    let reach=length;exterior.updateWorldMatrix(true,true);
    for(const offset of [0,-1,1]){
      photoFrom.copy(anchor).addScaledVector(photoSide,offset);photoRay.set(photoFrom,photoDir);photoRay.near=.04;photoRay.far=reach+.14;
      const hit=photoRay.intersectObject(exterior,true)[0];if(hit)reach=Math.min(reach,Math.max(.05,hit.distance-.14));
    }
    if(reach<length)eye.copy(anchor).addScaledVector(photoDir,reach);
  }
  const ui=document.createElement('div')
  ui.id='citadel';ui.hidden=true
  ui.innerHTML='<header><b></b><small></small><progress hidden></progress></header><button id="keepAct" hidden></button><section hidden></section>'
  document.getElementById('southBeachHud').append(ui)
  const $=s=>ui.querySelector(s),label=$('b'),task=$('small'),boss=$('progress'),btn=$('#keepAct'),popup=$('section')
  const chapters=['У стены','Те, кто слышит море','Под чужим знаменем','Письма из глубины','Последняя присяга','Сердце шторма']
  const ground={name:'Южный барбакан',id:'out',level:0,army:'msg',doors:[],x:0,z:0,w:64,d:64}
  let R=null,origin=new T.Vector3(),hero,targets=[],props=[],blocks=[],doors=[],pending,dialog,clock=0,until=0,tip='',phase=0,trap=0,shake=0,wasFixed=false,active=false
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
      osc.connect(gain).connect(globalThis.KordaMix?.channel(ctx,Campaign.master(ctx),"sfx")??Campaign.master(ctx));osc.start(start);osc.stop(start+.4)
    }
  }
  function panel(title,body,actions){
    popup.replaceChildren();popup.hidden=false
    const head=document.createElement('h2');head.textContent=title;popup.append(head)
    const p=document.createElement('p');p.textContent=body;popup.append(p)
    for(const [text,fn] of actions){
      const b=document.createElement('button');b.textContent=text;b.onclick=fn;popup.append(b)
    }
    popup.querySelector("button")?.focus({preventScroll:true})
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
    const here=inside()&&R.level===level?R:null
    const through=new Set(here?here.doors.filter(d=>!d.stairs&&!(d.secret&&locked(d))).map(d=>d.to):[])
    const cells=Object.values(rooms).filter(r=>r.level===level&&(save.seen[r.id]||through.has(r.id)))
    const nav=[]
    if(level> -1)nav.push(['↓ Этаж',()=>map(level-1)])
    if(level<3)nav.push(['Этаж ↑',()=>map(level+1)])
    if(inside()&&clear(R.id))nav.push(['К воротам',()=>enter('out',R.id)])
    nav.push(['Вернуться',close])
    panel(floor,(here?here.name+' · ':'')+hint(),nav)
    if(!cells.length)return
    const grid=document.createElement('div');grid.className='keepGrid'
    grid.setAttribute('aria-label','План замка')
    for(const r of cells){
      const recorded=!!save.flags[r.id]&&!!r.text,visited=!!save.seen[r.id]
      const cell=document.createElement(recorded?'button':'span')
      const i=+r.id.slice(1)
      cell.style.gridColumn=r.id==='r5'?'2 / 4':String(i%4+1)
      cell.style.gridRow=r.id==='r5'?'1 / 3':String(1+Math.floor(i/4))
      cell.textContent=r.name
      const tag=document.createElement('small')
      tag.textContent=r===here?'Вы здесь':!visited?'За дверью':clear(r.id)?'Зачищено':'Не зачищено'
      if(r===here){cell.classList.add('here');cell.setAttribute('aria-current','location')}
      else if(!visited)cell.classList.add('adjacent')
      if(recorded){
        tag.textContent+=' · запись';cell.type='button';cell.classList.add('noted')
        cell.onclick=()=>story([[r.name,r.text]],()=>map(level))
      }
      for(const d of r.doors)if(save.seen[d.to]&&save.opened[[r.id,d.to].sort().join('-')]){
        if(d.stairs)tag.textContent+=d.stairs>0?' ↑':' ↓'
        else cell.style['border'+(d.dx>0?'Right':d.dx<0?'Left':d.dz<0?'Top':'Bottom')]='2px solid #8ad2bf'
      }
      cell.append(tag);grid.append(cell)
    }
    popup.insertBefore(grid,popup.querySelector('button'))
  }
  const med=api.med
  function equipMed(){
    if(save.potions>0){
      med.give(save.potions)
      save.potions=0;persist()
    }
    med.refresh()
  }
  const canAct=()=>active&&!api.paused()
  btn.onclick=()=>{if(canAct()&&!dialog){const action=pending;pending=null;btn.hidden=true;action?.()}}
  addEventListener('keydown',e=>{
    if(!canAct()||e.ctrlKey||e.altKey||e.metaKey)return
    if(dialog){
      const buttons=[...popup.querySelectorAll('button')]
      e.stopImmediatePropagation()
      e.preventDefault()
      if(e.code==='Tab'){
        const index=buttons.indexOf(document.activeElement)
        buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus()
        return
      }
      if(e.repeat)return
      if(e.code==='Escape'&&buttons.length>1)close()
      else if(['KeyE','Enter','Space'].includes(e.code)){
        const active=buttons.includes(document.activeElement)?document.activeElement:buttons[0]
        active?.click()
      }
      return
    }else if(e.repeat)return
    else if(e.code==='KeyE'){if(typeof FieldStealth!=='undefined'&&(FieldStealth.isCarrying()||btn.hidden)&&FieldStealth.request()){}else btn.click()}
    else if(e.code==='KeyH')med.button.click()
    else if(e.code==='KeyM')map()
    else return
    e.preventDefault();e.stopImmediatePropagation()
  },true)
  const cache=new Map()
  function model(key,draw,parent=stage){
    if(!cache.has(key))cache.set(key,art(draw,key))
    const m=cache.get(key).clone();m.castShadow=!!parent;parent?.add(m);return m
  }
  function solid(x,z,w,d){
    const block={x:origin.x+x,z:origin.z+z,w:w/2,d:d/2}
    blocks.push(block);return block
  }
  function collide(p,r=.32,allowDoor=p===hero){
    if(!R||R===ground)return perimeter.push(p,r)
    const ox=origin.x,oz=origin.z,x=p.x-ox,z=p.z-oz,w=R.w/2-r-.25,d=R.d/2-r-.25
    let west=-w,east=w,north=-d,south=d
    const openings=[]
    // Only the player can put a foot through a real, unlocked shared opening.
    // Guards, pickups and restored checkpoints belong to a single room.
    if(allowDoor)for(const gate of doors){
      if(gate.stairs||gate.to==='out'||locked(gate)||!clear(R.id)&&!save.seen[gate.to])continue
      const side=gate.dx?z-gate.z:x-gate.x
      // Include a nearby jamb in the projection search for one full movement
      // substep, without enlarging the actual clear aperture (.96 below).
      if(abs(side)>1.24)continue
      openings.push(gate)
      if(gate.dx>0)east=R.w/2+.92
      else if(gate.dx<0)west=-R.w/2-.92
      else if(gate.dz>0)south=R.d/2+.92
      else if(gate.dz<0)north=-R.d/2-.92
    }
    // Project once into the legal rectangle/doorway. The fast path covers
    // normal walking. If a box overlaps it, solve the union of obstacles,
    // rather than pushing through each box (which also pushed through walls).
    const wantX=ox+max(west,min(east,x)),wantZ=oz+max(north,min(south,z))
    const eps=1e-7
    function free(px,pz){
      const tx=px-ox,tz=pz-oz
      if(tx<west-eps||tx>east+eps||tz<north-eps||tz>south+eps)return false
      if((abs(tx)>w+eps||abs(tz)>d+eps)&&!openings.some(g=>
        g.dx?tx*g.dx>=w-eps&&abs(tz-g.z)<=.96+eps:
          tz*g.dz>=d-eps&&abs(tx-g.x)<=.96+eps))return false
      return !blocks.some(b=>abs(px-b.x)<b.w+r-eps&&abs(pz-b.z)<b.d+r-eps)
    }
    if(free(wantX,wantZ)){p.x=wantX;p.z=wantZ;return}
    // An axis-aligned polygon's closest point is at a face or at a
    // pair of intersecting faces. Enumerate those coordinates, nearest first.
    // A previous legal walking position is always within the current substep,
    // so this cannot toss the player across a room at an obstacle corner.
    const xs=[wantX,ox-w,ox+w,ox+west,ox+east],zs=[wantZ,oz-d,oz+d,oz+north,oz+south]
    for(const g of openings){
      if(g.dx)zs.push(oz+g.z-.96,oz+g.z+.96)
      else xs.push(ox+g.x-.96,ox+g.x+.96)
    }
    for(const b of blocks){xs.push(b.x-b.w-r,b.x+b.w+r);zs.push(b.z-b.d-r,b.z+b.d+r)}
    xs.sort((a,b)=>abs(a-wantX)-abs(b-wantX));zs.sort((a,b)=>abs(a-wantZ)-abs(b-wantZ))
    let best=Infinity,bx=wantX,bz=wantZ
    for(const px of xs){
      const dx2=(px-wantX)**2
      if(dx2>=best)break
      if(px<ox+west-eps||px>ox+east+eps)continue
      for(const pz of zs){
        const dist=dx2+(pz-wantZ)**2
        if(dist>=best)break
        if(free(px,pz)){best=dist;bx=px;bz=pz;break}
      }
    }
    p.x=bx;p.z=bz
  }
  // Exact segment interception for weapons. A sampled boolean ray could miss
  // thin furniture between frames, stop at the very first point of a shot,
  // or travel out of the active cell into the passive neighbour scenery.
  // The target's own collider is ignored *only* for aim, melee and explosion
  // probes; projectile rays use the existing barrel hit-sphere instead of
  // the wider walking collider, avoiding false hits on its empty corners.
  function trace(a,b,target,projectile=false){
    if(!inside())return perimeter.trace(a,b)
    const dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz)
    if(span<1e-7)return 1
    const w=R.w/2-.02,d=R.d/2-.02,x=a.x-origin.x,z=a.z-origin.z
    if(abs(x)>w+.06||abs(z)>d+.06)return 0
    let hit=1
    if(dx>0&&x+dx>w)hit=min(hit,(w-x)/dx)
    if(dx<0&&x+dx< -w)hit=min(hit,(-w-x)/dx)
    if(dz>0&&z+dz>d)hit=min(hit,(d-z)/dz)
    if(dz<0&&z+dz< -d)hit=min(hit,(-d-z)/dz)
    const ignore=target?.block
    for(const obj of blocks){
      if(obj===ignore||projectile&&broken.some(o=>o.hp&&o.block===obj))continue
      let enter=0,exit=hit
      const px=a.x-obj.x,pz=a.z-obj.z
      if(abs(dx)<1e-7){if(abs(px)>=obj.w)continue}
      else{
        const l=(-obj.w-px)/dx,r=(obj.w-px)/dx
        enter=max(enter,min(l,r));exit=min(exit,max(l,r))
      }
      if(abs(dz)<1e-7){if(abs(pz)>=obj.d)continue}
      else{
        const l=(-obj.d-pz)/dz,r=(obj.d-pz)/dz
        enter=max(enter,min(l,r));exit=min(exit,max(l,r))
      }
      if(enter<exit&&exit>1e-7)hit=enter
    }
    return hit<1?max(0,hit-.012/span):1
  }
  function blocked(a,b){
    if(R===ground)return perimeter.trace(a,b)<1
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
    return origin.y+stairs.stairs*max(0,min(5.5,(3.5-(z-origin.z)/sz*stairs.stairs)*.6875))
  }
  function itemModel(kind,parent=stage){
    return model('prop:'+kind,({box,rod,pole,bud,cone})=>{
      const gold=0xffbf50,oak=0x8e452a,dark=0x312741
      if(kind==='torch'){
        pole(oak,0,1.28,0,.134,2.56,.134)
        for(let i=0;i<6;i++)cone(i%2?gold:0xdf551e,.24*cos(i),2.75,.24*sin(i),.22,.74+.42*sin(i),.22)
      }else if(kind==='free'||kind==='friend'){
        bud(0xc7834e,0,.53,0,.41,.58,.35);bud(0xffda93,0,1.14,0,.49,.43,.43)
        for(const s of [-1,1]){cone(0xd38c46,s*.28,1.55,0,.19,.57,.19);bud(dark,s*.18,1.23,.39,.048,.067,.05)}
        box(0x579a93,0,.84,0,.88,.16,.68)
        if(kind==='free')for(let i=-2;i<=2;i++)pole(dark,i*.33,1,.59,.041,2,.041)
      }else if(kind==='cartridges'){
        for(let i=-1;i<=1;i++)pole(gold,i*.14,.25,0,.064,.43,.064)
        box(0x557752,0,.22,0,.46,.13,.17)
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
    },parent)
  }
  function item(id,x,z,kind,title,fn){
    const p=pos(x,z),group=itemModel(kind)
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
  const freedActors=new Map()
  function captive(){
    const o=props.find(item=>item.kind==='free')
    if(!o)return
    const pilot=R.id==='b4'
    o.group.visible=false
    const cage=o.group=model('prison-frame',({box,pole})=>{
      const iron=0x34304a
      for(const sign of [-1,1]){
        for(let j=0;j<4;j++)pole(iron,sign*.71,1,.54-j*.37,.05,2,.05)
        for(const y of [.11,1.93])box(0x926043,sign*.71,y,0,.13,.14,1.31)
      }
      box(iron,0,2,0,1.58,.15,1.39)
      box(0x995232,0,.19,-.43,1.34,.32,.28)
    })
    cage.position.copy(o.p)
    const gate=model('cell-bars',({box,pole})=>{
      for(let j=-2;j<=2;j++)pole(0x514561,j*.29,.94,0,.044,1.9,.044)
      box(0x422c39,0,.86,0,1.38,.13,.12)
      box(0xffc149,0,.86,.08,.23,.27,.12)
      box(0x432440,0,.84,.16,.053,.11,.03)
    })
    gate.position.copy(o.p);gate.position.z+=.61
    const role=pilot?'pilot':'smith'
    if(!freedActors.has(role))freedActors.set(role,islandCharacter(art,role))
    const actor=freedActors.get(role)
    actor.rotation.y=0;actor.visible=true
    actor.position.copy(o.p);stage.add(actor)
    o.actor=actor
    const who=pilot?'Лоцман':'Медник'
    o.title=pilot?'Открыть камеру лоцмана':'Снять кандалы медника'
    function release(){
      close()
      const start=o.p.clone()
      const lines=pilot?[[.6,'Лоцман · Ты пришёл! Как пройти мимо дозора?'],[3.2,'Кнопик · На юг через склад, затем направо к стоку. Черемша ждёт внизу.']]:
        [[.6,'Медник · Я знаю, как остановить корону. Надо заглушить оба колокола.'],[3.2,'Кнопик · Я доберусь до них. Иди за лоцманом, он выведет тебя.']]
      tone(218,true)
      api.film('СВОБОДА  ·  '+who.toUpperCase(),lines,(cam,t,ease)=>{
        const lift=ease(.24,1.83),out=ease(1.7,3.8),walk=ease(3.2,6.45),dir=pilot?1:-1
        gate.position.y=start.y+2.06*lift
        actor.position.copy(start);actor.position.z+=1.65*out+.67*walk
        actor.position.x+=dir*3.1*walk
        actor.rotation.y=dir*1.35*walk
        actor.position.y+=.064*Math.abs(sin(t*8))*out
        actor.pose(t,out)
        const focus=actor.position.clone();focus.y+=1
        cam.position.copy(focus).add(new T.Vector3(-1.6*dir+dir*walk*2,1.57+walk,4.2))
        cam.lookAt(focus)
      },()=>{
        gate.visible=actor.visible=false
        remove(o);save.flags[R.id]=true;persist();doorsNow()
        globalThis.StoryJournal?.record({id:'castle-'+R.id,title:who+' на свободе',text:R.text,type:'clue'})
        med.give(1)
        say(who+' на свободе · '+(Number(!!save.flags.b4)+Number(!!save.flags.b6))+'/2 · +1 шприц',4)
      })
    }
    o.fn=()=>{
      if(!save.flags.b1)return say('Спусти воду в цистерне и забери ключ',3)
      if(pilot){
        panel('Лоцман','За восточной дверью караул. Дальше мне куда?',[['К складу на юге, потом в канализацию',release],
          ['К северной лестнице',()=>{close();say('На лестнице Ключник. Нужен безопасный путь обратно.',4)}],['Отойти',close]])
      }else{
        let turn=0
        function latch(){
          function lift(i){
            if(i!==[1,0,1][turn]){turn=0;tone(79,true)}
            else if(++turn===3){release();return}
            else tone(307+turn*81)
            latch()
          }
          panel('Медник','Цепь под натяжением. Приподними скобу, вынь штифт, снова приподними скобу.  '+turn+'/3',
            [['Вынуть штифт',()=>lift(0)],['Поднять скобу',()=>lift(1)],['Отойти',close]])
        }
        latch()
      }
    }
  }
  function collect(o){
    const kind=o.kind,finish=()=>{
      remove(o);save.flags[R.id]=true
      if(kind==='chest'||kind==='food'||kind==='tap'){med.give(2);api.heal()}
      if(kind==='chest')api.lootChest?.()
      if(kind==='relic'||kind==='chest')for(let i=0;i<5;i++)api.coin()
      if(kind==='relic')save.loot[R.id]=R.text
      if(kind==='anvil')med.give(2)
      persist();tone(621);doorsNow()
      if(R.text)globalThis.StoryJournal?.record({id:'castle-'+R.id,title:R.name,text:R.text,type:kind==='note'||kind==='relic'?'clue':'event'})
      if(R.text)story([[R.name,R.text]])
      else say('Два шприца · пять дублонов')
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
    m:['Дружинник',4,5.25,1.88,.27,146],g:['Щитоносец',7,4.1,2.1,.35,102],
    s:['Копейщик',5,5,3.35,.4,176],b:['Лучник',4,4.7,21,.46,433],
    h:['Молотобоец',10,3.8,2.81,.59,78],w:['Заклинатель',6,3.7,16,.59,580],
    a:['Тень',4,7.3,2.15,.27,305],e:['Гвардеец',10,5.7,2.6,.32,128],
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
      g=api.enemy(role);g.role=role;g.keep=true
      g.root.add(design.gear(role,false))
      if(g.grip){g.grip.clear();g.grip.add(design.gear(role,true))}
      g.root.scale.setScalar(role==='K'?1.91:big?1.39:role==='h'?1.19:1)
      g.p=g.root.position;pool.push(g)
    }
    const health=stats[role][1]
    Object.assign(g,{tag,tactic:null,hp:health,max:health,combatMaxHP:health,silentKill:false,hit:0,timer:1+targets.length*.53,swing:0,wind:0,busy:true,alert:false,turn:0,home:pos(x,z),big})
    // A guard spawned inside furniture would repeatedly patrol back into it.
    g.p.copy(g.home);collide(g.p,.45,false);g.p.y=floor(g.p.x,g.p.z)??base;g.home.copy(g.p)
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
    if(g.role==='g'&&!g.gearStun&&!g.wind&&g.timer<.7&&distance(g.p,hero)>1.4){tone(790);say('Щит! Бей во время замаха',1.2);return 0}
    const power=n+(save.flags.c4?1:0)
    return g.role==='K'?max(0,min(power,g.hp-(phase===1?48:phase===2?24:0))):power
  }
  function struck(g){
    if(!g.keep)return
    if(!g.hp){
      g.root.visible=false;save.dead[g.tag]=true;if(g.role!=='K')persist()
      if(g.role==='K')victory()
    }else if(g.role==='K'){
      save.bossHP=g.hp
      if(g.hp<=72-phase*24&&phase<3){
        phase++;shake=.38;tone(53,true)
        if(phase===2){say('II · Гвардия прилива',4);summonGuards()}
        else{say('III · Разлом короны',4);brokenHall(false)}
      }
      persist()
    }
  }
  function attack(g){
    const role=g.role,king=role==='K',range=stats[role][3]
    const magic='wW'.includes(role)
    const at=magic||role==='b'||role==='a'||role==='s'?hero:g.p
    const pace=g.big?1:(typeof Campaign==='undefined'?1:Campaign.sahurPace??1)
    const delay=(stats[role][4]-(king?.115*(phase-1):0))/pace
    g.wind=delay;g.turn++;tone(stats[role][5],g.big)
    const aim=role==='b'?hero.clone().add(lead):at
    hazard(role==='b'&&blocked(g.p,aim)?hero:aim,magic?1.8:role==='b'?1.04:role==='s'?1.29:role==='a'?1.12:range,delay,g)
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
  const vault=StoneLight.keep(T),lamp=stageLight()
  let lights=[]
  function reveal(dt){
    for(const d of doors){
      if(!d.mesh)continue
      const p=d.mesh.position
      const unbarred=!locked(d)&&(clear(R.id)||save.seen[d.to]||d.to==='out')
      // Locked or combat-gated doors must never pretend to open. An
      // already raised gate has no door leaf to animate again.
      const opening=unbarred&&!save.opened[pair(d)]&&distance(p,hero)<2.65
      const scale=opening?.046:1
      d.mesh.scale.y+=(scale-d.mesh.scale.y)*(1-Math.exp(-dt*17))
    }
    for(const [i,l] of lights.entries()){
      const s=2.26+.26*sin(clock*7+i)+.11*sin(clock*13)
      l.scale.set(s,s,1)
    }
  }
  const lastHero=new T.Vector3(),lead=new T.Vector3()
  let tension=0
  function combat(dt){
    lead.copy(hero).sub(lastHero);lastHero.copy(hero);lead.y=0
    if(dt>0&&lead.length()<12*dt)lead.multiplyScalar(.34/dt)
    else lead.set(0,0,0)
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
        c8:['Комендант','Я охранял ворота. О том, что в подвале наши семьи, узнал вчера. В библиотеке остался его дневник.'],
        l3:['Звездочёт','Мост к маршалу поднят. На каждом бастионе по цепи. Сбей обе, и мост опустится.'],
        g8:['Черемша','Я вижу две башни. С каждым ударом колоколов волна подходит ближе. Передай, как только наверху станет тихо.']
      }
      if(scenes[R.id])story([scenes[R.id]])
    }
    if(api.peace()){
      if(R===ground&&!save.started){for(const g of alive)g.root.visible=false;return}
      if(R===ground){save.flags['out!']=true;for(const g of alive){g.hp=0;g.root.visible=false}return}
      for(const g of alive)g.root.visible=false
      if(alive.length)say('Включи врагов в меню паузы для боя',.35)
      return
    }
    for(const g of alive)g.root.visible=true
    const alarm=phase>0||alive.some(g=>!g.gearStun&&(g.hit>0||distance(g.p,hero)<(g.big?23:R===ground?23:16)&&!blocked(g.p,hero)))
    if(alarm||alive.some(g=>g.alert))tension=clock+4
    for(const [i,g] of alive.entries()){
      if(g.gearStun||api.cover?.(g.p,hero)){g.alert=false;g.wind=0;g.timer=.55;continue}
      const [,,baseSpeed,range]=stats[g.role],role=g.role
      const pace=g.big?1:(typeof Campaign==='undefined'?1:Campaign.sahurPace??1),speed=baseSpeed*pace
      const d=distance(g.p,hero),ranged=range>6
      g.timer-=dt;g.hit-=dt;g.wind=max(0,g.wind-dt);g.alert||=alarm
      const dir=hero.clone().sub(g.p);dir.y=0;dir.normalize()
      const guard=role==='g'&&alive.find(a=>'bw'.includes(a.role))
      if(!g.alert)dir.copy(g.home).add(new T.Vector3(2*sin(clock+i),0,1.3*cos(clock*.7))).sub(g.p).normalize()
      else if(guard&&d>3)dir.copy(guard.p).lerp(hero,.36).sub(g.p).normalize()
      g.root.rotation.y=Math.atan2(dir.x,dir.z)
      const sight=!blocked(g.p,hero)
      const order=g.alert&&!g.big&&!guard&&sight?squadOrder(g,alive,hero,d,range,dt):null
      if((!order||order.attack)&&!g.wind&&g.alert&&g.timer<=0&&d<=range&&sight&&abs(g.p.y-hero.y)<1.48){
        attack(g);g.timer=g.wind+(role==='e'&&g.turn%2?.2:role==='K'?1.54-phase*.21:g.big?.91:ranged?.69:.38)/pace
      }
      const reposition=order&&(order.pace===0||order.x||order.z)
      const move=!g.wind&&(reposition?order.pace>0:!g.alert||!sight||d>(ranged?6:1.28)||ranged&&d<3)
      if(move){
        if(!sight&&R===ground)continue
        if(!sight)detour(g,dir)
        else if(reposition)dir.set(order.x,0,order.z).normalize()
        const paceScale=reposition?order.pace:sight&&ranged&&d<3?-1:1
        g.p.addScaledVector(dir,dt*(!g.alert?1:speed*paceScale*(g.hit>0?.45:1)))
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
      const w=warnings[j]
      if(w.source?.gearStun){discard(w);warnings.splice(j,1);continue}
      w.t-=dt
      if(w.shot){
        const t=max(0,min(1,1-w.t/w.delay*1.6))
        w.shot.position.lerpVectors(w.start,w.mesh.position,t)
        w.shot.position.y+=.74*sin(t*PI)
      }
      if(w.t<.28)w.mesh.material.color.setHex(0xffe994)
      if(w.t<=0||w.source&&!w.source.hp){
        if(w.t<=0&&(!w.source||w.source.hp)&&(!w.shot||!blocked(w.source.p,hero))&&distance(w.mesh.position,hero)<w.r&&abs(w.mesh.position.y-hero.y)<1.34)hurt()
        discard(w);warnings.splice(j,1)
      }
    }
  }
  let broken=[],entry,focus=null,friend,trophy,shards=[],pillars=[]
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
      shaft.position.copy(pos(x,z));pillars.push(shaft);shaft.userData.keepBlock=solid(x,z,1.3,1.3)
    }
    if(save.end)brokenHall(true)
  }
  function fall(settled=!!save.end){
    for(const shaft of pillars){
      shaft.visible=false
      blocks=blocks.filter(b=>b!==shaft.userData.keepBlock)
      for(let i=0;i<8;i++){
        const m=model('shard',({bud})=>bud(0x837283,0,0,0,.42,.49,.35))
        m.position.copy(shaft.position);m.position.x+=1.24*sin(i*5);m.position.z+=.69*cos(i*4)
        m.position.y+=.21+(settled?0:i*.7);shards.push(m)
      }
    }
  }
  function summonGuards(){spawn('e',20,-6,-5);spawn('g',21,6,-5)}
  function brokenHall(settled){
    if(shards.length)return
    fall(settled)
    for(let i=0;i<12;i++){
      const x=(i%2?1:-1)*(7+i%4),z=-9+i*1.72
      const rock=model('rubble',({bud})=>bud(0x674556,0,.42,0,.93,.84,.71))
      rock.position.copy(pos(x,z));solid(x,z,1.54,1.25)
    }
  }
  const beam=new T.Mesh(new T.ConeGeometry(1,1,16),new T.MeshBasicMaterial({transparent:true,opacity:.031,color:0x9fd9ff,depthWrite:false,blending:T.AdditiveBlending}))
  function atmosphere(){
    stage.userData.hazeSources=lights
    dust.position.copy(origin);dust.scale.set(R.w/27,1,R.d/37);stage.add(dust)
    for(const s of [-1,1])for(const j of [-1,1]){
      const light=lamp.clone()
      light.position.copy(pos(s*(R.w/2-.67),j*3.35));light.position.y+=2.08
      stage.add(light);lights.push(light)
    }
    if(R.style==='roof'||R.style==='yard')return
    vault.shaft(stage,origin)
    for(const s of [-1,1]){
      const ray=beam.clone()
      ray.position.copy(pos(s*(R.w/2-2.55),-R.d/2+2.67));ray.position.y+=2.08
      ray.scale.set(1.38,7,1.52);ray.rotation.x=-.83;stage.add(ray)
    }
  }
  function doorAppearance(q,d){
    const hidden=d.secret&&locked(d),open=save.opened[[q.id,d.to].sort().join('-')]
    const blocked=locked(d)||!clear(q.id)&&!save.seen[d.to]&&d.to!=='out'
    const roof=['roof','yard'].includes(q.style)
    const height=roof||d.dz>0?.73:d.dx?1.54:4.7
    return hidden?'wall:'+height+':'+(q.level>=2?'gold':'iron'):open?'arch':blocked?'lock':'door'
  }
  function doorOffset(q,d){return doorAppearance(q,d).startsWith('wall:')?.68:0}
  function doorModel(q,d,parent=stage){
    const key=doorAppearance(q,d)
    return model(key,({box,bud})=>{
      if(key.startsWith('wall:')){
        // A secret plug is ordinary adjoining masonry, not a three-metre
        // wooden door displaced into the room. Match the authored wall cap.
        const [,height,trim]=key.split(':'),stones=[0x756579,0x867687,0x958794,0x70677b,0x82788d],H=Number(height)
        for(let j=0;j<2;j++)for(let i=0,k=0;k<H;i++,k+=.8)box(stones[(i*3+j)%stones.length],j-.5,k+.38,0,.988,.76,.42)
        box(trim==='gold'?0xf5b548:0x485064,0,H+.13,0,2,.17,.58)
        return
      }
      if(key!=='arch'){
        for(let j=-3;j<=3;j++)box(j%2?0x693736:0x864531,j*.34,1.04,0,.32,2.1,.2)
        for(const y of [.36,1.67])box(0x332b40,0,y,0,2.4,.15,.25)
        box(key==='lock'?0xff8447:0x83ffcc,0,1.05,0,.46,.51,.36)
      }
      for(const s of [-1,1])bud(0x85e2dc,s*1.04,.18,0,.085,.19,.085)
    },parent)
  }
  function doorsNow(){
    for(const d of doors){
      if(d.stairs)continue
      d.mesh?.removeFromParent()
      d.mesh=doorModel(R,d)
      const offset=doorOffset(R,d)
      d.mesh.position.copy(pos(d.x+d.dx*offset,d.z+d.dz*offset));d.mesh.rotation.y=d.dx?PI/2:0
    }
    for(const m of scenery.children){
      const rec=shells.get(m.name.slice(11))
      if(rec&&rec.room!==R)previewFixtures(rec,false)
    }
  }
  function fixtureLocations(q){
    const id=q.id,kind=q.prop
    const list=[]
    if(!save.used[id]&&(rewards[kind]||kind.startsWith('p')))list.push({id,kind,x:2.6,z:-2.36})
    const barrel=id+'-cask'
    if(id!=='r5'&&q.style!=='roof'&&!save.used[barrel])list.push({id:barrel,kind:'barrel',x:id==='l5'?-4.65:-4,z:id==='l5'?1.35:2})
    return list
  }
  // Each dim room gets exactly ONE optional visual mesh for its real
  // uncollected items and its door leaves facing away from the active room.
  // Never register those decorations as interactables, collision, or AI.
  function previewFixtures(rec,active){
    if(active){if(rec.preview)rec.preview.visible=false;return}
    const q=rec.room,items=fixtureLocations(q),ds=exits(q).filter(d=>!d.stairs&&d.to!==R.id)
    const signature=JSON.stringify([items,ds.map(d=>[d.to,doorAppearance(q,d)])])
    if(rec.preview&&rec.previewSignature===signature){
      rec.preview.visible=true;rec.preview.material.color.copy(rec.previewColor).multiplyScalar(rec.light);return
    }
    rec.previewSignature=signature
    if(rec.preview){rec.preview.removeFromParent();rec.preview.geometry.dispose();rec.preview.material.dispose();rec.preview=null}
    const pieces=[]
    const sx=rec.mesh.scale.x,sz=rec.mesh.scale.z
    for(const o of items){
      const m=itemModel(o.kind,null);m.position.set(o.x/sx,0,o.z/sz);pieces.push(m)
    }
    for(const d of ds){
      const m=doorModel(q,d,null),offset=doorOffset(q,d);m.position.set((d.x+d.dx*offset)/sx,0,(d.z+d.dz*offset)/sz);m.rotation.y=d.dx?PI/2:0;pieces.push(m)
    }
    if(!pieces.length)return
    const parts=pieces.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix)})
    const geometry=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(parts[0].attributes)){
      const arr=new attr.array.constructor(parts.reduce((n,g)=>n+g.getAttribute(name).array.length,0))
      let at=0
      for(const g of parts){const a=g.getAttribute(name).array;arr.set(a,at);at+=a.length}
      geometry.setAttribute(name,new T.BufferAttribute(arr,attr.itemSize,attr.normalized))
    }
    for(const g of parts)g.dispose()
    const source=pieces[0].material,mat=source.clone()
    mat.onBeforeCompile=source.onBeforeCompile;mat.customProgramCacheKey=source.customProgramCacheKey
    rec.previewColor=mat.color.clone();mat.color.multiplyScalar(rec.light)
    const mesh=new T.Mesh(geometry,mat);mesh.name='CastlePreviewFixtures:'+q.id
    mesh.castShadow=false;mesh.receiveShadow=true;rec.mesh.add(mesh);rec.preview=mesh
  }
  // Static geometry is the same in a preview as in the actual room. Its local
  // collision data only becomes live in enter(); previews never run room logic.
  const scenery=new T.Group(),shells=new Map(),dim=.29
  scenery.name='CastleInteriors'
  let visibleRooms=new Set(),warmList=[],warmTicket=null
  function exits(q){
    const ds=q.doors.map(d=>({...d,z:d.stairs?d.z*min(1,q.d/18):d.z}))
    if(q.id==='b8')ds.push({x:0,z:q.d/2-.68,dx:0,dz:1,to:'out'})
    return ds
  }
  function neighbours(q){
    return Object.values(rooms).filter(n=>{
      if(n===q||n.level!==q.level)return false
      const dx=abs(q.x-n.x)-(q.w+n.w)/2,dz=abs(q.z-n.z)-(q.d+n.d)/2
      return abs(dx)<.01&&dz<-.01||abs(dz)<.01&&dx<-.01
    })
  }
  // Detach just the authored high north wall from the non-indexed static
  // room mesh. No material/shader variants: scale this single child instead.
  function northMesh(mesh){
    const cuts=mesh.userData.northWall
    if(!cuts?.length)return null
    const source=mesh.geometry,main=new T.BufferGeometry(),edge=new T.BufferGeometry()
    const size=source.getAttribute('position').count
    const selected=new Uint8Array(size/3)
    let cutCount=0
    for(const [a,b] of cuts)for(let i=a/3;i<b/3;i++)if(!selected[i]){selected[i]=1;cutCount+=3}
    for(const [name,attr] of Object.entries(source.attributes)){
      const n=attr.itemSize,A=attr.array
      const keep=new A.constructor((size-cutCount)*n),wall=new A.constructor(cutCount*n)
      let k=0,w=0
      for(let i=0;i<selected.length;i++){
        const from=i*3*n
        if(selected[i]){wall.set(A.subarray(from,from+3*n),w);w+=3*n}
        else{keep.set(A.subarray(from,from+3*n),k);k+=3*n}
      }
      main.setAttribute(name,new T.BufferAttribute(keep,n,attr.normalized))
      edge.setAttribute(name,new T.BufferAttribute(wall,n,attr.normalized))
    }
    mesh.geometry=main;source.dispose()
    const wall=new T.Mesh(edge,mesh.material)
    wall.name='CastleNorthCutaway';wall.receiveShadow=true;mesh.add(wall)
    return wall
  }
  function bake(q){
    const cached=shells.get(q.id)
    if(cached)return cached
    const sx=min(1,q.w/14),sz=min(1,q.d/18),colliders=[]
    const scaled=exits(q).map(d=>({...d,x:d.x/sx,z:d.z/sz}))
    const mesh=design.room({...q,w:q.w/sx,d:q.d/sz},(x,z,w,d)=>{
      colliders.push({x:X+q.x+x*sx,z:Z+q.z+z*sz,w:w*sx/2,d:d*sz/2})
    },scaled)
    mesh.scale.set(sx,1,sz)
    mesh.position.set(X+q.x,base+5.5*q.level,Z+q.z)
    mesh.name='CastleRoom:'+q.id
    // CoveArt shares its materials with the island. Never darken the shared
    // instances; preserve any vertex treatment installed on the source.
    const source=mesh.material,mat=source.clone()
    vault.paint(mat)
    mesh.material=mat;mesh.castShadow=false;mesh.receiveShadow=true
    const original=mat.color.clone()
    const wall=northMesh(mesh)
    const result={mesh,wall,room:q,colliders,original,light:dim,goal:dim}
    mat.color.copy(original).multiplyScalar(dim)
    shells.set(q.id,result)
    return result
  }
  const cutHeight=.17
  function cutaway(rec,active){
    if(!rec.wall)return 1
    const q=rec.room
    // The top camera looks from the south. The north side of the adjacent
    // room in front of us shares the active hall's intentionally low parapet.
    if(!active)return abs(q.z-R.z-(q.d+R.d)/2)<.01?cutHeight:1
    // Keep that cutaway low when walking through its own north doorway as
    // well. The full wall grows behind the player after clearing the jamb.
    const z=hero?.z-(Z+q.z)+q.d/2
    if(!(z>=-1&&z<3.6))return 1
    const x=hero.x-(X+q.x)
    if(!doors.some(d=>d.dz<0&&!d.stairs&&abs(x-d.x)<1.9&&!locked(d)&&(clear(R.id)||save.seen[d.to])))return 1
    const t=max(0,min(1,(z-1.0)/2.6))
    return cutHeight+(1-cutHeight)*t*t*(3-2*t)
  }
  function mount(rec,active,instant){
    const m=rec.mesh,fresh=m.parent!==scenery
    if(fresh)scenery.add(m)
    rec.goal=active?1:dim
    if(instant||fresh&&!active){rec.light=rec.goal;m.material.color.copy(rec.original).multiplyScalar(rec.light)}
    m.castShadow=active
    if(rec.wall){
      rec.wall.castShadow=active
      if(instant||fresh&&!active)rec.wall.scale.y=cutaway(rec,active)
    }
    // Adjacent rooms share a partition line; give the active face precedence.
    m.material.polygonOffset=!active
    m.material.polygonOffsetFactor=1;m.material.polygonOffsetUnits=2
    previewFixtures(rec,active)
  }
  function flushWarm(){
    warmTicket=null
    if(!inside())return
    const q=warmList.shift()
    if(q&&q.level===R.level){
      const rec=bake(q)
      if(visibleRooms.has(q.id))mount(rec,q===R,false)
    }
    if(warmList.length)scheduleWarm()
  }
  function scheduleWarm(){
    if(warmTicket!==null||!warmList.length)return
    warmTicket=globalThis.requestIdleCallback?requestIdleCallback(flushWarm,{timeout:210}):setTimeout(flushWarm,54)
  }
  function showFloor(q,walking){
    if(warmTicket!==null){
      if(globalThis.cancelIdleCallback)cancelIdleCallback(warmTicket);else clearTimeout(warmTicket)
      warmTicket=null
    }
    const near=q?[q,...neighbours(q)]:[]
    visibleRooms=new Set(near.map(n=>n.id));warmList=[]
    for(const [id,rec] of shells){
      if(!visibleRooms.has(id))rec.mesh.removeFromParent()
      if(!q||rooms[id].level!==q.level){
        rec.preview?.geometry.dispose();rec.preview?.material.dispose();rec.wall?.geometry.dispose()
        rec.mesh.geometry.dispose();rec.mesh.material.dispose();shells.delete(id)
      }
    }
    if(!q)return
    stage.add(scenery)
    for(const n of near){
      if(n===q||shells.has(n.id)||!walking)mount(bake(n),n===q,!walking)
      else warmList.push(n)
    }
    // Warm the next ring without building other floors or changing any save.
    const soon=new Set(near.flatMap(n=>neighbours(n)))
    for(const n of soon)if(!visibleRooms.has(n.id)&&!shells.has(n.id))warmList.push(n)
    scheduleWarm()
  }
  function roomLight(dt){
    const blend=1-Math.exp(-dt*13)
    for(const m of scenery.children){
      const rec=shells.get(m.name.slice(11))
      if(!rec)continue
      if(rec.wall){
        const desired=cutaway(rec,rec.goal===1),y=rec.wall.scale.y
        rec.wall.scale.y=abs(y-desired)<.003?desired:y+(desired-y)*blend
      }
      if(rec.light===rec.goal)continue
      rec.light+=blend*(rec.goal-rec.light)
      if(abs(rec.light-rec.goal)<.003)rec.light=rec.goal
      m.material.color.copy(rec.original).multiplyScalar(rec.light)
      if(rec.preview)rec.preview.material.color.copy(rec.previewColor).multiplyScalar(rec.light)
    }
  }
  function reset(keepInput=false){
    if(!keepInput)api.stop()
    stage.clear()
    for(const g of pool){g.busy=false;g.root.visible=false}
    warnings.forEach(discard);warnings.length=0
    targets=[];props=[];broken=[];blocks=[];doors=[];pending=null
    field=null;lights=[];shards=[];pillars=[];trophy=null;phase=0;focus=null;boss.hidden=btn.hidden=true;trap=3;until=0
    close()
  }
  function victory(){
    phase=0;save.end=true;save.bossHP=0;save.flags['r5!']=true
    globalThis.StoryJournal?.complete('castle');globalThis.StoryJournal?.record({id:'castle-victory',title:'Королевская корона',text:'Король пытался вернуть утраченного сына, удерживая судоходство бурями. Кнопик разорвал его сделку; медник переплавит корону.',type:'clue'})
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
    story([['Король Сахур','Колокол молчит. Чей тогда голос внизу, у воды?'],
      ['Кнопик',save.loot.l7?'Лоцмана. А вот письмо твоего сына. В ту ночь он вернулся за пассажирами.':'Это лоцман. Он ведёт домой корабли, которые ты удерживал в шторме.'],
      ['Медник','Из этой бронзы отолью сигнальный колокол. На входе в бухту его давно не хватает.']],()=>{
      api.heal();enter('out','r5')
      focus={p:pos(-1,26)}
      story([
      ['Ракушки · рассвет','Черемша встречает первые лодки. Лоцман выводит караван из Пасти. Из открытых амбаров в Лесной Стан везут хлеб.'],
      ['Черемша','Слышишь? За перевалом зовут птенцы. Белый Клюв держит их под горой. Пока они в клетках, стая будет нападать.'],
      ['Свободная стая',save.eyrie?.saved===7?'Птенцы спасены. Ступай на север пещер. Печать вожака снята.':'Найди гнёзда в западных горах. Освободи трёх птенцов и доберись до трона Белого Клюва.']],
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
      const king=targets.find(g=>g.role==='K')
      if(!king)return
      if(Number.isFinite(save.bossHP)&&save.bossHP>0)king.hp=min(king.max,save.bossHP)
      phase=king.hp<=24?3:king.hp<=48?2:1
      if(phase===3)brokenHall(true)
      if(phase>=2)summonGuards()
      if(save.bossIntro||king.hp<king.max)return
      focus=king
      story([['Тронный зал','Под сводом качается расплавленный колокол. Каждый удар отзывается рокотом прибоя.'],
        ['Король Сахур','В порту всё ещё числят те корабли пропавшими?'],
        ['Кнопик','Я нашёл твой приказ. В ночь крушения маяки погасили по всему берегу.'],
        ['Король Сахур','В ту ночь я опять услышал сына. Пока звонил колокол, я мог с ним говорить.'],
        ['Кнопик','А внизу люди искали берег в темноте. Останови колокол.'],
        ['Черемша · по рации','Когда круг пожелтеет, уходи перекатом! Медник, бей в колокол!']],()=>{focus=null;save.bossIntro=true;persist()})
    }
  }
  function supply(){
    const id=R.id,kind=R.prop,fixtures=fixtureLocations(R)
    const found=fixtures.find(o=>o.id===id)
    if(found){
      const o=item(id,found.x,found.z,kind,rewards[kind]||'Настроить',()=>collect(o))
      // Match the visible chest/pedestal/captive footprint.
      const [w,d]=['chest','key','food','relic'].includes(kind)?[1.46,1.02]:kind==='free'?[1.44,1.28]:[1.25,1.25]
      o.block=solid(found.x,found.z,w,d)
    }
    if(['c5','g5'].includes(id)&&!clear(id)){
      // The alarm sits along the side wall, clear of the main doorway.
      const x=-R.w/2+1.45,z=R.d/2-2.65;
      const alarm=item(id+'-alarm',x,z,'lever','Подать ложный сигнал',()=>{
        if(!keepDiversion(save,id,targets,api.cover?.(hero,hero)))return say('Укрой сигнальный пост дымом или обезвредь стражу.',3)
        warnings.forEach(discard);warnings.length=0;remove(alarm);doorsNow();tone(361,true);
        globalThis.StoryJournal?.record({id:'castle-'+id+'-diverted',title:R.name,text:'Кнопик подал ложную тревогу из дыма. Дозор покинул зал; путь свободен.',type:'event'})
        say('Дозор ушёл на ложную тревогу. Путь свободен.',4)
      });alarm.diversion=true;alarm.block=solid(x,z,.8,.8)
    }
    const barrel=id+'-cask',cask=fixtures.find(o=>o.id===barrel)
    if(!cask)return
    const {x,z}=cask
    function leaveLoot(){
      const loot=item(barrel,x,z,'cartridges','',()=>{
        if(save.used[barrel])return
        remove(loot);api.lootBarrel?.()
        if(R.army&&Number(id.slice(1))%3===0){med.give(1);say('Шприц · +1')}
        else{api.coin();say('Дублон · +1')}
        persist()
      })
      loot.caskLoot=true;loot.age=0
    }
    if(save.flags[barrel])return leaveLoot()
    const o=item(barrel,x,z,'barrel','',null)
    function smash(){
      if(!o.hp)return false
      o.hp=0;o.group.visible=false
      blocks=blocks.filter(b=>b!==o.block)
      props.splice(props.indexOf(o),1)
      tone(116,true);save.flags[barrel]=true
      leaveLoot();persist();return true
    }
    Object.assign(o,{wild:true,hp:1,radius:.58,damage:smash,block:solid(x,z,.98,.98)});broken.push(o)
  }
  function safeCheckpoint(want){
    // Unlike the actual crossing point, a checkpoint must be well inside
    // the hall, clear of furniture AND out of reach of every exit trigger.
    const valid=p=>{
      const q=p.clone();collide(q,.32,false)
      return distance(q,p)<.005&&abs(p.x-origin.x)<R.w/2-1.15&&abs(p.z-origin.z)<R.d/2-1.15&&
        !doors.some(d=>d.stairs&&distance(p,pos(d.x,d.z))<1.3)
    }
    const test=want.clone()
    // Search locally first to preserve the player's chosen approach.
    for(let i=0;i<200;i++){
      const radius=.24*Math.sqrt(i),angle=i*2.39996323
      test.set(want.x+sin(angle)*radius,origin.y,want.z+cos(angle)*radius)
      if(valid(test)){test.y=floor(test.x,test.z);return test}
    }
    // A dense authored hall may block the entrance. Find a deterministic
    // nearest free interior tile rather than saving a wall or an actor.
    let best=null,dd=Infinity
    for(let x=-R.w/2+1.25;x<=R.w/2-1.25;x+=.5)for(let z=-R.d/2+1.25;z<=R.d/2-1.25;z+=.5){
      test.x=origin.x+x;test.z=origin.z+z
      const d=distance(want,test)
      if(d<dd&&valid(test)){dd=d;best=test.clone()}
    }
    if(!best){best=want.clone();collide(best,.32,false)}
    best.y=floor(best.x,best.z)
    return best
  }
  function savedPoint(id,p){
    if(!p||![p.x,p.y,p.z].every(Number.isFinite))return null
    if(save.layout===3)return p
    if(save.layout!==2)return null
    const next=remapV2(id,p.x-X,p.z-Z)
    return next?p.set(X+next.x,p.y,Z+next.z):null
  }
  let grille
  function drain(){
    grille=model('sewer-gate',({box,pole})=>{
      for(let j=-5;j<=5;j++)pole(0x42435c,j*.29,1.18,0,.057,2.36,.057)
      for(const y of [.23,1.96])box(0x775554,0,y,0,3.26,.16,.15)
      box(0xffc548,0,.94,.06,.33,.41,.13)
    })
    grille.position.copy(pos(-15,23.65))
    grille.position.y+=save.flags.cart?2.36:0
    if(!save.flags.cart){
      const o=item('drainLever',-12.31,24.76,'lever','Поднять решётку канализации',()=>{
        remove(o);save.flags.cart=true;persist();tone(164,true)
        say('Решётка поднята. Спустись в канализацию рядом с рычагом.',4)
      })
    }
  }
  function sewer(){
    const water=model('sewer-channel',({box,pole,rod})=>{
      for(let i=0;i<24;i++){
        const z=12-i*.51
        box(i%2?0x246673:0x255565,0,.039,z,1.78,.065,.515)
        box(0x94dcc1,.56*sin(i*7),.08,z,.51,.025,.073)
        for(const s of [-1,1])box(i%2?0x756786:0x877b8a,s*1.03,.07,z,.26,.14,.5)
      }
      for(let j=0;j<3;j++){
        const z=9-j*3
        for(const s of [-1,1]){
          pole(0x754133,s*1.49,.53,z,.18,1.06,.18)
          pole(0xffb93c,s*1.49,1.16,z,.124,.23,.124)
        }
        rod(0x875738,[-1.49,.63,z],[-1.49,.63,z-3],.09)
      }
      for(let i=0;i<9;i++)box(0xb27b4f,-.89+i*.22,.12,.02,.194,.15,1.5)
    })
    water.position.copy(origin)
  }
  function enter(id,from,restore,throughDoor=false){
    const previous=inside()
    const walking=!!(throughDoor&&hero&&previous&&from===R.id&&rooms[id]?.level===R.level)
    reset(walking);R=id==='out'?ground:rooms[id]
    origin.set(X+R.x,base+5.5*R.level,Z+R.z)
    exterior.visible=R===ground
    document.body.toggleAttribute('data-chamber',!!inside())
    if(inside()){
      if(!previous)wasFixed=api.fixed()
      if(!save.seen[id]&&(!rooms[from]||rooms[from].level!==R.level))say('Глава '+(R.level+3)+' · '+chapters[R.level+2],4)
      doors=exits(R)
      showFloor(R,walking)
      // Dynamic blockers are owned by this visit, never by a preview.
      blocks=shells.get(R.id).colliders.slice()
      doorsNow();atmosphere();if(id==='r5'){
        hall()
        if(!save.end&&Number.isFinite(save.bossHP)&&save.bossHP>0&&save.bossHP<=24)brokenHall(true)
      }
      supply()
      if(id==='b8')sewer()
      if(R.prop==='free')captive()
      const d=doors.find(d=>d.to===from)
      const actual=walking?hero.clone():restore||(!d?pos(0,6):d.stairs?pos(0,-d.z):pos(d.x-d.dx*2.35,d.z-d.dz*2.35))
      const checkpoint=restore&&save.last===id&&Array.isArray(save.entry)?savedPoint(id,new T.Vector3().fromArray(save.entry)):null
      const wanted=walking&&d?pos(d.x-d.dx*.95,d.z-d.dz*.95):checkpoint||actual
      entry=safeCheckpoint(wanted)
      if(walking){
        // Share the actual floor plane, velocity, yaw, held stick and camera.
        // Only the separately stored respawn point is moved.
        api.crossRoom?.(entry)
      }else{
        collide(actual,.32,false);actual.y=floor(actual.x,actual.z);api.travel(actual,true)
        api.checkpoint?.(entry)
      }
      save.layout=3;save.seen[id]=true;save.last=id;save.entry=entry.toArray()
      march()
    }else{
      showFloor(null,false)
      if(from)api.travel(pos(from==='r5'?0:-15,26.5),from==='r5'||wasFixed)
      march()
      if(save.end){
        friend??=globalThis.createCheremsha(T)
        friend.position.copy(pos(-2.44,25.9));friend.rotation.y=.96;stage.add(friend)
        for(const s of [-1,1]){
          const o=item('friend'+s,4*s,26,'friend',s<0?'Лоцман':'Медник',()=>story([[o.title,s<0?'Первые три судна прошли Пасть без огней. Шторм больше не вернётся.':'Слышишь? Это колокол гавани. В нём больше нет голоса короны.']]))
        }
      }
      drain()
      if(!save.end)for(const [id,x] of [['b4',-2],['b6',-3.4]]){
        if(save.flags[id])itemModel('friend').position.copy(pos(x,27.2))
      }
    }
    if(from&&!walking)tone(143,true)
    persist()
  }
  const wishes=[
    'Подойди к южным воротам',
    'Настрой цистерну и освободи двух пленников',
    'Сними засов в погребе. Захвати казармы и плац',
    'Найди дневник и тайный ход в обсерватории',
    'Опусти обе цепи и пройди галерею предков',
    'Останови оба колокола у покоев и сокровищницы'
  ]
  function hint(){
    const f=save.flags
    if(save.end)return save.eyrie?.done?'Пещеры свободны · исследуй тайники':'Найди гнёзда в западных горах'
    if(R===ground)return !save.started?wishes[0]:!clear('out')?'Одолей дозор у ворот':!f.cart?'Иди вдоль стены налево. Подними решётку рычагом у фонарей':'Войди в канализацию под аркой слева от ворот'
    if(R.id==='b8')return f.b8?'Через восточный склад иди на север к цистерне':'Пройди вдоль стока и прочти схему за мостиком'
    if(phase)return ['','I · Отступай после удара','II · Берегись рун на полу','III · Уходи из колец'][phase]
    if(R.army&&!clear(R.id))return 'Осталось врагов · '+targets.filter(g=>g.hp).length+(['c5','g5'].includes(R.id)?' · или дым у сигнального поста':'')
    const find=props.find(o=>!o.caskLoot&&o.kind!=='barrel'&&!save.used[o.id])
    if(find)return find.title+' · ищи лёгкий блеск'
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
      if(!save.started&&!save.end)offer(pos(0,31),'Ответить Черемше',()=>{
        save.started=true;persist()
        globalThis.StoryJournal?.task({id:'castle',title:'Замок',text:'Освободи лоцмана и медника. Найди путь через канализацию и останови штормовые колокола.'})
        globalThis.FieldRadio?.show('Черемша','Кнопик, лоцман и медник в подземелье. Слева от ворот два жёлтых фонаря. Под ними вход в сток.',6)
      },3.5)
      if(save.started&&save.flags.cart)offer(pos(-15,24.4),'Спуститься в канализацию',()=>{
        api.descend(pos(-15,23.7),()=>{enter('b8','out');return origin.clone()})
      },2.38)
      if(save.last&&save.flags.cart)offer(pos(-18.5,25),'Продолжить с контрольной точки',()=>enter(save.last,'out',savedPoint(save.last,Array.isArray(save.entry)?new T.Vector3().fromArray(save.entry):null)),4)
    }
    for(const o of props)if(!save.used[o.id]&&(R!==ground||save.started)){
      if(o.caskLoot){
        if(distance(hero,o.p)<1.85&&abs(hero.y-o.p.y)<1.6&&o.age>=.46)o.fn()
        continue
      }
      if(o.diversion){if(!clear(R.id))offer(o.p,o.title,o.fn);continue}
      if(o.kind!=='barrel')offer(o.p,o.title,()=>clear(R.id)?o.fn():say('Сначала обезвредь стражу'))
    }
    for(const d of doors){
      const key=locked(d)
      if(key&&d.secret)continue
      const p=pos(d.x,d.z)
      const forward=(hero.x-p.x)*d.dx+(hero.z-p.z)*d.dz
      const inDoor=d.stairs?abs(hero.x-p.x)<.99&&abs(hero.z-p.z)<.30:
        abs((hero.x-p.x)*d.dz+(hero.z-p.z)*d.dx)<.98&&
        forward>-.36
      if(!inDoor||dialog)continue
      if(key){
        const tasks=d.lock.split(' ').map(k=>{
          const room=rooms[k.replace('!','')]
          const action=k.endsWith('!')?'Зачисти':k==='r0'||k==='r3'?'Останови колокол':
            ({note:'Прочти дневник',key:'Забери ключ',free:'Освободи пленника',lever:'Потяни рычаг',p213:'Спусти воду',p312:'Реши головоломку'})[room.prop]||'Осмотри'
          return save.flags[k]?'✓ '+Array.from(room.name).join('\u0336')+'\u0336':action+' · '+room.name
        })
        say(tasks.join('  /  '),1.6);continue
      }
      if(!clear(R.id)&&!save.seen[d.to]&&d.to!=='out'){say('Сначала одолей стражу',.85);continue}
      const shared=!d.stairs&&d.to!=='out'
      if(shared&&forward<.681)continue // door marker lies 0.68 m inside its wall
      save.opened[pair(d)]=true
      enter(d.to,R.id,null,shared)
      return
    }
    btn.hidden=!pending||!!dialog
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
  let patrol=false
  function tick(p,dt,walking,eligible=true){
    hero=p
    const nearby=walking&&abs(p.x-X)<37&&abs(p.z-Z)<37
    const patrolling=patrol
    patrol=nearby&&!eligible&&R===ground
    if(patrolling&&!nearby){
      warnings.forEach(discard);warnings.length=0
      for(const g of targets){g.alert=false;g.wind=0;g.timer=1}
    }
    const near=walking&&(inside()||nearby&&eligible&&(save.started||save.end||hypot(p.x-X,p.z-Z-31)<4))
    if(!near){
      if(active){
        if(inside())enter('out')
        active=false;tension=0;ui.hidden=true;exterior.visible=true;pending=null
        warnings.forEach(discard);warnings.length=0;close()
        for(const g of targets){g.alert=false;g.wind=0;g.timer=1}
        document.body.removeAttribute('data-keep');document.body.removeAttribute('data-chamber')
      }
      if(patrol&&!api.peace()){clock+=dt;combat(dt)}
      else idle(dt)
      return
    }
    if(!active){
      ui.hidden=false;active=true;equipMed();document.body.setAttribute('data-keep','')
      if(!R)enter('out')
      collide(hero)
    }
    clock+=dt
    for(const o of props)o.actor?.pose(clock)
    if(trophy)trophy.rotation.y+=dt*.42
    for(const m of shards)if(m.position.y>origin.y+.21){
      m.position.y=max(origin.y+.21,m.position.y-7*dt);m.rotation.x+=dt*6
    }
    if(R===ground&&grille&&save.flags.cart)grille.position.y=min(base+2.36,grille.position.y+2.63*dt)
    if(R===ground&&friend)friend.position.y=base+.025*sin(clock*3)
    if(inside()){roomLight(dt);vault.update(R,origin,hero,targets,clock)}
    shake=max(0,shake-dt)
    const n=R===ground?0:R.level+2
    label.textContent=(save.end?'✦ ':n+1+' · ')+(R===ground?chapters[0]:R.name)
    if(!dialog){
      combat(dt)
      if(inside()){
        reveal(dt);dust.position.y=origin.y+.32*sin(clock);dust.rotation.y=.048*sin(.41*clock)

      }
      for(const o of props)if(o.caskLoot&&o.age<.46){
        o.age+=dt
        o.group.position.y=o.p.y+max(0,3.68*o.age-8*o.age*o.age)
      }
      interact()
    }
    task.textContent=clock<until?tip:hint()
    med.refresh()
  }
  // Search the unlocked graph, never highlighting inhabitants beyond a door.
  function signal(){
    if(!R||dialog||R===ground&&!save.started)return null
    const f=save.flags
    const hints=props.filter(o=>!save.used[o.id]&&!o.caskLoot&&o.kind!=='barrel').map(o=>o.p)
    const enemies=EagleSight.active?targets.filter(g=>g.hp&&g.root.visible).map(g=>g.p):[]
    let target=null,route=[]
    if(R===ground){
      if(!save.started||!clear('out'))target=pos(0,25)
      else if(!target&&!save.end)target=!f.cart?pos(-12.31,24.76):pos(-15,24.4)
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
      if(!save.end){
        const goals=['b1','b4','b6','b3!','c2','c0!','c5!','c7!','c9','c8!','l1','l0','l4','l2','l3!','g0','g7','g5!','g9','g8!','r0','r3','r5!']
        const want=goals.find(k=>!f[k])?.replace('!','')
        // Optional supplies glow but never replace the required puzzle or exit.
        if(want===R.id)target=hints[0]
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
    if(EagleSight.active)for(const o of props)if(!save.used[o.id]&&(o.caskLoot||o.kind==='barrel'))hints.push(o.p)
    const items=props.filter(o=>o.group.visible&&!save.used[o.id]&&(R!==ground||save.started)&&(o.kind==='barrel'||o.caskLoot||clear(R.id)))
    const sealedChest=props.find(o=>!o.caskLoot&&o.group.visible&&!save.used[o.id]&&['chest','food','key','relic'].includes(o.kind)&&!clear(R.id))
    return {target,hints,route,enemies,items,sealedChest,heading:route.find(q=>distance(hero,q)>2.25)}
  }
  return {stage,tick,get patrol(){return patrol},perimeter,signal,persist,trimPhotoWall,prepare:()=>enter('out'),idle,floor,blocked,trace,collide,damage,struck,map:()=>{if(!dialog)map()},
    restore(id,data,p){
      save=Object.assign(blank(),data||{});persist()
      hero=p
      if(rooms[id])enter(id,null,savedPoint(id,p.clone()));else enter('out')
    },
    revive(){
      save.attempts++;
      if(typeof Campaign!=="undefined"&&Campaign.challenge==='challenge'&&typeof CombatRules!=="undefined"){
        for(const g of targets)if(g.hp&&g.big){
          g.hp=CombatRules.phaseRetryHP(g.hp,g.max,g.role==='K'?3:1,g.role==='K'?phase:1);
          if(g.role==='K')save.bossHP=g.hp;
        }
      }
      persist()
      api.clearCombat?.()
      warnings.forEach(discard);warnings.length=0
      shake=0;if(!dialog)focus=null
      for(const g of targets)if(g.hp){g.p.copy(g.home);collide(g.p,.45,false);g.p.y=floor(g.p.x,g.p.z)??base;g.timer=2;g.wind=0;g.alert=false}
      say('Контрольная точка · '+R.name)
    },
    get targets(){return targets.concat(broken)},get inside(){return !!inside()},get active(){return active},
    get roomId(){return active?R?.id:null},get name(){return active?R?.name:null},get data(){return save},
    get fighting(){return phase>0||clock<tension},get phase(){return phase},get frozen(){return !!dialog},
    get focus(){return focus?.p},get shake(){return shake}}
}
