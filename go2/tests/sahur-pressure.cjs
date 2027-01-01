const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three')
const code=fs.readFileSync(__dirname+'/../rescue.js','utf8')
function arena(sahurPace=1){
 const world={},stride=new T.Vector3(),hero=new T.Vector3(),center=new T.Vector3()
 const fight=vm.runInNewContext(fs.readFileSync(__dirname+'/../skebob.js','utf8')+';'+code.slice(code.indexOf('  const specs='),code.indexOf('  function fighter('))+
   code.slice(code.indexOf('  function fightGuard('),code.indexOf('  const raidsOnLand='))+';fightGuard',{
   Campaign:{sahurPace},world,stride,clock:1,dist:(a,b)=>a.distanceTo(b),floor:()=>0,KordaScore:{combat(){}},audio:{play(){world.shots=(world.shots||0)+1}},command:()=>{world.hits=(world.hits||0)+1;return false}})
 const unit=role=>({role,hp:3,p:new T.Vector3(0,0,-12),timer:0,hit:0,root:new T.Group(),ray:new T.Group(),
   ring:new T.Mesh(),pose(){}})
 const tick=group=>group.forEach(g=>fight(g,group,hero,1/60,center))
 return {world,hero,stride,unit,tick}
}
test('squad closes from both flanks and keeps chasing past the former cutoff',()=>{
 const {tick,unit,hero}=arena(),team=['scout','spear','hammer'].map(unit)
 tick(team)
 assert(team[1].p.x*team[2].p.x<0)
 hero.z=28
 for(let i=0;i<60;i++)tick(team)
 assert(team.every(g=>g.p.z> -8))
})
test('gunner leads a runner, locks aim before impact and cannot fire through a wall',()=>{
 const {world,hero,stride,tick,unit}=arena(),g=unit('gun')
 stride.x=4
 for(let i=0;i<23;i++){hero.x+=4/60;tick([g])}
 assert(g.wind&&g.aim.x>hero.x)
 const x=g.aim.x;hero.x+=2;tick([g]);assert.equal(g.aim.x,x)
 world.blocked=()=>true
 tick([g]);assert(!g.wind&&!g.ray.visible)
 const z=g.p.z
 tick([g]);assert(g.p.z>z)
})
test('gunner alternates single and double shots',()=>{
 const {tick,unit,world}=arena(),g=unit('gun')
 for(let i=0;i<300;i++)tick([g])
 assert.equal(world.shots,5)
})
test('sidestepping dodges a committed spear rush',()=>{
 const {tick,unit,hero,world}=arena(),g=unit('spear')
 g.p.z=-5;tick([g]);assert.equal(g.attack,'rush')
 hero.x=3
 for(let i=0;i<32;i++)tick([g])
 assert(g.p.z> -1&&g.p.x===0);assert(!world.hits)
})
test('hammer shockwave extends beyond the first blow and captain strikes twice',()=>{
 for(const role of ['hammer','captain']){
   const {tick,unit,world}=arena(),g=unit(role)
   g.p.z=-1
   for(let i=0;i<72;i++)tick([g])
   assert.equal(world.hits,2)
   if(role==='hammer')assert.equal(g.ring.scale.x,4.2)
 }
})
test('normal gives extra dodge time and slows pursuit without removing attack types',()=>{
 function run(pace){
   const {unit,tick,world}=arena(pace),g=unit('gun'),scout=unit('scout')
   for(let i=0;i<20;i++)tick([scout])
   let frames=0
   while(!world.shots&&frames<90){tick([g]);frames++}
   return {frames,distance:scout.p.z+12}
 }
 const normal=run(.79),hard=run(1)
 assert(normal.frames>hard.frames&&normal.frames<50)
 assert(normal.distance<hard.distance&&normal.distance>hard.distance*.77)
})
test('a five fighter pack surrounds, rotates the melee turn and lets heavy units attack',()=>{
 const {tick,unit}=arena()
 const team=['scout','spear','hammer','captain','scout'].map(unit)
 let behind=false,apart=false
 for(let i=0;i<600;i++){
   tick(team)
   assert(team.filter(g=>g.wind).length<=1)
   behind||=team.some(g=>g.p.z>1)
   apart||=team.some(g=>g.p.x>2)&&team.some(g=>g.p.x< -2)
 }
 assert.ok(behind&&apart)
 assert.ok(team.every(g=>g.turn>0))
})
test('a stunned fighter cannot reserve a strike, and a lone survivor immediately closes',()=>{
 const {tick,unit}=arena(),first=unit('hammer'),second=unit('scout')
 first.p.z=second.p.z=-1
 tick([first,second]);assert(first.wind&&!second.wind)
 first.gearStun=true
 tick([first,second]);assert(!first.wind&&second.wind)
})
