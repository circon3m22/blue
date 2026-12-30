// node --test go2/tests/mountain-nature.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),art=vm.runInNewContext(fs.readFileSync(path.join(root,'mountain-art.js'),'utf8')+';RidgeNature');
function specimen(kind,lod){
  const triangles=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  const made=art.model(kind,lod,{tri(color,A,B,C){
    assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff);
    for(const P of [A,B,C])P.forEach((v,i)=>{assert.ok(Number.isFinite(v));lo[i]=Math.min(lo[i],v);hi[i]=Math.max(hi[i],v)});
    const u=B.map((v,i)=>v-A[i]),w=C.map((v,i)=>v-A[i]);
    assert.ok(Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])>1e-8,'degenerate triangle');
    triangles.push([color,...A,...B,...C]);
  }});
  return {triangles,lo,hi,made};
}
test('distinct geomorphological signatures and a hard clearance around authored routes',()=>{
  const delta=(x,z,gap=17,alt=82)=>art.relief(x,z,alt,0,0,gap);
  assert.ok(delta(856,1880)>4.5,'west granite roche moutonnée');
  assert.ok(delta(1221,1925)<-4.5,'eastern cirque basin');
  assert.ok(delta(1221,1900)>7,'shadowed cirque headwall');
  assert.ok(delta(1221,1949)<delta(1221,1900)-4,'open downhill side');
  assert.ok(art.granite(856,1880)>.9&&art.granite(1221,1925)<.1,'different lithologies across ridge');
  for(let x=805;x<1460;x+=7)for(let z=1778;z<2110;z+=7){
    const y=delta(x,z);
    assert.ok(Number.isFinite(y)&&y>=-6&&y<=10);
    assert.equal(delta(x,z,6.5),0);
    assert.equal(delta(x,z,17,20),0);
    assert.ok(Math.abs(y-delta(x+.03,z+.03))<.2,'continuous height field');
  }
});
test('new models deterministic, grounded and bounded at every existing LOD',()=>{
  const kinds=[1,5,7,8,9,10,11,12,13,14],shapes=new Set();
  for(const k of kinds){
    const tiers=[0,1,2].map(l=>specimen(k,l));
    assert.deepEqual(tiers[0].triangles,specimen(k,0).triangles);
    for(let i=0;i<tiers.length;i++){
      const s=tiers[i],n=s.triangles.length;
      assert.ok(s.made&&n>0&&n<=830);
      assert.ok(s.lo[1]<0&&s.hi[1]>.075&&s.hi[1]<9);
      assert.ok(!i||n<=tiers[i-1].triangles.length);
      assert.ok(Math.abs(s.hi[1]-tiers[0].hi[1])<.015);
    }
    shapes.add(JSON.stringify(tiers[0].hi));
  }
  assert.equal(shapes.size,kinds.length);
  assert.equal(specimen(0,0).made,false,'unaffected species use native woodland model');
});
test('the game references the native relief and procedural models, without extra instance pools',()=>{
  const game=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(game,/<script src="\.\/mountain-art\.js\?v=[^"]+"><\/script>/);
  assert.match(game,/RidgeNature\.relief\(x,z,y,fold,scar,verge\[k\]\)/);
  assert.match(game,/RidgeNature\.model\(k,lod,\{tri\}\)/);
  assert.match(game,/await Ridge\.massif\(\);await Ridge\.finishPasses\(\)/);
  assert.match(game,/const key=k\*3\+lod/);
});
