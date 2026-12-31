const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/../',source=fs.readFileSync(root+'hot-springs.js','utf8');
const spring=()=>vm.runInNewContext(source+';HotSprings',{});
const plan=H=>H.plan({paths:[[[1040,1980],[1220,1980]]],height:(x,z)=>68+.018*(z-1980),safe:(x,z,r)=>Math.abs(z-1980)>r});
test('native thermal plan is deterministic beside rather than on the trail, with a genuine carved shallow basin',()=>{
 const H=spring(),site=plan(H),I=spring();assert(site);assert.equal(JSON.stringify(site),JSON.stringify(plan(I)));
 assert.equal(site.pools.length,2);
 const gw=400,gh=200,x0=960,z0=1890,grid=new Float64Array(gw*gh);
 for(let j=0;j<gh;j++)for(let i=0;i<gw;i++)grid[i+j*gw]=68+.018*(z0+j-1980);
 const old=grid.slice();assert(H.carve(grid,x0,z0,1,gw)>0);
 for(let i=0;i<gw;i++)assert.equal(grid[i+90*gw],old[i+90*gw],'original road changed');
 for(const p of site.pools){
  const k=Math.round(p.x-x0)+gw*Math.round(p.z-z0);
  assert(p.water-grid[k]>.28&&p.water-grid[k]<.75);
  assert.equal(H.water(p.x,p.z),p.water);assert(H.reserved(p.x,p.z));
 }
 assert.equal(H.water(...site.entry),0);assert(H.reserved(...site.entry));
 assert.equal(H.reserved(1400,2100),false);
});
test('rest requires 18 seconds stationary, cannot advance during energy/pause or outside water and caps at six',()=>{
 const H=spring(),site=plan(H);let bonus=0,gains=0;
 const r=H.rest(()=>{bonus++;gains++}),pool=site.pools[0];
 const p={x:pool.x,y:pool.water-.45,z:pool.z};
 const update=(over={})=>r.update({p,dt:.1,eligible:true,moving:false,energized:false,bonus,...over});
 for(let i=0;i<179;i++)update();assert.equal(bonus,0);update();assert.equal(bonus,1);
 for(let i=0;i<80;i++)update();update({moving:true});for(let i=0;i<179;i++)update();assert.equal(bonus,1);
 update({energized:true});for(let i=0;i<179;i++)update();assert.equal(bonus,1);update({eligible:false});
 for(let i=0;i<1200;i++)update();assert.equal(bonus,6);assert.equal(gains,6);
 assert.equal(update({p:{x:1400,y:50,z:2100}}).pool,null);
});
test('energy drink spends exactly one extra heart, guard and armor retain existing order, bonus protects health and persists',()=>{
 const code=fs.readFileSync(root+'arsenal.js','utf8'),data={};
 const boot=()=>vm.runInNewContext(code+';Arsenal',{localStorage:{getItem:k=>data[k],setItem:(k,v)=>data[k]=v}});
 const A=boot();for(let i=0;i<6;i++)assert(A.gainThermal());assert.equal(A.gainThermal(),false);
 A.give('tea',2);assert(A.drink());assert.equal(A.thermalHearts,5);
 assert.equal(A.drink(),false);assert.equal(A.thermalHearts,5);
 assert(A.absorb());assert.equal(A.thermalHearts,5,'energy guard first');
 assert(A.absorb());assert.equal(A.thermalHearts,4);
 const B=boot();assert.equal(B.thermalHearts,4);B.advanceEnergy(20);assert(B.drink());assert.equal(B.thermalHearts,3);
 for(let i=0;i<3;i++){B.advanceEnergy(20);assert(B.absorb());}assert.equal(B.thermalHearts,0);assert.equal(B.absorb(),false);
 const legacy=boot();legacy.restore({bag:{},clips:[],thermalHearts:900});assert.equal(legacy.thermalHearts,6);
});
