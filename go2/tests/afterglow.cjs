const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),T=require('three')
const read=name=>fs.readFileSync(__dirname+'/../'+name+'.js','utf8')
const nil=()=>{}
function run(data={end:true,eyrie:{done:true,saved:7,dead:{}}},peace=false){
  const p=new T.Vector3(),scene=new T.Scene(),items={}
  const node=()=>({append:nil,hidden:true,querySelector(q){return items[q]??=node()}})
  const env=vm.createContext({document:{createElement:node,getElementById:node},addEventListener:nil,
    Grotto:{iceWave:()=>({cancel:nil})},SkebobFlight:{hide:nil}})
  vm.runInContext(['skebob','afterglow','eyrie'].map(read).join('\n;'),env)
  const api={stations:[[1202,2155],[890,2150],[1119,1756]],ridge:{nests:[[5,12,93]]},guard:()=>({root:new T.Group(),pose:nil}),
    dodge:()=>false,peace:()=>peace,fixed:()=>true,paused:()=>false,play:nil,heal:nil,coin:nil,
    travel:v=>p.copy(v),checkpoint:nil,forceTop:nil,floor:()=>3,change:nil,hurt:nil,music:nil}
  const y=env.createEyrie(T,scene,()=>new T.Group(),{data,persist:nil},api)
  return {y,p,items,api,tick:()=>y.tick(p,.05,true),line:()=>data.eyrie.line}
}
test('all stations, guards and the full cart track have a return route on the collision grid',()=>{
  const {plans,layout,nav}=vm.runInNewContext(read('afterglow')+';'+read('eyrie')+';({...Afterglow,nav:eyriePlan()})')
  for(const [i,plan] of plans.entries()){
    const grid=layout(i),back=nav.field(nav.key(...plan.rooms[0]),false,grid)
    for(const [x,z] of [...plan.tasks,...plan.guards,...(plan.relay?[plan.relay]:[])])assert.ok(back[nav.key(x,z)])
    for(const [k,v] of grid.entries())if(v)assert.ok(back[k])
    if(!i)for(let z=-29;z<=12;z++)assert.ok(back[nav.key(0,z)])
  }
})
test('legacy victory opens rail, escort waits, tide cycles, lenses align, final exit stays cleared',()=>{
  const {y,p,items,tick,line}=run(undefined,true)
  assert.ok(y.destination)
  const visits=new Set()
  let waited=false,locks=0
  for(let n=0;n<2800&&!line()?.complete;n++){
    if(!y.inside){
      const site=y.destination
      assert.equal(site.x,[1202,890,1119][visits.size])
      tick()
      assert.equal(y.inside,false)
      p.copy(site);tick()
      assert.equal(y.inside,false)
      assert.equal(items.button.textContent,'Начать миссию')
      items.button.onclick()
      assert.equal(y.inside,true)
    }
    tick()
    visits.add(y.roomId)
    if(line().step===3&&line().chapter===0&&!waited){
      const z=line().z
      p.set(845,119,1890)
      for(let j=0;j<20;j++)tick()
      assert.equal(line().z,z);waited=true
    }
    const cue=y.signal()
    if(p.distanceTo(cue.target)>2.1){
      assert.ok(cue.route.length)
      p.copy(cue.route[0]);y.collide(p)
      continue
    }
    const b=items.button
    if(b.hidden)continue
    if(b.textContent==='Закрепить'){
      if(!items.small.textContent.includes('Луч на метке'))continue
      locks++
    }
    b.onclick()
  }
  assert.deepEqual([...visits],['line0','line1','line2'])
  assert.ok(waited&&line().complete)
  assert.equal(locks,3)
  assert.equal(y.inside,false)
  assert.equal(y.destination,null)
  assert.equal(run(JSON.parse(JSON.stringify(y.data))).y.followup,null)
})
test('restoring and reviving in a shaft keeps its cart, defeated guards and objective',()=>{
  const save={end:true,eyrie:{done:true,saved:7,dead:{'watch0-0':true},line:{chapter:0,step:4,z:-10,anchor:[18,1]}}}
  const {y,p,tick,line}=run(save)
  p.set(882,119,1871);y.enterLine(true);tick()
  assert.equal(y.targets.length,3)
  assert.equal(y.signal().target.z,1860)
  p.set(864,119,1878);y.revive()
  assert.deepEqual(p.toArray(),[882,119,1871])
  y.exit(0);y.enterLine()
  assert.equal(line().z,-10)
  assert.equal(y.roomId,'line0')
  assert.deepEqual(p.toArray(),[882,119,1871])
})
test('expedition gear opens a cache once, bypasses the lever and hides the hero at the switch',()=>{
  const data={end:true,eyrie:{done:true,saved:7,dead:{},line:{chapter:0,step:3,z:-3}}}
  const {y,p,items,api,tick,line}=run(data)
  const supplies=[];api.supply=items=>supplies.push(items)
  y.enterLine();tick()
  y.blast(new T.Vector3(850,119,1851));y.blast(new T.Vector3(850,119,1851))
  assert.ok(line().looted)
  y.exit(0);y.enterLine()
  assert.equal(supplies.length,2)
  y.blast(new T.Vector3(864,119,1865))
  assert.equal(line().step,4)
  y.exit(0);data.eyrie.line={chapter:1,step:1};y.enterLine()
  y.blast(new T.Vector3(843,119,1857))
  assert.equal(line().step,2)
  line().step=3;p.set(864,119,1870);tick()
  assert.ok(items.button.hidden)
  api.cover=()=>true;tick()
  assert.equal(items.button.textContent,'Включить запись')
  items.button.onclick();assert.equal(line().step,4)
})
test('observatory charge pauses outside the safe zone and unlocks the lift after six seconds',()=>{
 const {y,p,tick,items,line}=run({end:true,eyrie:{done:true,saved:7,dead:{},line:{chapter:2,step:9}}})
 y.enterLine();p.set(864,119,1870);tick()
 for(const g of y.targets){g.hp=0;y.struck(g)}
 for(let i=0;i<62;i++)tick()
 assert.ok(items.button.hidden)
 p.x+=6;for(let i=0;i<100;i++)tick()
 p.x-=6;tick();assert.ok(items.button.hidden)
 for(let i=0;i<62;i++)tick()
 assert.equal(items.button.hidden,false);items.button.onclick()
 assert.equal(line().step,10)
})
