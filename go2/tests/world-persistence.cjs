const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../timber.js','utf8')+fs.readFileSync(__dirname+'/../cedar.js','utf8')+';globalThis.C={createCedar,cedarPlan};',ctx);
test('native cut tree ID survives reconstruction, restores a bounded physical stump and does not respawn',()=>{
 const ids=[],sound={play(){}},p=new T.Vector3(3,0,3),front=new T.Vector3(1,0,0),source=new T.Mesh(new T.BoxGeometry(1,5,1),new T.MeshBasicMaterial()),matrix=new T.Matrix4().makeTranslation(4,0,3);
 let t=ctx.createTimber(T,new T.Scene(),()=>0,sound,{ids,record(id){ids.push(id)}});
 t.tick(p,0);assert.equal(t.observe(source,matrix),false);
 for(let i=0;i<5;i++)assert.equal(t.strike(p,front,2.1),true);
 assert.equal(ids.length,1);assert.equal(t.removed(4,3),true);assert.equal(t.strike(p,front,2.1),false);
 const scene=new T.Scene();t=ctx.createTimber(T,scene,()=>0,sound,{ids});
 t.tick(p,0);assert.equal(t.observe(source,matrix),true);const count=scene.children.length;
 assert.equal(t.observe(source,matrix),true);assert.equal(scene.children.length,count);
 t.tick(new T.Vector3(100,0,100),1);assert.ok(scene.children.length<count);
 t.tick(p,2);assert.equal(t.observe(source,matrix),true);assert.equal(scene.children.length,count);assert.equal(t.removed(4,3),true);
});
test('Cedar casualties persist by authored guard slot and the final defeat reward is granted once',()=>{
 let claimed=0,saves=0;const state={dead:0,claimed:false}, noop=()=>{},art=()=>new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial());
 function run(){
   const plan=ctx.C.cedarPlan();for(const h of plan.houses)h.y=58;
   return ctx.C.createCedar(T,new T.Scene(),art,plan,{floor:()=>58,enemy(){const root=new T.Group(),body=new T.Group(),grip=new T.Group();root.add(body,grip);return {root,grip,pose:noop}},cedarHistory:{state,save(){saves++}},bell:noop,music:noop,acquire(){claimed++}});
 }
 let c=run();c.prepare();assert.equal(c.guards.length,7);
 for(const g of c.guards.slice(0,3)){g.hp=0;c.struck(g)}
 assert.equal(state.dead,7);assert.equal(claimed,0);assert.equal(saves,3);
 c=run();c.prepare();assert.equal(c.guards.filter(g=>g.hp).length,4);assert.ok(c.guards.slice(0,3).every(g=>!g.root.visible));
 for(const g of c.guards.slice(3)){g.hp=0;c.struck(g)}
 assert.equal(state.dead,127);assert.equal(state.claimed,true);assert.equal(claimed,1);
 c=run();c.prepare();assert.equal(c.guards.filter(g=>g.hp).length,0);c.struck(c.guards[0]);assert.equal(claimed,1);
});
