const test=require('node:test'),assert=require('node:assert/strict')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const read=file=>require('node:fs').readFileSync(__dirname+'/../'+file+'.js','utf8')
function boot(saved){
 const scene=new T.Scene(),nodes={},events={}
 const node=()=>({append(){},setAttribute(){},classList:{toggle(){}},animate(){},querySelector:id=>nodes[id]??=node()})
 const api=require('node:vm').runInNewContext(['arsenal','gear','forest','islanders','voyage','blast','skebob','rescue'].map(read).join('\n;')+';({buildVoyage,createRescue,ForestPost})',{
  document:{getElementById:id=>nodes[id]??=node(),createElement:node},
  localStorage:{getItem:k=>saved[k],setItem:(k,v)=>saved[k]=v},addEventListener:(k,fn)=>events[k]=fn,
  KordaScore:{combat(){}},EagleSight:{active:true}
 })
 const art=draw=>{
  const check=(...args)=>assert(args.flat(Infinity).every(Number.isFinite))
  draw({box:check,bud:check,rod:check,pole:check,cone:check,tri:check})
  return new T.Group()
 }
 const post=api.ForestPost.build(new T.Group(),(g,n,x,y,z,draw)=>art(draw),()=>{},()=>{})
 const plane=()=>1.48,port=()=>[1400,2250],world=api.buildVoyage(scene,art,{X:840,Z0:2370,walk:plane},port,plane,plane)
 Object.assign(world.sites,{north:[0,0],low:[10,5],middle:[20,5],high:[30,5]})
 world.travel=p=>hero.copy(p)
 world.sail=(home,docked)=>{
   world.arrive=()=>{
     const [x,z]=world.sites[home?'boat':'landing']
     hero.set(x,0,z);docked()
   }
 }
 const rig=()=>({root:new T.Group(),pose(){}})
 const sounds=[]
 const r=api.createRescue(T,scene,()=>2410,plane,{play(kind){sounds.push(kind)}},()=>true,port,()=>new T.Group(),()=>true,()=>{},()=>{},world)
 r.models({sahur:rig,skebob:rig})
 let clock=0
 const hero=new T.Vector3()
 const tick=()=>{r.update(hero,0,clock+=.075,true,true,false,false);post(clock,r.campCleared)}
 const visit=name=>{const [x,z]=world.sites[name];hero.set(x,0,z);tick()}
 const act=()=>{assert.equal(nodes.button.hidden,false,r.objectiveText());nodes.button.onclick();tick()}
 const clear=()=>{for(const g of r.guards){g.hp=0;r.struck(g)}tick()}
 return {r,hero,visit,act,clear,tick,world,sounds}
}
test('forest guard saves, rescue, both sluices, pump and three mirrors',()=>{
 const saved={'go2.rescue.1':'15','go2.delivery.2':JSON.stringify({done:true,club:true,next:2,stage:-1})}
 let m=boot(saved)
 m.visit('port');m.act()
 const checkRoute=()=>{
   const q=m.r.signal(m.hero,[33,99])
   assert(q.mission)
   assert(q.heading&&q.route.length>1)
   assert(q.route.every(p=>p.toArray().every(Number.isFinite)))
   assert(Math.abs(q.route.at(-1).x-q.target.x)<1e-6)
   assert.notEqual(q.target.x,33)
   if(m.r.chapter===3){
     const [x,z]=m.world.sites.marsh
     const error=q.route.map(p=>Math.min(Math.abs(p.z-z),Math.abs(Math.abs(p.x-x)-24),Math.abs(p.z-z-20)))
     assert(Math.max(...error)<1.4,'Trace outside boardwalk by '+Math.max(...error))
   }
 }
 checkRoute()
 m.world.lanes={camp:[1400,1340,1300,1230].map(x=>new T.Vector3(x,0,2250))}
 for(const x of [1390,1341,1335,1281]){
   m.hero.x=x;m.tick()
   assert(m.r.signal(m.hero).heading.x<x,'Arrow turned back on the trail at '+x)
 }
 m.visit('camp');checkRoute()
 assert.equal(m.r.guards.length,2)
 m.clear();assert.equal(m.r.guards.length,3)
 m.r.guards[0].hp=0;m.r.struck(m.r.guards[0])
 m=boot(saved);m.visit('fire');assert.equal(m.r.guards.length,2)
 m.clear();m.visit('cell');m.act();assert(m.r.campCleared)
 m.visit('fire');m.act();assert.equal(m.r.chapter,3)
 m.visit('marsh');m.act();checkRoute()
 for(const gate of ['west','east']){
   m.visit(gate);m.clear();assert.equal(m.r.current.site,gate)
   m.act();assert(m.world.lamps[gate].visible);checkRoute()
 }
 m.visit('sluice')
 assert.equal(m.r.current.site,'bogfort','pump must wait for the missing key')
 m.visit('bogfort')
 assert.equal(m.r.guards.length,5)
 assert.ok(m.r.guards.every(g=>g.bog&&g.hp>=5))
 const sentry=m.r.guards[0]
 sentry.hp=0;m.r.struck(sentry)
 m=boot(saved);m.visit('bogfort')
 assert.equal(m.r.guards.length,4,'a saved kill must not respawn')
 m.clear();assert.match(m.r.current.name,/ключ/)
 m.act();assert.equal(m.r.current.site,'sluice')
 m.visit('sluice');m.act()
 for(let i=0;i<70;i++)m.tick()
 assert.equal(m.r.chapter,3,'waiting alone cannot run the pump')
 for(let j=0;j<3;j++){
   for(let i=0;i<48&&!m.world.lamps.sluice.visible;i++)m.tick()
   m.act()
 }
 assert.equal(m.r.chapter,4)
 m.visit('sands');m.act();checkRoute()
 for(const mirror of ['dawn','noon','dusk']){
   m.visit(mirror);m.clear()
   if(mirror==='noon'){
     assert.match(m.r.current.name,/Повернуть/)
     for(let i=0;i<8&&!m.r.current.name.includes('Закрепить');i++)m.act()
   }else{
     m.act();assert.equal(m.r.current.site,mirror)
     for(let i=0;i<90&&!m.r.current.name.includes('Закрепить');i++)m.tick()
   }
   assert.match(m.r.current.name,/Закрепить/)
   m.act()
   if(mirror==='dusk'){
     assert.match(m.r.current.name,/Передача/)
     m=boot(saved);m.visit(mirror)
     for(let i=0;i<40&&m.r.current.site===mirror;i++)m.tick()
   }
   assert.notEqual(m.r.current.site,mirror)
 }
 m.visit('sands');m.act();m.visit('dusk');m.clear();m.act();assert.equal(m.r.chapter,5)
 m.visit('boat');m.act();m.act();assert.equal(m.r.current.site,'boat');m.world.arrive()
 m.visit('journal');m.act();m.visit('core');m.act()
 m.visit('sounder');m.clear()
 assert.match(m.r.current.name,/ленту/)
 m.act();m.visit('journal');m.act();m.visit('sounder');m.act();m.visit('landing');m.act()
 assert.equal(m.r.chapter,5)
 m.world.arrive()
 assert.equal(m.r.chapter,6)
 m.visit('north');m.act()
 m.visit('middle');m.act();assert(!m.r.finale)
 assert.doesNotMatch(m.r.objectiveText(),/Следующий тон|Низкий →/)
 m.r.askHint();assert.match(m.r.objectiveText(),/Следующий тон/)
 for(const [site,next] of [['low','high'],['high','middle'],['middle','high'],['high',null]]){
   m=boot(saved);m.visit(site);m.act()
   if(next){
     const goal=m.r.signal(m.hero).target
     assert.deepEqual([goal.x,goal.z],m.world.sites[next].slice(0,2))
   }
 }
 assert(!m.r.finale)
 for(const site of ['high','middle','low','middle','high']){
   m=boot(saved);m.visit(site);m.act()
 }
 assert(m.r.finale)
 m.world.barbacan=()=>new T.Vector3(1200,0,1800);m.tick()
 assert.equal(m.r.objectiveText(),'')
 assert.equal(m.r.signal(m.hero).target,undefined)
 const pin=m.r.signal(m.hero,[33,99])
 assert.equal(pin.pinned,true)
 assert.equal(pin.target.z,99)
 assert.ok(pin.route.length>1)
})
test('forest stays optional after delivery, including a walk past camp and reload',()=>{
 const saved={'go2.rescue.1':'15','go2.delivery.2':JSON.stringify({done:false,club:true,stage:0})}
 const m=boot(saved)
 m.visit('port')
 assert.equal(m.r.current.kind,'finish')
 m.act()
 assert.equal(m.r.chapter,2)
 assert.equal(m.r.inMission,false)
 assert.equal(m.r.current.site,'port')
 const restored=boot(saved)
 restored.visit('camp')
 assert.equal(restored.r.guards.length,0)
 assert.equal(restored.r.signal(restored.hero).route.length,0)
 restored.visit('port');restored.act()
 restored.visit('camp')
 assert.equal(restored.r.guards.length,2)
 assert(!restored.r.campCleared)
})

