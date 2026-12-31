const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const read = name => fs.readFileSync(__dirname + '/../intro/' + name)
const textures = {}
for (const name of ['a_swing','a_walk']) {
  const png = read('art/' + name + '.png')
  textures[name] = {w:png.readUInt32BE(16), h:png.readUInt32BE(20)}
}
const scene = vm.runInNewContext(read('engine.js') + '\n' + read('layout.js') + `
  TEX = new Proxy(textures,{get:(obj,key)=>obj[key] || {w:1,h:1}})
  ;({...SCENE, SHAKES, DURATION})
`, {parent:{innerWidth:844, innerHeight:390}, textures})

test('camera stays continuous at impact cues', () => {
  assert.equal(scene.DURATION,12)
  for(const [t] of scene.SHAKES){
    const a=scene.camera(t-.00001), b=scene.camera(t+.00001)
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<.001)
  }
})
test('Sahurs clear the frame before near clipping in both directions', () => {
  let visible=0
  for(let i=0;i<720;i++){
    const t=i/60
    for(const s of scene.sprites(t,scene.camera(t))){
      if(!textures[s.tex])continue
      const extent=Math.abs(Math.cos(s.rot))*s.hw+Math.abs(Math.sin(s.rot))*s.hh
      if(s.x+extent<0||s.x-extent>1920)continue
      visible++
      assert.ok(s.dist>=2.4, s.tex+' at '+t)
    }
  }
  assert.ok(visible>300)
})
