import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as T from 'three'

// Exercise the actual island scripts, with no GPU or browser needed.
function load(file,fn){
 const events={},elements={},storage=new Map()
 const element=()=>({style:{},animate(){},setAttribute(){},hidden:false,classList:{add(){},remove(){}},
   querySelector:id=>elements[id]??=element(),replaceChildren(){},append(){},remove(){}})
 const document={body:element(),createElement:element,getElementById:id=>elements[id]??=element()}
 const browser={document,KordaScore:{combat(){}},innerWidth:390,innerHeight:844,
   addEventListener:(name,f)=>events[name]=f,removeEventListener:name=>delete events[name],
   localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
   history:{replaceState(a,b,url){browser.url=url}},setTimeout:f=>f()}
 const script=readFileSync(new URL('../../go2/'+file,import.meta.url),'utf8')
 return {create:runInNewContext(script+'\n'+fn,browser),events,elements,storage,browser}
}
const key='go2.delivery.2'
const port=(x,z)=>[1423+x,2262+z],shore=()=>2560
function setup(done){
 const {create,elements,storage}=load('rescue.js','createRescue')
 const world=load('voyage.js','buildVoyage').create(new T.Scene(),draw=>{
   draw(Object.fromEntries(['box','rod','pole','bud','cone','tri'].map(k=>[k,()=>{}])))
   return new T.Group()
 },{X:843,Z0:2369,walk:()=>null},port,shore,()=>1)
 if(done){
   storage.set('go2.rescue.1','15')
   storage.set(key,JSON.stringify(done===true?{done:true,club:true}:done))
 }
 const floor=(x,z)=>world.deck(x,z)??1
 const game=create(T,new T.Scene(),shore,floor,{play(){}},()=>true,port,()=>new T.Group(),()=>true,()=>{},null,world)
 const enemy=()=>({root:new T.Group(),pose(){}})
 game.setup([],enemy,{houses:[]},enemy)
 const p=new T.Vector3()
 world.travel=q=>p.copy(q)
 let t=0
 function tick(name){
   if(name){const [x,z]=world.sites[name];p.set(x,floor(x,z),z)}
   game.update(p,0,t+=.07,true,true,false,false)
 }
 const action=()=>{
   assert.equal(elements.button.hidden,false,game.current?.name)
   elements.button.onclick()
 }
 return {game,tick,action,world,read:()=>JSON.parse(storage.get(key))}
}
test('A fresh beach waits for explicit acceptance',()=>{
 const {tick,game,action,read}=setup(false)
 tick('beach');tick()
 assert.equal(game.waiting,true)
 assert.equal(game.current.kind,'start')
 action()
 assert.equal(read().stage,0)
})
test('Five crossings have continuous floors and the old salvage pier is gone',()=>{
 const {world:{deck}}=setup(true)
 for(let i=-30;i<=30;i+=.1)for(const x of [819,867])
   assert.ok(Number.isFinite(deck(x,2369+i)))
 for(let i=819;i<=867;i+=.25)assert.ok(deck(i,2389)>1)
 for(let i=-14;i<=13;i+=.25)assert.equal(deck(4430/3+i,7808/3+7),null)
})
test('Delivery unlocks four manual chapter starts, enemy waves and a round trip',()=>{
 const {tick,game,action,read}=setup(true)
 const seen=new Set()
 function start(n,site){
   tick(site);tick()
   assert.equal(game.current.kind,'start')
   action()
   assert.equal(read().stage,0)
   assert.equal(read().next??2,n)
 }
 function fight(site){
   tick(site)
   assert.ok(game.guards.length>0,site)
   for(let j=0;j<68;j++)tick()
   for(const g of game.guards){
     seen.add(g.role)
     assert.ok(g.p.toArray().every(Number.isFinite))
     g.hp=0;game.struck(g)
   }
   tick()
 }
 start(2,'port');tick('camp');action()
 fight('fire');action()
 fight('fire')
 for(let j=0;j<120;j++)tick()
 action()
 start(3,'marsh')
 fight('west');action()
 fight('east');action()
 tick('sluice');action()
 start(4,'sands')
 for(const [j,name] of ['dawn','noon','dusk'].entries()){
   fight(name)
   for(let k=0;k<=j;k++){tick();action()}
 }
 tick('sands');action()
 start(5,'boat');tick();action()
 for(const site of ['journal','core','sounder']){
   tick(site);assert.equal(game.current.site,site);action()
 }
 tick('landing');action();tick()
 assert.equal(read().next,6)
 assert.equal(game.current.kind,'ferry')
 action();tick();assert.equal(game.current.site,'landing')
 assert.deepEqual([...seen].sort(),['gun','hammer','scout','spear','wing'])
})
test('A saved fight resumes with only the surviving opponents',()=>{
 const first=setup(true)
 first.tick('port');first.action()
 first.tick('camp');first.action();first.tick('fire')
 const [guard]=first.game.guards
 guard.hp=0;first.game.struck(guard)
 const resumed=setup(first.read())
 resumed.tick('fire')
 assert.equal(resumed.game.guards.length,2)
 assert.ok(!resumed.game.guards.some(g=>g.id01===guard.id01))
})

test('Raids can be repelled without updating the mission save',()=>{
 const {tick,read,game}=setup(true)
 tick('camp')
 const before=read()
 for(let n=0;n<1600&&!game.raiders.length;n++)tick()
 assert.ok(game.raiders.length>=1&&game.raiders.length<=3)
 for(const bird of game.raiders){bird.hp=0;game.struck(bird)}
 assert.equal(game.raiders.length,0)
 assert.deepEqual(read(),before)
})
