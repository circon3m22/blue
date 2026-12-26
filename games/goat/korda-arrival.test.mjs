import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as T from 'three'

// Exercise the actual island scripts, with no GPU or browser needed.
function load(file,fn){
 const events={},elements={},storage=new Map()
 const element=()=>({style:{},hidden:false,classList:{add(){},remove(){}},
   querySelector:id=>elements[id]??=element(),replaceChildren(){},append(){},remove(){}})
 const document={body:element(),createElement:element,getElementById:id=>elements[id]??=element()}
 const browser={document,innerWidth:390,innerHeight:844,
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
test('Signal requires all three medicine crates, supports either input and saves completion',()=>{
 const {create,storage,events,elements}=load('rescue.js','createRescue')
 const game=create(T,new T.Scene(),beach,sand,{play(){}},()=>true)
 const use=(x,d,t)=>{
   game.update(new T.Vector3(x,sand(x,2500-d),2500-d),0,t,true)
   if(t%2)events.keydown({code:'KeyE',preventDefault(){}})
   else elements.button.onclick()
 }
 const state=()=>storage.get('korda.rescue.1')
 use(1080,25,1)
 assert.equal(state(),undefined)
 use(1103,8,2);use(1103,8,3)
 assert.equal(state(),'4')
 use(1084,7,4);use(1063,5,5)
 assert.equal(state(),'7')
 use(1080,25,6)
 assert.equal(state(),'15')
})