test('a radio diversion releases the patrol but does not skip the rescue',()=>{
 const m=boot({'go2.delivery.2':JSON.stringify({done:true,next:2,stage:0})})
 m.visit('fire');m.act()
 assert.equal(m.r.guards.length,0)
 assert.equal(m.r.current.site,'cell')
 assert(!m.r.campCleared)
})
test('legacy course check at the journal advances durably to the sounder',()=>{
 const saved={'go2.rescue.1':'15','go2.delivery.2':JSON.stringify({done:true,next:5,stage:5,finds:7})}
 let m=boot(saved)
 m.visit('journal');m.act()
 assert.equal(m.r.current.site,'sounder')
 m=boot(saved);m.visit('journal')
 assert.equal(m.r.current.site,'sounder')
 m.visit('sounder');m.act();assert.equal(m.r.current.site,'landing')
 m.visit('landing');m.act();m.world.arrive()
 assert.equal(m.r.chapter,6)
})

test('the forest grenadier waits for a clear throw and leaves a live grenade behind',()=>{
 const m=boot({'go2.rescue.1':'15','go2.delivery.2':JSON.stringify({done:true,club:true,next:2,stage:-1})})
 m.visit('port');m.act();m.visit('camp');m.clear();m.visit('fire')
 const g=m.r.guards.find(o=>o.role==='grenadier')
 assert.ok(g)
 m.hero.copy(g.p);m.hero.x+=5
 m.world.blocked=()=>true
 for(let i=0;i<50;i++)m.tick()
 assert.ok(!g.wind&&!m.sounds.includes('boom'))
 m.world.blocked=()=>false
 for(let i=0;i<96&&!m.sounds.includes('action2');i++)m.tick()
 assert.ok(m.sounds.includes('action2'))
 g.hp=0;m.r.struck(g)
 for(let i=0;i<26;i++)m.tick()
 assert.equal(m.sounds.filter(s=>s==='boom').length,1)
})
test('the reef sample can be taken first and survives a reload before the logbook',()=>{
 const saved={'go2.rescue.1':'15','go2.delivery.2':JSON.stringify({done:true,next:5,stage:1,finds:0})}
 let m=boot(saved)
 m.visit('core');m.act()
 m=boot(saved);m.visit('core')
 assert.equal(m.r.current.site,'journal')
 m.visit('journal');m.act()
 m.visit('sounder');m.clear();m.act()
 assert.equal(m.r.current.site,'journal')
 m.visit('journal');m.act();m.visit('sounder');m.act()
 assert.equal(m.r.current.site,'landing')
})

test('unstarted chapters and expeditions leave navigation to the player',()=>{
 for(let next=2;next<=7;next++){
   const m=boot({'go2.rescue.1':'15','go2.delivery.2':JSON.stringify({done:true,next,stage:-1})})
   m.world.nextName=()=>'Последняя смена'
   m.world.nestEntrance=()=>new T.Vector3(100,0,100)
   m.visit(['','','port','marsh','sands','boat','north','camp'][next])
   const q=m.r.signal(m.hero)
   assert(!m.r.inMission&&!q.mission&&!q.target&&!q.heading&&!q.route.length)
   assert.equal(m.r.objectiveText(),'')
   assert(m.r.signal(m.hero,[33,99]).pinned)
 }
})
