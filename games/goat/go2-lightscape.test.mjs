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

test('overhead view covers all corners across rotation, zoom and aspect ratios',()=>{
  const view=runInNewContext(source+'\nislandView')(T)
  const ray=new T.Raycaster()
  for(const aspect of [390/844,16/9,844/390,21/9,32/9]){
    for(const zoom of [1,2]){
      const w=12.5*aspect
      const camera=new T.OrthographicCamera(-w,w,12.5,-12.5,.1,180)
      camera.zoom=zoom
      camera.updateProjectionMatrix()
      camera.position.set(13,25,17)
      camera.lookAt(0,0,0)
      camera.updateMatrixWorld()
      view.update(camera)
      for(const x of [-1,1])for(const y of [-1,1])for(const h of [-10,0,10]){
        ray.setFromCamera({x,y},camera)
        const corner=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-h),new T.Vector3())
        assert.ok(Math.hypot(corner.x,corner.z)<=view.radius)
      }
    }
  }
  view.update(new T.PerspectiveCamera())
  assert.equal(view.active,false)
  assert.equal(view.radius,0)
})

test('retain offscreen trees casting shadows into the overhead frame',()=>{
  const view=runInNewContext(source+'\nislandView')(T)
  const camera=new T.OrthographicCamera(-24,24,12,-12,.1,150)
  camera.position.set(0,32,32)
  camera.lookAt(0,0,0)
  view.update(camera)
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const tree=new T.Sphere(new T.Vector3(29,4,0),4)
  assert.equal(frustum.intersectsSphere(tree),false)
  assert.equal(view.sees(frustum,tree,new T.Vector3(1,1,0)),true)
  assert.equal(view.sees(frustum,tree,new T.Vector3(-1,1,0)),false)
})

test('rain and motes scale with visible area and turn off indoors',()=>{
  const view=runInNewContext(source+'\nislandView')(T)
  const scene=new T.Scene(),p=new T.Vector3(1000,1,2200)
  const update=runInNewContext(source+'\nmakeBreeze')(T,scene,{value:0},{shared:{},region:new T.Vector4(),rain:new T.Vector4(1,0,0,0)},view)
  function counts(width){
    const camera=new T.OrthographicCamera(-width,width,12,-12,.1,150)
    camera.position.set(0,32,32)
    camera.lookAt(0,0,0)
    view.update(camera)
    update(p,true)
    return scene.children.map(mesh=>{
      assert.ok(mesh.visible)
      assert.ok(mesh.geometry.drawRange.count<=mesh.geometry.attributes.position.count)
      return mesh.geometry.drawRange.count
    })
  }
  const portrait=counts(6),wide=counts(28)
  assert.equal(wide.length,2)
  assert.ok(wide.every((count,i)=>count>portrait[i]))
  update(p,false)
  assert.ok(scene.children.every(mesh=>!mesh.visible))
})

test('sprint zoom reveals the same world-space rain, motes and snow without reseeding',()=>{
  const alpine=readFileSync(new URL('../../go2/alpine.js',import.meta.url),'utf8')
  const {islandView,makeBreeze,mountainAir}=runInNewContext(source+'\n'+alpine+'\n;({islandView,makeBreeze,mountainAir})')
  const view=islandView(T),scene=new T.Scene(),clock={value:1200}
  const camera=new T.OrthographicCamera(-16,16,7,-7,.1,150)
  const weather={shared:{},region:new T.Vector4(),rain:new T.Vector4(1,0,0,0)}
  const breeze=makeBreeze(T,scene,clock,weather,view)
  const snow=mountainAir(T,clock).flurry(scene,view)
  const p=new T.Vector3(1060,3,2260)
  let initial,rest
  for(const chase of [0,.12,.43,.98,1,.65,.3,0]){
    camera.position.copy(p).add(new T.Vector3(13,23,18))
    camera.lookAt(p)
    camera.zoom=1/(1.09+.27*chase)
    camera.updateProjectionMatrix()
    view.update(camera)
    rest??=view.area
    if(chase===1)assert.ok(view.area>rest*1.5)
    breeze(p,true)
    snow(new T.Vector3(928,112,1980))
    const fields=scene.children.map(mesh=>{
      const period=mesh.material.uniforms.particleSpan.value
      assert.ok(mesh.visible&&period.x*period.y>view.area)
      return [...period.toArray(),mesh.geometry.drawRange.count]
    })
    assert.equal(fields.length,3)
    initial??=fields
    assert.deepEqual(fields,initial)
    clock.value+=1/60
    p.x+=.1
  }
  const travel=scene.children[0].material.uniforms.travel.value
  const before=travel.clone()
  weather.rain.w=1
  breeze(p,true)
  assert.ok(travel.distanceTo(before)<.07)
})
