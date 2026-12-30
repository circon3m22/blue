const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const T=require('three'),water=vm.runInNewContext(fs.readFileSync(require.resolve('../water-ink.js'),'utf8')+';KordaWaterInk')

// Exercise the production recovery loop, substituting only the expensive colour/composite work.
// The native WebGL A/B separately injects two shader link failures and checks framebuffer pixels.
const src = fs.readFileSync(__dirname + '/../index.html','utf8')
function range(from,to,after=0) {
  const x = src.indexOf(from,after), y = src.indexOf(to,x+from.length)
  assert.ok(x >= 0 && y > x, 'renderer recovery fixture no longer matches the source')
  return src.slice(x,y)
}
function pipeline(mode) {
  const original={type:'test'}, scene = {items:[{material:original}],traverse(f){this.items.forEach(f)},traverseVisible(f){this.items.forEach(f)}}
  const programs = new WeakMap(), counters = {calls:0,queries:0,raw:0}; const cached={}
  const gl = {NO_ERROR:0,FRAMEBUFFER:1,FRAMEBUFFER_COMPLETE:2,isContextLost:()=>false,
    getError(){counters.queries++;return 0},checkFramebufferStatus:()=>2}
  let run
  const i = {getContext:()=>gl,getRenderTarget:()=>null,shadowMap:{enabled:true},
    properties:{get(mat){const p=programs.get(mat);return {programs:p,currentProgram:p?.get('qa')}}},info:{render:{frame:0,calls:0}},
    render(world){
      const step=++counters.calls,info=this.info.render
      info.frame++;info.calls=mode==='empty-direct'&&step>=3?0:1
      if(mode==='cached-failure'&&step>2&&step<=4&&!world.items[0].material.userData?.go2Emergency){
        programs.set(world.items[0].material,new Map([['qa',{program:cached}]]))
      } else if(step<=2&&mode!=='healthy'){
        const bad=mode==='cached-failure'&&step===2?cached:{};programs.set(world.items[0].material,new Map([['qa',{program:bad}]]))
        assert.ok(run.noteShaderError(gl,bad,'rejected test variant '+step))
        if(mode==='shadow-and-color'&&step===1)run.noteShaderError(gl,{},'renderer-owned depth rejected')
      }
    }}
  const section=range('    let h="",f="normal"','    function v(w, T, C, D)')+
    'function v(w,t,c,d){g("color",w,c);return true}\n'+range('    function M(w, T, C', '  function coastDusk(')
  run=vm.runInNewContext('(function fixture(i){let shadowsSupported=true; const air={reset(){}};const waterInk=water.create(three);'+section+')', {
    water,three:T,
    be:{MeshBasicMaterial:class{constructor(args){Object.assign(this,args)}}},
    KordaCompat:{material(){counters.raw++;return {userData:{}}}}
  })(i)
  return {next:()=>run(scene,1,{}),fault:()=>run.getFault(),reset:()=>run.resetContext(),scene,original,renderer:i,counters}
}
test('distinct shader rejections in the colour pass and its retry can recover a real screen pass',()=>{
  const t=pipeline('cascade')
  assert.equal(t.next(),'degraded');assert.equal(t.counters.calls,3)
  assert.equal(t.next(),'degraded');assert.equal(t.counters.calls,4)
})
test('a healthy frame never drains or synchronously queries GL errors',()=>{
  const t=pipeline('healthy')
  assert.equal(t.next(),'normal');assert.equal(t.counters.queries,0)
})
test('a fallback without a screen draw is not reported as a shader link failure',()=>{
  const t=pipeline('empty-direct')
  assert.equal(t.next(),'failed');assert.equal(t.fault().code,'render')
  assert.match(t.fault().detail,/no draw calls/)
})

test('cached failed MeshBasic program is retired before a real successful direct pass',()=>{
  const t=pipeline('cached-failure')
  assert.equal(t.next(),'degraded')
  assert.equal(t.counters.raw,1)
  assert.equal(t.scene.items[0].material.userData.go2Emergency,true)
  assert.ok(t.counters.calls>=4)
  t.reset()
  assert.equal(t.scene.items[0].material,t.original)
})
test('unmapped renderer-owned shadow is disabled even if a known material was also rejected',()=>{
  const t=pipeline('shadow-and-color')
  assert.equal(t.next(),'degraded')
  assert.equal(t.renderer.shadowMap.enabled,false)
})
test('context restore must not overwrite live material changes made by gameplay',()=>{
  const t=pipeline('cached-failure')
  assert.equal(t.next(),'degraded')
  const live={type:'interactive-new'}
  t.scene.items[0].material=live
  t.reset()
  assert.equal(t.scene.items[0].material,live)
})
