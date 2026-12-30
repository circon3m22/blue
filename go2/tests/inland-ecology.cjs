/** Offline regression for the real GO2 inland planting hook and native meshes. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../inland-ecology.js');
const E=global.InlandEcology,turn=2*Math.PI;
test('habitats change across the island but remain coherent within an individual grove',()=>{
  let near=0,far=0,n=0;
  const found=new Set();
  for(let z=2112;z<2670;z+=7)for(let x=704;x<1604;x+=7){
    const y=25,soil=E.soil(x,z,y);
    assert.ok(soil>=0&&soil<=1);assert.equal(E.soil(x,z,y),soil);
    near+=Math.abs(soil-E.soil(x+1,z-1,y));far+=Math.abs(soil-E.soil(x+73,z-58,y));n++;
    for(const k of [5,6,10])found.add(E.plant(k,soil,k===10?.7:2,y,.66*turn));
  }
  assert.ok(n>10000&&near<far*.16);
  for(const k of [22,23,24,25])assert.ok(found.has(k));
});
test('four opaque low-poly forms and nurse log are finite, deterministic and within the mesh budget',()=>{
  for(const k of [9,22,23,24,25]){
    function collect(){
      let faces=0,maxY=-Infinity;const hues=new Set(),points=[];
      E.model(k,(ink,...p)=>{
        assert.ok(Number.isInteger(ink)&&ink>=0&&ink<=0xffffff);
        assert.equal(p.length,3);faces++;hues.add(ink);
        for(const v of p){assert.equal(v.length,3);assert.ok(v.every(t=>Number.isFinite(t)&&Math.abs(t)<1.7));maxY=Math.max(maxY,v[1]);points.push(...v)}
      });
      assert.ok(faces>=48&&faces<=175);assert.ok(hues.size>=4);
      assert.ok(maxY>.40&&maxY<1.3);
      return points;
    }
    assert.deepEqual(collect(),collect());
  }
});
test('production planting preserves obstacle footprint, tree heights, route exclusions and slot count',()=>{
  const text=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  assert.match(text,/<script src="\.\/inland-ecology.js[^"]*"><\/script>/);
  const a=text.indexOf('    function add(x,z,k,s,a,y=Mn(x,z))');
  const b=a+text.slice(a).search(/    (?:async )?function populate\(pixels,surface\)/);
  assert.ok(a>0&&b>a);
  const queue=[],rocks=[],trees=[],tiles=new Map();
  let block=false,wet=false;
  const heights=[10,14,9,8,7.3,1.26,.94,2,1.65,1.22,.72];
  const Cedar=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cedar.js'),'utf8')+';cedarPlan()');
  const ForestPost=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../forest.js'),'utf8')+';ForestPost')
  const SahurRaids=vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../raids.js'),'utf8')+';SahurRaids')
  const ctx={SahurRaids,Cedar,ForestPost,camp:[3440/3,6788/3],InlandEcology:E,CapeExplore:{reserved:()=>false},nearCrossing:()=>block,distance:()=>1000,trail:()=>8,rocks,trees,rows:queue,
    tiles,heights,Mn:()=>20,Ridge:{bank:()=>false,nearSpan:()=>false,roads:new Map(),index:()=>3},fort:[0,0],light:[0,0],jaw:[0,0],
    mapX:x=>x,mapZ:z=>z,sc:()=>wet,p0:()=>false,meadow:()=>2,...Object.fromEntries(['floor','abs','max','min','hypot'].map(k=>[k,Math[k]]))};
  const add=vm.runInNewContext(text.slice(a,b)+';add',ctx);
  for(const k of [0,1,2,3,4,7,8,9])for(const x of [-7,0,7])for(const z of [13,26,45])
    add(ctx.camp[0]+x,ctx.camp[1]+z,k,1.1,0,20)
  assert.equal(queue.length,0)
  for(const source of [0,1,2,3,4,5,6,7,8,9,10,16]){
    const before=queue.length,x=1051,z=2226,s=1.1;
    add(x,z,source,s,.68*turn,24);assert.equal(queue.length,before+1);
    const p=queue.at(-1);assert.deepEqual([p.x,p.y,p.z],[x,24,z]);
    assert.equal(p.collar,(source<5?.31:source===9?.47:.79)*s);
    assert.equal(trees.includes(p),source<5);
    assert.equal(rocks.includes(p),source<5||[7,8,9].includes(source));
    if(source<5){assert.equal(p.h,heights[source]*s);assert.ok(Math.abs(heights[p.k]*p.stemY-p.h)<1e-10)}
    else assert.ok(p.k>=5);
  }
  for(const k of [0,1,2,3,4,5,6,10]){
    wet=true; add(1051,2226,k,1,5,24);assert.equal(queue.at(-1).k,k);
    wet=false;add(1051,2226,k,1,5,1.5);assert.equal(queue.at(-1).k,k);
  }
  block=true;const size=queue.length;add(1051,2226,0,1,4,24);assert.equal(queue.length,size);
});
