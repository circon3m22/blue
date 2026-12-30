const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const page=name=>fs.readFileSync(__dirname+'/../'+name+'.html','utf8')
function snippet(name,start,end){
  const text=page(name),a=text.indexOf(start),b=text.indexOf(end,a)
  assert.ok(a>=0&&b>a,`${name}: missing production hero profile`)
  return text.slice(a,b)+';({desktopHero,heroFine})'
}
test('island desktop MEDIUM alone doubles actor samples, with a bounded target',()=>{
  const plan=snippet('index','const desktopHero=T===1','l.uniforms.desktopHero.value')
  const run=(opts={})=>vm.runInNewContext(plan,{T:1,classic:false,KordaPro:{desktop:true},C:{gameplayView:true,photo:false},stillProbe:null,heroEnabled:true,U:576,L:324,i:{capabilities:{maxTextureSize:8192}},...opts})
  assert.equal(run().heroFine,true)
  for(const opt of [{classic:true},{T:4},{T:0},{KordaPro:{desktop:false}},{C:{gameplayView:false}},{C:{gameplayView:true,photo:true}},{stillProbe:{}},]){
    assert.equal(run(opt).desktopHero,false)
    assert.equal(run(opt).heroFine,false)
  }
  assert.equal(run({heroEnabled:false}).heroFine,false)
  assert.equal(run({U:1800,L:900}).heroFine,false)
  assert.equal(run({i:{capabilities:{maxTextureSize:1024}}}).heroFine,false)
})
test('winter desktop MEDIUM only applies during interactive walking, not cinematic or photo',()=>{
  const plan=snippet('winter','const desktopHero=l===1','a.uniforms.desktopHero.value')
  const run=(opts={})=>vm.runInNewContext(plan,{l:1,classic:false,KordaPro:{desktop:true},h:{gameplayHero:true,photo:false},print:false,still:false,sceneWidth:576,sceneHeight:324,s:{capabilities:{maxTextureSize:8192}},...opts})
  assert.equal(run().heroFine,true)
  for(const opt of [{classic:true},{l:4},{KordaPro:{desktop:false}},{h:{gameplayHero:false}},{h:{gameplayHero:true,photo:true}},{print:true},{still:true}]){
    assert.equal(run(opt).desktopHero,false)
    assert.equal(run(opt).heroFine,false)
  }
})
test('new sampler is compile-time guarded and actor residual rejects partial/occluded cells',()=>{
  for(const name of ['index','winter']){
    const text=page(name)
    assert.match(text,/#ifdef GO2_DESKTOP_MEDIUM_HERO\s+uniform highp sampler2D heroColor;\s+uniform bool heroFine;\s+#endif/)
    assert.match(text,/if\(max\(max\(a,b\),max\(c,d\)\)>=1\.\)return smoothColor;/)
    assert.match(text,/linearDepth\(hd\)>z\+\.027\)return base;/)
    assert.match(text,/if\(character\)v=fine; \/\/ Keep the original spatial depth\/outline\/ink arithmetic/)
    assert.match(text,/vec3 detail=clamp\(texelFetch\(heroColor,p,0\)\.rgb-mean,vec3\(-\.25\),vec3\(\.25\)\)/)
  }
})
test('Zhivchik only binds to Knopik, while enemy batches retain normal character lighting',()=>{
  const text=page('index')
  const be=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
  const source=text.slice(text.indexOf('Fy = new gs('),text.indexOf('var WT = new Re('))
  const batch=text.slice(text.indexOf('function tc(i)'),text.indexOf('function U2('))
  const {Fy,vitality,tc}=vm.runInNewContext('const '+source+batch+';({Fy,vitality,tc})',{
    be,gs:be.MeshStandardMaterial,re:be.Mesh,de:be.BufferAttribute,zi:parts=>parts[0]
  })
  const enemy=new be.Group()
  enemy.add(new be.Mesh(new be.BoxGeometry(),new be.MeshStandardMaterial()))
  tc(enemy)
  const material=enemy.children[0].material
  const compile=mat=>{
    const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'}
    mat.onBeforeCompile(shader)
    return shader
  }
  assert.notEqual(material,Fy)
  assert.notEqual(material.customProgramCacheKey(),Fy.customProgramCacheKey())
  const player=compile(Fy),opponent=compile(material)
  vitality.value.set(18,1)
  assert.equal(player.uniforms.vitality.value.x,18)
  assert.equal(opponent.uniforms.vitality,undefined)
  assert.match(opponent.fragmentShader,/furEdge/)
  assert.doesNotMatch(opponent.fragmentShader,/vitality|coatHeight/)
})
