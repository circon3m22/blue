const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm')
const code=require('node:fs').readFileSync(__dirname+'/../matter.js','utf8')
function setup(reduced=false){
  const document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})}
  const create=vm.runInNewContext(code+';createMatter',{document,Math:Object.assign(Object.create(Math),{random:()=>0})})
  const scene=new T.Scene(),player=new T.Vector3(),events=[]
  const matter=create(T,scene,{
    floor:()=>({bed:0,waterDepth:0}),blocked:()=>false,reduced:()=>reduced,
    energy:()=>{events.push('hum');return {move(){},launch:()=>events.push('launch'),stop:()=>events.push('stop')}}
  })
  const frame=(n=1)=>{for(let i=0;i<n;i++)matter.update(player,.05,true)}
  frame(501)
  const root=scene.children[0]
  return {root,core:root.children[0],player,events,frame,matter}
}
test('matter drifts, flashes locally at four metres and escapes before contact',()=>{
  const {root,core,player,events,frame}=setup()
  const start=core.position.clone()
  const bounds=new T.Box3().expandByPoint(start)
  for(let i=0;i<42;i++){frame();bounds.expandByPoint(core.position)}
  for(const key of ['x','y','z'])assert(bounds.max[key]-bounds.min[key]>.15)
  assert.deepEqual(events,['hum'])
  player.set(core.position.x-4,0,core.position.z)
  frame()
  const at=core.position.clone()
  assert(root.children.at(-1).visible)
  assert.deepEqual(events,['hum','launch'])
  frame(6)
  assert(core.position.x>at.x+2)
  frame(260)
  assert(!root.visible)
  assert.deepEqual(events,['hum','launch','stop'])
})
test('reduced effects still react, interruption silences the encounter once',()=>{
  const {root,core,player,events,frame,matter}=setup(true)
  player.copy(core.position);player.x-=4.2
  frame()
  assert(root.children.at(-1).material.opacity<.4)
  matter.update(player,.05,false);matter.reset()
  assert(!root.visible)
  assert.deepEqual(events,['hum','launch','stop'])
})
