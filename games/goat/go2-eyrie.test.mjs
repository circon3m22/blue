import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as T from 'three'

const source=['skebob.js','eyrie.js'].map(file=>readFileSync(new URL('../../go2/'+file,import.meta.url),'utf8')).join('\n;')
const plan=runInNewContext(source+'\neyriePlan()')
const {rooms,key,field,grid}=plan

test('each mountain entrance leads to all three chicks, only the throne stays sealed',()=>{
  for(const [x,z] of rooms.slice(0,3)){
    const sealed=field(key(x,z),true),open=field(key(x,z),false)
    for(const [i,[u,v]] of rooms.entries()){
      assert.equal(!!sealed[key(u,v)],i!==11)
      assert.ok(open[key(u,v)])
    }
    assert.equal(open.filter(Boolean).length,grid.filter(Boolean).length)
  }
})

function setup(){
  const nodes={}
  const document={
    createElement:()=>({querySelector:name=>nodes[name]??={hidden:true}}),
    getElementById:()=>({append(){}})
  }
  const create=runInNewContext(source+'\ncreateEyrie',{document,addEventListener(){}})
  const player=new T.Vector3(),castle={data:{end:false},persist(){}}
  const api={travel:p=>player.copy(p),change(){},paused:()=>false,peace:()=>false,fixed:()=>false,
    play(){},music(){},coin(){},heal(){},checkpoint(){},hurt(){api.damage++},dodge:()=>false,damage:0,
    floor:()=>85,guard:actor,bird:actor,ridge:{nests:[[888,1900,85],[840,1900,85],[940,1900,85]],camps:[]}}
  function actor(){return {root:new T.Group(),pose(){}}}
  const stage=create(T,new T.Scene(),()=>new T.Mesh(),castle,api)
  const tick=(dt=.016)=>stage.tick(player,dt,true)
  const visit=i=>{const [x,z]=rooms[i];player.set(864+x,119,1870+z);tick()}
  return {stage,player,castle,api,tick,visit,act:()=>nodes.button.onclick()}
}

test('guarded entrances, rescue, the castle seal and victory persist across visits',()=>{
  const {stage,player,castle,api,visit,tick,act}=setup()
  player.set(888,85,1896);tick();act()
  assert.equal(stage.inside,false)
  // Two winged guards at the nearby nest. Only the first raider has arrived.
  const flyers=stage.targets.filter(g=>g.air)
  assert.equal(flyers.filter(g=>!g.flight).length,2)
  assert.equal(flyers.filter(g=>g.flight).length,1)
  for(const g of stage.targets){g.hp=0;stage.struck(g)}
  tick();act()
  assert.equal(stage.inside,true)
  assert.equal(player.y,119)
  visit(3);act()
  assert.equal(castle.data.eyrie.saved,0)
  for(const i of [3,4,5]){
    visit(i)
    for(const g of stage.targets)if(g.p.distanceTo(player)<4){g.hp=0;stage.struck(g)}
    tick();act()
  }
  assert.equal(castle.data.eyrie.saved,7)
  const first=new T.Vector3(864,119,1848),last=new T.Vector3(864,119,1836)
  assert.ok(stage.trace(first,last)<1)
  castle.data.end=true
  assert.equal(stage.trace(first,last),1)
  visit(11)
  const boss=stage.targets.find(g=>g.king)
  assert.equal(boss.hp,24)
  boss.hp=12;stage.struck(boss)
  assert.ok(boss.fury)
  boss.hp=0;stage.struck(boss)
  assert.ok(castle.data.eyrie.done)
  tick();act()
  assert.equal(stage.inside,false)
  assert.equal(player.y,85)
  stage.enter(1);visit(11)
  assert.ok(!stage.targets.some(g=>g.king))
  assert.equal(api.damage,0)
})

test('disorientation cancels a peck already in progress, then forces a new windup',()=>{
  const {stage,player,api,visit,tick}=setup()
  stage.enter(0);visit(3)
  const guard=stage.targets.find(g=>g.tag==='hall3')
  player.copy(guard.p)
  for(const g of stage.targets)if(g!==guard)g.hp=0
  guard.timer=0;tick()
  assert.ok(guard.wind>0&&guard.ring.visible)
  guard.gearStun=true
  for(let i=0;i<200;i++)tick(.05)
  assert.equal(guard.wind,0)
  assert.ok(!guard.ring.visible)
  guard.gearStun=false;tick(.1)
  assert.equal(api.damage,0)
  for(let i=0;i<24;i++)tick(.05)
  assert.equal(api.damage,1)
})
