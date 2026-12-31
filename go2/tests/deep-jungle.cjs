const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const Jungle=vm.runInNewContext(read('jungle.js')+';RainForest');
function draw(fn){
 const calls=[];
 const A=Object.fromEntries(['rod','bud','tri'].map(k=>[k,(color,...v)=>{
  assert(Number.isInteger(color)&&color>=0&&color<=0xffffff);
  assert(v.flat().every(Number.isFinite));
  if(k==='rod'){assert(Math.hypot(...v[0].map((n,i)=>n-v[1][i]))>1e-5);assert(v[2]>0)}
  if(k==='tri'){
   const [a,b,c]=v,x=b.map((n,i)=>n-a[i]),y=c.map((n,i)=>n-a[i]);
   assert(Math.hypot(x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0])>1e-8,'degenerate triangle')
  }
  calls.push([k,color,...v]);
 }]));
 fn(A);
 return calls
}
test('jungle reaches the western cape but excludes water and other biomes',()=>{
 assert(Jungle.deep(950,2440,9));assert(Jungle.deep(870,2580,14));
 for(const [x,z,y] of [[1040,2440,8],[950,2440,3.55],[950,2680,1.8],[1050,2540,2.4]])assert(Jungle.deep(x,z,y));
 for(const [x,z,y] of [[1080,2440,9],[950,2352,4],[950,2440,0],[950,2300,15],[1400,2250,7],[1050,1827,40]])
  assert.equal(Jungle.deep(x,z,y),false);
 for(let x=805;x<1040;x+=3)for(let z=2356;z<2670;z+=3)assert(Jungle.depth(x,z,9)>=0&&Jungle.depth(x,z,9)<=1);
 for(let lod=0;lod<3;lod++)
  assert.notDeepEqual(draw(A=>Jungle.deepTree(A,0,10,lod)),draw(A=>Jungle.tree(A,0,10,lod)));
});
test('ravenala, kapok, banyan, banana and fern use deterministic finite geometry at all three LODs',()=>{
 for(let k=0;k<=4;k++){
  const counts=[];
  for(let lod=0;lod<3;lod++){
   const a=draw(A=>Jungle.deepTree(A,k,9,lod));assert.deepEqual(a,draw(A=>Jungle.deepTree(A,k,9,lod)));
   const weight=a.reduce((n,[p])=>n+{tri:3,rod:96,bud:60}[p],0);
   assert(weight>200&&weight<16000,JSON.stringify({k,lod,weight}));
   counts.push(weight);
  }
  assert(counts[0]>counts[1]&&counts[1]>counts[2],JSON.stringify({k,counts}));
 }
});
test('three opaque understory designs are finite, wind-ready and leaf-shaped, not overdraw sprites',()=>{
 const forms=[];
 for(let k=0;k<3;k++){
  const a=draw(A=>Jungle.undergrowth(A,k));
  assert(a.length>50&&a.length<400);forms.push(JSON.stringify(a));
 }
 assert.equal(new Set(forms).size,3);
 const src=read('index.html');
 assert(src.includes('p.deep=p.tropical&&RainForest.deep(x,z,y)'));
 assert(src.includes('row.deep?96:row.tropical?32:0'));
 assert(src.includes('RainForest.deepTree({tri,bud,rod}'));
 assert(src.includes('RainForest.undergrowth({tri,rod,bud}'));
 assert(src.includes('const tropical=tm(67511+i*193+j*137)'));
 assert(src.includes('SouthCoast.reserved(x,z,1)')&&src.includes('CapeExplore.reserved(x,z,1.3)'));
 assert(src.includes('"coast":"canopy"'));
});
test('jungle sound emitters stay at fixed world positions within/across cells; wetland mix has priority; no new soundtrack',()=>{
 const a=Jungle.sources({x:950,y:9,z:2440}),b=Jungle.sources({x:951,y:9,z:2441});
 assert.strictEqual(a,b);assert.equal(a.length,9);assert.equal(new Set(a.map(p=>p.x+':'+p.z)).size,9);
 assert(a.every(p=>Number.isFinite(p.x+p.y+p.z)));
 const next=Jungle.sources({x:971,y:9,z:2440});
 assert.equal(next.filter(p=>a.some(q=>p.x===q.x&&p.z===q.z)).length,6);
 const html=read('index.html');assert(html.includes('kind:"jungle",listener:m,anchors:RainForest.sources(Gt)'));
 assert(html.includes('W && T && T!==Cove.island ? { kind: T.id'));
});
