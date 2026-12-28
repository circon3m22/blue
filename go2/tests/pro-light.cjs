const assert=require('node:assert/strict'),test=require('node:test')
const src=require('node:fs').readFileSync(require.resolve('../pro-light.js'),'utf8')
function load(phone,value){
  return require('node:vm').runInNewContext(src+';KordaPro',{
    localStorage:{getItem:()=>value},innerWidth:1920,innerHeight:1080,devicePixelRatio:3,
    matchMedia:q=>({matches:phone?q.includes('coarse'):q.includes('fine')})
  })
}
test('PC defaults to PRO and touch defaults to pixels, both allow all modes',()=>{
  for(const mobile of [true,false]){
    const pro=load(mobile)
    assert.equal(pro.read(),mobile?1:4)
    assert.equal(pro.labels[pro.next(3)],'PRO')
    assert.equal(pro.next(4),0)
    for(let i=0;i<5;i++)assert.equal(load(mobile,String(i)).read(),i)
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
test('PRO keeps the print grid separate from the HDR buffer at desktop and mobile sizes',()=>{
  const profile=load(false)
  for(const [w,h,step] of [[640,360,2],[1920,1080,2],[2560,1440,3],[3840,2160,5],[1080,2400,4]]){
    assert.equal(profile.cell(w,h),step)
    assert.ok(Math.round(h/step)>=Math.round(h/Math.max(2,Math.round(h/334))))
  }
})
