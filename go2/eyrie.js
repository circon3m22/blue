// Floor cells, collision, peregrine paths and the hand-drawn chart share a grid.
function eyriePlan(){
  const rooms=[
    [0,32,5,'Порог'],[-32,24,5,'Западная арка'],[32,24,5,'Восточная арка'],
    [-18,17,5,'Медовый зал'],[19,13,5,'Лазурное озеро'],[0,-11,6,'Хрустальный хор'],
    [0,9,5,'Колодец эха'],[-32,-4,4,'Костяной ход'],[32,-8,5,'Зал корней'],
    [-21,-27,5,'Спящий ледник'],[22,-28,5,'Осыпь'],[0,-35,9,'Трон Белого Клюва']
  ]
  const paths=[
    [0,32,0,24,-8,24,-8,17,-18,17], [0,27,10,27,10,20,19,20,19,13],
    [-32,24,-24,24,-24,17,-18,17],[32,24,32,16,25,16,25,13,19,13],
    [-32,24,-34,11,-29,11,-29,4,-32,4,-32,-4],
    [-18,17,-18,6,-10,6,-10,10,0,9,6,9,6,4,19,4,19,13],
    [-32,-4,-23,-4,-23,0,-18,0,-18,-12,-11,-12,-11,-6,0,-6,0,-11],
    [0,9,0,0,-5,0,-5,-6],[32,16,34,4,28,4,28,-2,32,-2,32,-8],
    [32,-8,24,-8,24,-14,16,-14,16,-5,7,-5,7,-11,0,-11],
    [-32,-4,-34,-16,-26,-16,-26,-27,-21,-27,-13,-27,-13,-20,0,-20],
    [32,-8,34,-23,28,-23,28,-28,22,-28,17,-28,17,-21,8,-21,8,-16,0,-16],
    [0,-11,0,-35],[-18,6,-24,6], [10,20,10,14],[7,-5,11,-5,11,-11],
    [-32,-16,-32,-28],[-21,-27,-21,-36,-15,-36],[22,-28,22,-37,31,-37]
  ]
  const n=97,grid=new Uint8Array(n*n),key=(x,z)=>Math.round(x)+48+n*(Math.round(z)+48)
  function carve(x,z,r){
    for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++)
      if(Math.hypot(i-x,j-z)<r+.26*Math.sin(i*3+j*.9))grid[key(i,j)]=1
  }
  for(const [x,z,r] of rooms)carve(x,z,r)
  for(const path of paths)for(let i=2;i<path.length;i+=2){
    const x=path[i-2],z=path[i-1],dx=path[i]-x,dz=path[i+1]-z
    for(let j=0;j<=32;j++)carve(x+dx*j/32,z+dz*j/32,2.1+.36*Math.sin(i+j*.17))
  }
  function field(start,locked,tiles=grid){
    const next=new Int32Array(n*n),queue=[start]
    next[start]=start
    for(let i=0;i<queue.length;i++)for(const d of [1,-1,n,-n]){
      const k=queue[i]+d
      if(!tiles[k]||next[k]||locked&&Math.floor(k/n)===24&&Math.abs(k%n-48)<6)continue
      next[k]=queue[i];queue.push(k)
    }
    return next
  }
  return {rooms,grid,n,key,field}
}

