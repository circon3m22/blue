const test=require('node:test')
const assert=require('node:assert/strict')
const {runInNewContext}=require('node:vm')
const {createRequire}=require('node:module')
const T=createRequire(__dirname+'/../../games/goat/package.json')('three')
const read=file=>require('node:fs').readFileSync(__dirname+'/../'+file,'utf8')
function boot(files,api,saved={}){
  const events={},elements={}
  const element=()=>({getContext:()=>({save(){},restore(){},translate(){},fillRect(){},fillText(){}}),style:{},classList:{add(){},remove(){}},querySelector:()=>element(),
    replaceChildren(){},setAttribute(){},append(node){elements[node.id||node.className]=node},remove(){}})
  const document={body:element(),createElement:element,querySelector:()=>null,
    getElementById:id=>elements[id]??=element()}
  document.getElementById('southMenu').hidden=true
  const browser={document,history:{replaceState(){}},performance:{now:()=>1000},innerWidth:844,innerHeight:390,setTimeout:f=>f(),
    addEventListener:(name,f)=>events[name]=f,removeEventListener:name=>delete events[name],
    localStorage:{getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v}}
  return {api:runInNewContext(files.map(read).join('\n;')+'\n;'+api,browser),events,elements}
}
const key=code=>({code,stopImmediatePropagation(){},preventDefault(){}})
test('Ракушки dawn passes keep every natural shot despite repeated key presses, then clean up once',()=>{
  for(const attempt of [false,true]){
    const {api,events,elements}=boot(['squall.js','landing.js'],'pierEnding')
    const scene=new T.Scene(),dog=new T.Group(),friend=new T.Group()
    friend.position.set(1431,1.48,2281)
    dog.position.set(1432,1.48,2280)
    const start=dog.position.clone()
    let ended=0
    const film=api(T,scene,friend,dog,{play(){}},()=>ended++,(x,z)=>[1431-z,2281+x])
    assert.equal(elements['go2-skip'],undefined)
    let elapsed=0
    for(const t of [3,14,17,23,29,33]){
      const cam=film.tick(t-elapsed,t)
      elapsed=t
      assert(cam.cinema)
      assert.equal(!!cam.harbourPass,t>=17)
      if(t===14){
        const bank=scene.children.find(o=>o.material?.uniforms?.flash)
        assert(bank.material.uniforms.flash.value>0)
        for(const actor of [dog,friend]){
          const a=actor.position.clone().project(cam)
          assert(Math.abs(a.x)<.85&&Math.abs(a.y)<.94)
          assert(cam.position.distanceTo(actor.position)>6)
        }
      }
      if(cam.harbourPass){
        assert.ok(cam.focusPoint.distanceTo(friend.position)<100)
        assert.ok(cam.position.distanceTo(friend.position)<100)
        assert.ok(cam.matrixWorld.elements.every(Number.isFinite))
        assert.ok(cam.haze>0&&cam.haze<.004)
      }
      if(attempt&&t===23){
        for(const code of ['Escape','Space','Enter','KeyE'])events.keydown(key(code))
        assert.equal(ended,0)
      }
    }
    assert.equal(ended,0)
    assert.equal(film.tick(1,elapsed+1),null)
    assert.equal(film.tick(1,elapsed+2),null)
    assert.equal(ended,1)
    assert.equal(scene.children.length,0)
    assert.ok(dog.position.equals(start))
    assert.equal(events.keydown,undefined)
  }
})
function beach(saved){
  const {api,events,elements}=boot(['arsenal.js','gear.js','stock.js','stalls.js','locker.js'],'({Arsenal,Locker})',saved)
  const sites=new Proxy({market:[1404,2214,Math.atan(.5)],port:[1421,2258]},{
    get:(obj,id)=>obj[id]??[860,900]
  }),awards=[]
  const update=api.Locker.world(T,new T.Scene(),()=>new T.Group(),()=>0,sites,
    {X:0,Z:0},()=>20,()=>{},label=>awards.push(label))
  const p=new T.Vector3(1010,0,14)
  const tick=()=>update(p,true,false,.03)
  tick()
  return {p,tick,group:update.group,button:elements.supply,A:api.Arsenal,events,awards}
}
test('Rakushki merchant uses the town market, independently of the pier mission',()=>{
  const {p,tick,group,button}=beach({})
  const booth=group.children.find(m=>m.children.some(n=>n.name==='uzi'))
  assert.deepEqual(booth.position.toArray(),[1404,0,2214])
  assert.equal(booth.rotation.y,Math.atan(.5))
  p.set(1423,0,2258);tick()
  assert(button.hidden)
  p.set(1405,0,2216);tick()
  assert.equal(button.hidden,false)
  assert.match(button.textContent,/Торговать/)
})
test('A broken barrel stays broken, with automatic pickup after reload',()=>{
  const saved={}
  const {A,p,tick,button}=beach(saved)
  assert.deepEqual(Object.keys(A.state.bag),[])
  assert.equal(button.hidden,true)
  button.onclick()
  assert.equal(A.qty('fire'),0)
  assert.equal(A.hitBarrels(p,{x:1,z:0},2),true)
  tick()
  assert.equal(A.qty('fire'),0)
  assert.equal(A.state.opened.coast0,'broken')
  const b=beach(saved)
  assert.equal(b.A.hitBarrels(p,{x:1,z:0},2),false)
  assert.equal(b.button.hidden,true)
  assert.equal(b.A.qty('fire'),1)
  b.button.onclick()
  b.button.onclick()
  assert.equal(b.A.qty('fire'),1)
  assert.equal(beach(saved).button.hidden,true)
})
test('The sentry has a separate quest drop. Bodies remain and loose gear is collected once',()=>{
  const {A,p,tick,button,events,awards,group}=beach({})
  A.drop({p,id01:0})
  tick()
  assert.equal(button.hidden,true)
  const count=group.children.length
  const root=new T.Group();root.position.copy(p);root.position.y=5
  A.drop({p:root.position,root,air:true})
  tick()
  assert.deepEqual(awards,[])
  assert.equal(A.qty('smoke'),0)
  assert.equal(A.qty('club'),0)
  p.x+=5
  for(let i=0;i<60;i++)tick()
  assert.equal(awards.length,0)
  p.x-=5;tick();tick()
  assert.equal(group.children.length,count+1)
  assert.equal(group.children.at(-1).rotation.x,Math.PI)
  events.keydown(key('KeyE'))
  assert.deepEqual(awards,['Перо'])
  assert.equal(A.qty('smoke'),1)
  assert.equal(button.hidden,true)
})
test('Every weapon, throwable, consumable and wearable has a distinct pixel glyph',()=>{
  const {api}=boot(['gear.js'],'GearKit')
  const ids=[0,1,2,3,4,5,6,7,8,'revolver','volley','carbine','twin','stripe','beret','slicker','ammo','tea','cap','helm','coat','hide','steel','gold','boots','snow']
  const icons=ids.map(id=>api.icon(id))
  assert.equal(new Set(icons).size,ids.length)
  for(const svg of icons){
    assert.match(svg,/viewBox="0 0 40 40" shape-rendering="crispEdges"/)
    assert.doesNotMatch(svg,/undefined|NaN/)
  }
})
test('a fallen enemy closes its eyes and darkens without changing live pool members',()=>{
  const {A,p,tick,group}=beach({})
  const root=new T.Group(),eye=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffffff}))
  eye.name='eyelid';root.add(eye)
  A.drop({root,p,id01:0})
  const fallen=group.children.at(-1).children[0]
  for(let i=0;i<24;i++)tick()
  assert(fallen.scale.y<.1&&fallen.material.color.r<.8)
  assert.equal(eye.scale.y,1)
  assert.equal(eye.material.color.r,1)
})

