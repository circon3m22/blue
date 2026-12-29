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
  const start=html.indexOf('    function X(ht) {\n      let Gt = W ? (w.photo')
  assert(start>0)
  const island={},p={x:880,y:95,z:1900},eyrie={inside:false,fighting:false}
  const Ridge={nests:[[880,1900],[1040,1900],[1200,1900]]}
  const cues=[]
  const tick=vm.runInNewContext(html.slice(start,html.indexOf('    function _(ht)',start))+';X',{
    k:()=>({p}),W:true,w:{},helm:{rpm:null},m:{},he:()=>2500,oa:Math.hypot,z:false,T:island,Cove:{island},Ridge,
    CapeExplore:{inside:()=>false},KordaScore:{enter:name=>cues.push(name)},eyrie,keep:{},
    ST:()=>0,Nf:()=>[],Amber:{mask:()=>0},g:{tick(){}},b:{tick(){}}
  })
  for(const [x] of Ridge.nests){
    p.x=x;tick(.05);eyrie.fighting=true;tick(.05)
    eyrie.fighting=false;p.x=x+54;tick(.05);p.x=x+58;tick(.05)
    assert.deepEqual(cues.splice(0),['echoes','talons','echoes','winter'])
  }
  eyrie.inside=true;tick(.05);eyrie.fighting=true;tick(.05)
  assert.deepEqual(cues,['echoes','talons'])
})
