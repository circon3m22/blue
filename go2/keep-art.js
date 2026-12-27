function keepArt(T,art){
  const {sin,cos,PI}=Math,tau=PI*2,ink=0x272235,iron=0x485064,gold=0xf5b548,red=0xaa2e43,fire=0xffdb77,
    slate=0x3e4563,oak=0x743f32,wood=0xb46a3b,cream=0xffdda1,leaf=0x438760
  const stone=[0x756579,0x867687,0x958794,0x70677b,0x82788d],tile=[0x57495b,0x605165,0x67586d,0x53495d]
  const themes=[0x226469,0x983044,0x3b5289,0x5f3681,0x9c183b]
  function banner({box,tri},x,y,z,c,s=1){
    box(c,x,y,z,1.66*s,3.8*s,.07)
    box(gold,x,y+1.93*s,z,2.1*s,.12,.15)
    for(const a of [-1,1]){
      box(gold,x+.75*s*a,y,z+.05,.043,3.74*s,.06)
      tri(c,[x,y-1.85*s,z],[x+.83*a*s,y-1.85*s,z],[x+.83*a*s,y-2.7*s,z])
    }
    for(const [d,b] of [[.89,gold],[.61,c],[.29,cream]])box(b,x,y,z+.15-d*.09,d*s,d*s,.046,0,0,.785)
  }
  function windowAt({box,rod},x,y,z,s,c){
    for(const [k,col] of [[1,ink],[.78,c]]){
      box(col,x,y,z,1.5*k*s,2.15*s,.14*k+.14)
      box(col,x,y+s,z,1.04*k*s,1.04*k*s,.29,0,0,.785)
      z+=.06
    }
    box(gold,x,y+.24*s,z+.12,.083,2.6*s,.08)
    box(gold,x,y+.15*s,z+.12,1.27*s,.08,.08)
    box(cream,x,y-.98*s,z+.11,1.86*s,.19,.54)
    for(let i=0;i<3;i++)box(i%2?fire:0x9be2e4,x,y+(i*.65-.42)*s,z+.13,.34*s,.34*s,.065,0,0,.785)
  }
  function outside(){
    return art(api=>{
      const {box,rod,pole,cone,bud,tri}=api
      function tower(x,z,r,h){
        pole(ink,x,h*.5-2,z,r,h+4,r)
        for(let i=0;i<Math.floor(h);i++){
          const a=tau/12
          for(let j=0;j<12;j++){
            const t=a*(j+(i%2)*.5)
            box(stone[(i*13+j*3)%5],x+r*sin(t),i+.46,z+r*cos(t),r*.527,.945,.26,0,t)
          }
          if(i%6===0)pole(iron,x,i,z,r+.33,.31,r+.33)
        }
        for(let j=0;j<12;j++){
          const t=j*tau/12
          box(cream,x+sin(t)*r,h+.53,z+cos(t)*r,1,1.3,1,0,t)
          if(j%2===0)for(let y=4;y<h-2;y+=6){
            box(ink,x+sin(t)*(r+.32),y,z+cos(t)*(r+.32),.58,2,.22,0,t)
            box(fire,x+sin(t)*(r+.45),y,z+cos(t)*(r+.45),.23,1.72,.1,0,t)
          }
        }
        pole(iron,x,h-.21,z,r+.8,.91,r+.8)
        for(let i=0;i<5;i++){
          const width=(r+.46)*(1-i*.187)
          cone(i%2?0x41315b:slate,x,h+5+i*1.1,z,width,10-i*1.85,width)
        }
        bud(gold,x,h+10,z,.42,.55,.42);pole(gold,x,h+11.5,z,.08,4,.08)
        tri(red,[x,h+13.5,z],[x,h+11.4,z],[x+5,h+12.6,z+.43])
      }
      // The centre block has three galleries and a double-height audience chamber.
      box(iron,0,10,-7,54,24,39)
      for(let j=0;j<4;j++){
        const y=j*5.5
        box(stone[2],0,y+2.55,-6,53,5.25,38)
        box(slate,0,y,0,55,.52,27)
        for(let i=-5;i<=5;i++){
          windowAt(api,i*4.4,y+2.66,13.07,1.22,i%2?0x61acc4:0xd67455)
          box(iron,i*4.4+2.2,y+2.5,13.22,.55,5.32,.74)
        }
      }
      for(let i=0;i<13;i++)box(i%2?slate:0x4d5275,0,22+i*.68,-6,56-i*.7,.78,40-i*2.88)
      for(const s of [-1,1]){
        box(iron,s*27,6,-1,2.6,16,52)
        for(let i=-12;i<=12;i++)box(stone[(i+15)%5],s*27,15,i*2,2,2.2,1.1)
        for(const z of [-23,21])tower(24*s,z,4.6,z<0?27:18)
        tower(s*13,-11,3.48,30)
        tower(s*6,21,3.08,14)
        box(ink,s*15,4,22,18,12,2)
        for(let i=0;i<12;i++){
          for(let j=0;j<9;j++)box(stone[(i+j*3)%5],s*(6.8+2*j+(i%2)*.8),i*.91+.45,23,1.95,.87,.61)
          box(cream,s*(6.5+i*1.5),11.41,23,1,1.44,.95)
        }
        for(const a of [12,18])banner(api,s*a,7.3,23.4,red,1.48)
        for(let j=0;j<4;j++)box(iron,8*s,j*3+1.5,19,1,3,7)
      }
      box(ink,0,4,22,7,9,2)
      for(let i=-6;i<=6;i++)box(wood,i*.46,3,23.03,.4,6,.22)
      for(let i=0;i<=14;i++){
        const a=i/14*PI
        box(stone[i%5],3.05*cos(a),4.3+3.05*sin(a),23.31,1.12,.68,1.12,0,0,a)
      }
      for(let j=-1;j<=1;j++)box(iron,0,2.8+j*1.7,23.23,5.87,.18,.18)
      banner(api,0,9.1,23.5,red,.86)
      // Drain grille, guard fires and a broken cart along the original approach.
      for(let i=-5;i<=5;i++)box(iron,-15+i*.3,1.15,23.5,.1,2.3,.24)
      for(const x of [-21,9,21]){
        pole(iron,x,.62,27,.21,1.24,.21)
        pole(ink,x,1.32,27,.67,.41,.67)
        for(let j=0;j<6;j++)cone(j%2?fire:0xff7134,x+.31*sin(j),1.9,27+.3*cos(j),.25,1.53+.36*sin(j),.25)
      }
      for(let i=0;i<3;i++)box(wood,15+i,1,27,1.18,1.72,1.3,0,i)
    },'Корона прилива')
  }
  function room(R,solid,doors){
    const cloth={l0:0x303065,l1:0x304881,l2:0x87293e,l4:0x276057,l5:0xaa5535,l9:0x584779,
      g2:0x842d49,g5:0x512968,g10:0x285069,r4:0x83214f,r7:0x582652,c0:0x3c5965,c7:0x975036}
    const W=R.w/2,D=R.d/2,f=R.level+1,c=cloth[R.id]||themes[f],roof=['roof','yard'].includes(R.style)
    let seed=R.id.charCodeAt(0)*123+Number(R.id.slice(1))*69
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    return art(api=>{
      const {box,pole,bud,cone,rod}=api
      const block=(color,x,z,w,d,h)=>{solid(x,z,w,d);box(color,x,h/2,z,w,h,d)}
      const paving=[ [0x364355,0x425569,0x465269,0x41445b],tile,
        [0x786052,0x856850,0x876b56,0x795b4b],[0x60627b,0x616480,0x696886,0x595970],
        [0x946978,0x996c72,0x926173,0x875c71] ][f]
      for(let i=-W;i<W;i++)for(let j=-D;j<D;j++){
        if(R.doors.some(d=>d.stairs<0)&&Math.abs(i+.5)<1.9&&j>=-4&&j<5)continue
        box(paving[Math.floor(rand()*4)],i+.5,-.116,j+.5,.98,.226,.98)
      }
      for(const side of [-1,1])for(const axis of [0,1]){
        const end=axis?W:D,span=axis?D:W
        const height=roof||side>0&&axis===0?.73:axis?1.54:4.7
        for(let j=-span;j<span;j++){
          if(doors.some(d=>!d.stairs&&(axis?d.dx:d.dz)===side&&Math.abs((axis?d.z:d.x)-j-.5)<1.4))continue
          const x=axis?end*side:j+.5,z=axis?j+.5:end*side
          for(let k=0;k<height;k+=.8)box(stone[Math.floor(rand()*5)],x,k+.38,z,axis?.42:.988,.76,axis?.988:.42)
          box(f>=3?gold:iron,x,height+.13,z,axis?.58:1,.17,axis?1:.58)
        }
      }
      if(!roof){
        for(let i=-1;i<=1;i++)if(i||!doors.some(d=>d.dz===-1))
          windowAt(api,i*(W-2.55),2.52,-D+.24,1.33,f%2?0xf08a59:0x52bad9)
        for(const s of [-1,1])banner(api,s*(W-1),2.84,-D+.36,c,.75)
      }
      if(!roof&&f>0&&R.style!=='stairs'){
        const service=['oven','store','forge'].includes(R.style)||R.id==='l4'
        const cross=['table','beds','office','glass'].includes(R.style)&&R.id!=='r4'
        if(service){
          for(let side of [-1,1])for(let i=1;i<D-1;i++)
            box(i%3?wood:oak,side*1.41,.016,side*(i-.52),2.6,.035,.94)
          for(let j=0;j<20;j++){
            const x=1.84+rand()*1.92,z=2.1+rand()*4
            box(R.id==='l4'?cream:iron,(j%2?1:-1)*x,.05,z,.46,.017,.32,0,j)
            if(R.id==='l4')for(let k=-1;k<=1;k++)box(oak,(j%2?1:-1)*x+k*.059*sin(j),.067,z+k*.059*cos(j),.29,.014,.017,0,j)
          }
        }else if(cross){
          box(c,0,.026,0,R.w-1,.042,4.2)
          for(let side of [-1,1])box(gold,0,.059,side*1.87,R.w-1,.02,.1)
          for(let x=-W+2;x<W-1;x+=2)spoked(x,.088,0,.71)
        }else{
          box(c,0,.018,0,f===4?4.8:3.26,.03,R.d-1)
          for(const s of [-1,1])box(gold,s*(f===4?2.16:1.47),.043,0,.075,.025,R.d-1)
          for(let j=-D+2;j<D;j+=3)for(const d of [1,.77])box(d===1?gold:c,0,.068-d*.013,j,d,.014,d,0,.785)
        }
      }
      function column(x,z){
        solid(x,z,1,1)
        pole(stone[1],x,1.67,z,.44,3.34,.44)
        for(const y of [.16,.5,2.91,3.28])pole(y===.5||y===2.91?gold:ink,x,y,z,.61,.21,.61)
        bud(fire,x,3.72,z,.25,.49,.25)
      }
      for(const s of [-1,1]){
        for(const j of [-1,1]){
          const x=s*(W-1.57),z=j*(D-2.61)
          if(R.style==='throne'){column(x,z);continue}
          if(R.id==='l4'&&j===1){
            block(wood,x,z,1.66,3,.94)
            for(let k=0;k<6;k++){
              const v=z-1.11+k*.46
              pole(cream,x,1.11,v,.14,1.38,.14,0,0,1.57)
              box(k%2?red:oak,x,1.24,v,.13,.057,.23)
            }
            continue
          }
          if(roof){
            if(R.style==='yard'){block(iron,x,z,1.8,1.6,.64);bud(leaf,x,1.16,z,1.08,1.23,.86)}
            else column(x,z)
            continue
          }
          switch(R.style){
            case 'cell':case 'pipes':case 'mine':
              for(let i=-3;i<=3;i++)pole(R.style==='mine'?wood:iron,x,1.13,z+i*.43,.08,2.26,.08)
              box(oak,x,1.87,z,.28,.21,3);solid(x,z,.4,3);break
            case 'beds':
              block(oak,x,z,1.77,3.1,.56);box(cream,x,.62,z,1.67,.17,2.94)
              box(c,x,.76,z+.41,1.71,.19,2);bud(0xffefd4,x,.81,z-1,.69,.19,.37);break
            case 'books':case 'office':case 'stars':
              block(oak,x,z,1.31,3,2.5)
              for(let k=0;k<4;k++)for(let i=0;i<10;i++){
                const h=.29+rand()*.21
                box([red,leaf,slate,gold,cream][Math.floor(rand()*5)],x-.66*s,.13+h/2+k*.58,z-1.27+i*.28,.27,h,.23)
              }break
            case 'table':case 'oven':
              block(wood,x,z,1.74,3.5,.9)
              for(let i=-1;i<=1;i++){pole(cream,x,.96,z+i,.41,.07,.41);bud(i?0xdf7541:leaf,x,1.1,z+i,.22,.21,.19)}
              break
            case 'arms':case 'glass':case 'hall':
              block(iron,x,z,1,1,.43);bud(slate,x,1.33,z,.57,.97,.45)
              bud(iron,x,2.35,z,.45,.45,.45);box(gold,x,2.33,z+.41,.48,.06,.12)
              rod(gold,[x+.62,0,z],[x+.62,2.87,z],.05);cone(cream,x+.62,3,z,.16,.51,.16)
              break
            default:
              block(R.style==='forge'?iron:oak,x,z,1.74,2,.89)
              for(let i=0;i<7;i++)bud(R.style==='gold'?gold:R.style==='well'?0x4dadc4:wood,x+.4*sin(i),1+i*.047,z+.51*cos(i),.38,.22,.38)
          }
        }
        for(let j=-1;j<=1;j+=2){
          const x=s*(W-.67),z=j*3.35
          pole(oak,x,.88,z,.09,1.76,.09);bud(fire,x,1.98,z,.21,.44,.21)
        }
      }
      // The service rooms use the side bays, leaving the axes between exits open.
      const id=R.id,kind=R.style,index=Number(id.slice(1)),mirror=index%2?1:-1
      function candle(x,y,z){
        pole(cream,x,y+.16,z,.076,.32,.076)
        cone(fire,x,y+.41,z,.082,.23,.082)
      }
      function spoked(x,y,z,r){
        for(let i=0;i<16;i++){
          const a=i*PI/8
          box(i%2?gold:cream,x+r*sin(a),y,z+r*cos(a),r*.37,.05,.083,0,a)
          if(i%4===0)box(gold,x+r*sin(a),y+.041,z+r*cos(a),.28,.074,.28,0,.785)
        }
      }
      function fixture(x,z,type){
        if(type==='desk'){
          block(oak,x,z,2.1,1.15,.85)
          for(let i=0;i<5;i++)box(i%2?cream:slate,x-.36,.91+i*.087,z,.91,.08,.54,0,i*.24)
          candle(x+.68,.85,z)
        }else if(type==='statue'){
          solid(x,z,1.3,1.3)
          for(let j=0;j<3;j++)pole(j===1?gold:iron,x,.18+j*.27,z,1-j*.14,.25,1-j*.14)
          cone(stone[2],x,1.62,z,.71,2.29,.56)
          bud(cream,x,2.64,z,.53,.58,.47);pole(gold,x,2.92,z,.5,.21,.45)
          rod(gold,[x+.63,.74,z],[x+.63,3.8,z],.05)
          bud(fire,x+.63,3.8,z,.18,.33,.18)
          for(let i of [-1,1])bud(iron,x+i*.32,2.18,z,.34,.29,.49)
        }else if(type==='well'){
          solid(x,z,2.5,2.5)
          for(let i=0;i<14;i++){
            const a=i*PI/7
            box(stone[i%5],x+sin(a)*1.12,.34,z+cos(a)*1.12,.48,.69,.32,0,a)
          }
          pole(0x3497af,x,.51,z,1.1,.11,1.1)
          for(let s of [-1,1])pole(oak,x+s*1.1,1.21,z,.092,2.42,.09)
          box(wood,x,2.35,z,2.7,.16,.22);pole(cream,x,1.55,z,.03,1.55,.03)
        }else if(type==='bell'){
          solid(x,z,2.4,1.3)
          for(let s of [-1,1])box(oak,x+1.1*s,1.71,z,.28,3.42,.34)
          box(wood,x,3.41,z,2.81,.32,.43)
          for(let j=0;j<6;j++)pole(j%2?gold:0xdd8631,x,2.98-.26*j,z,.37+.021*j*j,.29,.37+.021*j*j)
          bud(iron,x,1.37,z,.23,.28,.23)
        }else if(type==='stack'){
          block(wood,x,z,1.6,1.63,1.52)
          for(let k of [-.61,.61]){
            box(iron,x+k,.76,z,.15,1.59,1.68);box(oak,x,.76+k,z,1.67,.17,1.7)
          }
          box(oak,x,.73,z+.87,2,.15,.08,0,0,.78)
        }else if(type==='banner'){
          pole(iron,x,2.1,z,.088,4.2,.09);banner(api,x,2.33,z+.2,c,.76);solid(x,z,.44,.47)
        }
      }
      if(kind==='hall'||kind==='glass'||kind==='arms'){
        for(let s of [-1,1])for(let t of [-1,1]){
          const x=s*(id==='c1'?2.9:3.74),z=t*4.38
          column(x,z)
          rod(gold,[x,2.89,z],[s*6.92,4,z],.098)
          if(kind==='glass')windowAt(api,s*5.42,1.79,z,.99,0x679fec)
        }
        for(let z of [-3,0,3])spoked(0,.088,z,1.16)
      }else if(kind==='books'||kind==='office'||kind==='stars'){
        fixture(-3.13,-3.22,'desk')
        if(kind==='stars'){
          for(let i=0;i<3;i++)spoked(.51,.083,i*.1,1+i*.7)
          for(let i=0;i<33;i++)box(cream,sin(i*12)*3,.09,cos(i*13)*4,.13,.025,.13,0,.785)
          rod(gold,[-4,.9,4],[-3.13,2.84,4.8],.27)
        }else{
          fixture(3.41,3.54,'desk')
          if(id==='l1')for(const side of [-1,1]){
            const x=side*5.62
            for(const z of [-5.64,5.64]){
              block(oak,x,z,1.32,3.54,1.91)
              for(let j=0;j<3;j++){
                for(let k=0;k<13;k++){
                  const h=.29+rand()*.21
                  box([red,leaf,slate,gold,cream][Math.floor(rand()*5)],x+.71,.14+h/2+j*.59,z-1.51+k*.25,.27,h,.21)
                }
                box(wood,x,j*.59+.08,z,1.82,.094,3.66)
              }
              box(wood,x,1.95,z,1.81,.16,3.72)
              candle(x,2.04,z+.83)
              for(let i=0;i<4;i++)box(i%2?c:oak,x,2.08+i*.124,z-.75,.66,.117,.89,0,i*.16)
            }
          }
        }
      }else if(kind==='well'||kind==='pipes'||kind==='cell'||kind==='mine'){
        if(kind==='well')fixture(-2.94,-3.5,'well')
        if(kind==='cell')for(let s of [-1,1]){
          solid(s*4,-5,2.8,.26)
          for(let j=0;j<9;j++)pole(iron,s*(2.68+.35*j),1.35,-5,.059,2.7,.059)
          for(let y of [.29,2.53])box(iron,4*s,y,-5,3.18,.13,.18)
        }
        for(let side of [-1,1]){
          if(kind==='pipes'){
            rod(0x9d6943,[side*3,.27,-8],[side*3,2.2,-8],.34)
            rod(0x9d6943,[side*3,2.2,-8],[side*6.5,2.2,-8],.34)
          }
          for(let i=0;i<15;i++){
            const x=side*(1.9+rand()*2.9),z=5*(rand()-.5)
            box(i%2?0x33617b:0x374e68,x,.009,z,.26+rand(),.014,.18+rand()*.36,0,i)
          }
          for(let i=0;i<16;i++)bud(i%2?0x675877:iron,side*(5.6+rand()),.09,(i%2?1:-1)*(2.5+rand()),.18,.16,.25)
        }
      }else if(kind==='table'||kind==='oven'||kind==='forge'){
        for(let s of [-1,1]){
          const x=3.03*s
          if(s<0&&kind!=='table'){
            block(iron,x,-4,2.7,2.55,.77)
            for(let j=-2;j<=2;j++){
              box(stone[1],x+j*.48,1.7,-5,.46,2,.38)
              cone(j%2?fire:0xff603a,x+.32*j,1.15,-3.8,.28,1.2+rand(),.28)
            }
            if(kind==='oven')pole(ink,x,1.81,-3.8,.69,.57,.69)
          }else{
            block(oak,x,4,1.64,3,.84)
            for(let j of [-1,1]){
              candle(x+.4,.86,4+j)
              pole(cream,x-.24,.91,4+.69*j,.41,.068,.41)
              bud(wood,x-.24,1.05,4+.69*j,.27,.15,.17)
            }
          }
        }
      }else if(kind==='yard'){
        fixture(-3.41,-3.6,id==='c5'?'banner':'well')
        fixture(3.61,4,id==='c6'?'stack':'banner')
        for(let s of [-1,1])for(let j of [-1,1]){
          const x=s*5.4,z=j*6.41
          for(let i=0;i<15;i++)bud(i%3?0x41865c:0x659746,x+.8*sin(i),1.24+rand(),z+.77*cos(i),.51,.49,.5)
          for(let i=0;i<23;i++)bud(i%3?0xffbc53:red,x+1.03*sin(i),1.56+rand(),z+1.13*cos(i),.108,.14,.12)
        }
        if(id==='r9')spoked(0,.059,0,2.1)
      }else if(kind==='roof'){
        fixture(-3.96,-3.26,f===4?'bell':'banner')
        for(let s of [-1,1])for(let j=-4;j<=4;j++){
          if(!j)continue
          box(stone[2],s*6.91,1.19,j*2,.68,1.12,1.05)
        }
        if(id==='g6')for(let i=-13;i<=13;i++)box(i%2?wood:oak,0,.05,.64*i,4.4,.08,.6)
      }else if(kind==='beds'){
        fixture(3.39,3.98,id==='r4'?'desk':'stack')
        for(let s of [-1,1]){
          if(f>=3){
            for(let j of [-1,1])pole(gold,5.41*s+j*.86,1.6,-5.01,.057,3.16,.057)
            box(c,s*5.41,3.1,-6.47,1.95,.22,3.2)
          }
          candle(s*5,1.02,-4.29);block(wood,s*5,-4.29,.74,.71,1)
        }
      }else if(kind==='store'||kind==='gold'){
        for(let s of [-1,1]){
          fixture(s*3.48,4.41,kind==='gold'?'statue':'stack')
          if(kind==='gold')for(let j=0;j<40;j++)pole(j%2?gold:cream,s*3.68+rand()*1.76,.11+rand()*.16,-4+rand()*2,.145,.16,.145)
        }
      }
      if(kind==='throne'){
        for(let s of [-1,1]){
          fixture(6.7*s,-10,'statue');fixture(9.8*s,10,'bell')
          for(let j=-2;j<=2;j++){
            const x=s*10.66,z=j*3.24
            block(slate,x,z,2,1.33,.55)
            for(let t=-2;t<=2;t++)candle(x+.34*t,.62,z+.27*sin(t))
          }
          for(let i=0;i<6;i++)box(i%2?gold:cream,s*(3.25+.32*i),.08,-1,.064,.057,24)
        }
        for(let r of [2.4,3.3,5.3])spoked(0,.105,0,r)
        for(let j=0;j<8;j++){
          const a=j*PI/4
          box(gold,4.2*sin(a),.116,4.2*cos(a),.82,.036,.82,0,a+.785)
          box(red,4.2*sin(a),.14,4.2*cos(a),.58,.036,.58,0,a+.785)
        }
      }
      if(kind==='stairs'){
        for(let s of [-1,1]){fixture(s*4,-3.4,'banner');spoked(s*3.5,.1,3.7,1.06)}
      }
      // Work bays tell the story of each floor. Keep the centre line and
      // transverse gallery clear for fights, ladders and the supply pedestal.
      function bottles(x,y,z,n){
        for(let i=0;i<n;i++){
          const a=x+(i-(n-1)/2)*.34,h=.23+rand()*.28
          const tint=[0x449a89,0x437fb0,0x903d57,0xd3873e][(index+i)%4]
          pole(tint,a,y+h/2,z,.135,h,.135)
          pole(tint,a,y+h+.09,z,.056,.2,.056)
          pole(cream,a,y+h+.18,z,.071,.053,.071)
          box(cream,a,y+.14,z+.13,.14,.12,.028)
        }
      }
      function cask(x,z,h){
        solid(x,z,1.15,1.15)
        pole(wood,x,h/2,z,.55,h,.55)
        for(let y of [.08,.32,.88])pole(iron,x,h*y,z,.58,.09,.58)
        pole(oak,x,h,z,.48,.053,.48)
        pole(cream,x+.26,h+.05,z,.063,.06,.063)
      }
      function ship(x,y,z,s){
        for(let i=-2;i<=2;i++)
          box(i%2?oak:wood,x+i*.38*s,y+(.23+.07*i*i)*s,z,.41*s,.38*s,(.61-.04*i*i)*s)
        pole(gold,x,y+1.24*s,z,.045*s,2.38*s,.045*s)
        for(let side of [-1,1])api.tri(side<0?cream:red,[x,y+2.32*s,z],[x+.92*s*side,y+.94*s,z],[x,y+.87*s,z])
        box(red,x+.24*s,y+2.39*s,z,.55*s,.24*s,.05*s)
      }
      function gears(x,y,z,r){
        for(let i=0;i<12;i++){
          const a=i*PI/6
          box(i%2?wood:gold,x+r*sin(a),y+r*cos(a),z,r*.6,r*.34,.16,0,0,-a)
          if(!(i%3))rod(iron,[x,y,z],[x+r*sin(a),y+r*cos(a),z],.073)
        }
        bud(gold,x,y,z,.22,.22,.19)
      }
      if(f===0){
        const x=-W+2.3,z=-D+.59
        if(kind==='pipes'||id==='b3'){
          for(let j=0;j<3;j++){
            const a=x+j*1.36
            pole(0x995038,a,2,z,.185,4,.185)
            for(let h of [.4,1.3,2.72,3.8])pole(iron,a,h,z,.23,.16,.23)
            gears(a,1.9,z+.23,.49)
          }
        }else if(kind==='cell'||id==='b8'){
          for(let j=0;j<28;j++)box(j%3?wood:cream,x+rand()*1.8,.042,4+rand()*1.6,.089,.056,.73,0,rand()*3)
          for(let i=0;i<(id==='b8'?3:7);i++)box(cream,x+i*.16,1.58,z,.056,.48,.06,0,0,i===4?-1.28:.19)
          pole(iron,x+1,.18,4.6,.37,.31,.37);pole(ink,x+1,.34,4.6,.28,.03,.28)
        }else if(id==='b10'){
          for(let s of [-1,1])box(iron,3.44+s*.58,.07,4,.14,.12,7)
          for(let j=0;j<10;j++)box(oak,3.44,.04,1+j*.68,1.86,.064,.24)
          block(iron,3.44,5,1.7,2.18,.92)
          for(let i=0;i<18;i++)bud(i%5?ink:gold,2.8+rand()*1.26,.94+rand()*.3,4.26+rand()*1.52,.23,.25,.23)
        }
      }
      if(kind==='store'||id==='c6'||id==='g7'){
        for(let i=0;i<(W>7?4:2);i++)cask(-W+2.95+1.21*(i%2),-D+2.1+1.33*(i>>1),1.2+rand()*.62)
        if(id==='c2')for(let i=0;i<12;i++)bud(ink,4+i%4*.53,.29,-5.7+(i>>2)*.58,.27,.28,.27)
      }
      if(kind==='arms'||id==='c1'||id==='c0'||id==='r11'){
        const x=-W+3.26,z=-D+1.08
        block(oak,x,z,3.1,.69,.38)
        for(let i=-3;i<=3;i++){
          const a=x+i*.41,h=2.1+(i%2)*.38
          pole(oak,a,h/2,z,.059,h,.059);cone(cream,a,h+.22,z,.147,.62,.147)
          box(gold,a,h-.12,z,.36,.065,.09)
          if(id==='c10'||id==='g9')for(let j of [1,.75,.32])box(j===1?gold:j<.5?cream:c,a,1.15,z+.39-j*.2,.51*j,.51*j,.065,0,0,.785)
        }
      }
      if(kind==='books'||kind==='office'||id==='l0'){
        const x=W-3.52,z=-D+1.36
        block(oak,x,z,2.49,1.54,.87)
        if(id==='l0'||id==='l1'){
          pole(gold,x,1.47,z,.087,1.18,.087)
          gears(x,2.13,z,1.07);bud(0x3886a6,x,2.13,z,.88,.88,.88)
          for(let j=0;j<15;j++)bud(j%3?leaf:gold,x+.81*sin(j),2.13+.23*cos(j*2.7),z+.81*cos(j),.13,.14,.16)
          rod(gold,[x-.97,1,z],[x+.97,3.32,z],.05)
        }else if(id==='l4'){
          for(let s of [-1,1])box(wood,x+s,.99+1,z,.23,2.2,.23)
          box(oak,x,2.86,z,2.53,.29,.45);pole(iron,x,2.38,z,.18,1.72,.18)
          box(iron,x,1.57,z,1.66,.25,1.11);rod(gold,[x-.85,2.3,z],[x+.85,2.3,z],.066)
        }else bottles(x,.88,z,6)
        for(let i=0;i<6;i++)box(i%2?cream:0xe6b574,x+.3*sin(i),.89+i*.018,z+.29,.91,.016,.58,0,.51*cos(i))
        candle(x-1,.88,z+.41)
      }
      if(kind==='table'||kind==='oven'||id==='g4'||id==='r4'||id==='g2'){
        const x=-3.3,z=D-1.62
        block(oak,x,z,2.64,1.3,.82)
        box(wood,x,.86,z,2.86,.12,1.52)
        if(id==='r4')ship(x,.92,z,.89)
        else{
          for(let i=0;i<2;i++)bottles(x,.92,z-.33+i*.63,i?4:7)
          if(id==='g4')for(let i=0;i<2;i++)box(cream,x,1.85,D-.53,i?1.09:.29,i?.29:1.09,.12)
        }
      }
      if(id==='r9'||id==='g2'||id==='l11'||id==='r5'){
        for(const s of [-1,1]){
          const x=s*(W-3.36),z=D-1.57
          solid(x,z,1.04,1.04);pole(oak,x,.52,z,.58,1,.58);pole(gold,x,1,z,.64,.14,.64)
          for(let i=0;i<13;i++){
            const a=x+.79*sin(i),b=z+.68*cos(i),h=1.5+rand()*1.3
            rod(leaf,[x,1,z],[a,h,b],.054)
            bud(i%3?leaf:0x79ac54,a,h-.16,b,.38,.27,.36)
            bud(i%2?red:cream,a,h+.12,b,.19,.24,.21)
          }
        }
      }
      if(kind==='roof'&&id!=='g6'){
        const x=3.8,z=4.5
        solid(x,z,1.63,1.35)
        for(let i=0;i<3;i++)rod(oak,[x+.83*sin(i*2.09),0,z+.75*cos(i*2.09)],[x,1.66,z],.087)
        rod(gold,[x,1.25,z+.95],[x,2.31,z-1.1],.21)
        rod(iron,[x,1.79,z-.1],[x,2.35,z-1.2],.32)
        bud(0x65b6c8,x,2.38,z-1.22,.25,.25,.18)
      }
      // Portrait medallions, hanging lights, and local damage in the masonry.
      if(f>0&&!roof){
        for(let s of [-1,1]){
          const x=2.49*s
          box(gold,x,2.14,-D+.38,1.23,1.94,.11)
          box(slate,x,2.14,-D+.47,1.08,1.75,.11)
          bud(wood,x,2.36,-D+.53,.34,.36,.076)
          bud(c,x,1.71,-D+.52,.48,.38,.09)
          for(let j=-1;j<=1;j++)cone(gold,x+j*.21,2.72,-D+.55,.099,.31,.076)
          if(f>=2){
            const x=s*(W-2.6),z=-D+3.1
            pole(iron,x,4.53,z,.042,2,.042);pole(gold,x,3.72,z,.78,.093,.78)
            for(let j=0;j<7;j++)candle(x+.62*sin(j*.898),3.76,z+.62*cos(j*.898))
          }
        }
      }
      for(let j=0;j<60;j++){
        const s=j%2?1:-1
        box(j%4?0x847481:0x483e53,s*(W-.67-rand()*1.77),.022,rand()*(R.d-1)-D+.5,.12+rand()*.25,.023,.074,0,j)
      }
      if(R.style==='throne'){
        for(let j=0;j<4;j++)box(gold,0,j*.22,-14,10-j, .28,6-j*.72)
        solid(0,-14,10,6)
        box(red,0,2.84,-15,3.9,5,.9);box(red,0,1.21,-14,4,1,2.46)
        for(const s of [-1,1]){
          box(gold,2*s,2,-14,.42,3,2.43);cone(gold,s*2,4.5,-15,.52,3,.52)
          banner(api,s*6,3,-17,red,1.6)
        }
        for(let j=-3;j<=3;j++)cone(gold,j*.63,5.48,-15,.34,1.82-.24*Math.abs(j),.34)
      }
      for(const door of doors){
        if(door.stairs){
          const sign=door.stairs
          for(const s of [-1,1]){
            solid(s*1.43,-sign*1.12,.21,6.52)
            if(sign<0)box(ink,s*1.72,-2.61,.5,.64,5.19,9)
          }
          solid(0,-sign*4.94,2.95,.28)
          if(sign<0)box(ink,0,-2.73,5.07,3.51,5.38,.17)
          for(let i=0;i<15;i++){
            const z=sign*(3.5-i*.55)
            box(stone[2],0,sign*i*.354-.09,z,2.73,.4,.58)
            for(const s of [-1,1])pole(gold,1.27*s,sign*i*.354+.33,z,.056,.81,.056)
          }
        }else{
          const {x,z,dx,dz}=door
          for(const s of [-1,1]){
            const a=x+s*dz*1.38,b=z+s*dx*1.38
            box(iron,a,1.18,b,.44,2.36,.44);bud(door.lock?gold:0x77f4cf,a,2.44,b,.23,.26,.23)
          }
          box(gold,x,.05,z,dx?.48:2.68,.09,dx?2.68:.48)
        }
      }
    },R.name)
  }
  function gear(role,grip){
    const king=role==='K',boss='JCWG'.includes(role),color=({s:0x3299aa,g:0x4b72ae,b:leaf,w:0x9733c7,a:ink,h:0xbf633b,e:0xab1537})[role]||red
    return art(({box,rod,cone,bud,pole})=>{
      if(grip){
        if(role==='b'){
          for(let s of [-1,1]){rod(wood,[0,0,0],[0,.54,s*.61],.068);rod(cream,[0,.54,s*.61],[0,.14,0],.014)}
        }else{
          const l=role==='s'?1.84:role==='a'?.48:1.14
          rod(oak,[0,-.19,0],[0,l,0],.073)
          if('hJKC'.includes(role)){box(iron,0,l,0,.9,.51,.48);box(gold,0,l,0,.22,.54,.52)}
          else if('wW'.includes(role))bud(0x87faff,0,l,0,.25,.32,.25)
          else cone(role==='m'?wood:cream,0,l,0,.19,.74,.16)
        }
        return
      }
      pole(color,0,1.54,0,.434,.19,.434)
      if('geG'.includes(role)){
        box(iron,.37,.83,.44,.65,.92,.19)
        box(gold,.37,.85,.55,.36,.36,.047,0,0,.785)
      }
      if(king){
        for(let j=0;j<6;j++){
          box(j%2?red:0x7d1c48,0,.17+j*.16,-.52+j*.037,1.52-j*.12,.25,.19)
          box(gold,0,.44+j*.087,.425,.56-j*.054,.038,.03)
        }
        for(const s of [-1,1]){
          cone(gold,s*.44,1.38,0,.14,.55,.16)
          bud(0x89e2fa,s*.44,1.06,.22,.11,.14,.09)
          for(let j=0;j<3;j++)bud(cream,s*(.056+j*.079),.87+j*.036,.41,.13,.21-j*.034,.074)
        }
      }
      if(king||boss||role==='e'){
        box(color,0,.94,-.44,1,.96,.16,.16)
        for(let s of [-1,1])bud(gold,s*.43,1.07,0,.24,.21,.28)
        pole(gold,0,1.7,0,.45,.17,.45)
        for(let j=0;j<(king?9:4);j++)cone(gold,.38*sin(j*(king?.698:1.571)),1.91,.38*cos(j*(king?.698:1.571)),.115,king?.52:.29,.12)
        bud(0x4bdcea,0,1.79,.45,.104,.123,.07)
      }
      if('wW'.includes(role))cone(color,0,1.94,0,.52,.86,.52)
      if(role==='a')box(ink,0,.96,.4,.7,.27,.11)
      if(role==='b')for(let i=0;i<3;i++)rod(wood,[-.3,.6,-.4],[.16+i*.1,1.87,-.4],.042)
    },role)
  }
  return {room,outside,gear}
}
