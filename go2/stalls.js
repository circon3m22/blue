// Built once per village. The close camera shares the very same geometries.
const Stalls=(()=>{
  const shops={
    quay:['Медный якорь · Боцман',0xbd4144,0xffd686,'fire','coat','uzi','cap','flash'],
    wood:['Под лисичкой · Боровик',0x257265,0xf6be58,'smoke','hide','boots','cap','fire'],
    north:['Полярная звезда · Иней',0x445696,0xacebff,'snow','helm','gold','steel','c4']
  }
  const tea=['Пряный чай',2,1,'+18% к бегу на острове на 3 минуты']
  const dark=0x34233c,brass=0xffbd51,bone=0xffe6bc
  function build(T,art,id,dress){
    const [,cloth,trim,...special]=shops[id],root=new T.Group()
    const stock=['ammo','frag','pistol','tea','smoke',...special]
    if(id==='wood')stock[4]='flash'
    const timber=id==='north'?0x563647:id==='wood'?0x73442e:0x9d5030
    root.add(art(({box,pole,bud,rod})=>{
      box(timber,0,.49,.18,3.8,.96,1.35)
      for(let j=-9;j<=9;j++){
        const x=j*.2
        box(j%2?timber:0x844732,x,.49,.87,.19,.95,.05)
        for(const y of [.13,.84])box(brass,x,y,.91,.033,.033,.024)
      }
      for(const y of [.06,.94])box(dark,0,y,.19,3.98,.1,1.51)
      for(const s of [-1,1]){
        box(timber,s*1.89,1.63,-.49,.15,3.26,.16)
        rod(timber,[s*1.89,2,-.49],[s*1.4,3.16,-.49],.085)
        for(const y of [1.1,2.42])box(brass,s*1.89,y,-.49,.18,.09,.19)
        const x=s*1.66
        box(dark,x,2.68,-.33,.038,.96,.038)
        box(0xffda73,x,2.13,-.33,.19,.26,.18)
        for(const y of [1.98,2.28])box(dark,x,y,-.33,.26,.063,.24)
        for(let i=0;i<3;i++){
          const a=s*(1.22-i*.27)
          box(cloth,a,.61,.92,.24,.66-i*.09,.044)
          box(trim,a,.6,.95,.12,.12,.03)
        }
      }
      for(let j=-6;j<=6;j++){
        const x=j*.33,c=j%2?cloth:trim
        for(let k=0;k<6;k++)box(c,x,3.39-k*.065,k*.24-1.09,.333,.105,.25)
        box(c,x,2.98,.23,.33,.2,.08)
        box(c,x,2.86,.23,.21,.08,.08)
        if(id==='north')box(0xe4f6ff,x,3.48,-.93,.34,.15,.65)
      }
      // Relief on the fascia
      for(let j=-3;j<=3;j++){
        const x=j*.09
        box(trim,x,.52+.017*j*j,.95,.091,.092,.06)
        if(id==='north')box(bone,x,.52-.017*j*j,.95,.091,.092,.06)
        if(id==='wood')box(0xfc7041,x,.71-.012*j*j,.95,.09,.14,.06)
      }
      box(brass,0,.54,.97,.09,.53,.06)
      for(let row=0;row<2;row++){
        box(timber,0,1.01+row*.16,.58-row*.65,3.77,.08+row*.32,.63)
        for(let j=-2;j<=2;j++)box(j%2?cloth:trim,j*.73,1.06+row*.32,.58-row*.65,.681,.03,.55)
      }
    }))
    const beard=id==='north'?0xdce9fc:id==='wood'?0xd56833:0x70392b
    const dwarf=art(({box,bud,pole})=>{
      bud(cloth,0,.27,0,.42,.46,.28)
      const skin=0xffb678,shadow=id==='north'?0x9baace:id==='wood'?0x903a2a:0x492c30
      bud(skin,0,.605,0,.436,.364,.36)
      bud(beard,0,.4,.18,.39,.254,.194)
      for(const s of [-1,1]){
        bud(skin,s*.407,.596,0,.088,.132,.093)
        bud(0xe98158,s*.445,.597,.049,.043,.082,.041)
        bud(0xff8e6a,s*.254,.562,.286,.098,.058,.041)
        bud(dark,s*.17,.645,.324,.073,.092,.04)
        bud(0x794736,s*.17,.625,.36,.044,.055,.022)
        box(bone,s*.169-.019,.672,.371,.038,.043,.025)
        bud(beard,s*.175,.76,.319,.121,.043,.047,0,0,s*.138)
        bud(cloth,s*.385,.291,.063,.151,.194,.164)
        bud(trim,s*.425,.222,.17,.126,.112,.127)
        bud(0xffb676,s*.45,.195,.221,.109,.112,.12)
        for(let j=0;j<3;j++)bud(skin,s*(.395+.051*j),.18,.312,.034,.064,.043)
        bud(bone,s*.114,.481,.397,.153,.067,.071,0,0,-s*.296)
      }
      for(let j=-3;j<=3;j++){
        const h=.369-.021*j*j,z=.328-.012*j*j
        bud(j%2?beard:shadow,j*.083,.481-h*.5,z,.098,h*.616,.079)
        bud(beard,j*.083-.017,.499-h*.51,z+.036,.055,h*.521,.052)
      }
      bud(0xf58258,0,.56,.395,.116,.097,.097)
      bud(0xffc28e,-.034,.594,.471,.046,.026,.023)
      pole(trim,0,.843,0,.452,.093,.37)
      for(let j=0;j<6;j++)pole(cloth,j*j*.011,.924+j*.067,0,.419-j*.069,.104,.351-j*.057)
      for(let j=-3;j<=3;j++)box(cloth,j*.09,.85,.37-.008*j*j,.036,.047,.03,0,0,.785)
      bud(brass,.341,1.203,0,.083,.086,.084)
      if(id==='quay')box(brass,0,.985,.326,.103,.111,.029,0,0,.785)
      if(id==='wood')for(const s of [-1,1])bud(0x9aba4a,s*.049,1,.313,.042,.112,.037,0,0,-s*.68)
      if(id==='north')for(let j=-4;j<=4;j++)bud(bone,j*.098,.845,.348-.013*j*j,.089,.056,.069)
    })
    dwarf.position.set(0,1.32,-.66);root.add(dwarf)
    const clothes={}
    dress(null,null,[0,1],(foot,key,fn)=>{
      const m=art(fn),group=clothes[key]??=new T.Group()
      if(foot!=null)m.position.x=foot?.17:-.17
      group.add(m)
    })
    stock.forEach((key,i)=>{
      const item=clothes[key]||art(({box,pole,bud})=>{
        if(key==='ammo'){
          for(let j=-2;j<=2;j++){
            pole(brass,j*.08,.14,0,.035,.28,.035)
            pole(0xe57d43,j*.08,.31,0,.029,.08,.029)
          }
          box(0x536148,0,.1,0,.46,.17,.14)
          box(bone,0,.1,.074,.21,.09,.01)
        }else if(key==='pistol'||key==='uzi'){
          const auto=key==='uzi'
          box(dark,0,.25,0,.53,.14,.128)
          box(0x8496a9,0,.314,0,.48,.046,.14)
          box(auto?dark:timber,-.139,.125,0,.132,.25,.12)
          box(brass,-.026,.155,0,.055,.067,.05)
          if(auto)box(0x525875,.087,.13,0,.095,.26,.11)
          for(let j=0;j<4;j++)box(dark,-.2+j*.04,.29,.073,.02,.065,.016)
        }else if(key==='tea'||key==='fire'){
          pole(key==='tea'?0xdb5731:0x27876b,0,.148,0,.121,.267,.121)
          pole(bone,0,.145,0,.124,.088,.124)
          pole(timber,0,.326,0,.062,.1,.062)
          box(brass,0,.35,0,.15,.035,.15)
          if(key==='fire')box(bone,.06,.403,0,.18,.052,.061)
        }else if(key==='c4'){
          for(let j=-1;j<=1;j++)box(0xc54539,j*.127,.16,0,.12,.32,.14)
          box(dark,0,.17,.03,.42,.117,.18)
          box(0x6fffba,0,.17,.13,.17,.07,.02)
        }else{
          const c=key==='frag'?0x687341:key==='smoke'?0x527b9b:0xc2b7a5
          for(let j=0;j<4;j++){
            const r=key==='frag'&&(j===0||j===3)?.113:.15
            pole(dark,0,.05+j*.077,0,r-.01,.082,r-.01)
            pole(c,0,.05+j*.077,0,r,.066,r)
          }
          pole(brass,0,.326,0,.085,.054,.085)
          box(dark,.036,.377,0,.218,.048,.075)
          box(0xa6bac4,.153,.273,0,.04,.22,.07)
          for(let j=0;j<10;j++)box(bone,-.109+.055*Math.cos(j*.628),.38+.055*Math.sin(j*.628),.039,.032,.033,.024)
        }
      })
      const pivot=new T.Group()
      pivot.name=key;pivot.add(item);root.add(pivot)
      const bounds=new T.Box3().setFromObject(item),size=bounds.getSize(new T.Vector3())
      const scale=Math.min(.54/size.x,.405/size.y,.51/size.z)
      item.scale.setScalar(scale)
      item.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale)
      pivot.position.set((i%5-2)*.73,1.08+Math.floor(i/5)*.32+size.y*scale/2,.58-Math.floor(i/5)*.65)
      pivot.rotation.y=-.23
    })
    return root
  }

  // Borrow the island camera loop while trading. Project the pick targets
  // from the real merchandise, including the perspective of the upper row.
  function open(T,entry,from,hero,loot,save,finish){
    const model=entry.mesh,[,seller,...goods]=model.children
    const base=goods.map(m=>m.position.y),origin=model.position
    const camera=new T.PerspectiveCamera(42,1,.05,1100)
    camera.focusPoint=origin.clone()
    camera.photo=true
    const start=from.position.clone(),rotation=from.quaternion.clone()
    const aim=origin.clone().add(new T.Vector3(0,1.56,0))
    const end=origin.clone().add(new T.Vector3(0,3.54,4.6))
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
      const [name,price,count,desc,,hp]=Arsenal.catalog[id]||tea
      const verb=hp&&Arsenal.qty(id)&&Arsenal.state.hp[id]<hp?'Починить':'Купить'
      info.textContent=name+(count>1?' ×'+count:'')+' · '+(note||desc+' · '+verb+' за '+price+' ◈')+'　◈ '+balance()
    }
    info.textContent=shops[entry.id][0]+' · Выбери товар и нажми ещё раз для покупки　◈ '+balance()
    function pick(i){
      if(leaving||age<.85)return
      const id=goods[i].name
      if(selected!==i){
        selected=i;describe(id);GearKit.sound('open')
        return
      }
      const wallet=balance(),price=(Arsenal.catalog[id]||tea)[1]
      if(wallet<price)return describe(id,'Не хватает дублонов')
      if(id==='tea'){
        Arsenal.state.teaUntil=Math.max(Date.now(),Arsenal.state.teaUntil||0)+180000
        Arsenal.persist()
      }else if(!Arsenal.buy(id,wallet))return describe(id,'Уже есть')
      loot.Дублон=wallet-price;save();wave=age
      GearKit.sound('pick');describe(id,id==='tea'?'Согревает! +3 мин':'В рюкзаке · '+Arsenal.qty(id))
    }
    const tags=goods.map(({name},i)=>{
      const hit=document.createElement('button')
      hit.className='goods'
      hit.ariaLabel=(Arsenal.catalog[name]||tea)[0]
      hit.onclick=()=>pick(i)
      layer.append(hit);return hit
    })
    function key(e){
      e.stopImmediatePropagation();e.preventDefault()
      if(e.repeat)return
      if(e.code==='Escape'||e.code==='KeyE')leave()
      else if(e.code==='Enter'||e.code==='Space')pick(Math.max(0,selected))
      else if(e.code.startsWith('Arrow')){
        const step=e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:5
        pick(selected<0?0:(selected+step+10)%10)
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
        goods.forEach((m,i)=>{m.position.y=base[i];m.rotation.y=-.23})
        seller.rotation.x=0;finish();return null
      }
      const u=progress*progress*(3-2*progress)
      hero.visible=before&&u<.44
      const aspect=camera.aspect=innerWidth/innerHeight
      camera.position.copy(end);camera.lookAt(aim)
      camera.quaternion.slerp(rotation,1-u)
      camera.position.lerp(start,1-u)
      camera.position.y+=Math.sin(Math.PI*u)*.85
      const fov=2*Math.atan(Math.max(1.69,2.52/aspect)/end.distanceTo(aim))*180/Math.PI
      const initial=from.fov||2*Math.atan((from.top-from.bottom)/(2*from.zoom*start.distanceTo(hero.position)))*180/Math.PI
      camera.fov=initial+(fov-initial)*u
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      const nod=Math.sin(Math.min(1,(age-wave)/.56)*Math.PI)
      seller.position.y=1.32+.023*Math.sin(age*3)
      seller.rotation.y=selected<0?Math.sin(age)*.15:(selected%5-2)*.14
      seller.rotation.x=.25*nod
      layer.style.opacity=String(Math.min(1,u*2))
      goods.forEach((m,i)=>{
        const on=i===selected
        m.position.y=base[i]+(on?.071+.02*Math.sin(age*4)+.09*nod:0)
        m.rotation.y=on?.67*Math.sin(age*2):-.23
        const point=m.position.clone().add(origin)
        const height=innerHeight/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.distanceTo(point))
        point.project(camera)
        Object.assign(tags[i].style,{left:(point.x+1)*50+'%',top:(1-point.y)*50+'%',width:.69*height+'px',height:.52*height+'px'})
      })
      return camera
    }}
  }
  return {build,open}
})()
