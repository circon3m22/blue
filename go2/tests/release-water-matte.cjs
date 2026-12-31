const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),T=require('three');
const read=n=>fs.readFileSync(require.resolve('../'+n),'utf8');
function rig(perspective=false){
 const api=vm.runInNewContext(read('water-ink.js')+';KordaWaterInk'),world=new T.Scene(),camera=perspective?new T.PerspectiveCamera(54,1.8,.1,400):new T.OrthographicCamera(-14,14,8,-8,.1,400);
 camera.position.set(0,20,0);camera.lookAt(0,0,0);camera.updateMatrixWorld();
 const geo=new T.PlaneGeometry(210,210).rotateX(-Math.PI/2),mat=new T.ShaderMaterial();
 const mesh=(k,x,z,bounds)=>{const a=api.mark(new T.Mesh(geo,mat),k,bounds);world.add(a);a.position.set(x,0,z);return a};
 let draws=0,active=0,old={};const gl={autoClear:true,shadowMap:{autoUpdate:true},getRenderTarget:()=>old,getClearAlpha:()=>1,getClearColor:x=>x,
   setRenderTarget:x=>old=x,setClearColor(){},clear(){},render:s=>{draws++;active=s.children.filter(q=>q.visible).length}};
 const matte=api.create(T),depth=new T.DepthTexture(320,180),draw=()=>{world.updateMatrixWorld(true);matte.draw(gl,world,camera,depth,320,180);return [draws,active,matte.uniforms.waterInkEnabled.value]};
 return {api,mesh,world,camera,draw,geo};
}
test('inland water matte never submits the empty middle of the horizon ring; coastal and camera-transformed strips still draw',()=>{
 const {mesh,camera,draw,world}=rig(),b=(x0,z0,x1,z1)=>new T.Box3(new T.Vector3(x0,-4,z0),new T.Vector3(x1,4,z1));
 const sea=mesh('ocean',0,0,b(-50,-50,50,50));
 assert.deepEqual(draw(),[0,0,false]);camera.position.x=52;camera.lookAt(52,0,0);camera.updateMatrixWorld();assert.deepEqual(draw(),[1,1,true]);
 sea.position.x=52;assert.deepEqual(draw(),[1,1,false]);
 // The room stage temporarily replaces scene.children, leaving original parents intact.
 sea.position.x=0;world.updateMatrixWorld(true);world.children=[];assert.deepEqual(draw(),[1,1,false]);
});
test('pitched and oblique views never cull a visible sampled ocean point at any height inside its wave slab',()=>{
 for(const perspective of [true,false]){
  const {mesh,camera,draw}=rig(perspective),box=new T.Box3(new T.Vector3(-50,-4,-50),new T.Vector3(50,4,50));
  mesh('ocean',0,0,box);const vp=new T.Matrix4(),fr=new T.Frustum(),p=new T.Vector3();let positive=0;
  for(let i=0;i<45;i++){
   const a=i*2.39;camera.position.set(82*Math.cos(a),8+i%6*4,80*Math.sin(a));
   camera.lookAt(50*Math.cos(a+.48),i%4-2,53*Math.sin(a+.48));camera.updateMatrixWorld();
   fr.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   let exposed=false;
   for(let x=-100;x<=100&&!exposed;x+=6)for(let z=-100;z<=100&&!exposed;z+=6){
    if(Math.max(Math.abs(x),Math.abs(z))<50)continue;
    for(const y of [-3.9,0,3.9])if(fr.containsPoint(p.set(x,y,z))){exposed=true;break}
   }
   const enabled=draw()[2];if(exposed){assert.ok(enabled,`missed sampled horizon in view ${i}, perspective=${perspective}`);positive++}
  }
  assert.ok(positive>=30);
 }
});
test('offscreen patches do not scan the top-level scene list; an onscreen patch retains staging and visibility checks',()=>{
 const {mesh,draw,world}=rig();for(let i=0;i<80;i++)mesh('river',500+i*10,500);const near=mesh('river',0,0);let scans=0;
 const list=world.children;list.includes=function(n){scans++;return Array.prototype.includes.call(this,n)};
 assert.deepEqual(draw(),[1,1,true]);assert.equal(scans,1);near.visible=false;assert.deepEqual(draw(),[1,1,false]);assert.equal(scans,1);
});
test('both native thermal sheets register with the depth-tested water matte, not the mineral rim or volumetric mist',()=>{
 const marks=[];const H=vm.runInNewContext(read('hot-springs.js')+';HotSprings',{KordaWaterInk:{mark(m,k){marks.push([m,k]);return m}}});
 const h=(x,z)=>68+.018*(z-1980),site=H.plan({paths:[[[1040,1980],[1220,1980]]],height:h,safe:(x,z,r)=>Math.abs(z-1980)>r});assert.ok(site);
 const s=new T.Scene();H.create(T,s,()=>new T.Group(),h);assert.equal(marks.length,2);
 for(const [m,k] of marks){assert.equal(m.name,'Термальная вода');assert.equal(k,'surface');assert.equal(m.material.depthWrite,false);assert.equal(m.material.forceSinglePass,true);assert.ok(m.parent)}
});
