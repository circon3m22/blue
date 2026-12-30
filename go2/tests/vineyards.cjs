const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');
const Bay=vm.runInNewContext(read('bay.js')+';ShellBay');
const asJSON=v=>JSON.parse(JSON.stringify(v));
test('both surveyed vineyard outlines seed continuous native-scale rows only inside their envelopes',()=>{
 const rows=Bay.vineyardRows(()=>13,()=>true),counts=new Map();
 assert.equal(Bay.vineyardPlots.length,2);
 for(const r of rows){
   const poly=Bay.vineyardPlots.find(p=>p.name===r.plot).polygon;
   counts.set(r.plot,(counts.get(r.plot)||0)+1);
   for(const dx of [-1.42,0,1.42])for(const dz of [-.75,0,.75])
     assert.ok(Bay.vineyardContains(poly,r.x+dx,r.z+dz));
   assert.ok(Bay.vineyardArea(r.x,r.z));
   const next=rows.some(n=>n.plot===r.plot&&n.row===r.row&&Math.abs(Math.abs(n.x-r.x)-1.76)<1e-5);
   assert(next,'no isolated sections');
   assert(rows.every(n=>n===r||n.plot!==r.plot||n.row===r.row||Math.abs(n.z-r.z)>=3.46-1e-6));
 }
 assert([...counts.values()].every(n=>n>=20));
 assert.ok(rows.some(r=>r.z<-126),'survey extends beyond old port boundary');
 // Original rows, main village and old port entrance are not expanded.
 assert.equal(Bay.vineyardArea(-51,-98),false);
 assert.equal(Bay.vineyardArea(0,-45),false);
 assert.deepEqual(asJSON(Bay.vineyardRows(()=>13,()=>true)),asJSON(rows));
});
test('rows stay clear of lane, props and cliff edges without changing grid pitch',()=>{
 const wall=(x,z,pad)=>Math.abs(x+65)>1+pad&&!(x<-94&&z>-110);
 const slope=(x,z)=>12+(z<-110&&x<-75?5:-.012*z);
 const rows=Bay.vineyardRows(slope,wall),flat=Bay.vineyardRows(()=>13,()=>true);
 assert(rows.length>20&&rows.length<flat.length);
 for(const {x,z,plot,row} of rows){
   assert(flat.some(n=>n.x===x&&n.z===z&&n.plot===plot&&n.row===row));
   for(const u of [-1.42,0,1.42])for(const v of [-.75,0,.75]){
     assert(wall(x+u,z+v,u===0&&v===0?.6:.38));
     assert(Math.abs(slope(x+u,z+v)-slope(x,z))<.57);
   }
 }
});
test('vineyards reuse existing planted mesh, spatial collision, wind and far LOD after original placement',()=>{
 const src=read('index.html');
 const old='for (let row = 0; row < 5; row++) for (let j = 0; j < 15; j++) C(-66 + j * 1.76, -102 + 3.46 * row, "vine");';
 const fresh='for(const {x,z} of ShellBay.vineyardRows(Ws,vineClear))C(x,z,"vine");';
 assert(src.includes(old));
 assert(src.indexOf(fresh)>src.indexOf(old));
 assert(src.indexOf(fresh)>src.indexOf('Harbour.locals=locals'));
 assert(src.includes('if(small)rootAt(x,z,kind,size)'));
 assert(src.includes('kind==="vine"?.237'));
 assert(src.includes('simpler.set(id, botanical(kind, variant, true))'));
 assert(src.includes('Brush.bend(shrubPose'));
 assert.match(src,/\|\|ShellBay\.vineyardArea\(x,z\)\)\{B\?\?=By\(i\);B\.contact\(pos(?:,[^)]*)?\)\}/);
});
