const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three')
const code=fs.readFileSync(__dirname+'/../rescue.js','utf8')
function arena(){
 const world={},stride=new T.Vector3(),hero=new T.Vector3(),center=new T.Vector3()
 const fight=vm.runInNewContext(code.slice(code.indexOf('  const specs='),code.indexOf('  function fighter('))+
   code.slice(code.indexOf('  function fightGuard('),code.indexOf('  const raidsOnLand='))+';fightGuard',{
   world,stride,clock:1,dist:(a,b)=>a.distanceTo(b),floor:()=>0,KordaScore:{combat(){}},audio:{play(){}},command:()=>false})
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
test('gunner fires four times in five seconds at an exposed stationary player',()=>{
 const {tick,unit}=arena(),g=unit('gun')
 let shots=0
 for(let i=0;i<300;i++){const winding=g.wind;tick([g]);if(winding&&!g.wind)shots++}
 assert.equal(shots,4)
})
