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
test('PRO+ resolves more of the air buffer and returns to PRO without another scene',()=>{
  const {draw,air,renderer}=rig()
  air.uniforms.proPlus.value=true
  draw()
  const map=air.uniforms.proAir.value
  assert.equal(map.image.width,540)
  assert.equal(renderer.pass.highQuality.value,true)
  air.uniforms.proPlus.value=false
  draw()
  assert.equal(map.image.width,405)
  assert.equal(renderer.pass.highQuality.value,false)
  assert.equal(renderer.calls,2)
})

test('PRO+ bounds and reuses the glow pyramid and resets surface lighting on downgrade',()=>{
  const {draw,air,renderer,light,original}=rig(true)
  const color=new T.Texture(),water=new T.Texture(),u=air.uniforms
  u.proPlus.value=true
  draw({color,water},3840,2160)
  const bloom=u.proBloom.value
  assert.deepEqual([bloom.image.width,bloom.image.height],[640,360])
  assert.equal(bloom.generateMipmaps,true)
  assert.equal(renderer.target,original)
  assert.equal(renderer.pass.wetSurface.value,water)
  assert.equal(u.proSun.value,light.shadow.map.texture)
  assert.equal(u.proGlowEnabled.value,true)
  assert.equal(renderer.calls,2)
  draw({color},844,390)
  assert.equal(u.proBloom.value,bloom)
  assert.equal(renderer.pass.useWetSurface.value,false)
  let freed=false
  bloom.renderTarget.addEventListener('dispose',()=>{freed=true})
  u.proPlus.value=false
  draw({color,water})
  assert.ok(freed)
  assert.equal(u.proBloom.value,null)
  assert.equal(u.proSun.value,null)
  assert.equal(u.proGlowEnabled.value,false)
  assert.equal(renderer.pass.useWetSurface.value,false)
  assert.equal(renderer.calls,5)
  assert.ok(u.airEnabled.value)
})
test('PRO+ has no stale lights in an unlit scene or after a failed frame',()=>{
  const {draw,air,renderer}=rig(),u=air.uniforms
  u.proPlus.value=true
  draw({pulses:[new T.Vector4(1,2,3,.6)]})
  assert.equal(u.proCount.value,1)
  renderer.shadowMap.enabled=false
  draw()
  assert.equal(u.proCount.value,0)
  assert.equal(u.proSunEnabled.value,false)
  assert.equal(u.proKey.value.length(),0)
  renderer.shadowMap.enabled=true
  renderer.economy=true
  draw({color:new T.Texture()})
  assert.equal(u.proGlowEnabled.value,false)
  assert.ok(u.proSunEnabled.value)
  air.fail()
  assert.equal(u.proSun.value,null)
  assert.equal(u.airEnabled.value,false)
})
