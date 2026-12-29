const test=require('node:test')
const assert=require('node:assert/strict')
const {runInNewContext}=require('node:vm')
const script=require('node:fs').readFileSync(__dirname+'/../winter-wilds.js','utf8')
const Arsenal={outfit:{}}
const wild=runInNewContext(script+';WinterWilds',{Arsenal})
function trees(){
  let seed=13925
  const plants=[]
  wild.forest((kind,x,y,scale)=>plants.push({kind,x,y,scale}),
    ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),
    x=>23900+50*Math.cos(x/72),26066)
  return plants
}

test('the forest is seeded, leaves the landing and bus clear and has a continuous walking route',()=>{
  const grove=trees()
  assert.deepEqual(grove,trees())
  for(const kind of ['tree','fir','tallFir','shrub','rock','understory','grass']){
    assert.ok(grove.some(t=>t.kind===kind))
  }
  for(const {kind,x,y} of grove){
    if(['tree','fir','tallFir'].includes(kind)){
      assert.ok(y>23900+50*Math.cos(x/72)+85)
      assert.ok(y<26066-201)
      assert.ok(wild.trail(x,y)>=40)
    }
  }
  for(let y=23900;y<25966;y+=4){
    assert.ok(Math.abs(wild.path(y)-wild.path(y+4))<5)
    assert.ok(wild.trail(wild.path(y),y)<1e-6)
  }
  assert.equal(wild.path(25966),11530)
})

test('snow drag depends on depth, compaction and equipped snowshoes',()=>{
  let h=0,packed=0
  const game={player:{x:1,y:2},field:{height:()=>h,firmness:()=>packed}}
  assert.equal(wild.pace(game),1)
  h=38
  const deep=wild.pace(game)
  assert.ok(deep>0&&deep<1)
  packed=1
  assert.ok(wild.pace(game)>deep)
  packed=0
  Arsenal.outfit.feet='snow'
  assert.ok(wild.pace(game)>deep)
})

test('the player slides off an obstructed step and stays put when surrounded',()=>{
  const p={x:4,y:0}
  wild.slide(p,0,0,x=>x<3.7)
  assert.ok(p.x>0&&p.x<3.7&&p.y!==0)
  wild.slide(p,0,0,()=>false)
  assert.deepEqual(p,{x:0,y:0})
})

test('ski spill starts where the player fell and settles at the pickup point',()=>{
  const ski={position:{set(...xyz){this.xyz=xyz}},rotation:{set(){}},children:[]}
  const spill={originX:360,originY:720,x:432,y:864,angle:2,at:1}
  const pose=seconds=>wild.lostSkis(ski,spill,{seconds,fallDirection:-1},()=>3,36)
  pose(1); assert.deepEqual(ski.position.xyz,[10,3.074,20])
  pose(1.35); assert.ok(ski.position.xyz[1]>3.2)
  pose(2); assert.deepEqual(ski.position.xyz,[12,3.074,24])
})
test('the edge of a fresh or partially updated snow tile matches the coarser one',()=>{
  let notch=0
  const height=(x,z)=>Math.sin(x*.15+z*.09)+notch*Math.exp(-((z-12)**2)/20)
  function tile(x,step){
    const n=48/step,row=n+1,array=new Float32Array(row*row*3)
    const pos={getY:i=>height(x+(i%row)*step,Math.floor(i/row)*step)}
    const out={array,setXYZ:(k,...v)=>array.set(v,k*3)}
    const update=(a=0,b=n,c=0,d=n)=>wild.normals(pos,out,x,0,n,step,36,height,a,b,c,d)
    update()
    return {normal:(i,j)=>array.slice((j*row+i)*3,(j*row+i+1)*3),update}
  }
  const fine=tile(0,6),coarse=tile(48,12)
  function check(){
    for(let i=0;i<=4;i++)assert.deepEqual(fine.normal(8,2*i),coarse.normal(0,i))
    for(let i=0;i<4;i++)for(let axis=0;axis<3;axis++)
      assert.ok(Math.abs(fine.normal(8,2*i+1)[axis]-(coarse.normal(0,i)[axis]+coarse.normal(0,i+1)[axis])/2)<1e-6)
  }
  check()
  notch=.31
  fine.update(7,8,1,3)
  coarse.update(0,1,1,1)
  check()
})
