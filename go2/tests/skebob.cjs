const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const flight=vm.runInNewContext(fs.readFileSync(require.resolve('../skebob.js'),'utf8')+';SkebobFlight')
class Point{
  constructor(x=0,y=0,z=0){this.set(x,y,z)}
  set(x,y,z){Object.assign(this,{x,y,z});return this}
  copy(p){return this.set(p.x,p.y,p.z)}
  clone(){return new Point().copy(this)}
  lerpVectors(a,b,t){for(const k of ['x','y','z'])this[k]=a[k]+(b[k]-a[k])*t}
}
const scale={setScalar(){}}
function bird(){return {p:new Point(),aim:new Point(),pose(){},root:{scale,rotation:{}},ring:{scale,position:new Point()}}}
test('staggered distant arrivals, three moves, one warning, then exit',()=>{
  const birds=Array.from({length:6},bird),hero=new Point(),seen=new Map(),types=new Set()
  let hits=0,previous=-3
  flight.launch(birds,6)
  for(let i=0;i<600;i++){
    const t=i*.05
    flight.tick(birds,hero,.05,t,()=>0,()=>hits++,null,()=>{})
    assert(birds.filter(g=>g.ring.visible).length<=1)
    for(const g of birds){
      if(!g.root.visible){assert.equal(g.hp,0);continue}
      if(!seen.has(g)){
        assert(Math.hypot(g.p.x,g.p.z)>30)
        assert(t-previous>2)
        previous=t;seen.set(g,g.p.clone())
      }
      if(g.ring.visible)types.add(g.flight.move.name)
    }
  }
  assert.equal(hits,6);assert.equal(seen.size,6);assert.equal(types.size,3)
  assert(birds.every(g=>!g.hp&&!g.ring.visible&&!g.root.visible))
})
test('sidestep, smoke and stun cancel damage after the warning',()=>{
  for(const escape of ['move','smoke','stun']){
    const hero=new Point(),g=bird()
    flight.launch([g],1)
    let warned=false
    for(let i=0;i<220;i++){
      flight.tick([g],hero,.05,i*.05,()=>0,()=>assert.fail(escape),()=>warned&&escape==='smoke',()=>{})
      if(!warned&&g.ring.visible){
        warned=true
        if(escape==='move')hero.x=4
        if(escape==='stun')flight.interrupt(g)
      }
    }
    assert(warned);assert(!g.ring.visible&&!g.hp)
  }
})
test('nest music follows the player across each entrance, cave and battle',()=>{
  const html=fs.readFileSync(require.resolve('../index.html'),'utf8')
  const start=html.indexOf('    function worldIndoor(p)')
  assert(start>0)
  const mix=fs.readFileSync(require.resolve('../sound-mix.js'),'utf8')
  const island={},p={x:880,y:95,z:1900},eyrie={inside:false,fighting:false}
  const Ridge={nests:[[880,1900],[1040,1900],[1200,1900]]}
  const cues=[],voyage={}
  const mixProbe={m:{},weather:[],biome:[]};
  const tick=vm.runInNewContext(mix+';'+html.slice(start,html.indexOf('    function _(ht)',start))+';X',{
    k:()=>({p}),W:true,w:{},helm:{rpm:null},m:mixProbe.m,he:()=>2500,oa:Math.hypot,z:false,T:island,Cove:{island,room:()=>false},Ridge,
    cedar:{room:()=>false},Wilds:{room:()=>false},CapeExplore:{inside:()=>false},KordaScore:{enter:name=>cues.push(name)},eyrie,keep:{},voyage,
    ST:()=>0,Nf:()=>[],Amber:{mask:()=>0},g:{tick(){}},b:{tick(){}}
  })
  for(const [x] of Ridge.nests){
    p.x=x;tick(.05);eyrie.fighting=true;tick(.05)
    eyrie.fighting=false;p.x=x+54;tick(.05);p.x=x+58;tick(.05)
    assert.deepEqual(cues.splice(0),['echoes','talons','echoes','winter'])
  }
  eyrie.inside=true;tick(.05);assert.equal(mixProbe.m.inside,true);eyrie.fighting=true;tick(.05)
  assert.deepEqual(cues,['echoes','talons']);eyrie.inside=false;tick(.05);assert.equal(mixProbe.m.inside,false)
  voyage.liberating={};tick(.05);assert.equal(cues.at(-1),'dawn');voyage.liberating=null;tick(.05);assert.equal(cues.at(-1),'winter')
})
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const api=vm.runInNewContext(['blast','skebob'].map(name=>fs.readFileSync(require.resolve('../'+name+'.js'),'utf8')).join('\n;')+';({hostileBombs,SkebobFlight})')
test('grenade has an arc, fixed warning, delayed single hit, sidestep and cancellation',()=>{
  let hits=0,blasts=0
  const scene=new T.Scene(),hero=new T.Vector3(),hand=new T.Vector3(-6,0,0)
  const bombs=api.hostileBombs(T,scene,()=>0,s=>{if(s==='boom')blasts++})
  const step=dt=>bombs.tick(hero,dt,()=>hits++)
  const q=bombs.launch(hand,hero)
  hero.x=4
  step(.42)
  assert.ok(q.bomb.position.y>2&&q.mark.visible&&q.mark.position.x===0)
  step(.94);assert.equal(blasts,0)
  step(.13);assert.equal(blasts,1);assert.equal(hits,0)
  assert.ok(!q.bomb.visible&&!q.mark.visible)
  bombs.launch(hand,hero)
  step(1.48);step(.09);assert.equal(hits,1)
  bombs.launch(hand,hero);bombs.clear();step(2);assert.equal(hits,1)
})
test('a loaded bird releases from altitude, then climbs while the bomb continues independently',()=>{
  const scene=new T.Scene(),hero=new T.Vector3(),flock=[]
  const bombs=api.hostileBombs(T,scene,()=>0,()=>{})
  let release,hits=0
  const drop=bombs.launch
  bombs.launch=(...args)=>release=drop(...args)
  for(let i=0;i<2;i++){
    const root=new T.Group()
    flock.push({root,p:root.position,aim:new T.Vector3(),pose(){},ring:new T.Group()})
  }
  api.SkebobFlight.launch(flock,2,bombs)
  assert.equal(flock[1].flight.move.name,'bomber')
  for(let i=0;i<400&&!release;i++)api.SkebobFlight.tick(flock,hero,.05,.05*i,()=>0,()=>{},null,()=>{})
  assert.ok(release?.air&&release.from.y>4&&flock[1].flight.stage==='climb')
  assert.ok(!flock[1].payload.visible)
  api.SkebobFlight.hide(flock[1])
  for(let i=0;i<38;i++)bombs.tick(hero,.05,()=>hits++)
  assert.equal(hits,1)
})
test('a moving runner is intercepted but a turn after warning evades the locked strike',()=>{
 const hero=new Point(),g=bird()
 flight.launch([g],1)
 let marked=null
 for(let i=0;i<460;i++){
   hero.x+=marked?-.16:.16
   flight.tick([g],hero,.04,i*.04,()=>0,()=>assert.fail('tracking after commitment'),null,()=>{})
   if(!g.ring.visible)continue
   if(!marked){
     marked=g.aim.clone()
     assert(marked.x>hero.x+.9&&marked.x<=hero.x+5)
   }
   assert.deepEqual(g.aim,marked)
 }
 assert.ok(marked&&!g.hp)
})
