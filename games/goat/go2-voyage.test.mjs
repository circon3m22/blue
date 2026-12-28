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
 const browser={document,EagleSight:{active:true},KordaScore:{combat(){}},innerWidth:390,innerHeight:844,
   addEventListener:(name,f)=>events[name]=f,removeEventListener:name=>delete events[name],
   localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
   history:{replaceState(a,b,url){browser.url=url}},setTimeout:f=>f()}
 if(file==='rescue.js')runInNewContext(readFileSync(new URL('../../go2/skebob.js',import.meta.url),'utf8'),browser)
 const script=readFileSync(new URL('../../go2/'+file,import.meta.url),'utf8')
 return {create:runInNewContext(script+'\n'+fn,browser),events,elements,storage,browser}
}
const key='go2.delivery.2'
const port=(x,z)=>[1423+x,2262+z],shore=()=>2560
function setup(done,crossings=[],savedBeach){
 const {create,elements,storage}=load('rescue.js','createRescue')
 const world=load('voyage.js','buildVoyage').create(new T.Scene(),draw=>{
   draw(Object.fromEntries(['box','rod','pole','bud','cone','tri'].map(k=>[k,()=>{}])))
   return new T.Group()
 },{X:843,Z0:2369,walk:()=>null},port,shore,()=>1,crossings)
 if(done){
   storage.set('go2.rescue.1','15')
   storage.set(key,JSON.stringify(done===true?{done:true,club:true}:done))
 }
 if(savedBeach)storage.set(key,JSON.stringify(savedBeach))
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
 return {game,tick,action,world,p,read:()=>JSON.parse(storage.get(key))}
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
 for(let j=0;j<76;j++)tick()
 assert.equal(read().next,4)
 start(4,'sands')
 for(const [j,name] of ['dawn','noon','dusk'].entries()){
   fight(name)
   for(let k=0;k<8&&read().stage===j;k++){tick();action()}
   assert.equal(read().stage,j+1)
 }
 tick('sands');action()
 start(5,'boat');tick();action()
 for(const site of ['journal','core','sounder']){
   tick(site);assert.equal(game.current.site,site);action()
 }
 tick('landing');action()
 tick('journal');action()
 assert.equal(read().stage,5)
 tick('sounder');action()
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

test('diagonal planks, footing and contact share a local frame',()=>{
 const b={x:901,z:2100,dx:.6,dz:.8,length:30,width:3,h0:1,h1:2,name:'Ford'}
 const {world}=setup(true,[b])
 for(let i=1;i<300;i++){
   const u=i/10,x=b.x+.6*u,z=b.z+.8*u
   assert.ok(Math.abs(world.deck(x,z)-(1+u/30+1.04*Math.sin(u*Math.PI/30)))<1e-6)
   assert.equal(world.deck(x-1.6,z+1.2),null)
 }
 const p={x:b.x+9-.8*1.35,z:b.z+12+.6*1.35,y:2.54}
 world.contact(p)
 assert.ok((p.z-b.z)*.6-(p.x-b.x)*.8<1.15)
})
test('atlas goals do not leak through eagle sight or replace a manual pin',()=>{
 const {tick,game,p,action}=setup(true)
 tick('port');action();tick()
 assert.equal(game.current.site,'camp')
 const auto=game.signal(p,null)
 assert.ok(!auto.target&&!auto.route.length&&!auto.hints.length)
 assert.equal(game.signal(p,[1400,2250]).target.x,1400)
})
test('east gate first, then resume on the other bank',()=>{
 const save={done:true,club:true,next:3,stage:0}
 const east=setup(save)
 east.tick('east')
 for(const g of east.game.guards){g.hp=0;east.game.struck(g)}
 east.tick();east.action()
 assert.equal(east.read().valves,2)
 const next=setup(east.read())
 next.tick('west')
 assert.equal(next.game.guards.length,2)
 assert.equal(next.game.current.site,'west')
})
test('legacy journal progress and nonlinear investigation survive a reload',()=>{
 const a=setup({done:true,club:true,next:5,stage:2})
 a.tick('sounder');a.action()
 assert.equal(a.read().finds,5)
 const b=setup(a.read())
 b.tick('journal')
 assert.equal(b.game.current.site,'core')
 b.tick('core');b.action()
 assert.equal(b.read().stage,4)
})
test('radio saves complete packets, stepping out loses partial progress',()=>{
 const radio=setup({done:true,club:true,next:2,stage:3,fallen:3})
 radio.tick('fire')
 for(let j=0;j<70;j++)radio.tick()
 assert.equal(radio.read().packets,1)
 radio.tick('camp');radio.tick('fire')
 for(let j=0;j<25;j++)radio.tick()
 assert.equal(radio.read().packets,1)
})

test('three medicine crates in any order lead straight to the pier without a signal flare',()=>{
 const {tick,game,p,action,read}=setup(false)
 tick('beach');action()
 for(const [x,depth] of [[1103,8],[1084,7],[1063,5]]){
   p.set(x,1,shore()-depth)
   tick()
   assert.equal(game.current.kind,'box')
   action()
 }
 p.set(1423,1,2282)
 for(let i=0;i<5;i++)tick()
 assert.equal(game.current.kind,'finish')
 action()
 assert.equal(read().next,2)
})

test('arrival, first ambush, club, reinforcements, delivery and pier film',()=>{
 const {tick,game,p,action,read,world}=setup(false)
 const team=Array.from({length:5},()=>({root:new T.Group(),p:new T.Vector3(1084,1,2553)}))
 const waves=[]
 world.rush=foes=>waves.push(foes.filter(g=>g.hp&&(game.club||!g.id01)).length)
 let film
 world.epilogue=(friend,after)=>{film={friend,after}}
 game.setup(team,null,{houses:[]},null)
 game.ashore();tick('beach')
 assert.equal(game.waiting,true)
 assert.equal(game.current.kind,'box')
 p.copy(team[0].p);tick()
 assert.deepEqual(waves,[1])
 assert.equal(game.current.kind,'walk')
 const kill=g=>{g.hp=0;game.struck(g);tick()}
 kill(team[0])
 assert.equal(game.current.kind,'club')
 action();tick()
 assert.deepEqual(waves,[1,4])
 for(const g of team.slice(1)){
   assert.equal(game.current.kind,'walk')
   kill(g)
 }
 for(let i=0;i<3;i++){
   assert.equal(game.current.kind,'box')
   p.copy(game.current.pos);tick();action();tick()
 }
 p.set(1423,1,2282);tick()
 assert.equal(game.current.kind,'finish')
 action()
 assert.equal(read().next,2)
 assert.equal(film.friend.visible,true)
 film.after()
 assert.equal(film.friend.visible,false)
 tick('port');assert.equal(game.current.kind,'start')
})

test('reload between defeating the sentry and taking the club preserves the pickup',()=>{
 const first=setup(false)
 const guard={root:new T.Group(),p:new T.Vector3(1084,1,2553)}
 first.game.setup([guard],null,{houses:[]},null)
 first.game.ashore();first.p.copy(guard.p);first.tick()
 guard.hp=0;first.game.struck(guard)
 const saved=first.read()
 assert.equal(saved.club,false)
 assert.deepEqual(saved.clubDrop,guard.p.toArray())
 const back=setup(false,[],saved)
 const next={root:new T.Group(),p:guard.p.clone()}
 let grants=0
 back.world.reinforce=()=>grants++
 back.game.setup([next],null,{houses:[]},null)
 back.p.copy(guard.p);back.tick();back.tick()
 assert.equal(next.hp,0)
 assert.equal(grants,0)
 assert.equal(back.game.current.kind,'club')
 back.action();back.tick()
 assert.equal(grants,1)
 assert.equal(back.read().club,true)
 assert.equal(back.read().clubDrop,undefined)
})

test('Pier camera keeps both actors in frame and restores the original position on exit or skip',()=>{
 for(const skip of [false,true]){
   const {create,browser,events}=load('landing.js','pierEnding')
   browser.offshoreSquall=load('squall.js','offshoreSquall').create
   browser.innerWidth=844;browser.innerHeight=390
   const scene=new T.Scene(),dog=new T.Group(),friend=new T.Group()
   friend.position.set(1431,1.48,2281)
   dog.position.set(1430.5,1.48,2279.9)
   dog.rotation.y=1.3
   const original=dog.position.clone()
   let ended=0
   const film=create(T,scene,friend,dog,{play(){}},()=>ended++)
   const camera=film.tick(3,3)
   const actors=[dog,friend].map(a=>a.position.clone().add(new T.Vector3(0,1,0)).project(camera))
   assert.ok(actors.every(p=>Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1))
   assert.ok(Math.abs(actors[0].x-actors[1].x)>.36)
   if(skip)events.keydown({code:'Escape',stopImmediatePropagation(){},preventDefault(){}})
   else film.tick(11.5,14.5)
   assert.equal(film.tick(skip?.016:4,19),null)
   assert.equal(ended,1)
   assert.ok(dog.position.equals(original))
   assert.equal(dog.rotation.y,1.3)
   assert.equal(scene.children.length,0)
   assert.equal(events.keydown,undefined)
 }
})

test('Wake on the beach, answer the radio and resume with the walker enabled',()=>{
 const {create,browser,events}=load('landing.js','southLanding')
 const states=[],scene=new T.Scene(),dog=new T.Group(),calls=[]
 const player={dog,p:dog.position,combat:(verb,on)=>states.push([verb,on]),update(){},seatedPose(){}}
 let ended=false
 const film=create(T,scene,player,shore,()=>.6,{play:id=>calls.push(id)},()=>{ended=true})
 for(let i=1;i<=95;i++){
   const cam=film.tick(.25,i*.25)
   assert.ok(cam.matrixWorld.elements.every(Number.isFinite))
   if(i===28)assert.ok(scene.children[0].position.y>1.3)
 }
 assert.equal(film.tick(.25,24),null)
 assert.deepEqual(states,[['setActive',false],['setActive',true]])
 assert.deepEqual(calls,['signal','signal','signal'])
 assert.equal(ended,true)
 assert.equal(browser.url,'#beach')
 assert.equal(scene.children.length,0)
 assert.equal(events.keydown,undefined)
})
