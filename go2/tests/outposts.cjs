const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('three'),code=fs.readFileSync(__dirname+'/../raids.js','utf8');
function boot(stealth){return vm.runInNewContext(code+';SahurRaids',{KordaScore:{combat(){}},
  FieldStealth:stealth||{perceive(){return {detected:false}},corpseSight(){return null}}})}
const terrain={height:(x,z)=>12 + .04*Math.sin(x*.2)*Math.cos(z*.2),safe:()=>true};
function setup(prior,clock=1000000,hooks={}){
 let state=prior||{},raids=boot(hooks.stealth),time=clock;
 const data=raids.survey(state.outposts,()=>.14,terrain);let rewards=0,rescues=0,air=0,cleared=0;
 const art=draw=>{const check=(...args)=>assert.ok(args.flat().every(Number.isFinite));draw({box:check,rod:check,bud:check,cone:check,pole:check,tri:check});return new T.Group()}
 const world=raids.build(T,{art,layout:data},{state,root:new T.Group(),floor:terrain.height,save(){},say(){},now:()=>time,
  hp:()=>3,clock:()=>2,fighter(role,group){let root=new T.Group();group.add(root);return {role,root,p:root.position,ring:{},ray:{},pose(){}}},
  fight(){},reward(){rewards++},rescued(){rescues++},airRaid(){air++},cleared(){cleared++},...hooks})
 return {state,world,raids,get counters(){return {rewards,rescues,air,cleared}},advance:(ms)=>time+=ms,get time(){return time}}
}
function kill(world,c){for(const g of c.units){if(!g.hp)continue;g.hp=0;g.silentKill=true;world.struck(g)}}
test('new sites selected against the supplied native-safe mask, separated and stable across serialized layout',()=>{
 const a=setup(),camps=a.world.camps;
 assert.ok(camps.length>=12);assert.equal(camps.filter(c=>c.spec.size==='large').length,4);
 for(let i=0;i<camps.length;i++)for(let j=i+1;j<camps.length;j++)assert.ok(camps[i].center.distanceTo(camps[j].center)>=60);
 const copy=setup(JSON.parse(JSON.stringify(a.state)));
 assert.equal(JSON.stringify(copy.state.outposts.map(x=>[x.id,x.x,x.z,x.turn])),JSON.stringify(a.state.outposts.map(x=>[x.id,x.x,x.z,x.turn])));
 const restricted=boot().survey(null,()=>.14,{...terrain,safe:(x,z)=>x<1100});
 assert.ok(restricted.slice(5).every(c=>c.x<1100));
});
test('native large base: quiet strike stays quiet, audible combat triggers one ground reinforcement and one skebob call',()=>{
 const a=setup(),{world}=a,c=world.camps.find(c=>c.spec.size==='large'),p=c.center.clone();
 world.update(p,.05,true,false);assert.equal(c.units.length,6);
 const g=c.units[0];g.hp=0;g.silentKill=true;world.struck(g);assert.equal(c.data.alarm,false);
 const guard=c.units[1];assert.equal(world.signalNoise(guard.p,5,'step'),0);
 assert.equal(world.signalNoise(guard.p,5,'body'),0);
 assert.equal(world.signalNoise(guard.p,5,'shot'),1);
 a.advance(11000);world.update(p,.05,true,false);assert.equal(c.data.waves,1);
 assert.equal(c.units.length,9);assert.equal(c.data.airRaid,false);
 const incoming=c.units.filter(g=>g.arrival);assert.equal(incoming.length,3);
 assert.ok(incoming.every(g=>Math.hypot(g.p.x-c.center.x,g.p.z-c.center.z)>c.radius&&g.p.distanceTo(p)>10));
 const before=incoming[0].p.clone();for(let i=0;i<30;i++)world.update(p,.05,true,false);
 assert.ok(before.distanceTo(incoming[0].p)>2.0);
 assert.ok(incoming[0].p.distanceTo(p)<before.distanceTo(p));
 assert.ok(c.data.arrivalRoutes.every(path=>Array.isArray(path)&&path.length>5));
 a.advance(10000);world.update(p,.05,true,false);assert.equal(a.counters.air,1);assert.equal(c.data.airRaid,true);
 a.advance(90000);world.update(p,.05,true,false);assert.equal(c.units.length,9);assert.equal(a.counters.air,1);
 const resumed=setup(JSON.parse(JSON.stringify(a.state)),a.time),other=resumed.world.camps.find(x=>x.id===c.id);
 resumed.world.update(other.center,.05,true,false);assert.equal(other.data.alarm,true);assert.equal(other.units.length,8);
});
test('reoccupation needs three minutes away, survives cold restart, and never recaptures rescued civilians',()=>{
 const a=setup(),{world}=a,c=world.camps[0];world.update(c.center,.05,true,false);kill(world,c);
 assert.equal(world.claim(c),true);assert.equal(world.claim(c),false);
 assert.equal(world.releaseCaptive(c,0),true);assert.equal(world.releaseCaptive(c,0),false);
 const away=c.center.clone();away.x+=100;
 assert.equal(c.data.cleared,false);assert.equal(c.data.respawnAt,0);
 a.advance(300000);world.update(c.center,.05,true,false);assert.equal(c.data.cycle,0);
 world.update(away,.05,true,false);assert.equal(c.data.respawnAt,a.time+180000);
 a.advance(140000);world.update(c.center,.05,true,false);assert.equal(c.data.respawnAt,0);
 world.update(away,.05,true,false);a.advance(90000);
 const b=setup(JSON.parse(JSON.stringify(a.state)),a.time),camp=b.world.camps[0];
 b.world.update(away,.05,true,false);assert.equal(camp.data.cycle,0);
 b.advance(90001);b.world.update(away,.05,true,false);assert.equal(camp.data.cycle,1);
 b.world.update(camp.center,.05,true,false);assert.equal(camp.units.length,camp.roles.length);
 assert.equal(camp.data.rescued,camp.prisonMask);assert.equal(b.world.releaseCaptive(camp,0),false);
 assert.equal(b.world.claim(camp),false);assert.equal(b.counters.rescues,0);assert.equal(b.counters.rewards,0);
 assert.equal(a.counters.rewards,1);assert.equal(a.counters.rescues,1);
});
test('an overdue reoccupation never spawns enemies on a returning player, including after reload',()=>{
 const a=setup(),w=a.world,c=w.camps[0],away=c.center.clone().add(new T.Vector3(c.radius+50,0,0));
 w.update(c.center,.05,true,false);kill(w,c);w.releaseCaptive(c,0);
 w.update(away,.05,true,false);assert.equal(c.data.respawnAt,a.time+180000);
 for(const offset of [180000,240000]){
   const b=setup(JSON.parse(JSON.stringify(a.state)),a.time+offset),camp=b.world.camps[0];
   b.world.update(camp.center,.05,true,false);
   assert.equal(camp.data.cycle,0);assert.equal(camp.data.respawnAt,0);assert.equal(camp.units.length,0);
   b.world.update(away,.05,true,false);assert.equal(camp.data.respawnAt,b.time+180000);
   b.advance(179999);b.world.update(away,.05,true,false);assert.equal(camp.data.cycle,0);
   b.advance(1);b.world.update(away,.05,true,false);assert.equal(camp.data.cycle,1);
 }
});
test('migration honours prior rescues and does not instantly repopulate at an old deadline',()=>{
 const a=setup(),c=a.world.camps[0],d=c.data;
 delete d.occupationVersion;delete d.temporary;d.dead=c.full;d.rescued=0;d.everRescued=1;d.respawnAt=a.time-100;
 const b=setup(JSON.parse(JSON.stringify(a.state)),a.time),s=b.world.camps[0];
 b.world.update(s.center,.05,true,false);assert.equal(s.data.respawnAt,0);
 assert.equal(s.data.temporary,true);assert.equal(s.data.rescued,1);assert.equal(s.data.cycle,0)
});
test('permanent clearing requires every hostile structure, all guards and all captive releases, persists on reload',()=>{
 const a=setup(),{world}=a,c=world.camps.find(c=>c.spec.size==='large');world.update(c.center,.05,true,false);
 const other=world.camps.find(x=>x!==c),preserved=other.structures.map(s=>s.data.hp);
 const first=c.structures[0];assert.equal(world.hitStructures(first.p,'paw',5,.1),0);
 assert.ok(world.hitStructures(first.p,'fire',1,.1)>0);
 a.advance(9000);world.update(c.center,.05,true,false);assert.ok(first.data.hp<first.max);
 kill(world,c);for(const q of c.prisoners)assert.equal(world.releaseCaptive(c,q.i),true);
 assert.equal(c.data.cleared,false);
 for(const s of c.structures)while(s.data.hp>0)world.hitStructures(s.p,'blast',5,.1);
 assert.ok(c.data.cleared);assert.equal(world.status(c.center).buildingsRemaining,0);assert.equal(a.counters.cleared,1);
 assert.deepEqual(other.structures.map(s=>s.data.hp),preserved);
 const b=setup(JSON.parse(JSON.stringify(a.state)),a.time+1000000),after=b.world.camps.find(x=>x.id===c.id);
 b.world.update(after.center.clone().add(new T.Vector3(100,0,0)),.05,true,false);
 b.world.update(after.center,.05,true,false);
 assert.equal(after.data.cleared,true);assert.equal(after.units.length,0);assert.equal(b.world.releaseCaptive(after,0),false);
 assert.equal(b.world.claim(after),true);assert.equal(b.world.claim(after),false);
});
test('all districts lose cover on impact, save rubble and celebrate only once',()=>{
 const seen=[]
 const a=setup(undefined,1000,{liberate:c=>{seen.push(c.id);return true}})
 for(const c of a.world.camps){
   const w=a.world
   w.update(c.center,.05,true,false);kill(w,c)
   for(const q of c.prisoners)w.releaseCaptive(c,q.i)
   for(const s of c.structures){
     const left=s.p.clone(),right=s.p.clone()
     left.x-=s.r+.05;right.x+=s.r+.05;left.y++;right.y++
     assert(w.trace(left,right)<1)
     assert.equal(w.hitStructures(s.p,'explosion',0,.1),0)
     assert(w.hitStructures(s.p,'explosion',6,.1)>0)
     assert.equal(s.data.hp,0);assert.equal(s.mesh.visible,false)
     assert.equal(w.trace(left,right),1)
     const free=s.p.clone();w.contact(free)
     assert(free.distanceTo(s.p)<.001)
   }
   assert(c.data.cleared)
   w.update(c.center,.05,true,false);w.celebrate(c,2,.05)
   assert(c.freeFlag.visible&&!c.flag.visible&&c.prisoners.every(q=>q.actor.visible))
   w.update(c.center,.05,true,false)
 }
 assert.equal(seen.length,a.world.camps.length)
 const b=setup(JSON.parse(JSON.stringify(a.state)),2000,{liberate:()=>assert.fail('duplicate liberation')})
 for(const c of b.world.camps){
   b.world.update(c.center,.05,true,false)
   assert(c.data.cleared&&c.structures.every(s=>!s.mesh.visible))
 }
})
test('unattended burning settles before another hit even at clock zero',()=>{
 const a=setup(undefined,0),w=a.world,c=w.camps[0],s=c.structures[0]
 w.update(c.center,.05,true,false);w.hitStructures(s.p,'fire',1,.1)
 a.advance(3000);w.hitStructures(s.p,'fire',1,.1)
 assert(Math.abs(s.max-s.data.hp-3.9)<1e-6)
 a.advance(6000);w.update(c.center,.05,true,false)
 assert.equal(s.data.hp,0)
})
test('a glimpse fades behind cover, sustained sight raises the alarm',()=>{
 let exposed=true
 const stealth={perceive:()=>({detected:exposed,visible:exposed}),corpseSight:()=>null}
 const {world}=setup(undefined,1,{stealth}),c=world.camps[0]
 const step=()=>world.update(c.center,.05,true,false)
 step();assert.ok(!c.data.alarm)
 exposed=false
 for(let i=0;i<12;i++)step()
 assert.ok(!c.data.alarm);assert.equal(c.units[0].suspicion,0)
 exposed=true
 for(let i=0;i<12;i++)step()
 assert.ok(c.data.alarm)
})

