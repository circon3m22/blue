const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
const G=vm.runInNewContext(fs.readFileSync(__dirname+'/../grotto.js','utf8')+';Grotto')
test('an ice wave hits at most once, allows a jump, is stopped by rocks and clears on exit',()=>{
  let hp=4
  const scene=new T.Scene(),hero=new T.Vector3(4,0,0),wave=G.iceWave(T,scene)
  for(const [dodge,trace,cancel,result] of [[false,1,false,3],[true,1,false,3],[false,.7,false,3],[false,1,true,3]]){
    wave.cast(new T.Vector3())
    if(cancel)wave.cancel()
    for(let i=0;i<130;i++)wave.advance(.02,hero,()=>dodge,()=>trace,()=>hp--)
    assert.equal(hp,result);assert(!wave.active)
  }
})
test('rock shelves are bounded and non-degenerate',()=>{
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<30;i++){
    let count=0
    G.shelf((color,p,q,r)=>{
      for(const v of [p,q,r])assert(v.every(Number.isFinite)&&Math.hypot(v[0],v[2])<1.38)
      const base=new T.Vector3(...p)
      assert(a.set(...q).sub(base).cross(b.set(...r).sub(base)).lengthSq()>1e-10)
      count++
    },0,0,1.35,i)
    assert.equal(count,63)
  }
})
