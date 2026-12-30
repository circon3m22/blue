const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('three'),code=fs.readFileSync(__dirname+'/../raids.js','utf8');
function boot(){return vm.runInNewContext(code+';SahurRaids',{KordaScore:{combat(){}},
  FieldStealth:{perceive(){return {detected:false}},corpseSight(){return null}}})}
const terrain={height:(x,z)=>12 + .04*Math.sin(x*.2)*Math.cos(z*.2),safe:()=>true};
function setup(prior,clock=1000000){
 let state=prior||{},raids=boot(),time=clock;
 const data=raids.survey(state.outposts,()=>.14,terrain);let rewards=0,rescues=0,air=0,cleared=0;
 const art=draw=>{const check=(...args)=>assert.ok(args.flat().every(Number.isFinite));draw({box:check,rod:check,bud:check,cone:check,pole:check,tri:check});return new T.Group()}
 const world=raids.build(T,{art,layout:data},{state,root:new T.Group(),floor:terrain.height,save(){},say(){},now:()=>time,
  hp:()=>3,clock:()=>2,fighter(role,group){let root=new T.Group();group.add(root);return {role,root,p:root.position,ring:{},ray:{},pose(){}}},
  fight(){},reward(){rewards++},rescued(){rescues++},airRaid(){air++},cleared(){cleared++}})
 return {state,world,raids,get counters(){return {rewards,rescues,air,cleared}},advance:(ms)=>time+=ms,get time(){return time}}
}
function kill(world,c){for(const g of c.units){if(!g.hp)continue;g.hp=0;g.silentKill=true;world.struck(g)}}
test('new sites selected against the supplied native-safe mask, separated and stable across serialized layout',()=>{
 const a=setup(),camps=a.world.camps;
 assert.ok(camps.length>=12);assert.equal(camps.filter(c=>c.spec.size==='large').length,3);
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
test('temporary liberation is not permanent: prisoners and guards return only after departure and delay; reward cannot repeat',()=>{
 const a=setup(),{world}=a,c=world.camps[0];world.update(c.center,.05,true,false);kill(world,c);
 assert.equal(world.claim(c),true);assert.equal(world.claim(c),false);
 assert.equal(world.releaseCaptive(c,0),true);assert.equal(world.releaseCaptive(c,0),false);
 assert.equal(c.data.cleared,false);assert.ok(c.data.respawnAt>a.time);
 a.advance(200000);world.update(c.center,.05,true,false);assert.equal(c.data.cycle,0);
 const away=c.center.clone();away.x+=100;world.update(away,.05,true,false);assert.equal(c.data.cycle,1);
 world.update(c.center,.05,true,false);assert.equal(c.units.length,c.roles.length);assert.equal(c.data.rescued,0);
 kill(world,c);assert.equal(world.claim(c),false);assert.equal(world.releaseCaptive(c,0),true);
 assert.equal(a.counters.rewards,1);assert.equal(a.counters.rescues,1);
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
