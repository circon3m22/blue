// Pick a different clearing in each district. Store actual positions so changes
// in the terrain generator never move a partially captured settlement.
const SahurRaids=(()=>{
  // Dry, walkable plots surveyed on the 3 m terrain grid. Every plot has
  // room for the same courtyard regardless of the random orientation.
  const districts=[
    ['Ольховый брод',[[1100,2172],[1092,2184],[1120,2180],[1104,2184],[1112,2168],[1088,2172]],
      ['scout','spear','gun'],{ammo:28,smoke:2}],
    ['Медный яр',[[1148,2372],[1144,2388],[1136,2404],[1144,2416],[1152,2428],[1164,2444],[1136,2432],[1184,2440]],
      ['hammer','scout','grenadier'],{fire:3,coat:1}],
    ['Сухой лог',[[1204,2172],[1220,2204],[1208,2184],[1172,2220],[1208,2208]],
      ['spear','gun','scout','scout'],{ammo:36,flash:2,tea:1}],
    ['Волчья падь',[[1272,2248],[1272,2260],[1284,2240]],
      ['grenadier','hammer','spear','scout'],{helm:1,frag:3}],
    ['Дальний дозор',[[1284,2172],[1328,2144],[1280,2160],[1340,2144],[1284,2148]],
      ['gun','captain','scout','grenadier'],{c4:2,steel:1,ammo:30}]
  ]
  function survey(saved,rng=Math.random){
    return districts.map(([,plots],i)=>{
      const old=saved?.[i]
      if(old&&Number.isFinite(old.turn)&&plots.some(([x,z])=>old.x===x&&old.z===z))return old
      const [x,z]=plots[Math.floor(rng()*plots.length)]
      return {x,z,turn:rng()*Math.PI*2,dead:0,taken:false}
    })
  }
  let layout
  function locations(){
    if(!layout){
      let prior
      try{prior=JSON.parse(localStorage.getItem('go2.delivery.2'))?.outposts}catch{}
      layout=survey(prior)
    }
    return layout
  }
  function reserved(x,z){
    for(const c of locations())if((x-c.x)**2+(z-c.z)**2<100)return true
    return false
  }
  const hues=[0x398a85,0xbd5030,0xd18c2d,0x59689e,0x8e3551]
  function lodge(art,color,n){
    return art(({box,pole,rod,cone,bud})=>{
      const dark=0x482838,wood=0x895139,reed=0xc18a46
      // Raised roundhouses with shaved logs and layered reed roofs.
      pole(dark,0,.1,0,1.58,.62,1.58)
      for(let i=0;i<17;i++){
        const a=i*Math.PI*2/17,x=Math.sin(a),z=Math.cos(a)
        if(z<.88)pole(i%2?wood:0xa16441,x*1.41,.7,z*1.41,.285,3.21,.285)
        rod(wood,[0,3.63,0],[2.12*x,2.1,2.12*z],.073)
      }
      pole(dark,0,2.17,0,1.79,.19,1.79)
      for(let k=0;k<4;k++){
        const r=2.28-k*.48
        cone([0x79503c,reed,0xdaa662,0xf2bc68][k],0,2.92+k*.221,0,r,1.75-k*.34,r)
      }
      pole(dark,0,3.93,0,.072,1.07,.072)
      box(color,.49,4.2,0,1,.48,.055);box(0xffda73,.47,4.2,.04,.22,.22,.04,0,0,.785)
      box(dark,0,1.22,1.26,1.25,1.87,.13)
      for(const s of [-1,1]){
        pole(wood,s*.61,.91,1.47,.12,2.61,.12)
        box(color,s*.38,1.27,1.48,.41,1.68,.083,0,0,s*.14)
        box(0xe4b55e,s*.38,.7,1.55,.38,.09,.04,0,0,s*.14)
      }
      for(let i=0;i<3;i++)box(wood,0,.26-.14*i,1.68+.26*i,1.48,.32,.43)
      if(n%2)for(let i=0;i<3;i++)bud(0xb27b51,-1.47+i*.32,.23,1.36,.41,.42,.33)
    },'Дом сахуров')
  }
  function build(T,world,api){
    const {art}=world
    const {state,save,root,floor}=api
    state.outposts=world.layout??survey(state.outposts)
    save()
    const camps=state.outposts.map((data,i)=>{
      const [name,,roles,loot]=districts[i]
      const {x,z,turn}=data,center=new T.Vector3(x,floor(x,z),z)
      const group=new T.Group(),troops=new T.Group()
      group.name=name;group.visible=false;group.add(troops);root.add(group)
      const pos=(a,r)=>{
        const u=x+r*Math.sin(a+turn),v=z+r*Math.cos(a+turn)
        return new T.Vector3(u,floor(u,v),v)
      }
      const huts=[pos(-1.32,6.1),pos(1.32,6.1),pos(Math.PI,6.4)]
      const chest=pos(0,1.84)
      const full=(1<<roles.length)-1
      return {data,name,roles,loot,center,group,troops,pos,huts,chest,full,i,units:[]}
    })
    function furnish(c){
      const {group,chest,i}=c
      c.huts.forEach((v,j)=>{
        const m=lodge(art,hues[i],j)
        m.position.copy(v);m.lookAt(c.center.x,v.y,c.center.z)
        m.castShadow=true;group.add(m)
      })
      const hearth=art(({box,bud,pole,rod})=>{
        for(let j=0;j<9;j++){
          const a=j*6.28/9
          bud(j%2?0x766453:0x574650,.87*Math.sin(a),.11,.87*Math.cos(a),.36,.24,.31)
        }
        for(const s of [-1,1]){
          pole(0x57302b,s*.88,.86,0,.058,2.13,.061)
          rod(0x633333,[-.6,.24,s*.41],[.6,.24,-s*.41],.14)
        }
        box(0x553532,0,1.82,0,2.28,.13,.14)
        pole(0x26202e,0,1.53,0,.027,.68,.027)
        bud(0x403544,0,1,0,.49,.35,.49)
        pole(0x79635e,0,1.16,0,.49,.093,.49)
        for(let j=-2;j<3;j++)bud(0xff682a,j*.21,.33,0,.15,.25,.24)
      },'Кострище')
      hearth.position.copy(c.center);hearth.rotation.y=c.data.turn;group.add(hearth)
      const box=art(({box})=>{
        box(0x5d352d,0,.36,0,1.52,.72,.92)
        for(const x of [-.57,.57])box(0xe3a450,x,.37,0,.11,.73,.96)
        box(0x2d2335,0,.58,.47,.3,.28,.05)
        box(0xffcf61,0,.59,.51,.1,.14,.05)
      },'Склад')
      c.lid=art(({box})=>{
        box(0xae5a31,0,.12,.46,1.55,.25,.97)
        for(const x of [-.57,.57])box(0xffcf56,x,.13,.46,.12,.27,1)
      },'Крышка')
      c.lid.position.set(0,.72,-.46);box.add(c.lid)
      box.position.copy(chest);box.rotation.y=c.data.turn;group.add(box)
      c.flag=art(({pole,box,cone})=>{
        pole(0x53332d,0,2,0,.095,5.15,.095)
        cone(0xf6be58,0,4.7,0,.14,.39,.14)
        box(0xca3325,.88,3.97,0,1.83,.91,.075)
        box(0xffdba0,.84,3.96,0,.45,.45,.09,0,0,.79)
      },'Знамя дозора')
      c.flag.position.copy(c.pos(-.56,4.6));group.add(c.flag)
    }
    function contact(p){
      for(const c of camps){
        if(Math.abs(p.x-c.center.x)>10||Math.abs(p.z-c.center.z)>10)continue
        for(const hut of c.huts){
          const dx=p.x-hut.x,dz=p.z-hut.z,d=Math.hypot(dx,dz)
          if(d<1.96&&p.y<hut.y+3.7){
            p.x=hut.x+1.96*(d?dx/d:1);p.z=hut.z+1.96*(d?dz/d:0)
          }
        }
      }
    }
    const enemies=[]
    function update(p,dt,enabled,peace){
      enemies.length=0
      let action=null
      for(const c of camps){
        const {data,center,roles}=c
        const d=Math.hypot(p.x-center.x,p.z-center.z)
        c.group.visible=enabled&&d<136
        if(!c.group.visible){c.alert=false;continue}
        if(!c.lid)furnish(c)
        c.lid.rotation.x=data.taken?-1.98:0
        c.flag.visible=data.dead!==c.full
        c.troops.visible=!peace
        if(data.dead===c.full){
          if(!data.taken&&p.distanceTo(c.chest)<2.64)action={kind:'raid',name:'Забрать припасы',pos:c.chest,camp:c}
          continue
        }
        if(!c.troops.visible){c.alert=false;continue}
        if(!c.units.length){
          roles.forEach((role,j)=>{
            if(data.dead&1<<j)return
            const g=api.fighter(role,c.troops)
            g.camp=c;g.bit=1<<j;g.hp=api.hp(role);g.wind=false;g.hit=0;g.timer=.38+j*.43
            // One sentry watches the open approach, the others patrol the yard.
            g.bearing=j*2.4+.22;g.radiusHome=j===0?6.7:3.34
            g.home=c.pos(g.bearing,g.radiusHome)
            g.root.rotation.y=g.bearing+data.turn
            g.p.copy(g.home);g.root.visible=true;c.units.push(g)
          })
        }
        if(!c.alert&&d<16){
          c.alert=true;api.say(c.name+' · Дозор сахуров',2);KordaScore.combat()
        }else if(d>25)c.alert=false
        const live=c.units.filter(g=>g.hp)
        for(const g of live){
          g.root.visible=true
          if(d>47)continue // keep the distant sentry visible without running combat AI
          enemies.push(g)
          if(!dt)continue
          if(c.alert)api.fight(g,live,p,dt,center)
          else{
            g.wind=g.ray.visible=g.ring.visible=false
            const angle=data.turn+g.bearing+.32*Math.sin(api.clock()*.49+g.bit)
            const dir=g.home.set(center.x+Math.sin(angle)*g.radiusHome,g.p.y,center.z+Math.cos(angle)*g.radiusHome).clone().sub(g.p)
            const len=dir.length()
            if(len>.1){
              g.root.rotation.y=Math.atan2(dir.x,dir.z)
              g.p.addScaledVector(dir,Math.min(1,dt*2.3/len))
            }
            g.pose(api.clock()*7,len>.1?1:0,0,false)
          }
          contact(g.p);g.p.y=floor(g.p.x,g.p.z)
        }
      }
      return action
    }
    function struck(g){
      const c=g.camp
      c.alert=true
      if(g.hp)return
      g.root.visible=g.ring.visible=g.ray.visible=false
      c.data.dead|=g.bit
      if(c.data.dead===c.full)api.say(c.name+' · Двор свободен. Припасы у костра.',3)
      save()
    }
    function claim(c){
      if(c.data.taken||c.data.dead!==c.full)return false
      c.data.taken=true
      api.reward(c.loot);save()
      return true
    }
    function hints(out){
      for(const c of camps)if(c.group.visible&&c.data.dead===c.full&&!c.data.taken)out.push(c.chest)
    }
    return {camps,contact,update,struck,claim,enemies,hints}
  }
  return {build,survey,locations,reserved}
})()
