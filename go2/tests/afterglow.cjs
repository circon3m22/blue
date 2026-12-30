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
  const api={ridge:{nests:[[5,12,93]]},guard:()=>({root:new T.Group(),pose:nil}),
    dodge:()=>false,peace:()=>peace,fixed:()=>true,paused:()=>false,play:nil,heal:nil,coin:nil,
    travel:v=>p.copy(v),checkpoint:nil,forceTop:nil,floor:()=>3,change:nil,hurt:nil,music:nil}
  const y=env.createEyrie(T,scene,()=>new T.Group(),{data,persist:nil},api)
  return {y,p,items,tick:()=>y.tick(p,.05,true),line:()=>data.eyrie.line}
}
test('all stations, guards and the full cart track have a return route on the collision grid',()=>{
  const {plans,layout,nav}=vm.runInNewContext(read('afterglow')+';'+read('eyrie')+';({...Afterglow,nav:eyriePlan()})')
  for(const [i,plan] of plans.entries()){
    const grid=layout(i),back=nav.field(nav.key(...plan.rooms[0]),false,grid)
    for(const [x,z] of [...plan.tasks,...plan.guards])assert.ok(back[nav.key(x,z)])
    for(const [k,v] of grid.entries())if(v)assert.ok(back[k])
    if(!i)for(let z=-29;z<=12;z++)assert.ok(back[nav.key(0,z)])
  }
})
test('legacy victory opens rail, escort waits, tide cycles, lenses align, final exit stays cleared',()=>{
  const {y,p,items,tick,line}=run(undefined,true)
  assert.ok(y.destination)
  y.enterLine()
  const visits=new Set()
  let waited=false,locks=0
  for(let n=0;y.inside&&n<1800;n++){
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
