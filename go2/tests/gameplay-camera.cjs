const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const T=require('three');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const G=vm.runInNewContext(read('gameplay-camera.js')+';GameplayCamera');
const camera=new T.PerspectiveCamera(48,1.5,.1,120);
camera.position.set(1,1.55,9);camera.lookAt(1,1.55,0);camera.updateMatrixWorld(true);
const actor=(x,y,z,r=.5)=>({p:new T.Vector3(x,y,z),radius:r});
const center=a=>a.p.clone(),radius=a=>a.radius;
test('third person centre ray chooses the nearest true hit, not a close-looking actor off axis',()=>{
 const near=actor(1,1.55,1),far=actor(1,1.55,-4),off=actor(.35,1.55,3,.4);
 const hit=G.aim(camera,()=>1,[off,far,near],center,radius);
 assert.equal(hit.target,near);assert(Math.abs(hit.point.z-1.5)<1e-6);
 assert(hit.point.clone().project(camera).lengthSq()<1); // centre in screen x/y
 const p=hit.point.clone().project(camera);assert(Math.abs(p.x)<1e-6&&Math.abs(p.y)<1e-6);
});
test('a surface before the actor wins; a muzzle wall still blocks a visible shoulder target',()=>{
 const enemy=actor(1,1.55,0),muzzle=new T.Vector3(0,1.2,0);
 const surface=G.aim(camera,()=>.05,[enemy],center,radius);
 assert.equal(surface.target,null);assert(Math.abs(surface.point.distanceTo(camera.position)-3)<1e-6);
 const parallax=G.aim(camera,(a)=>a.x===0?.12:1,[enemy],center,radius,muzzle);
 assert.equal(parallax.target,enemy);assert.equal(parallax.blocked,true);
});
test('the shoulder offset is perpendicular to the actual forward direction and never shifts the photo rig',()=>{
 for(let yaw=-6;yaw<=6;yaw+=.15){
  const [x,z]=G.shoulder(yaw,8.6);
  assert(Math.abs(x*Math.sin(yaw)+z*Math.cos(yaw))<1e-6);
  assert(Math.hypot(x,z)>.9&&Math.hypot(x,z)<=1.11);
 }
 assert.equal(G.parse('3d'),false);assert.equal(G.parse(null),true);
 const source=read('index.html');
 assert(source.includes('h ? ((g -= W * 0.007), adjustPhotoPitch(et*.006))'));
 assert(source.indexOf('if (h) {\n        // Remain in the orbit')<source.indexOf('GameplayCamera.shoulder'));
 assert(source.includes('if(!w.fixed&&!w.photo){qt.combat.cursor.set(0,0);qt.combat.cursor.manual=true}'));
 assert(source.includes('const shot=GameplayCamera.aim(ct,Et,Bt(true)'));
 assert(source.includes('GameplayCamera.aim(Dt,Nt,Kt()'));
});
test('settings save the selected camera independent of a pause modal; startup consumes the same preference',()=>{
 const state={},doc={dispatchEvent(e){state.event=e.detail}},keys={};
 const excerpt=read('campaign.js').slice(read('campaign.js').indexOf("  const cameraKey="),read('campaign.js').indexOf('  function reset(all)'));
 const api=vm.runInNewContext(excerpt+';({cameraTop,setCamera})',{document:doc,localStorage:{getItem:k=>keys[k],setItem:(k,v)=>keys[k]=v},CustomEvent:class{constructor(n,v){this.detail=v.detail}}});
 assert.equal(api.cameraTop(),true);api.setCamera(false);
 assert.equal(api.cameraTop(),false);assert.equal(keys['go2-camera-view'],'3d');assert.equal(state.event.top,false);
 api.setCamera(true);assert.equal(keys['go2-camera-view'],'top');
 assert(read('index.html').includes('w.fixedMode(Campaign.cameraTop(),true)'));
 assert(read('winter.html').includes('fixed:Campaign.cameraTop()'));
 assert(read('campaign.js').includes('<option value="top">Сверху</option><option value="3d">3D</option>'));
});
test('Rakushki wall ray stops at the authentic facade but can pass through its actual doorway',()=>{
 const house={x:1,z:2,r:3,l:4,i:3,door:.5,base:8,multi:false,a:.36};
 const c=Math.cos(house.a),s=Math.sin(house.a);
 const local=(h,x,z)=>[(x-h.x)*c-(z-h.z)*s,(x-h.x)*s+(z-h.z)*c];
 const world=(x,y,z)=>({x:house.x+x*c+z*s,y:y+house.base,z:house.z-x*s+z*c});
 assert(G.houseTrace(world(-2,1,6),world(-2,1,0),[house],local)<1);
 assert.equal(G.houseTrace(world(.5,1,6),world(.5,1,0),[house],local),1);
 assert(G.houseTrace(world(.5,2.7,6),world(.5,2.7,0),[house],local)<1);
 assert(G.houseTrace(world(0,1,0),world(5,1,0),[house],local)<1);
 assert.equal(G.houseTrace(world(.5,1,6),world(.5,1,5),[house],local),1);
});
