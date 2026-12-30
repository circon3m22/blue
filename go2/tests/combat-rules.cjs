const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),T=require('three');
const read=name=>fs.readFileSync(__dirname+'/../'+name,'utf8'),R=vm.runInNewContext(read('combat-rules.js')+';CombatRules'),G=vm.runInNewContext(read('gameplay-camera.js')+';GameplayCamera');
function arsenal(data={}){return vm.runInNewContext(read('arsenal.js')+';Arsenal',{localStorage:{getItem:k=>data[k],setItem:(k,v)=>data[k]=v}})}
test('60Hz game steps and genuine automatic shot timing stay independent of render FPS and jitter',()=>{
 function run(fps,jitter=false){const clock=R.clock(),total=30;let elapsed=0,steps=0,shots=0,cd=0,x=0;let seed=47;
   while(elapsed<total-1e-8){seed=Math.imul(seed,1664525)+1013904223>>>0;const gap=Math.min(total-elapsed,jitter?.012+(seed/4294967296)*.08:1/fps);elapsed+=gap;
     const p=clock.plan(gap);for(let n=0;n<p.steps;n++){steps++;x+=4.65*p.step;cd=R.decay(cd,p.step);if(cd<=0){shots++;cd=R.nextCooldown(cd,.082)}}}
   return {steps,shots,x};}
 const base=run(60);assert.equal(base.steps,1800);assert.ok(Math.abs(base.shots-30/.082)<2);
 for(const fps of [15,30,120])assert.deepEqual(run(fps),base);
 assert.deepEqual(run(30,true),base);
 const clock=R.clock();assert.equal(clock.plan(5).steps,15);assert.equal(clock.plan(5).dropped,4.75);
 const idle=R.decay(-9,.016,true);assert.equal(idle,0);assert.equal(R.nextCooldown(idle,.082),.082);
});
test('king eye and torso ray hits agree with actual scaled humanoid collider, walls still win',()=>{
 const p=new T.Vector3(),king={p,root:{scale:new T.Vector3(1.91,1.91,1.91)},role:'K',keep:true,hp:72};
 const eyeY=1.91*(.42+(1.2+.034*(12%5))*.695);
 for(const y of [1,eyeY]){const cam=new T.PerspectiveCamera();cam.position.set(0,y,8);cam.lookAt(0,y,0);cam.updateMatrixWorld(true);
  assert.equal(G.aim(cam,()=>1,[king],R.center,R.radius,undefined,60,R.hitDistance).target,king);
  assert.equal(G.aim(cam,()=>.04,[king],R.center,R.radius,undefined,60,R.hitDistance).target,null)}
 const o=new T.Vector3(3,eyeY,8),dir=new T.Vector3(0,0,-1);assert.equal(R.hitDistance(king,o,dir),Infinity);
 const guard={p:new T.Vector3(0,0,1.4),root:{scale:new T.Vector3(1,1,1)},hp:4};const nearer={...guard,p:new T.Vector3(0,0,.8)};
 const hits=R.meleeTargets([guard,nearer],new T.Vector3(0,.67,0),new T.Vector3(0,0,1),2,.5,()=>1);assert.equal(hits[0].actor,nearer);
});
test('wounded target is not protected afresh on mixed paw/gun/club strikes; fresh authored rule intact',()=>{
 const A=arsenal();const g={hp:6,maxHp:6};g.hp-=A.melee(g,3);assert.equal(g.hp,3);g.hp-=1;assert.equal(A.melee(g,3),3);
 const wounded={hp:2,combatMaxHP:4};assert.equal(A.melee(wounded,3),3);
 const fresh={hp:4,maxHp:4};assert.equal(A.melee(fresh,3),3);fresh.hp-=3;assert.equal(A.melee(fresh,3),3);
});
test('boss/elite flash resistance has finite short windows; ordinary enemies retain authored effect',()=>{
 assert.equal(R.stunRules({role:'K'}).duration,1.35);assert.ok(R.stunRules({role:'K'}).resist>5);
 assert.equal(R.stunRules({king:true}).duration,1.35);assert.equal(R.stunRules({role:'G',big:true}).duration,2.5);assert.equal(R.stunRules({role:'m'}).duration,10);
 const html=read('index.html');assert.ok(html.includes('stunResist.has(enemy)')&&html.includes('effect.time=rules.duration'));
});
test('dropped rewards survive an inventory save/reload and only credit once',()=>{
 const data={};let A=arsenal(data);const id=A.storeDrop({p:[20,1,30],room:'b1',items:{ammo:6},prize:'Дублон',rotation:0});
 for(let j=0;j<39;j++)A.storeDrop({p:[j,0,0],items:{frag:1},room:false});
 A=arsenal(data);assert.equal(Object.keys(A.state.pendingDrops).length,40);assert.equal(A.state.pendingDrops[id].room,'b1');assert.equal(A.qty('ammo'),0);
 assert.equal(A.claimDrop(id).prize,'Дублон');assert.equal(A.qty('ammo'),6);assert.equal(A.claimDrop(id),null);
 A=arsenal(data);assert.equal(A.qty('ammo'),6);assert.equal(A.claimDrop(id),null);assert.equal(Object.keys(A.state.pendingDrops).length,39);
 A.storeBody({id:'c1',campId:'camp',role:'scout',p:[4,0,1]});A=arsenal(data);assert.equal(A.state.fieldBodies.c1.p[0],4);A.clearBodies('camp');assert.equal(Object.keys(arsenal(data).state.fieldBodies).length,0);
});

test('optional challenge retries only living boss current phase, defeated state cannot revive',()=>{
 assert.equal(R.phaseRetryHP(67,72,3,1),72);assert.equal(R.phaseRetryHP(40,72,3,2),48);assert.equal(R.phaseRetryHP(11,72,3,3),24);
 assert.equal(R.phaseRetryHP(8,36,3,3),12);assert.equal(R.phaseRetryHP(17,36,3,2),24);assert.equal(R.phaseRetryHP(0,72,3,3),0);
 assert.equal(R.phaseRetryHP(3,18),18);assert.ok(read('keep.js').includes("Campaign.challenge==='challenge'"));assert.ok(read('eyrie.js').includes("Campaign.challenge==='challenge'"));
});

test('in-memory rollback of failed atomic reward preserves active clips and pending record',()=>{
 const A=arsenal(),id=A.storeDrop({p:[0,1,2],items:{ammo:4},prize:'Дублон'}),clips=A.clips,before=A.claimSnapshot();
 assert.ok(A.claimDrop(id));assert.equal(A.qty('ammo'),4);A.restoreClaim(before);assert.equal(A.qty('ammo'),0);assert.ok(A.state.pendingDrops[id]);assert.equal(A.clips,clips);
 assert.ok(A.claimDrop(id));assert.equal(A.qty('ammo'),4);assert.equal(A.claimDrop(id),null);
});
test('camp LOS respects relief with already raised eye endpoints',()=>{
 const a={x:0,y:1,z:0},b={x:8,y:1,z:0};
 assert.equal(R.terrainVisible(a,b,()=>.5),true);
 assert.equal(R.terrainVisible(a,b,x=>x>3&&x<5?1.5:.5),false);
 assert.equal(R.terrainVisible({...a,y:2},{...b,y:2},x=>x>3&&x<5?1.5:.5),true);
});
