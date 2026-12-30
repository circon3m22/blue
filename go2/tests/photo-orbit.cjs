const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const T=require('three')
const html=fs.readFileSync(__dirname+'/../index.html','utf8')
function rig(overrides={},ground=()=>0){
  const start=html.indexOf('  var { PI: Zl, sin: ws, cos: ni, tan: R0')
  const end=html.indexOf('  function RM(',start)
  assert(start>=0&&end>start,'camera factory source')
  const setup={
    Z:T.Vector3,bi:T.OrthographicCamera,sn:T.PerspectiveCamera,
    kg(cam,span,aspect){cam.top=span/2;cam.bottom=-span/2;cam.left=-span*aspect/2;cam.right=span*aspect/2;cam.updateProjectionMatrix()},
    _g:()=>1,eyrie:{inside:false},keep:{inside:false},
    CapeExplore:{underground:()=>false,exteriorOrbit(){},orbitCamera(){}},
    Ridge:{deck:()=>null},Cove:{walk:()=>null},CapeWilds:{orbit(){}},topFrame:{update(){}},
    clearRockSight(){},timber:{removed:()=>false},...overrides
  }
  const factory=vm.runInNewContext(html.slice(start,end)+';rV',setup)
  const camera=factory({ground,seabed:ground})
  const p=new T.Vector3(10,1.25,15)
  camera.resize(1120,630);camera.reset(p);camera.frame(p,0)
  return {camera,p,head:p.clone().add(new T.Vector3(0,.8,0))}
}
function assertLooks(camera,head){
  const toHead=head.clone().sub(camera.position).normalize()
  const direction=camera.getWorldDirection(new T.Vector3())
  assert(toHead.dot(direction)>.999999,'photo always points towards the same character')
}
test('enter, orbit and elevate without changing the anchored character or ordinary camera',()=>{
  const {camera,p,head}=rig(),normal=camera.camera.position.clone(),old=p.clone()
  camera.setPhoto(true,p);camera.frame(p,0)
  assertLooks(camera.camera,head)
  const initial=camera.camera.position.clone()
  camera.pan(165,-24);camera.frame(p,0)
  assert(camera.camera.position.distanceTo(initial)>.1);assertLooks(camera.camera,head)
  const pre=camera.camera.position.y
  for(let i=0;i<5;i++)camera.movePhoto(0,0,1,.05)
  camera.frame(p,0);assert(camera.camera.position.y>pre);assertLooks(camera.camera,head)
  for(let i=0;i<5;i++)camera.movePhoto(0,0,-1,.05)
  camera.frame(p,0);assert(Math.abs(camera.camera.position.y-pre)<1e-7)
  assert(p.equals(old),'photo input cannot translate hero')
  camera.setPhoto(false);camera.frame(p,0)
  assert(camera.camera.position.distanceTo(normal)<1e-7)
  assert(camera.fixed&&!camera.photo)
})
test('unrelated photo keys do not translate viewpoint and target is copied once at entry',()=>{
  const {camera,p,head}=rig()
  camera.setPhoto(true,p);camera.frame(p,0)
  const position=camera.camera.position.clone()
  p.x+=500; p.z+=200
  for(let i=0;i<100;i++){camera.movePhoto(1,-1,0,.08,true);camera.frame(p,.08)}
  assert(camera.camera.position.distanceTo(position)<1e-7)
  assertLooks(camera.camera,head)
})
test('wheel and pinch keep non-colliding photo radius between 2.8 and 24 metres',()=>{
  const {camera,p,head}=rig()
  camera.setPhoto(true,p);camera.frame(p,0)
  for(let i=0;i<20;i++)camera.wheel(-9999)
  camera.frame(p,0);assert(Math.abs(camera.camera.position.distanceTo(head)-2.8)<1e-7)
  for(let i=0;i<20;i++)camera.wheel(9999)
  camera.frame(p,0);assert(Math.abs(camera.camera.position.distanceTo(head)-24)<1e-7)
  camera.pinch(100,300);camera.frame(p,0);assert(Math.abs(camera.camera.position.distanceTo(head)-8)<1e-7)
  camera.pinch(100,1);camera.frame(p,0);assert(Math.abs(camera.camera.position.distanceTo(head)-24)<1e-7)
  assertLooks(camera.camera,head)
})
test('normal top camera wheel and zoom span are unchanged by separate photo zoom',()=>{
  const {camera,p}=rig()
  camera.wheel(50);const span=camera.topSpan.value
  camera.setPhoto(true,p);camera.wheel(400);camera.pinch(100,300)
  camera.setPhoto(false);camera.frame(p,0)
  assert.equal(camera.topSpan.value,span)
})
test('photo clock/input guard precedes all playable movement/puzzle/combat updates',()=>{
  const run=html.slice(html.indexOf('    function Ri(ht) {'))
  const start=run.indexOf('if(W&&w.photo){'),end=run.indexOf('dt = (ht - Nt) * 0.001;')
  assert(start>=0&&end>start)
  assert.match(run.slice(start,end),/Nt\+=Gt;[\s\S]*X\(0\);_t\(It\(\)\);ps\(\);return;/)
  for(const name of ['timber.tick','Bombs.tick','castle.tick','crossBorder();','matter.update'])assert(run.indexOf(name)>end,name)
  assert.match(html,/if\(!W\|\|!w\.photo\|\|qt\.paused\|\|KordaTitle\.active\)return;[\s\S]*if\(ht\.code==="KeyF"\)\{if\(!ht\.repeat\)requestStill\(\);return;\}/)
})

