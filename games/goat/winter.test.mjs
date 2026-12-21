import {buildSync} from 'esbuild'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const result=buildSync({stdin:{resolveDir:fileURLToPath(new URL('.',import.meta.url)),contents:`
 export * as T from 'three'
 export {SnowEngine} from '../snow/src/snow-engine'
 export {testChapterStages,testPrologueStages} from '../snow/src/snow-story'
 export {terrain,ground,U} from './winter-land'
 export {hero,life} from './winter-life'
 export {cabin} from './winter-cabin'
 export {river} from './winter-ice'
 export {drift} from './winter-powder'
 export {topCamera,frameTop,portraitScale} from './retro-camera'
 export {encounters} from './winter-encounters'
 export {avalanche} from './winter-avalanche'
 export {brook,channel} from './winter-brook'
 export {streamX,streamWidth} from '../snow/src/snow-route'
`},write:false,bundle:true,platform:'node',format:'esm'})
const {T,SnowEngine,testChapterStages,testPrologueStages,terrain,ground,U,hero,life,cabin,river,drift,topCamera,frameTop,portraitScale,encounters,avalanche,brook,channel,streamX,streamWidth}=
 await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const events={progress(){},change(){},sound(){}}
function world(engine){
 const scene=new T.Scene(),camera=topCamera()
 frameTop(camera,10,1.56)
 const land=terrain(scene,engine),actor=hero(scene,engine),house=cabin(scene,engine)
 const particles=life(scene,engine,{play(){}}),ice=river(scene,engine),powder=drift(engine)
 function frame(){
   engine.advance(.05);powder()
   const pos=actor.animate().position
   camera.position.copy(pos).add(new T.Vector3(0,9,8))
   camera.lookAt(pos);camera.updateMatrixWorld()
   land(camera,pos);house();ice(pos,camera);particles(pos,camera)
   scene.updateMatrixWorld()
   scene.traverseVisible(o=>{
     assert.ok(o.matrixWorld.elements.every(Number.isFinite))
     if(o.isInstancedMesh){
       assert.ok(o.count<=o.instanceMatrix.count)
       assert.ok(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite))
     }
   })
   assert.ok(scene.children.filter(o=>o.geometry?.type==='PlaneGeometry').length<=122)
 }
 return {scene,frame}
}
test('Every winter checkpoint builds a finite scene, including the river break',()=>{
 for(const [prefix,list] of [['intro',testPrologueStages],['chapter',testChapterStages]]){
   for(const [key] of list){
     const e=SnowEngine.forTest({},events,prefix+':'+key)
     const {frame}=world(e)
     frame()
     if(key==='crossing'){
       e.setInput(0,1)
       for(let i=0;i<60;i++)frame()
       assert.ok(e.riverRun.broken)
     }
   }
 }
})
test('Snow changes reach the rendered mesh and old sections release their geometry',()=>{
 const e=new SnowEngine({},events,true,31092)
 const {scene,frame}=world(e)
 frame()
 const tile=scene.children.find(o=>o.geometry?.type==='PlaneGeometry'&&o.position.x===144/U&&o.position.z===1296/U)
 const pos=tile.geometry.attributes.position
 const elevation=()=>pos.getY(24*49+24)
 const before=elevation()
 e.field.deposit(144,1296,29,25,9)
 frame()
 assert.ok(elevation()>before)
 assert.ok(Math.abs(elevation()-ground(e,144,1296))<.001)
 let disposed=false
 tile.geometry.addEventListener('dispose',()=>{disposed=true})
 e.player.x+=2200
 frame()
 assert.ok(disposed)
})

