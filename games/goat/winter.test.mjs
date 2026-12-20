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
`},write:false,bundle:true,platform:'node',format:'esm'})
const {T,SnowEngine,testChapterStages,testPrologueStages,terrain,ground,U,hero,life,cabin,river,drift}=
 await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const events={progress(){},change(){},sound(){}}
function world(engine){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1.56,.06,160)
 const land=terrain(scene,engine),actor=hero(scene,engine),house=cabin(scene,engine)
 const particles=life(scene,engine,{play(){}}),ice=river(scene,engine),powder=drift(engine)
 function frame(){
   engine.advance(.05);powder()
   const pos=actor.animate().position
   camera.position.copy(pos).add(new T.Vector3(0,9,8))
   camera.lookAt(pos);camera.updateMatrixWorld()
   land(camera,pos);house();ice(pos);particles(pos)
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
