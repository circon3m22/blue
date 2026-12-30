const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8')
const source=read('index.html')
const builder=source.slice(source.indexOf('  const CoveArt='),source.indexOf('  function buildHamlet'))
const art=vm.runInNewContext(builder+';CoveArt',{
  ke:T.MeshLambertMaterial,De:T.DoubleSide,on:T.BoxGeometry,qn:T.CylinderGeometry,
  zn:T.IcosahedronGeometry,Ht:T.Color,Z:T.Vector3,Ve:T.Object3D,se:T.BufferGeometry,
  Wt:T.Float32BufferAttribute,re:T.Mesh,islandSurface:m=>m,skyCycle:{}
})
const exterior=vm.runInNewContext(read('keep-art.js')+';keepArt(T,art).outside()',{T,art})
test('the fortress uses bounded static geometry and tiled materials',()=>{
  let vertices=0
  assert.equal(exterior.children.length,4)
  for(const mesh of exterior.children){
    const attrs=mesh.geometry.attributes
    for(const attr of Object.values(attrs)){
      assert.equal(attr.count,attrs.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    vertices+=attrs.position.count
    if(mesh.material.map){
      assert.ok(attrs.uv)
      assert.equal(mesh.material.map.wrapS,T.RepeatWrapping)
    }
  }
  assert.ok(vertices/3<55000)
})
test('walls enclose all four sides and the raised grille leaves the drain visible',()=>{
  const walls=exterior.children[1]
  function cast(x,y,z,dx,dz,objects){
    return new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,0,dz)).intersectObjects(objects)[0]
  }
  for(const k of [-1,1]){
    assert.ok(cast(35*k,6,0,-k,0,[walls]).distance<9)
    assert.ok(cast(12,6,35*k,0,-k,[walls]).distance<13)
  }
  for(const x of [-16,-15,-14]){
    const face=cast(x,1,25,0,-1,exterior.children)
    assert.ok(face.point.z<23.65&&face.point.z>23.3)
  }
})
test('the outside walls and towers stop movement and shots independently of mission state',()=>{
  const shell=vm.runInNewContext(read('keep-art.js')+';keepPerimeter(100,200)')
  const at=(x,z)=>({x:100+x,z:200+z})
  for(const [x,z] of [[26,0],[-26,0],[0,-26],[0,23],[28,21],[-28,-23]]){
    const p=at(x,z),a=at(x*1.5,z*1.5)
    shell.push(p)
    assert.ok(Math.hypot(p.x-100,p.z-200)>Math.hypot(x,z))
    assert.ok(shell.trace(a,at(x,z))<1)
  }
  for(const p of [at(0,31),at(-12.31,24.76),at(-15,24.4)]){
    const start={...p}
    shell.push(p)
    assert.deepEqual(p,start)
    assert.equal(shell.trace(at(0,28),p),1)
  }
})
