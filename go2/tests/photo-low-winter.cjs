const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../winter.html'),'utf8');
const start=source.indexOf('function winterPhotoAngle('),end=source.indexOf('function winterPhotoSurface(',start);
assert(start>=0&&end>start);
const {pitch,cache}=vm.runInNewContext(source.slice(start,end)+';({pitch:winterPhotoAngle,cache:winterPhotoCache})');
function trace(anchor,yaw,radius,pitch,ground){
  const n=300;
  for(let i=1;i<=n;i++){
    const r=radius*Math.cos(pitch)*i/n;
    if(r<.85&&i!==n)continue;
    const x=anchor.x+Math.sin(yaw)*r,z=anchor.z+Math.cos(yaw)*r, y=anchor.y+radius*Math.sin(pitch)*i/n;
    assert(y>=ground(x,z,i===n)+.20,'camera or visible photo ray must not be underground');
  }
}
test('winter photo reaches near-snow height at full wide radius and retains upward response',()=>{
  const anchor={x:0,y:.81,z:0},ground=()=>0;
  for(const radius of [2.8,5,14.6,24]){
    const a=pitch(anchor,0,radius,-.22,ground),eye=anchor.y+radius*Math.sin(a);
    assert(a<0);assert(eye>=.249&&eye<.35);
    trace(anchor,0,radius,a,ground);
    const next=pitch(anchor,0,radius,a+.07,ground);
    assert(next>a+.069);
    assert.equal(pitch(anchor,0,radius,1.42,ground),1.42);
  }
});
test('winter photo full orbit clears snow banks and frozen stream surface',()=>{
  const anchor={x:0,y:1.04,z:0};
  const ground=(x,z)=>Math.max(.15,-.03+x*.11+z*.065)+.8*Math.exp(-((x-2)**2+(z-4)**2)/3);
  for(let i=0;i<32;i++)for(const r of [2.8,9,24]){
    const a=2*Math.PI*i/32, p=pitch(anchor,a,r,-.22,ground);
    trace(anchor,a,r,p,ground);
  }
});
test('real desktop/mobile photo controllers share negative floor without changing ordinary camera',()=>{
  assert.match(source,/M\.photo\?-\.22:\.24/);
  assert.match(source,/M\.pitch=Math\.max\(-\.22,Math\.min\(1\.42,M\.pitch\+dy/);
  assert.match(source,/M\.pitch=Math\.max\(-\.22,Math\.min\(1\.42,M\.pitch\+\(it\("Space"/);
  assert.match(source,/M\.zoom=Math\.max\(2\.8,Math\.min\(24,M\.zoom\)\)/);
  assert.match(source,/photoClearance\.solve\(b,wt,I,x\.pitch/);
  assert.match(source,/if\(photoClear\)j\.position\.y=photoClear\.height/);
});

test('frozen photo caches the input and corrected angle, invalidates on change/re-entry',()=>{
  let reads=0;
  const solver=cache(), anchor={x:0,y:.81,z:0},ground=()=>{reads++;return 0};
  const first=solver.solve(anchor,0,14.6,-.22,ground,1,false);
  const old=reads;
  for(let i=0;i<60;i++){
    assert.equal(solver.solve(anchor,0,14.6,-.22,ground,1,false),first);
    assert.equal(solver.solve(anchor,0,14.6,first.pitch,ground,1,false),first);
  }
  assert.equal(reads,old);
  solver.solve(anchor,0,14.6,-.22,ground,2,false);assert(reads>old);
  const prev=reads;
  solver.reset();solver.solve(anchor,0,14.6,-.22,ground,2,false);assert(reads>prev);
});
