const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
const Stone=vm.runInNewContext(fs.readFileSync(__dirname+'/../stone-light.js','utf8')+';StoneLight')
test('one packed texture, moving contact shadows and no ghosts in adjacent rooms',()=>{
  const tex=Stone.mineral(T)
  assert.equal(Stone.mineral(T),tex)
  const {data,width,height}=tex.image
  assert.equal(width*height*4,data.length)
  for(const channel of [0,1,2,3]){
    const values=new Set()
    for(let i=channel;i<data.length;i+=4)values.add(data[i])
    assert(values.size>96)
  }
  const light=Stone.keep(T),mat=new T.MeshLambertMaterial()
  light.paint(mat)
  const shader={...T.ShaderLib.lambert,uniforms:{}}
  mat.onBeforeCompile(shader)
  const o=new T.Vector3(12,1,14),p=new T.Vector3(14,1,15)
  light.update({w:16,d:16},o,p,Array(15).fill({p,hp:3}),2)
  const shadows=shader.uniforms.walkers.value
  assert.equal(shadows.length,7)
  assert.deepEqual(shadows[0].toArray(),[2,1,1])
  light.update({w:22,d:16},p,p,[],3)
  assert(shadows.slice(1).every(v=>v.z===0))
  assert(shader.fragmentShader.includes('vec3 shine'))
})