test('photo orbit on the lower layer uses the actual western cave, then returns to the ordinary upper layer on re-entry',()=>{
  const ctx=vm.createContext({})
  for(const name of ['cape-wilds','cape-west','cape-east','cape-explore'])
    vm.runInContext(fs.readFileSync(__dirname+'/../'+name+'.js','utf8'),ctx)
  const E=ctx.CapeExplore,W=vm.runInContext('CapeWest',ctx)
  const ground=(x,z)=>{const s=W.section(x,z);return s?s.y+(s.a.along>=3.18&&s.a.along<=6.82?4.7:0):12}
  W.setTerrain(ground)
  const loc=W.landmarks.find(l=>l.id==='west-grotto'),q=E.cavity(loc.x,loc.z)
  const {camera,p}=rig({CapeExplore:E},ground)
  p.set(loc.x,q.floor,loc.z);p.capeLayer='lower'
  camera.setPhoto(true,p)
  const anchor=p.clone();anchor.y+=.8
  for(let j=0;j<20;j++){
    camera.pan(40,-3);camera.frame(p,0)
    const eye=camera.camera.position,clip=E.cavity(eye.x,eye.z)
    assert.equal(camera.camera.focusPoint.capeLayer,'lower')
    assert(clip && clip.covered && eye.y<=clip.ceiling-.12 && eye.y>=clip.floor+.12,'camera must remain inside real walkable hollow')
    assertLooks(camera.camera,anchor)
  }
  camera.setPhoto(false);p.y=ground(p.x,p.z);p.capeLayer='upper'
  camera.setPhoto(true,p);camera.frame(p,0)
  assert.equal(camera.camera.focusPoint.capeLayer,'upper')
  assert(camera.camera.position.y>q.ceiling)
})

test('weather at the photo anchor is the same as in play, including shelter and outside',()=>{
  const statements=html.match(/const focus=ht\.focusPoint[^;]+;\s*const outside=[^;]+;/)
  assert(statements,'production weather placement')
  const run=(photo,interior,terrain)=>{
    const anchor={x:22,z:17,capeLayer:interior==='cave'?'lower':'upper'}
    const alwaysOutside={x:200,z:19,capeLayer:'upper'}
    const scene={
      ht:photo?{focusPoint:anchor,position:alwaysOutside}:{},w:{photo},k:()=>({p:anchor}),
      keep:{inside:false},T:terrain,cedar:{room:()=>interior==='cedar'},Cove:{room:()=>interior==='hut'},Wilds:{room:()=>interior==='camp'},
      CapeExplore:{inside:p=>p.capeLayer==='lower'},v:{indoors:interior==='house'},Harbour:{room:interior==='port'}
    }
    return vm.runInNewContext(statements[0]+';outside',scene)
  }
  for(const [place,inland,outside] of [['cave',true,false],['cedar',true,false],['hut',true,false],['camp',true,false],['house',false,false],['port',false,false],['beach',false,true],['meadow',true,true]]){
    assert.equal(run(false,place,inland),outside,place)
    assert.equal(run(true,place,inland),outside,place+' photo')
  }
})
