const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs'),path=require('node:path');
const T=require('../cape-terrain.js');
const root=path.join(__dirname,'..');
// A natural upper survey with a low interpolated ramp; actual index
// order corresponds to native NT(1) (clockwise from top, upwards normal).
function surface(){
 const p=[],idx=[],w=15,h=9;
 for(let z=0;z<h;z++)for(let x=0;x<w;x++)p.push(x,x<=2?1+x:x>=12?15-x:4.7,z);
 for(let z=0;z<h-1;z++)for(let x=0;x<w-1;x++){const a=x+w*z,b=a+1,c=a+w,d=c+1;idx.push(a,c,b,b,c,d)}
 return {p,idx};
}
function cavity(x,z){
 const q=Math.abs(z-4)-1.4;
 if(x<2||x>12||q>.45)return null;
 return {covered:x>3.1&&x<10.6,portal:x<=3.1||x>=10.6,floor:1+.018*x,q};
}
test('native outer vertices never move; only tiny portal and occupied roof indices differ',()=>{
 const {p,idx}=surface(),before=p.slice();
 const m=T.split(p,idx,cavity);
 assert.deepEqual(p,before);
 assert.ok(m.portalTriangles>0&&m.roofTriangles>0);
 assert.equal(m.outside.length,idx.length-3*m.portalTriangles);
 assert.equal(m.inside.length,m.outside.length-3*m.roofTriangles);
 const retained=new Set(m.inside);
 for(let i=0;i<idx.length;i+=3){
   const q=idx.slice(i,i+3);
   if(q.every(k=>p[3*k+2]<=1||p[3*k+2]>=7))assert(q.every(k=>retained.has(k)));
 }
 assert.ok(m.outside.length>idx.length*.82);
 assert.ok(m.inside.length>idx.length*.55);
});
test('portal refinement keeps the exact native surface plane and UV continuity',()=>{
 const {p,idx}=surface(),before=p.slice(),uv=[];
 for(let i=0;i<p.length;i+=3)uv.push(p[i]/14,p[i+2]/8);
 const n=p.length,m=T.split(p,idx,cavity,uv);
 assert.deepEqual(p.slice(0,n),before);
 assert.ok(m.refinedVertices>0&&p.length>n&&uv.length===2*p.length/3);
 assert(m.outside.every(i=>i<p.length/3));
 assert.ok(m.rim.length>0&&m.rim.length%18===0&&m.rim.every(Number.isFinite));
 for(let i=0;i<m.rim.length;i+=18){
  assert.ok(m.rim[i+1]>=m.rim[i+4]);
  assert.ok(m.rim[i+7]>=m.rim[i+16]);
 }
 for(let i=n/3;i<p.length/3;i++){
   assert.ok(Number.isFinite(p[i*3+1]));
   assert.ok(Math.abs(uv[2*i]-p[3*i]/14)<1e-8);
   assert.ok(Math.abs(uv[2*i+1]-p[3*i+2]/8)<1e-8);
 }
});
test('lower native floor exists only in the cavity and has finite upward windings',()=>{
 const mesh=T.floorMesh([0,14,0,8],cavity,()=>4.7,.48);
 assert.ok(mesh.index.length>200);
 for(let i=0;i<mesh.index.length;i+=3){
  const [a,b,c]=mesh.index.slice(i,i+3).map(k=>mesh.pos.slice(k*3,k*3+3));
  assert.ok([...a,...b,...c].every(Number.isFinite));
  const q=cavity((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3);
  assert(T.supportMask(q));
  assert.ok((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0);
 }
 assert.equal(T.intersects([906,976,2653,2695],900,2605,985,2690),true);
 assert.equal(T.intersects([906,976,2653,2695],1500,2000,1585,2085),false);
});
test('only native cave terrain mask is used and above-ground view remains intact',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(html,/CapeTerrain\.split\(m,l\[0\]\.array,CapeWest\.cavity,v,CapeWest\.cutaway\)/);
 const stream=fs.readFileSync(path.join(root,'world-stream.js'),'utf8');
 assert.match(html,/streamTerrain\(d,p,cutCave,topFrame\)/);
 assert.match(stream,/g\.caveOutside&&\(cut\|\|d<390\)/);
 assert.match(stream,/cut\?g\.caveInside:g\.caveOutside/);
 assert.match(html,/CapeTerrain\.floorMesh\(CapeWest\.bounds,CapeWest\.cavity,Mn\)/);
 assert.match(html,/const material=n\.clone\(\)/);
 assert.match(html,/!w\.photo&&CapeExplore\.underground\(k\(\)\.p\)&&ht\.isOrthographicCamera/);
});
