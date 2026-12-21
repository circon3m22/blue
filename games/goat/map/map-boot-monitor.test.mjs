import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const shell=readFileSync(new URL('./shell.html',import.meta.url),'utf8')
const source=shell.match(/<script id="goatBootMonitor">([\s\S]*?)<\/script>/)?.[1]
assert.ok(source)

function monitor(){
 let reloads=0
 const el=()=>{const v=new EventTarget();v.dataset={};v.hidden=false;return v}
 const ids={}
 const document=Object.assign(el(),{hidden:false,getElementById:id=>ids[id]??=el(),querySelector:()=>canvas})
 const window=el(),canvas=el(),timers=new Map()
 let seq=0
 const setTimeout=fn=>{timers.set(++seq,fn);return seq},clearTimeout=id=>timers.delete(id)
 const fireTimers=()=>{for(const [id,fn] of [...timers]){timers.delete(id);fn()}}
 window.location={href:'/games/goat/map/#beach',reload(){reloads++}}
 const error=message=>{
  const e=new Event('error');Object.assign(e,{message,error:new Error(message)});window.dispatchEvent(e)
 }
 runInNewContext(source,{window,document,setTimeout,clearTimeout})
 return {window,canvas,document,timers,fireTimers,boot:window.goatBoot,ids,error,get reloads(){return reloads}}
}

test('creation failure has a visible explicit diagnostic and does not change reload URL',()=>{
 const m=monitor()
 m.boot.stage('webgl');m.error('Error creating WebGL context.')
 assert.equal(m.ids.goatBoot.hidden,false)
 assert.equal(m.ids.goatBoot.dataset.state,'error')
 assert.equal(m.ids.goatBootTitle.textContent,'Не удалось запустить WebGL 2')
 assert.equal(m.ids.goatBootDetail.textContent,'GOAT-WEBGL2 · Error creating WebGL context.')
 assert.equal(m.ids.goatBootReload.hidden,false)
 m.boot.frame(9,false);assert.equal(m.ids.goatBoot.hidden,false)
 m.ids.goatBootReload.dispatchEvent(new Event('click'))
 assert.equal(m.reloads,1);assert.equal(m.window.location.href,'/games/goat/map/#beach')
})
test('pre-boot, scene, first frame and shader errors are distinguishable and sticky',()=>{
 for(const [phase,want] of [['script','до запуска'],['scene','до первого кадра'],['frame','первого кадра'],['shader','графическую программу']]){
  const m=monitor();m.boot.stage(phase)
  if(phase==='shader')m.boot.fail('shader','link '+('x'.repeat(700)));else m.error('startup')
  assert.match(m.ids.goatBootHint.textContent,new RegExp(want))
  assert.ok(m.ids.goatBootDetail.textContent.length<=320)
  m.boot.frame(14,false)
  assert.equal(m.ids.goatBoot.hidden,false)
 }
})
test('healthy real draws and actual context restoration are required before hiding',()=>{
 const m=monitor()
 m.boot.watchCanvas(m.canvas)
 assert.equal(m.boot.needsFrame,true)
 m.boot.frame(0,false);m.boot.frame(NaN,false);m.boot.frame(4,true)
 assert.equal(m.ids.goatBoot.hidden,false)
 m.boot.frame(4,false)
 assert.equal(m.ids.goatBoot.hidden,true)
 assert.equal(m.ids.goatBoot.dataset.state,'ready')
 m.error('unrelated runtime')
 assert.equal(m.ids.goatBoot.hidden,true)
 const lost=new Event('webglcontextlost',{cancelable:true})
 m.canvas.dispatchEvent(lost)
 assert.ok(lost.defaultPrevented)
 assert.equal(m.ids.goatBoot.dataset.state,'lost')
 m.boot.frame(5,false);assert.equal(m.ids.goatBoot.hidden,false)
 m.canvas.dispatchEvent(new Event('webglcontextrestored'))
 assert.equal(m.ids.goatBoot.dataset.state,'loading')
 m.boot.frame(0,false);assert.equal(m.ids.goatBoot.hidden,false)
 m.boot.frame(6,false);assert.equal(m.ids.goatBoot.hidden,true)
})

test('watchdog only waits while visible and a late first draw may still recover',()=>{
 const m=monitor()
 assert.equal(m.timers.size,1)
 m.document.hidden=true;m.document.dispatchEvent(new Event('visibilitychange'))
 assert.equal(m.timers.size,0)
 m.fireTimers();assert.notEqual(m.ids.goatBoot.dataset.state,'timeout')
 m.document.hidden=false;m.document.dispatchEvent(new Event('visibilitychange'))
 assert.equal(m.timers.size,1)
 m.fireTimers();assert.equal(m.ids.goatBoot.dataset.state,'timeout')
 assert.equal(m.ids.goatBootReload.hidden,false)
 m.boot.frame(3,false);assert.equal(m.ids.goatBoot.dataset.state,'ready')
})


test('failed/retired canvas events cannot affect startup or restore on another canvas',()=>{
 const m=monitor(),event=()=>new Event('webglcontextlost',{cancelable:true})
 const original=m.canvas,fresh=new EventTarget()
 assert.equal(original.dispatchEvent(event()),true)
 m.boot.watchCanvas(original);m.boot.watchCanvas(fresh);m.boot.watchCanvas(fresh)
 assert.equal(original.dispatchEvent(event()),true)
 original.dispatchEvent(new Event('webglcontextrestored'))
 assert.equal(m.ids.goatBoot.dataset.state,undefined)
 m.boot.frame(9,false);assert.equal(m.ids.goatBoot.hidden,true)
 assert.equal(fresh.dispatchEvent(event()),false);assert.equal(m.ids.goatBoot.dataset.state,'lost')
 original.dispatchEvent(new Event('webglcontextrestored'));assert.equal(m.ids.goatBoot.dataset.state,'lost')
 fresh.dispatchEvent(new Event('webglcontextrestored'));assert.equal(m.ids.goatBoot.dataset.state,'loading')
 m.boot.frame(5,false);assert.equal(m.ids.goatBoot.hidden,true)
})


test('specific beach shader failure can report after an earlier healthy overview',()=>{
 const m=monitor()
 m.boot.frame(5,false);assert.equal(m.ids.goatBoot.hidden,true)
 m.boot.fail('shader','unrelated late callback');assert.equal(m.ids.goatBoot.hidden,true)
 m.boot.failAfterFrame('failed draw after an earlier valid map frame')
 assert.equal(m.ids.goatBoot.hidden,false)
 assert.equal(m.ids.goatBoot.dataset.state,'error')
 assert.match(m.ids.goatBootDetail.textContent,/^GOAT-SHADER/)
 m.boot.frame(7,false);assert.equal(m.ids.goatBoot.hidden,false)
})
