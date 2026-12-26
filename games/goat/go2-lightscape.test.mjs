import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as T from 'three'

const source=readFileSync(new URL('../../go2/lightscape.js',import.meta.url),'utf8')
function setup(reduced=false) {
  const elements={},clock={value:0},at={x:1080,y:2,z:2549}
  const create=runInNewContext(source+'\nislandSky',{
    matchMedia:()=>({matches:reduced}),
    document:{getElementById:id=>elements[id]={},addEventListener(){}}
  })
  const sky=create(T,clock)
  const scene={fog:new T.FogExp2()},skyLight=new T.HemisphereLight(),direct=new T.DirectionalLight()
  function frame(t,indoors=false) {
    clock.value=t
    sky.update(at,0,0,indoors)
    sky.paint(scene,skyLight,direct)
    return direct.intensity
  }
  return {at,sky,frame,scene,day:elements.daySetting.onclick,weather:elements.rainSetting.onclick}
}

test('Time changes reuse the light uniforms and cycle back to the automatic sun',()=>{
  const {frame,sky,day}=setup()
  const shared=Object.values(sky.shared).map(u=>u.value)
  frame(0)
  const start=sky.sun.clone()
  day();frame(0)
  assert.ok(sky.solar.w>.85)
  day()
  const noon=frame(0)
  day();frame(0)
  assert.ok(sky.solar.y>.85 && sky.solar.w===0)
  day()
  assert.ok(frame(0)<noon && sky.solar.z===1)
  day();frame(0)
  assert.ok(start.equals(sky.sun))
  for(let t=0;t<=1152;t++) {
    frame(t)
    assert.ok(Math.abs(sky.key.length()-1)<1e-6 && sky.key.y>.3)
  }
  Object.values(sky.shared).forEach((u,i)=>assert.equal(u.value,shared[i]))
})

test('Surface water fades after a shower, with no indoor rain or rain at the summit',()=>{
  const {sky,at,frame,weather}=setup()
  weather();weather();frame(0)
  const rain=sky.rain.x
  assert.ok(rain>0 && sky.rain.y===rain)
  weather();weather();weather();frame(.2)
  assert.ok(sky.rain.x===0 && sky.rain.y>0 && sky.rain.y<rain)
  weather();frame(.4,true)
  assert.equal(sky.rain.x,0)
  at.z=1964;at.y=132;frame(.6)
  assert.equal(sky.rain.x,0)
  assert.equal(sky.region.w,1)
  assert.ok(sky.rain.w>0)
})

test('Reduced motion removes lightning even at peak storm intensity',()=>{
  for(const reduced of [true,false]){
    const {sky,frame,weather}=setup(reduced)
    weather();weather();weather()
    frame(12.301)
    assert.equal(sky.rain.x,1)
    assert.equal(sky.rain.z===0,reduced)
  }
})
