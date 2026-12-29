const test=require('node:test')
const assert=require('node:assert/strict')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const code=require('node:fs').readFileSync(__dirname+'/../eagle.js','utf8')
function draw(mission,pinned){
  const paths=[],glows=[]
  const ctx=new Proxy({
    stroke(){paths.push(this.strokeStyle)},
    createRadialGradient(){return {addColorStop(i,c){if(!i)glows.push(c)}}}
  },{get:(t,k)=>t[k]??(()=>{})})
  const node=()=>({querySelector:node,setAttribute(){},addEventListener(){},classList:{toggle(){}},style:{setProperty(){}},getContext:()=>ctx})
  let press
  const eye=require('node:vm').runInNewContext(code+';EagleSight',{performance,
    innerWidth:800,innerHeight:400,matchMedia:()=>({matches:true}),addEventListener:(_,f)=>press=f,
    document:{createElement:node,body:{append(){}},getElementById:()=>null,querySelector:()=>null}})
  const c=new T.PerspectiveCamera(60,2,.1,100),p=new T.Vector3(),target=new T.Vector3(3,0,1)
  c.position.set(0,5,10);c.lookAt(p);c.updateMatrixWorld()
  eye.draw(c,p,null)
  press({code:'KeyF',preventDefault(){},stopImmediatePropagation(){}})
  eye.draw(c,p,{target,route:[p,target],mission,pinned,enemies:[new T.Vector3(2,0,0)],hints:[new T.Vector3(-3,0,0),new T.Vector3(-2,0,0)]})
  return {paths,glows,uniforms:eye.keepUniforms}
}
test('only mission objectives have reticles, red threats and violet objects use glows',()=>{
  const {paths,glows,uniforms}=draw(true,false)
  assert.ok(paths.includes('#d98dff'))
  assert.equal(paths.filter(c=>c==='#f8caff').length,1)
  assert.deepEqual(glows,['#d069ffa6','#d069ffa6','#ff2638be','#e593ffb0'])
  assert.equal(uniforms.highlightCount.value,3)
  assert.equal(uniforms.highlights.value[3],-1)
})
test('pins use gold, free exploration has no mission marker or purple route',()=>{
  assert.ok(draw(false,true).paths.includes('#ffda36'))
  for(const pin of [true,false]){
    const {paths}=draw(false,pin)
    assert.ok(!paths.includes('#f8caff')&&!paths.includes('#d98dff'))
    if(!pin)assert.equal(paths.length,0)
  }
})
