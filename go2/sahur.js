// Separate jointed rigs; weapons still attach to the same left-hand socket.
function sahurRig(role,{group,ball,box,tube,rod,bake,Group,Vector}){
  const styles={
    scout:[.34,1.19,0xb66b39,0x386857],spear:[.36,1.33,0xbd8045,0x3e7880],
    gun:[.39,1.18,0x995735,0x576878],grenadier:[.42,1.16,0xa96234,0xbc5833],
    hammer:[.46,1.21,0x85482d,0x7d3432],captain:[.43,1.32,0x8c4c29,0x912f32],
    watch:[.37,1.27,0xa06339,0x34565d],chief:[.45,1.22,0xa87140,0x854324],
    guard:[.4,1.26,0x947055,0x3e5976]
  }
  const rank='mgsbhwaeJCWGK'.indexOf(role)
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
  return {root,grip,pose(t,walk,strike,blink){
    torso.position.y=.42+Math.abs(Math.sin(t))*walk*.043
    torso.rotation.x=.066*walk+.26*Math.max(0,strike)
    head.rotation.y=.071*Math.sin(t*.51);head.rotation.x=-torso.rotation.x*.57
    limbs.forEach(({eye,arm,leg},i)=>{
      leg.rotation.x=(i?1:-1)*walk*Math.sin(t)*.67
      arm.rotation.x=i?-leg.rotation.x*.74:-.73+leg.rotation.x*.32-strike
      arm.rotation.z=i?.18:-.26
      eye.scale.y=blink?.09:1
    })
  }}
}