test('liberation film waits for the last attached airborne wave to end',()=>{
 let active=true;
 const {world,counters}=setup(undefined,1,{airborne:()=>active}),c=world.camps[0];
 world.update(c.center,.05,true,false);c.data.airRaid=true;
 kill(world,c);for(const q of c.prisoners)world.releaseCaptive(c,q.i);
 for(const s of c.structures)world.hitStructures(s.p,'explosion',20,.1);
 assert.equal(c.data.cleared,false);
 active=false;world.update(c.center,.05,true,false);assert.equal(c.data.cleared,true)
});
test('intact outpost roofs block vertical and sloping game-space traces at the roof surface',()=>{
 const a=setup(),w=a.world,c=w.camps[0],s=c.structures[0],roof=s.p.y+s.h;
 // Test just the chosen structure; other props are not part of this segment.
 const at=(x,y)=>new T.Vector3(s.p.x+x,roof+y,s.p.z);
 assert.ok(Math.abs(w.trace(at(0,2),at(0,-2))-.5)<1e-8);
 assert.ok(Math.abs(w.trace(at(-s.r*1.1,2),at(s.r*.9,-2))-.5)<1e-8);
 assert.equal(w.trace(at(0,.1),at(.3,.1)),1);
 assert.equal(w.trace(at(s.r+.2,2),at(s.r+.2,-2)),1);
 w.hitStructures(s.p,'explosion',20,.1);
 assert.equal(w.trace(at(0,2),at(0,-2)),1);
});
test('native transfer only ignites a touched footing and blocks screened blast splash, not a direct roof contact',()=>{
 const a=setup(),w=a.world,c=w.camps[0],s=c.structures[0],p=s.p.clone();p.x+=s.r+.5;
 const old=s.data.hp;
 assert.equal(w.hitStructures(p,'fire',1,1,()=>false),0);assert.equal(s.data.burnUntil,0);
 assert.equal(w.hitStructures(p,'blast',3,1,()=>false),0);assert.equal(s.data.hp,old);
 assert.ok(w.hitStructures(p,'fire',1,1,(_,r)=>Math.abs(r.x-s.p.x-s.r)<.01&&Math.abs(r.z-s.p.z)<.01));assert(s.data.burnUntil>a.time);
 const roof=s.p.clone();roof.y+=s.h+.04;assert.ok(w.hitStructures(roof,'blast',8,1,()=>false));assert.equal(s.data.hp,0);
});
test('both native walkers gate camp ordnance by water and interiors, fuel spread uses the rendered spill',()=>{
 const page=fs.readFileSync(__dirname+'/../index.html','utf8');
 assert.equal((page.match(/\.hitStructures\?\.\([^;]+?"explosion"/g)||[]).length,2);
 assert(page.includes('if(!keep?.inside&&!(V(nt)<ot(nt)&&nt.y<ot(nt)+.65))rescue.raidsOnLand?.hitStructures'));
 assert(page.includes('if(!keep?.inside&&!(w(_)<Y(_)&&_.y<Y(_)+.65))rescue.raidsOnLand?.hitStructures'));
 assert(page.includes('if(a.campFire)rescue?.raidsOnLand?.hitStructures?.(mesh.position,"fire",1,3,(p,q)=>a.fire.burns(q,a.age))'));
});
test('new northern, eastern and southern posts append without displacing existing saved sites',()=>{
 const a=setup(),old=JSON.parse(JSON.stringify(a.state));old.outposts=old.outposts.filter(c=>!a.raids.additions.find(d=>d.id===c.id)?.later);
 const site=old.outposts.find(c=>c.id==='ocean-fort');site.dead=3;site.rescued=1;site.taken=true;
 const before=old.outposts.map(c=>[c.id,c.x,c.z,c.turn,c.dead,c.rescued,c.taken]);
 const b=setup(old),all=b.state.outposts;
 assert.equal(JSON.stringify(all.slice(0,before.length).map(c=>[c.id,c.x,c.z,c.turn,c.dead,c.rescued,c.taken])),JSON.stringify(before));
 assert.deepEqual(Array.from(all.slice(before.length),c=>c.id),['root-crossing','high-saddle','tide-watch','southern-shoal']);
 assert.equal(new Set(all.map(c=>c.id)).size,all.length);
});
