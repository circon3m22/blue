// Knopik proportions. Each articulated part is baked into one coloured mesh.
// The face and its blinking eyes are separate so the muzzle never deforms.
function islandCharacter(art,role){
  const katrol=role==='ranger',fox=role==='cartographer',bear=role==='keeper',pilot=role==='pilot',smith=role==='smith'
  const [fur,shade,coat,collar,iris]={
    ranger:[0x884a33,0x542a24,0x1b6061,0xe29b38,0xbd772f],
    cartographer:[0xe57327,0x79332b,0x386047,0xe55734,0x65b175],
    keeper:[0xae6240,0x60303a,0x226178,0xe3852b,0x63c1cc],
    pilot:[0x987663,0x503847,0x344c73,0x59baba,0x6bbbe3],
    smith:[0x707486,0x332b3c,0x684239,0x30958a,0xd19347]
  }[role]
  const ink=0x291e32,cream=0xffe6bf,gold=0xffbf4f,belt=0x6c382d,white=0xfffbeb
  const pairs=[-1,1]
  function part(id,draw){
    const mesh=art(A=>{
      const {tri}=A
      function ring(colors,rows,n=12){
        let last
        for(let i=0;i<rows.length;i++){
          const [y,rx,rz,z=0,x=0]=rows[i]
          const row=[]
          for(let j=0;j<n;j++){
            const a=j*6.283185307/n
            row.push([x+rx*Math.sin(a),y,z+rz*Math.cos(a)])
          }
          if(last)for(let j=0;j<n;j++){
            const k=(j+1)%n,c=Array.isArray(colors)?colors[i-1]:colors
            if(rows[i-1][1])tri(c,last[j],last[k],row[j])
            if(rx)tri(c,last[k],row[k],row[j])
          }
          last=row
        }
      }
      // Small ovals use a low-sided loft for a clean pixel edge.
      const oval=(c,x,y,z,w,h,d)=>ring(c,[[-1,0],[-.68,.78],[0,1],[.68,.78],[1,0]].map(([dy,r])=>[y+dy*h,r*w,r*d,z,x]),8)
      draw({...A,ring,oval})
    },role+'-'+id)
    mesh.castShadow=true
    return mesh
  }
  const body=part('jacket',({ring,box,rod,oval})=>{
    ring([ink,coat,coat,coat,collar],[[.245,0,0],[.25,.25,.2],[.4,.327,.27],[.63,.304,.265],[.78,.254,.19],[.835,0,0]])
    ring(ink,[[.35,.321,.27],[.433,.339,.28]])
    box(gold,.02,.395,.281,.136,.092,.032)
    box(belt,.02,.395,.305,.078,.045,.02)
    for(const s of pairs){
      oval(coat,s*.319,.63,.036,.13,.196,.146)
      oval(shade,s*.372,.485,.148,.118,.123,.119)
      oval(fur,s*.373,.477,.19,.102,.099,.098)
      for(let j=-1;j<=1;j++)oval(katrol?fur:cream,s*.375+j*.052,.46,.268,.024,.036,.024)
      box(belt,s*.25,.371,.181,.118,.155,.09,0,s*.63)
      oval(gold,s*.264,.398,.222,.021,.022,.021)
    }
    if(fox||katrol){
      box(belt,0,.601,-.24,.51,.51,.238)
      box(0xc78244,0,.719,-.357,.45,.21,.076)
      rod(belt,[-.214,.75,.19],[.223,.436,.254],.05)
      box(gold,-.074,.656,.283,.078,.084,.026,0,0,-.55)
      if(katrol){
        box(ink,.211,.58,.243,.134,.198,.087,0,.24)
        box(0x84e8c1,.219,.628,.29,.097,.04,.019,0,.24)
        for(let i=0;i<3;i++)box(0x65727a,.224,.565-.024*i,.292,.081,.009,.012,0,.24)
        rod(ink,[.275,.654,.213],[.327,.872,.204],.013)
      }
    }else if(bear){
      rod(ink,[.375,.5,.21],[.525,.557,.326],.024)
      box(0xffbf38,.52,.345,.33,.2,.26,.18)
      box(0xfff89e,.52,.365,.341,.213,.179,.193)
      for(const h of [.205,.491])box(belt,.52,h,.33,.259,.055,.238)
      for(const s of pairs)box(gold,.52+s*.093,.35,.42,.023,.24,.021)
    }else if(pilot){
      for(const s of pairs)for(let j=0;j<3;j++)oval(gold,s*.128,.48+j*.074,.255,.022,.022,.022)
    }else{
      box(0xad5a35,0,.536,.251,.381,.237,.065)
      for(const s of pairs)rod(belt,[s*.148,.61,.283],[s*.213,.8,.146],.035)
      box(gold,0,.561,.29,.066,.071,.02)
    }
    ring(collar,[[.687,.286,.24],[.742,.34,.289],[.839,.297,.249]])
    box(collar,.104,.676,.265,.123,.25,.077,-.16,0,.46)
    oval(collar,.049,.744,.275,.09,.079,.07)
  })
  const head=part('face',({ring,box,pole,rod,oval,tri})=>{
    if(katrol){
      // A separate human silhouette on the shared blinking and walking rig.
      const hair=0x211923
      ring([shade,fur,fur,fur,fur,fur,fur],[
        [-.37,0,0,.07],[-.317,.24,.247,.06],[-.2,.397,.376,.044],[-.046,.461,.436],
        [.128,.47,.42],[.288,.44,.384],[.402,.32,.28],[.449,0,0]],16)
      for(const s of pairs){
        oval(fur,s*.45,-.034,.012,.09,.118,.074)
        oval(shade,s*.469,-.027,.058,.044,.069,.032)
        oval(0xffedce,s*.205,.019,.376,.119,.126,.069)
        rod(hair,[s*.111,.164,.419],[s*.269,.183,.348],.027)
        rod(shade,[0,-.212,.429],[s*.086,-.198,.421],.012)
      }
      oval(0x99583e,0,-.096,.434,.06,.044,.039)
      oval(hair,0,.338,-.056,.501,.265,.454)
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7,r=.124+.021*Math.sin(j*23)
        oval(j%3?hair:0x32232a,.406*Math.sin(a),.363+.034*Math.cos(3*a),.348*Math.cos(a)-.028,r,r*1.14,r)
      }
      for(let j=-2;j<=2;j++)oval(0x2d2027,j*.146,.525-j*j*.012,.086,.146,.114,.157)
      ring([0x124349,0x26857a,0x47af96],[[.203,.483,.433],[.224,.502,.45],[.305,.505,.456],[.332,.49,.442]],16)
      box(gold,-.203,.26,.418,.092,.068,.024,0,-.41)
      // Left ear receiver and boom microphone.
      oval(ink,-.474,-.012,.045,.089,.148,.118)
      oval(0x317a79,-.528,-.012,.05,.043,.104,.087)
      rod(ink,[-.5,-.05,.113],[-.388,-.181,.312],.017)
      rod(ink,[-.388,-.181,.312],[-.209,-.214,.427],.017)
      oval(ink,-.209,-.214,.427,.052,.033,.031)
      return
    }
    ring([cream,cream,fur,fur,fur,fur,fur],[
      [-.365,0,0,.049],[-.314,.305,.261,.027],[-.203,.457,.369,.021],[-.066,.52,.444],
      [.145,.499,.417],[.292,.422,.351],[.389,.29,.25],[.425,0,0]])
    for(const s of pairs){
      if(fox){
        ring([fur,fur,shade],[[.209,.183,.137,.01,s*.311],[.426,.154,.107,.002,s*.357],
          [.608,.064,.057,.007,s*.407],[.675,0,0,.01,s*.43]],8)
        tri(shade,[s*.266,.33,.119],[s*.483,.345,.101],[s*.422,.603,.081])
        tri(0xffb392,[s*.303,.361,.121],[s*.45,.366,.112],[s*.419,.55,.09])
      }else{
        oval(shade,s*.396,.284,0,.163,.161,.11)
        oval(fur,s*.396,.288,.035,.149,.143,.098)
        oval(0xe89575,s*.407,.284,.086,.093,.092,.057)
      }
      // Swept cheek locks, cream brows and a soft lower eye patch.
      for(let j=0;j<3;j++){
        const y=-.07-.075*j,x=s*(.554-j*.039)
        tri(j===0?fur:cream,[s*.221,y+.098,.364],[x,y+.035,.172],[s*.28,y-.118,.338])
        tri(j===0?fur:cream,[s*.291,y+.079,-.181],[x,y+.035,.172],[s*.33,y-.115,.152])
      }
      oval(smith?shade:fur,s*.203,.018,.381,.144,.15,.059)
      rod(shade,[s*.128,.173,.405],[s*.279,.188,.35],.031)
      rod(cream,[s*.139,.19,.409],[s*.26,.206,.362],.023)
      oval(cream,s*.241,-.158,.346,.194,.122,.104)
      oval(0xf39b71,s*.337,-.118,.398,.055,.023,.021)
      oval(cream,s*.094,-.189,.433,.15,.113,.132)
      for(let k=0;k<3;k++)oval(0x9a5841,s*(.158+.041*k),-.176+.021*(k%2),.55-.029*k,.011,.011,.009)
      rod(ink,[0,-.219,.55],[s*.092,-.234,.554],.012)
      rod(ink,[s*.092,-.234,.554],[s*.129,-.211,.55],.012)
    }
    oval(smith?cream:fur,0,-.069,.431,.129,.114,.08)
    oval(ink,0,-.124,.551,.096,.065,.064)
    oval(0x84656b,-.023,-.1,.609,.039,.015,.008)
    if(fox){
      pole(0x27483b,0,.323,-.049,.366,.081,.345)
      ring([coat,coat,0x82a256],[[.36,.349,.32,-.05],[.437,.339,.309,-.078],[.52,.244,.25,-.13],[.549,0,0,-.131]])
      oval(coat,0,.301,.277,.363,.036,.264)
      box(gold,0,.405,.264,.098,.098,.032,0,0,.785)
      box(0x255e47,0,.405,.283,.054,.054,.023,0,0,.785)
      rod(gold,[-.236,.378,.181],[-.362,.546,.146],.018)
    }else if(bear){
      ring(coat,[[.287,.426,.379],[.42,.372,.315],[.514,.24,.193],[.54,0,0]])
      pole(belt,0,.299,0,.446,.094,.398)
      for(const [z,r,c] of [[.386,.142,ink],[.436,.115,gold],[.469,.08,0xfffcba]])oval(c,0,.325,z,r,r,.046)
      oval(white,-.025,.35,.513,.028,.023,.009)
    }else if(pilot){
      pole(ink,0,.299,0,.44,.096,.409)
      pole(cream,0,.409,0,.477,.154,.452)
      oval(ink,0,.269,.292,.386,.034,.261)
      box(gold,0,.392,.464,.036,.12,.02);box(gold,0,.397,.469,.11,.031,.023)
    }else{
      pole(belt,0,.277,0,.452,.093,.411)
      for(const s of pairs){
        oval(0xc77137,s*.174,.306,.408,.171,.149,.061)
        oval(ink,s*.174,.306,.449,.136,.121,.043)
        oval(0x417588,s*.174,.306,.478,.104,.092,.028)
        box(0x93d7d2,s*.174-.027,.331,.503,.048,.077,.012,0,0,-.63)
      }
    }
  })
  head.position.y=1.177;body.add(head)
  const eyes=part('eyes',({oval,box})=>{
    for(const s of pairs){
      oval(ink,s*.205,0,.421,.084,.108,.043)
      oval(iris,s*.202,-.027,.454,.057,.069,.023)
      oval(0x140f23,s*.2,.011,.462,.056,.076,.027)
      box(white,s*.204-.022,.04,.488,.043,.046,.017)
      box(cream,s*.2+.025,-.017,.486,.019,.019,.01)
    }
  })
  eyes.position.y=.024;head.add(eyes)
  const feet=pairs.map(s=>{
    const foot=part('shoe'+s,({oval,box})=>{
      oval(shade,0,-.091,0,.109,.137,.117)
      oval(belt,0,-.17,.045,.131,.104,.178)
      oval(ink,0,-.23,.045,.132,.048,.181)
      box(gold,0,-.142,.193,.103,.036,.026)
    })
    foot.position.set(.158*s,.278,0);body.add(foot);return foot
  })
  if(katrol)body.scale.setScalar(.91)
  let tail
  if(fox){
    tail=part('brush',({ring})=>ring([shade,fur,fur,cream,cream],[[0,0,0],[.147,.13,.144,-.132,.18],
      [.288,.186,.19,-.213,.311],[.467,.207,.185,-.211,.486],[.654,.119,.122,-.138,.601],[.802,0,0,-.105,.634]],9))
    tail.position.set(0,.29,-.218);body.add(tail)
  }
  body.pose=(t,walk=0)=>{
    const phase=t+(fox?1.5:bear?.84:.25),step=Math.sin(8*t)*walk
    head.rotation.set(.039*Math.sin(phase*2.1),.124*Math.sin(phase*1.43),.036*Math.sin(phase*1.66))
    head.position.y=1.177+.014*Math.sin(phase*3.1)
    eyes.scale.y=Math.max(.07,Math.min(1,Math.abs(phase%3.73-3)*14))
    if(tail)tail.rotation.y=.23*Math.sin(phase*2.7)
    feet[0].rotation.x=step*.65;feet[1].rotation.x=-step*.65
  }
  return body
}
