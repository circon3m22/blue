const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')

function boot({hash='',islandSave=false,preload=false}={}){
 const nodes=[],keys=new Map(),reports={marked:[],prepared:[],routes:[],restored:0}
 const node=()=>({style:{},classList:{toggle(){}},remove(){this.removed=true},setAttribute(){},getContext:()=>({fillRect(){},fillText(){}})})
 const fade=node()
 const ctx={document:{createElement:node,querySelector:id=>id==="#fadeWinter"?fade:node(),body:{append(item){nodes.push(item)}}},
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
 return {show,fade,dog,sounds,nodes,keys,reports,get arrived(){return arrived}}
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
 show.update(.05,camera)
 assert.equal(m.fade.style.backgroundColor,'#000')
 assert.equal(m.fade.style.opacity,1)
 show.update(2.98,camera)
 assert.equal(m.arrived,0)
 show.update(.03,camera);show.update(.2,camera)
 assert.equal(m.arrived,1)
})


const keys=['Escape','Enter','Space','KeyE','KeyQ','ArrowRight']
function attempts(m){
 const handler=m.keys.get('keydown')
 for(const code of keys){
   let stopped=false,prevented=false
   handler({code,stopImmediatePropagation(){stopped=true},preventDefault(){prevented=true}})
   assert(stopped&&prevented,'active film must own '+code)
 }
 assert(!m.nodes.some(n=>/skip/i.test(n.className)),'no skip button')
}
test('arbitrary keys during the voyage do not advance or shorten the film',()=>{
 const m=boot({preload:true}),c=new T.PerspectiveCamera()
 m.show.update(.1,c);const start=m.show.scene
 attempts(m);m.show.update(.016,c);attempts(m);m.show.update(.016,c)
 assert.equal(m.show.scene,start);assert.equal(m.arrived,0);assert.equal(m.show.ended,false)
 // Simulate each authored second; while the prepared island is late, the
 // underwater shot persists up to its fixed 24-second bound.
 for(let t=0;t<57;t++){m.show.update(1,c);assert.equal(m.arrived,0)}
 attempts(m)
 for(let t=0;t<23;t++){m.show.update(1,c);assert.equal(m.arrived,0)}
 for(let i=0;i<8;i++)m.show.update(1,c)
 assert.equal(m.arrived,1)
 assert.equal(m.show.ended,true)
 assert.equal(m.keys.size,0)
 assert.deepEqual(m.reports.marked,['voyage'])
 assert.deepEqual(m.reports.prepared,['./#arrival'])
 assert.equal(m.reports.restored,1)
})
test('selected voyage waits for Play, then runs the full natural timeline',()=>{
 const m=boot({hash:'#voyage',preload:true}),c=new T.PerspectiveCamera()
 assert.equal(m.reports.prepared.length,0)
 attempts(m);m.show.update(90,c);assert.equal(m.arrived,0)
 assert.equal(m.reports.prepared.length,0)
 const play=m.nodes.find(n=>n.className==='playCrossing')
 assert(play)
 // Keyboard activation of this deliberate Play control is not swallowed.
 let blocked=false;m.keys.get('keydown')({code:'Enter',target:play,stopImmediatePropagation(){blocked=true},preventDefault(){blocked=true}})
 assert(!blocked)
 play.onclick();play.onclick()
 attempts(m);m.show.update(.016,c);assert.equal(m.arrived,0)
 m.show.update(61,c);m.show.update(.1,c)
 assert.equal(m.arrived,1);assert.equal(m.reports.prepared.length,1)
 assert.equal(m.reports.restored,1);assert(m.nodes.every(n=>n.removed))
})
test('natural replay from an island profile returns to its own save without shortening the scene',()=>{
 const m=boot({hash:'#voyage',islandSave:true,preload:true}),c=new T.PerspectiveCamera()
 attempts(m);m.show.update(60,c);assert.equal(m.show.ended,false)
 m.nodes.find(n=>n.className==='playCrossing').onclick()
 attempts(m);m.show.update(.1,c);assert.equal(m.reports.routes.length,0)
 m.show.update(61,c);m.show.update(.1,c)
 assert.equal(m.arrived,0,'replay must not call the new-arrival handoff')
 assert.equal(m.show.ended,true)
 assert.deepEqual(m.reports.routes,['./#load-auto'])
 assert.deepEqual(m.reports.marked,[])
 assert.deepEqual(m.reports.prepared,[])
 assert.equal(m.reports.restored,0,'existing bag must not be reset')
})
