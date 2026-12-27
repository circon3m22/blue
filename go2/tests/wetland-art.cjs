/** node --test go2/tests/wetland-art.cjs: exact production meshes, without a GPU. */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=path.join(__dirname,'..'),artSrc=fs.readFileSync(path.join(src,'wetland-art.js'),'utf8'),html=fs.readFileSync(path.join(src,'index.html'),'utf8');
class Vec{fromArray(a){[this.x,this.y,this.z]=a;return this}constructor(x=0,y=0,z=0){Object.assign(this,{x,y,z})}
 sub(v){this.x-=v.x;this.y-=v.y;this.z-=v.z;return this} normalize(){let d=Math.hypot(this.x,this.y,this.z)||1;this.x/=d;this.y/=d;this.z/=d;return this}
 crossVectors(a,b){this.x=a.y*b.z-a.z*b.y;this.y=a.z*b.x-a.x*b.z;this.z=a.x*b.y-a.y*b.x;return this}
 addScaledVector(v,s){this.x+=v.x*s;this.y+=v.y*s;this.z+=v.z*s;return this}toArray(){return [this.x,this.y,this.z]}}
class Color{setHex(c){this.r=(c>>16)/255;this.g=(c>>8&255)/255;this.b=(c&255)/255;return this}
 multiplyScalar(v){this.r*=v;this.g*=v;this.b*=v;return this}}
class Geo{constructor(){this.attributes={}}setAttribute(k,arr){this.attributes[k]=arr}computeVertexNormals(){}computeBoundingSphere(){}}
class Attr{constructor(a,n){this.array=a;this.itemSize=n}}
const beg=html.indexOf('  function bogGeometry('),end=html.indexOf('  var { min: G0',beg);
assert(beg>0&&end>beg);
const {art,mesh}=vm.runInNewContext(artSrc+html.slice(beg,end)+';({art:WetlandArt,mesh:bogGeometry})',{Ht:Color,Z:Vec,se:Geo,Wt:Attr,tm:()=>()=>.45});
const sample=(kind,lod)=>{const a=mesh(kind,lod).attributes,p=a.position.array;
 assert.equal(a.color.array.length,p.length);
 assert.equal(a.swampPlantFlex.array.length,p.length/3);
 assert(p.every(Number.isFinite)&&a.color.array.every(Number.isFinite)&&a.swampPlantFlex.array.every(Number.isFinite));
 let h=-Infinity,r=0;for(let i=0;i<p.length;i+=3){h=Math.max(h,p[i+1]);r=Math.max(r,Math.hypot(p[i],p[i+2]))}
 return {triangles:p.length/9,h,r,raw:p};
};
test('twelve wetland tree forms have horizon art; new shapes thin out across all three tiers',()=>{
 assert.equal(art.forms.length,12);assert.equal(new Set(art.horizons).size,12);
 for(const id of art.trees){
  const [a,b,c]=[0,1,2].map(l=>sample(id,l));
  assert(a.triangles>b.triangles&&b.triangles>c.triangles,id+' LOD');
  assert(a.triangles<1800&&c.triangles<380,id+' budget '+a.triangles+'/'+c.triangles);
  assert(a.h>=3&&a.h<6.1&&a.r<=2.95,id+' envelope');
  if(id==='bog-larch') assert(a.r<1.66,'replacement for slender snag must fit its seat');
  assert(Math.abs(a.h-c.h)<.7&&Math.abs(a.r-c.r)<.55,id+' LOD popping');
  assert.deepEqual(a.raw,sample(id,0).raw);
 }
});
test('four shallow-water, brackish and peat forms are finite, deterministic and use existing instance pools',()=>{
 for(const id of ['water-spangles','saltwort','peat-tussock','bogbean']){
  const a=sample(id,0);assert(a.triangles>30&&a.triangles<400&&a.r<1.1,id);
  if(id==='water-spangles')assert(a.h<.12,'float only on the water skin');
 }
 assert.equal(art.cover('water-lily',true,122,21,.3,{waterDepth:.9,mud:.4}),'water-spangles');
});
test('habitats retain original trees and both regional signatures; soil/flooded stands diverge',()=>{
 const orig=new Set(),mang=new Set(),fen=new Set(),wet={waterDepth:.5,mud:.8,habitat:.1},dry={waterDepth:0,mud:.2,habitat:.9};
 let changed=0,all=0;
 for(let x=650;x<1080;x+=7)for(let z=1750;z<2200;z+=7){
  const r=x*z%6.27;
  for(let k=0;k<5;k++)orig.add(art.tree(k,true,x,z,r,wet));
  const w=art.tree(5,true,x,z,r,wet),d=art.tree(5,true,x,z,r,dry);
  mang.add(w);mang.add(d);fen.add(art.tree(6,false,x,z,r,dry));fen.add(art.tree(6,false,x,z,r,wet));
  changed+=w!==d;all++;
 }
 assert.equal(orig.size,5);assert.deepEqual([...mang].sort(),[5,8,9]);assert.deepEqual([...fen].sort((a,b)=>a-b),[6,10,11]);
 assert(changed/all>.25,'hydrological weight is visible in the selected stands');
});
