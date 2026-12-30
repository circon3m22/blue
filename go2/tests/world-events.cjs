const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../world-events.js','utf8'),ctx);const W=ctx.WorldEvents;
const ground=(x,z)=>({floor:12,id:'island',waterDepth:0});
function art(fn){const check=(...args)=>{assert.ok(args.flat().every(Number.isFinite))};fn({box:check,bud:check,rod:check,pole:check,cone:check});return new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial())}
test('real event plates have stable cell identity, dry traversable placement, biome-specific selection and finite native models',()=>{
 const p={x:1110,z:2110,y:12},q=W.choose(p,ground,()=>true,()=>false);
 assert.ok(q);assert.ok(Math.hypot(q.x-p.x,q.z-p.z)>9);assert.equal(JSON.stringify(W.choose(p,ground,()=>true,()=>false)),JSON.stringify(q));
 assert.notEqual(W.choose(p,ground,()=>true,id=>id===q.id)?.id,q.id);
 assert.equal(W.choose(p,()=>({floor:12,id:'island',waterDepth:1}),()=>true,()=>false),null);
 assert.equal(W.choose(p,ground,()=>false,()=>false),null);
 for(const kind of W.kinds)assert.ok(W.model(art,{kind}).isObject3D);
 const coast=W.choose({...p,y:2},()=>({floor:2,id:'island',waterDepth:0}),()=>true,()=>false);
 assert.ok(['washed','satchel'].includes(coast.kind.id));
 const mountain=W.choose({...p,y:58},()=>({floor:58,id:'island',waterDepth:0}),()=>true,()=>false);
 assert.ok(['survey','cart'].includes(mountain.kind.id));
});
test('single active event, pauses indoors/mission, requires moving, correct floor, grants once and never duplicates after reload',()=>{
 const seen=new Set(),awards=[],notes=[],api={seen:id=>seen.has(id),claim(id){if(seen.has(id))return false;seen.add(id);return true},reward:q=>awards.push(q.id),notify:s=>notes.push(s)};
 const scene=new T.Scene(),create=()=>W.create(T,scene,art,ground,()=>true,api);let w=create(),pos=new T.Vector3(1110,12,2110);
 for(let i=0;i<500;i++)w.update(pos,.08,false);assert.equal(w.active,null);
 for(let i=0;i<500;i++)w.update(pos,.08,true);assert.equal(w.active,null);
 for(let i=0;i<400&&!w.active;i++){pos.x=1110+Math.sin(i*.05)*9;w.update(pos,.08,true)}
 const q=w.active;assert.ok(q);assert.equal(w.root.children.length,1);assert.equal(notes.length,1);
 w.update(new T.Vector3(q.x,q.y+4,q.z),.08,true);assert.equal(awards.length,0);
 w.update(new T.Vector3(q.x,q.y,q.z),.08,false);assert.equal(w.root.visible,false);assert.equal(awards.length,0);
 w.update(new T.Vector3(q.x,q.y,q.z),.08,true);assert.equal(awards.length,1);assert.equal(w.active,null);assert.equal(w.root.children.length,0);
 w=create();for(let i=0;i<900;i++){pos.x=1110+Math.sin(i*.05)*9;w.update(pos,.08,true)}
 assert.notEqual(w.active?.id,q.id);assert.equal(awards.length,1);
});
