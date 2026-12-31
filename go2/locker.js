const Locker=(()=>{
  const A=Arsenal,items=A.catalog
  // These are not redrawn icons: the transparent atlas contains the original
  // world meshes, with the same vertex colours and materials. See the native
  // renderer in tests/render-trophy-previews.py for reproducible generation.
  const trophyTiles=['carcass','game_crab','game_purple','game_squirrel','game_hedgehog','game_rabbit','game_iguana','game_lizard','game_toad','game_worm','game_coati','game_dartfrog']
  const trophyAtlas='./trophy-previews.png?v=qa-3017fb19532c'
  function art(id){
    const trophy=trophyTiles.indexOf(id)
    if(trophy>=0){
      const x=trophy%5*160,y=Math.floor(trophy/5)*160
      return `<svg viewBox="${x} ${y} 160 160" aria-hidden="true" focusable="false" style="overflow:hidden"><image href="${trophyAtlas}" width="800" height="480"/></svg>`
    }
    if(A.guns.includes(id))return GearKit.icon(A.gunIcon(A.guns.indexOf(id)))
    if(A.throws.includes(id))return GearKit.icon(4+A.throws.indexOf(id))
    return GearKit.icon(id)
  }
  function shields(){
    const row=document.getElementById('shieldCount'),n=A.protection
    if(!row)return
    if(row.dataset.points===String(n)&&row.childElementCount===n&&row.hidden===!n)return
    row.hidden=!n;row.dataset.points=n;row.setAttribute('aria-label','Защита · '+n)
    row.innerHTML='<svg viewBox="0 0 14 15" aria-hidden="true" shape-rendering="crispEdges"><path fill="#221d32" d="M0 1h5V0h4v1h5v9h-2v2h-2v2H8v1H6v-1H4v-2H2v-2H0Z"/><path fill="#b9cee0" d="M1 2h4V1h4v1h4v7h-2v2H9v2H5v-2H3V9H1Z"/><path fill="#4a6481" d="M7 3h4v5H9v2H7Z"/><path fill="#fff9db" d="M2 3h4v1H3v3H2Z"/></svg>'.repeat(n)
  }
  function garment(id,{bud,pole,box,tri}){
    const [,,slot,base,accent]=A.collection[id],c=parseInt(base,16),a=parseInt(accent,16)
    const ink=0x251e33,gold=0xfcc85b,linen=0xffefd4,sides=[-1,1]
    if(slot==='head'){
      const band=(col,y,r,h)=>pole(col,0,y,0,r,h,r*.91)
      const visor=(col,y)=>bud(col,0,y,.399,.399,.033,.234)
      if(id!=='neon')bud(c,0,.354,0,.466,.21,.428)
      band(id==='neon'?c:a,.326,.47,.074)
      if(id==='skipper'){
        visor(ink,.281);bud(c,0,.447,.014,.52,.148,.465)
        band(gold,.294,.472,.018)
        box(a,0,.417,.456,.136,.128,.03,0,0,.785)
        box(gold,0,.417,.481,.074,.074,.026,0,0,.785)
      }else if(id==='reefs'){
        band(c,.421,.45,.17);band(c,.301,.576,.051)
        band(a,.336,.47,.022);band(a,.281,.57,.018)
        for(const s of sides)for(const x of [.15,.23])bud(ink,s*x,.437,.384-x*x,.026,.026,.025)
      }else if(id==='summit'){
        for(let i=0;i<20;i++)bud(c,Math.sin(i*.314)*.442,.367,Math.cos(i*.314)*.401,.048,.118,.048)
        band(a,.307,.484,.086);band(c,.335,.488,.018)
        bud(a,0,.595,0,.116,.117,.111)
      }else if(id==='canyon'){
        band(c,.279,.639,.048);band(c,.439,.396,.184);band(a,.364,.456,.072)
        bud(0xc03c39,-.377,.516,.236,.05,.207,.043,0,0,.43)
        box(gold,-.295,.37,.325,.081,.064,.03,0,-.7)
      }else if(id==='aviator'){
        for(const s of sides){
          bud(c,s*.439,.179,.01,.093,.203,.146)
          for(const [z,r,col] of [[.391,.177,ink],[.427,.153,0xcb8041],[.451,.124,a]])bud(col,s*.18,.384,z,r,r*.86,.062)
          box(linen,s*.18-.046,.42,.51,.025,.085,.014,0,0,-.5)
        }
        box(gold,0,.383,.442,.106,.043,.033)
      }else{
        band(a,.36,.472,.024);visor(a,.287);visor(c,.306)
        for(let i=0;i<3;i++)box(a,.043*i-.042,.328,.429,.023,.042,.029,0,0,-.45)
      }
      return
    }
    if(slot==='feet'){
      const high=id==='tide'||id==='alpine'
      pole(c,0,high?-.175:-.219,0,.125,high?.214:.109,.129)
      pole(a,0,high?-.092:-.177,0,.135,.039,.14)
      bud(c,0,-.265,.046,.151,.093,.194)
      box(id==='court'||id==='dash'?linen:ink,0,-.325,.05,.267,.049,.317)
      if(id==='court'){
        bud(linen,0,-.277,.177,.14,.054,.074)
        for(const s of sides)for(let i=0;i<2;i++)box(a,s*.142,-.259,i*.059,.022,.09,.028,-.49)
      }else if(id==='alpine'){
        for(let i=0;i<4;i++)box(ink,0,-.352,i*.086-.084,.28,.028,.046)
        for(const s of sides)box(a,0,-.182,.135,.151,.02,.025,0,0,s*.55)
      }else if(id==='tide'){
        bud(a,0,-.273,.185,.145,.061,.063)
        box(a,0,-.11,-.139,.067,.117,.031)
        box(linen,0,-.154,.128,.073,.038,.015)
      }else if(id==='dash'){
        box(a,0,-.292,-.116,.26,.071,.085,.21)
        for(const s of sides)box(a,s*.142,-.254,.064,.025,.035,.163,.34)
        for(let j=0;j<3;j++)box(0x74dce4,0,-.215-j*.019,.144+j*.03,.119,.018,.02)
      }else{
        pole(a,0,-.221,.015,.15,.021,.156)
        for(const s of sides)bud(a,s*.055,-.206,.151,.06,.02,.036,0,0,s*.45)
      }
      return
    }
    const rim=(col,y,h,r=.36)=>pole(col,0,y,0,r,h,r*.909)
    const button=(col,x,y,r=.019)=>bud(col,x,y,.339-x*x,r,r,.016)
    const stripe=(col,x,y,w,h,ang=0)=>box(col,x,y,.334-x*x,w,h,.029,0,x*2,ang)
    // Cut the torso to Knopik's shoulders, waist and hem. The winter
    // accessory baker exposes only primitives, so it uses the simpler lining.
    if(tri){
      const cut=[[-.225,.345,.317],[-.16,.362,.329],[-.033,.366,.33],[.102,.347,.321],[.18,.326,.304],[.222,.271,.246]]
      const point=([y,w,d],i)=>[w*Math.sin(i*Math.PI/8),y,d*Math.cos(i*Math.PI/8)]
      for(let j=1;j<cut.length;j++)for(let i=0;i<16;i++){
        const lo=cut[j-1],hi=cut[j],p=point(lo,i),q=point(lo,i+1),r=point(hi,i),t=point(hi,i+1)
        tri(c,p,q,r);tri(c,r,q,t)
      }
    }else rim(c,-.016,.428)
    rim(id==='diver'?ink:a,-.219,.042,.363)
    rim(a,.198,.064,.333)
    for(const s of sides)bud(id==='varsity'?a:c,s*.323,.135,0,.115,.139,.177)
    if(id==='varsity'){
      stripe(ink,0,0,.033,.39)
      for(let j=0;j<4;j++)button(linen,0,.135-.092*j)
      stripe(a,.11,.06,.027,.123)
      for(const s of sides)stripe(a,.149,.06+s*.029,.024,.079,s*-.78)
      rim(c,-.217,.014,.367)
      // A stitched 02 across the back.
      for(const x of [-.079,.079]){
        for(const y of [-.098,.097])box(a,x,y,-.33,.117,.034,.027,0,-x*2)
        for(const side of sides)box(a,x+.047*side,x<0?0:side*.05,-.33,.032,x<0?.195:.098,.029)
      }
      box(a,.079,0,-.334,.117,.034,.027)
    }else if(id==='diver'){
      for(const s of sides){
        stripe(a,s*.174,.014,.045,.367,-s*.33)
        pole(0x9caeae,s*.123,.014,-.327,.099,.462,.093)
        for(const y of [-.088,.116])pole(ink,s*.123,y,-.327,.105,.05,.1)
      }
      stripe(ink,0,.03,.063,.323);button(gold,0,.132,.029)
    }else if(id==='palmprint'){
      for(const s of sides){
        stripe(linen,s*.067,.14,.074,.155,-s*.65)
        for(const y of [-.124,.049]){
          const x=s*(y<0?.12:.208)
          stripe(a,x,y,.014,.109,.19)
          for(const d of sides)stripe(a,x+d*.033,y+.04,.078,.031,-d*.39)
        }
      }
      for(let i=0;i<3;i++)button(linen,0,.048-i*.093)
    }else if(id==='officer'){
      for(const s of sides){
        bud(a,s*.31,.219,0,.135,.054,.174)
        for(let j=0;j<3;j++){
          button(a,s*.088,.116-j*.122,.027)
          box(a,s*.387,.179,.075*j-.075,.037,.091,.032)
        }
      }
      stripe(0xb64534,.178,.124,.092,.046)
    }else if(id==='trek'){
      box(0x55452c,0,.006,-.318,.46,.497,.236)
      box(a,0,.107,-.444,.442,.143,.044)
      for(const s of sides){
        stripe(0x493932,s*.144,.073,.058,.259)
        for(const y of [-.101,.061]){
          box(a,s*.152,y,.319,.195,.133,.079,0,s*.37)
          box(0x6a6536,s*.158,y+.043,.36,.199,.051,.041,0,s*.37)
        }
      }
    }else if(id==='glacier'){
      for(let j=0;j<4;j++)bud(j===2?a:c,0,.128-j*.103,0,.39,.093,.361)
      for(let j=0;j<14;j++)bud(a,Math.sin(.449*j)*.327,.208,Math.cos(.449*j)*.3,.09,.07,.092)
      box(ink,0,0,.364,.026,.38,.023)
    }else if(id==='street'){
      bud(c,0,.133,-.318,.361,.215,.156)
      bud(a,0,.183,-.366,.284,.143,.13)
      box(0x653d93,0,-.111,.326,.333,.132,.059)
      for(const s of sides){
        stripe(a,s*.057,.091,.018,.202,s*.12)
        button(linen,s*.069,-.01,.021)
      }
    }else if(id==='regatta'){
      for(const s of sides)stripe(a,s*.059,.145,.063,.152,-s*.64)
      for(let i=-5;i<=5;i++)stripe(a,i*.045,-.029-i*.025,.058,.071,-.51)
      for(let i=0;i<3;i++)stripe(0xb1343c,.127,.144-i*.044,.068,.018)
      for(const s of sides)stripe(0xb1343c,.128+s*.027,.1+s*.022,.014,.05)
    }else if(id==='ember'){
      stripe(0xb6b8bf,0,0,.023,.411,-.36)
      for(const s of sides){
        stripe(a,s*.109,.121,.11,.18,s*.74)
        button(linen,s*.114,.129)
        stripe(0xb6b8bf,s*.167,-.088,.12,.021,s*.31)
      }
      for(let j=-2;j<=2;j++)box(a,j*.053,-.02,-.331+j*j*.002,.05,.213-.045*Math.abs(j),.029,0,0,.22)
    }
  }
  function dress(head,body,legs,mount){
    for(const [id,[,,,,slot,,hex]] of Object.entries(items)){
      if(A.collection?.[id]){
        for(const parent of slot==='feet'?legs:[slot==='head'?head:body])mount(parent,id,api=>garment(id,api))
        continue
      }
      const c=parseInt(hex,16),dark=0x392b27,trim=id==='steel'||id==='helm'?0xbac1bd:0xb98d51
      if(slot==='head')mount(head,id,({pole,box,bud})=>{
        if(id==='beret'){
          pole(0x482337,0,.327,0,.454,.083,.423)
          bud(c,-.066,.429,-.014,.537,.161,.463,0,0,.14)
          bud(0x66223e,-.044,.578,0,.055,.047,.05)
          box(0xe4b84f,.213,.398,.395,.098,.098,.038,0,0,.785)
          return
        }
        bud(c,0,.32,0,.46,.217,.43)
        pole(dark,0,.326,0,.468,.066,.433)
        box(trim,0,.34,.438,.098,.103,.034)
        if(id==='cap')box(c,0,.298,.42,.67,.048,.29)
        else for(const sign of [-1,1]){
          pole(0x444c4c,0,.303,0,.484,.063,.482)
          box(0x3c3934,.419*sign,.253,.14,.044,.23,.15)
          for(let j=0;j<4;j++)bud(trim,sign*Math.sin(.28*j+.2)*.465,.336,Math.cos(.28*j+.2)*.435,.022,.021,.022)
          box(c,.414*sign,.214,.06,.076,.24,.34)
          box(trim,.416*sign,.133,.066,.087,.036,.35)
          box(0x939d9b,.064*sign,.51,.08,.054,.04,.22)
        }
      })
      if(slot==='body')mount(body,id,({pole,bud,box})=>{
        if(id==='stripe'){
          const navy=0x284978
          for(let j=0;j<9;j++){
            const y=.196-j*.052,r=.353-.93*y*y
            pole(j%2?navy:c,0,y,0,r,.053,r*.9)
          }
          box(navy,0,.125,-.278,.467,.237,.067)
          for(const d of [-1,1]){
            bud(c,d*.314,.137,0,.116,.126,.177)
            box(0xb13732,d*.091,.137,.299,.058,.254,.052,0,0,-d*.76)
          }
          bud(0xc03c32,0,.034,.33,.06,.061,.039)
          return
        }
        if(id==='slicker'){
          const seam=0x97562a
          pole(c,0,-.013,0,.364,.465,.322)
          pole(seam,0,-.246,0,.373,.039,.334)
          bud(c,0,.167,-.254,.34,.175,.209)
          pole(0xffcb53,0,.185,0,.382,.103,.341)
          for(const d of [-1,1]){
            bud(c,d*.331,.136,0,.123,.138,.166)
            box(seam,d*.184,-.068,.283,.137,.033,.076,0,d*.45,d*.18)
          }
          box(seam,0,0,.321,.056,.466,.024)
          for(let j=0;j<4;j++)bud(0xffe6af,0,.145-j*.105,.342,.023,.023,.017)
          return
        }
        bud(c,0,0,0,.336,.316,.295)
        pole(dark,0,-.116,0,.339,.084,.307)
        pole(c,0,.151,0,.347,.123,.306)
        box(trim,0,-.105,.305,.114,.082,.046)
        for(const sign of [-1,1]){
          bud(c,sign*.314,.163,0,.12,.12,.172)
          if(id==='coat'){
            box(0x603028,sign*.093,.126,.284,.071,.15,.046,0,0,-sign*.45)
            box(0x833927,sign*.156,-.02,.261,.115,.084,.043)
          }else{
            box(dark,sign*.185,.05,.264,.063,.32,.052,0,0,sign*.19)
            for(let j=0;j<3;j++)bud(trim,sign*.19,.14-.091*j,.295,.015,.015,.013)
            if(id==='hide')box(0x633924,sign*.115,.065,.282,.18,.16,.042,0,0,-sign*.23)
            if(id==='steel')for(let j=0;j<5;j++)for(let n=0;n<4;n++){
              const x=sign*(.031+n*.05+j%2*.017)
              bud((j+n)%2?0x899597:0x515e62,x,.158-j*.055,.319-x*x*.97,.032,.032,.018)
            }
            if(id==='gold')for(let j=0;j<3;j++){
              bud(0x917143,sign*.318,.228-j*.046,0,.148,.083,.192)
              box(j===0?0xbc9b5b:0x967542,sign*.11,.135-j*.082,.3,.203,.091,.053,0,sign*.18,sign*.133)
            }
          }
        }
        if(id==='coat')for(let i=0;i<4;i++)bud(trim,0,.15-i*.068,.3,.016,.016,.017)
        if(id==='coat')box(c,0,-.076,-.251,.536,.42,.076)
      })
      if(slot==='feet')for(const foot of legs)mount(foot,id,({pole,bud,box})=>{
        pole(dark,0,-.22,0,.115,.156,.118)
        pole(c,0,-.15,0,.12,.053,.124)
        bud(c,0,-.264,.043,.15,.094,.184)
        box(dark,0,-.325,.044,.251,.054,.268)
        if(id==='snow'){
          for(const s of [-1,1])box(trim,s*.136,-.337,.07,.032,.04,.577)
          for(let j=0;j<5;j++)box(c,0,-.339,j*.13-.19,.271,.038,.049)
        }
      })
    }
  }
  // Reuse the game's rig and its equipment mounts. Keep one context per page,
  // even when a selection redraws the entire inventory or the shop is reopened.
  let showModel
  function preview(T,create){
    let renderer,scene,camera,rig,turn=-.32,drag,frame,unavailable=false
    function setup(){
      renderer=new T.WebGLRenderer({alpha:true,antialias:true})
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
      scene=new T.Scene()
      camera=new T.OrthographicCamera(-1,1,1,-1,.1,15)
      camera.position.set(0,1.98,5)
      camera.lookAt(0,.87,0)
      scene.add(new T.HemisphereLight(0xfff6eb,0xd7b7ef,1.58))
      for(const [x,y,z,col,power] of [[-3,5,4,0xffe6bf,2.1],[2,3,-3,0xaadfff,3]]){
        const light=new T.DirectionalLight(col,power)
        light.position.set(x,y,z);scene.add(light)
      }
      rig=create(scene)
      const floor=new T.Mesh(new T.CircleGeometry(.65,48),
        new T.MeshBasicMaterial({color:0x230f34,transparent:true,opacity:.48}))
      floor.position.y=-.026;floor.rotation.x=-Math.PI/2;scene.add(floor)
      const canvas=renderer.domElement
      canvas.setAttribute('aria-label','Кнопик в экипировке. Проведи, чтобы повернуть')
      canvas.tabIndex=0
      canvas.onkeydown=e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
          e.preventDefault()
          turn+=e.key==='ArrowLeft'?-.32:.32
        }
      }
      canvas.onpointerdown=e=>{
        canvas.setPointerCapture(e.pointerId)
        drag={id:e.pointerId,x:e.clientX,angle:turn}
      }
      canvas.onpointermove=e=>{
        if(drag?.id===e.pointerId)turn=drag.angle+(e.clientX-drag.x)*5/canvas.clientWidth
      }
      canvas.onlostpointercapture=()=>{drag=null}
    }
    let width,height
    function paint(){
      const canvas=renderer.domElement
      if(!canvas.isConnected)return
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h)return
      if(w!==width||h!==height){
        width=w;height=h
        renderer.setSize(w,h,false)
        const y=Math.max(1.05,.81*h/w)
        Object.assign(camera,{top:y,bottom:-y,left:-y*w/h,right:y*w/h})
        camera.updateProjectionMatrix()
      }
      const time=performance.now()/1000
      rig.dog.rotation.y=turn+.06*Math.sin(time*1.1)
      rig.body.position.y=.54+.012*Math.sin(time*3)
      rig.head.rotation.set(.018*Math.sin(time*2),.08*Math.sin(time*1.4),.036*Math.sin(time*2.1))
      rig.tail.rotation.y=.34*Math.sin(time*5)
      rig.arms.forEach((arm,k)=>arm.rotation.z=(k?1:-1)*.18)
      for(const eye of rig.eyes)eye.scale.y=Math.min(1,.08+Math.abs(time%4-3)*14)
      renderer.render(scene,camera)
    }
    function tick(){
      if(!renderer.domElement.isConnected||!renderer.domElement.closest('dialog[open],#folio:not(dialog)'))return
      paint()
      frame=requestAnimationFrame(tick)
    }
    showModel=(el,trial)=>{
      if(unavailable)return
      if(!renderer){
        try{setup()}
        catch(error){
          // An unavailable secondary WebGL context must not block selecting,
          // using or selling items. Atlas thumbnails need no WebGL context.
          unavailable=true
          renderer?.dispose()
          return
        }
      }
      drag=null
      // Only the fitting-room rig changes. Never edit the player's saved loadout for a preview.
      const trialSlot=items[trial]?.[4]
      rig.dog.traverse(mesh=>{
        const slot=mesh.userData.clothingSlot
        if(slot)mesh.visible=mesh.name===(trialSlot===slot?trial:A.outfit[slot])
      })
      el.querySelector('.turntable').append(renderer.domElement)
      cancelAnimationFrame(frame)
      paint()
      frame=requestAnimationFrame(tick)
    }
  }
  function boutique(host,loot,save){
    const ids=Object.keys(A.collection)
    host.innerHTML='<div class="fitting"><div class="turntable"></div><span></span></div><div class="rack" role="group" aria-label="Коллекция KORDA"></div><div class="ticket"><strong></strong><small></small><button type="button"></button></div>'
    const rack=host.querySelector('.rack'),[title,detail,action]=host.querySelector('.ticket').children
    const wallet=host.querySelector('.fitting span')
    let selected=ids[0]
    const balance=()=>Number(loot.Дублон||0)
    function select(id){
      selected=id
      const [name,price,,,slot]=items[id],owned=A.qty(id),worn=A.outfit[slot]===id
      for(const b of rack.children){
        b.setAttribute('aria-pressed',String(b.dataset.item===id))
        b.querySelector('small').textContent=A.qty(b.dataset.item)?'✓':''
      }
      wallet.textContent='◈ '+balance()
      title.textContent=name;detail.textContent=items[id][3]
      action.disabled=worn||(!owned&&balance()<price)
      action.textContent=worn?'Надето':owned?'Надеть':balance()<price?'Не хватает ◈ '+(price-balance):'Купить ◈ '+price
      if(!owned&&balance()<price)detail.textContent+=' · Цена ◈ '+price
      showModel(host,id)
    }
    for(const id of ids){
      const b=document.createElement('button')
      b.type='button';b.dataset.item=id;b.title=items[id][0]
      b.setAttribute('aria-label',b.title+' · '+items[id][1]+' дубл.')
      b.innerHTML=art(id)+'<small></small>';b.onclick=()=>select(id)
      rack.append(b)
    }
    action.onclick=()=>{
      if(!A.qty(selected)){
        const price=A.buy(selected,balance())
        if(!price)return select(selected)
        loot.Дублон=balance()-price;save()
      }
      if(A.outfit[items[selected][4]]!==selected)A.wear(selected)
      GearKit.sound('pick')
      select(selected)
    }
    select(selected)
  }
  let chart
  // The three compartments stay put even when the last item is used.
  const compartments=[
    {name:'Оружие',columns:4,ids:[]},
    {name:'Одежда',columns:3,ids:[]},
    {name:'Предметы',columns:2,ids:[]}
  ]
  for(const id of Object.keys(items)){
    const weapon=A.guns.includes(id)||A.throws.includes(id)||id==='ammo'
    compartments[weapon?0:items[id][4]?1:2].ids.push(id)
  }
  function render(host,loot,choose,medKit){
    if(typeof blueReel==='function'){
      chart??=blueReel(document.createElement('canvas'),true).contours()
      chart.className='packChart';
      (host.closest('dialog')||host).prepend(chart)
    }
    const el=document.createElement('div')
    el.className='locker';host.append(el)
    let selected=null,message='',timer
    function updateEnergy(){
      clearTimeout(timer)
      const badge=el.querySelector('.boost')
      const left=Math.ceil(A.state.energy||0)
      badge.hidden=left<=0||!choose
      if(badge.hidden)return
      badge.textContent='Живчик · '+left+' с'
      timer=setTimeout(()=>{if(el.closest('dialog[open]'))updateEnergy()},1000)
    }
    function draw(){
      const focus=globalThis.Go2UI?.focusKey(el)
      const owned=Object.keys(items).filter(id=>A.qty(id))
      const lastBottle=selected==='tea'&&!A.qty('tea')
      if(!lastBottle&&!owned.includes(selected))selected=null
      const [name,,,desc,slot,armor]=items[selected]||['',0,0,'']
      const equipped=slot&&A.outfit[slot]===selected
      const weapon=A.guns.indexOf(selected),bomb=A.throws.indexOf(selected)
      const insufficient=(selected==='apple'||selected==='berry')&&A.qty(selected)<A.craftCost
      let action=''
      if(selected==='apple')action='Сделать Живчик'
      else if(selected==='berry'&&medKit)action='Сделать шприц'
      else if(slot)action=equipped?'Снять':'Надеть'
      else if(choose){
        if(selected==='tea'&&!lastBottle&&!A.state.energy)action='Выпить'
        if(weapon>=0)action='Взять'
        if(bomb>=0)action='Выбрать'
      }
      const doses=Number(document.querySelector('#useMed b')?.textContent||0)
      const wallet=Number(loot['Дублон']||0)
      const metric=(label,icon,count)=>'<span title="'+label+'" aria-label="'+label+' · '+count+'">'+icon+'<small>'+label+'</small><b>'+count+'</b></span>'
      const glyph=(color,d)=>'<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="'+color+'" d="'+d+'"/></svg>'
      const med=glyph('#ff5464','M0 13h3v-3h2V8h2V6h2V4h2V2h2V0h2v3h-1v2h2v2h-3V6l-7 7H3v2H0z')
      const shield=glyph('#d0b9ff','M2 2h4V1h4v1h4v8h-2v2h-2v2H6v-2H4v-2H2zM5 5v4h2v2h2V9h2V5z')
      const empty={head:'cap',body:'coat',feet:'boots'}
      el.innerHTML=`<div class="doll"><div class="turntable"></div>
        <div class="loadout">${Object.entries(A.slots).map(([k,label])=>{
          const id=A.outfit[k],title=id?items[id][0]:label
          return '<button data-wear="'+k+'" title="'+title+'" aria-label="'+title+'" data-id="'+(id||'')+'" '+(!id?'disabled':'')+'>'+art(id||empty[k])+'</button>'
        }).join('')}</div></div>
        <div class="stock">
        <div class="reserves">${metric('Дублоны','<i>◈</i>',wallet)}${metric('Защита',shield,A.protection)}${metric('Патроны',art('ammo'),A.qty('ammo'))}${metric('Шприцы',med,doses)}${metric('Живчик',art('tea'),A.qty('tea'))}</div>
        <div class="compartments">
          ${compartments.map(({name,columns,ids})=>{
            const held=ids.filter(id=>A.qty(id))
            const rows=Math.max(3,Math.ceil(Math.max(held.length,ids.filter(id=>!A.collection?.[id]).length)/columns))
            return `<div role="group" aria-label="${name}" style="--cols:${columns}">
              <div class="compartmentTitle">${name}</div>
              <div class="tiles">
                ${held.map(id=>{
                  const active=Object.values(A.outfit).includes(id)||A.guns[A.weapon]===id
                  const count=active?'✓':A.qty(id)>1?A.qty(id):''
                  return `<button data-id="${id}" aria-label="${items[id][0]}" aria-pressed="${selected===id}">${art(id)}<small>${count}</small></button>`
                }).join('')}
                ${'<i aria-hidden="true"></i>'.repeat(rows*columns-held.length)}
              </div>
            </div>`
          }).join('')}
        </div>
        <div class="inspect"${selected||message?'':' hidden'}><div class="itemHeader"><strong>${name}${selected==='tea'?' ×'+A.qty('tea'):''}</strong><span class="boost" hidden></span></div>
        ${selected==='tea'&&!choose?'Можно выпить на острове.':desc}
        ${armor&&A.qty(selected)?' · Осталось '+A.state.hp[selected]:''}
        ${weapon>=1&&weapon!==2?' · Заряжено '+A.clips[weapon]:''}
        <div role="status">${message}</div>${action?'<button class="use" '+(insufficient?'disabled':'')+'>'+action+'</button>':''}</div></div>`
      if(selected==='hemp'){
        const recipes=document.createElement('div')
        recipes.className='patterns'
        for(const [id,cost] of Object.entries(A.patterns)){
          const button=document.createElement('button')
          button.disabled=A.qty('hemp')<cost||!!A.qty(id)
          button.innerHTML=art(id)+(A.qty(id)?'✓':'×'+cost)
          button.setAttribute('aria-label','Сшить · '+items[id][0]+' · '+cost)
          button.onclick=()=>{
            if(A.sew(id)){selected=id;message='Сшито';GearKit.sound('open');draw()}
          }
          recipes.append(button)
        }
        el.querySelector('.inspect').append(recipes)
      }
      updateEnergy()
      showModel(el)
      for(const b of el.querySelectorAll('[data-id]'))b.onclick=()=>{
        selected=selected===b.dataset.id?null:b.dataset.id;message='';GearKit.sound('tick');draw()
      }
      for(const button of el.querySelectorAll('.tiles button')){
        const id=button.dataset.id,slot=items[id][4]
        if(!slot)continue
        button.classList.add('wearable')
        const destination=el.querySelector('[data-wear="'+slot+'"]')
        button.onpointerdown=e=>{
          if(e.button!==0)return
          button.setPointerCapture(e.pointerId)
          let ghost
          button.onpointermove=move=>{
            if(!ghost&&Math.hypot(e.clientX-move.clientX,e.clientY-move.clientY)<8)return
            if(!ghost){
              ghost=document.createElement('div');ghost.className='packGhost';ghost.innerHTML=art(id)
              el.append(ghost);destination.classList.add('receiving')
            }
            ghost.style.left=move.clientX+'px';ghost.style.top=move.clientY+'px'
          }
          button.onpointerup=button.onlostpointercapture=button.onpointercancel=end=>{
            button.onpointermove=button.onpointerup=button.onlostpointercapture=button.onpointercancel=null
            if(!ghost)return
            ghost.remove();destination.classList.remove('receiving')
            const r=destination.getBoundingClientRect()
            if(end.type==='pointerup'&&end.clientX>=r.left&&end.clientX<=r.right&&end.clientY>=r.top&&end.clientY<=r.bottom){
              if(A.outfit[slot]!==id)A.wear(id)
              selected=id;message='';GearKit.sound('open');draw()
            }
          }
        }
      }
      if(action)el.querySelector('.use').onclick=()=>{
        if(selected==='berry'||selected==='apple'){
          if(!A.craft(selected,medKit))return
          message=selected==='apple'?'+1 Живчик':'+1 шприц'
          if(!A.qty(selected))selected=null
        }else if(selected==='tea'){
          const extra=A.thermalHearts;
          if(!A.drink())return
          message=extra?'Живчик действует · −1 доп. сердце':'Живчик действует'
        }else if(slot)A.wear(selected)
        else if(weapon>=0){A.pick(weapon);message='Оружие выбрано'}
        else{choose(bomb);message='Выбрано для броска'}
        GearKit.sound('open');draw()
      }
      globalThis.Go2UI?.restore(el,focus)
    }
    draw()
    {
      const other=document.createElement('div')
      other.className='stats supplies'
      other.textContent=Object.entries(loot).filter(([id,n])=>n&&id!=='Дублон').map(([id,n])=>id+' ×'+n).join(' · ')
      if(other.textContent)host.append(other)
    }
  }
  // Resting silhouettes, rather than a live rig or a generic steak. CoveArt bakes
  // each design into one shared coloured mesh; its first drop creates the prototype.
  function trophyMesh(art,id){
    return art(({box,bud,cone,rod})=>{
      const cream=0xf5dfaa,ink=0x392c39
      if(id==='crab'||id==='purple'){
        const reef=id==='purple',shell=reef?0x694483:0xcc653d,edge=reef?0xb380bf:0xffae70
        bud(shell,0,.148,0,.32,.14,reef?.295:.23)
        bud(edge,0,.248,-.01,.22,.038,.16)
        for(const s of [-1,1]){
          for(let k=0;k<3;k++){
            const z=-.16+.10*k
            rod(shell,[s*.18,.12,z],[s*(.33+.025*k),.075,z-.07],.034)
            rod(edge,[s*(.33+.025*k),.075,z-.07],[s*.38,.026,z+.012],.024)
          }
          const q=reef&&s<0?1.38:1
          bud(shell,s*.28,.14,.189,.107*q,.083*q,.135*q,0,s*.44)
          cone(edge,s*.25,.145,.31,.053,.13,.048,.96)
          bud(ink,s*.114,.18,.193,.026,.023,.025)
          if(reef)cone(0xdac6d5,s*.16,.296,-.12,.04,.12,.04)
        }
      }else if(id==='worm'){
        for(let k=0;k<10;k++){
          const a=k*.49,r=.27-k*.012
          bud(k%2?0x674256:0x9a6a67,Math.cos(a)*r,.101+k*.005,Math.sin(a)*r,.097,.085,.116,0,-a)
        }
        bud(0xc59e7f,.27,.11,.015,.11,.1,.09)
        box(0x584551,.27,.14,.086,.084,.025,.02)
      }else if(id==='coati'){
        bud(0x995032,0,.135,-.06,.153,.127,.234)
        bud(0x643227,0,.15,.142,.135,.113,.144)
        bud(cream,0,.114,.27,.078,.067,.117)
        bud(ink,0,.078,.372,.043,.039,.037)
        for(const s of [-1,1]){
          bud(0xa05639,s*.093,.242,.082,.054,.053,.041)
          bud(cream,s*.084,.19,.218,.048,.03,.044)
          box(ink,s*.085,.196,.255,.04,.012,.02)
          bud(ink,s*.127,.062,.105,.054,.038,.086)
        }
        const tip=t=>[.23+.24*Math.cos(t),.086,-.14+.26*Math.sin(t)]
        for(let i=0;i<10;i++)rod(i%2?0x462432:0xdd9958,tip(3+i*.4),tip(3.4+i*.4),.056)
      }else if(id==='dartfrog'){
        bud(0x1350a6,0,.113,-.035,.162,.11,.203)
        bud(0xff9a27,0,.151,.133,.16,.083,.106)
        for(const s of [-1,1]){
          bud(0x178ed0,.174*s,.092,-.088,.076,.064,.13,0,.61*s)
          rod(0x32d4db,[.22*s,.07,-.15],[.16*s,.045,.02],.035)
          bud(ink,s*.098,.196,.171,.051,.041,.046)
          bud(0xffbc28,s*.074,.195,-.04,.046,.026,.057)
        }
      }else if(id==='toad'){
        bud(0x546547,0,.13,0,.203,.12,.22);bud(0x8c9759,0,.16,.173,.181,.094,.105)
        for(const s of [-1,1]){
          bud(0x748348,.175*s,.095,-.08,.099,.085,.128,0,.51*s)
          rod(0x9ca05b,[.22*s,.07,-.15],[.16*s,.045,.02],.041)
          bud(0x687849,s*.115,.235,.17,.052,.045,.052)
          box(ink,.117*s,.243,.211,.052,.012,.014)
          bud(0xa6a369,s*.09,.235,-.04,.024,.021,.028)
        }
      }else if(id==='iguana'||id==='lizard'){
        const crest=id==='iguana',c=crest?0x668552:0xb98d55,bright=crest?0xd4b755:0xd9bf82
        bud(c,0,.125,0,.14,.106,.23);bud(bright,0,.103,.188,.107,.079,.12)
        bud(c,0,.16,.246,.112,.075,.122)
        const tail=[[0,.10,-.16],[.056,.08,-.29],[.192,.06,-.36],[.305,.047,-.28],[.314,.034,-.157]]
        for(let k=0;k<4;k++)rod(k%2?bright:c,tail[k],tail[k+1],.062-k*.012)
        for(const s of [-1,1]){
          for(const z of [.11,-.10])rod(c,[s*.09,.115,z],[s*.206,.04,z+.05],.031)
          box(ink,.088*s,.18,.273,.018,.012,.05)
        }
        if(crest)for(let k=0;k<7;k++)cone(bright,0,.241-k*.006,.21-k*.06,.033,.108-k*.006,.03)
        else for(let k=0;k<3;k++)box(0x866341,0,.218,.088-k*.065,.114,.014,.025)
      }else{
        const bun=id==='rabbit',hog=id==='hedgehog',c=bun?0xc2b1a3:hog?0x9b7756:0xb76335
        bud(c,0,.16,-.02,hog?.178:.155,.14,.217)
        bud(cream,0,.115,.187,.109,.075,.11)
        bud(c,0,.198,.154,.123,.097,.12);bud(ink,0,.122,.277,.033,.025,.029)
        for(const s of [-1,1]){
          bud(cream,s*.111,.063,.112,.051,.041,.093)
          box(ink,s*.105,.205,.211,.026,.014,.035)
          if(!hog){
            bud(c,s*.07,.265,.09,.047,bun?.054:.07,bun?.196:.055,bun?-.17:0,s*.23)
            if(bun)bud(0xd49d98,s*.072,.31,.065,.022,.015,.121,-.18,s*.23)
          }
        }
        if(hog)for(let k=0;k<27;k++){const a=k*2.4,r=Math.sqrt(k/27)
          cone(k%3?0x64503e:0xd9ba85,.145*r*Math.cos(a),.30-.065*r*r,-.06+.16*r*Math.sin(a),.035,.112,.036,-.62)}
        else if(bun)bud(cream,0,.142,-.227,.077,.064,.073)
        else{
          bud(0x814531,.07,.155,-.221,.108,.122,.159,0,-.52)
          bud(0xc8773f,.173,.219,-.173,.105,.15,.167,-.43,-.23)
          bud(0xe4aa67,.169,.31,-.051,.083,.086,.096)
        }
      }
    },A.catalog['game_'+id][0])
  }
  function world(T,scene,art,floor,sites,cedar,shore,trade,acquire){
    const group=new T.Group();scene.add(group)
    const button=document.createElement('button'),touch=globalThis.matchMedia?.('(pointer:coarse),(hover:none)')
    button.id='supply';button.hidden=true;document.getElementById('southBeachHud').append(button)
    const models={}
    for(const type of ['chest','barrel','cache','drop'])models[type]=art(({box,pole})=>{
      const iron=0x3d3040,gold=0xffc457,wood=0xb46737
      if(type==='drop'){
        // Loose cartridges in a canvas loop, with a bright brass rim.
        for(let i=-1;i<=1;i++){
          pole(gold,i*.135,.22,0,.059,.36,.059)
          pole(wood,i*.135,.42,0,.046,.09,.046)
          pole(iron,i*.135,.094,0,.065,.044,.065)
        }
        box(0x567451,0,.21,0,.44,.12,.15)
        pole(0xffed96,0,.025,0,.29,.035,.29)
      }else if(type==='barrel'){
        pole(wood,0,.48,0,.39,.96,.39)
        for(const y of [.12,.76,.95])pole(iron,0,y,0,.408,.075,.408)
        pole(gold,.14,.98,0,.068,.07,.068)
      }else{
        box(type==='cache'?0x58694b:wood,0,.36,0,1.18,.69,.76)
        box(iron,0,.48,0,1.22,.095,.8)
        for(const s of [-1,1])box(iron,s*.415,.36,0,.105,.74,.81)
        box(gold,0,.49,.42,.19,.225,.07)
        box(gold,0,.73,0,.34,.037,.24)
      }
    })
    models.carcass=art(({box,pole})=>{
      box(0x883342,0,.14,0,.41,.235,.29)
      box(0xd96852,-.04,.22,0,.27,.12,.258)
      pole(0xf8dfb2,.178,.274,0,.046,.26,.046,0,0,-.8)
      for(const z of [-.04,.04])box(0xffe6cd,.268,.357,z,.111,.094,.084)
    })
    const entries=[]
    let household=null,houseEntry=null
    // Native low-poly pickups distinguish household materials from ammunition.
    // The models are shared and built only when that item type is first seen.
    function householdModel(id){
      if(models[id])return models[id]
      models[id]=art(({box,bud,pole,rod})=>{
        const cloth=0x856941,thread=0xd6c493
        if(id==='houseCoin'){
          box(0x614436,0,.033,0,.42,.056,.34)
          pole(0xd38c37,0,.106,0,.154,.09,.154)
          pole(0xffcc61,0,.151,0,.128,.018,.128)
          box(0xffef99,0,.166,0,.088,.014,.088,0,.785)
        }else if(id==='houseHemp'){
          for(let n=0;n<7;n++){
            const x=(n-3)*.039,z=.045*Math.sin(n*2.41)
            rod(n%2?0xa9a059:0x668247,[x-.09,.105,z-.23],[x+.09,.15,z+.21],.036)
            for(const sign of [-1,1])bud(n%2?0x4d7041:0x829852,x+.11*sign,.20,z+.14,.077,.035,.16,0,sign*.59)
          }
          box(thread,0,.145,0,.39,.066,.085,0,.09)
          bud(thread,.18,.204,0,.048,.045,.044)
        }else{
          box(cloth,0,.055,0,.48,.073,.36,0,.09)
          const berry=id==='houseBerry'
          for(let n=0;n<(berry?7:2);n++){
            const x=berry?.149*Math.sin(n*2.4):.127*(2*n-1),z=berry?.102*Math.cos(n*2.4):.045*(1-2*n),r=berry?.072:.132
            bud(berry?(n%2?0xa52d48:0xd54d50):(n%2?0x977448:0xa84b3c),x,.10+r*.66,z,r,.82*r,r)
            if(!berry){
              pole(0x69402c,x,.23,z,.024,.105,.024)
              bud(0x84934a,x+.046,.27,z,.072,.022,.038)
              bud(0x67482e,x-.04,.16,z+.106,.051,.041,.045)
            }else bud(0xf39b8d,x-.023,.16,z,.021,.022,.019)
          }
        }
      },{houseCoin:'Дублон',houseHemp:'Связка волокна',houseBerry:'Клюква',houseApple:'Гнилые яблоки'}[id]||'Домашние припасы')
      return models[id]
    }
    function place(id,type,x,z,items,y=floor(x,z),room=false,house=null){
      if(id&&A.state.opened[id]===true)return
      if(type==='barrel'&&A.state.opened[id]==='broken')type='drop'
      const trophy=type==='drop' && items && Object.keys(items).find(k=>k!=='carcass'&&Object.hasOwn(A.gamePrices,k))
      if(trophy && !models[trophy])models[trophy]=trophyMesh(art,trophy.slice(5))
      const mesh=type==='shop'?Stalls.build(T,art,id):house?householdModel(house.model).clone():models[trophy || (items?.carcass?'carcass':type)].clone()
      mesh.position.set(x,y,z);mesh.castShadow=true
      if(type==='drop')mesh.rotation.y=.48
      if(house&&type==='chest')mesh.scale.setScalar(.76)
      group.add(mesh);const entry={id,type,mesh,items,room,house:house?.id||null};entries.push(entry);return entry
    }
    function near(id,type,[x,z],dx,dz,items){place(id,type,x+dx,z+dz,items)}
    const [marketX,marketZ,marketYaw=0]=sites.market
    const quay=place('quay','shop',marketX,marketZ,null)
    if(quay)quay.mesh.rotation.y=marketYaw
    if(sites.atelier){
      const [x,z,yaw]=sites.atelier,shop=place('atelier','shop',x,z,null)
      if(shop)shop.mesh.rotation.y=yaw
    }
    // The gate is at z=13 in the yard. Leave room inside it for the
    // 6.1 m camera approach as well as a clear path past the watchtower.
    near('wood','shop',sites.camp,4.65,-2.6)
    place('north','shop',cedar.X+31,cedar.Z+3,null)
    const stashes=[
      ['beach',7,-4,{ammo:6,cap:1}],['camp',-4,2,{frag:1,ammo:9}],
      ['marsh',3,1,{boots:1,smoke:1}],['sands',-3,1,{steel:1,ammo:12}],
      ['landing',2,2,{gold:1,c4:1}],['port',-3,-2,{ammo:10,fire:1}],
      ['fire',2,-3,{hide:1,ammo:8}],['west',0,-4,{flash:2,ammo:6}],
      ['noon',3,0,{helm:1,ammo:12}],['boat',-1,0,{fire:2,smoke:1}]]
    stashes.forEach(([site,x,z,items],i)=>near(site,['barrel','chest','cache'][i%3],sites[site],x,z,items))
    for(const [i,x] of [1010,1047,1122,1150].entries())place('coast'+i,'barrel',x,shore(x)-6,[{fire:1},{boots:1},{coat:1},{smoke:1}][i])
    place('pass','chest',cedar.X+25,cedar.Z+15,{snow:1,ammo:10})
    place('peak','cache',880,1905,{helm:1,flash:2})
    place('forest','chest',1104,2213,{pistol:1,ammo:8})
    let target,enabled=false,inside=false
    const shards=[],slat=art(({box})=>{
      box(0xa95533,0,0,0,.125,.51,.07);box(0xe4a457,0,.24,0,.129,.062,.074)
      box(0x413549,0,-.11,0,.134,.08,.079)
    })
    function remove(item){
      if(houseEntry===item)houseEntry=null
      group.remove(item.mesh)
      const i=entries.indexOf(item);if(i>=0)entries.splice(i,1)
    }
    function syncHouse(spot){
      const next=spot?.id||null
      if(next===household)return
      if(houseEntry)remove(houseEntry)
      household=next
      if(!spot||A.state.opened[next]===true)return
      houseEntry=place(next,spot.type,spot.x,spot.z,spot.items,spot.y,false,spot)
      if(houseEntry)houseEntry.prize=spot.prize
    }
    const fallen=[]
    function fall(enemy,restored=null){
      if(!enemy.root?.clone||enemy.worm||enemy.crab)return
      // Snapshot the pose before the enemy pool recycles the live rig.
      const body=enemy.root.clone(),p=enemy.p||enemy.root.position
      const bed=inside?p.y:floor(p.x,p.z)
      body.position.copy(p);body.visible=true;group.add(body)
      const air=!!enemy.air,eyes=[],colors=[],materials=new Map()
      // The living rig, including pooled reinforcements, keeps its materials.
      const shade=original=>{
        if(!original.color)return original
        if(!materials.has(original)){
          const mat=original.clone()
          materials.set(original,mat)
          colors.push([mat.color,mat.color.clone()])
        }
        return materials.get(original)
      }
      body.traverse(node=>{
        if(node.name==='eyelid')eyes.push(node)
        if(node.name==='combatCue')node.visible=false
        if(node.material)node.material=Array.isArray(node.material)?node.material.map(shade):shade(node.material)
      })
      const record={body,eyes,colors,materials,room:restored?.room||inside,age:restored?3.1:0,start:p.y,bed,air,angle:body.rotation.x};fallen.push(record)
      if(restored){body.rotation.x=-Math.PI/2;body.rotation.y=restored.yaw||0;for(const eye of eyes)eye.scale.y=.06;for(const [color,original] of colors)color.copy(original).multiplyScalar(.62)}
      if(typeof FieldStealth!=="undefined")FieldStealth.onDeath(enemy,record,restored)
      if(fallen.length>96){
        const i=fallen.findIndex(f=>!f.carried&&!f.flight),old=fallen.splice(Math.max(0,i),1)[0]
        if(typeof FieldStealth!=="undefined")FieldStealth.forget(old)
        group.remove(old.body)
        for(const mat of old.materials.values())mat.dispose()
      }
    }
    function toss(entry,from){
      entry.age=0;entry.from=from;entry.base=entry.mesh.position.y
      entry.mesh.rotation.y=Math.random()*6.28
    }
    function pendingMesh(id,record,from){
      const p=record.p;if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite))return;
      const entry=place(null,'drop',p[0],p[2],record.items,p[1],record.room||false);
      if(!entry)return;entry.pendingId=id;entry.prize=record.prize;entry.mesh.rotation.y=record.rotation||0;
      if(Number.isFinite(from))toss(entry,from);return entry;
    }
    function scatter(p,loot,prize){
      const a=Math.random()*6.28,x=p.x+.59*Math.cos(a),z=p.z+.59*Math.sin(a),y=inside?p.y:floor(x,z);
      const id=A.storeDrop({p:[x,y,z],items:loot,prize,room:inside,rotation:Math.random()*6.28});
      if(id)pendingMesh(id,A.state.pendingDrops[id],p.y+.54);
    }
    A.scatter=scatter
    A.drop=enemy=>{
      const trophy=A.trophyFor(enemy)
      if(trophy){
        scatter(enemy.p||enemy.root.position,{[trophy]:1})
        return
      }
      if(enemy.wild)return // A destructible such as a castle cask owns its own loot.
      fall(enemy)
      if(enemy.id01===0)return // The sentry has his own quest pickup.
      // A repopulated camp can be fought again but its permanent economy
      // cannot be farmed by deliberately resetting the same defenders.
      if(enemy.camp?.data?.cycle>0)return
      const roll=Math.random()
      const loot=enemy.air?{smoke:1}:roll<.09?{frag:1}:roll<.48?{ammo:2+Math.floor(Math.random()*3)}:{}
      scatter(enemy.p||enemy.root.position,loot,enemy.air?'Перо':'Дублон')
    }
    function smash(entry){
      const p=entry.mesh.position
      for(let i=0;i<9;i++){
        const m=slat.clone(),a=i*2.4,v=1.25+i%3*.83
        m.position.copy(p);m.position.y+=.49
        group.add(m);shards.push({m,base:p.y,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:1.75+i%4*.62,age:0})
      }
      entry.type='drop'
      group.remove(entry.mesh)
      entry.mesh=models.drop.clone();entry.mesh.position.copy(p);group.add(entry.mesh);toss(entry,p.y+.4)
      A.state.opened[entry.id]='broken';A.persist()
      GearKit.sound('pick')
    }
    // Melee uses the attack cone, bullets stop at the nearest stave.
    A.hitBarrels=(p,dir,range,ray=false)=>{
      if(inside)return false
      let nearest,limit=range
      for(const entry of entries){
        if(entry.type!=='barrel')continue
        const b=entry.mesh.position,x=b.x-p.x,z=b.z-p.z,h=b.y+.51-p.y
        if(ray){
          const t=x*dir.x+z*dir.z+h*dir.y
          const d=.55**2-x*x-z*z-h*h+t*t
          if(d<0||t<0)continue
          const hit=Math.max(0,t-Math.sqrt(d))
          if(hit<=limit){limit=hit;nearest=entry}
        }else if(Math.abs(h)<1.9){
          const d=Math.hypot(x,z)
          if(!dir){if(d<=range)smash(entry)}
          else if(d<limit+.39&&(d<.62||x*dir.x+z*dir.z>.34*d)){limit=d-.39;nearest=entry}
        }
      }
      if(!nearest)return false
      smash(nearest);return true
    }
    function collect(entry){
      if(entry.pendingId){
        let record,undoCoin;const before=A.claimSnapshot();
        const claim=()=>{record=A.claimDrop(entry.pendingId);if(record?.prize)undoCoin=acquire(record.prize)};
        try{if(globalThis.Go2Storage)Go2Storage.transaction(claim,{allowVolatile:true});else claim()}
        catch(error){A.restoreClaim(before);if(typeof undoCoin==='function')undoCoin();A.note?.('Добыча не сохранена · попробуй снова после восстановления');return}
        if(record)GearKit.sound('pick');remove(entry);return;
      }
      if(entry.id){
        if(A.state.opened[entry.id]===true){remove(entry);return}
        A.state.opened[entry.id]=true
      }
      // A coin-only house reward still needs to commit its opened marker.
      // Keep deterministic house chests distinct from random bonus world chests.
      if(entry.house&&entry.prize)A.persist()
      if(entry.prize)acquire(entry.prize)
      if(entry.type==='chest'||entry.type==='cache')A.chest(entry.items,entry.house?1:undefined)
      else if(Object.keys(entry.items).length)A.collect(entry.items)
      GearKit.sound(entry.type==='drop'?'pick':'open')
      remove(entry)
    }
    function take(){
      if(!enabled||!target||document.querySelector('dialog[open]')||!document.getElementById('southMenu').hidden)return
      if(target.type==='shop')return trade(target)
      collect(target);target=null;button.hidden=true
    }
    button.onclick=take
    addEventListener('keydown',e=>{
      if(target&&enabled&&e.code==='KeyE'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!document.querySelector('dialog[open]')){
        e.stopImmediatePropagation();e.preventDefault();take()
      }
    },true)
    const priority='#rescue:not([hidden]) button.gold:not([hidden]),#eyrie:not([hidden])>button:not([hidden]),#citadel:not([hidden]) #keepAct:not([hidden])'
    const update=(p,on,room,dt,house=null)=>{
      inside=room||false;enabled=on;target=null
      syncHouse(inside?null:house)
      // Stream the nearby meshes from the durable queue; do not cap items by
      // dropping the oldest ownership record. Old rooms stay dormant.
      if(on){
        const shown=new Set(entries.filter(e=>e.pendingId).map(e=>e.pendingId));
        for(const [id,rec] of Object.entries(A.state.pendingDrops||{}))if(!shown.has(id)&&rec.room===inside&&rec.p?.length===3&&Math.hypot(p.x-rec.p[0],p.z-rec.p[2])<145)pendingMesh(id,rec);
      }
      for(let i=shards.length-1;i>=0;i--){
        const s=shards[i],m=s.m
        s.age+=dt;m.position.x+=s.vx*dt;m.position.z+=s.vz*dt
        m.position.y=Math.max(s.base+.07,m.position.y+s.vy*dt);s.vy-=13*dt
        m.rotation.set(s.age*6,s.vx,s.age*s.vz*3)
        m.scale.setScalar(Math.min(1,Math.max(0,4-4*s.age)))
        if(s.age>=1){group.remove(m);shards.splice(i,1)}
      }
      for(let fIndex=fallen.length-1;fIndex>=0;fIndex--){
        const f=fallen[fIndex];if(f.retired){fallen.splice(fIndex,1);continue}
        const {body,bed,air}=f
        body.visible=f.room===inside&&Math.hypot(p.x-body.position.x,p.z-body.position.z)<78
        if(!on||f.age>3||f.carried||f.flight)continue
        const t=f.age+=dt,u=Math.min(1,t/(air?.65:.46))
        for(const eye of f.eyes)eye.scale.y=1-.94*Math.min(1,t/.16)
        for(const [color,original] of f.colors)color.copy(original).multiplyScalar(1-.38*u)
        body.rotation.x=f.angle+((air?Math.PI:-Math.PI/2)-f.angle)*u*u
        body.position.y=Math.max(bed+(air?.32:.41)*body.scale.x*u,f.start-6*t*t)
      }
      let min=Infinity
      for(let i=entries.length-1;i>=0;i--){
        const entry=entries[i]
        const q=entry.mesh.position,d=Math.hypot(p.x-q.x,p.z-q.z)
        const shop=entry.type==='shop'
        const belongs=entry.room===inside&&(!entry.house||entry.house===household)
        entry.mesh.visible=belongs&&d<140
        if(entry.pendingId&&(!belongs||d>155)){remove(entry);continue}
        if(shop&&on&&d<32){
          const dwarf=entry.mesh.children[1]
          dwarf.pose(performance.now()*.001)
          dwarf.position.y=1.32+.023*Math.sin(performance.now()*.003)
          const angle=entry.mesh.rotation.y
          const across=(p.x-q.x)*Math.cos(angle)-(p.z-q.z)*Math.sin(angle)
          dwarf.rotation.y=Math.max(-.55,Math.min(.55,across*.18))
        }
        if(entry.type==='barrel')continue
        if(entry.type==='drop'){
          if(!on||!belongs)continue
          if(entry.age!=null){
            const t=entry.age+=dt
            q.y=Math.max(entry.base,entry.from+2.7*t-8*t*t)
            if(q.y>entry.base){entry.mesh.rotation.y+=dt*6;continue}
            entry.age=null
          }
          if(d<(entry.house?1.12:1.85)&&Math.abs(q.y-p.y)<(entry.house?.9:1.6)&&!document.querySelector('dialog[open]'))collect(entry)
          continue
        }
        if(on&&entry.mesh.visible&&Math.abs(q.y-p.y)<(entry.house?.9:3)&&d<(shop?4:entry.house?1.78:2.4)&&d<min){target=entry;min=d}
      }
      if(target&&document.querySelector(priority))target=null
      button.hidden=!target
      if(target){
        const text=(touch?.matches?'':'E · ')+({shop:target.id==='atelier'?'KORDA · Одежда':'Торговать',chest:'Открыть сундук',cache:'Открыть тайник'}[target.type])
        if(button.textContent!==text)button.textContent=text
      }
    }
    update.hints=out=>{for(const entry of entries)if(entry.mesh.visible)out.push(entry.mesh.position)}
    update.group=group
    update.restoreBody=(rig,row)=>{if(!rig?.root||!row?.p)return;rig.root.position.fromArray(row.p);rig.root.rotation.y=row.yaw||0;fall({...rig,p:rig.root.position,role:row.role},row)}
    return update
  }
  function winter(avatar,mount,pause,T,make){
    const layers=[]
    const fit=rig=>dress(rig.head,rig.body,rig.legs,(parent,id,build)=>{
      const mesh=mount(parent,build)
      layers.push([mesh,id])
    })
    fit(avatar)
    preview(T,scene=>{
      const rig=make(scene,true)
      fit(rig)
      A.changed()
      return rig
    })
    A.changed=()=>{shields();for(const [mesh,id] of layers)mesh.visible=A.outfit[items[id][4]]===id}
    A.changed()
    const portrait=document.getElementById('portrait')
    portrait.setAttribute('role','button');portrait.tabIndex=0
    portrait.setAttribute('aria-label','Рюкзак Кнопика (R)')
    function open(){
      if(document.querySelector('dialog[open]')||document.body.classList.contains('sailing'))return
      pause(true)
      const dialog=document.createElement('dialog')
      dialog.id='folio';dialog.className='satchel'
      dialog.innerHTML='<div class="bar">РЮКЗАК<button aria-label="Закрыть">×</button></div><div class="pack"></div>'
      document.body.append(dialog)
      dialog.onclose=()=>{dialog.remove();pause(false)}
      dialog.querySelector('button').onclick=()=>dialog.close()
      render(dialog.querySelector('.pack'),{},null)
      dialog.showModal()
    }
    portrait.onclick=open
    addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return
      const dialog=document.getElementById('folio'),bag=e.code==='KeyR'||e.code==='KeyI'
      if(dialog){e.stopImmediatePropagation();if(bag&&!e.repeat)dialog.close()}
      else if(!e.repeat&&(bag||e.target===portrait&&e.key==='Enter')&&!document.body.matches('.flying,.at-title')){
        e.preventDefault();e.stopImmediatePropagation();open()
      }
    },true)
  }
  return {garment,boutique,shields,dress,render,world,winter,preview}
})()
