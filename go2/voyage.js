// Fixed world coordinates shared by the atlas, the meshes and the walking surface.
function buildVoyage(scene,art,cove,port,shore,terrain,crossings=[]){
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
  function span(x,z,horizontal,length,width,profile,name,open=[],heading=null){
    const dx=heading?.dx??Number(horizontal),dz=heading?.dz??Number(!horizontal)
    const yaw=-Math.atan2(dz,dx)
    const axis=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v]
    routes.push({x,z,dx,dz,length,width,profile})
    model(x,0,z,name,({box,rod,pole,bud})=>{
      function plank(c,u,y,v,w,h,d){
        const [a,b]=axis(u,v)
        box(c,a-x,y,b-z,w,h,d,0,yaw)
      }
      const point=(u,y,v)=>{const [a,b]=axis(u,v);return [a-x,y,b-z]}
      const n=Math.ceil(length/.37),step=length/n
      for(let j=0;j<n;j++){
        const u=(j+.5)*step,h=profile(u)
        plank(colors[(j*7+Math.floor(j/5))%5],u,h-.088,0,step-.023,.176,width+.065*Math.sin(j*89))
        if(j%2===0)for(const s of [-1,1])plank(tar,u,h+.003,s*(width*.5-.27),.049,.012,.05)
      }
      for(const s of [-1,1]){
        const v=s*(width*.5-.11),m=Math.ceil(length/2.5)
        for(let j=0;j<=m;j++){
          const u=j*length/m,h=profile(u),prev=(j-1)*length/m
          if(j)rod(oak,point(prev,profile(prev)-.23,v),point(u,h-.23,v),.13)
          if(open.some(t=>Math.abs(t-u)<1.55))continue
          const [a,b]=axis(u,v)
          const depth=heading?Math.max(1.48,h-terrain(a,b)+.6):3.89
          pole(oak,a-x,h+(1.05-depth)*.5,b-z,.144,depth+1.05,.144)
          if(heading){
            if(s>0)plank(tar,u,h-.32,0,.24,.21,width+.38)
            pole(brass,a-x,h+.3,b-z,.16,.084,.16)
            if(j&&j%2)rod(oak,point(prev,profile(prev)-.3,v),point(u,h-1.33,v),.078)
          }
          for(const d of [.71,.81,1])pole(d===1?tar:rope,a-x,h+d,b-z,.145,.075,.145)
          if(j%3===0){
            pole(tar,a-x,h+1.23,b-z,.091,.54,.091)
            bud(gold,a-x,h+1.36,b-z,.16,.22,.16)
            pole(tar,a-x,h+1.6,b-z,.224,.088,.224)
          }
          if(!j||open.some(t=>t>=prev-1.54&&t<=u+1.54))continue
          rails.push({a,b,h,dx,dz,len:length/m})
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
  for(const b of crossings){
    const {x,z,length,width,h0,h1,name}=b
    span(x,z,true,length,width,u=>{
      const t=u/length
      return h0+(h1-h0)*t+1.04*Math.sin(t*Math.PI)
    },name,[],b)
  }
  // Two pieces of a listing survey schooner. The gap between them is walkable.
  const wrecks=[]
  for(const side of [-1,1]){
    const x=side*5.93,z=side<0?-2.1:-4.38
    const yaw=side<0?-.24:.39,heel=side<0?.29:-.34
    const ship=model(J+x,1.56,K+z,side<0?'Пасть · корма «Ласточки»':'Пасть · обломок носа',({box,rod,tri,bud,pole})=>{
      const rib=(i,j,s)=>{
        const u=i/12,w=2.64-(side<0?.61:2.55)*u*u
        return [side*(i*.64-3.84),-1.42+.565*j+.82*u*u,w*s*(.21+.171*j)]
      }
      for(let i=0;i<13;i++){
        for(const s of [-1,1]){
          const last=4+Number(i>2)+Number((i*3+s)%5!==0)
          for(let j=0;j<last;j++){
            const a=rib(i,j,s),b=rib(i,j+1,s)
            rod(oak,a,b,.122)
            if(!i||j>=4&&i<4||(j===4&&s>0&&i>4&&i<9))continue
            const c=rib(i-1,j,s),d=rib(i-1,j+1,s),wood=colors[(i+2*j)%5]
            tri(wood,a,b,c);tri(wood,b,d,c)
            if(j===3||j===5)rod(j===5?rope:tar,c,a,.058)
          }
          if(i<4)rod(colors[i],[side*(i*.64-3.84),.06,s*1.77],[side*(i*.64-4.45),.26+i*.17,s*1.91],.074)
        }
        if(i>2){
          const a=rib(i,4,1)
          box(colors[i%5],a[0],a[1]-.08,0,.643,.18,2*a[2],0,0,.054*side)
          rod(tar,rib(i,4,-1),rib(i,4,1),.072)
        }
      }
      if(side<0){
        box(oak,-2.36,2.1,0,2.43,2.15,3.54)
        for(const s of [-1,1])for(let i=0;i<3;i++){
          box(brass,-3.14+.72*i,2.29,1.79*s,.56,.58,.082)
          box(0x274158,-3.14+.72*i,2.29,1.85*s,.39,.39,.064)
        }
        for(let i=0;i<8;i++)box(colors[(i+3)%5],-3.68+.37*i,3.19,0,.35,.17,4.23)
        rod(tar,[.76,.46,0],[1.04,10.43,0],.213)
        rod(oak,[-2.2,9.12,0],[4.66,8.48,0],.14)
        for(const s of [-1,1]){
          rod(rope,[1.02,9.68,0],[-2.54,2.46,2.15*s],.032)
          rod(rope,[1.02,9.68,0],[2.5,1.3,1.91*s],.038)
        }
        for(let i=0;i<18;i++){
          if(i===3||i===14)continue
          const p=n=>[-2.13+n*.36,9.02-n*.032,0]
          const q=n=>[-2.12+n*.34,5.75+.76*Math.sin(n*2.7),.74+.46*Math.cos(n*.5)]
          const m=n=>[-2.12+n*.35,7.56-n*.032,1.02]
          const c=i%4?0xd4bd93:0xbba47d
          tri(c,p(i),m(i),p(i+1));tri(c,p(i+1),m(i),m(i+1))
          if(i%5!==1)tri(c,m(i),q(i),m(i+1))
          if(i%3)tri(c,m(i+1),q(i),q(i+1))
        }
      }else{
        rod(oak,[1,1.86,0],[7,4.54,.08],.14)
        rod(rope,[7,4.54,.08],[3.57,-.42,0],.05)
        for(let j=0;j<7;j++)rod(j%2?brass:tar,[.11,1.24,0],[j*.073,2.32+.71*Math.sin(j),.13*Math.cos(j)],.089)
        for(let i=0;i<8;i++)bud(0x347361,-1.34+.23*i,1.31,1.45,.32,.19,.28)
      }
    })
    ship.rotation.order='YXZ';ship.rotation.y=yaw;ship.rotation.x=heel
    wrecks.push({x:J+x,z:K+z,yaw,side})
  }
  model(J,0,K,'Пасть · базальтовая гряда',({bud,rod,box})=>{
    for(let i=0;i<36;i++){
      const a=.1+i*.105,r=22+2.7*Math.sin(3.43*i)
      const x=r*Math.cos(a),z=-r*Math.sin(a)-2,h=1.6+7.7*Math.sin(a)**2*(.68+.32*Math.sin(i*12.23))
      if(z>1&&x<0)continue
      for(let q=0;q<5;q++)bud([0x293850,0x39415c,0x535072,0x796475,0x9b827a][q],x-.36*q,h*(q*.18)-.97,z,3.08-q*.44,h*.39,2.9-q*.45,.09,a,.29)
    }
    for(let i=0;i<27;i++){
      const x=13*Math.cos(i*13.9),z=5.1+3.1*Math.sin(i*.72),y=terrain(J+x,K+z)
      box(colors[i%5],x,y+.042,z,.18,.1,.76+.45*Math.sin(i),0,i*1.9,.064)
    }
  })
  function deck(x,z){
    if(x<X-32||x>X+145)return null
    for(const r of routes){
      const u=(x-r.x)*r.dx+(z-r.z)*r.dz,v=(z-r.z)*r.dx-(x-r.x)*r.dz
      if(u>=0&&u<=r.length&&Math.abs(v)<r.width/2)return r.profile(u)
    }
    return null
  }
  function contact(p){
    for(const hull of wrecks){
      const dx=p.x-hull.x,dz=p.z-hull.z,c=Math.cos(hull.yaw),s=Math.sin(hull.yaw)
      const along=dx*c-dz*s,cross=dx*s+dz*c
      const u=4.23-Math.abs(along),v=2.58-Math.abs(cross)
      if(u<=0||v<=0||p.y>4.65)continue
      const a=u<v?u*Math.sign(along||1):0,b=u>=v?v*Math.sign(cross||1):0
      p.x+=a*c+b*s;p.z+=-a*s+b*c
    }
    if(deck(p.x,p.z)==null)return
    for(const {a,b,h,dx,dz,len} of rails){
      const u=(p.x-a)*dx+(p.z-b)*dz,v=(p.z-b)*dx-(p.x-a)*dz
      if(u>0||u< -len||Math.abs(v)>.26||p.y>h+.94)continue
      const correction=(v<0?-.26:.26)-v
      p.x-=correction*dz;p.z+=correction*dx
    }
  }
  const offset=([x,z])=>[3440/3+x,6788/3+z]
  const sites={
    beach:[1080,shore(1080)-3],port:port(0,-5),boat:port(0,14),
    camp:offset([0,9]),fire:offset(ForestPost.radio),
    cell:offset([ForestPost.cage[0],ForestPost.cage[1]+1.82]),
    marsh:[X,Z],west:[X-24,Z+18],east:[X+24,Z+18],sluice:[X,Z+20],
    sands:[1232,2366],dawn:[1253,2351],noon:[1267,2371],dusk:[1238,2380],
    landing:[J-12,K+7],journal:[J-6,K+2.7],core:[J,K-7.9],sounder:[J+10.7,K+4.4]
  }
  const devices={}
  for(const [name,[x,z]] of Object.entries(sites)){
    const mirror=['dawn','noon','dusk'].includes(name),winch=['west','east','sluice'].includes(name)
    if(!mirror&&!winch&&name!=='fire')continue
    const y=deck(x,z)??cove.walk(x,z)??terrain(x,z)
    const side=name==='west'?-.89:name==='east'?.89:0
    const rear=name==='sluice'?-.92:winch?0:-.84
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
      }
    })
    if(mirror||winch)devices[name]=model(x+side,y+1.26,z+rear,name+" · привод",({box,rod,pole})=>{
      if(mirror){
        box(brass,0,0,0,1,.99,.14,0,0,.785)
        for(const s of [-1,1])box(0x98ede6,0,0,s*.081,.81,.81,.043,0,0,.785)
        box(gold,0,.7,0,.12,.13,.19)
        for(let i=0;i<['dawn','noon','dusk'].indexOf(name)+1;i++)box(0xfff8d3,i*.13-.13,.03,.13,.078,.35,.05)
      }else for(let j=0;j<8;j++){
        const p=(k,r)=>[r*Math.sin(k*Math.PI/4),r*Math.cos(k*Math.PI/4),0]
        rod(brass,p(j,0),p(j,.61),.043);rod(oak,p(j,.46),p(j+1,.46),.065)
        if(!j)box(gold,0,.59,0,.14,.14,.14)
      }
    })
  }
  const [fx,fz]=offset(ForestPost.cage)
  const ranger=model(fx,terrain(fx,fz),fz,"Стан · следопыт Рыжик",({box,pole,bud,cone,rod})=>{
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
  for(const name of ['journal','core','sounder']){
    const [x,z]=sites[name]
    model(x,terrain(x,z),z,name,({box,rod,pole,bud})=>{
      if(name==='journal'){
        box(oak,0,.24,0,1.26,.55,.73)
        for(const s of [-1,1]){
          box(brass,.47*s,.26,0,.058,.58,.76)
          box(0xeecf8c,s*.153,.559,0,.319,.08,.54,0,0,s*.164)
          for(let j=0;j<5;j++)box(tar,s*.157,.605,j*.075-.14,.216,.013,.019,0,0,s*.164)
        }
      }else if(name==='core'){
        for(let i=0;i<9;i++){
          const a=2.4*i,h=.33+.24*Math.cos(i)
          bud(0x42435a,.68*Math.sin(a),.04,.68*Math.cos(a),.39,.31,.39)
          rod(i%2?0x4ab79d:0x9ee3c9,[.68*Math.sin(a),.17,.68*Math.cos(a)],[.49*Math.sin(a),.43+h,.49*Math.cos(a)],.133)
        }
      }else{
        pole(0xc3412a,0,.43,0,.38,.96,.38)
        pole(rope,0,.58,0,.394,.153,.394)
        pole(tar,0,.96,0,.45,.138,.45)
        for(let i=0;i<3;i++)rod(brass,[.19*Math.sin(i*2.1),1,.19*Math.cos(i*2.1)],[0,1.45,0],.037)
        bud(0x6beac9,0,1.51,0,.16,.13,.16)
      }
    })
  }
  const cutter=model(J-13,.16,K+13,"Катер Черемши",({box,bud,rod})=>{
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
  const [lensX,lensZ]=sites.sands
  model(lensX,terrain(lensX,lensZ),lensZ,'Телеграф · приёмная линза',({box,pole,bud})=>{
    pole(oak,0,.54,0,.18,1.08,.18)
    pole(brass,0,.98,0,.45,.112,.45)
    bud(0x86e9ec,0,1.36,0,.42,.42,.42)
    for(let i=0;i<8;i++)box(brass,.48*Math.sin(i*Math.PI/4),1.36+.48*Math.cos(i*Math.PI/4),0,.41,.065,.09,0,0,-i*Math.PI/4)
  })
  const lamps={}
  for(const name of ['west','east','sluice']){
    const wheel=devices[name].position
    lamps[name]=model(wheel.x,wheel.y+.85,wheel.z,'Индикатор потока',({bud})=>bud(0x52ff96,0,0,0,.19,.19,.19))
    lamps[name].visible=false
    model(wheel.x,wheel.y,wheel.z,'Шлюз · привод',({pole,box,rod})=>{
      for(const s of [-1,1]){
        pole(0x276961,s*.69,-.38,-.2,.087,1.76,.087)
        rod(tar,[s*.69,.51,-.2],[0,.51,-.2],.091)
      }
      box(tar,0,.84,-.12,.81,.52,.16)
      box(name==='west'?0x71bcff:name==='east'?gold:0xff7346,0,.84,-.02,.37,.31,.06)
      if(name==='sluice'){
        pole(0x256764,0,-.7,-.54,.48,1.21,.48)
        for(let i=0;i<5;i++)pole(brass,0,-i*.17,-.54,.5,.078,.5)
      }
    })
  }
  return {sites,deck,contact,devices,cutter,routes,wrecks,ranger,lamps,patrol:ForestPost.patrol.map(offset)}
}
