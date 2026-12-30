const test=require('node:test')
const assert=require('node:assert/strict')
const source=require('fs').readFileSync(__dirname+'/../touch-play.js','utf8')
function setup(holdMs){
  const timers=new Set(),flush=()=>{for(const f of timers)f();timers.clear()}
  const target=()=>{
    const handlers={}
    return {addEventListener:(key,fn)=>handlers[key]=fn,setPointerCapture(){},
      fire:(key,id,x,y)=>handlers[key]({pointerId:id,clientX:x,clientY:y,pointerType:'touch',preventDefault(){},stopPropagation(){},stopImmediatePropagation(){}})}
  }
  const doc=target(),canvas=target(),sight=target(),med=target()
  const touch=require('vm').runInNewContext(source+';TouchPlay',{document:{...doc,querySelector:()=>null},matchMedia:()=>({matches:true}),
    setTimeout:fn=>{timers.add(fn);return fn},clearTimeout:fn=>timers.delete(fn),
    innerWidth:800,innerHeight:400,performance,addEventListener(){}})
  const log=[]
  touch.bind(canvas,{holdMs,enabled:()=>true,run:on=>log.push(on?'run':'stop'),jump:()=>log.push('jump'),roll:()=>log.push('roll'),pan:()=>log.push('pan')})
  touch.button(sight,()=>log.push('eye'))
  touch.button(med,()=>log.push('med'))
  return {touch,canvas,sight,med,doc,log,flush}
}
test('right thumb can hold sprint during taps, and one swipe produces only one action',()=>{
  const {canvas,sight,med,log}=setup()
  canvas.fire('pointerdown',2,640,220)
  sight.fire('pointerdown',3);sight.onclick({pointerType:'touch',detail:1})
  med.fire('pointerdown',4)
  canvas.fire('pointerup',4)
  canvas.fire('pointermove',2,650,160)
  canvas.fire('pointermove',2,650,106)
  canvas.fire('pointerup',2)
  canvas.fire('pointerdown',5,520,120)
  canvas.fire('pointermove',5,528,219)
  canvas.fire('pointercancel',5)
  assert.deepEqual(log,['run','eye','med','jump','stop','run','roll','stop'])
})
test('stick side is not claimed and camera drags do not cause a roll',()=>{
  const {canvas,log,doc}=setup()
  canvas.fire('pointerdown',1,72,200)
  canvas.fire('pointermove',1,55,10)
  canvas.fire('pointerdown',2,666,122)
  canvas.fire('pointermove',2,538,179)
  doc.fire('visibilitychange')
  assert.deepEqual(log,['run','pan','stop'])
})
test('winter hints acknowledge a completed action and do not obscure dialogue',()=>{
  const coach=setup().touch.coach(),view={stage:'drift',hint:'roll'}
  assert.match(coach({},view,''),/вниз/)
  assert.match(coach({dodgeTime:.3},view,''),/освоен/)
  assert.equal(coach({},{...view,dialogue:true},'story'),'story')
})
test('a primary tap at rest and a secondary tap while running each toggle once',()=>{
  const {sight,canvas,log}=setup()
  sight.fire('pointerdown',1)
  sight.onclick({pointerType:'touch',detail:0})
  assert.deepEqual(log,['eye'])
  canvas.fire('pointerdown',2,640,220)
  sight.fire('pointerdown',3)
  sight.onclick({pointerType:'mouse',detail:1})
  sight.fire('pointerdown',4)
  sight.onclick({detail:1})
  canvas.fire('pointerup',2)
  sight.onclick({detail:0,pointerType:''})
  assert.deepEqual(log,['eye','run','eye','eye','stop','eye'])
})
test('a short deliberate vertical flick is enough',()=>{
  const {canvas,log}=setup()
  canvas.fire('pointerdown',1,560,120)
  canvas.fire('pointermove',1,564,94)
  assert.deepEqual(log,['run','jump'])
})
test('stick releases on an interrupted drag and ignores stale fingers',()=>{
 const handlers={},out=[]
 const touch=require('vm').runInNewContext(source+';TouchPlay',{document:{querySelector:()=>null,addEventListener(){}},
  matchMedia:()=>({matches:true}),addEventListener:(k,fn)=>handlers[k]=fn})
 const node={setPointerCapture(){},contains:t=>t===node}
 touch.stick(node,()=>true,e=>out.push(e.pointerId),()=>out.push(0))
 const down=pointerId=>node.onpointerdown({pointerId,pointerType:'touch',button:0,preventDefault(){}})
 down(1);handlers.touchend({touches:[{target:node}]})
 down(2);handlers.pointerup({pointerId:1})
 handlers.touchcancel({touches:[]})
 down(3);handlers.blur()
 down(4);handlers.pointercancel({pointerId:4})
 assert.deepEqual(out,[1,0,2,0,3,0,4,0])
})
test('winter flicks, slow swipes and taps never start sprint',()=>{
 const {canvas,log,flush}=setup(145)
 canvas.fire('pointerdown',1,620,180)
 canvas.fire('pointermove',1,620,132)
 assert.deepEqual(log,['jump'])
 flush()
 canvas.fire('pointerup',1)
 canvas.fire('pointerdown',2,620,180)
 canvas.fire('pointermove',2,622,192)
 flush()
 canvas.fire('pointermove',2,622,250)
 canvas.fire('pointerup',2)
 canvas.fire('pointerdown',3,620,180)
 canvas.fire('pointerup',3)
 flush()
 assert.deepEqual(log,['jump','roll'])
})
test('winter hold survives minor drift and other buttons, and cancels cleanly',()=>{
 const {canvas,log,doc,med,flush}=setup(145)
 canvas.fire('pointerdown',1,630,180)
 doc.fire('visibilitychange')
 flush()
 canvas.fire('pointerdown',2,630,180)
 canvas.fire('pointermove',2,634,182)
 assert.deepEqual(log,[])
 flush()
 med.fire('pointerdown',3)
 canvas.fire('pointermove',2,634,251)
 canvas.fire('lostpointercapture',2)
 assert.deepEqual(log,['run','med','roll','stop'])
})
