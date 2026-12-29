// The same terrain units, deterministic seed and instance batches as the first forest.
const WinterWilds=(()=>{
  const {sin,cos,abs,min,max,PI,hypot}=Math
  // Three possible paths within the playable width, opening out at the road.
  function path(y,near=11530){
    const t=y-23900,fade=min(1,max(0,(25945-y)/345))
    return 11530+540*Math.round((near-11530)/540)+
      (81*sin(t/193)+37*sin(t/117))*fade*fade*(3-2*fade)
  }
  function trail(x,y){
    const delta=x-path(y)
    return abs(delta-540*Math.round(delta/540))
  }
  function forest(add,random,bank,road){
    const cells=new Map()
    function plant(x,y){
      if(y<bank(x)+86||y>road-202||trail(x,y)<58+18*sin(y/83))return
      const a=Math.floor(x/80),b=Math.floor(y/80)
      for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
        const t=cells.get(j*512+i)
        if(t&&hypot(t.x-x,t.y-y)<74)return
      }
      cells.set(b*512+a,{x,y})
      const f=random(),scale=.55+random()**1.4*.82
      add(f<.5?'fir':f<.79?'tree':f<.91?'tallFir':'rock',x,y,f>.91?scale*.69:scale,Math.floor(random()*17))
      const angle=random()*PI*2
      for(let k=0;k<3;k++){
        const u=x+cos(angle+k*2.2)*(29+random()*33),v=y+sin(angle+k*2.2)*(29+random()*33)
        const code=random()
        add(code<.36?'grass':code<.64?'shrub':code<.79?'rock':'understory',
          u,v,.23+random()*.52,Math.floor(random()*6))
      }
    }
    for(let i=0;i<1160;i++){
      const x=8480+random()*6000,y=bank(x)+90+random()*2100
      plant(x,y)
      for(let k=0;k<3;k++){
        const a=random()*PI*2,r=72+random()*123
        plant(x+cos(a)*r,y+sin(a)*r)
      }
    }
  }

  // Resolve along the trunk tangent instead of sticking to it on diagonal input.
  function slide(player,x,y,clear){
    if(clear(player.x,player.y,10))return
    const dx=player.x-x,dy=player.y-y
    player.x=x;player.y=y
    for(const angle of [.48,-.48,.96,-.96,1.33,-1.33]){
      const u=x+dx*cos(angle)-dy*sin(angle),v=y+dx*sin(angle)+dy*cos(angle)
      if(clear(u,v,10)){player.x=u;player.y=v;break}
    }
  }
  function pace(game){
    const {x,y}=game.player,snow=game.field
    const depth=snow.height(x,y)*(1-.55*snow.firmness(x,y))
    return 1/(1+depth*(Arsenal.outfit.feet==='snow' ? .004 : .016))
  }

  // Buckle, brace, slide on one shoulder, then push off the snow.
  function fall(run,pivot,rig,smooth){
    const t=run.seconds-run.fallAt,side=run.fallDirection
    const brace=smooth(0,.1,t)*(1-smooth(.22,.43,t))
    const roll=smooth(.055,.34,t)*(1-smooth(.66,1.1,t))
    const kneel=smooth(.58,.88,t)*(1-smooth(.88,1.17,t))
    const bounce=Math.exp(-10*max(0,t-.31))*sin(max(0,t-.31)*24)
    pivot.rotation.set(.37*brace+.51*roll+.43*kneel,side*(.21*brace-.23*roll),side*roll*(1.28-.16*bounce))
    pivot.position.y-=.11*brace+.29*roll+.17*kneel-.06*bounce*roll
    rig.head.rotation.x+=.38*brace-.26*kneel
    rig.head.rotation.z-=side*.18*roll
    rig.tail.rotation.x+=.75*brace-.56*roll
    for(let i=0;i<2;i++){
      const s=i?1:-1
      rig.arms[i].rotation.x-=1.38*brace+(.63+s*side*.41)*roll+1.12*kneel
      rig.arms[i].rotation.z+=s*(.65*brace+.48*roll)
      rig.legs[i].rotation.x+=s*.59*brace+(.57+s*side*.43)*roll-.49*kneel
      rig.ears[i].rotation.x-=.65*brace+.51*roll
      rig.eyes[i].scale.y*=1-.93*max(roll,brace)
    }
  }
  function lostSkis(group,spill,run,height,U,smooth){
    const time=run.seconds-spill.at
    const s=min(1,time/.79),f=1-(1-s)**3
    const x=spill.originX+(spill.x-spill.originX)*f,y=spill.originY+(spill.y-spill.originY)*f
    const hop=sin(s*PI)*(.51+.17*sin(2*PI*s))
    group.position.set(x/U,height(x,y)+.074+hop,y/U)
    group.rotation.set(-.42*sin(s*PI),PI/2-spill.angle+run.fallDirection*(1-f)*1.1,.12*hop)
    group.children.forEach((ski,i)=>{
      const side=i?1:-1
      ski.position.x=side*(.19+.23*smooth(0,.7,s))
      ski.rotation.set(side*.24*hop,side*.18*f,side*.74*hop)
    })
  }
  // Follow the gameplay spline, including both snow crossings. The animated
  // surface shares the first brook's flow, foam and impact shader.
  function creek(scene,game,{T,channel,base,material,group,rock,batch,rod,U,random,level}){
    let streams,last
    const segments=new Map()
    function build(start){
      const rand=random(start)
      const g=group(scene),banks=group(g),p=[],uv=[],wake=[],indices=[]
      for(let i=0;i<=100;i++){
        const x=start+4*i,{center:y,bridge,half,iceNorth,iceSouth}=channel(x)
        const line=base(x,y)+.036-.19*bridge
        const ripple=sin(x*.116)*.5+.5
        for(let k=0;k<=10;k++){
          const t=k*.2-1,edge=t<0?iceNorth:iceSouth
          const width=half+.9+1.6*ripple
          p.push(x/U,line-.032*t*t,(y+width*t)/U)
          uv.push(t,x/U)
          wake.push(.17+.37*ripple**3+.31*abs(t),.13*sin(x/21+t),.4*abs(t)+ripple*.45)
          const a=i*11+k
          if(i&&k)indices.push(a-12,a-11,a,a-12,a,a-1)
          if((k===0||k===10)&&bridge<.45){
            const inset=sin(x*.088+t)*.032+cos(x*.037-t)*.058
            const lip=(y+t*(half+1))/U+inset
            const height=.055+rand()*.067
            rock(banks,0x7094a6,x/U,line-.006,lip,.152,height,edge/U+.064)
            rock(banks,0xb5d0da,x/U,line+.038,lip+.032*t,.154,height*.77,edge/U+.05)
            if(sin(x*.07+t*2)+ripple>-.23)
              rock(banks,0xe6edf7,x/U,line+.077,lip+(.16+inset)*t,.25,height*(.8+ripple),.16+rand()*.135)
            if(i%4===0&&rand()<.4){
              for(let j=0;j<5;j++){
                const u=x/U+rand()*.24,z=lip+(.15+rand()*.17)*t
                rod(banks,0x806344,[u,line-.028,z],[u+rand()*.24,line+.18+rand()*.29,z+.09*t],.014,.004,4)
              }
            }
            if(rand()<.095){
              const size=.095+rand()*.175,z=lip-.053*t
              rock(banks,0x434c59,x/U,line+.033,z,size,size*.84,size*.89)
              rock(banks,0xd1e0eb,x/U,line+.051+size*.51,z,size*.92,size*.46,size*.81)
            }
          }
        }
      }
      const geom=new T.BufferGeometry()
      for(const [name,data,size] of [['position',p,3],['uv',uv,2],['wake',wake,3]])
        geom.setAttribute(name,new T.Float32BufferAttribute(data,size))
      geom.setIndex(indices);geom.computeVertexNormals()
      const surface=new T.Mesh(geom,streams.mat)
      surface.receiveShadow=true;g.add(surface)
      batch(banks)
      segments.set(start,g)
    }
    return focus=>{
      if(abs(focus.z*U-level)>1300)return
      if(!streams)streams=material()
      const center=focus.x*U
      // Stream the nearby sections before they enter view, keeping batches
      // for a return trip. Seed each one independently of travel direction.
      for(let x=9300;x<14500;x+=400){
        if(abs(center-x-200)<1260&&!segments.has(x))build(x)
      }
      streams.time.value=game.time
      const {x,y}=game.player,splash=game.skiRun?.splashAt
      const hit=game.skiRun?.walking?game.footfall:splash
      if(hit!==last&&abs(y-channel(x).center)<21){
        streams.splash.value.set(x/U,y/U,game.time)
        last=hit
      }
    }
  }
  // All exterior pieces are baked into the cutaway batch. Keep the floor,
  // hearth and other interactive furniture attached to the permanent interior.
  function lodge(room,shell,{box,rod,group,rock,random,interior}){
    const dark=0x422e32,end=0xb47c50,iron=0x353544,snow=0xe7f0ff,ice=0x9bb7d5
    const wood=()=>[0x704434,0x80503b,0x916045,0x684338,0x875338][Math.floor(random()*5)]
    const log=(parent,a,b,r)=>rod(parent,wood(),a,b,r,r*.984,9)
    for(let i=0;i<19;i++){
      const z=-.144-i*.29
      box(room,wood(),0,0,z,9,.108,.283)
      for(let j=0;j<3;j++){
        const x=random()*7-3.5
        box(room,dark,x,.055,z+random()*.2-.1,.22+random()*.46,.004,.012)
      }
    }
    for(let j=0;j<12;j++){
      const h=.15+.282*j
      log(room,[-4.7,h,-5.5],[4.7,h,-5.5],.178)
      for(const s of [-1,1]){
        const x=4.44*s,z=.34+random()*.15
        log(j<4?room:shell,[x,h,-5.74],[x,h,z],.18)
        rod(shell,end,[x,h,z],[x,h,z+.022],.154,.154,9)
        rod(shell,dark,[x,h,z+.022],[x,h,z+.027],.055,.052)
        log(shell,[1.15*s,h,0],[(4.6+.19*(j%2))*s,h,0],.172)
      }
    }
    for(let j=0;j<9;j++){
      const w=4.55-j*.5,h=3.45+.269*j
      log(shell,[-w,h,0],[w,h,0],.157)
    }
    for(const s of [-1,1]){
      const roof=group(shell,0,5.75,-2.67)
      roof.rotation.z=-s*.49
      box(roof,dark,2.88*s,0,0,5.86,.24,7.36)
      for(let j=0;j<22;j++){
        const z=-3.52+.334*j
        box(roof,wood(),2.93*s,.12,z,5.84+random()*.19,.14,.322)
        const blow=sin(z*1.6+s)*.12+random()*.09
        const reach=5.94+blow-(s>0?1.32*Math.exp(-((z-1.6)**2)*1.3):.08)
        box(roof,snow,reach*s*.5,.29,z,reach,.28+blow*.35,.357)
        for(let i=0;i<3;i++)
          rock(roof,snow,(reach-.28-i*1.89)*s,.372,z,.57+random()*.59,.121+random()*.092,.38+random()*.5)
        rock(roof,snow,reach*s,.24,z,.24,.22+random()*.14,.38)
        if(random()<.7){
          const l=.11+.68*random()**2
          rod(roof,ice,[5.91*s,.11,z],[(5.91+.46*l)*s,-l,z],.055+random()*.032,.005)
        }
      }
      for(const z of [-3.65,3.69]){
        box(roof,wood(),2.94*s,-.02,z,6,.34,.15)
        box(roof,snow,2.94*s,.23,z,6.11,.22,.21)
      }
      // Knee braces, gable vent and worn shutters.
      log(shell,[s*4.44,2.44,.2],[s*4.44,3.38,.93],.11)
      log(shell,[0,3.53,.2],[s*2.08,4.52,.2],.109)
      for(const z of [.22,-5.27]){
        const w=group(z>0?shell:room,s*2.83,1.94,z)
        box(w,dark,0,0,0,1.83,1.7,.18)
        for(const a of [-1,1]){
          for(const b of [-1,1])box(w,0xffbb60,a*.39,b*.35,.12,.664,.61,.09)
          box(w,wood(),a*.8,0,.15,.13,1.49,.18)
          box(w,wood(),0,.76*a,.16,1.99,.16,.31)
        }
        if(z>0){
          rock(w,snow,0,-.661,.32,1.04,.138,.26)
          const sh=group(w,s*1.13,-.04,.1)
          sh.rotation.z=s*(s>0?.19:.035)
          for(let j=0;j<3;j++)box(sh,0x375355,-.16+.16*j,0,0,.15,1.4-random()*.21,.119)
          for(const j of [-1,1])box(sh,wood(),0,j*.41,.08,.56,.11,.08)
          if(s>0)box(w,wood(),0,-.24,.245,1.72,.16,.065).rotation.z=.22
        }
      }
      box(shell,dark,s*1.17,1.48,.19,.23,3,.33)
      // Wind-packed drifts rise along the log foundation, clear of the door.
      for(let j=0;j<22;j++){
        const x=s*(1.72+3.1*random()),z=random()*1.14
        rock(shell,snow,x,.06,z,.49+random()*.47,.2+random()*.34+abs(x)*.111-z*.19,.55+random()*.61)
      }
      for(let j=0;j<10;j++)
        rock(shell,snow,s*4.76,.12,-j*.57,.83,.5+random()*.59,.93)
    }
    log(shell,[0,5.76,-6.42],[0,5.76,1.08],.23)
    for(let i=0;i<24;i++)
      rock(shell,snow,0,6.12,-6.24+i*.31,.43,.21+random()*.14,.45)
    box(shell,dark,0,3.05,.17,2.6,.24,.41)
    box(shell,0x2b2026,0,1.43,0,2.24,2.87,.1)
    box(shell,dark,0,4.49,.18,.98,1.03,.12)
    for(let j=0;j<6;j++)box(shell,wood(),0,4.13+.14*j,.27,.87,.076,.13).rotation.x=.31
    for(let j=0;j<3;j++)box(shell,wood(),0,.06-.025*j,.27+.31*j,2.28,.074,.3)
    const door=group(shell,-1.1,1.45,.14)
    door.rotation.y=-1.05
    for(let j=0;j<7;j++)box(door,j%2?0x795044:0x93553b,.092+.19*j,0,0,.183,2.83,.12)
    for(const s of [-1,1])box(door,iron,.49,.93*s,.088,.96,.115,.047)
    box(door,dark,.68,0,.09,.156,2.41,.07).rotation.z=-.49
    rock(door,0xc58244,1.2,-.18,.18,.089)
    // Weathered chimney with a soot-dark throat and a broken snow cap.
    for(let j=0;j<8;j++){
      const h=5.06+.175*j
      box(shell,j%2?0x915749:0x6d4643,-1.1,h,-4.21,.89,.165,.86)
      box(shell,0x433941,-1.1+(j%2?.18:-.17),h,-3.775,.021,.162,.023)
    }
    box(shell,iron,-1.1,6.41,-4.21,1.04,.14,.99)
    box(shell,0x1f1b28,-1.1,6.49,-4.21,.7,.04,.68)
    for(const s of [-1,1])rock(shell,snow,-1.1+s*.41,6.5,-4.21,.161,.132,.52)
    // Handwoven runner, a faded stripe and a ragged fringe.
    box(room,0x823c34,0,.071,-2.61,2.37,.024,3.58)
    for(const s of [-1,1]){
      for(let j=0;j<6;j++)box(room,j%2?0xc38d56:dark,0,.088,-2.61+s*(1.12+.099*j),2.34,.011,.036)
      for(let j=0;j<24;j++)box(room,0xb0977e,-1.12+j*.096,.073,-2.61+s*1.82,.039,.013,.08+.11*random())
    }
    interior(room)
  }
  // Snow tiles come in 6 and 12 survey-unit steps. Use centred differences
  // on the live snow, and a common physical footprint along shared edges.
  function normals(pos,out,x0,z0,n,step,units,height,left,right,top,bottom){
    const row=n+1
    for(let j=max(0,top-1);j<=min(n,bottom+1);j++)
    for(let i=max(0,left-1);i<=min(n,right+1);i++){
      const index=i+j*row,x=x0+i*step,z=z0+j*step
      const edge=!i||i===n||!j||j===n
      const dx=edge?height(x-6,z)-height(x+6,z):pos.getY(index-1)-pos.getY(index+1)
      const dz=edge?height(x,z-6)-height(x,z+6):pos.getY(index-row)-pos.getY(index+row)
      const dy=2*(edge?6:step)/units,inv=1/hypot(dx,dy,dz)
      out.setXYZ(index,dx*inv,dy*inv,dz*inv)
    }
    // A fine edge lies on the coarse chord. Its lighting must follow
    // the same linear interpolation, including after a partial snow update.
    if(step===6)for(let k=1;k<n;k+=2)
      for(const [index,stride] of [[k,1],[n*row+k,1],[k*row,row],[k*row+n,row]])
        for(let axis=0;axis<3;axis++){
          const a=index*3+axis,b=stride*3
          out.array[a]=(out.array[a-b]+out.array[a+b])*.5
        }
  }
  // Old roots hang from the open joints under the snow cornice.
  function roots(tri,a,b,seed){
    const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5,z=(a[2]+b[2])*.5
    const radius=hypot(x,z)||1,ux=x/radius,uz=z/radius
    for(let k=0;k<3;k++){
      const phase=seed*3.4+k*2.7
      let old
      for(let j=0;j<=7;j++){
        const f=j/7,t=(k-1)*.17+sin(phase+f*6)*.09,h=.32*sin(f*2.5)-.04
        const X=x+ux*h-uz*t,Z=z+uz*h+ux*t,Y=y+.03-f*(.61+.28*cos(phase))
        const r=.042-.036*f
        const ring=[[X-uz*r,Y,Z+ux*r],[X+ux*r,Y,Z+uz*r],[X+uz*r,Y,Z-ux*r]]
        if(old)for(let i=0;i<3;i++){
          const next=(i+1)%3,tint=[0x56352a,0x966848,0x412b2a][i]
          tri(old[i],old[next],ring[i],tint)
          tri(ring[i],old[next],ring[next],tint)
        }
        old=ring
      }
    }
  }
  return {lodge,forest,path,trail,slide,pace,fall,lostSkis,creek,normals,roots}
})()