function createEyrie(T,scene,art,castle,api){
  const {min,max,sin,cos,hypot,abs,PI}=Math
  const {rooms,grid,n,key,field}=eyriePlan()
  const origin=new T.Vector3(864,119,1870)
  const pos=(x,z,h=0)=>new T.Vector3(origin.x+x,origin.y+h,origin.z+z)
  const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
  const cell=p=>key(p.x-origin.x,p.z-origin.z)
  const stage=new T.Group(),outside=new T.Group()
  stage.visible=outside.visible=false;scene.add(stage,outside)
  const vec=new T.Vector3(),torch={value:new T.Vector3()},lightTime={value:0}
  const ui=document.createElement('div')
  ui.id='eyrie';ui.hidden=true
  ui.innerHTML='<section><b></b><small></small><progress hidden></progress></section><button hidden></button><canvas width="388" height="388" hidden></canvas>'
  document.getElementById('southBeachHud').append(ui)
  const button=ui.querySelector('button'),chart=ui.querySelector('canvas'),bar=ui.querySelector('progress')
  const label=ui.querySelector('b'),task=ui.querySelector('small')
  const beacon=api.beacon&&typeof createBeaconFinale==='function'?createBeaconFinale(T,scene,art,castle,api):null
  let seed=213,clock=0,inside=false,hero,built=false,entered=0,oldTop=true,pending,notice='',until=0
  let lamp,barrier,boss,raidDelay=0,activeFight=0,checkpoint=0
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const state=()=>castle.data.eyrie??={saved:0,dead:{},done:false}
  const locked=()=>!castle.data.end||state().saved!==7
  const under=[],above=[],flock=[],chicks=[],cages=[],fires=[]
  const door=i=>{const [x,z,y]=api.ridge.nests[i];return new T.Vector3(x,y+.14,z-4.6)}
  function say(s,duration=3){notice=s;until=clock+duration}
  function free(x,z){
    return abs(x)<47&&abs(z)<47&&(line?.grid||grid)[key(x,z)]&&!(locked()&&abs(x)<5&&abs(z+24)<.65)
  }
  function trace(a,b){
    const steps=Math.ceil(dist(a,b)*4)
    for(let i=1;i<=steps;i++){
      const t=i/steps
      if(!free(a.x-origin.x+(b.x-a.x)*t,a.z-origin.z+(b.z-a.z)*t))return (i-1)/steps
    }
    return 1
  }
  function collide(p){
    let x=p.x-origin.x,z=p.z-origin.z
    if(locked()&&abs(x)<5&&z< -23.18)z=-23.18
    for(let i=Math.round(x)-1;i<=Math.round(x)+1;i++)for(let j=Math.round(z)-1;j<=Math.round(z)+1;j++){
      if(free(i,j))continue
      const dx=x-i,dz=z-j
      if(abs(dx)<.85&&abs(dz)<.85){
        if(abs(dx)>abs(dz))x=i+Math.sign(dx||1)*.85
        else z=j+Math.sign(dz||1)*.85
      }
    }
    p.x=x+origin.x;p.z=z+origin.z
  }
  function stonework(){
    const floor=[0x443f59,0x514967,0x4c4a66,0x45475e,0x54526a]
    const crystals=[]
    const cavern=art(({bud,tri,rod,cone})=>{
      const pick=a=>a[Math.floor(random()*a.length)]
      for(let k=0;k<grid.length;k++){
        if(!grid[k])continue
        const x=k%n-48,z=Math.floor(k/n)-48
        const a=[x-.5,0,z-.5],b=[x+.5,0,z-.5],c=[x+.5,0,z+.5],d=[x-.5,0,z+.5]
        tri(pick(floor),a,c,b);tri(pick(floor),a,d,c)
        if(random()<.18)bud(0x756783,x,.015,z,.14,.044,.21,.08,x)
        for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
          if(grid[k+dx+n*dz])continue
          const X=x+dx*.84,Z=z+dz*.84,h=.71+random()*.72
          Grotto.shelf(tri,X,Z,h+.54,x*13+z)
          for(let j=0;j<3;j++)bud(pick(floor),X-.43*dx+random()*.66-.33,.067,Z-.43*dz+random()*.66-.33,.19,.19,.29,0,j)
          if(random()<.1){
            const color=x< -8?0xff9846:z< -24?0xdf82fa:0x48e8fe
            crystals.push([X,Z,color])
            for(let j=-1;j<2;j++)cone(color,X-.3*dx+j*.22,1.13,Z-.33*dz,.21,1.75+random(),.24,-dz*.42,0,j*.36+dx*.42)
          }
          if(random()<.13)for(let j=0;j<3;j++)rod(0x82546a,[X,1.31,Z],[x+.25*j,.03,z+.19*j],.04)
        }
      }
      for(const [i,[x,z,r]] of rooms.entries()){
        // The three colonies leave different traces by the water and in the scree.
        for(let j=0;j<12;j++){
          const a=j*2.4,d=r*(.61+random()*.29),X=x+d*sin(a),Z=z+d*cos(a)
          if(i===3||i===7||i===8){
            for(let k=0;k<4;k++){
              const b=k*1.6
              rod(i===8?0x478891:0xaf7347,[X,.05,Z],[X+.61*sin(b),.1,Z+.42*cos(b)],.041)
            }
            if(j%2)bud(0xffb05b,X,.14,Z,.17,.22,.17)
          }else if(i===4||i===6||i===9){
            for(let k=0;k<3;k++){
              rod(0x58959e,[X,.06,Z],[X+.09*k,.32+k*.08,Z],.034)
              bud(0x63ffe1,X+.09*k,.32+k*.08,Z,.14,.08,.14)
            }
          }
        }
        for(let j=0;j<25;j++){
          const a=j*2.4
          bud(i===11?0x9d5690:i===4?0x33b4c7:0x8e7181,x+sin(a)*r*.77,.015,z+cos(a)*r*.77,.12,.038,.27,0,a)
        }
        if(i===4||i===9||i===6)for(let j=0;j<5;j++)
          bud(j%2?0x197695:0x175476,x-1+sin(j)*1.2,.012,z+cos(j),1.31,.025,1.17)
        if(i===11)for(let j=0;j<13;j++){
          const X=x+sin(j*.32-1.92)*6,Z=z-6.1*cos(j*.32-1.92)
          crystals.push([X,Z,j%3?0xce69ff:0x45b9ff])
          cone(j%3?0xbe66e5:0x76cefa,X,1,Z,.5,2+random()*3,.55,0,0,.26*sin(j))
          for(const d of [-1,1])cone(0xd29aff,X+.38*d,.65,Z+.22,.19,1.64,.24,0,0,-.52*d)
        }
      }
    },'Ледяное сердце · подземные залы')
    cavern.position.copy(origin)
    Grotto.finish(T,cavern,origin,torch,lightTime,grid,n,key,crystals)
    stage.add(cavern)
    lamp=new T.PointLight(0xffcc89,13,10,1.55)
    stage.add(lamp);stage.userData.hazeSources=[lamp];torch.value=lamp.position
    barrier=art(({cone,box})=>{
      for(let i=-5;i<=5;i++)cone(i%2?0xbe5985:0x955ab0,i*.53,.99,0,.38,2.6+cos(i),.42,0,0,.09*i)
      box(0xe4b468,0,.85,0,5,.095,.15)
    },'Печать вожака')
    barrier.position.copy(pos(0,-24));stage.add(barrier)
    for(let i=0;i<3;i++){
      const [x,z]=rooms[3+i]
      const cage=art(({rod,pole})=>{
        for(let j=0;j<12;j++){
          const a=j*PI/6,b=a+PI/6
          rod(0xeb9952,[sin(a),0,cos(a)],[sin(a)*.93,1.68,cos(a)*.93],.058)
          rod(0x643743,[sin(a)*.93,1.68,cos(a)*.93],[sin(b)*.93,1.68,cos(b)*.93],.12)
        }
        pole(0xc89359,0,.04,0,1.05,.14,1.05)
      },'Плетёная клетка')
      cage.position.copy(pos(x,z));stage.add(cage);cages.push(cage)
      baby(stage,pos(x,z,.56),i)
      const [u,v]=rooms[i]
      const stairs=art(({box,rod})=>{
        for(let j=0;j<6;j++)box(0xb49887,0,j*.12,j*.38,3,.18,.43)
        for(let side of [-1,1])rod(0xf4c55a,[side*1.42,0,0],[side*1.42,1.54,2],.08)
      },'Выход')
      stairs.position.copy(pos(u,v));stage.add(stairs)
    }
  }
  function baby(parent,at,id){
    const body=art(({bud,cone})=>{
      bud(0xa1d8f8,0,0,0,.4,.42,.4)
      bud(0xffebad,0,-.08,.21,.33,.31,.29)
      for(const sign of [-1,1]){
        bud(0x303051,.16*sign,.14,.319,.071,.089,.073)
        bud(0xffffff,.16*sign,.17,.383,.024,.024,.024)
      }
      cone(0xff9641,0,.03,.48,.127,.29,.118,PI/2)
      cone(0x6bb2ef,.03,.43,0,.097,.34,.094,0,0,.4)
    },'Птенец')
    body.position.copy(at);parent.add(body)
    chicks.push({body,at,id,parent})
  }
  function blue(king){
    const root=new T.Group()
    const head=art(({bud,cone,rod})=>{
      bud(king?0x374186:0x2188d3,0,0,0,.55,.57,.53)
      bud(0x6edeff,0,-.073,.17,.49,.5,.46)
      bud(0xffedc1,0,-.21,.331,.38,.31,.34)
      cone(king?0xb7d2ef:0xff7c28,0,.027,.75,.22,.69,.19,PI/2)
      cone(king?0xfff9ea:0xffcc56,0,.084,.74,.19,.68,.18,PI/2)
      for(const s of [-1,1]){
        bud(0xfaf2d3,s*.219,.18,.437,.14,.15,.123)
        bud(0x151932,s*.206,.16,.51,.092,.102,.067)
        rod(0x252044,[s*.064,.24,.546],[s*.38,.376,.39],.057)
        for(let i=0;i<3;i++)cone(king?0xff7350:0x3f97ed,s*(.22+i*.056),.43-i*.06,-.13,.14,.63,.123,-.66,0,-s*.44)
      }
      if(king)for(let i=-2;i<=2;i++)cone(0xffc33d,i*.14,.63,0,.134,.66-.11*abs(i),.124,0,0,-.2*i)
    },king?'Белый Клюв':'Синий клювач')
    root.add(head)
    const wings=king?[-1,1].map(s=>{
      const wing=art(({bud,cone,rod})=>{
        bud(0x413676,.17*s,.01,-.02,.35,.29,.27)
        for(let i=0;i<7;i++){
          const x=s*(.38+.086*i),y=i*.089-.23,z=-.16-i*.059
          const length=1.14-i*.055
          cone(i%2?0x4455b6:0x233d79,x,y,z,.135,length,.155,0,0,-s*(2.32-i*.21))
          rod(i%2?0x91edff:0x7488ef,[s*.18,.04,0],[x+s*.32,y+.09,z],.05)
          bud(0xc8f6ff,x+s*.33,y+.09,z,.065,.044,.058)
        }
        rod(0xe4aa51,[.08*s,.14,.12],[.45*s,.11,.08],.072)
        bud(0xff4961,.29*s,.17,.134,.093,.132,.075)
      },'Маховые перья вожака')
      wing.position.set(.35*s,.78,-.16);root.add(wing)
      return wing
    }):[]

    const feet=[-1,1].map(s=>{
      const foot=art(({bud})=>bud(0xff922e,0,0,0,.144,.123,.278),'Лапки')
      root.add(foot);foot.position.x=s*.216;return foot
    })
    return {root,pose(t,walk,bite,charge=0){
      wings.forEach((wing,i)=>{
        wing.rotation.z=(i?1:-1)*(-.35+.14*sin(t*.4)+1.55*charge-.98*bite)
        wing.rotation.y=(i?1:-1)*(.87-.85*charge)
      })
      head.position.set(0,.69+.054*sin(t*2),bite*.36)
      head.rotation.x=bite*.48-.14*walk
      feet.forEach((f,i)=>f.position.set(f.position.x,.12+max(0,sin(t+i*PI))*.18*walk,.06+.21*walk*cos(t+i*PI)))
    }}
  }
  const ringGeo=new T.RingGeometry(.91,1,32),ringMat=new T.MeshBasicMaterial({color:0xff5836,side:T.DoubleSide})
  function unit(parent,home,type,id){
    const king=type==='king',air=type==='wing'
    const g=air?api.bird():type==='guard'?api.guard():blue(king)
    g.root.position.copy(home);if(king)g.root.scale.setScalar(1.95)
    g.root.visible=false
    const ring=new T.Mesh(ringGeo,ringMat)
    ring.rotation.x=-PI/2;ring.visible=false
    parent.add(g.root,ring)
    Object.assign(g,{rook:true,king,tag:id,home,p:g.root.position,air,type,ring,wind:0,hit:0,timer:.4+random(),
      hp:king?kingHealth:type==='guard'?4:air?2:3,aim:home.clone(),radius:king?1.13:.56})
    const units=parent===stage?under:parent===outside?above:line.units
    units.push(g)
    return g
  }
  const wave=Grotto.iceWave(T,stage),kingHealth=36
  let shards,shatter=0
  function avalanche(dt){
    shatter=max(0,shatter-dt)
    const fall=boss.wind&&boss.volley&&!boss.gearStun
    shards.visible=!!fall||shatter>0
    if(fall){
      shards.position.copy(boss.aim)
      shards.position.y+=6*(boss.wind/1.15)**.55
      shards.scale.setScalar(1)
    }else if(shatter){
      shards.scale.set(1+.55*(1-shatter/.55),shatter/.55,1+.55*(1-shatter/.55))
    }
  }
  function underground(){
    if(!built){
      built=true;stonework()
      shards=art(({cone})=>{
        for(let i=0;i<13;i++){
          const r=.42*Math.sqrt(i),a=i*2.4
          cone(i%2?0x9fe5ff:0xc2b0ff,r*sin(a),.84,r*cos(a),.31,2.1-.64*r,.32,PI,0,.33*cos(a))
        }
      },'Ледопад')
      stage.add(shards)
      for(const [i,[x,z]] of rooms.entries())if(i>=3&&i!==11){
        unit(stage,pos(x-2,z+1),'blue','hall'+i)
        if(i<=6)unit(stage,pos(x+2,z-1),'blue','guard'+i)
      }
      boss=unit(stage,pos(0,-36),'king','boss')
      for(const x of [-4,4])unit(stage,pos(x,-36),'blue','court'+x)
    }
    shatter=0;shards.visible=false;wave.cancel()
    for(const g of under){
      g.hp=state().dead[g.tag]?0:g.king?kingHealth:3;g.p.copy(g.home)
      g.wind=0;g.fury=false;g.volley=false;g.phase=1;g.pulse=false;g.timer=.8;g.ring.visible=g.root.visible=false
    }
    for(const [i,c] of cages.entries())c.visible=!(state().saved&1<<i)
    barrier.visible=locked()
  }
  function camp(x,z){
    const p=new T.Vector3(x,api.floor(x,z),z)
    const artMesh=art(({rod,box,tri,bud,cone})=>{
      for(const s of [-1,1]){
        const X=s*3.1,Z=-1.8
        for(const a of [-1,1]){
          const A=[X,2.38,Z-1.6],B=[X,2.38,Z+1.6],C=[X+a*1.65,0,Z+1.6],D=[X+a*1.65,0,Z-1.6]
          tri(0xb4412c,A,B,C);tri(0xea7140,A,C,D);tri(0x823326,A,D,[X,0,Z-1.6])
          tri(0x613231,B,C,[X,0,Z+1.52]);rod(0x4c2630,B,C,.068)
          rod(0xd0a466,[X,.9,Z+1.6],[X+a*2.15,0,Z+2.28],.022)
        }
        rod(0x492936,[X,2.38,Z-1.8],[X,2.38,Z+1.8],.088)
        box(0xa96937,2.85*s,.39,1.76,.86,.78,.85)
        for(const l of [-1,1])box(0x553532,2.85*s+.28*l,.39,1.76,.079,.81,.88)
      }
      for(let j=0;j<12;j++)bud(0x605365,.83*sin(j*.524),.14,.83*cos(j*.524),.29,.21,.24)
      for(let i=0;i<4;i++)rod(0x683728,[.74*sin(i),.23,.74*cos(i)],[-.74*sin(i),.24,-.74*cos(i)],.108)
      rod(0x402537,[-1.28,0,.54],[-1.28,3.8,.54],.06)
      tri(0xffc04e,[-1.28,3.71,.54],[-1.28,2.66,.54],[.28,3.39,.54])
    },'Стоянка сахуров')
    artMesh.position.copy(p);outside.add(artMesh)
    const fire=art(({cone})=>{for(let j=0;j<7;j++)cone(j%2?0xff5d23:0xffd24b,.29*sin(j),.48,.29*cos(j),.24,.92+.21*sin(j),.25,0,0,.26*sin(j))},'Костёр')
    fire.position.copy(p);outside.add(fire);fires.push(fire)
    for(const s of [-1,1])unit(outside,p.clone().add(new T.Vector3(1.56*s,0,2.5)),'guard')
  }
  function prepare(){
    for(const [i,[x,z,y]] of api.ridge.nests.entries()){
      for(let j=-1;j<=1;j++)baby(outside,new T.Vector3(x+j*.76,y+1.1,z+.61+.18*cos(j*3)),i)
      for(const s of [-1,1]){
        unit(outside,new T.Vector3(x+s*2.4,y+2,z-1.7),'wing')
        unit(outside,new T.Vector3(x+s*1.9,y,z-4.1),'blue')
      }
    }
    for(const [x,z] of api.ridge.camps)camp(x,z)
    for(let i=0;i<6;i++)flock.push(unit(outside,new T.Vector3(),'wing'))
    flock.forEach(SkebobFlight.hide)
  }
  const bombs=hostileBombs(T,outside,api.floor,api.play)
  function raid(){
    SkebobFlight.launch(flock,flock.length,bombs)
    raidDelay=39;activeFight=clock+5;api.music()
    say('Налёт! Следи за бомбами и уходи из круга.')
  }
  let route,fromCell,gate
  function navigate(){
    const k=cell(hero)
    if(fromCell!==k||gate!==locked()){
      gate=locked();fromCell=k;route=field(k,gate)
    }
  }
  function combat(g,dt){
    const {p,home,air,king,ring}=g
    if(flock.includes(g))return
    if(!air&&!king)dt*=(typeof Campaign==='undefined'?1:Campaign.sahurPace??1)
    const d=dist(hero,p)
    const released=!inside&&state().done&&g.type!=='guard'
    const live=g.hp&&!released&&!api.peace()&&d<(!inside&&g.type==='guard'?110:38)&&(!king||!locked())
    g.root.visible=!!live
    ring.visible=false
    if(!live||g.gearStun){
      g.wind=0
      if(g.gearStun)g.timer=.55
      return
    }
    const obscured=api.cover?.(p,hero)
    if(obscured)g.wind=0
    const alert=!obscured&&dist(home,hero)<(king?13:air?14:inside?19:28)
    const sight=!inside||trace(p,hero)===1
    let goal=obscured?p:alert?hero:home
    if(inside&&alert&&!sight){
      const k=route[cell(p)]
      goal=k?pos(k%n-48,Math.floor(k/n)-48):home
    }
    const l=dist(goal,p),dir=vec.copy(goal).sub(p);dir.y=0;dir.normalize()
    if(l>.12)g.root.rotation.y=Math.atan2(dir.x,dir.z)
    g.timer-=dt;g.hit=max(0,g.hit-dt)
    // Sweep, locked icefall, then a travelling ring that can be jumped.
    const range=g.captain?2.54:king?(g.pulse?1.12:g.volley?2.36:3.7):air?1.45:1.55
    const wait=g.captain?.43:air?.91:king?(g.pulse?1.19:g.volley?1.15:.97):.29
    const allies=inside?line?.units||under:above
    const order=alert&&sight&&!king?squadOrder(g,allies,hero,d,range,dt):null
    const reposition=order&&(order.pace===0||order.x||order.z)
    if((!order||order.attack)&&alert&&sight&&d<(g.volley||g.pulse?10:air?6.2:range)&&g.timer<=0&&!g.wind){
      g.wind=wait;g.aim.copy(air||g.volley?hero:p)
      if(!inside)g.aim.y=api.floor(g.aim.x,g.aim.z)
      if(clock>activeFight)api.music()
      activeFight=clock+4
    }
    let bite=0,walk=0
    if(g.wind){
      g.wind=max(0,g.wind-dt)
      const u=1-g.wind/wait
      ring.visible=true;ring.position.copy(g.aim);ring.position.y+=.105;ring.scale.setScalar(range*(.83+.17*u))
      bite=u**3
      if(air)p.lerp(g.aim,min(1,dt*14*bite))
      if(!g.wind){
        if(g.pulse)wave.cast(g.aim)
        else if(dist(hero,g.aim)<range+.1&&abs(hero.y-g.aim.y)<1.76&&!api.dodge()&&(!inside||trace(g.aim,hero)===1))api.hurt()
        if(g.volley){shards.position.copy(g.aim);shatter=.55}
        g.timer=air?2.16:!king?.37:g.pulse?1.77:g.fury?.68:1.24
        if(king&&g.fury){
          const wasPulse=g.pulse
          g.pulse=g.phase===3&&g.volley
          g.volley=!wasPulse&&!g.volley
        }
        api.play(king?'boom':'choppy',p,.43,king?.86:1.24)
      }
    }else if(reposition?order.pace>0:l>(alert&&sight?(air?2:.98):.22)){
      walk=1
      if(reposition)dir.set(order.x,0,order.z).normalize()
      p.addScaledVector(dir,dt*(reposition?order.pace:1)*(air?4.7:king?2.12:5.25)*(g.hit>0?.23:1))
      for(const o of allies)if(o!==g&&o.root.visible&&dist(o.p,p)<.96){
        const len=max(.01,dist(o.p,p));p.x+=(p.x-o.p.x)*dt/len;p.z+=(p.z-o.p.z)*dt/len
      }
      if(inside)collide(p)
    }
    const height=inside?origin.y:api.floor(p.x,p.z)
    if(!air)p.y=height
    else if(!g.wind)p.y+=((height+2.25+.46*sin(clock*3+home.x))-p.y)*min(1,dt*4)
    if(air)g.pose(clock*16,false)
    else if(g.type==='guard')g.pose(clock*9,walk,bite*1.4,false)
    else g.pose(clock*11,walk,bite,g.wind?1-g.wind/wait:0)
  }
  // Only the current set is built. Keep the original cave intact for return visits.
  let line=null,hiddenCave=[],lastCell=-1
  const story=()=>state().line
  const onward=()=>castle.data.end&&state().done&&!story()?.complete
  function station(i){
    const [x,z]=api.stations?.[i]||Afterglow.mine
    return new T.Vector3(x,(api.stationFloor||api.floor)(x,z),z)
  }
  function leaveLine(){
    if(!line)return
    line.zone?.material.dispose()
    line.dispose()
    for(const obj of hiddenCave)obj.visible=true
    hiddenCave=[];line=null;fromCell=undefined;route=null
    stage.userData.hazeSources=lamp?[lamp]:[]
    globalThis.FieldRadio?.hide()
  }
  function radio(text){
    if(text)globalThis.FieldRadio?.quote(text,5)
  }
  function machineryFilm(i){
    const shot=line,st=story(),pump=i===1
    ui.hidden=true;globalThis.FieldRadio?.hide()
    api.film(pump?'ПЕРЕХВАТ  ·  ЗАВОДЬ':'ПОСЛЕДНЯЯ СМЕНА',pump?[
      [.56,'Радио · «Ласточка» вызывает порт! Мы потеряли управление!'],
      [3.4,'Кнопик · Это мой голос. Как они поймали его здесь, под водой?']
    ]:[
      [.55,'Черемша · Подними фонарь. На ящиках видишь белую птицу?'],
      [3.4,'Кнопик · Это груз с «Ласточки». Доведу вагонетку до весовой.']
    ],(cam,t,ease,dt)=>{
      const u=ease(0,6.6),z=pump?0:12
      const focus=pos(0,z,1)
      cam.position.copy(pos(5.5-9*u,z+7-u*3,5-2.7*u))
      cam.lookAt(focus)
      shot.animate(focus,clock+t,st,shot.target,.5+.5*sin(t),dt)
    },()=>{ui.hidden=false})
  }
  function enterLine(restore=false){
    if(!onward())return
    if(!inside){oldTop=api.fixed();entered=0}
    leaveLine();wave.cancel();bombs.clear()
    const st=state().line??={chapter:0,step:0}
    const i=st.chapter,plan=Afterglow.plans[i]
    // A previous save at the old final lift has already watched the projection.
    st.step=Math.max(0,Math.min(st.step||0,plan.tasks.length-1))
    hiddenCave=stage.children.filter(m=>m.visible)
    for(const m of hiddenCave)m.visible=false
    stage.userData.hazeSources=[]
    line=Afterglow.build(T,art,origin,i)
    line.stash=pos(...line.cacheSite)
    line.cache.visible=!st.looted
    if(!st.supplied&&api.supply){
      st.supplied=true;api.supply({c4:2,smoke:3})
    }
    line.units=[];line.start=pos(...plan.rooms[0].slice(0,2));line.plan=plan
    stage.add(line.root)
    for(const [j,[x,z]] of plan.guards.entries()){
      const id='watch'+i+'-'+j
      if(!state().dead[id])unit(line.root,pos(x,z),'guard',id)
    }
    inside=stage.visible=true;outside.visible=false;chart.hidden=bar.hidden=button.hidden=true
    lastCell=-1;pending=null;api.change(true)
    const start=st.anchor?pos(...st.anchor):line.start
    if(restore){api.forceTop();api.checkpoint(start)}
    else api.travel(start,true)
    line.target=pos(...plan.tasks[st.step].slice(0,2))
    if(!restore)globalThis.StoryJournal?.task({id:'line-'+i,title:Afterglow.names[i],text:plan.tasks[st.step][2]})
    if(!restore&&!st.step)radio([
      'Черемша · На ветке у мельницы опять ходят составы. В старом депо остался ручной перевод стрелки. Посмотри там.',
      'Фонарщик · Я работал здесь до войны. Ищи щит между колёсами. Под ногами может ударить током.',
      'Катрол · У входа есть проектор. Заправь плёнку и отмотай к началу.'
    ][i])
    castle.persist()
  }
  function lineSave(){
    castle.persist()
    api.save?.()
  }
  function nextStep(){
    const st=story(),i=st.chapter,[x,z,,,speech]=line.plan.tasks[st.step]
    api.play('signal',hero,.68,1.08)
    if(speech)globalThis.StoryJournal?.record({id:'line-'+i+'-'+st.step,title:line.plan.tasks[st.step][2],text:speech,type:'clue'})
    if(st.step===line.plan.tasks.length-1){
      globalThis.StoryJournal?.complete('line-'+i)
      api.coin();api.heal()
      exit(0)
      if(i===2)st.complete=true
      else state().line={chapter:i+1,step:0}
      radio(['Черемша · Насосную в Заводи отметил на карте. Жду твоего сигнала.',
        'Фонарщик · Под старой мельницей есть обсерватория. Отметил её на карте.',
        'Черемша · На пластине координаты Северного маяка. Жду тебя у люка на дорожке!'][i])
      if(i===2)globalThis.StoryJournal?.record({id:'zenith-plate',title:'Пластина источника',text:'Источник ответа находится под северным маяком. Черемша ждёт у служебного люка.',type:'clue'})
      lineSave();return
    }
    st.anchor=[x,z];api.checkpoint(pos(x,z));st.step++
    globalThis.StoryJournal?.task({id:'line-'+i,title:Afterglow.names[i],text:line.plan.tasks[st.step][2]})
    lineSave()
    if(api.film&&(i===0&&st.step===3||i===1&&st.step===4))machineryFilm(i)
    else if(i===2&&(st.step===5||st.step===10)&&api.film){
      const ending=st.step===10
      ui.hidden=true;globalThis.FieldRadio?.hide()
      const shot=line
      let note=0
      api.film(ending?'КООРДИНАТЫ ИСТОЧНИКА':'ГОРОД ПОД МАЯКОМ',ending?[
        [.4,'Кнопик · На схеме под маяком мигает точка. Три коротких, три длинных…'],
        [3.4,'Черемша · Нашёл люк на дорожке у башни. Приноси пластину, когда будешь готов.']
      ]:[
        [.5,'Кнопик · На полу проступает карта побережья. В центре башня.'],
        [3.38,'Черемша · Северный маяк. Под ним кто-то принял наш сигнал бедствия.']
      ],(cam,time,ease,dt)=>{
        if(shot!==line)return
        const rise=ease(.5,3.8),a=-.86+1.36*ease(0,6.6)
        const radius=ending?9+18*rise:13+5*rise
        cam.position.copy(pos(radius*sin(a),radius*cos(a),6+7*rise))
        cam.lookAt(pos(0,-2,1.35))
        line.animate(hero,clock+time,st,pos(0,0),0,dt)
        line.city.scale.y=ending?.14+.86*rise:max(.001,rise)
        const pulses=[.8,1.12,1.44,2.1,2.86,3.62,4.6,4.92,5.24]
        if(time>=pulses[note]){
          api.play('signal',hero,.37,note>=3&&note<6?.68:1.35);note++
        }
      },()=>{ui.hidden=false})
    }else radio(speech)
  }
  function blast(point){
    if(!line)return
    const st=story()
    const hit=p=>dist(point,p)<4.4&&trace(point,p)>.96
    if(!st.looted&&hit(line.stash)){
      st.looted=true;line.cache.visible=false
      api.supply?.({tea:1,ammo:15,smoke:1});lineSave()
    }
    if(st.chapter===0&&st.step===3&&st.z<=-3&&hit(pos(0,-5))){
      st.step=4;st.anchor=[0,-3];api.checkpoint(pos(0,-3))
      radio('Черемша · Шлагбаум сорвало. Доведи вагонетку до весовой.');lineSave()
    }else if(st.chapter===1&&st.step===1&&hit(pos(-21,-13))){
      st.step=2
      radio('Фонарщик · Тормоз слетел. Вторую турбину включай в отлив.');lineSave()
    }
  }
  function tickLine(dt){
    const st=story(),i=st.chapter,j=st.step
    const [x,z,title,verb]=line.plan.tasks[j]
    const water=.5+.5*sin(clock*1.14)
    const k=cell(hero)
    if(lastCell!==k){lastCell=k;route=field(k,false,line.grid)}
    // The hoist key attracts guards from the east; restoring does not duplicate them.
    if(i===0&&j>=7&&!line.watch){
      line.watch=true
      for(const [k,[x,z]] of [[26,-18],[32,-21],[29,-14],[24,-31],[28,-34]].entries()){
        const id='pit-'+k
        if(!state().dead[id])unit(line.root,pos(x,z),'guard',id)
      }
    }
    // Each gate has its own reinforcement wave. Persist individual casualties.
    if(i===2&&j>=6&&j<=9&&line.wave!==j){
      line.wave=j
      for(const [k,[dx,dz]] of [[-3,1],[3,1],[0,4],[-2,-3],[2,-3]].slice(0,j===9?5:j-3).entries()){
        const id='breakwater-'+j+'-'+k
        if(state().dead[id])continue
        const g=unit(line.root,pos(x+dx,z+dz),'guard',id)
        if(k===0){g.hp=j===9?12:7;g.root.scale.setScalar(1.32);g.captain=true}
      }
    }
    for(const g of line.units)combat(g,dt)
    let escort=false
    let target=pos(x,z),text=title,interact=nextStep,actionName=verb
    let near=dist(hero,target)<2.45
    const concealed=api.cover?.(hero,hero)
    if(i===0&&j===3)text='Взорви шлагбаум C4 или открой из будки'
    if(i===1&&j===1)text='Западный тормоз · рычаг или C4'
    if(i===0&&(j===3||j===4)){
      const end=j===3?-3:-29
      st.z??=12
      if(st.z>end){
        escort=true;target=pos(0,st.z)
        const close=dist(hero,target)<4.4
        if(close){
          const old=st.z;st.z=max(end,st.z-dt*2.7)
          if(Math.floor(old/3)!==Math.floor(st.z/3))api.play('choppy',target,.3,.8)
          if(st.z===end)lineSave()
        }
        text=close?'Сопровождай вагонетку · '+Math.ceil(st.z-end)+' м':'Подойди к вагонетке'
        interact=null
      }
    }
    if(i===0&&j===7&&near&&!api.peace()&&cos(clock*3)<-.12){
      text='Дождись подъёма зубьев';interact=null
    }
    if(i===1||i===2){
      // A widening warning ring marks the short circuit. Jump or roll through it.
      if(i===1&&(j>0&&j<3||j===4||j===5)||i===2&&j>=6&&j<=9){
        const centre=i===2?(j===9?pos(-7,0):pos(x,z)):pos(0,0)
        const phase=clock%(i===2?3.9:5.5),d=dist(hero,centre),r=phase*5.7
        line.surge??=new T.Mesh(ringGeo,ringMat)
        const m=line.surge
        if(!m.parent){line.root.add(m);m.position.copy(pos(0,0,.115));m.rotation.x=-PI/2}
        m.position.copy(centre);m.position.y+=.115;m.scale.setScalar(r);m.visible=true
        if(phase<line.phase)line.hit=false
        line.phase=phase
        if(!line.hit&&d<r&&d>r*.91-.25&&d>3&&!api.peace()){
          line.hit=true
          if(!api.dodge())api.hurt()
        }
        if(d>r&&d-r<5.4&&d>3&&!api.peace())text='Разряд! Прыгай через красное кольцо'
      }else if(line.surge)line.surge.visible=false
      if(i===1&&(j===2||j===5)&&near){
        text=water>.38?'Жди отлива · вода '+Math.round(water*100)+'%':'Отлив! '+verb
        if(water>.38)interact=null
      }
    }
    if(i===2&&j>=1&&j<=3){
      const centre=[2,3,1][j-1]*PI/4
      if(j===1){
        // First lens: a moving optical drive; optional smoke gives more time.
        if(line.drive){
          line.spin=(line.spin||0)+dt*(concealed?.45:1)
          const angle=centre+1.25*sin(line.spin*1.35-PI/2)
          line.angle=angle
          const aligned=abs(angle-centre)<(concealed?.66:.42)
          text=aligned?'Луч на метке · закрепи линзу!':'Дождись совмещения с золотой стрелкой'
          actionName='Закрепить'
          interact=()=>{
            if(!aligned){api.play('choppy',hero,.4,.7);return}
            line.drive=false;line.angle=line.spin=0;nextStep()
          }
        }else interact=()=>{line.drive=true;api.play('choppy',hero,.62,.9)}
      }else if(j===2){
        // Second: hand-driven detents, no timing dependency; the direction
        // survives save/load and the marks show when the beam is aligned.
        st.lensTurn??=0;line.angle=st.lensTurn*PI/4
        const aligned=st.lensTurn===3
        text=aligned?'Луч на метке · закрепи линзу!':'Вручную направь луч по золотой стрелке'
        actionName=aligned?'Закрепить':'Повернуть линзу'
        interact=()=>{if(aligned){line.angle=0;nextStep()}else{st.lensTurn=(st.lensTurn+1)%8;api.play('signal',hero,.4,1);lineSave()}}
      }else if(!st.relay){
        target=pos(...line.plan.relay);near=dist(hero,target)<2.45;text='Восстанови отражатель на боковой галерее';actionName='Включить отражатель'
        interact=()=>{st.relay=true;lineSave();api.play('signal',hero,.67,1.1);radio('Катрол · Отражатель включён. Вернись к восточной линзе и замкни луч.')}
      }else{
        line.angle=centre;text='Луч на метке · закрепи отражённую цепь!';actionName='Закрепить';interact=()=>{line.angle=0;nextStep()}
      }
    }
    // During the final alignment, charge the lens from inside its marked disk.
    // Leaving the disk to dodge pauses progress instead of resetting it.
    if(i===2&&j===9&&!api.peace()&&!line.units.some(g=>g.hp&&dist(g.home,target)<8)){
      const radius=4.8
      line.zone??=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0x6efbe2,transparent:true,opacity:.8,side:T.DoubleSide}))
      if(!line.zone.parent){line.root.add(line.zone);line.zone.rotation.x=-PI/2;line.zone.position.copy(pos(x,z,.12));line.zone.scale.setScalar(radius)}
      line.charge=Math.min(6,(line.charge||0)+(dist(hero,target)<radius?dt:0))
      if(line.charge<6){
        text='Удерживай бирюзовый круг · '+Math.floor(100*line.charge/6)+'%'
        interact=null
      }else text='Проектор заряжен · заземли источник'
    }else if(line.zone)line.zone.visible=false
    const enemies=line.units.filter(g=>g.hp&&dist(g.home,target)<8&&!api.peace())
    if(enemies.length&&interact&&(i===2||!(concealed&&near))){
      text=i===2?'Защити город · осталось '+enemies.length:'Дозор · '+enemies.length+' · укрой пульт дымом или победи охрану'
      target=enemies[0].p;interact=null
    }
    if(near&&interact)offer(actionName,interact)
    else if(dist(hero,line.start)<2.15&&j!==line.plan.tasks.length-1)offer('На поверхность · сохранить путь',()=>{exit(0);lineSave()})
    if(!st.looted&&dist(hero,line.stash)<4.5)text='Красная пломба · взорви сейф зарядом C4'
    else if(i===2&&j===1&&!line.drive)text+=' · дым замедляет привод'
    line.target=target
    label.textContent='0'+(i+1)+' / 03 · '+Afterglow.names[i]
    task.textContent=escort?text:text+' · '+Math.round(dist(hero,target))+' м'
    line.animate(hero,clock,st,target,water,dt,line.angle)
  }
  function lineMap(){
    const ctx=chart.getContext('2d')
    ctx.fillStyle='#141329';ctx.fillRect(0,0,388,388)
    ctx.fillStyle=['#995f49','#327485','#655593'][story().chapter]
    for(let k=0;k<line.grid.length;k++)if(line.grid[k])ctx.fillRect(k%97*4,Math.floor(k/97)*4,4,4)
    function mark(p,c,r){
      ctx.fillStyle=c;ctx.beginPath();ctx.arc(194+(p.x-origin.x)*4,194+(p.z-origin.z)*4,r,0,PI*2);ctx.fill()
    }
    for(const p of signal().route)mark(p,'#e1acff',2)
    for(const g of line.units)if(g.hp&&g.root.visible)mark(g.p,'#ff6161',4)
    if(line.cache.visible)mark(line.stash,"#ff9360",5)
    mark(line.start,'#83efe2',5);mark(line.target,'#ffd85b',7);mark(hero,'#fff',5)
    ctx.fillStyle='#ffdc8c';ctx.font='16px Tiny,monospace';ctx.fillText(Afterglow.names[story().chapter],14,24)
    ctx.fillText('Цель • жёлтым     Выход • бирюзовым',14,371)
  }
  function enter(i,restore=false){
    leaveLine()
    flock.forEach(SkebobFlight.hide)
    oldTop=api.fixed();entered=i;checkpoint=i
    inside=stage.visible=true;outside.visible=false
    underground();chart.hidden=true
    const saved=state()
    if(restore&&[3,4,5].includes(saved.checkpoint)&&(saved.saved&(1<<(saved.checkpoint-3)))){
      checkpoint=saved.checkpoint
      api.checkpoint(pos(...rooms[checkpoint].slice(0,2)))
    }
    if(!saved.done&&saved.kingHP>0&&saved.kingHP<=kingHealth){
      boss.hp=saved.kingHP
      boss.phase=boss.hp<=12?3:boss.hp<=24?2:1
      boss.fury=boss.phase>1;boss.volley=boss.phase===2;boss.pulse=boss.phase===3
      boss.timer=1.6
    }
    api.change(true)
    if(!restore)api.travel(pos(...rooms[i].slice(0,2)),true)
    else api.forceTop()
    if(!state().done)api.music()
    if(!restore&&!state().done)globalThis.StoryJournal?.task({id:'nests',title:'Гнёзда скебобов',text:'Освободи трёх птенцов и доберись до Белого Клюва.'})
    if(!restore&&api.film&&!saved.seenNest&&!saved.done&&!saved.saved){
      saved.seenNest=true;castle.persist();ui.hidden=true
      api.film('ГОЛОСА ПОДО ЛЬДОМ',[[.5,'Кнопик · Слышу птенцов. Эхо мешает понять, откуда зовут.'],[3.4,'Черемша · Три голоса. Ищи клетки по обе стороны колодца и за ним.']],(cam,t,ease)=>{
        const id=Math.min(2,Math.floor(t/2.2)),q=cages[id].position
        const u=ease(id*2.2,id*2.2+2.2)
        torch.value.copy(q);torch.value.y+=2
        lightTime.value=clock+t
        cam.position.copy(q).add(new T.Vector3(-2+u*3,2.1+u,4.35-u))
        cam.lookAt(q.x,q.y+.7,q.z)
        const baby=chicks.find(c=>c.id===id&&c.parent===stage)
        baby.body.position.y=baby.at.y+.27*Math.abs(sin(t*6))
      },()=>{ui.hidden=false})
    }
    if(!restore)say(state().done?'Стая свободна':state().saved===7?'Северный ход ведёт к вожаку':'Найди три клетки · открой карту')
    else until=0
  }
  function exit(i){
    const target=line?station(story().chapter):door(i)
    if(!line){target.z+=1.3;target.y=api.floor(target.x,target.z)}
    close();api.travel(target,oldTop);raidDelay=15
  }
  function close(){
    leaveLine()
    wave.cancel();inside=stage.visible=false;chart.hidden=ui.hidden=true
    pending=null;api.change(false)
  }
  function freeChick(i){
    state().saved|=1<<i;state().checkpoint=checkpoint=i+3;castle.persist();cages[i].visible=false
    api.checkpoint(pos(...rooms[checkpoint].slice(0,2)))
    api.heal();api.coin();api.play('chest',hero,.68,1.12)
    barrier.visible=locked()
    say('Птенец спасён · здоровье восстановлено')
    lineSave()
    if(!locked()&&api.film&&!api.peace()){
      ui.hidden=true;boss.root.visible=true;barrier.visible=true
      api.film('БЕЛЫЙ КЛЮВ',[[.55,'Кнопик · Печать треснула. За ней кто-то есть.'],[3.2,'Черемша · Расправляет крылья! Смотри под ноги, лёд пойдёт волной.']],(cam,t,ease)=>{
        const u=ease(.4,4.8)
        barrier.position.y=origin.y-4*ease(.62,2.3)
        torch.value.copy(pos(0,-24-10*u,2.9))
        lightTime.value=clock+t
        cam.position.copy(pos(1.7*sin(t),-20-11*u,3.12-1.24*u))
        cam.lookAt(pos(0,-24-12*u,1.32))
        boss.pose(t*5,0,0,ease(3.2,5.1))
      },()=>{barrier.visible=false;barrier.position.y=origin.y;ui.hidden=false})
    }
  }
  let result
  function reunion(){
    if(!document.body||!document.createElement)return
    result=document.createElement('dialog')
    result.id='flockResult'
    result.innerHTML='<strong>Стая свободна</strong><p></p><button>Выйти на склон</button>'
    result.querySelector('p').textContent=summary()+' · На карте отмечена заброшенная шахта за Ветреными лугами.'
    result.querySelector('button').onclick=()=>result.close()
    result.onclose=()=>{result.remove();result=null;api.stop();if(inside){exit(entered);lineSave()}}
    result.onkeydown=e=>e.stopPropagation()
    document.body.append(result)
    api.stop();result.showModal()
  }
  function summary(){
    const count=[1,2,4].filter(bit=>state().saved&bit).length
    return 'Птенцы в гнёздах · '+count+' / 3  —  Реликвии замка · '+Object.keys(castle.data.loot||{}).length+' / 5'
  }
  function struck(g){
    if(g.beacon){beacon?.struck(g);return}
    if(g.king){state().kingHP=g.hp;castle.persist()}
    if(g.king&&g.hp>0&&(g.hp<=12&&g.phase<3||g.hp<=24&&g.phase<2)){
      g.phase=g.hp<=12?3:2
      g.fury=true;g.timer=.61;g.wind=0;g.ring.visible=false
      g.volley=g.phase===2;g.pulse=g.phase===3
      say(g.pulse?'Звон льда · перепрыгни волну!':'Ледопад · выйди из круга!',2.5)
      api.play('signal',g.p,.71,.64)
    }
    if(g.hp)return
    g.ring.visible=false
    if(g.tag)state().dead[g.tag]=true
    if(g.king){
      wave.cancel();g.wind=0;shards.visible=false;shatter=0
      state().done=true;activeFight=0;castle.persist()
      globalThis.StoryJournal?.complete('nests');globalThis.StoryJournal?.record({id:'eyrie-flock',title:'Свободная стая',text:'Три птенца вернулись в свои гнёзда, Белый Клюв повержен. За троном слышно движение старой железной дороги.',type:'event'})
      api.play('signal',hero,.85,1);api.coin();api.heal()
      say('Белый Клюв повержен · стая свободна!',6)
      reunion()
      for(const guard of under)if(guard.tag.startsWith('court')){
        guard.root.visible=guard.ring.visible=false
        guard.hp=0;state().dead[guard.tag]=true
      }
    }
    if(g.tag)castle.persist()
  }
  function offer(text,fn){
    button.textContent=text;button.hidden=false;pending=fn
  }
  function action(){
    if(!pending||api.paused()||!chart.hidden)return
    const fn=pending;pending=null;button.hidden=true;fn()
  }
  button.onclick=action
  chart.onclick=()=>chart.hidden=true
  function map(){
    if(!inside)return
    chart.hidden=!chart.hidden
    if(chart.hidden)return
    if(line)return lineMap()
    const ctx=chart.getContext('2d')
    ctx.fillStyle='#100e24';ctx.fillRect(0,0,388,388)
    ctx.fillStyle='#635d87'
    for(let i=0;i<grid.length;i++)if(grid[i])ctx.fillRect(i%n*4,Math.floor(i/n)*4,4,4)
    ctx.textAlign='center';ctx.font='bold 14px sans-serif'
    const mark=(x,z,title,col)=>{
      ctx.fillStyle='#100e24';ctx.fillRect(185+x*4,185+z*4,18,18)
      ctx.fillStyle=col;ctx.fillText(title,194+x*4,199+z*4)
    }
    for(const [i,[x,z]] of rooms.entries())if(i<6||i===11)
      mark(x,z,i<3?'↑':i===11?'♛':state().saved&1<<(i-3)?'✓':'✦',i<3?'#aaf4ff':i===11?'#ff785f':'#ffd051')
    mark(hero.x-origin.x,hero.z-origin.z,'●','#6bffb5')
    ctx.fillStyle='#fff0c7';ctx.fillText('↑ Выход   ✦ Птенец   ♛ Белый Клюв',194,373)
    api.stop()
  }
  addEventListener('keydown',e=>{
    if(beacon?.keys(e)){e.preventDefault();e.stopImmediatePropagation();return}
    if(e.repeat||ui.hidden||api.paused())return
    if(inside&&(e.code==='KeyM'||!chart.hidden&&e.code==='Escape')){
      e.preventDefault();e.stopImmediatePropagation();map()
    }else if(e.code==='KeyE'&&typeof FieldStealth!=='undefined'&&FieldStealth.isCarrying()&&FieldStealth.request()){
      e.preventDefault();e.stopImmediatePropagation();
    }else if(e.code==='KeyE'&&pending){
      e.preventDefault();e.stopImmediatePropagation();action()
    }
  },true)
  function tick(p,dt,walking){
    if(!inside&&beacon?.tick(p,dt,walking)){ui.hidden=true;outside.visible=false;flock.forEach(SkebobFlight.hide);return}
    hero=p
    if(inside||!walking||api.peace())bombs.clear()
    if(!walking){if(inside)close();outside.visible=false;ui.hidden=true;return}
    if(api.paused()||result)return
    if(!chart.hidden)return
    pending=null;button.hidden=true;bar.hidden=true
    clock+=dt;lightTime.value=clock
    const s=state()
    if(inside){
      ui.hidden=false
      if(line)return tickLine(dt)
      torch.value.copy(p);torch.value.y+=2.25
      navigate()
      for(const g of under)combat(g,dt)
      if(api.peace()||boss.gearStun||!boss.hp)wave.cancel()
      wave.advance(dt,p,api.dodge,trace,api.hurt)
      avalanche(dt)
      let nearest=Infinity,room=0
      for(const [i,[x,z]] of rooms.entries()){
        const d=hypot(hero.x-origin.x-x,hero.z-origin.z-z)
        if(d<nearest){nearest=d;room=i}
      }
      const count=[1,2,4].filter(bit=>bit&s.saved).length
      label.textContent=nearest<7?rooms[room][3]:'Ходы под горой'
      if(room<3&&nearest<3)offer('Выйти на склон',()=>exit(room))
      if(room>=3&&room<6&&nearest<2.6&&cages[room-3].visible){
        if(api.peace()||!under.some(g=>g.hp&&dist(g.p,p)<4))offer('Открыть клетку',()=>freeChick(room-3))
        else say('Отгони стражей от клетки',.35)
      }
      if(!locked()&&nearest<12&&room===11){
        bar.hidden=s.done||api.peace();bar.max=kingHealth;bar.value=boss.hp
        if(s.done)offer('Вернуться к гнёздам',()=>exit(entered))
        else if(api.peace()&&nearest<5)offer('Вернуть птенцов стае',()=>{
          state().done=true;castle.persist();globalThis.StoryJournal?.complete('nests')
          exit(entered);lineSave()
        })
      }
      if(!bar.hidden){
        label.textContent='Белый Клюв  ·  '+['','Страж','Ярость','Звон льда'][boss.phase]
        task.textContent=wave.active||boss.pulse?'Перепрыгни ледяную волну':boss.gearStun?'Вожак оглушён':boss.volley?'Ледопад · уходи из круга':'Уклоняйся от удара'
      }else if(s.done&&room===11){
        label.textContent='KNOPIK GO 2 · Свободная стая'
        task.textContent=clock<until?notice:summary()
      }else if(clock<until)task.textContent=notice
      else if(s.done)task.textContent='Пещеры свободны'
      else if(count<3)task.textContent='Освободи птенцов · '+count+' / 3'
      else if(!castle.data.end)task.textContent='Печать снимет победа в замке'
      else task.textContent=api.peace()?'Верни птенцов стае у трона':'Сразись с Белым Клювом на севере'
    }else{
      const mountain=p.z<2085&&p.y>23&&!castle.active&&(!api.ridge.zone||api.ridge.zone(p.x,p.z,p.y)>0)
      outside.visible=mountain
      ui.hidden=true
      raidDelay=max(0,raidDelay-dt)
      if(!mountain||s.done)bombs.clear()
      if(onward()&&!castle.active){
        const i=story()?.chapter||0,site=station(i),d=dist(p,site)
        if(d<9&&abs(p.y-site.y)<3){
          ui.hidden=false;label.textContent=Afterglow.names[i]
          task.textContent=['Заброшенная шахта','Приливная станция','Обсерватория под мельницей'][i]
          if(d<2.6)offer(story()?.supplied?'Продолжить экспедицию':'Начать миссию',()=>{enterLine();lineSave()})
          return
        }
      }
      if(!mountain){flock.forEach(SkebobFlight.hide);return}
      if(!above.length)prepare()
      for(const fire of fires)fire.scale.y=.94+.15*sin(clock*11)+.13*cos(clock*7)
      if(api.peace()||s.done)flock.forEach(SkebobFlight.hide)
      else{
        bombs.tick(p,dt,()=>{if(!api.dodge())api.hurt()})
        if(p.y>48&&!raidDelay)raid()
        SkebobFlight.tick(flock,p,dt,clock,api.floor,()=>{if(!api.dodge())api.hurt()},api.cover,api.play)
        if(flock.some(g=>g.hp&&g.root.visible))activeFight=clock+3
      }
      for(const g of above)combat(g,dt)
      for(let i=0;i<3;i++){
        const d=dist(door(i),p)
        if(d>15||abs(p.y-door(i).y)>5)continue
        ui.hidden=false;label.textContent='Гнёзда скебобов'
        if(castle.data.end&&!s.done)label.textContent+=' · '+[1,2,4].filter(bit=>s.saved&bit).length+' / 3'
        if(!castle.data.end){task.textContent='Сначала освободи замок';continue}
        const guarded=!s.done&&!api.peace()&&above.some(g=>g.hp&&dist(g.home,door(i))<7&&!flock.includes(g))
        if(d<3.65&&!guarded)offer('Войти в пещеры',()=>enter(i))
        task.textContent=s.done?summary():guarded?'Одолей охрану у входа':'Вход под скальным сводом'
      }
      if(ui.hidden&&clock<until){ui.hidden=false;label.textContent='Два Клыка';task.textContent=notice}
    }
    for(const {body,at,id,parent} of chicks)if(parent.visible){
      body.visible=parent===outside?!!(s.saved&(1<<id)):cages[id].visible
      body.position.y=at.y+.078*Math.abs(sin(clock*4+at.x))
      body.rotation.y=sin(clock+at.x)*.84
    }
  }
  function signal(){
    const next=cages.find(c=>c.visible)
    const target=line?.target??next?.position??(locked()||state().done?pos(...rooms[entered].slice(0,2)):boss.p)
    const routePoints=[]
    let k=cell(target)
    while(route?.[k]&&route[k]!==k&&routePoints.length<190){
      routePoints.push(pos(k%n-48,Math.floor(k/n)-48));k=route[k]
    }
    const hints=line?[line.target,line.start]:cages.filter(c=>c.visible).map(c=>c.position)
    if(line?.cache.visible)hints.push(line.stash)
    if(!line)for(const [x,z] of rooms.slice(0,3))hints.push(pos(x,z))
    routePoints.reverse()
    return {target,hints,heading:routePoints.find(p=>dist(p,hero)>2.25),route:routePoints,enemies:(line?.units||under).filter(g=>g.hp&&g.root.visible).map(g=>g.p)}
  }
  return {get stage(){return beacon?.inside?beacon.stage:stage},tick,blast,enterLine,
    enterBeacon(restore=false,where){return beacon?.enter(restore,where)},
    trace:(...args)=>beacon?.inside?beacon.trace(...args):trace(...args),collide:p=>beacon?.inside?beacon.collide(p):collide(p),
    signal:()=>beacon?.inside?beacon.signal():signal(),map:()=>beacon?.inside?beacon.map():map(),struck,enter,
    exit:i=>beacon?.inside?beacon.exit():exit(i),close:()=>beacon?.inside?beacon.close():close(),
    floor:()=>beacon?.inside?beacon.floor():origin.y,revive(){
      if(beacon?.inside){beacon.revive();return}
      if(line){
        for(const g of line.units){g.p.copy(g.home);g.wind=0;g.timer=1.5}
        api.travel(story().anchor?pos(...story().anchor):line.start,true);return
      }
      wave.cancel();boss.wind=0;boss.timer=1.4;
      if(typeof Campaign!=="undefined"&&Campaign.challenge==='challenge'&&typeof CombatRules!=="undefined"&&boss.hp>0&&!state().done){boss.hp=CombatRules.phaseRetryHP(boss.hp,kingHealth,3,boss.phase);state().kingHP=boss.hp;castle.persist()}
      api.travel(pos(...rooms[checkpoint].slice(0,2)),true);say('Ты вернулся к безопасному залу')},
    get targets(){return beacon?.inside?beacon.targets:(inside?line?.units||under:outside.visible?above:[]).filter(g=>g.root.visible&&g.hp)},
    get inside(){return inside||!!beacon?.inside},get active(){return inside||!!beacon?.inside},get frozen(){return !!result||!chart.hidden||!!beacon?.frozen},
    get patrolling(){return outside.visible&&!state().done&&hero.y>48},
    get fighting(){return beacon?.inside?beacon.fighting:activeFight>clock},get data(){return castle.data},
    get roomId(){return beacon?.inside?beacon.roomId:line?'line'+story().chapter:'burrow'+entered},
    get name(){return beacon?.inside?beacon.name:line?Afterglow.names[story().chapter]:'Пещеры скебобов'},
    get followup(){return onward()?Afterglow.names[story()?.chapter||0]:beacon?.followup||null},
    get destination(){return onward()?station(story()?.chapter||0):castle.data.end&&!state().done?door(0):beacon?.destination||null}}
}
