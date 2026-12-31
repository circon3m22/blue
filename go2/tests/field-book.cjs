const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const read=name=>fs.readFileSync(__dirname+'/../'+name+'.js','utf8')
function boot(data={}){
  const localStorage={getItem:k=>data[k],setItem:(k,v)=>data[k]=v}
  const files=['field-book','arsenal','forage','fauna','jungle','bay']
  return vm.runInNewContext(files.map(read).join('\n;')+';({FieldBook,Arsenal,createForage,createFauna,RainForest,ShellBay,clubImpact})',
    {queueMicrotask,localStorage,GearKit:{sound(){}}})
}
test('discoveries survive spent inventory and include real homes, hideouts and live sightings',async()=>{
  const data={}
  const {FieldBook:b,Arsenal:a}=boot(data)
  b.journal([{i:45,name:'Дом'}],[{id:'east',label:'Штольня'}],[45],['east'])
  const p=new T.Vector3()
  b.actor({role:'hammer',hp:0,p},p)
  b.actor({role:'grenadier',hp:4,p},p)
  b.plant(25,1,'fern');b.plant(3,1,'hemp');b.survey(p)
  a.give('fire',1);a.toss(1)
  await Promise.resolve()
  const {ids}=JSON.parse(data['go2.fieldbook.1'])
  assert.deepEqual(ids.sort(),['capeeast','fire','grenadier','hemp','home45'])
  assert.equal(boot(data).Arsenal.qty('fire'),0)
})
const art=(_,label)=>Object.assign(new T.Group(),{name:label})
const floor=()=>({floor:4,waterDepth:0,id:'island'})
test('an ingredient is visible in sight, collectible once and restricted to its habitat',()=>{
  for(const [habitat,id] of [['bog','berry'],['forest','hemp']]){
    const {createForage,Arsenal}=boot(),s=new T.Scene()
    const f=createForage(T,s,art,floor,()=>true,()=>{},()=>habitat)
    const p=new T.Vector3(1100,4,2360)
    f.update(p,false,true)
    const hints=[];f.hints(hints)
    const item=s.children[0].children.find(o=>o.name===Arsenal.catalog[id][0]&&o.visible)
    assert.ok(item&&hints.includes(item.position))
    p.copy(item.position);f.update(p,true,true)
    const count=Arsenal.qty(id)
    assert.ok(count>=1)
    f.update(new T.Vector3(),true,true);f.update(p,true,true)
    assert.equal(Arsenal.qty(id),count)
  }
})
test('new wildlife moves on dry ground, hides indoors and the strike arc expires',()=>{
  const api=boot(),s=new T.Scene(),p=new T.Vector3(950,4,2520)
  const f=api.createFauna(T,s,art,floor,()=>false)
  for(let n=0;n<40;n++)f.update(p,.04,true)
  assert.ok(f.animals.length>0&&f.animals.every(a=>['iguana','coati','dartfrog'].includes(a.species)&&a.p.y>=4))
  for(const id of ['coati','dartfrog'])assert(f.animals.some(a=>a.species===id),id)
  f.update(p,.04,false);assert.equal(s.children[0].visible,false)
  const arc=api.clubImpact(T,s)
  arc.hit(p,f.animals[0]);arc.tick(.05)
  assert.equal(arc.particles.count,28)
  arc.tick(.51);assert.equal(arc.particles.visible,false)
})
test('all tropical canopy levels have finite geometry and decrease in detail',()=>{
  const {RainForest}=boot()
  for(let k=0;k<5;k++){
    let previous=Infinity
    for(let lod=0;lod<3;lod++){
      let total=0
      function draw(...args){assert.ok(args.flat().every(Number.isFinite));total++}
      RainForest.tree({bud:draw,rod:draw,tri:draw},k,9,lod)
      assert.ok(total>0&&total<previous);previous=total
    }
  }
})
