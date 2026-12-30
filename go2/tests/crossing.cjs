const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')

function boot({hash='',islandSave=false,preload=false}={}){
 const nodes=[],keys=new Map(),reports={marked:[],prepared:[],routes:[],restored:0}
 const node=()=>({style:{},classList:{toggle(){}},remove(){this.removed=true},setAttribute(){},getContext:()=>({fillRect(){},fillText(){}})})
 const ctx={document:{createElement:node,querySelector:node,body:{append(item){nodes.push(item)}}},
   location:{hash,replace:target=>reports.routes.push(target)},
   Campaign:{destination:()=>islandSave?'#load-auto':'./winter.html#chapter:crossed',markWinter:v=>reports.marked.push(v),route:v=>v},
   Arsenal:{restore(){reports.restored++}},
   addEventListener:(type,fn)=>keys.set(type,fn),removeEventListener:(type,fn)=>{if(keys.get(type)===fn)keys.delete(type)},
   KordaScore:{prepare(){},enter(){}},createCheremsha:()=>new T.Group()}
 if(preload)ctx.go2Journey={prepare:name=>reports.prepared.push(name),loading:true}

 const code=['squall','passage-sets','crossing','prologue'].map(n=>fs.readFileSync(path.resolve(__dirname,'..',n+'.js'),'utf8')).join('\n;')
 const film=vm.runInNewContext(code+';WinterFilm',ctx)
 function group(parent,x=0,y=0,z=0){
   const obj=new T.Group()
   obj.position.set(x,y,z);parent.add(obj);return obj
 }
 const dog=new T.Group(),pair=()=>[group(dog),group(dog)],body=group(dog)
 const avatar={dog,body,legs:pair(),arms:pair(),tail:group(dog),eyes:pair(),head:group(dog)}
 let arrived=0
 const sounds=[]
 const show=film.passage(avatar,()=>arrived++,{tick(){},play:name=>sounds.push(name)},{
   T,plant:()=>new T.BoxGeometry(),paint:new T.MeshBasicMaterial(),box:()=>new T.Object3D(),rod(){},batch(){},group,cargo:group,port:group,sky:()=>()=>{},
   road(parent){const m=group(parent);m.userData.stop=group(m);return m},
   valley(parent){const m=group(parent);m.add(new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1));return m},
   coach(parent){return {bus:group(parent),drive(){}}},
   vessel(parent){const ship=group(parent);return {ship,flag:group(ship),radar:group(ship),load:group(ship)}},
   crossingWater:()=>({material:new T.MeshPhongMaterial(),seaState:{value:new T.Vector4()}})
 })
 return {show,dog,sounds,nodes,keys,reports,get arrived(){return arrived}}
}

test('north coast cut list carries the hero through the storm and hands off once',()=>{
 const m=boot(),{show,dog,sounds}=m
 const camera=new T.PerspectiveCamera(42,16/9,.06,160),scenes=new Set()
 let time=0
 for(const target of [0,4,8,11,15,19,23,27,32,37,40.5,43.9,45,48,49,52,54,55.5,57.9]){
   show.update(target-time,camera);time=target
   const scene=show.scene
   scenes.add(scene)
   assert.equal(dog.parent,scene)
   scene.updateMatrixWorld(true)
   scene.traverse(m=>assert.ok(m.matrixWorld.elements.every(Number.isFinite),scene.name))
   assert.ok(camera.projectionMatrix.elements.every(Number.isFinite))
 }
 assert.equal(scenes.size,15)
 assert.ok(sounds.includes('thunder')&&sounds.includes('foghorn'))
 assert.equal(m.arrived,0)
 show.update(.2,camera);show.update(.2,camera)
 assert.equal(m.arrived,1)
})

test('early escape during the storm hands off once to the prepared island',()=>{
 const m=boot({preload:true}),c=new T.PerspectiveCamera()
 m.show.update(.1,c)
 const key=m.keys.get('keydown'),skip=m.nodes.find(n=>n.className.includes('crossingSkip'))
 assert.equal(m.arrived,0)
 key({code:'Escape',stopImmediatePropagation(){},preventDefault(){}})
 skip.onclick({stopPropagation(){}})
 assert.equal(m.arrived,0,'input should defer completion until the next game tick')
 m.show.update(.016,c);m.show.update(.016,c)
 assert.equal(m.arrived,1)
 assert.equal(m.show.ended,true)
 assert.equal(skip.removed,true)
 assert.equal(m.keys.size,0)
 assert.deepEqual(m.reports.marked,['voyage'])
 assert.deepEqual(m.reports.prepared,['./#arrival'])
 assert.equal(m.reports.restored,1)
})
test('skipping the voyage before pressing its play button still boards and hands off once',()=>{
 const m=boot({hash:'#voyage',preload:true}),c=new T.PerspectiveCamera()
 assert.equal(m.reports.prepared.length,0)
 const skip=m.nodes.find(n=>n.className.includes('crossingSkip'))
 skip.onclick({stopPropagation(){}})
 m.show.update(.016,c)
 assert.equal(m.arrived,1)
 assert.equal(m.reports.prepared.length,1)
 assert.equal(m.reports.restored,1)
 assert(m.nodes.every(n=>n.removed))
})
test('skipping or completing the replay from an island profile returns to its own save',()=>{
 for(const bypass of [true,false]){
   const m=boot({hash:'#voyage',islandSave:true,preload:true}),c=new T.PerspectiveCamera()
   if(bypass)m.nodes.find(n=>n.className.includes('crossingSkip')).onclick({stopPropagation(){}})
   else m.nodes.find(n=>n.className==='playCrossing').onclick()
   m.show.update(.1,c);m.show.update(60,c);m.show.update(.1,c)
   assert.equal(m.arrived,0,'replay must not call the new-arrival handoff')
   assert.equal(m.show.ended,true)
   assert.deepEqual(m.reports.routes,['./#load-auto'])
   assert.deepEqual(m.reports.marked,[])
   assert.deepEqual(m.reports.prepared,[])
   assert.equal(m.reports.restored,0,'existing bag must not be reset')
 }
})
