// Separate jointed rigs; weapons still attach to the same left-hand socket.
function sahurRig(role,{group,ball,box,tube,rod,bake,Group,Vector}){
  const styles={
    scout:[.34,1.19,0xb66b39,0x386857],spear:[.36,1.33,0xbd8045,0x3e7880],
    gun:[.39,1.18,0x995735,0x576878],grenadier:[.42,1.16,0xa96234,0xbc5833],
    hammer:[.46,1.21,0x85482d,0x7d3432],captain:[.43,1.32,0x8c4c29,0x912f32],
    watch:[.37,1.27,0xa06339,0x34565d],chief:[.45,1.22,0xa87140,0x854324],
    guard:[.4,1.26,0x947055,0x3e5976]
  }
  const rank=Math.max(0,'mgsbhwaeJCWGK'.indexOf(role))
  const [radius,height,wood,cloth]=styles[role]||[.375+.02*(rank%4),1.2+.034*(rank%5),
    [0x995b39,0x754533,0xbb784a,0x7e5439][rank%4],[0x3c5965,0x783638,0x56496a,0x414044,0x785637][rank%5]]
  const heavy=radius>.41||'gheJCGK'.includes(role),royal=role==='captain'||role==='chief'||role==='K'
  const root=new Group(),torso=group(root,0,.42),limbs=[],dark=0x422a27,gilt=royal?0xe2b251:0xac8861
  const head=group(torso,0,height*.56),r=radius,H=height
  tube(torso,wood,0,H*.28,0,r*.98,r*.93,H*.56,15)
  tube(head,wood,0,H*.22,0,r*.94,r,H*.44,18)
  tube(head,0xe0a362,0,H*.45,0,r*.91,r*.95,.054,18)
  for(let i=0;i<5;i++)tube(head,i%2?0xa3693b:0xd59956,0,H*.473+i*.002,0,r*(.83-.16*i),r*(.83-.16*i),.008,20)
  for(let i=0;i<22;i++){
    const a=2.4*i,x=r*Math.sin(a),z=r*Math.cos(a)
    for(const node of [head,torso]){
      if(node===head&&z>.1)continue
      const mark=box(node,i%2?dark:0xce9056,x*.97,.16+(i%4)*.06,z*.97,.019,.13+i%5*.039,.018)
      mark.rotation.y=a
    }
  }
  tube(torso,cloth,0,.23,0,r+.021,r+.012,.29,14)
  tube(torso,dark,0,.12,0,r+.031,r+.026,.097,14)
  box(torso,gilt,0,.122,r+.036,.132,.086,.04)
  const visor=heavy||role==='gun'||role==='grenadier'
  if(visor)ball(head,heavy?0x545450:cloth,0,H*.425,0,r+.057,.154,r+.057)
  tube(head,cloth,0,H*.389,0,r+.065,r+.044,royal?.16:.092,18)
  if(role==='gun')box(head,dark,0,H*.384,r,.54,.038,.291)
  if(role==='scout'||role==='a')for(const s of [-1,1])box(head,cloth,s*.084,.31,-r,.095,.48,.064).rotation.z=s*.32
  if(royal)for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7
    tube(head,gilt,r*Math.sin(a),H*.506,r*Math.cos(a),.018,.083,.237,5)
  }
  // Build each outfit on its moving joints before batching the geometry.
  const pikeman=role==='spear'||role==='s',brute=role==='hammer'||role==='h'
  const ranger=role==='scout'||role==='b'||role==='a',mage=role==='w'||role==='W'
  const iron=brute?0x494447:0x5c686b
  if(pikeman){
    tube(head,iron,0,H*.49,0,.074,r+.044,.214,12)
    for(let i=0;i<5;i++)ball(head,cloth,0,H*.61-i*i*.014,-i*.075,.052,.137,.081)
    for(let i=0;i<3;i++)tube(torso,i===1?iron:cloth,0,.245+i*.107,0,r+.01,r+.045,.113,12)
  }else if(brute){
    for(let i=0;i<3;i++)tube(torso,i===1?0x756868:iron,0,.21+i*.125,0,r+.087-i*.018,r+.044,.129,10)
    box(head,iron,0,H*.28,r,.087,.306,.088)
    for(const side of [-1,1]){
      box(head,iron,side*r*.89,H*.216,.155,.112,.371,.181).rotation.z=side*.19
      box(torso,gilt,side*.138,.344,r+.047,.054,.26,.043).rotation.z=-side*.51
    }
  }else if(role==='grenadier'){
    box(torso,0x684834,0,.31,-r,.625,.56,.303)
    for(let i=-1;i<=1;i++){
      const y=.326+i*.104,z=r+.047-i*i*.047
      ball(torso,0x393e39,i*.176,y,z,.097,.113,.091)
      tube(torso,0xc79955,i*.176,y+.106,z,.044,.042,.058,7)
    }
    for(const side of [-1,1])ball(head,dark,side*r,.237,0,.089,.148,.137)
  }else if(ranger||role==='gun'||role==='watch'){
    box(torso,dark,0,.307,r,.103,.593,.053).rotation.z=.73
    if(ranger){
      tube(torso,cloth,0,.529,0,r+.077,r+.019,.139,13)
      box(torso,cloth,0,.441,r+.047,.213,.22,.036).rotation.z=.785
      box(torso,dark,.239,.138,r*.82,.18,.165,.099)
    }else{
      for(let i=-2;i<=2;i++)tube(torso,0xc29958,i*.079,.206,r+.043-i*i*.009,.025,.026,.153,7)
      for(const side of [-1,1]){
        ball(head,dark,side*.145,H*.14,r*.93,.156,.141,.073)
        ball(head,0x478589,side*.145,H*.14,r*.95,.132,.122,.069)
      }
    }
  }else if(mage){
    tube(head,cloth,0,H*.59,0,.023,r+.062,.49,9)
    tube(head,gilt,0,H*.41,0,r+.19,r+.19,.046,14)
    tube(torso,cloth,0,.185,0,r,r+.151,.59,12)
  }else if(royal||role==='guard'||heavy){
    if(royal||role==='guard')tube(torso,cloth,0,.327,-.119,r+.01,r+.118,.605,12)
    for(let i=0;i<3;i++)box(torso,gilt,0,.23+i*.104,r+.035,.253+i*.048,.028,.061)
  }
  let grip
  for(const s of [-1,1]){
    const leg=group(root,s*r*.48,.455),arm=group(torso,s*(r+.01),.513)
    const eye=group(head,s*r*.421,H*.135,r*.86)
    eye.name='eyelid';eye.rotation.y=s*.34
    ball(eye,dark,0,0,0,.134,.155,.069)
    ball(eye,0xffeac9,0,0,.029,.116,.127,.067)
    ball(eye,0x2d1f24,-s*.01,0,.078,.061,heavy?.066:.091,.039)
    ball(eye,0xffffff,-.018,.033,.112,.017,.021,.009)
    box(head,dark,s*r*.45,H*.247,r*.89,.218,.048,.077).rotation.z=s*(heavy?.31:.15)
    tube(leg,wood,0,-.196,0,.075,.058,.396,9)
    tube(leg,dark,0,-.284,0,.091,.083,.155,9)
    ball(leg,0x543529,0,-.386,.052,.11,.08,.169)
    tube(arm,wood,0,-.19,0,heavy?.087:.065,.06,.37,9)
    ball(arm,cloth,0,-.039,0,heavy?.159:.099,.123,.123)
    tube(arm,dark,0,-.261,0,.084,.083,.121,9)
    ball(arm,wood,0,-.362,.024,.094,.1,.104)
    if(heavy)tube(arm,0x636265,0,-.036,0,.132,.164,.099,9)
    if(brute||pikeman||royal||role==='guard'){
      const width=brute?.227:royal?.197:.154
      tube(arm,royal?gilt:iron,0,-.021,0,width*.7,width,.195,9)
      tube(arm,brute?cloth:gilt,0,-.114,0,width,width,.034,9)
      tube(leg,iron,0,-.254,0,.112,.093,.194,8)
    }
    if(s<0){
      grip=group(arm,0,-.355,.02);grip.rotation.set(1.28,0,.24)
      tube(grip,0x7f492f,0,.31,0,.066,.044,.98,9)
      tube(grip,wood,0,.736,0,.122,.093,.37,10)
      tube(grip,dark,0,.81,0,.129,.125,.065,10);bake(grip)
    }
    for(const joint of [eye,leg,arm])bake(joint)
    limbs.push({eye,leg,arm})
  }
  ball(head,0xbe7245,0,.024,r,.089,.073,.089)
  for(let i=-4;i<4;i++){
    const at=n=>new Vector(n*.046,-.057+n*n*.003,r+.01-n*n*.0022)
    rod(head,dark,at(i),at(i+1),.015)
  }
  bake(head);bake(torso)
  const pace=brute?.76:ranger?1.18:heavy?.89:1
  const stance=brute?.12:ranger?.17:pikeman?-.04:0
  return {root,grip,pose(t,walk,strike,blink){
    t*=pace
    torso.position.y=.42+Math.abs(Math.sin(t))*walk*.043
    torso.rotation.x=stance+.066*walk+.26*Math.max(0,strike)
    head.rotation.y=.071*Math.sin(t*.51);head.rotation.x=-torso.rotation.x*.57
    limbs.forEach(({eye,arm,leg},i)=>{
      leg.rotation.x=(i?1:-1)*walk*Math.sin(t)*.67
      arm.rotation.x=i?-leg.rotation.x*.74:-.73+leg.rotation.x*.32-strike
      arm.rotation.z=i?.18:-.26
      eye.scale.y=blink?.09:1
    })
  }}
}
