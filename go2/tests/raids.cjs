const test=require('node:test')
const assert=require('node:assert/strict')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const raids=require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname+'/../raids.js','utf8')+';SahurRaids',{KordaScore:{combat(){}}})
function setup(state={}){
  const art=draw=>{
    const check=(...args)=>assert.ok(args.flat().every(Number.isFinite))
    draw({box:check,rod:check,bud:check,cone:check,pole:check})
    return new T.Group()
  }
  const rewards=[]
  const world=raids.build(T,{art},{root:new T.Group(),state,floor:x=>x*.002,save(){},say(){},
    fighter(role,group){
      const root=new T.Group()
      group.add(root)
      return {role,root,p:root.position,ring:{},ray:{},pose(){}}
    },hp:()=>3,clock:()=>2,fight(){},reward:loot=>rewards.push(loot)})
  return {state,world,rewards}
}
test('five distinct dry sites, reachable courtyard loot, no rewards before clearing or duplicates on reload',()=>{
  const {world,state,rewards}=setup()
  assert.equal(world.camps.length,5)
  for(const [j,c] of world.camps.entries()){
    assert.ok(Number.isFinite(c.center.y))
    for(const other of world.camps.slice(j+1))assert.ok(other.center.distanceTo(c.center)>=60)
    const p=c.chest.clone()
    world.contact(p);assert.ok(p.equals(c.chest))
    const blocked=c.huts[0].clone()
    world.contact(blocked);assert.ok(!blocked.equals(c.huts[0]))
    assert.equal(world.update(p,.05,true,true),null)
    assert.equal(world.enemies.length,0)
    assert.equal(world.update(p,.05,true,false),null)
    assert.ok(world.enemies.length>=3&&!world.claim(c))
    for(const g of world.enemies){g.hp=0;world.struck(g)}
    assert.equal(world.update(p,.05,true,false).camp,c)
    const hints=[];world.hints(hints);assert.ok(hints.includes(c.chest))
    assert.ok(world.claim(c))
    assert.ok(!world.claim(c))
  }
  assert.equal(rewards.length,5)
  const copy=setup(JSON.parse(JSON.stringify(state)))
  for(const [i,c] of copy.world.camps.entries()){
    assert.ok(c.center.equals(world.camps[i].center))
    assert.equal(copy.world.update(c.chest,.05,true,false),null)
    assert.ok(!copy.world.claim(c))
  }
})
test('partial raids resume with just the surviving guards',()=>{
  const {world,state}=setup()
  world.update(world.camps[0].center,.05,true,false)
  const g=world.enemies[0];g.hp=0;world.struck(g)
  const next=setup(JSON.parse(JSON.stringify(state))).world
  next.update(next.camps[0].center,.05,true,false)
  assert.equal(next.enemies.length,world.enemies.length-1)
  assert.ok(next.enemies.every(x=>x.bit!==g.bit))
})

test('random layouts stay separated and reuse saved positions and orientations',()=>{
  const first=raids.survey(null,()=>0),last=raids.survey(null,()=>.999)
  assert.ok(first.every((v,i)=>v.x!==last[i].x||v.z!==last[i].z))
  for(let i=0;i<200;i++){
    const sites=raids.survey()
    assert.deepEqual(raids.survey(sites),sites)
    for(const [j,p] of sites.entries())for(const q of sites.slice(j+1)){
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>60)
    }
  }
})
test('occupied camps render sentries at building range and resume patrol after peaceful mode',()=>{
 const {world}=setup()
 for(const c of world.camps){
   const p=c.center.clone();p.x+=90
   world.update(p,.05,true,false)
   assert.ok(c.group.visible&&c.troops.visible)
   assert.equal(c.units.length,c.roles.length)
   assert.ok(c.units.every(g=>g.root.visible))
   assert.ok(c.units[0].p.distanceTo(c.center)>6)
   world.update(p,.05,true,true)
   assert.ok(!c.troops.visible)
   p.x-=65
   world.update(p,.05,true,false)
   assert.ok(world.enemies.some(g=>g.camp===c))
 }
})
