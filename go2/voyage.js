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
    const gap=(s,u,v=u)=>open.some(t=>{const n=typeof t==="number"?t:t.u;return (typeof t==="number"||t.side===s)&&n>=u-1.55&&n<=v+1.55});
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
          if(gap(s,u))continue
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
          if(!j||gap(s,prev,u))continue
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
  span(X-24,Z+20,true,48,2.9,u=>bank+.34*Math.sin(Math.PI*u/48),"Мост фонарщиков",[0,48,{u:31.7,side:-1}]);
  const pump=globalThis.PumpBasin?.create(X,Z,bank,model);
  // The west wheel opens onto a single lantern bridge. It meets the
  // natural rise on the island, not a second invisible floor under it.
  const fortX=X-56,fortZ=Z+20
  const approach=terrain(fortX+10,fortZ)
  span(fortX+10,fortZ,true,22,3.35,u=>approach+(bank-approach)*u/22+.31*Math.sin(Math.PI*u/22),
    'Чёрная кочка · мост к гарнизону',[0,22])
  const barricades=[],palisade=[],garrison=[]
  function fortProp(dx,dz,name,r,draw){
    const x=fortX+dx,z=fortZ+dz
    if(r>1)garrison.push([x,z,r>2?3.26:2.36])
    if(r)barricades.push([x,z,r+.31])
    return model(x,terrain(x,z),z,name,draw)
  }
  const moss=0x456148,reed=0xa99751,ember=0xff9943
  for(const sign of [-1,1]){
    fortProp(8,sign*4.25,'Дозорная вышка',1.45,({pole,rod,box,cone})=>{
      for(const i of [-1,1])for(const j of [-1,1]){
        pole(oak,i,1.76,j,.17,5.1,.17)
        rod(tar,[i,.18,j],[-i,2.52,j],.09)
        box(brass,i,2.19,j,.4,.29,.4)
      }
      for(let j=-5;j<=5;j++)box(colors[(j+5)%5],j*.25,2.745,0,.24,.086,2.81)
      for(const s of [-1,1]){
        pole(oak,s*.35,1.31,1.36,.063,3.2,.063)
        for(const t of [-1,1]){
          for(const y of [.32,2.29,3.69])pole(rope,s,y,t,.194,.12,.194)
          rod(oak,[s,.33,t],[s,2.48,-t],.09)
        }
      }
      for(let k=0;k<9;k++)box(rope,0,.24+k*.297,1.37,.86,.084,.093)
      box(tar,0,2.6,0,2.86,.24,2.86)
      for(let j=0;j<3;j++)cone([moss,reed,0x646431][j],0,4.76+.33*j,0,2.36-j*.52,1.48-j*.28,2.36-j*.52)
      for(const i of [-1,1]){
        box(oak,0,3.2,i*1.13,2.6,.47,.13)
        box(oak,i*1.13,3.2,0,.13,.47,2.6)
      }
      pole(ember,0,3.55,0,.39,.79,.39)
      pole(tar,0,5.75,0,.078,2.38,.078)
      box(0xa73529,.68,6.42,0,1.37,.75,.083)
      box(gold,.64,6.42,.06,.33,.33,.08,0,0,.785)
    })
    fortProp(-5,sign*7.84,'Казарма торфяного дозора',2.45,({pole,box,cone,rod})=>{
      pole(tar,0,1.14,0,2.3,2.83,2.3)
      for(let j=0;j<25;j++){
        const a=j*6.283/25,x=Math.cos(a),z=Math.sin(a)
        pole(colors[j%5],2.22*x,1.21,2.22*z,.32,2.68,.32)
        if(j%4===0)box(ember,2.54*x,1.52,2.54*z,.42,.52,.09,0,Math.PI/2-a)
      }
      for(let j=0;j<32;j++){
        const a=j*Math.PI/16,u=Math.cos(a),v=Math.sin(a)
        rod(j%2?oak:rope,[3.2*u,2.18,3.2*v],[.73*u,4.53,.73*v],.066)
      }
      for(let k=-3;k<=3;k++)box(k%2?oak:tar,k*.186,1.08,-sign*2.52,.178,2.12,.147)
      for(const y of [.41,1.84])box(brass,0,y,-sign*2.6,1.41,.092,.073)
      box(oak,0,2.21,-sign*2.55,1.98,.166,.34)
      for(let j=0;j<4;j++)cone(j%2?moss:reed,0,3.01+j*.39,0,3.26-j*.6,1.64-j*.21,3.26-j*.6)
    })
    for(let i=0;i<2;i++)fortProp(1+i*1.32,sign*5.61,'Ящики с порохом',.69,({box})=>{
      box(oak,0,.61,0,1.22,1.28,1.24)
      for(const k of [-1,1])box(tar,k*.45,.63,0,.14,1.34,1.32)
      box(brass,0,.6,.65,.38,.38,.07,0,0,.78)
    })
  }
  fortProp(0,0,'Чёрная кочка · частокол',0,({pole,cone,box,rod})=>{
    for(let j=0;j<96;j++){
      const a=j*Math.PI/48,x=11.76*Math.cos(a),z=11.76*Math.sin(a)
      if(Math.abs(x)<2.13||Math.abs(z)<2.3)continue
      palisade.push([fortX+x,fortZ+z])
      const h=1.36+.32*Math.sin(13*j)
      for(const y of [.42,.97])box(oak,x*.972,y,z*.972,.17,.126,.84,0,-a)
      pole(colors[j%5],x,h*.5-.38,z,.28,h+.76,.28)
      cone(reed,x,h+.19,z,.28,.41,.28)
      if(j%3===0)rod(moss,[x,h-.15,z],[x+.26,h-.65,z+.24],.18)
    }
    for(const k of [-1,1]){
      pole(oak,-9.6,2,k*1.38,.17,4.54,.17)
      box(ember,-9.6,3.82,k*1.38,.54,.73,.54)
    }
    box(tar,-9.6,3.23,0,.29,.18,3.44)
    box(0x952936,-9.6,2.01,0,.1,2.24,2.34)
    box(gold,-9.53,2.01,0,.12,.87,.87,.78)
  })
  fortProp(0,0,'Сундук гарнизона',0,({box})=>{
    box(tar,0,.32,0,1.29,.68,.83)
    box(0x34716a,0,.77,0,1.34,.27,.87)
    for(const x of [-.48,.48])box(brass,x,.48,0,.12,.93,.91)
  })
  const pumpKey=fortProp(0,0,'Ключ от насоса',0,({box,pole})=>{
    pole(gold,-.3,1.35,0,.26,.12,.26)
    pole(tar,-.3,1.35,0,.135,.13,.135)
    box(gold,.18,1.35,0,.68,.13,.14)
    for(const x of [.29,.48])box(gold,x,1.35,.1,.09,.13,.21)
  })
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
  // Windward basalt needles. Facets share rings across strata but have
  // individual fracture planes, pale seams and salt bleached caps.
  const teeth=[]
  const moorings=[port(0,41),[J-27,K+7]]
  span(J-23,K+7,true,11,2.7,u=>1.69+.02*u,'Пасть · причал спасателей',[0,11])
  model(J,0,K,'Пасть · Каменные клыки',({bud,rod,box,tri})=>{
    const stone=[0x182938,0x243849,0x2b4051,0x45596b,0x586776,0x74818a,0x99a6a4]
    function spire(x,z,r,h,lean,seed){
      teeth.push([x,z,r])
      const count=h>8?13:9
      const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
      const strata=[[-2,.78],[.16,1.04],[.52,1.02],[.64,1],[.97,.94],
        ...[[.28,.98],[.42,.89],[.448,.93],[.48,.9],[.66,.81],[.71,.71],[.88,.59],[1,.34]].map(([t,w])=>[.97+(h-.97)*t,w])]
      let last
      for(const [j,[level,width]] of strata.entries()){
        const t=Math.max(0,level/h),ring=[]
        for(let i=0;i<count;i++){
          const a=(i+.13*Math.sin(17*i+seed))*Math.PI*2/count+seed
          const column=.11*Math.sin(seed+7*i)+.055*Math.cos(23*i)
          const w=r*width*(1+column+.042*Math.sin(3*j+seed+2*i))
          const ridge=(.05+.28*t)*Math.sin(i+seed)+t*.068*h*Math.cos(a*2)
          ring.push([x+t*t*lean+w*Math.cos(a),level+ridge,z+w*.85*Math.sin(a)+.21*t*r])
        }
        if(last)for(let i=0;i<count;i++){
          const n=(i+1)%count,A=last[i],B=ring[i],C=ring[n],D=last[n]
          const shade=Math.sin(seed+i*4.85+j*.38)
          const base=j<3?1:j===3?4:j===6||j===10?2:j===7?5:j>10?5:3
          const k=base+(shade>.54?1:shade<-.63?-1:0)
          tri(stone[k],A,B,C);tri(stone[k],A,C,D)
          if(j===12)tri(i%3?0xa9aea3:0x859395,B,C,[x+lean,h+.29,z+.21*r])
          if(j>=5&&j!==7&&j!==8&&shade>.29){
            // Fine dark splits and broken quartz veins on the exposed facet.
            const lip=v=>[v[0]+.018*(v[0]-x-lean*t*t),v[1],v[2]+.018*(v[2]-z-.21*r*t)]
            tri(j===9?0xb3b6a8:0x172734,lip(mix(A,B,.11)),lip(mix(B,C,.07)),lip(mix(B,C,.15)))
          }
          if(j===2&&i%3===0)bud(0x28504e,...B,.25,.13,.27)
        }
        last=ring
      }
    }
    for(let i=0;i<24;i++){
      const a=i*Math.PI/23,r=21+2.3*Math.sin(i*3.1)
      const x=r*Math.cos(a),z=-r*Math.sin(a)-2
      spire(x,z,3.3+1.3*Math.cos(i),5+Math.sin(a)**2*10+3.3*Math.sin(4*i),-x*.27,i)
    }
    for(const s of [-1,1]){
      spire(s*14,-13,4,21+s*3,-s*6,s)
      spire(s*22,-14,3,12,-s*3,s+2)
      for(let i=0;i<6;i++)spire(s*(16+i*1.35),-5-i*2.7,1.9,3+3*Math.sin(i*5)**2,-s,i*.41)
    }
    for(let i=0;i<7;i++)spire(17+i*1.56,6+i*1.46,2.7,2+Math.sin(i*2.2)*1.5,-1,i)
    // Tattered silhouette of a second wreck on the shoals.
    for(let i=-6;i<=6;i++){
      const x=i-6,z=16+.23*i,w=2.7-.041*i*i
      for(const s of [-1,1]){
        const end=[x,.86+.18*i+.67*Math.sin(i*4+s),z+s*w]
        rod(oak,[x,-1,z],end,.18)
        if(i> -6&&i%4){
          const next=[x-1,end[1]-.12,end[2]-.23]
          rod(colors[(i+6)%5],end,next,.24)
          rod(tar,[x,end[1]-.38,end[2]],[x-1,next[1]-.38,next[2]],.2)
        }
      }
    }
    rod(tar,[-5,-2,16],[-1,8,18],.27)
    rod(oak,[-5,6,17],[2,5,18],.14)
    rod(rope,[-12,.4,16],[-1,8,18],.045)
    for(let i=0;i<9;i++){
      const x=-5+i*.38
      tri(i%3?0xb7af94:0x928c81,[x,6-i*.054,17+i*.054],[x+.4,5.94-i*.054,17.05+i*.054],[x+.8,3+Math.sin(i*7),18.1])
    }
    for(let i=0;i<27;i++){
      const x=13*Math.cos(i*13.9),z=5.1+3.1*Math.sin(i*.72),y=terrain(J+x,K+z)
      box(colors[i%5],x,y+.042,z,.18,.1,.76+.45*Math.sin(i),0,i*1.9,.064)
    }
  })
  function deck(x,z){
    const service=pump?.surface(x,z);if(service)return service.floor;
    if(x>=J-23&&x<=J-12&&Math.abs(z-K-7)<1.35)return 1.69+.02*(x-J+23)
    if(x<X-47||x>X+145)return null
    for(const r of routes){
      const u=(x-r.x)*r.dx+(z-r.z)*r.dz,v=(z-r.z)*r.dx-(x-r.x)*r.dz
      if(u>=0&&u<=r.length&&Math.abs(v)<r.width/2)return r.profile(u)
    }
    return null
  }
  function contact(p){
    pump?.contact(p);
    if(Math.abs(p.x-fortX)<15&&Math.abs(p.z-fortZ)<15){
      for(const [x,z,r] of barricades){
        const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
        if(d<r){p.x=x+r*(d?dx/d:1);p.z=z+r*(d?dz/d:0)}
      }
      const dx=p.x-fortX,dz=p.z-fortZ,d=Math.hypot(dx,dz)
      if(Math.abs(dx)>2.13&&Math.abs(dz)>2.3&&Math.abs(d-11.76)<.56){
        const k=(d<11.76?11.2:12.32)/d
        p.x=fortX+dx*k;p.z=fortZ+dz*k
      }
    }
    if(Math.hypot(p.x-J,p.z-K)<38)for(const [x,z,r] of teeth){
      const u=p.x-J-x,v=p.z-K-z,d=Math.hypot(u,v)
      if(d<r&&d>.001){p.x+=u*(r/d-1);p.z+=v*(r/d-1)}
    }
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
    beach:[1080,shore(1080)-3],port:port(0,-5),boat:port(0,35),
    camp:offset([0,9]),fire:offset(ForestPost.radio),
    cell:offset([ForestPost.cage[0],ForestPost.cage[1]+1.82]),
    bogfort:[fortX,fortZ],marsh:[X,Z],west:[X-24,Z+18],east:[X+24,Z+18],sluice:[X,Z+20],
    sands:[1232,2366],dawn:[1253,2351],noon:[1267,2371],dusk:[1238,2380],
    landing:[J-22,K+7],journal:[J-6,K+2.7],core:[J,K-7.9],sounder:[J+10.7,K+4.4]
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
  const ranger=islandCharacter(art,'ranger')
  ranger.name="Стан · следопыт Катрол"
  ranger.position.set(fx,terrain(fx,fz),fz);scene.add(ranger)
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
  // Open rescue launch. Longitudinal stations describe a continuous
  // V bottom, chine, painted waterline, flared bow and inboard coaming.
  const cutter=model(moorings[0][0],.16,moorings[0][1],"Катер Черемши",({box,bud,rod,tri,pole})=>{
    const navy=0x143348,teal=0x14768a,ivory=0xffedc4,red=0xe55430,rubber=0x212737
    const frames=[[-2.8,1.05,0],[-2.45,1.24,0],[-1.3,1.31,0],[.6,1.32,.03],[1.53,1.18,.09],[2.28,.88,.18],[2.96,.39,.33],[3.3,.04,.45]]
    const quad=(color,a,b,c,d)=>{tri(color,a,b,c);tri(color,a,c,d)}
    const paint=[navy,teal,ivory,red,ivory,navy,0xc58245,teal]
    for(const side of [-1,1]){
      let last
      for(const [x,w,lift] of frames){
        const section=[[0,-.55],[.8,-.19],[.94,.26],[.96,.34],[1,.55],[1,.79],[1.025,.87],[.90,.87],[.84,.6]]
          .map(([k,y])=>[x,y+lift,side*k*w])
        if(last){
          for(let i=0;i<paint.length;i++)quad(paint[i],last[i],section[i],section[i+1],last[i+1])
          const y=x>1.53?7:8
          quad(x>1.53?ivory:oak,last[y],section[y],[x,section[y][1],0],[last[y][0],last[y][1],0])
          rod(rope,last[6],section[6],.038)
          if(x>1.5){
            const rail=p=>[p[0],p[1]+.32,p[2]*.94]
            rod(ivory,section[6],rail(section[6]),.026)
            rod(ivory,rail(last[6]),rail(section[6]),.029)
          }
        }
        last=section
      }
      for(let i=0;i<3;i++){
        const x=-2.21+i*1.14
        rod(rope,[x,.9,side*1.21],[x,.63,side*1.4],.036)
        bud(rubber,x,.5,side*1.39,.14,.26,.115)
        pole(0x7d8f96,x,.52,side*1.39,.138,.059,.12)
      }
      box(ivory,1.21,.97,side*1.16,.31,.14,.18)
      box(side>0?0x49ffb1:0xff3527,1.21,1.075,side*1.16,.24,.085,.14)
      for(const x of [-2.46,1.44])rod(navy,[x-.15,.97,side*1.1],[x+.15,.97,side*1.1],.047)
    }
    box(teal,-2.8,.34,0,.1,1.03,2.1)
    box(rope,-2.8,.87,0,.14,.08,2.15)
    for(let i=-5;i<=5;i++)box(i%2?0xa66642:0xc0824d,-.58,.64,i*.187,4.27,.065,.179)
    // Upholstered helm, instrument binnacle and raked windscreen.
    pole(navy,-.23,.81,0,.105,.36,.105)
    box(rubber,-.23,.96,0,.59,.12,.76)
    box(0xc04528,-.23,1.04,0,.57,.105,.75)
    for(const side of [-1,1])box(ivory,-.27,1.1,side*.37,.55,.13,.06)
    box(0x125467,.62,1.01,0,.55,.7,1.37)
    box(ivory,.61,1.39,0,.61,.12,1.52)
    box(navy,.34,1.44,0,.15,.25,1.25,0,0,.28)
    for(const side of [-1,1]){
      for(let j=0;j<2;j++)bud(j?gold:0x78f9e1,.245,1.46,side*(.35+.14*j),.031,.057,.058)
      rod(ivory,[.89,1.42,.74*side],[.7,1.89,.68*side],.034)
      box(0x36748a,.81,1.62,side*.35,.035,.43,.69,0,0,.36)
      box(0x95dcdb,.746,1.79,side*.35,.043,.047,.69,0,0,.36)
    }
    rod(navy,[.7,1.89,-.72],[.7,1.89,.72],.041)
    rod(brass,[.19,1.4,0],[.44,1.38,0],.054)
    // Outboard, stern locker, life ring and coiled line.
    box(ivory,-1.99,.86,0,.65,.41,1.79)
    box(red,-1.99,1.08,0,.68,.09,1.85)
    for(let j=0;j<16;j++){
      const point=k=>[-1.99+.264*Math.cos(k*Math.PI/8),1.2,.51+.264*Math.sin(k*Math.PI/8)]
      rod(j%4?red:ivory,point(j),point(j+1),.084)
      for(let i=0;i<3;i++){
        const loop=k=>[2.04+.215*Math.cos(k*Math.PI/8),1.096+i*.041,.215*Math.sin(k*Math.PI/8)]
        rod(rope,loop(j),loop(j+1),.025)
      }
    }
    box(rubber,-3.02,.16,0,.31,1.14,.36)
    box(navy,-3.09,.77,0,.64,.76,.76)
    box(red,-3.09,.97,0,.66,.2,.77)
    box(0x4c6071,-3.09,1.18,0,.56,.09,.66)
    for(let i=0;i<4;i++)box(rubber,-3.422,.58+i*.066,0,.027,.035,.56)
    rod(ivory,[-2.44,.86,-1],[-2.44,1.98,-1],.031)
    bud(gold,-2.44,2,-1,.066,.094,.066)
  })
  const wheel=art(({rod,bud})=>{
    const point=i=>[0,.25*Math.sin(i*Math.PI/8),.25*Math.cos(i*Math.PI/8)]
    for(let i=0;i<16;i++){
      rod(0x31273a,point(i),point(i+1),.034)
      if(i%4===0)rod(brass,[0,0,0],point(i),.021)
    }
    bud(gold,0,0,0,.058,.068,.068)
  },'Штурвал')
  wheel.position.set(.13,1.41,0);cutter.add(wheel);cutter.userData.wheel=wheel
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
  // The keeper waits by the main sluice, just clear of the wheel and path.
  const gate=devices.sluice.position
  const keeper=islandCharacter(art,'keeper')
  keeper.name="Шлюз · Фонарщик"
  keeper.position.set(gate.x+1.12,gate.y-1.26,gate.z+.24);scene.add(keeper)
  return {sites,palisade,garrison,pumpKey,pump,moorings,teeth,deck,contact,devices,cutter,routes,wrecks,ranger,keeper,lamps,patrol:ForestPost.patrol.map(offset)}
}
