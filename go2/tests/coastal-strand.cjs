const {test}=require('node:test');
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const strand=vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../coastal-strand.js'),'utf8')+';TidalStrand');
const w=257,h=257,C=128,radius=106,cell=1;
function world(x,z){
  const coast=radius-Math.hypot(x-C,z-C),a=Math.atan2(z-C,x-C);
  const relief=coast*(.45+.35*Math.cos(3*a));
  return Math.min(relief,Math.hypot(x-C,z-C)-16);
}
const data=new Float32Array(w*h);
for(let j=0;j<h;j++)for(let i=0;i<w;i++)data[i+j*w]=world(i,j);
const ctx={data,w,h,step:cell,X:0,Z:0,height:world,resort:(x,z)=>z>217&&x>C,wetland:(x,z)=>x<58&&z<129,centre:[C,C],
  forbid:(x,z,r)=>Math.abs(z-130)<3+r&&x>C};
test('real exterior coast in all directions, never the enclosed lake',()=>{
  const points=strand.outline(data,w,h,cell,0,0);
  assert(points.length>90);
  for(const p of points){
    assert(Math.abs(Math.hypot(p.x-C,p.z-C)-radius)<.1,'incorrect coast');
    assert(Math.abs(Math.hypot(p.nx,p.nz)-1)<1e-10);
  }
  for(const z of [1,-1])for(const x of [1,-1])assert(points.some(p=>z*(p.z-C)>40&&x*(p.x-C)>40));
});
test('deterministic distinct families, allowed slopes, protected routes free, real contact for larger rocks',()=>{
  const survey=strand.plan(ctx),repeat=strand.plan(ctx);assert.deepEqual(survey.stats,repeat.stats);
  assert.equal(survey.stats.directions.N+survey.stats.directions.E+survey.stats.directions.S+survey.stats.directions.W,survey.stats.total);
  assert(Object.values(survey.stats.directions).every(n=>n>20));assert(survey.counts.every(n=>n>0));
  const rows=[...survey.tiles.values()].flat();
  let checked=0;
  for(const p of rows){
    assert(!ctx.forbid(p.x,p.z,p.r));
    assert(Object.values(p).every(Number.isFinite));
    if(p.k<3&&p.sx>1&&p.sz>.61){
      assert(!ctx.resort(p.x,p.z)&&!ctx.wetland(p.x,p.z));
      const q={x:p.x,y:p.y+.02,z:p.z};survey.contact(q);
      assert(Math.hypot(q.x-p.x,q.z-p.z)>.27);checked++;
    }
  }
  assert(checked>=3);
});
test('eight original low-budget models, no invalid triangles; relief never shifts the zero contour',()=>{
  const count=[];
  for(let k=0;k<8;k++){
    let verts=0,area=0;strand.sculpt(k,{tri(c,a,b,d){
      assert(Number.isInteger(c)&&c>=0&&c<=0xffffff);
      assert([...a,...b,...d].every(Number.isFinite));
      const U=b.map((v,i)=>v-a[i]),V=d.map((v,i)=>v-a[i]);
      const n=Math.hypot(U[1]*V[2]-U[2]*V[1],U[2]*V[0]-U[0]*V[2],U[0]*V[1]-U[1]*V[0]);
      assert(n>1e-9);area+=n;verts+=3;
    }});assert(verts>=48&&verts<=960&&area>.15);count.push(verts);
  }
  assert(new Set(count).size>=6);
  for(let y=-6;y<=30;y+=.08)for(let d=-28;d<29;d+=2){
    const Y=strand.bed(1121,1916,y,d,.93,.1);
    assert.equal(Math.sign(Y),Math.sign(y));assert(Math.abs(Y-y)<1);
    if(Math.abs(y)<.16||Math.abs(d)>27)assert.equal(Y,y);
  }
});
