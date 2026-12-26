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
 const script=readFileSync(new URL('../../korda/'+file,import.meta.url),'utf8')
 return {create:runInNewContext(script+'\n'+fn,browser),events,elements,storage,browser}
}
const beach=()=>2500,sand=(x,z)=>(2500-z)*.08
for(const skip of [false,true])test('Launch hands control back on dry sand'+(skip?' after skipping':''),()=>{
 const {create,browser,events}=load('landing.js','southLanding')
 let active=true,done=0,wakes=0
 const player={dog:new T.Group(),seaLevel:()=>0,boatWake:()=>wakes++,seatedPose(){},
   combat(name,value){active=value},update(){}}
 player.p=player.dog.position
 const arrival=create(T,new T.Scene(),player,beach,sand,{play(){}},()=>done++)
 assert.equal(active,false)
 for(let i=0;i<720&&!done;i++){
   if(skip&&i===10)events.keydown({code:'Escape',preventDefault(){},stopImmediatePropagation(){}})
   const cam=arrival.tick(1/60,i/60)
   if(i===0)assert.ok(player.p.z>beach())
   if(cam)assert.ok(cam.matrixWorld.elements.every(Number.isFinite))
   assert.ok(player.p.toArray().every(Number.isFinite))
 }
 assert.ok(wakes>0)
 assert.equal(done,1)
 assert.equal(active,true)
 assert.equal(browser.url,'#beach')
 assert.equal(events.keydown,undefined)
 assert.equal(player.p.x,1080)
 assert.ok(player.p.y>0&&player.p.z<beach())
})
test('Fist, club, loot, rescue signal, ambushes and handoff at the pier',()=>{
 const {create,storage,events,elements}=load('rescue.js','createRescue')
 const cues=[]
 let hp=1,coins=0,time=0
 const port=(x,z)=>[1420+x,2260+z]
 const game=create(T,new T.Scene(),beach,sand,{play(id){cues.push(id)}},()=>true,port,()=>new T.Group(),
   name=>{if(name==='recover'&&hp<3){hp=3;return true}},()=>coins++)
 const enemy=()=>({root:new T.Group(),pose(){}})
 const team=Array.from({length:5},(_,i)=>{
   const g=enemy();g.p=g.root.position.set(1080+i,1,2480);return g
 })
 const hut={point:()=>[1080,2480],y:1}
 game.setup(team,enemy,{houses:[hut]})
 const tick=(p,road=false)=>game.update(p,0,time+=.05,true,road,hut.inside,false)
 const p=team[0].p.clone()
 tick(p)
 assert.equal(team.filter(g=>g.root.visible).length,1)
 assert.equal(team[0].hp,1)
 assert.equal(game.current.kind,'enemy')
 team[0].hp=0;game.struck(team[0]);tick(p)
 assert.equal(game.current.kind,'club')
 events.keydown({code:'KeyE'})
 assert.equal(game.club,true)
 hut.inside=true
 for(let j=0;j<2;j++){tick(p);elements.button.onclick()}
 assert.equal(coins,3)
 events.keydown({code:'KeyH'})
 assert.equal(hp,3)
 hp=1;events.keydown({code:'KeyH'});assert.equal(hp,1)
 hut.inside=false
 for(const g of team.slice(1)){g.hp=0;game.struck(g)}
 for(const [x,d,expected] of [[1080,25,'0'],[1103,8,'4'],[1103,8,'4'],[1084,7,'5'],[1063,5,'7'],[1080,25,'15']]){
   tick(new T.Vector3(x,d*.08,2500-d))
   elements.button.onclick()
   assert.equal(storage.get('korda.rescue.1'),expected)
 }
 const progress=()=>JSON.parse(storage.get('korda.delivery.2'))
 assert.equal(progress().done,false)
 tick(p,true)
 const counts=[]
 for(let j=0;j<120&&!progress().done;j++){
   p.copy(game.current.pos);tick(p,true)
   if(game.guards.length){
     counts.push(game.guards.length)
     for(const g of game.guards){g.hp=0;game.struck(g)}
     tick(p,true);tick(p,true)
   }else if(game.current.kind==='finish')elements.button.onclick()
 }
 assert.deepEqual(counts,[2,3,4])
 assert.equal(progress().done,true)
 assert.equal(p.z,2280)
 assert.deepEqual(cues,['clubpick','chest','heal','medicine','medicine','medicine','signal','delivery'])
})
test('The guide fades, leaves a gap, returns in colour',()=>{
 const {create,storage}=load('rescue.js','createRescue')
 storage.set('korda.rescue.1','15')
 const scene=new T.Scene()
 const game=create(T,scene,beach,sand,{play(){}},()=>true,(x,z)=>[1420+x,2260+z],()=>new T.Group(),()=>{},()=>{})
 const guide=scene.getObjectByName('Тропа в Ракушки')
 const p=new T.Vector3(1080,.8,2490)
 const at=time=>{game.update(p,0,time,true,false,false,true);return guide.material.opacity}
 assert.equal(at(0),0)
 const rising=at(.4),full=at(1.3)
 assert.ok(rising>0&&rising<full)
 assert.ok(guide.count>24)
 const start=new T.Color(),end=new T.Color()
 guide.getColorAt(0,start);guide.getColorAt(guide.count-1,end)
 assert.ok(!start.equals(end))
 assert.ok(guide.instanceMatrix.array.every(Number.isFinite))
 const fading=at(4.2)
 assert.ok(fading>0&&fading<full)
 assert.equal(at(5.5),0)
 assert.equal(guide.count,0)
 assert.equal(at(8.1),full)
})

test('Beach theme continues across attacks and combat music remains available inland',async()=>{
 const started=[],ctx={state:'running',currentTime:0,
   createGain:()=>({gain:{setTargetAtTime(){}},connect:target=>target}),
   createBufferSource:()=>({connect:target=>target,start(){started.push(this.buffer)},stop(){}}),
   decodeAudioData:data=>data}
 const script=readFileSync(new URL('../../korda/score.js',import.meta.url),'utf8')
 const music=runInNewContext(script+'\nKordaScore',{
   document:{querySelector:()=>null},fetch:async url=>({ok:true,arrayBuffer:()=>url}),
   setTimeout(){},clearTimeout(){}
 })
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 music.bind(ctx,{})
 await flush()
 music.combat();await flush()
 assert.deepEqual(started,['./audio/island.mp3'])
 music.enter('canopy');await flush()
 music.combat();await flush()
 music.enter('island');await flush()
 assert.deepEqual(started.slice(1),['./audio/canopy.mp3','./audio/battle.mp3','./audio/island.mp3'])
})
