// Exercise the live map's wetland compiler without WebGL, image assets or network.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function part(a,b){
  const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,a);
  return html.slice(i,j);
}
// Use the original island paths, bridge footprints, height function,
// interpolation and noise. The input survey layers below are controlled
// independently so each path/river/bridge protection is tested in isolation.
const make=new Function(part('const mapX=x=>','const beachLeft')+
  part('  var { min: Sg, max: Pf','function he(x)')+
  part('  var { min: Ay, max: Of','  var { min: Pn, max: pn')+
  part('  var { min: Vc, max: Er','  var ZV = [')+
  `const Se=769,Hs=897,Ue=4/3,xOrigin=mapX(-200),zOrigin=mapZ(-200);
  const fields={};for(const [key,value] of Object.entries({blend:1,road:0,channel:0,habitat:255})){
    fields[key]=new Uint8Array(Se*Hs).fill(value);
  }
  fenGrid=fields;
  return {Vr,DT,crossings,c0,fenFacies,fields};`);
test('tidal runnels and peat strings have coherent, distinct, two-sided relief',()=>{
  const {fenFacies:f}=make();
  let low=[0,0],high=[0,0],both=0,samples=0;
  for(let x=737;x<=1050;x+=3.8)for(let z=2090;z<=2372;z+=3.6){
    const a=f(x,z,0),b=f(x,z,1);
    for(const [i,v] of [a,b].entries()){
      assert.ok(v>=0&&v<=1&&Number.isFinite(v));
      assert.ok(Math.abs(v-f(x+.035,z-.018,i))<.037,'height discontinuity');
      if(v<.26)low[i]++;if(v>.68)high[i]++;
    }
    if(Math.abs(a-b)>.27)both++;samples++;
  }
  for(const n of [...low,...high]) assert.ok(n/samples>.09,'lost a terrain type');
  assert.ok(both/samples>.35);
});
test('same bed at trails, entry points, bridge abutments and navigable channels',()=>{
  const {Vr,crossings,c0,fields}=make(),locations=[];
  for(const zone of Vr){
    locations.push([zone,...zone.entry]);
    for(let i=1;i<zone.path.length;i++){
      const [x,z]=zone.path[i-1],[X,Z]=zone.path[i],n=Math.ceil(Math.hypot(X-x,Z-z));
      for(let j=0;j<=n;j++)locations.push([zone,x+(X-x)*j/n,z+(Z-z)*j/n]);
    }
  }
  for(const b of crossings)for(let s=-5;s<=b.length+5;s+=.9)for(let t=-2;t<=2;t+=1){
    locations.push([Vr[0],b.x+s*b.dx-t*b.dz,b.z+s*b.dz+t*b.dx]);
  }
  const values=()=>locations.map(([z,x,y])=>c0(z,x,y).local);
  const high=values();fields.habitat.fill(0);assert.deepEqual(high,values());
  for(const key of ['road','channel']){
    fields[key].fill(1);
    const ps=Vr.map(z=>[z,z.x+37,z.z-13]);
    const test=()=>ps.map(([z,x,y])=>c0(z,x,y).local);
    const a=test();fields.habitat.fill(fields.habitat[0]?0:255);
    assert.deepEqual(test(),a);fields[key].fill(0);
  }
});
