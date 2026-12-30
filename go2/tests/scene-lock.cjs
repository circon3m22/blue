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

test('coast film has no skip control and owns repeated keyboard input until natural finish',()=>{
 for(const attempt of [false,true]){
   const b=boot();let completed=0,frames=0
   const f=b.api.coastFilm(T,3,'Тест',[],()=>{frames++},()=>completed++)
   const overlay=b.body.children[0]
   assert.equal(overlay.children.length,0);assert(b.classes.has('landing'))
   f.tick(.1,.1)
   if(attempt){
     for(const code of ['Escape','Space','Enter','KeyE']){
       let stopped=false,prevented=false
       b.events.get('keydown')({code,stopImmediatePropagation(){stopped=true},preventDefault(){prevented=true}})
       assert(stopped&&prevented)
     }
   }
   f.tick(1.4,1.5)
   assert.equal(completed,0)
   assert.equal(f.tick(1.5,3),null);assert.equal(frames,2)
   assert.equal(f.tick(.01,4),null)
   assert.equal(completed,1);assert(!b.classes.has('landing'))
   assert.equal(b.events.size,0)
   b.timers.forEach(fn=>fn())
   assert.equal(overlay.removed,true)
 }
})
test('beach awakening ignores Escape, then reaches its exact spawn, active combat and once-only mission callback',()=>{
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
 assert.equal(b.body.children[0].children.length,0)
 b.events.get('keydown')({code:'Escape',stopImmediatePropagation(){},preventDefault(){}})
 f.tick(.016,.016)
 assert.equal(finished,0)
 f.tick(30,30);f.tick(.016,30.016)
 assert.equal(finished,1)
 assert.equal(history.hash,'#beach')
 assert.deepEqual(player.p.toArray(),[1080,2,2405.2])
 assert.deepEqual(active,[['setActive',false],['setActive',true]])
 assert.equal(scene.children.length,0,'radio removed from the scene')
 assert.equal(b.events.size,0)
})