test('arrival returns the live lens naturally, with no way to skip the authored camera path',()=>{
 for(const attemptAt of [null,.01,24]){
  const {api,events,elements}=boot(['landing.js'],'southLanding')
  const scene=new T.Scene(),target=new T.OrthographicCamera(-12,12,6,-6,.1,80)
  const player={dog:new T.Group(),p:new T.Vector3(),combat(){},seatedPose(){},update(){}}
  const rig={fixedMode(){},reset(p){
    target.position.copy(p).add(new T.Vector3(0,21.04,25))
    target.lookAt(p.x,p.y+1.04,p.z)
    target.zoom=1.27;target.updateProjectionMatrix()
  },frame:()=>target}
  let ended=0
  const active=[];player.combat=(...a)=>active.push(a)
  const film=api(T,scene,player,()=>100,()=>1,{play(){}},()=>ended++,rig)
  assert.equal(elements['go2-skip'],undefined)
  assert(film.tick(.01,0).isPerspectiveCamera)
  if(attemptAt===.01)for(const code of ['Escape','Enter','Space','KeyE'])events.keydown(key(code))
  assert.equal(ended,0)
  assert(film.tick(24,24).isOrthographicCamera)
  if(attemptAt===24)for(const code of ['Escape','Enter','Space','KeyE'])events.keydown(key(code))
  const last=film.tick(5.78,29.79)
  assert.equal(last,target)
  assert.equal(ended,0)
  assert.equal(elements.landfall.style.backgroundColor,'rgba(0,0,0,0)')
  assert.equal(film.tick(.02,29.81),null)
  assert.equal(film.tick(.02,30),null)
  assert.deepEqual(player.p.toArray(),[1080,1,95.2])
  assert.deepEqual(active,[['setActive',false],['setActive',true]])
  assert.equal(ended,1)
  assert.equal(scene.children.length,0)
  assert.equal(events.keydown,undefined)
 }
})

