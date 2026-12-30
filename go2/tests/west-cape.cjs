const test=require('node:test'),assert=require('node:assert/strict');
const {CapeWest:W}=require('./cape-scene.cjs')();
const {hypot,abs,min,max,floor}=Math;
// An independent, immutable synthetic native height raster. Its values are
// constructed once before binding the final upper sampler, not by recursively
// calling CaveWest.sculpt through the cavity.
const X=904,Z=2650,step=.5,N=153,M=101,raw=new Float32Array(N*M),final=new Float32Array(N*M);
const old=(x,z)=>9.95+Math.sin(x*.17+z*.13)*.84+Math.cos(x*.072-z*.22)*.69;
W.setTerrain(null);
for(let j=0;j<M;j++)for(let i=0;i<N;i++){const x=X+i*step,z=Z+j*step,k=i+j*N;raw[k]=old(x,z);final[k]=W.sculpt(x,z,raw[k])}
const sample=(data,x,z)=>{
  if(x<X||z<Z||x>X+(N-2)*step||z>Z+(M-2)*step)return old(x,z);
  const a=(x-X)/step,b=(z-Z)/step,i=floor(a),j=floor(b),k=i+j*N,u=a-i,v=b-j;
  return (data[k]*(1-u)+data[k+1]*u)*(1-v)+(data[k+N]*(1-u)+data[k+N+1]*u)*v;
};
const upper=(x,z)=>sample(final,x,z),lower=(x,z)=>W.tunnelFloor(x,z)??upper(x,z);
W.setTerrain(upper);
test('native roof remains intact; both mouth transitions and the lower route share dry continuous footing',()=>{
  let n=0,grade=0,covered=0,portals=0;
  for(const path of [W.path,W.grotto])for(let i=1;i<path.length;i++){
    const [x,z,y]=path[i-1],[X,Z,Y]=path[i],dist=hypot(X-x,Z-z),k=Math.ceil(dist/.12);
    let last=null;
    for(let j=0;j<=k;j++){
      const t=j/k,a=x+(X-x)*t,b=z+(Z-z)*t,H=lower(a,b),target=y+(Y-y)*t,o=W.cavity(a,b);
      assert(Number.isFinite(H)&&H>1.75&&abs(H-target)<.6,[a,b,H,target]);
      assert(W.reserved(a,b,.8));
      const p={x:a,y:H,z:b,capeLayer:o&&(o.covered||o.portal)?'lower':'upper'},q={...p};W.contact(q);
      assert(hypot(q.x-p.x,q.z-p.z)<.03,'centerline must be passable');
      if(last!==null)grade=max(grade,abs(H-last)/(dist/k));last=H;n++;
      if(o?.covered){covered++;assert(upper(a,b)>H+2);assert(o.ceiling>=H+1.9&&o.ceiling<upper(a,b)-.15);assert.equal(W.sculpt(a,b,13.55),13.55)}
      if(o?.portal){portals++;if(o.q<=.18){assert(W.entrance(a,b));assert.equal(W.floor(a,b,upper(a,b),null),o.floor)}}
    }
  }
  assert(n>500&&grade<1.10&&covered>250&&portals>15,[n,grade,covered,portals]);
  assert(!W.inside(...W.entry,upper(...W.entry)));
  assert(W.inside(940,2667.8,lower(940,2667.8)));
  assert(!W.inside(940,2667.8,upper(940,2667.8)));
  assert.equal(W.title(940,2667.8,lower(940,2667.8)),'Светящийся грот');
  assert.equal(W.sculpt(1020,2550,7.36),7.36);
  assert(W.landmarks.length===2&&new Set(W.landmarks.map(x=>x.id)).size===2);
});
test('actor-aware floor and mode retain the two layers, with actual portal entry and no side exit',()=>{
  const x=940,z=2667.8,o=W.cavity(x,z),Y=upper(x,z);
  assert(o.covered&&!o.portal);
  assert.equal(W.floor(x,z,Y,null),null);
  const p={x,y:Y,z,capeLayer:'upper'},q={x,y:o.floor,z,capeLayer:'lower'};
  assert.equal(W.floor(x,z,Y,p),null);assert.equal(W.floor(x,z,Y,q),o.floor);
  assert.equal(W.layer(p,Y,'upper'),'upper');assert.equal(W.layer(q,Y,'lower'),'lower');
  assert.equal(W.layer({...q,y:o.ceiling-.04},Y,'lower'),'lower');
  assert.equal(W.layer({...q,x:1050,z:2500},Y,'lower'),'upper');
  assert(W.entrance(947.5,2680)&&W.entrance(923,2675));
  assert.equal(W.layer({x:947.5,z:2680,y:lower(947.5,2680)},upper(947.5,2680),'upper'),'lower');
  let sides=0;
  for(let i=0;i<80;i++){
    const a=i*Math.PI/40,X=x+4.5*Math.cos(a),Z=z+4.5*Math.sin(a),s=W.cavity(X,Z);
    if(!s?.covered||s.q<-.23||s.q>.35)continue;
    const A={x:X,y:s.floor,z:Z,capeLayer:'lower'},B={...A};W.contact(B);
    if(hypot(A.x-B.x,A.z-B.z)>.02)sides++;
    const U={...A,y:upper(X,Z),capeLayer:'upper'},V={...U};W.contact(V);assert.deepEqual(U,V);
  }
  assert(sides>0,'lower cave walls constrain but upper walker does not collide');
});
test('underground mesh vertices stay below native relief, and the original upper sky remains visible outside',()=>{
  let created=[],triangles=0,covered=0;
  const assertNumber=value=>assert(Number.isFinite(value));
  const mats=()=>({emissive:{setHex:assertNumber},colorWrite:true,depthWrite:true,clone(){return {...this}}});
  class Group{constructor(){this.children=[];this.visible=true}add(...o){this.children.push(...o)}}
  class PointLight{constructor(){this.position={set(x,y,z){assert(Number.isFinite(x+y+z))}}}}
  class MeshBasicMaterial{}
  const T={Group,PointLight,MeshBasicMaterial,DoubleSide:2,Color:require('three').Color},scene=new Group();
  const art=(fn,name)=>{const m={name,position:{},material:mats(),visible:true};created.push(m);
    const primitive=(...args)=>{assert(args.flat(Infinity).every(Number.isFinite),[name,args])};
    const tri=(color,a,b,c)=>{
      primitive(color,a,b,c);assert(Number.isInteger(color)&&color>=0&&color<=0xffffff);
      const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
      assert(hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-10,name+' degenerate');
      for(const p of [a,b,c]){const o=W.cavity(p[0],p[2]);if(name!=='Грот · сланец над входами'&&name!=='Грот · сечение породы'&&o?.covered&&o.q<-.08){covered++;assert(p[1]<upper(p[0],p[2])+.012,[name,p,upper(p[0],p[2])])}}
      triangles++
    };
    fn({tri,bud:primitive,rod:primitive,box:primitive,pole:primitive,cone:primitive});return m};
  const frame=W.build(T,scene,art,upper),roof=created.find(m=>m.name.includes('настоящий нижний свод'));
  assert(roof&&triangles>60000&&triangles<72000&&covered>20000);
  const a={x:940,y:upper(940,2667.8),z:2667.8,capeLayer:'upper'},b={x:940,y:lower(940,2667.8),z:2667.8,capeLayer:'lower'};
  const cam={isOrthographicCamera:true,position:{x:953,y:32,z:2690}};
  frame(a,cam,12,true,()=>false);assert.equal(roof.material.colorWrite,true);
  frame(b,cam,12,true,()=>false);assert.equal(roof.material.colorWrite,false);assert.equal(roof.material.depthWrite,false);assert(roof.castShadow);
  frame(b,{...cam,isOrthographicCamera:false},12,true,()=>false);assert.equal(roof.material.colorWrite,true,'the actual cavern ceiling must not disappear in native orbit');
  frame(a,cam,12,true,()=>true);assert.equal(roof.material.colorWrite,true);
  assert(created.every(m=>!m.name.includes('наружный свод')));
});
