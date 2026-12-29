const assert=require('node:assert/strict'),test=require('node:test')
const src=require('node:fs').readFileSync(require.resolve('../pro-light.js'),'utf8')
function load(phone,value){
  return require('node:vm').runInNewContext(src+';KordaPro',{
    localStorage:{getItem:()=>value},innerWidth:1920,innerHeight:1080,devicePixelRatio:3,
    matchMedia:q=>({matches:phone?q.includes('coarse'):q.includes('fine')})
  })
}
test('MEDIUM and PRO cycle and migrate old settings on desktop and touch',()=>{
  for(const mobile of [true,false]){
    const pro=load(mobile)
    assert.equal(pro.read(),mobile?1:4)
    assert.deepEqual(Object.values(pro.labels),['MEDIUM','PRO'])
    assert.equal(pro.next(1),4)
    assert.equal(pro.next(4),1)
    for(const key of ['go2-south-graphics','go2-flight-graphics']){
      for(let i=0;i<5;i++)assert.equal(load(mobile,String(i)).read(key),i>=3?4:1)
      assert.equal(load(mobile,'invalid').read(key),mobile?1:4)
    }
    assert.ok(pro.scale({capabilities:{maxTextureSize:8192}})**2*1920*1080<=(mobile?2560001:8388609))
  }
})
test('PRO replaces shadow targets once and restores the original profile',()=>{
  const pro=load(false),renderer={capabilities:{maxTextureSize:8192}}
  let disposals=0
  const map={dispose(){disposals++}}
  const shadow={map,mapSize:{x:3072,setScalar(x){this.x=x}},radius:1.86}
  pro.shadow(renderer,{shadow},true)
  assert.equal(shadow.mapSize.x,4096)
  shadow.map=map
  pro.shadow(renderer,{shadow},true)
  assert.equal(disposals,1)
  pro.shadow(renderer,{shadow},false)
  assert.equal(disposals,2)
  assert.equal(shadow.mapSize.x,3072)
  assert.equal(shadow.radius,1.86)
})
test('PRO resolves every output pixel except for the explicit photo filter',()=>{
  const profile=load(false)
  for(const [w,h,step] of [[640,360,2],[1920,1080,2],[2560,1440,3],[3840,2160,5],[1080,2400,4]]){
    assert.equal(profile.cell(w,h),1)
    assert.equal(profile.cell(w,h,true),step)
    assert.ok(Math.round(h/step)>=Math.round(h/Math.max(2,Math.round(h/334))))
  }
})
test('PRO supersampling respects both the GPU dimension and the scene allocation limit',()=>{
  const renderer={capabilities:{maxTextureSize:8192}}
  for(const mobile of [false,true]){
    const pro=load(mobile)
    assert.equal(pro.supersample(renderer,844,390),2)
    assert.equal(pro.supersample(renderer,1920,1080),1)
    assert.equal(pro.supersample(renderer,1280,720),mobile?1:2)
    assert.equal(pro.supersample({capabilities:{maxTextureSize:1024}},835,413),1)
  }
})
test('wet surfaces only write reflectivity in the PRO colour pass',()=>{
  const pro=load(false)
  const shader={uniforms:{},fragmentShader:'void main(){\n#include <opaque_fragment>\n}'}
  pro.coating(shader,'wet*ice')
  assert.equal(shader.uniforms.proSurfaces.value,false)
  pro.surfaces.value=true
  assert.equal(shader.uniforms.proSurfaces.value,true)
  assert.match(shader.fragmentShader,/#include <opaque_fragment>\s+if\(proSurfaces\)gl_FragColor.a=1.-clamp\(wet\*ice/)
})
