// The shelves, carved tags, merchant and wares live on the street.
const Stalls=(()=>{
  const shops={
    atelier:['KORDA',0x127871,0xffdb94],
    quay:['Медный якорь · Боцман',0xa4343d,0xfbc176,'uzi','coat','cap','volley','carbine'],
    wood:['Под лисичкой · Боровик',0x156958,0xf4bc53,'revolver','hide','boots','flash','fire'],
    north:['Полярная звезда · Иней',0x384d8c,0xacebff,'c4','snow','helm','gold','steel']
  }
  const dark=0x291e32,brass=0xffbd51,bone=0xffe6bc
  const titles={carbine:'Карабин',twin:'Обрез',pistol:'Пистолет',ammo:'9 мм ×20',frag:'Оскол.',smoke:'Дым',tea:'Живчик',uzi:'УЗИ',fire:'Огонь',
    flash:'Вспышка',revolver:'Револьв.',volley:'Тройник',c4:'С4',coat:'Куртка',cap:'Кепка',helm:'Шлем',
    boots:'Сапоги',hide:'Кожа',snow:'Снегоступы',gold:'Панцирь',steel:'Кольчуга'}
  function layout(id){
    const [,,,feature,...upper]=shops[id]
    const display=id==='atelier'?['summit','alpine','aviator','canyon','tide','skipper','varsity','street','glacier','officer']:
      ['ammo',id==='wood'?'twin':'pistol',feature,'frag','smoke','tea',...upper]
    return display.map((key,i)=>{
      const high=i>=6
      return {key,high,x:(high?[-2.00,-1.19,1.19,2][i-6]:(i-2.5)*.81),y:high?1.794:1.041,z:high?-.018:.715}
    })
  }
  // Lettering is on the angled wooden lip, not on floating screen controls.
  // Bake all ten plaques into one map and one mesh. It shares the shop's LOD.
  function labels(T,slots){
    const w=168,h=40,canvas=document.createElement('canvas')
    canvas.width=w*2;canvas.height=h*5
    const ctx=canvas.getContext('2d')
    const pos=[],uv=[],index=[]
    slots.forEach(({x,y,z,key},i)=>{
      const left=w*(i%2),top=Math.floor(i/2)*h
      ctx.save();ctx.translate(left,top)
      ctx.fillStyle='#2c1e27';ctx.fillRect(0,0,w,h)
      ctx.fillStyle='#54332a';ctx.fillRect(0,0,w,3)
      ctx.fillStyle='#ffedbe';ctx.font='bold 24px Tiny, sans-serif'
      ctx.textBaseline='middle'
      ctx.fillText(titles[key]||Arsenal.catalog[key][0].split(' «')[0],5,21,105)
      ctx.fillStyle='#ed8f35';ctx.fillRect(115,13,12,16)
      ctx.fillStyle='#ffcf49';ctx.fillRect(115,11,10,15)
      ctx.fillStyle='#fff4a8';ctx.fillRect(116,12,4,9)
      ctx.fillStyle='#ffcf54';ctx.textAlign='right'
      ctx.fillText(Arsenal.catalog[key][1],165,21,35)
      ctx.restore()
      const a=i%2/2,b=1-Math.floor(i/2)/5,k=i*4
      for(const s of [-1,1])for(const side of [-1,1])
        pos.push(x+side*.382,y-.115+s*.091,z+.337-s*.029)
      uv.push(a,b-.2,a+.5,b-.2,a,b,a+.5,b)
      index.push(k,k+1,k+2,k+2,k+1,k+3)
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.magFilter=T.NearestFilter
    const m=new T.Mesh(g,new T.MeshBasicMaterial({map,toneMapped:false}))
    m.name='Латунные ценники'
    return m
  }
  function merchant(T,art,id,cloth,trim){
    const wood=id==='wood',snow=id==='north'
    const beard=snow?0xcadbea:wood?0xce652c:0x754133
    const tips=snow?0xfff7dc:wood?0xffaa53:0xcb7b46
    const shadow=snow?0x7183af:wood?0x923823:0x402437
    const skin=0xffb76e,blush=0xf0845b
    const body=art(({box,bud,pole,rod})=>{
      bud(cloth,0,.135,-.012,.491,.425,.354)
      box(0x653630,0,.121,.281,.452,.378,.132)
      for(const s of [-1,1]){
        bud(cloth,s*.408,.193,.111,.166,.23,.184)
        rod(0x99482e,[s*.34,.34,.155],[s*.158,.098,.349],.058)
        bud(brass,s*.224,.207,.335,.037,.036,.025)
      }
    })
    const head=art(({box,bud,pole,rod,tri})=>{
      // Taper the planes of the cheeks and the knitted cap towards its tassel.
      function loft(rings){
        let last
        for(const [color,y,r,d,x=0] of rings){
          const row=[]
          for(let i=0;i<16;i++){
            const a=i*Math.PI/8
            row.push([x+r*Math.sin(a),y,d*Math.cos(a)])
          }
          if(last)for(let i=0;i<16;i++){
            const j=(i+1)%16
            tri(color,last[i],last[j],row[i]);tri(color,last[j],row[j],row[i])
          }
          last=row
        }
      }
      loft([[skin,-.29,.21,.23],[blush,-.159,.434,.34],[skin,.046,.452,.39],[skin,.222,.385,.339]])
      for(const s of [-1,1]){
        bud(blush,s*.427,-.037,0,.133,.141,.116)
        bud(skin,s*.445,-.022,.028,.104,.104,.102)
        bud(blush,s*.488,-.047,.113,.039,.06,.021)
        if(!wood&&s<0)bud(brass,-.457,-.143,.047,.05,.077,.034)
        bud(shadow,s*.38,-.085,.137,.095,.246,.115)
        bud(beard,s*.397,.04,.143,.093,.194,.103)
        bud(0xf8885a,s*.292,-.087,.272,.096,.067,.053)
        for(let i=0;i<3;i++)box(0xb24b37,s*(.265+i*.032),-.094+.017*(i%2),.325,.014,.016,.018)
        bud(beard,s*.198,.123,.349,.144,.052,.059,0,0,s*.113)
        bud(tips,s*.185,.145,.384,.112,.028,.026,0,0,s*.113)
      }
      // Individual curls and two side braids, with a bright edge on the left.
      bud(shadow,0,-.303,.135,.412,.303,.216)
      for(let j=-4;j<=4;j++){
        const l=.512-.015*j*j,x=j*.081,z=.355-.011*j*j
        bud(j%2?shadow:beard,x,-.157-l*.47,z,.101,l*.55,.079,0,0,-j*.046)
        bud(beard,x-.001,-.137-l*.47,z+.021,.081,l*.5,.078,0,0,-j*.046)
        bud(tips,x-.028,-.143-l*.37,z+.083,.027,l*.29,.029,0,0,-j*.046)
        if(Math.abs(j)===3)pole(trim,x,-.453,z+.015,.078,.054,.084)
      }
      bud(dark,0,-.246,.427,.121,.056,.031)
      for(const s of [-1,1]){
        bud(tips,s*.133,-.194,.434,.172,.074,.093,0,0,-s*.245)
        bud(tips,s*.268,-.199,.391,.103,.057,.061,0,0,s*.33)
      }
      bud(blush,0,-.088,.432,.139,.109,.114)
      bud(0xffc383,-.031,-.052,.517,.077,.039,.028)
      loft([[cloth,.189,.457,.411],[cloth,.311,.464,.416],[cloth,.45,.377,.345,.033],
        [cloth,.59,.266,.253,.107],[cloth,.671,.157,.16,.224],[cloth,.638,.052,.07,.421]])
      pole(shadow,0,.218,0,.476,.112,.419)
      pole(trim,0,.244,0,.484,.086,.422)
      for(let i=-5;i<=5;i++){
        const a=i*.28
        box(cloth,.478*Math.sin(a),.238,.423*Math.cos(a),.044,.045,.02,0,a,.785)
        if(snow)bud(bone,.453*Math.sin(a),.195,.402*Math.cos(a),.083,.058,.066)
      }
      bud(trim,.442,.578,0,.104,.114,.111)
      bud(bone,.411,.611,.07,.043,.045,.041)
      if(wood){
        rod(brass,[-.234,.324,.331],[-.359,.59,.229],.019)
        for(let j=0;j<4;j++)bud(j%2?0xa9d743:0x54a650,-.242-j*.046,.354+j*.064,.316-j*.02,.074,.094,.035,0,0,.51)
      }else if(snow){
        for(let j=0;j<3;j++)box(bone,0,.389,.39,.032,.222,.038,0,0,j*Math.PI/3)
      }else{
        box(brass,0,.399,.402,.035,.203,.04)
        box(brass,0,.453,.4,.131,.034,.044)
        for(const s of [-1,1])rod(brass,[0,.303,.405],[s*.105,.377,.396],.022)
      }
    })
    const eyes=art(({bud,box})=>{
      for(const s of [-1,1]){
        bud(dark,s*.191,0,.36,.078,.093,.056)
        bud(0x593337,s*.193,-.014,.403,.053,.066,.029)
        bud(0x221b2c,s*.193,.009,.416,.046,.057,.024)
        box(0xfff9d7,s*.191-.018,.035,.442,.037,.041,.016)
        box(0xecc17e,s*.191+.023,-.026,.438,.019,.016,.012)
      }
    })
    eyes.position.y=.006;head.add(eyes)
    head.position.y=.659;body.add(head)
    const hands=[-1,1].map(s=>{
      const hand=art(({bud,pole})=>{
        pole(trim,0,0,0,.147,.069,.147)
        bud(skin,0,-.071,.069,.136,.111,.137)
        for(let j=-1;j<=1;j++)bud(skin,j*.066,-.108,.158,.046,.076,.057)
        bud(blush,-s*.098,-.084,.119,.052,.069,.058)
      })
      hand.position.set(s*.484,.193,.24);body.add(hand)
      return hand
    })
    body.pose=(age,nod=0)=>{
      eyes.scale.y=Math.max(.08,Math.min(1,Math.abs(age%3.92-3.1)*12))
      head.rotation.z=.044*Math.sin(age*1.6);head.rotation.x=.18*nod
      hands[1].position.y=.193+nod*.247
      hands[1].rotation.z=-nod*.63
    }
    body.position.set(0,1.32,-.381)
    body.castShadow=head.castShadow=true
    return body
  }
  function build(T,art,id){
    const [,cloth,trim]=shops[id],root=new T.Group(),slots=layout(id)
    root.name=shops[id][0]
    const north=id==='north',wood=id==='wood'
    const timber=north?0x674039:wood?0x74422b:0x8e482c
    const velvet=north?0x192640:wood?0x153539:0x372037
    const copper=0xb46937
    // Gentle lantern fill keeps the samples identifiable at night and in shade.
    const surface=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
    surface.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*vec3(1.,.89,.77),.43);
        #include <opaque_fragment>
      `)
    }
    function carved(fn){
      const mesh=art(fn,'Лавка')
      mesh.material=surface
      return mesh
    }
    const counter=carved(({box,pole,bud,rod})=>{
      if(id==='atelier'){
        // Enamel sign and pixel lettering in relief, visible from the street.
        box(0x152536,0,3.257,.273,3.62,.695,.168)
        for(const y of [2.945,3.569])box(brass,0,y,.369,3.62,.037,.026)
        const letters=[[17,18,20,24,20,18,17],[14,17,17,17,17,17,14],[30,17,17,30,20,18,17],[30,17,17,17,17,17,30],[14,17,17,31,17,17,17]]
        letters.forEach((rows,i)=>rows.forEach((bits,j)=>{
          for(let k=0;k<5;k++)if(bits&(16>>k))box(bone,(i-2)*.49+(k-2)*.071,3.257+(.07*(3-j)),.374,.073,.072,.052)
        }))
        for(const side of [-1,1]){
          const x=side*1.467
          box(cloth,x,3.252,.378,.199,.292,.05)
          box(cloth,x,3.333,.378,.35,.112,.05)
          box(brass,x,3.367,.412,.09,.062,.025)
        }
      }
      if(id==='quay'){
        // Match the sloping limestone paving on the fountain square.
        box(0x9b8166,0,-.106,.063,5.24,.284,2.088)
        for(let i=-3;i<=3;i++)box(i%2?0xd5c3a9:0xe1cba5,i*.752,.043,.063,.742,.066,2.126)
      }
      box(timber,0,.42,.172,4.92,.84,1.63)
      // Dark slatted back and side panels isolate the stock from the road.
      for(let j=-12;j<=12;j++){
        const x=j*.194
        box(j%2?0x482933:0x523037,x,1.89,-.858,.19,2.24,.104)
        box(j%2?timber:0x6a392a,x,.431,1.002,.184,.814,.054)
        for(const y of [.137,.708])box(copper,x,y,1.035,.037,.036,.023)
      }
      box(velvet,0,1.36,-.736,4.87,1.51,.104)
      for(const s of [-1,1]){
        box(velvet,s*1.602,2.125,-.412,1.617,1.4,.098)
        for(const x of [.774,1.589,2.409]){
          box(timber,s*x,2.115,-.339,.063,1.348,.2)
          box(copper,s*x,2.316,-.223,.022,.794,.037)
        }
        box(timber,s*1.594,1.516,-.012,1.656,.479,.592)
        box(dark,s*1.594,1.22,-.012,1.656,.256,.632)
        box(0x482936,s*1.594,2.679,-.123,1.689,.12,.559)
        box(copper,s*1.594,2.713,.167,1.694,.053,.041)
        const x=s*2.514
        box(dark,x,1.612,-.194,.197,3.224,.242)
        box(timber,x,1.608,-.077,.144,3.214,.062)
        box(copper,x,1.669,-.033,.036,2.947,.033)
        for(const y of [.14,1.08,1.646,2.58,2.911])box(brass,x,y,-.151,.214,.066,.302)
        rod(timber,[x,2.644,-.122],[s*1.94,3.129,-.211],.09)
        // Brass lanterns flank the keeper, away from the head and price tags.
        const lampX=s*.727
        rod(brass,[lampX,2.66,-.274],[lampX,3.09,-.274],.019)
        for(const y of [2.403,2.687])pole(dark,lampX,y,-.274,.137,.063,.133)
        pole(0xff9a32,lampX,2.54,-.274,.111,.251,.11)
        box(0xffe477,lampX,2.555,-.183,.124,.213,.043)
        box(0xfff9c6,lampX-.017,2.563,-.157,.041,.148,.029)
        for(let j=0;j<4;j++)rod(brass,[lampX+.089*Math.sin(j*1.57),2.402,-.274+.089*Math.cos(j*1.57)],
          [lampX+.089*Math.sin(j*1.57),2.685,-.274+.089*Math.cos(j*1.57)],.014)
        // Different trim, matching each merchant's hat.
        for(let j=0;j<3;j++){
          const a=s*(1.025+j*.56)
          if(north)for(let k=0;k<3;k++)box(bone,a,2.835,-.026,.028,.205,.048,0,0,k*1.047)
          else if(wood){
            for(const sign of [-1,1])bud(sign>0?0x7bab39:0x509142,a+sign*.057,2.831,-.031,.066,.134,.045,0,0,-sign*.71)
            bud(0xff8a30,a,2.806,.03,.044,.055,.041)
          }else{
            box(brass,a,2.839,-.034,.029,.193,.025)
            for(const side of [-1,1])rod(brass,[a,2.747,-.034],[a+side*.093,2.819,-.034],.019)
          }
        }
        for(let j=0;j<4;j++)box(cloth,s*(.42+j*.498),.463,1.048,.418,.542,.065)
      }
      // Continuous counter, deep edge, inlaid brass strips and dark fabric pads.
      box(dark,0,.918,.182,5.044,.194,1.659)
      box(copper,0,.805,1.042,5.128,.076,.084)
      box(brass,0,.768,1.076,5.081,.018,.02)
      box(timber,0,1.245,-.324,1.498,.21,.458)
      box(cloth,0,1.216,-.062,1.521,.272,.091)
      for(const {x,y,z} of slots){
        box(dark,x,y-.097,z,.801,.183,.637)
        box(copper,x,y-.018,z,.786,.034,.608)
        box(velvet,x,y+.002,z,.749,.024,.572)
        for(const s of [-1,1])box(trim,x+.366*s,y+.021,z+.253,.036,.014,.063)
        box(brass,x,y-.118,z+.3,.794,.216,.04,-.31)
      }
      for(let j=-7;j<=7;j++){
        const x=j*.359,c=j%2?cloth:trim
        for(let k=0;k<7;k++){
          box(c,x,3.376-k*.056,k*.19-1.024,.362,.096,.219,.273)
          if(north)box(0xe4f6ff,x,3.467-k*.056,k*.19-1.035,.36,.078,.216,.26)
        }
        box(c,x,2.921,.196,.358,.165,.075)
        box(c,x,2.831,.196,.268,.071,.074)
        box(copper,x,2.784,.194,.117,.045,.072)
      }
    })
    counter.castShadow=true
    counter.add(labels(T,slots))
    root.add(counter,merchant(T,carved,id,cloth,trim))
    for(const {key,x,y,z} of slots){
      const item=carved(api=>id==='atelier'?Locker.garment(key,api):StockArt.model(key,api))
      const pivot=new T.Group()
      pivot.name=key;pivot.add(item);root.add(pivot)
      const bounds=new T.Box3().setFromObject(item),size=bounds.getSize(new T.Vector3())
      const scale=Math.min(.655/size.x,.553/size.y,.533/size.z)
      item.scale.setScalar(scale)
      item.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale)
      pivot.position.set(x,y+.019+size.y*scale/2,z)
      pivot.rotation.y=-.19
      pivot.castShadow=item.castShadow=true
    }
    return root
  }
  // Borrow the island camera loop while trading. Project the pick targets
  // from the real merchandise, including the perspective of the upper row.
  function open(T,entry,from,hero,loot,save,finish){
    const model=entry.mesh,[,seller,...goods]=model.children
    // Aim the camera and touch targets along the same shop front, including
    // the rotated street grid in Rakushki. Shelves are fixed while trading.
    const at=(x,y,z)=>model.localToWorld(new T.Vector3(x,y,z))
    const base=goods.map(m=>m.position.y),origin=at(0,0,0)
    const places=layout(entry.id).map(({x,y,z})=>[
      at(x,y-.115,z+.337),at(x+.384,y-.115,z+.337),at(x,y+.614,z)
    ])
    const camera=new T.PerspectiveCamera(42,1,.05,1100)
    camera.focusPoint=origin.clone()
    camera.photo=true
    camera.shopFocus=new T.Vector2()
    const start=from.position.clone(),rotation=from.quaternion.clone()
    const aim=at(0,1.51,0)
    const end=at(0,3.59,6.1)
    const before=hero.visible
    const layer=document.createElement('div')
    layer.id='streetMarket'
    layer.innerHTML='<button class="leave" aria-label="Отойти от лавки">×</button><output></output>'
    const [exit,info]=layer.children
    document.body.classList.add('landing')
    document.body.append(layer)
    let selected=-1,age=0,wave=-2,leaving=false
    const leave=()=>{leaving=true}
    exit.onclick=leave
    const balance=()=>Number(loot.Дублон||0)
    const describe=(id,note='')=>{
      const [name,price,count,desc,,hp]=Arsenal.catalog[id]
      const verb=hp&&Arsenal.qty(id)&&Arsenal.state.hp[id]<hp?'Починить':'Купить'
      info.textContent=name+(count>1?' ×'+count:'')+' · '+(note||desc+' · Ещё раз — '+verb.toLowerCase()+' за '+price)+'　◈ '+balance()
    }
    info.textContent=shops[entry.id][0]+' · Выбери товар　◈ '+balance()
    let buyer=null
    if(Arsenal.gameQuote().count){
      const sell=document.createElement('button')
      sell.className='sellGame'
      sell.setAttribute('aria-keyshortcuts','B')
      sell.title='Скупщик · B'
      sell.textContent='Скупщик · '+Arsenal.gameQuote().count
      layer.append(sell)
      const closeBuyer=()=>{
        buyer?.remove();buyer=null
        layer.classList.remove('selling')
        sell.textContent='Скупщик · '+Arsenal.gameQuote().count
        sell.hidden=!Arsenal.gameQuote().count
        if(!sell.hidden)info.textContent=shops[entry.id][0]+'　◈ '+balance()
        if(!sell.hidden)sell.focus()
      }
      sell.onclick=()=>{
        if(leaving||age<.85)return
        if(buyer)return closeBuyer()
        selected=-1
        buyer=document.createElement('section')
        buyer.className='buyer'
        buyer.innerHTML='<header>Скупщик <small></small></header><div></div><button>Продать всё</button>'
        layer.append(buyer);layer.classList.add('selling')
        sell.textContent='‹ К товарам'
        const [header,list,all]=buyer.children
        function refresh(){
          const lot=Arsenal.gameQuote()
          header.firstElementChild.textContent='◈ '+balance()
          all.textContent='Продать всё ×'+lot.count+'   ◈ '+lot.value
          list.replaceChildren()
          for(const [id,price] of Object.entries(Arsenal.gamePrices)){
            const count=Arsenal.qty(id)
            if(!count)continue
            const row=document.createElement('button')
            row.innerHTML=GearKit.icon(id)+'<span>'+Arsenal.catalog[id][0]+' ×'+count+'</span><b>Продать 1　◈ '+price+'</b>'
            row.onclick=()=>trade(id)
            list.append(row)
          }
        }
        function trade(id){
          if(!buyer||leaving)return
          const coins=Arsenal.sellGame(id)
          if(!coins)return
          loot.Дублон=balance()+coins;save()
          info.textContent='Продано · +'+coins+' ◈　Баланс '+balance()+' ◈'
          GearKit.sound('pick')
          const remaining=Arsenal.gameQuote().count
          if(!remaining)return closeBuyer()
          const index=Array.from(list.children).indexOf(document.activeElement)
          refresh()
          if(index>=0)list.children[Math.min(index,list.children.length-1)].focus({preventScroll:true})
        }
        all.onclick=()=>trade()
        refresh()
        list.firstElementChild.focus()
        info.textContent='Выбери тушку для продажи'
      }
    }
    function pick(i){
      if(leaving||age<.85)return
      const id=goods[i].name
      if(selected!==i){
        selected=i;describe(id);GearKit.sound('open')
        return
      }
      const wallet=balance(),price=Arsenal.catalog[id][1]
      if(wallet<price)return describe(id,'Не хватает дублонов')
      if(!Arsenal.buy(id,wallet))return describe(id,'Уже есть')
      loot.Дублон=wallet-price;save();wave=age
      GearKit.sound('pick');describe(id,'В рюкзаке · '+Arsenal.qty(id)+(id==='tea'?' · Выпить · кнопка с бутылкой':''))
    }
    const tags=goods.map(({name},i)=>{
      const hit=document.createElement('button')
      hit.className='goods'
      const [label,price]=Arsenal.catalog[name]
      hit.ariaLabel=label+' · '+price+' дубл.'
      hit.innerHTML='<span>'+titles[name]+'<b>'+price+'</b></span>'
      hit.onclick=()=>pick(i)
      layer.append(hit);return hit
    })
    function key(e){
      e.stopImmediatePropagation();e.preventDefault()
      if(e.repeat)return
      if(e.code==='KeyB')return layer.querySelector('.sellGame:not([hidden])')?.click()
      if(buyer){
        if(e.code==='Escape'||e.code==='KeyE')return layer.querySelector('.sellGame').click()
        const buttons=[...buyer.querySelectorAll('button')]
        const index=buttons.indexOf(document.activeElement)
        if(e.code==='Space'||e.code==='Enter')buttons[index]?.click()
        else if(['Tab','ArrowUp','ArrowDown'].includes(e.code)){
          const step=e.shiftKey||e.code==='ArrowUp'?-1:1
          buttons[(index+step+buttons.length)%buttons.length].focus()
        }
        return
      }
      if(e.code==='Escape'||e.code==='KeyE')leave()
      else if(e.code==='Enter'||e.code==='Space')pick(Math.max(0,selected))
      else if(e.code.startsWith('Arrow')){
        const left=e.code==='ArrowLeft',right=e.code==='ArrowRight',i=selected
        if(i<0)pick(0)
        else if(left||right){
          const n=i<6?6:4,offset=i<6?0:6
          pick(offset+(i-offset+n+(right?1:-1))%n)
        }else if(e.code==='ArrowUp'&&i<6)pick([6,7,7,8,8,9][i])
        else if(e.code==='ArrowDown'&&i>=6)pick([0,1,4,5][i-6])
      }
    }
    addEventListener('keydown',key,true)
    let progress=0
    return {tick(dt){
      age+=dt
      progress=Math.min(1,progress+(leaving?-1.65:1.13)*dt)
      if(progress<=0&&leaving){
        hero.visible=before
        layer.remove();document.body.classList.remove('landing')
        removeEventListener('keydown',key,true)
        goods.forEach((m,i)=>{m.position.y=base[i];m.rotation.y=-.19;m.scale.setScalar(1)})
        seller.rotation.x=0;seller.pose(0);finish();return null
      }
      const u=progress*progress*(3-2*progress)
      hero.visible=before&&u<.44
      const aspect=camera.aspect=innerWidth/innerHeight
      camera.position.copy(end);camera.lookAt(aim)
      camera.quaternion.slerp(rotation,1-u)
      camera.position.lerp(start,1-u)
      camera.position.y+=Math.sin(Math.PI*u)*.85
      const fov=2*Math.atan(Math.max(1.576,3.06/aspect)/end.distanceTo(aim))*180/Math.PI
      const initial=from.fov||2*Math.atan((from.top-from.bottom)/(2*from.zoom*start.distanceTo(hero.position)))*180/Math.PI
      camera.fov=initial+(fov-initial)*u
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      // Keep the entire shop, from the front labels to the canopy, in focus.
      const distance=-aim.clone().applyMatrix4(camera.matrixWorldInverse).z
      camera.shopFocus.set(distance+1.05,Math.max(0,(u-.32)/.68))
      const nod=Math.sin(Math.min(1,(age-wave)/.56)*Math.PI)
      seller.position.y=1.32+.023*Math.sin(age*3)
      seller.rotation.y=selected<0?Math.sin(age)*.124:goods[selected].position.x*.17
      seller.rotation.x=.083*nod;seller.pose(age,nod)
      layer.style.opacity=String(Math.min(1,u*2))
      layer.classList.toggle('focused',u>.98)
      goods.forEach((m,i)=>{
        const on=i===selected
        m.position.y=base[i]+(on?.071+.02*Math.sin(age*4)+.09*nod:0)
        m.rotation.y=on?.34*Math.sin(age*1.73):-.19
        m.scale.setScalar(on?1.085:1)
        tags[i].setAttribute('aria-pressed',String(on))
        // Reprint each tag at display resolution on its 3D plaque. The same
        // projected bounds catch taps on both the object and its price.
        const [point,right,worldTop]=places[i].map(p=>p.clone().project(camera))
        const width=(right.x-point.x)*innerWidth
        Object.assign(tags[i].style,{left:(point.x+1)*50+'%',top:(1-point.y)*50+'%',
          width:width+'px',height:Math.max(0,(worldTop.y-point.y)*innerHeight*.5+width*.12)+'px',
          fontSize:Math.min(23,width*.153)+'px'})
        tags[i].style.setProperty('--plaque',width*.243+'px')
      })
      return camera
    }}
  }
  return {build,open,layout}
})()
