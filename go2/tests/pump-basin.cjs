const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(__dirname+'/../pump-basin.js','utf8'),ctx);const P=ctx.PumpBasin;
function make(){
 const scene=new T.Scene(),check=(...a)=>assert.ok(a.flat().every(Number.isFinite));
 return P.create(843.333,2369.333,1.88,(x,y,z,name,fn)=>{
  fn({box:check,pole:check,rod:check});const m=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial());m.position.set(x,y,z);m.name=name;scene.add(m);return m
 });
}
test('pump basin alone drains and exposes real supplies; reload correctly syncs completed chapter and claimed reward',()=>{
 const p=make(),q=p.plan;
 p.tick(false,0,true,false);assert.ok(p.surface(q.x,q.z).waterDepth>.77);assert.equal(p.ready,false);assert.equal(p.supplies.visible,false);
 p.tick(true,1,false,false);assert.ok(p.surface(q.x,q.z).waterDepth>.3);assert.equal(p.ready,false);
 p.tick(true,2,false,false);assert.equal(p.surface(q.x,q.z).waterDepth,0);assert.ok(p.ready&&p.supplies.visible&&!p.water.visible);
 p.tick(true,0,true,true);assert.equal(p.ready,false);assert.equal(p.supplies.visible,false);
 assert.equal(p.surface(q.x+10,q.z),null);
 const reload=make();reload.tick(true,0,true,false);assert.equal(reload.surface(q.x,q.z).waterDepth,0);assert.equal(reload.ready,true);
});
test('native ramp and rail contact preserve an unobstructed route from bridge to drained floor, contain wall crossings',()=>{
 const p=make(),q=p.plan;p.tick(true,0,true,false);
 let last=q.bed;
 for(let z=q.z;z<=q.rampEnd;z+=.12){
   const f=p.surface(q.x,z);assert.ok(f);assert.ok(f.floor-last<.07);last=f.floor;const pos=new T.Vector3(q.x,f.floor,z),start=pos.clone();
   p.contact(pos);assert.ok(pos.distanceTo(start)<1e-8);
 }
 assert.ok(Math.abs(last-q.top)<.05);
 const wall=new T.Vector3(q.x+q.half+.06,q.bed,q.z);p.contact(wall);assert.ok(Math.abs(wall.x-q.x-q.half-.06)>.15);
});
