const test=require('node:test'),assert=require('node:assert/strict')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const read=file=>require('node:fs').readFileSync(__dirname+'/../'+file+'.js','utf8')
function boot(saved){
 const scene=new T.Scene(),nodes={},events={}
 const node=()=>({append(){},animate(){},querySelector:id=>nodes[id]??=node()})
 const api=require('node:vm').runInNewContext(['forest','voyage','skebob','rescue'].map(read).join('\n;')+';({buildVoyage,createRescue,ForestPost})',{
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
 const plane=()=>0,port=()=>[1400,2250],world=api.buildVoyage(scene,art,{X:840,Z0:2370,walk:plane},port,plane,plane)
 const rig=()=>({root:new T.Group(),pose(){}})
 const r=api.createRescue(T,scene,plane,plane,{play(){}},()=>true,port,rig,()=>true,()=>{},()=>{},world)
 r.models({sahur:rig,skebob:rig})
 let clock=0
 const hero=new T.Vector3()
 const tick=()=>{r.update(hero,0,clock+=.075,true,true,false,false);post(clock,r.campCleared)}
 const visit=name=>{const [x,z]=world.sites[name];hero.set(x,0,z);tick()}
 const act=()=>{assert.equal(nodes.button.hidden,false,r.objectiveText());nodes.button.onclick();tick()}
 const clear=()=>{for(const g of r.guards){g.hp=0;r.struck(g)}tick()}
 return {r,hero,visit,act,clear,tick,world}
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
 }
 checkRoute();m.visit('camp');checkRoute()
 assert.equal(m.r.guards.length,2)
 m.clear();assert.equal(m.r.guards.length,3)
 m.r.guards[0].hp=0;m.r.struck(m.r.guards[0])
 m=boot(saved);m.visit('fire');assert.equal(m.r.guards.length,2)
 m.clear();m.visit('cell');m.act();assert(m.r.campCleared)
 m.visit('fire');m.act();assert.equal(m.r.chapter,3)
 m.visit('marsh');m.act();checkRoute()
 for(const gate of ['west','east']){
   m.visit(gate);m.clear();assert.equal(m.r.current.site,gate)
   m.act();assert(m.world.lamps[gate].visible)
 }
 m.visit('sluice');m.act()
 for(let i=0;i<70;i++)m.tick()
 assert.equal(m.r.chapter,4)
 m.visit('sands');m.act();checkRoute()
 for(const mirror of ['dawn','noon','dusk']){
   m.visit(mirror);m.clear()
   for(let i=0;i<8&&m.r.current.site===mirror;i++)m.act()
   assert.notEqual(m.r.current.site,mirror)
 }
 m.visit('sands');m.act();assert.equal(m.r.chapter,5)
})
