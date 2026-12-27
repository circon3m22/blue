const test=require('node:test'),assert=require('node:assert/strict');
const W=require('../cape-west.js');
const {hypot,abs,min,max}=Math;
const old=(x,z)=>9.6+Math.sin(x*.17+z*.13)*2.1+Math.cos(x*.072-z*.22)*1.8;
const height=(x,z)=>W.sculpt(x,z,old(x,z));
test('west passage and branching grotto are continuous dry, walkable and clear from native camera',()=>{
  let n=0,grade=0;
  for(const path of W.routes)for(let i=1;i<path.length;i++){
    const [x,z,y]=path[i-1],[X,Z,Y]=path[i],dist=hypot(X-x,Z-z),k=Math.ceil(dist/.12);
    let last=null;
    for(let j=0;j<=k;j++){
      const t=j/k,a=x+(X-x)*t,b=z+(Z-z)*t,H=height(a,b),target=y+(Y-y)*t;
      assert(Number.isFinite(H)&&H>1.75&&abs(H-target)<.4,[a,b,H,target]);
      assert(W.reserved(a,b,.8));
      const p={x:a,y:H,z:b},q={...p};W.contact(q);
      assert(hypot(q.x-p.x,q.z-p.z)<.03,'centerline must be passable');
      if(last!==null)grade=max(grade,abs(H-last)/(dist/k));last=H;n++;
      for(let d=.42;d<13;d+=.42){
        const yCam=H+.9+d*1.04;assert(height(a+.58*d,b+.8*d)<yCam+.03,'native camera terrain occlusion at '+[a,b,d]);
      }
    }
  }
  assert(n>500&&grade<.75);
  assert(!W.inside(...W.entry,height(...W.entry)));
  assert(W.inside(940,2667.8,height(940,2667.8)));
  assert.equal(W.title(940,2667.8),'Светящийся грот');
  assert(!W.inside(917,2673,height(917,2673)));
  assert.equal(W.sculpt(1020,2550,7.36),7.36);
  assert(W.landmarks.length===2&&new Set(W.landmarks.map(x=>x.id)).size===2);
});
test('both open arches share collision profiles; cave side prevents wall traversal',()=>{
  for(const [x,z] of [[945.1264044944,2676.5903932584],[927.735,2680.9766849176],[944.5776923077,2668]]){
    const q=W.section(x,z);
    const p={x,y:q.y,z},H={...p};
    W.contact(p);assert(hypot(p.x-H.x,p.z-H.z)>.02,'cave side does not constrain walking');
    const fly={...H,y:q.y+12};W.contact(fly);assert.deepEqual(fly,{...H,y:q.y+12});
  }
  for(const [x,z] of [W.path[0],W.path.at(-1),W.grotto.at(-1)]){
    const p={x,z,y:height(x,z)},before={...p};W.contact(p);assert.deepEqual(p,before);
  }
});
test('cave build emits bounded finite geometry and native cutaway restores roofs',()=>{
  let created=[],triangles=0,shadow;
  const mats=()=>({colorWrite:true,depthWrite:true,clone(){return {...this}}});
  class Group{constructor(){this.children=[];this.visible=true}add(o){this.children.push(o)}}
  class PointLight{constructor(){this.position={set(x,y,z){assert(Number.isFinite(x+y+z))}}}}
  class MeshBasicMaterial{}
  const T={Group,PointLight,MeshBasicMaterial,DoubleSide:2},scene=new Group();
  const art=(fn,name)=>{const m={name,material:mats(),visible:true};created.push(m);
    const primitive=(...args)=>{assert(args.flat(Infinity).every(Number.isFinite),[name,args])};
    const tri=(color,a,b,c)=>{
      primitive(color,a,b,c);assert(Number.isInteger(color)&&color>=0&&color<=0xffffff);
      const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);
      assert(hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-8,name+' degenerate');
      triangles++
    };
    fn({tri,bud:primitive,rod:primitive,box:primitive,pole:primitive,cone:primitive});return m};
  const frame=W.build(T,scene,art,height),roof=created.find(m=>m.name.includes('своды'));
  assert(roof&&triangles>600&&triangles<6500);
  const a={x:962.5,y:height(962.5,2667.7),z:2667.7},b={x:940,y:height(940,2667.8),z:2667.8};
  const cam={isOrthographicCamera:true,position:{x:953,y:32,z:2690}};
  frame(a,cam,12,true,()=>false);assert.equal(roof.material.colorWrite,true);
  frame(b,cam,12,true,()=>false);assert.equal(roof.material.colorWrite,false);assert.equal(roof.material.depthWrite,false);assert(roof.castShadow);
  frame(a,cam,12,true,()=>true);assert.equal(roof.material.colorWrite,true);
  assert(created.filter(m=>m.name.includes('гrotto')||m.name.includes('грот')||m.name.includes('карман')).length>=2);
});
