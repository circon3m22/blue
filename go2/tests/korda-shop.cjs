const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8')
function boot(data={}){
  const localStorage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v}
  return vm.runInNewContext(['arsenal.js','gear.js','locker.js'].map(read).join('\n;')+';({Arsenal,Locker,GearKit})',{localStorage})
}
test('KORDA purchases persist, reject duplicates and remain wearable across all three slots',()=>{
  const data={}, {Arsenal:A}=boot(data)
  assert.equal(Object.keys(A.collection).length,20)
  const slots={}
  for(const [id,[name,price,slot]] of Object.entries(A.collection)){
    assert.equal(A.catalog[id][0],name)
    assert.equal(A.buy(id,price-1),0)
    assert.equal(A.qty(id),0)
    assert.equal(A.buy(id,price),price)
    assert.equal(A.buy(id,price),0)
    A.wear(id);slots[slot]=id
    assert.equal(A.outfit[slot],id)
  }
  const {Arsenal:B}=boot(data)
  assert.equal(Object.keys(slots).length,3)
  for(const [slot,id] of Object.entries(slots))assert.equal(B.outfit[slot],id)
  for(const id of Object.keys(A.collection))assert.equal(B.qty(id),1)
})
test('each design has its own icon and mesh silhouette, with a matching pair for shoes',()=>{
  const {Arsenal:A,Locker,GearKit}=boot()
  const icons=new Set(),shapes=new Set(),parts={}
  Locker.dress('head','body',['left','right'],(parent,id,draw)=>{
    if(!A.collection[id])return
    const calls=[]
    const api=Object.fromEntries(['box','pole','bud','tri'].map(key=>[key,(color,...coords)=>{
      assert.ok(Number.isInteger(color)&&coords.flat().every(Number.isFinite),id)
      calls.push([key,...coords])
    }]))
    draw(api)
    shapes.add(JSON.stringify(calls))
    const svg=GearKit.icon(id)
    assert.doesNotMatch(svg,/undefined|NaN/)
    icons.add(svg)
    ;(parts[id]??=[]).push(parent)
  })
  assert.equal(icons.size,20);assert.equal(shapes.size,20)
  for(const id of Object.keys(A.collection)){
    const slot=A.catalog[id][4]
    assert.deepEqual(parts[id],slot==='feet'?['left','right']:[slot])
  }
})
