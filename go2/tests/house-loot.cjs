const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const root=__dirname+'/../'
const read=name=>fs.readFileSync(root+name,'utf8')
function boot(){
  const data={}
  const localStorage={getItem:k=>data[k],setItem:(k,v)=>data[k]=v}
  return vm.runInNewContext(read('arsenal.js')+';'+read('house-loot.js')+';({Arsenal,HouseLoot})',{localStorage})
}
test('all 73 actual residential IDs have one deterministic, affordable reward',()=>{
  const {Arsenal:A,HouseLoot:H}=boot(),seen=new Set(),sum={}
  let chests=0,coins=0
  for(const [kind,rows] of Object.entries(H.table)){
    let n=0
    for(let i=0;i<rows.length;i++){
      const spot=H.reward(kind,i)
      if(!spot){assert.equal(kind,'port');assert.ok([22,23,24].includes(i));continue}
      n++;assert.equal(spot.id,H.key(kind,i))
      assert.ok(!seen.has(spot.id));seen.add(spot.id)
      assert.equal(JSON.stringify(spot),JSON.stringify(H.reward(kind,i)))
      if(spot.type==='chest')chests++
      if(spot.prize){coins++;assert.equal(spot.prize,'Дублон')}
      assert.ok(spot.prize||Object.keys(spot.items).length)
      for(const [id,count] of Object.entries(spot.items)){
        assert.ok(A.catalog[id],id);assert.ok(count>0&&Number.isInteger(count))
        assert.ok(!A.guns.includes(id)&&!A.catalog[id][4],'no late-tier weapon/armor gifts')
        sum[id]=(sum[id]||0)+count
      }
    }
    assert.equal(n,{port:46,cove:7,cedar:10,forest:3,beach:7}[kind])
  }
  assert.equal(seen.size,73)
  assert.equal(chests,11)
  assert.equal(coins,13)
  assert.deepEqual(sum,{apple:26,hemp:24,berry:21,ammo:90,smoke:7,fire:1,frag:1})
})
test('house locator excludes roof, upper floor, porch and sealed ruins',()=>{
  const {HouseLoot:H}=boot()
  const h={i:4,r:4,l:3,x:0,z:0,base:2,level:0,multi:true}
  const Harbour={room:h,town:(_,x,z)=>[x,z],local:(_,x,z)=>[x,z]}
  const Fl=(x,z)=>[x,z],Nf=Fl,Cove={nearby:()=>false},Cedar={near:()=>false},Wilds={room:()=>null},
    home={x:22,z:0,y:2,local:(x,z)=>[x-22,z],point:(x,z)=>[22+x,z]}
  const find=H.locator({Harbour,Fl,Nf,Cove,Cedar,cedarRoom:()=>null,Wilds,beach:()=>[home]})
  assert.equal(find({x:0,y:2.115,z:0}).id,H.key('port',4))
  assert.equal(find({x:0,y:2.115,z:3.3}),null)
  h.level=3
  assert.equal(find({x:0,y:5.115,z:0}),null)
  h.level=0;h.ruin=true
  assert.equal(find({x:0,y:2.115,z:0}),null)
  Harbour.room=null
  assert.equal(find({x:22,y:2.641,z:0}).id,H.key('beach',0))
  assert.equal(find({x:22,y:5,z:0}),null)
  assert.equal(find({x:22,y:2.641,z:1.75}),null)
})
test('house reward is tied to actual room and saved ID by the native locker',()=>{
  const src=read('locker.js'),index=read('index.html')
  assert.match(index,/const houseLoot=HouseLoot.locator\(/)
  assert.match(index,/keep.inside\|\|helm.active\|\|landing\?null:houseLoot\(k\(\)\.p\)/)
  assert.match(src,/syncHouse\(inside\?null:house\)/)
  assert.match(src,/A.state.opened\[next\]===true/)
  assert.match(src,/A.state.opened\[entry.id\]=true/)
  assert.match(src,/entry.house&&entry.prize\)A.persist\(\)/)
  assert.match(src,/A.chest\(entry.items,entry.house\?1:undefined\)/)
})