test('Fixed view preserves pixel scale at different depths and on resize',()=>{
 const camera=topCamera()
 for(const aspect of [.52,1.56]){
   frameTop(camera,10,aspect)
   for(const z of [-2,-32,-86]){
     const v=new T.Vector3(1,1,z).project(camera)
     assert.ok(Math.abs(v.x*aspect-.2)<1e-6&&Math.abs(v.y-.2)<1e-6)
   }
 }
})
test('Forest events vary without changing the route or starting in the river',()=>{
 const scene=new T.Scene(),e=SnowEngine.forTest({},events,'intro:approach')
 const run=encounters(scene,e,{play(){}},234),seen=new Set(),before={...e.player}
 for(let i=0;i<2400;i++){
   e.time=.1*i
   const kind=run()
   if(kind)seen.add(kind)
 }
 assert.deepEqual([...seen].sort(),['flock','powder','squall'])
 assert.deepEqual(e.player,before)
 const crossing=SnowEngine.forTest({},events,'chapter:crossing'),check=encounters(scene,crossing,{play(){}},234)
 crossing.time+=12
 assert.equal(check(),undefined)
})
test('Brook follows the physics channel, flows downhill and unloads from view',()=>{
 const scene=new T.Scene(),e=SnowEngine.forTest({},events,'intro:drift'),view=brook(scene,e,U)
 const near=new T.Vector3(streamX(1700)/U,0,1700/U),far=new T.Vector3(240,0,500)
 view(far);assert.equal(scene.children.length,0)
 view(near)
 const water=scene.children[0].children[0].geometry
 const {position,uv,wake}=water.attributes
 assert.ok(wake.array.every(Number.isFinite))
 let height=Infinity
 for(let i=0;i<position.count;i++){
   if(uv.getX(i)!==0)continue
   const y=position.getZ(i)*U,x=position.getX(i)*U,h=position.getY(i)
   assert.ok(Math.abs(x-streamX(y))<.001)
   assert.ok(h<height)
   if(streamWidth(y)>7)assert.ok(h>channel(x,y,0))
   height=h
 }
 view(far);assert.equal(scene.children[0].visible,false)
 view(near);assert.equal(scene.children.length,1)
})
test('The avalanche runs down the cliff and leaves deposited snow behind',()=>{
 const scene=new T.Scene(),camera=topCamera(),e=SnowEngine.forTest({},events,'intro:avalanche')
 const slide=avalanche(scene,e,{play(){}})
 const group=scene.children[0],front=group.children[0].geometry.attributes.position
 const start=e.field.height(3795,1176)
 let prev=Infinity
 for(let i=0;i<100;i++){
   e.advance(.05);slide(camera)
   if(e.avalancheAge<.5||e.avalancheAge>2.51)continue
   const x=front.getX(front.count-1)
   assert.ok(x<=prev&&front.array.every(Number.isFinite))
   prev=x
   for(const mesh of group.children.slice(1)){
     assert.ok(mesh.count<=mesh.instanceMatrix.count)
     assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
   }
 }
 assert.ok(prev<3751/U)
 assert.ok(!group.visible)
 assert.ok(e.field.height(3795,1176)>start)
})

test('Portrait zoom widens the view only on narrow screens',()=>{
 assert.equal(portraitScale(16/9),1)
 assert.equal(portraitScale(1),1)
 assert.equal(portraitScale(.52),1.17)
 assert.ok(portraitScale(.7)>1&&portraitScale(.7)<1.17)
})

test('Skiers lean forward and release planted poles earlier at speed',()=>{
 const contacts=[]
 for(const mode of ['approach','descent']){
   const e=SnowEngine.forTest({},events,'chapter:'+mode)
   const {avatar,animate,skiing}=hero(new T.Scene(),e)
   const s=e.skiRun,high=mode==='descent'
   animate()
   if(high)s.speed=s.vy=360
   e.setInput(high?0:1,high?.7:0)
   assert.ok(e.beginAction('run'))
   let frames=0
   for(let j=0;j<42;j++){
     e.advance(1/60);animate()
     assert.ok(avatar.body.rotation.x+avatar.dog.rotation.x>0)
     if(!s.polePlants||s.polePhase>s.driveEnd)continue
     frames++
     avatar.dog.updateMatrixWorld(true)
     skiing.poles.forEach((pole,i)=>{
       const tip=new T.Vector3(0,-1,0).applyMatrix4(pole.matrixWorld)
       const anchor=s.polePlants[1-i]
       assert.ok(Math.hypot(tip.x-anchor.x/U,tip.z-anchor.y/U)<.001)
     })
   }
   assert.ok(frames>0)
   assert.equal(s.polePlants,null)
   contacts.push(frames)
 }
 assert.ok(contacts[1]<contacts[0])
})
