const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),fs=require('node:fs'),vm=require('node:vm')
const read=file=>fs.readFileSync(__dirname+'/../'+file,'utf8')
function build(width,height){
  const events={},html=read('index.html')
  const art=html.slice(html.indexOf('const CoveArt='),html.indexOf('function buildHamlet(scene)'))
  let panel
  const element=()=>({
    children:[],classList:{add(){},remove(){},toggle(){}},style:{setProperty(){}},
    setAttribute(){},append(el){this.children.push(el)},remove(){},
    set innerHTML(v){if(v.includes('leave'))this.children.push(element(),element())},
    getContext(){return {save(){},restore(){},translate(){},fillRect(){},fillText(){}}}
  })
  const ctx={ke:T.MeshLambertMaterial,De:T.DoubleSide,islandSurface:x=>x,skyCycle:{},
    on:T.BoxGeometry,qn:T.CylinderGeometry,zn:T.IcosahedronGeometry,Ht:T.Color,Z:T.Vector3,
    Ve:T.Object3D,se:T.BufferGeometry,Wt:T.Float32BufferAttribute,re:T.Mesh,
    localStorage:{getItem(){},setItem(){}},GearKit:{sound(){}},
    document:{body:{...element(),append(el){panel=el}},createElement:element},
    innerWidth:width,innerHeight:height,addEventListener:(k,fn)=>events[k]=fn,removeEventListener:k=>delete events[k]}
  const api=vm.runInNewContext([art,...['arsenal.js','stock.js','stalls.js'].map(read),'({CoveArt,Stalls,Arsenal})'].join('\n;'),ctx)
  return {...api,events,get panel(){return panel}}
}
test('all twenty-one merchandise designs fit the shelves and project onto separate tappable tags',()=>{
  const keys=new Set()
  for(const [width,height] of [[720,332],[640,360],[1024,768]]){
    const env=build(width,height)
    for(const id of ['quay','wood','north']){
      const mesh=env.Stalls.build(T,env.CoveArt,id)
      if(id==='quay'){
        mesh.position.set(1404.24,9.3,2213.74)
        mesh.rotation.y=Math.atan(.5)
      }
      const goods=mesh.children.slice(2)
      assert.equal(goods.length,10)
      assert.equal(new Set(goods.map(g=>g.name)).size,10)
      for(const m of goods){
        keys.add(m.name)
        const b=new T.Box3().setFromObject(m),size=b.getSize(new T.Vector3())
        assert(size.x<=.762&&size.y<=.554&&size.z<=.681,m.name)
        assert(size.length()>.45)
      }
      const from=new T.PerspectiveCamera(42,width/height,.05,1100)
      from.position.set(1,6,9)
      const hero=new T.Group(),wallet={Дублон:50}
      let saved=0,done=false
      const film=env.Stalls.open(T,{id,mesh},from,hero,wallet,()=>saved++,()=>done=true)
      const camera=film.tick(1)
      assert(camera.shopFocus.y>.999)
      const local=mesh.worldToLocal(camera.position.clone())
      assert(local.distanceTo(new T.Vector3(0,3.59,6.1))<.0001)
      for(const [i,{x,y,z}] of env.Stalls.layout(id).entries()){
        const tag=env.panel.children[i+2].style
        const world=mesh.localToWorld(new T.Vector3(x,y-.115,z+.337)).project(camera)
        assert(Math.abs(parseFloat(tag.left)-(world.x+1)*50)<1e-6)
      }
      assert(!hero.visible)
      const rect=env.panel.children.slice(2).map(({style})=>{
        const w=parseFloat(style.width),h=parseFloat(style.height)
        const x=parseFloat(style.left)*width/100,y=parseFloat(style.top)*height/100
        return {left:x-w/2,right:x+w/2,top:y-h+.122*w,bottom:y+.122*w}
      })
      for(let i=0;i<rect.length;i++){
        const a=rect[i]
        assert(a.left>0&&a.right<width&&a.top>0&&a.bottom<height*.91)
        for(const b of rect.slice(i+1)){
          assert(a.left>b.right||a.right<b.left||a.top>b.bottom||a.bottom<b.top,JSON.stringify([i,a,b]))
        }
      }
      const button=env.panel.children[2]
      button.onclick();assert.equal(wallet.Дублон,50)
      button.onclick();assert.equal(wallet.Дублон,47);assert.equal(saved,1)
      const tea=env.panel.children[2+env.Stalls.layout(id).findIndex(g=>g.key==="tea")]
      const count=env.Arsenal.qty("tea")
      tea.onclick();tea.onclick()
      assert.equal(wallet.Дублон,29);assert.equal(saved,2)
      assert.equal(env.Arsenal.qty("tea"),count+1);assert.equal(env.Arsenal.state.teaUntil,undefined)
      env.events.keydown({code:'Escape',stopImmediatePropagation(){},preventDefault(){}})
      assert.equal(film.tick(.8),null)
      assert(hero.visible&&done&&!env.events.keydown)
    }
  }
  assert.equal(keys.size,21)
  for(const key of ['carbine','twin','cap','fire'])assert.ok(keys.has(key))
})
