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
 assert.equal(a.qty('ammo'),41)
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
 assert.equal(a.qty('ammo'),8)
})
test('a saved four-slot loadout gains four empty magazines and keeps grenade icon IDs',()=>{
 const T=require('three'),data={}
 const old=boot(data)
 old.give('pistol');old.give('ammo',30);old.reload(1,17);old.select(1)
 old.state.clips.length=4;old.persist()
 const a=boot(data)
 assert.deepEqual([...a.clips],[0,17,0,0,0,0,0,0])
 assert.equal(a.weapon,1)
 assert.equal(a.gunIcon(4),'revolver')
 assert.equal(a.gunIcon(5),'volley')
 assert.equal(a.buy('revolver',60),60)
 assert.equal(a.buy('volley',69),69)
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
 for(const inland of [false,true])for(const slot of [1,3,4,5,6,7]){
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
   const rules=require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname+'/../combat-rules.js','utf8')+';CombatRules')
   const env={Arsenal:a,CombatRules:rules,FieldStealth:{noise(){}},Q:inland?muzzle:audio,lt:inland?1:muzzle,mt,et:{core:null},Hi:T.Vector3,Qn:T.Vector3,
     j:slot,st:slot,t:{},m:new T.Vector3(),n:()=>new T.Mesh(),V:0,B:0,N:particles,bt:particles,
     O:audio,keep:null,A:world,p:world,F:shot,k:shot,P:a.clips,K:cfg,dt:cfg,Lt(){},Nt(){}}
   const fire=require('node:vm').runInNewContext('('+code.slice(start,end)+')',env)
   fire(new T.Vector3(1,.8,6))
   assert.equal(shot.length,slot===5?3:slot===7?5:1)
   assert.equal(inland?env.V:env.B,cfg.interval)
   assert.equal(inland?env.L:env.W,6-(slot===5?3:1))
   assert.equal(effects.length,3)
 }
})
test('Zhivchik persists, guards once and expires after 20 simulation seconds',()=>{
 const data={},shop=boot(data)
 assert.equal(shop.buy('tea',17),0)
 assert.equal(shop.buy('tea',18),18)
 shop.chest({},.08);assert.equal(shop.qty('tea'),1)
 shop.chest({},.079);assert.equal(shop.qty('tea'),2)
 const pack=boot(data)
 assert.ok(pack.drink());assert.equal(pack.drink(),false)
 assert.equal(pack.qty('tea'),1)
 assert.equal(pack.absorb(),true);assert.equal(pack.absorb(),false)
 pack.advanceEnergy(0);assert.equal(pack.state.energy,20)
 pack.advanceEnergy(12)
 const resumed=boot(data)
 assert.equal(resumed.state.energy,8)
 assert.equal(resumed.power(3),6)
 for(let i=0;i<480;i++)resumed.advanceEnergy(1/60)
 assert.equal(resumed.power(3),3)
 assert.ok(resumed.drink())
 assert.equal(boot(data).qty('tea'),0)
})
test('coastal and inland land speed bonuses expire and ignore brush with a coat',()=>{
 const a=boot()
 const speed=()=>Number((8.8*a.landSpeed(true,0)).toFixed(4))
 assert.equal(speed(),8.8)
 a.outfit.feet='boots'
 assert.equal(speed(),9.68)
 a.give("tea");a.drink()
 assert.equal(speed(),13.552)
 a.advanceEnergy(20)
 assert.equal(speed(),9.68)
 assert.equal(a.landSpeed(false,.24),.76)
 a.outfit.body='coat'
 assert.equal(a.landSpeed(false,.24),1)
})
test('crafting spends real ingredients once and persists the resulting drink',()=>{
 const data={},a=boot(data)
 let doses=0
 const med={give(n){doses+=n}}
 a.give('berry',4)
 assert.equal(a.craft('berry',med),false)
 assert.equal(a.qty('berry'),4)
 a.give('berry',1)
 assert.equal(a.craft('berry',null),false)
 assert.equal(a.craft('berry',med),true)
 assert.equal(a.craft('berry',med),false)
 assert.equal(doses,1)
 a.give('apple',4)
 assert.equal(a.craft('apple'),false)
 assert.equal(a.qty('apple'),4)
 a.give('apple',1)
 assert.equal(a.craft('apple'),true)
 assert.equal(a.craft('apple'),false)
 const b=boot(data)
 assert.equal(b.qty('berry')+b.qty('apple'),0)
 assert.equal(b.qty('tea'),1)
})
test('a fresh ordinary sahur survives precisely one club strike, even with Zhivchik',()=>{
 const a=boot()
 for(const energy of [0,20])for(const hp of [3,4,6]){
  a.state.energy=energy
  const g={hp}
  g.hp-=a.melee(g,3)
  assert.ok(g.hp>0)
  assert.ok(g.hp-a.melee(g,3)<=0)
 }
})
test('sewing makes regular clothing, never armor or duplicate gear',()=>{
 const a=boot()
 a.give('hemp',7)
 assert.equal(a.sew('steel'),false)
 assert.equal(a.sew('cap'),true)
 assert.equal(a.sew('cap'),false)
 assert.equal(a.sew('coat'),true)
 assert.equal(a.sew('boots'),false)
 assert.equal(a.qty('hemp'),1)
})
test('legacy worn armour regains missing durability without repairing damaged gear',()=>{
 const a=boot()
 a.restore({bag:{helm:1,steel:1},clips:[],wear:{head:'helm',body:'steel'},hp:{steel:2}})
 assert.equal(a.protection,4)
 a.absorb();assert.equal(a.protection,3)
 a.absorb();assert.equal(a.protection,2)
 a.restore({bag:{gold:1},clips:[],wear:{body:'gold'}})
 assert.equal(a.protection,10)
})
test('new clothes are sewn once, equip independently and survive a reload',()=>{
 const data={},a=boot(data)
 a.give('hemp',10)
 for(const id of ['beret','stripe','slicker']){
  assert.equal(a.sew(id),true)
  assert.equal(a.sew(id),false)
  a.wear(id)
 }
 assert.equal(a.qty('hemp'),0)
 const b=boot(data)
 assert.equal(b.outfit.head,'beret')
 assert.equal(b.outfit.body,'slicker')
 assert.equal(b.landSpeed(false,.25),1)
 b.wear('stripe')
 assert.equal(b.landSpeed(false,.25),.75)
 assert.equal(b.protection,0)
})
test('new guns share reserves and retain their own clips and selection',()=>{
 const a=boot(),T=require('three'),shots=[]
 a.give('ammo',14)
 for(const i of [6,7]){
  assert.ok(a.buy(a.guns[i],100))
  a.select(i)
  a.reload(i,i===6?12:2)
  a.shoot(i,new T.Vector3(),new T.Vector3(0,0,1),null,()=>new T.Mesh(),null,shots)
 }
 assert.equal(a.qty('ammo'),0)
 assert.equal(shots[0].damage,2)
 assert.equal(shots.length,6)
 assert.equal(new Set(shots.map(s=>s.dir.x)).size,5)
 assert.ok(shots[0].life*shots[0].speed>4*shots[1].life*shots[1].speed)
 const b=boot()
 b.restore(JSON.parse(JSON.stringify(a.state)))
 assert.equal(b.weapon,7)
 assert.deepEqual([...b.clips.slice(6)],[11,1])
})
test('valid legacy inventory without magazine history keeps items, gear and thermal hearts across startup',()=>{
 const data={'go2.armory.1':JSON.stringify({bag:{berry:17,helm:1},wear:{head:'helm'},hp:{helm:1},thermalHearts:6})};
 const input=JSON.parse(data['go2.armory.1']);
 assert.equal(require('../save-store.js').validateValue('go2.armory.1',JSON.stringify(input)),true);
 const a=boot(data);assert.equal(a.qty('berry'),17);assert.equal(a.qty('helm'),1);
 assert.equal(a.state.thermalHearts,6);assert.equal(a.state.wear.head,'helm');
 assert.equal(a.state.hp.helm,1);assert.deepEqual([...a.clips],Array(8).fill(0));
 assert.equal(boot(data).qty('berry'),17);
});
test('existing snapshots keep only the club once and preserve inventory and earned rewards',()=>{
 const data={},a=boot(data)
 for(let n=2;n<=6;n++)a.reward(n)
 a.give('berry',9);a.give('carbine');a.give('twin');a.reload(1,17);a.select(1)
 const old=JSON.parse(JSON.stringify(a.state));delete old.loadoutVersion
 data['go2.armory.1']=JSON.stringify(old)
 for(const b of [boot(data),a]){
   if(b===a)b.restore(old)
   for(let n=2;n<=6;n++)b.reward(n)
   assert.equal(b.weapon,2);assert.equal(b.qty('club'),1)
   for(const id of [...b.guns,...b.throws,'ammo'])if(id!=='club')assert.equal(b.qty(id),0)
   assert(b.clips.every(x=>x===0));assert.equal(b.qty('berry'),9);assert.equal(b.qty('gold'),1)
   b.give('pistol');b.give('ammo',5);b.reload(1,17);b.select(1)
   const next=boot(data);assert.equal(next.weapon,1);assert.equal(next.clips[1],5)
 }
})
