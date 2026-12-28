/** Native castle collision and spawn regression. No browser, simulation dependencies,
 *  writing files or network required. Geometry is collected from the actual room builder,
 *  and the tested collision and supply routines are the live keep.js functions. */
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const root=path.join(__dirname,'..')
const source=fs.readFileSync(process.env.KEEP_JS||path.join(root,'keep.js'),'utf8')
const extract=name=>{
  const code=source.match(new RegExp('^  function '+name+'\\([^]*?\\n  }','m'))
  assert.ok(code,'missing production '+name);return code[0]
}
const noop=()=>{}
const primitives=new Proxy({vertexCount:()=>0},{get:(target,key)=>target[key]||noop})
const env=vm.createContext({primitives})
vm.runInContext(fs.readFileSync(path.join(root,'keep-plan.js'),'utf8')+'\n'+fs.readFileSync(path.join(root,'keep-art.js'),'utf8')+
  '\n;globalThis.plan=keepPlan();globalThis.design=keepArt({},fn=>{fn(primitives);return {userData:{}}})',env)
const {rooms}=env.plan,design=env.design
const valuesGuardCount=()=>Object.values(rooms).reduce((n,r)=>n+r.army.length+(r.prop==='ambush'?2:0),0)
const run=new Function('R','blocks','doors','hero','origin','ready','save','scene','api','design','model','T',`
  const {abs,max,min}=Math,X=origin.x-R.x,Z=origin.z-R.z,base=53,ground=null
  const clear=()=>ready,locked=d=>!ready&&d.lock,inside=()=>true
  const targets=[],pool=[],pillars=[],broken=[],rewards={tap:1,note:1,free:1,lever:1,key:1,anvil:1,relic:1,chest:1,food:1}
  const stats=new Proxy({},{get:()=>[null,3]})
  function solid(x,z,w,d){const box={x:origin.x+x,z:origin.z+z,w:w/2,d:d/2};blocks.push(box);return box}
  function pos(x,z){return new T.Vector3(origin.x+x,origin.y,origin.z+z)}
  const props=[],med={give(n){api.doses=(api.doses||0)+n}}
  const itemModel=model,stage=scene,persist=()=>{},tone=()=>{},say=()=>{}
  ${source.includes('  function fixtureLocations(')?extract('fixtureLocations'):''}
  ${['item','remove','collide','floor','supply','spawn','hall'].map(extract).join('\n')}
  return {collide,floor,supply,spawn,hall,targets,props}
`)
class V{
 constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}
 copy(p){return Object.assign(this,{x:p.x,y:p.y,z:p.z})}
}
const world=R=>({x:127.123+R.x,z:317.765+R.z,y:53+R.level*5.5})
function build(R,ready,save={dead:{},used:{},seen:{},flags:{},potions:0}){
 const origin=world(R),blocks=[],hero=new V()
 const doors=Array.from(R.doors)
 if(R.id==='b8')doors.push({x:0,z:R.d/2-.68,dx:0,dz:1,to:'out'})
 const makeRoot=()=>({position:new V(),userData:{},scale:{setScalar:noop},add:noop})
 design.room(R,(x,z,w,d)=>blocks.push({x:origin.x+x,z:origin.z+z,w:w/2,d:d/2}),doors)
 const statics=blocks.length
 const api={enemy:()=>({root:makeRoot()}),lootBarrel(){this.taken=true},coin:noop}
 const scene={add:noop}
 const code=run(R,blocks,doors,hero,origin,ready,save,scene,api,design,makeRoot,{Vector3:V})
 if(R.id==='r5')code.hall()
 code.supply()
 return {...code,api,save,origin,blocks,statics,doors,hero,ready,R}
}
const EPS=1e-6
const hits=(p,blocks,r)=>blocks.some(b=>Math.abs(p.x-b.x)<b.w+r-EPS&&Math.abs(p.z-b.z)<b.d+r-EPS)
function bounded(ctx,p,r,gate){
 const {R,origin:o,doors}=ctx,x=p.x-o.x,z=p.z-o.z,w=R.w/2-r-.25,d=R.d/2-r-.25
 if(Math.abs(x)<=w+EPS&&Math.abs(z)<=d+EPS)return true
 return gate&&doors.some(g=>!g.stairs&&g.to!=='out'&&(g.dx?
   x*g.dx>=w-EPS&&x*g.dx<=R.w/2+.92+EPS&&Math.abs(z-g.z)<=.96+EPS:
   z*g.dz>=d-EPS&&z*g.dz<=R.d/2+.92+EPS&&Math.abs(x-g.x)<=.96+EPS))
}
function legitimate(c,p,r,open){return bounded(c,p,r,open)&&!hits(p,c.blocks,r)}
test('real room geometry: walking, sprint and roll substeps stay free of overlapping furniture and walls',()=>{
 const failures=[],n=8,step=.27;let moves=0
 for(const R of Object.values(rooms)){
   // Enemy and player use different radii; both interact with the same furniture.
   for(const radius of [.32,.45]){
     const c=build(R,false),o=c.origin,p=c.hero
     for(let x=-R.w/2+.8;x<R.w/2-.7;x+=.5)for(let z=-R.d/2+.8;z<R.d/2-.7;z+=.5){
       const from=new V(o.x+x,o.y,o.z+z)
       if(!legitimate(c,from,radius,false))continue
       for(let i=0;i<n;i++){
         p.copy(from);p.x+=step*Math.cos(i*Math.PI/4);p.z+=step*Math.sin(i*Math.PI/4)
         c.collide(p,radius,false);moves++
         const travel=Math.hypot(p.x-from.x,p.z-from.z)
         // The last valid point is at most one requested substep from a collision.
         if(!legitimate(c,p,radius,false)||travel>step*2+EPS){
           if(failures.length<8)failures.push({room:R.id,radius,x,z,i,travel,after:[p.x-o.x,p.z-o.z],inside:bounded(c,p,radius,false)})
         }
       }
     }
   }
 }
 assert.ok(moves>300000,'insufficient movement coverage: '+moves)
 assert.deepEqual(failures,[])
 console.log('validated movement substeps',moves)
})
test('actual open-door approach traverses all 122 sides at seven offsets; closed jambs remain solid',()=>{
 let crossing=0
 for(const R of Object.values(rooms)){
   const active=build(R,true),sealed=build(R,false)
   for(const d of R.doors.filter(d=>!d.stairs)){
     for(const lateral of [-.77,0,.77]){
       const c=active,o=c.origin,p=c.hero
       p.x=o.x+d.x+d.dz*lateral-d.dx*1.1;p.z=o.z+d.z+d.dx*lateral-d.dz*1.1
       for(let i=0;i<11;i++){
         p.x+=d.dx*.27;p.z+=d.dz*.27;c.collide(p,.32,true)
         assert.ok(legitimate(c,p,.32,true),R.id+'→'+d.to+' outside its aperture')
       }
       assert.ok((p.x-o.x-d.x)*d.dx+(p.z-o.z-d.z)*d.dz>.68,R.id+'→'+d.to+' never crossed')
       const q=sealed.hero;q.copy(p);sealed.collide(q,.32,true)
       assert.ok(legitimate(sealed,q,.32,false),R.id+' locked/unvisited gate escapes')
       q.copy(p);sealed.collide(q,.45,false)
       assert.ok(legitimate(sealed,q,.45,false),R.id+' guard escapes')
       crossing++
     }
     // A real frame can carry a player into the wall thickness and sideways
     // against the jamb before the room-switch tick. The projection should
     // keep the legal side of the opening instead of throwing them backwards.
     for(const side of [-1,1]){
       const c=active,o=c.origin,p=c.hero
       p.x=o.x+d.x+d.dz*side*.92+d.dx*.60;p.z=o.z+d.z+d.dx*side*.92+d.dz*.60
       const from=new V().copy(p)
       assert.ok(legitimate(c,p,.32,true),R.id+' edge fixture')
       p.x+=d.dx*.16+d.dz*side*.15;p.z+=d.dz*.16+d.dx*side*.15
       c.collide(p,.32,true)
       assert.ok(legitimate(c,p,.32,true),R.id+' jamb overshoot')
       assert.ok(Math.hypot(p.x-from.x,p.z-from.z)<.44,R.id+' jamb threw walker back')
       crossing++
     }
     for(const side of [-1,1]){
       const c=active,o=c.origin,p=c.hero
       p.x=o.x+d.x+d.dz*side*.8-d.dx*1.1;p.z=o.z+d.z+d.dx*side*.8-d.dz*1.1
       for(let i=0;i<8;i++){
         p.x+=d.dx*.25-d.dz*side*.10;p.z+=d.dz*.25-d.dx*side*.10
         c.collide(p,.32,true)
         assert.ok(legitimate(c,p,.32,true),R.id+' diagonal approach escaped aperture')
       }
       assert.ok((p.x-o.x-d.x)*d.dx+(p.z-o.z-d.z)*d.dz>.68,R.id+' diagonal approach blocked')
       crossing++
     }
   }
 }
 assert.equal(crossing,854)
})
test('native objective sizes, guard and ambush homes are outside furniture and within reach',()=>{
 let guards=0
 for(const R of Object.values(rooms)){
   const c=build(R,true),p=c.hero,o=c.origin
   // Flood from the default spawn through the actual footprint and check each
   // interaction radius. A prop that's visible but fenced off cannot pass this.
   const spacing=.5,w=R.w/spacing,h=R.d/spacing,N=w*h
   const at=i=>new V(o.x-R.w/2+(i%w+.5)*spacing,o.y,o.z-R.d/2+(Math.floor(i/w)+.5)*spacing)
   const start=new V(o.x,o.y,o.z+6);c.collide(start,.32,false)
   const pass=new Uint8Array(N),reached=new Uint8Array(N),queue=[]
   let seed=-1,best=Infinity
   for(let i=0;i<N;i++){
     const p=at(i)
     if(!legitimate(c,p,.32,false))continue
     pass[i]=1;const d=Math.hypot(p.x-start.x,p.z-start.z)
     if(d<best){seed=i;best=d}
   }
   assert.ok(best<.8,R.id+' no legal entrance')
   queue.push(seed);reached[seed]=1
   for(let k=0;k<queue.length;k++){
     const i=queue[k],p=at(i)
     for(const j of [i-1,i+1,i-w,i+w]){
       if(j<0||j>=N||Math.abs(i%w-j%w)>1||!pass[j]||reached[j])continue
       const q=at(j),mid=new V((p.x+q.x)/2,o.y,(p.z+q.z)/2)
       if(!legitimate(c,mid,.32,false))continue
       reached[j]=1;queue.push(j)
     }
   }
   for(const prop of c.props)assert.ok(queue.some(i=>{const p=at(i);return Math.hypot(p.x-prop.p.x,p.z-prop.p.z)<2.28}),R.id+' unreachable interaction '+prop.id)
   for(const door of R.doors.filter(d=>!d.stairs)){
     assert.ok(queue.some(i=>{
       const p=at(i);return Math.abs((p.x-o.x-door.x)*door.dz+(p.z-o.z-door.z)*door.dx)<.98&&
         (p.x-o.x-door.x)*door.dx+(p.z-o.z-door.z)*door.dz>-.36
     }),R.id+' unreachable exit '+door.to)
   }
   for(const prop of c.blocks.slice(c.statics)){
     // All interactives are checked against static furniture, not just against their own smaller collider.
     for(const b of c.blocks.slice(0,c.statics))assert.ok(Math.abs(prop.x-b.x)>=prop.w+b.w-EPS||Math.abs(prop.z-b.z)>=prop.d+b.d-EPS,R.id+' prop overlaps decor')
   }
   for(const [i,role] of [...R.army].entries()){
     c.spawn(role,i,R.style==='stairs'?-3:i===0?0:i%2?-3:3,role==='K'?-8:R.style==='stairs'?-.42:-4+i*.62)
   }
   if(R.prop==='ambush'){c.spawn('a',12,-4,4);c.spawn('s',13,4,4)}
   for(const g of c.targets){
     guards++
     assert.ok(legitimate(c,g.home,.45,false),R.id+' home intersects decor: '+g.tag)
     assert.equal(g.home.x,g.p.x);assert.equal(g.home.z,g.p.z)
     assert.ok(Math.abs(g.home.y-c.floor(g.home.x,g.home.z))<EPS)
   }
 }
 assert.equal(guards,valuesGuardCount())
})
test('stairs rise to the matching storey and their rails/landings are reachable',()=>{
 let stairs=0
 for(const R of Object.values(rooms)){
   const c=build(R,true),o=c.origin
   for(const d of R.doors.filter(d=>d.stairs)){
     stairs++
     for(const lane of [-.87,0,.87]){
       const p=c.hero;p.x=o.x+lane;p.z=o.z-d.z
       for(let n=0;n<40;n++){
         p.z+=d.z>0?.27:-.27;c.collide(p,.32,true)
         assert.ok(legitimate(c,p,.32,false),R.id+' staircase collision')
        if(Math.abs(p.x-o.x)<.99&&Math.abs(p.z-o.z-d.z)<.30)break
       }
       assert.ok(Math.abs(p.x-o.x)<.99&&Math.abs(p.z-o.z-d.z)<.30,R.id+' blocked staircase')
       assert.ok(Math.abs(c.floor(p.x,p.z)-(o.y+d.stairs*5.5))<.215,R.id+' step to next storey is too tall')
     }
   }
 }
 assert.equal(stairs,8)
})
test('a castle cask has no use action and leaves a single pickup on return',()=>{
 const room=rooms.b0
 const first=build(room,true)
 const barrel=first.props.find(o=>o.kind==='barrel')
 assert.equal(barrel.fn,null)
 assert.equal(barrel.damage(),true)
 assert.equal(barrel.damage(),false)
 assert.ok(!first.api.taken)
 const back=build(room,true,first.save)
 assert.ok(!back.props.some(o=>o.kind==='barrel'))
 const drop=back.props.find(o=>o.caskLoot)
 assert.deepEqual(drop.p,barrel.p)
 drop.fn()
 assert.equal(back.api.taken,true);assert.equal(back.api.doses,1)
 const final=build(room,true,back.save)
 assert.ok(!final.props.some(o=>o.caskLoot||o.kind==='barrel'))
})
