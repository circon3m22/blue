const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({});
const islandRoutes=vm.runInContext(fs.readFileSync(path.join(__dirname,'../korda/routes.js'),'utf8')+'\nislandRoutes',ctx);
class Point{
  constructor(x,z,y=1){Object.assign(this,{x,y,z})}
  copy(p){Object.assign(this,p);return this}
  clone(){return new Point(this.x,this.z,this.y)}
  sub(p){this.x-=p.x;this.y-=p.y;this.z-=p.z;return this}
  normalize(){const d=Math.hypot(this.x,this.y,this.z)||1;this.x/=d;this.y/=d;this.z/=d;return this}
  addScaledVector(p,s){this.x+=p.x*s;this.y+=p.y*s;this.z+=p.z*s;return this}
}
const p=(x,z)=>new Point(x,z);
const grid=(surface=(x,z,k,road)=>({cost:road?4:9}))=>islandRoutes({width:81,height:81,x0:-40,z0:-40,step:1,heights:new Float32Array(81*81),surface,point:p});
const clear=(nav,route)=>{assert.ok(route.length>1);for(let i=1;i<route.length;i++)assert.equal(nav.hit(route[i-1],route[i],.24),null)};
test('planned and rejoined path bend around a rotated house',()=>{
  const nav=grid(); nav.house(0,0,4.2,3.8,.47);
  const a=p(-12,0),b=p(12,0),cache={};
  const route=nav.follow(cache,a,b);clear(nav,route);
  const v=route[1].clone();v.z-=.4;
  clear(nav,nav.follow(cache,v,b));
});
test('route takes the bridge instead of a short swim',()=>{
  const nav=grid((x,z,k,road)=>({cost:Math.abs(x)<2&&Math.abs(z-8)>1.4?88:road?4:9}));
  nav.road([[-8,8],[8,8]],2.8);
  const route=nav.find(p(-2.1,0),p(2.1,0)); assert.ok(route.length>2);
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i];
    for(let n=0;n<=20;n++){const x=a.x+(b.x-a.x)*n/20,z=a.z+(b.z-a.z)*n/20;
      assert.ok(Math.abs(x)>=2||Math.abs(z-8)<=1.4,'route crossed water: '+x+','+z);}
  }
});
test('spawn, pursuit, knockback and group separation stay outside walls',()=>{
  const nav=grid();nav.house(0,0,4,3,.43);
  const spawned=nav.spawn(p(0,0));assert.ok(spawned);assert.equal(nav.hit(spawned,spawned,.46),null);
  const g={p:p(-9,0),hp:3},h={p:p(-9,-.4),hp:3},target=p(9,0);
  for(let i=0;i<320;i++){
    const before=g.p.clone(),aim=nav.steer(g,target),dir=aim.clone().sub(g.p).normalize();
    nav.move(g,dir,.12,[g,h],.05,.95);
    assert.equal(nav.hit(before,g.p,.46),null);
    if(Math.hypot(g.p.x-target.x,g.p.z-target.z)<.35)break;
  }
  assert.ok(Math.hypot(g.p.x-target.x,g.p.z-target.z)<.8,'guard failed to go around the house');
  const inside=p(0,0);
  for(let i=0;i<160;i++){
    const a=g.p.clone(),dir=nav.steer(g,inside).clone().sub(g.p).normalize();
    nav.move(g,dir,.1,[g],.05,.95);
    assert.equal(nav.hit(a,g.p,.46),null);
  }
  const recovered={p:p(0,0),hp:3};
  nav.move(recovered,p(1,0),.1,[recovered],.05,.95);
  assert.equal(nav.hit(recovered.p,recovered.p,.46),null);
});
