const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const code=fs.readFileSync(path.resolve(__dirname,'..','landing.js'),'utf8')
function boot(){
 const events=new Map(),classes=new Set(),nodes=[],timers=[]
 function node(){return {style:{},children:[],nodes:{},setAttribute(){},append(item){this.children.push(item)},remove(){this.removed=true},replaceChildren(){this.children=[]},querySelector(id){return this.nodes[id]??=node()}}}
 const body=node();body.classList={add:n=>classes.add(n),remove:n=>classes.delete(n)}
 const ctx={innerWidth:844,innerHeight:390,document:{body,createElement:n=>{const x=node();nodes.push(x);return x}},
 addEventListener:(n,fn)=>events.set(n,fn),removeEventListener:(n,fn)=>{if(events.get(n)===fn)events.delete(n)},
 setTimeout:(fn)=>timers.push(fn),FieldRadio:{hide(){},quote(){return false}}}
 const api=vm.runInNewContext(code+';({coastFilm,southLanding})',ctx)
 return {api,events,classes,nodes,timers,body}
}
test('natural coast film and two skip gestures share a single finish path',()=>{
 for(const gesture of ['none','Escape','click','Space']){
   const b=boot();let completed=0,frames=0
   const f=b.api.coastFilm(T,3,'Тест',[],()=>{frames++},()=>completed++)
   const overlay=b.body.children[0],button=overlay.children[0]
   assert.equal(button.className,'go2-skip');assert(b.classes.has('landing'))
   f.tick(.1,.1)
   if(gesture!=='none'){
     if(gesture==='click')button.onclick({stopPropagation(){}})
     else b.events.get('keydown')({code:gesture,target:button,stopImmediatePropagation(){},preventDefault(){}})
     button.onclick({stopPropagation(){}})
     assert.equal(completed,0)
     assert.equal(f.tick(.016,.116),null)
     assert.equal(frames,1)
   }else{
     f.tick(1.4,1.5)
     assert.equal(f.tick(1.5,3),null)
     assert.equal(frames,2)
   }
   assert.equal(f.tick(.01,4),null)
   assert.equal(completed,1);assert(!b.classes.has('landing'))
   assert.equal(b.events.size,0)
   b.timers.forEach(fn=>fn())
   assert.equal(overlay.removed,true)
 }
})
test('skip beach awakening reaches the exact same spawn, active combat and once-only mission callback',()=>{
 const b=boot(),scene=new T.Scene()
 const history={hash:''}
 // southLanding commits its story checkpoint through the native history method.
 // In this small harness inject the browser API, not the game state.
 const active=[]
 const make=()=>({p:new T.Vector3(),dog:new T.Group(),combat:(...a)=>active.push(a),seatedPose(){},update(){}})
 const player=make(),audio={play(){}},ground=()=>2,shore=()=>2410
 let finished=0
 const ctx={document:{body:b.body,createElement:()=>b.body.querySelector('new')},innerWidth:844,innerHeight:390,
 addEventListener:(n,fn)=>b.events.set(n,fn),removeEventListener:(n,fn)=>b.events.delete(n),setTimeout(){},
 history:{replaceState:(state,title,url)=>history.hash=url},FieldRadio:{hide(){},quote(){return false}}}
 const f=vm.runInNewContext(code+';southLanding',ctx)(T,scene,player,shore,ground,audio,()=>finished++)
 const button=b.body.children[0].children[0]
 button.onclick({stopPropagation(){}});f.tick(.016,.016);f.tick(.016,.032)
 assert.equal(finished,1)
 assert.equal(history.hash,'#beach')
 assert.deepEqual(player.p.toArray(),[1080,2,2405.2])
 assert.deepEqual(active,[['setActive',false],['setActive',true]])
 assert.equal(scene.children.length,0,'radio removed from the scene')
 assert.equal(b.events.size,0)
})
