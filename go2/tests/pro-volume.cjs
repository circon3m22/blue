const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
function rig(ortho=false){
  const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8')
  const {ProVolume,KordaPro}=vm.runInNewContext(read('pro-light.js')+';'+read('pro-volume.js')+
    ';({ProVolume,KordaPro})',{matchMedia:()=>({matches:false})})
  const scene=new T.Scene(),light=new T.DirectionalLight(0xffeda1,2.4)
  light.position.set(1420,38,2150);light.target.position.set(1410,18,2163)
  light.castShadow=true;light.shadow.map=new T.WebGLRenderTarget(1,1)
  scene.add(light,light.target);scene.updateMatrixWorld()
  light.shadow.updateMatrices(light)
  const camera=ortho?new T.OrthographicCamera(-12,12,6,-6,.05,1100):new T.PerspectiveCamera(42,2,.05,1100)
  camera.position.set(1410,46,2171);camera.lookAt(light.target.position);camera.updateMatrixWorld()
  const original=new T.WebGLRenderTarget(4,4),depth=new T.DepthTexture(810,406)
  const renderer={
    shadowMap:{enabled:true},target:original,calls:0,
    getRenderTarget(){return this.target},setRenderTarget(value){this.target=value},
    render(stage){
      this.calls++
      assert.equal(stage.children.length,1)
      this.pass=stage.children[0].material.uniforms
    }
  }
  const air=ProVolume.create(T)
  const draw=(options,w=810,h=406)=>air.draw(renderer,scene,camera,depth,w,h,options)
  return {renderer,air,draw,depth,light,scene,camera,original,KordaPro}
}

test('overhead and perspective beams project the same world point into the actual shadow map',()=>{
  for(const ortho of [false,true]){
    const {draw,air,light,renderer,camera,original,depth}=rig(ortho)
    draw()
    assert.equal(renderer.target,original)
    const f=renderer.pass,u=air.uniforms
    assert(u.airEnabled.value)
    assert.equal(f.surface.value,depth)
    assert.equal(f.sunMap.value,light.shadow.map.texture)
    assert.equal(f.orthographic.value,ortho)
    assert.deepEqual(u.proClip.value,camera.projectionMatrix)
    const rock=new T.Vector3(1407,20.2,2164)
    const p=rock.clone().applyMatrix4(camera.matrixWorldInverse)
    const hit=p.clone().applyMatrix4(f.shadowFromView.value)
    assert(hit.distanceTo(rock.clone().applyMatrix4(light.shadow.matrix))<1e-8)
    const normal=f.altitude.value
    assert(Math.abs(normal.dot(new T.Vector4(p.x,p.y,p.z,1))-2.2)<1e-6)
    const bright=f.radiance.value.length()
    draw({clouds:1})
    assert(f.radiance.value.length()<bright*.5)
  }
})
test('PRO reuses its half-size target and removes it when leaving PRO',()=>{
  const {draw,renderer,air,original}=rig()
  draw()
  const target=air.uniforms.proAir.value
  assert.deepEqual([target.image.width,target.image.height],[405,203])
  draw({},835,413)
  assert.equal(air.uniforms.proAir.value,target)
  assert.deepEqual([target.image.width,target.image.height],[418,207])
  renderer.render=()=>{throw new Error('test interrupted render')}
  assert.throws(()=>draw(),/interrupted/)
  assert.equal(renderer.target,original)
  air.disable()
  assert.equal(air.uniforms.proAir.value,null)
  assert.equal(air.uniforms.airEnabled.value,false)
})
test('emissive objects use camera coordinates and clear when changing scenes or losing shadows',()=>{
  const {draw,renderer,air,camera,scene}=rig()
  renderer.shadowMap.enabled=false
  draw()
  assert.equal(renderer.calls,0)
  assert.equal(air.uniforms.airEnabled.value,false)
  const lamp=new T.PointLight(0xffcc88,13),root=new T.Group()
  root.position.set(1400,12,2160);lamp.position.set(10,9,3)
  scene.add(root);root.add(lamp)
  draw({indoor:true,sources:[lamp],pulses:[new T.Vector4(1411,20,2160,.21)]})
  assert.equal(renderer.pass.bulbCount.value,2)
  assert.equal(renderer.pass.beamLength.value,0)
  const q=renderer.pass.bulbs.value[1]
  assert(new T.Vector3(q.x,q.y,q.z).distanceTo(
    new T.Vector3(1410,21,2163).applyMatrix4(camera.matrixWorldInverse))<1e-8)
  draw()
  assert.equal(air.uniforms.airEnabled.value,false)
  renderer.shadowMap.enabled=true
  draw()
  assert.equal(renderer.pass.bulbCount.value,0)
  air.fail()
  draw()
  assert.equal(air.uniforms.airEnabled.value,false)
  air.reset()
  draw()
  assert(air.uniforms.airEnabled.value)
})
test('PRO diffuses HDR highlights at two scales and releases both on switching back',()=>{
  const {draw,air,renderer,original,light}=rig()
  const color=new T.Texture(),u=air.uniforms
  draw({color})
  assert.equal(renderer.calls,3)
  assert.equal(renderer.target,original)
  assert.equal(u.proSun.value,light.shadow.map.texture)
  assert.deepEqual(u.sunFromView.value,renderer.pass.shadowFromView.value)
  assert(u.bloomEnabled.value)
  const near=u.proBloom.value,wide=u.proHalo.value
  assert.deepEqual([near.image.width,near.image.height,wide.image.width,wide.image.height],[203,102,68,34])
  const strength=u.sunStrength.value
  draw({color,clouds:.9},840,420)
  assert(u.sunStrength.value<strength)
  assert.equal(u.proBloom.value,near)
  assert.equal(u.proHalo.value,wide)
  assert.deepEqual([near.image.width,wide.image.height],[210,35])
  renderer.shadowMap.enabled=false
  draw({color,indoor:true})
  assert(u.bloomEnabled.value&&u.proIndoor.value)
  assert.equal(u.sunStrength.value,0)
  assert.equal(u.proSun.value,null)
  air.disable()
  assert(!u.bloomEnabled.value)
  assert.equal(u.proBloom.value,null)
  assert.equal(u.proHalo.value,null)
})
test('failed diffusion restores the target and leaves no previous-frame glow',()=>{
  const {draw,renderer,air,original}=rig()
  const color=new T.Texture()
  draw({color})
  renderer.render=()=>{throw new Error('device lost')}
  assert.throws(()=>draw({color}),/device lost/)
  assert.equal(renderer.target,original)
  assert(!air.uniforms.bloomEnabled.value)
})
