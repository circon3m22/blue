const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const Strata=require('../strata.js')
const source=fs.readFileSync(require.resolve('../index.html'),'utf8')
function fn(name){
  const at=source.indexOf('function '+name+'(')
  assert.ok(at>=0)
  return source.slice(at,source.indexOf('\n  }',at)+4)
}
class Index{constructor(array){this.array=array}}
test('survey, cliff, sand and distant normals use the same metre scale',()=>{
  const points=[3,0,-1,7,0,9,3,0,-1],n=Strata.normals(points,(x,z)=>3*x-2*z)
  assert.deepEqual(n.slice(0,3),n.slice(-3))
  for(let i=0;i<3;i++)assert.ok(Math.abs(n[i]-[-3,1,2][i]/Math.sqrt(14))<1e-6)
})
test('all tile resolutions and refined dunes share the exact same four boundaries',()=>{
  const size=16,w=size+1,verts=[]
  const {NT,refineSand}=vm.runInNewContext(fn('NT')+';'+fn('refineSand')+';({NT,refineSand})',{
    rs:size,Se:w,Hs:w,Ue:1,xOrigin:0,zOrigin:0,bo:Index,de:Index,Strata,Mn:(x,z)=>Math.sin(x+z),
    duneWeights:new Uint8Array(w*w).fill(255)
  })
  for(let j=0;j<w;j++)for(let i=0;i<w;i++)verts.push(i,Math.sin(i+j),j)
  let common
  for(const {array:idx} of [1,2,4,8].map(NT).concat(refineSand(0,0,verts,[]))){
    const edges=new Map()
    let area=0
    for(let i=0;i<idx.length;i+=3){
      const [a,b,c]=idx.slice(i,i+3)
      const [x,y,z]=[3*a,3*b,3*c]
      const cross=(verts[y+2]-verts[x+2])*(verts[z]-verts[x])-(verts[y]-verts[x])*(verts[z+2]-verts[x+2])
      assert.ok(cross>0)
      area+=cross*.5
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        const id=u<v?u+':'+v:v+':'+u
        edges.set(id,(edges.get(id)||0)+1)
      }
    }
    const boundary=[]
    for(const [key,n] of edges)if(n===1)boundary.push(key);else assert.equal(n,2)
    assert.ok(Math.abs(area-size*size)<.00001)
    assert.equal(boundary.length,4*size)
    common??=boundary.sort()
    assert.deepEqual(boundary.sort(),common)
  }
})
test('the sand fringe fades before the marsh and continues across the former cutoff',()=>{
  const text=source.slice(source.indexOf('const Amber='))
  const mask=vm.runInNewContext(text.slice(text.indexOf('function mask('),text.indexOf('function field('))+';mask',{
    X:3740/3,Z0:7078/3,abs:Math.abs,hypot:Math.hypot,Ed:()=>.5,fenGrid:{},fenSample:(_,x,z)=>Math.max(0,x-1130),
    je:x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  })
  const values=Array.from({length:118},(_,i)=>mask(1130+i,7078/3))
  assert.equal(values[0],0)
  assert.ok(values[29]>.25&&values[29]<.9&&values.at(-1)>.99)
  for(let i=1;i<values.length;i++)assert.ok(Math.abs(values[i]-values[i-1])<.04)
  assert.doesNotMatch(source,/bank\.x>1160\.&&bank\.x<1415/)
})
