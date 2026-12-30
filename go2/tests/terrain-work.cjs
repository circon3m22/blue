const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),T=require('three'),crypto=require('node:crypto')
const html=fs.readFileSync(__dirname+'/../index.html','utf8')
function getSurvey(){
  const start=html.indexOf('function survey(curves=null,collect=false)'),end=html.indexOf('\nconst rs=64,Se=',start)
  assert.ok(start>=0&&end>start)
  return html.slice(start,end)
}
const hash=a=>crypto.createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex')
test('terrain survey worker uses precisely native Three spline points and deterministic typed arrays',()=>{
  const text=getSurvey(),generate=vm.runInNewContext(text+';survey',{Io:T.CatmullRomCurve3,Z:T.Vector3})
  const local=generate(),points=generate(null,true)
  const pure=vm.runInNewContext(text+';survey') // no Three, DOM or shared main-thread globals
  const remote=pure(structuredClone(points))
  const original={
    relief:"dc12044e8b26ce3fb2470931ad1c6b100dd3e08d5a83dc2b48ca02b839df4000",
    pixels:"d5c0375c8999b364cddb614d2d41c95094a3b0810643c9b5aa3e63118b0eb74a",
    hr:"afd039d299bfa38e908dbdb0e61b2b456d6287c04f9605ad67f465339db55da3",
    jn:"526ec62cac6c601c1803e13a0f5ce4789f18a917032eccc86021a27919b28813",
    pu:"91a8ce093c589eb27251380ad9f716bd3ae26086bf4726fa234f0206989328a8",
    Di:"1cabf959ecf0fa9357dfff55447a5cb9e0ee54e81837cbfbfe04c710fc8c0034",
    creek:"e56f2c2a326362b61e4b4f3b371ffa37abb936339a2a5ed7e30bccf759f13e90"
  }
  for(const key of Object.keys(original))assert.equal(hash(remote[key]),original[key],key+' changed from original 2fe2e48 terrain')
  assert.deepEqual(Object.keys(remote),Object.keys(local))
  for(const key of Object.keys(local)){
    assert.equal(local[key].byteLength,remote[key].byteLength,key)
    assert.equal(hash(local[key]),hash(remote[key]),key)
  }
})
test('terrain preparation checkpoints are actual task yields and not Promise microtasks only',async()=>{
  let t=1,turns=0
  const Work=vm.runInNewContext(fs.readFileSync(__dirname+'/../terrain-work.js','utf8')+';TerrainWork',{
    performance:{now:()=>t},
    scheduler:{yield:()=>{turns++;return Promise.resolve()}}
  })
  assert.equal(Work.checkpoint(),null);t=9;assert.equal(Work.checkpoint(),null)
  t=40;await Work.checkpoint();assert.equal(turns,1)
  await Work.checkpoint(true);assert.equal(turns,2)
})
