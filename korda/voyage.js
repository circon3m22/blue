// Fixed world coordinates shared by the atlas, the meshes and the walking surface.
function buildVoyage(scene,art,cove,port,shore,terrain){
  const X=cove.X,Z=cove.Z0,J=4430/3,K=7808/3
  const routes=[],rails=[]
  const oak=0x613c35,tar=0x343043,rope=0xe6b578,gold=0xffbc47,brass=0xc07832
  const colors=[0xa76244,0xad7151,0x985442,0xbc805a,0x905344]
  function model(x,y,z,name,draw){
    const mesh=art(draw,name)
    mesh.position.set(x,y,z);mesh.castShadow=true;scene.add(mesh)
    return mesh
  }
  // The deck collider uses the same profile as each individual plank.
  function span(x,z,horizontal,length,width,profile,name,open=[]){
    const axis=(u,v)=>horizontal?[x+u,z+v]:[x+v,z+u]
    routes.push({x,z,horizontal,length,width,profile})
    model(x,0,z,name,({box,rod,pole,bud})=>{
      function plank(c,u,y,v,w,h,d){
        const [a,b]=axis(u,v)
        box(c,a-x,y,b-z,horizontal?w:d,h,horizontal?d:w)
      }
      const point=(u,y,v)=>{const [a,b]=axis(u,v);return [a-x,y,b-z]}
      const n=Math.ceil(length/.37),step=length/n
      for(let j=0;j<n;j++){
        const u=(j+.5)*step,h=profile(u)
        plank(colors[j*7%5],u,h-.088,0,step-.012,.176,width+.065*Math.sin(j*89))
        if(j%2===0)for(const s of [-1,1])plank(tar,u,h+.003,s*(width*.5-.27),.049,.012,.05)
      }
      for(const s of [-1,1]){
        const v=s*(width*.5-.11),m=Math.ceil(length/2.5)
        for(let j=0;j<=m;j++){
          const u=j*length/m,h=profile(u),prev=(j-1)*length/m
          if(j)rod(oak,point(prev,profile(prev)-.23,v),point(u,h-.23,v),.13)
          if(open.some(t=>Math.abs(t-u)<1.55))continue
          const [a,b]=axis(u,v)
          pole(oak,a-x,h-1.42,b-z,.125,4.94,.125)
          for(const d of [.71,.81,1])pole(d===1?tar:rope,a-x,h+d,b-z,.145,.075,.145)
          if(j%3===0){
            pole(tar,a-x,h+1.23,b-z,.091,.54,.091)
            bud(gold,a-x,h+1.36,b-z,.16,.22,.16)
            pole(tar,a-x,h+1.6,b-z,.224,.088,.224)
          }
          if(!j||open.some(t=>t>=prev-1.54&&t<=u+1.54))continue
          rails.push({a,b,h,horizontal,len:length/m})
          for(let k=0;k<3;k++){
            const cord=q=>point(prev+(u-prev)*q,profile(prev+(u-prev)*q)+.84-.18*Math.sin(q*Math.PI),v)
            rod(rope,cord(k/3),cord((k+1)/3),.038)
          }
          rod(oak,point(prev,profile(prev)-1.44,v),point(u,h-.3,v),.066)
        }
      }
    })
  }
  for(const s of [-1,1]){
    for(const dir of [-1,1]){
      const end=Math.max(.56,terrain(X+s*24,Z+dir*30))
      span(X+s*24,Z+(dir<0?-30:0),false,30,2.85,u=>{
        const t=(dir<0?30-u:u)/30
        return 1.64-.9/7+.61*Math.sin(Math.PI*t)+(end-1.64+.9/7)*t**4
      },"Заводь · подвесная переправа",[dir<0?30:0,dir<0?10:20])
    }
  }
  const bank=1.64-.9/7+.61*Math.sin(Math.PI*2/3)-.16
  span(X-24,Z+20,true,48,2.9,u=>bank+.34*Math.sin(Math.PI*u/48),"Мост фонарщиков",[0,48])
  // A salvage wharf wraps the broken keel. Leave the west approach open for the cutter.
  span(J-15,K+7,true,29,6,()=>1.68,"Пасть · причал спасателей",[0,8,15,22,29])
  span(J-7,K+1,false,6,3,()=>1.68,"Левый борт",[0,6])
  span(J+7,K+1,false,6,3,()=>1.68,"Правый борт",[0,6])
  span(J-7,K+2,true,14,2.5,()=>1.68,"Палуба каравеллы",[0,14])
  model(J,0,K,"Пасть · клыки рифа",({box,rod,bud,cone,tri,pole})=>{
    for(let i=0;i<27;i++){
      const a=.97+i*.156,r=21+4*Math.sin(i*13.7),h=3+9*(.5+.5*Math.sin(i*2.7))**2
      const x=r*Math.cos(a),z=-r*Math.sin(a)-3
      if(z>0&&x<0)continue
      for(let j=0;j<5;j++){
        const w=3.9-j*.59
        bud([0x343349,0x51475b,0x6a5560,0x957268,0xc79978][j],x+j*.38,h*j*.148-1,z,w,h*.36,w*.8,.18,a,.24)
      }
      cone(0xdac6a0,x+1,h*.78,z,1.66,h*.72,1.27,.14,a,-.31)
      for(let v=0;v<4;v++)bud(0x9fe0d3,x+3*Math.sin(v),.12,z+3*Math.cos(v),1.33,.16,.76)
    }
    for(const s of [-1,1]){
      const x=7*s
      rod(oak,[x,-2,1],[x,6.5,1],.21)
      rod(oak,[x-1.25,5.75,1],[x+1.25,5.75,1],.125)
      rod(rope,[x,6,1],[2,11,0],.04)
      tri(0xb0383d,[x,6.45,1],[x,5.6,1],[x+2*s,6.12,1])
      for(let j=0;j<4;j++){
        const u=s*(10+j),y=2.15
        pole(oak,u,y,4.64,.42,.94,.42)
        for(const v of [-.32,.32])pole(tar,u,y+v,4.64,.438,.064,.438)
      }
    }
    for(let i=0;i<11;i++)box(colors[i%5],i-5,1.36,0,1.01,.26,3)
  })
  function deck(x,z){
    if(Math.abs(x-X)>28&&Math.abs(x-J)>17)return null
    for(const r of routes){
      const u=r.horizontal?x-r.x:z-r.z,v=r.horizontal?z-r.z:x-r.x
      if(u>=0&&u<=r.length&&Math.abs(v)<r.width/2)return r.profile(u)
    }
    return null
  }
  function contact(p){
    if(deck(p.x,p.z)==null)return
    for(const {a,b,h,horizontal,len} of rails){
      const u=horizontal?p.x-a:p.z-b,v=horizontal?p.z-b:p.x-a
      if(u>0||u< -len||Math.abs(v)>.26||p.y>h+.94)continue
      p[horizontal?'z':'x']+=(v<0?-.26:.26)-v
    }
  }
  const sites={
    beach:[1080,shore(1080)-3],port:port(0,-5),boat:port(0,14),
    camp:[3440/3,6788/3+9],fire:[3440/3+2,6788/3+1],
    marsh:[X,Z],west:[X-24,Z+18],east:[X+24,Z+18],sluice:[X,Z+20],
    sands:[1232,2366],dawn:[1253,2351],noon:[1267,2371],dusk:[1238,2380],
    landing:[J-12,K+7],left:[J-7,K+2],right:[J+7,K+2],wheel:[J,K+7]
  }
  const devices={}
  for(const [name,[x,z]] of Object.entries(sites)){
    const mirror=['dawn','noon','dusk'].includes(name),winch=['west','east','sluice','left','right','wheel'].includes(name)
    const y=deck(x,z)??cove.walk(x,z)??terrain(x,z)
    const side=name==='west'?-.89:name==='east'?.89:name==='left'?-.94:name==='right'?.94:0
    const rear=name==='wheel'?-2.25:name==='sluice'?-.92:winch?0:-.84
    model(x+side,y,z+rear,name,({box,rod,pole,cone})=>{
      pole(oak,0,.57,0,.106,1.3,.106)
      for(let j=0;j<3;j++)pole(j===1?brass:tar,0,.09+j*.12,0,.36-j*.062,.12,.36-j*.062)
      if(name==='fire'){
        box(oak,0,.61,0,1.52,.11,.73)
        box(0x44615d,0,.89,0,1.21,.56,.58)
        box(tar,0,.89,.301,1.09,.45,.054)
        for(let i=0;i<6;i++)box(0x928879,-.42+.061*i,.88,.34,.026,.29,.032)
        box(0x8cdfbb,.22,.98,.34,.44,.13,.024)
        for(const x of [.1,.34])pole(brass,x,.77,.35,.075,.09,.075,Math.PI/2)
        rod(tar,[-.48,1.1,0],[-.65,2.4,0],.024)
      }else if(!winch&&!mirror){
        box(oak,0,1.04,0,1.05,.64,.12)
        for(const s of [-1,1])box(rope,0,1.04+s*.31,0,1.12,.069,.17)
        box(gold,0,1.04,-.07,.32,.32,.04,0,0,.785)
        box(gold,0,1.04,.07,.32,.32,.04,0,0,.785)
        cone(tar,0,1.52,0,.78,.34,.45)
      }
    })
    if(mirror||winch)devices[name]=model(x+side,y+1.26,z+rear,name+" · привод",({box,rod,pole})=>{
      if(mirror){
        box(brass,0,0,0,1,.99,.14,0,0,.785)
        for(const s of [-1,1])box(0x98ede6,0,0,s*.081,.81,.81,.043,0,0,.785)
        box(gold,0,.7,0,.12,.13,.19)
      }else for(let j=0;j<8;j++){
        const p=(k,r)=>[r*Math.sin(k*Math.PI/4),r*Math.cos(k*Math.PI/4),0]
        rod(brass,p(j,0),p(j,.61),.043);rod(oak,p(j,.46),p(j+1,.46),.065)
        if(!j)box(gold,0,.59,0,.14,.14,.14)
      }
    })
  }
  const [fx,fz]=sites.camp
  model(fx-1.42,terrain(fx-1.42,fz),fz,"Стан · следопыт Рыжик",({box,pole,bud,cone,rod})=>{
    for(const s of [-1,1]){
      bud(tar,s*.155,.137,.04,.144,.146,.204)
      bud(0xa0562b,s*.31,.58,.04,.124,.24,.14)
      cone(0xb46a32,s*.29,1.52,.035,.16,.4,.11)
    }
    bud(0x416343,0,.55,0,.36,.45,.3)
    bud(0xb76531,0,1.13,0,.494,.44,.411)
    bud(0xffe6bc,0,1.01,.26,.324,.213,.233)
    for(const s of [-1,1])bud(tar,s*.175,1.183,.373,.046,.057,.039)
    bud(tar,0,1.08,.487,.069,.056,.049)
    pole(0x526540,0,1.44,0,.56,.06,.56)
    pole(0x40573c,0,1.55,0,.36,.22,.36)
    pole(rope,0,1.51,0,.365,.059,.365)
    rod(oak,[.41,.03,.19],[.48,1.46,.22],.045)
  })
  const beacon=model(J+2,10.48,K,"Пасть · путевой огонь",({bud,rod})=>{
    bud(0xfff0a2,0,0,0,.61,.8,.61)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      rod(0xffb433,[.82*Math.cos(a),.82*Math.sin(a),0],[1.44*Math.cos(a),1.44*Math.sin(a),0],.066)
    }
  })
  beacon.visible=false
  const cutter=model(J-12,.16,K+12,"Катер Черемши",({box,bud,rod})=>{
    for(let i=-5;i<=5;i++){
      const w=1.48-.033*i*i
      box(0x155068,i*.56,.31,0,.585,.82,w*2)
      box(rope,i*.56,.77,0,.585,.13,w*2)
      for(const s of [-1,1])box(0xaa4931,i*.56,.96,s*w,.58,.4,.085)
    }
    box(0xffedbd,-.64,1.43,0,2.29,1.2,1.85)
    box(0xad402b,-.64,2.13,0,2.58,.22,2.12)
    for(const s of [-1,1])for(let i=0;i<3;i++)box(0x294760,-1.34+.69*i,1.69,s*.94,.59,.56,.064)
    rod(tar,[-.71,2,0],[-.71,3.54,0],.06)
    bud(gold,-.71,3.55,0,.13,.18,.13)
  })
  return {sites,deck,contact,devices,beacon,cutter}
}
