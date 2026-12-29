const test=require('node:test'),assert=require('node:assert/strict')
const script=require('node:fs').readFileSync(__dirname+'/../arsenal.js','utf8')
function boot(data={}){
 const localStorage={getItem:k=>data[k],setItem:(k,v)=>data[k]=v}
 return require('node:vm').runInNewContext(script+';Arsenal',{localStorage})
}
test('locked guns cannot fire or load, a shared reserve cannot fill two magazines for free',()=>{
 const data={},a=boot(data)
 assert.equal(a.weapon,0)
 assert.equal(a.allowed(2),false)
 assert.equal(Object.keys(a.state.bag).length,0)
 a.give('ammo',21)
 assert.equal(a.reload(1,17),0)
 assert.equal(a.fire(1),false)
 a.give('pistol');a.give('uzi')
 assert.equal(a.reload(1,17),17)
 assert.equal(a.reload(3,32),4)
 assert.equal(a.qty('ammo'),0)
 for(let i=0;i<4;i++)assert.equal(a.fire(3),true)
 assert.equal(a.fire(3),false)
 assert.equal(a.reload(3,32),0)
 a.select(1);a.fire(1)
 const b=boot(data)
 assert.equal(b.weapon,1)
 assert.equal(b.clips[1],16)
 b.give('ammo',2)
 assert.equal(b.reload(1,17),17)
 assert.equal(b.qty('ammo'),1)
})
test('mission grants are idempotent and all throws run out separately',()=>{
 const a=boot()
 for(const n of [2,3,4,5,6])a.reward(n)
 const data=JSON.stringify(a.state)
 for(const n of [2,3,4,5,6])a.reward(n)
 assert.equal(JSON.stringify(a.state),data)
 assert.equal(a.qty('ammo'),98)
 for(const [i,id] of a.throws.entries()){
   a.give(id,1)
   const n=a.qty(id)
   for(let j=0;j<n;j++)assert.equal(a.toss(i),true)
   assert.equal(a.toss(i),false)
   assert.equal(a.qty(id),0)
 }
})
test('only equipped gear absorbs damage and remaining durability survives changing outfits',()=>{
 const a=boot()
 for(const id of ['hide','helm','gold','snow']){a.give(id);a.wear(id)}
 assert.equal(a.protection,12)
 a.absorb();a.wear('hide');assert.equal(a.protection,5)
 a.wear('hide');assert.equal(a.protection,2)
 a.wear('gold');assert.equal(a.protection,11)
 for(let j=0;j<11;j++)assert.equal(a.absorb(),true)
 assert.equal(a.absorb(),false)
 assert.equal(a.qty('gold'),0)
 assert.equal(a.outfit.feet,'snow')
})
test('shops require funds and do not charge twice for intact equipment',()=>{
 const a=boot()
 assert.equal(a.buy('steel',16),0)
 assert.equal(a.buy('steel',17),17)
 assert.equal(a.buy('steel',23),0)
 assert.equal(a.buy('ammo',3),3)
 assert.equal(a.qty('ammo'),20)
})
test('a saved four-slot loadout gains two empty magazines and keeps grenade icon IDs',()=>{
 const T=require('three'),data={}
 const old=boot(data)
 old.give('pistol');old.give('ammo',30);old.reload(1,17);old.select(1)
 old.state.clips.length=4;old.persist()
 const a=boot(data)
 assert.deepEqual([...a.clips],[0,17,0,0,0,0])
 assert.equal(a.weapon,1)
 assert.equal(a.gunIcon(4),'revolver')
 assert.equal(a.gunIcon(5),'volley')
 assert.equal(a.buy('revolver',26),26)
 assert.equal(a.buy('volley',30),30)
 a.reload(4,6);a.reload(5,9)
 assert.equal(a.clips[5],7)
 const shots=[],origin=new T.Vector3(),axis=new T.Vector3(0,0,1)
 const trigger=i=>a.shoot(i,origin,axis,null,()=>new T.Mesh(),null,shots)
 assert.equal(trigger(4),1);assert.equal(shots[0].damage,3)
 assert.equal(trigger(5),3)
 assert.ok(shots[2].dir.x*shots[3].dir.x<0)
 assert.notEqual(shots[1].p,shots[2].p)
 assert.equal(trigger(5),3)
 assert.equal(trigger(5),1)
 assert.equal(trigger(5),0)
 assert.equal(boot(data).clips[4],5)
 assert.equal(boot(data).clips[5],0)
})
test('the shore and inland attack loops both finish a shot and start their cooldown',()=>{
 const T=require('three'),code=require('node:fs').readFileSync(__dirname+'/../index.html','utf8')
 for(const inland of [false,true])for(const slot of [1,3,4,5]){
   const a=boot(),shot=[],effects=[]
   a.give(a.guns[slot]);a.give('ammo',18);a.reload(slot,6)
   const start=code.indexOf(inland?'function Kt(_) {':'function G(nt){\n const St=lt')
   const end=code.indexOf(inland?'function jt(_) {':'function ut(nt){',start)
   assert(start>0&&end>start)
   const muzzle={getWorldPosition:()=>new T.Vector3(1,.8,1)}
   const audio=s=>{effects.push(s)}
   const particles=()=>{effects.push('shell')}
   const world={frighten:()=>{effects.push('birds')}}
   const cfg={interval:.51},mt=inland?a.clips:{core:null}
   const env={Arsenal:a,Q:inland?muzzle:audio,lt:inland?1:muzzle,mt,et:{core:null},Hi:T.Vector3,Qn:T.Vector3,
     j:slot,st:slot,t:{},m:new T.Vector3(),n:()=>new T.Mesh(),V:0,B:0,N:particles,bt:particles,
     O:audio,keep:null,A:world,p:world,F:shot,k:shot,P:a.clips,K:cfg,dt:cfg,Lt(){},Nt(){}}
   const fire=require('node:vm').runInNewContext('('+code.slice(start,end)+')',env)
   fire(new T.Vector3(1,.8,6))
   assert.equal(shot.length,slot===5?3:1)
   assert.equal(inland?env.V:env.B,cfg.interval)
   assert.equal(inland?env.L:env.W,6-shot.length)
   assert.equal(effects.length,3)
 }
})
test('tea is stored, persists across reloads and extends an active boost only on use',()=>{
 const data={},shop=boot(data)
 assert.equal(shop.buy('tea',1),0)
 assert.equal(shop.qty('tea'),0)
 assert.equal(shop.buy('tea',2),2)
 assert.equal(shop.buy('tea',4),2)
 assert.equal(shop.state.teaUntil,undefined)
 const pack=boot(data)
 assert.equal(pack.qty('tea'),2)
 const now=Date.now()
 assert.ok(pack.drinkTea())
 const end=pack.state.teaUntil
 assert.ok(end>=now+180000&&end<=Date.now()+180000)
 const resumed=boot(data)
 assert.equal(resumed.qty('tea'),1)
 assert.ok(resumed.drinkTea())
 assert.equal(resumed.state.teaUntil,end+180000)
 assert.equal(resumed.drinkTea(),false)
 assert.equal(boot(data).qty('tea'),0)
 assert.equal(boot(data).state.teaUntil,end+180000)
})
test('coastal and inland land speed bonuses expire and ignore brush with a coat',()=>{
 const a=boot()
 const speed=()=>Number((8.8*a.landSpeed(true,0)).toFixed(4))
 assert.equal(speed(),8.8)
 a.outfit.feet='boots'
 assert.equal(speed(),9.68)
 a.state.teaUntil=Date.now()+10000
 assert.equal(speed(),11.4224)
 a.state.teaUntil=0
 assert.equal(speed(),9.68)
 assert.equal(a.landSpeed(false,.24),.76)
 a.outfit.body='coat'
 assert.equal(a.landSpeed(false,.24),1)
})
