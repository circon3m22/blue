const assert=require('node:assert/strict'),test=require('node:test')
const src=require('node:fs').readFileSync(require.resolve('../pro-light.js'),'utf8')
function load(phone,value){
  return require('node:vm').runInNewContext(src+';KordaPro',{
    localStorage:{getItem:()=>value},innerWidth:1920,innerHeight:1080,devicePixelRatio:3,
    matchMedia:q=>({matches:phone?q.includes('coarse'):q.includes('fine')})
  })
}
test('MEDIUM, PRO and PRO+ cycle and migrate old settings on desktop and touch',()=>{
  for(const mobile of [true,false]){
    const pro=load(mobile)
    assert.equal(pro.read(),mobile?1:4)
    assert.deepEqual(Object.values(pro.labels),['MEDIUM','PRO','PRO+'])
    assert.equal(pro.next(1),4)
    assert.equal(pro.next(4),5)
    assert.equal(pro.next(5),1)
    for(const key of ['go2-south-graphics','go2-flight-graphics']){
      assert.equal(load(mobile,'5').read(key),5)
      for(let i=0;i<5;i++)assert.equal(load(mobile,String(i)).read(key),i>=3?4:1)
      assert.equal(load(mobile,'invalid').read(key),mobile?1:4)
    }
    assert.ok(pro.scale({capabilities:{maxTextureSize:8192}})**2*1920*1080<=(mobile?2560001:8388609))
  }
})
test('open sunlight uses a short shadow disk and tall penumbrae keep the full kernel',()=>{
  const penumbra=src.slice(src.indexOf('const penumbra'),src.indexOf('const surfaces'))
  assert.match(penumbra,/int samples=count==0\.\?8:shadowRadius>14\.\?/)
  assert.match(penumbra,/for\(int k=0;k<samples;k\+\+\)/)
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
test('MEDIUM and PRO share the print grid independently of device density',()=>{
  for(const mobile of [false,true]){
    const profile=load(mobile)
    for(const [w,h,step,winter] of [[844,390,1,1],[1280,720,2,2],[1920,1080,3,3],[2560,1440,4,4],[3840,2160,6,6]]){
      assert.equal(profile.cell(w,h),step)
      assert.equal(profile.cell(w,h,true),winter)
    }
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
test('MEDIUM bounds scene pixels across the former 500px step',()=>{
 const {medium}=load(true)
 const cost=(w,h)=>Math.round(w*.9/medium(w,h))*Math.round(h*.9/medium(w,h))
 assert.equal(cost(844,390),760*351)
 for(const w of [844,1520,4096])for(let h=499;h<=502;h++){
   assert.ok(Math.abs(cost(w,h)/cost(w,h-1)-1)<.025)
   assert.ok(cost(w,h)<840000)
 }
 assert.ok(cost(390,844)<=cost(844,390))
})
test('MEDIUM shader excludes the PRO routines at compile time, PRO source stays byte-exact',()=>{
  const context=require('node:vm').runInNewContext(src+';({KordaPro,KordaCompat})',{
    localStorage:{getItem:()=>null},innerWidth:844,innerHeight:390,devicePixelRatio:3,
    matchMedia:q=>({matches:q.includes('coarse')})
  })
  const {KordaPro:profile,KordaCompat:compat}=context
  const prefix='uniform sampler2D img;vec2 v;\n',suffix='\nvoid main(){}'
  const full=prefix+profile.shader+suffix
  let updates=0
  const material={fragmentShader:full,set needsUpdate(v){updates+=Number(v)}}
  compat.specialize(material,false)
  const medium=material.fragmentShader
  assert.ok(medium.includes('vec3 kordaGrade'))
  assert.ok(medium.includes('const bool proMode=false'))
  assert.ok(medium.includes('const bool airEnabled=false'))
  assert.ok(medium.includes('uniform bool photoPrint;'))
  for(const name of ['proSun','proAir','proBloom','proHalo','projectionView','reflectedScene','inScattering'])assert.ok(!medium.includes(name),name)
  assert.ok(medium.length<full.length*.28)
  compat.specialize(material,false);assert.equal(updates,1)
  compat.specialize(material,true);assert.equal(material.fragmentShader,full);assert.equal(updates,2)
  compat.specialize(material,false);assert.equal(material.fragmentShader,medium);assert.equal(updates,3)
})

test('desktop gameplay PRO print grid has no coarse CSS resize cliffs and leaves mobile/photo grid intact',()=>{
  const desktop=load(false),touch=load(true)
  assert.equal(desktop.gameplayCell(1920,1080),1.5)
  assert.deepEqual([Math.round(1920*.9/desktop.gameplayCell(1920,1080)),Math.round(1080*.9/desktop.gameplayCell(1920,1080))],[1152,648])
  assert.equal(desktop.cell(1920,1080),3) // free camera/photo remain on original grid
  for(const [w,h] of [[844,390],[932,430],[1024,768],[640,500],[640,501]])
    for(const winter of [true,false])assert.equal(touch.gameplayCell(w,h,winter),touch.cell(w,h,winter))
  for(let h=334;h<2160;h++){
    let a=desktop.gameplayCell(1920,h),b=desktop.gameplayCell(1920,h+1)
    assert.ok(b/a<1.005)
  }
})
test('PRO+ raises sampling only within budget and restores the normal shadow filter',()=>{
  const profile=load(false),renderer={capabilities:{maxTextureSize:8192}}
  assert.equal(profile.supersample(renderer,1920,1080,true),2)
  assert.equal(profile.supersample(renderer,3840,2160,true),1)
  renderer.economy=true
  assert.equal(profile.supersample(renderer,1920,1080,true),1)
  const shadow={mapSize:{x:4096},radius:2}
  profile.shadow(renderer,{shadow},true,2048,true)
  assert.equal(shadow.radius,16)
  profile.shadow(renderer,{shadow},true,2048,false)
  assert.equal(shadow.radius,12)
})
