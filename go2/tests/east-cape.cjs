const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','cape-east.js'),'utf8');
const E=vm.runInNewContext(src+'\nCapeEast');
const {hypot,exp}=Math;
const base=(x,z)=>3.2+16*exp(-(((x-1300)/31)**2+((z-2631)/29)**2))-.2*Math.max(0,x-1340);
const floor=(x,z)=>E.sculpt(x,z,base(x,z));
const points=(a,b,spacing=.3)=>{
 const n=Math.ceil(hypot(a[0]-b[0],a[1]-b[1])/spacing);
 return Array.from({length:n+1},(_,i)=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n])
};
test('east terrain is local, deterministic, slope-bounded and reaches every landmark',()=>{
 for(const [x,z] of [[1080,2530],[957,2679],[1450,2650],[1200,2620]]) assert.equal(E.sculpt(x,z,4.27),4.27);
 let n=0,maxGrade=0;
 for(let i=1;i<E.fullRoute.length;i++){
  const route=points(E.fullRoute[i-1],E.fullRoute[i]);
  let last;
  for(const [x,z] of route){
   const y=floor(x,z);assert(Number.isFinite(y));assert.equal(y,floor(x,z));assert(E.reserved(x,z));
   assert(y>.80,'dry walkable route');
   if(last)maxGrade=Math.max(maxGrade,Math.abs(y-last[2])/hypot(x-last[0],z-last[1]));
   last=[x,z,y];n++;
  }
 }
 assert(n>420);assert(maxGrade<.78,'grade '+maxGrade);
 for(const p of E.landmarks){
  assert(E.reserved(p.x,p.z));assert(floor(p.x,p.z)>1.5);
  assert(E.route.some(q=>hypot(q[0]-p.x,q[1]-p.z)<p.radius));
  assert.equal(E.title(p.x,p.z),p.label);
 }
 assert.equal(E.title(1080,2520),'');
});
test('shallow, ocean-connected pools have different shorelines and leave the dry path free',()=>{
 for(const [x,z,a,b] of E.pools){
  const y=floor(x,z);
  assert(y<-.13&&y>-.65,'water depth '+y);
  assert(E.reserved(x,z,.1));
  assert(floor(x-a*.8,z-b*.4)>y+.30,'raised rim');
 }
 // The three outlets in the genuine heightfield continue downward to the sea
 // (outside their sculpt footprint natural ocean depth takes over).
 for(const [a,b] of [[[1366.5,2640.3],[1374,2638.6]],[[1368.2,2629.7],[1376,2628.2]],[[1363.9,2654],[1374,2651.7]]])
  for(const [x,z] of points(a,b,.36))assert(floor(x,z)<.18,'dry outlet '+x+','+z);
});
test('finite low-poly stone arch, physical pillars and tide details preserve a traversable opening',()=>{
 class G{constructor(){this.children=[];this.visible=true}add(o){this.children.push(o)}}
 const scene=new G();let triangles=0,primitives=0;
 const primitive=(...q)=>{assert(q.flat(Infinity).every(Number.isFinite));primitives++};
 const art=(draw,name)=>{
  draw({tri(...args){
    primitive(...args);const [ink,a,b,c]=args;const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
    assert(hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,'degenerate stone facet');
    triangles++;
  },bud:primitive,pole:primitive});
  return {name,visible:true,layers:{enable(){}}};
 };
 const update=E.build({Group:G},scene,art,floor),root=scene.children[0];
 assert.equal(root.children.length,8);assert(triangles>4000&&triangles<10000);assert(primitives>triangles);
 assert(E.debug().length>4&&E.debug().length<30);
 for(const p of E.debug()){
  const hero={x:p.x,z:p.z,y:floor(p.x,p.z)};E.contact(hero);
  assert(hypot(hero.x-p.x,hero.z-p.z)>=p.r,'solid footprint not enforced');
 }
 for(let i=1;i<E.fullRoute.length;i++)for(const [x,z] of points(E.fullRoute[i-1],E.fullRoute[i])){
  const p={x,z,y:floor(x,z)};E.contact(p);assert(hypot(p.x-x,p.z-z)<.003,'new art blocks authored route');
 }
 const view={position:{x:E.arch.x+13,y:E.arch.y+24,z:E.arch.z+18},isOrthographicCamera:true};
 update({x:E.arch.x+4,z:E.arch.z+4,y:E.arch.y},view,1,true,id=>id==='east-tide');
 assert(root.visible);assert.equal(root.children.find(q=>q.name==='Янтарь Восточного мыса').visible,false);
 assert.equal(root.children.find(q=>q.name==='Дублон Восточного мыса').visible,true);
 update({x:1080,z:2490,y:2},view,2,true,()=>false);assert.equal(root.visible,false);
});
test('paint respects all alpha masks and only modifies the east district',()=>{
 const width=150,height=125,x0=1240,z0=2550,step=1.05;
 const p=new Uint8Array(width*height*4).fill(100),s=new Uint8Array(width*height*4),cn=new Float32Array(width*height);
 for(let j=0;j<height;j++)for(let i=0;i<width;i++)cn[i+j*width]=floor(x0+i*step,z0+j*step);
 E.paint(p,s,cn,x0,z0,step,width,height);
 let painted=0,marked=0;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const k=4*(i+j*width),x=x0+i*step,z=z0+j*step;
  assert.equal(p[k+3],100);if(p[k]!==100||p[k+1]!==100||p[k+2]!==100){
   painted++;assert(x>=E.bounds[0]-step&&x<=E.bounds[1]+step&&z>=E.bounds[2]-step&&z<=E.bounds[3]+step);
  }
  if(s[k+3])marked++;
 }
 assert(painted>900&&marked>200);
});
