const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')

test('north coast cut list carries the hero through the storm and hands off once',()=>{
 const node=()=>({style:{},classList:{toggle(){}},remove(){},getContext:()=>({fillRect(){},fillText(){}})})
 const ctx={document:{createElement:node,querySelector:node,body:{append(){}}},location:{hash:''},
   KordaScore:{prepare(){},enter(){}},createCheremsha:()=>new T.Group()}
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
 assert.equal(arrived,0)
 show.update(.2,camera);show.update(.2,camera)
 assert.equal(arrived,1)
})