test('winter valley renders every shot, then releases the set and preserves shared paint',()=>{
  const root={style:{setProperty(k,v){this[k]=v}}}
  const opening=runInNewContext(read('winter-opening.js')+';WinterOpening',
    {document:{documentElement:root},innerWidth:844,innerHeight:390})
  const paint=new T.MeshBasicMaterial()
  let released=0,frames=0
  paint.addEventListener('dispose',()=>assert.fail('shared paint disposed'))
  const update=opening.start(T,()=>{
    const shape=new T.BoxGeometry()
    shape.addEventListener('dispose',()=>released++)
    return shape
  },paint)
  const draw=(scene,mode,camera)=>{
    assert(camera.matrixWorld.elements.every(Number.isFinite))
    frames++
  }
  for(const dt of [.1,4,4,4,4])assert(update(dt,draw,0,{tick(){}}))
  assert.equal(root.style['--opening-black'],0)
  assert.equal(update(1,draw,0,{tick(){}}),false)
  assert.equal(root.style['--mist'],undefined)
  assert.equal(frames,6)
  assert.equal(released,7)
})
test('wildlife trophies survive pickup and reload, sell once at individual prices',()=>{
  const saved={}, {A,p,tick,awards,group}=beach(saved),count=group.children.length
  const fixtures=[['crab',{crab:true}],['purple',{crab:true,purple:true}],['rabbit',{rabbit:true}],
    ...['squirrel','iguana','hedgehog'].map(species=>[species,{rabbit:true,species}]),
    ...['lizard','toad'].map(species=>[species,{wild:true,species}])]
  const ids=fixtures.map(([s])=>'game_'+s).concat('game_worm')
  assert.equal(new Set(ids.map(id=>A.gamePrices[id])).size,ids.length)
  for(const [,target] of fixtures)A.drop({...target,p})
  A.scatter(p,{game_worm:1},'Янтарь')
  A.drop({p,wild:true,kind:'barrel'})
  assert.equal(group.children.length,count+9)
  for(let i=0;i<60;i++)tick()
  assert.equal(group.children.length,count)
  assert.deepEqual(awards,['Янтарь'])
  for(const id of ids)assert.equal(A.qty(id),1,id)
  assert.equal(A.qty('carcass'),0)
  A.give('carcass',3);A.give('ammo',17)
  const {A:B}=beach(saved)
  const expected=ids.reduce((sum,id)=>sum+A.gamePrices[id],6)
  assert.equal(B.gameQuote().count,12);assert.equal(B.gameQuote().value,expected)
  B.give('game_coati',2);assert.equal(B.sellGame('game_coati'),11);assert.equal(beach(saved).A.qty('game_coati'),1)
  assert.equal(B.sellGame('game_coati'),11);assert.equal(B.sellGame('game_coati'),0);assert.equal(B.sellGame('ammo'),0)
  assert.equal(B.sellGame(),expected);assert.equal(B.sellGame(),0)
  assert.equal(B.qty('ammo'),17)
  assert.equal(beach(saved).A.sellGame(),0)
  const {api}=boot(['gear.js'],'GearKit')
  const glyphs=ids.map(id=>api.icon(id));assert.equal(new Set(glyphs).size,ids.length)
  for(const svg of glyphs)assert.doesNotMatch(svg,/undefined|NaN/)
})
