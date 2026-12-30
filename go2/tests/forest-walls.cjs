const test=require('node:test'),assert=require('node:assert/strict')
const read=file=>require('node:fs').readFileSync(__dirname+'/../'+file+'.js','utf8')
const F=require('node:vm').runInNewContext(read('forest')+';ForestPost')
const slab=(x,z,w,d,top=3.18,bottom=-.15)=>({x,z,w:w/2,d:d/2,top,bottom})
const point=(x,z,y=0)=>({x,y,z})
const foot=p=>({...p,y:p.y+.15})
function lodge(){
 // ForestPost's management building: width 11, depth 7, doorway ±1.26,
 // same solid wall and furniture dimensions as in index.html (home()).
 return [
  slab(0,-3.5,11,.28),slab(-5.5,0,.28,7),slab(5.5,0,.28,7),
  ...[-1,1].map(s=>slab(s*(5.5+1.26)/2,3.5,5.5-1.26,.32)),
  ...[-1,1].map(s=>slab(s*(5.5-.98),0,1.36,7*.49,1)),
  ...[-1,1].map(s=>slab(s*(5.5-1.6),-3.1,2.4,.65,2.44)),
  slab(0,-1.84,2.54,1.2,1),
 ]
}
test('real-height ray hits a closed front panel from either side, passes doorway and clears a roofline',()=>{
 const walls=lodge()
 assert(F.trace(walls,point(-4,1.9,.8),point(-4,6,.8))<1)
 assert(F.trace(walls,point(-4,6,.8),point(-4,1.9,.8))<1)
 assert.equal(F.trace(walls,point(0,5,.9),point(0,2,.9)),1)
 assert.equal(F.trace(walls,point(0,2,.9),point(0,5,.9)),1)
 assert.equal(F.trace(walls,point(-4,1.9,4),point(-4,6,4)),1)
 assert(F.trace(walls,point(-4,3.47,5),point(-4,3.47,1))<1)
 assert(F.trace(walls,point(1.3,6,.8),point(1.3,2,.8))<1)
 assert.equal(F.trace(walls,point(-4,1.9,-1),point(-4,6,-1)),1)
})
test('swept movement and side separation cannot tunnel through the panel, even with large dt',()=>{
 const walls=lodge(),p=point(-4,5)
 F.walk(walls,p,0,-8)
 assert(p.z>3.5+.16+.33)
 F.walk(walls,p,2,-2)
 assert.equal(F.trace(walls,foot(p),foot(p),.33),1)
 const door=point(0,5)
 F.walk(walls,door,0,-3);assert.equal(door.z,2)
})
test('a ground guard routes through the real door, never across wall panels',()=>{
 for(const x of [-4,4])for(const targetX of [-4,4])for(const speed of [1.72,3.2]){
  const walls=lodge(),g={p:point(x,10)},target=point(targetX,2.55),dir={set(x,y,z){Object.assign(this,{x,y,z});return this},normalize(){let d=Math.hypot(this.x,this.z)||1;this.x/=d;this.z/=d;return this}}
  const p=g.p
  let crossed=false
  for(let i=0;i<600;i++){
   const old=foot(p)
   dir.set(target.x-p.x,0,target.z-p.z).normalize()
   F.steer(walls,g,target,dir,i*.08);F.walk(walls,p,dir.x*speed*.08,dir.z*speed*.08)
   assert.equal(F.trace(walls,old,foot(p),.329),1,'walk crossed a solid frame '+i)
   if(old.z>3.5&&p.z<=3.5){crossed=true;assert(Math.abs(p.x)<1.26-.32)}
   if(Math.hypot(p.x-target.x,p.z-target.z)<.25)break
  }
  assert(crossed&&Math.hypot(p.x-target.x,p.z-target.z)<.3,JSON.stringify({speed,x,targetX,p}))
 }
})
test('new barrier clips immediately and a removed one restores the direct route',()=>{
 const walls=[],p=point(0,4)
 F.walk(walls,p,0,-1);assert.equal(p.z,3)
 walls.push(slab(0,2,6,.32))
 F.walk(walls,p,0,-3);assert(p.z>2.49)
 walls.length=0
 F.walk(walls,p,0,-2);assert(p.z<1)
})
test('a live blast respects the actual wall at detonation, not the location of the warning on release',()=>{
 const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three'),api=require('node:vm').runInNewContext(['blast','skebob'].map(read).join('\n;')+';hostileBombs')
 const walls=lodge(),scene=new T.Scene(),hero=new T.Vector3(-3.4,0,4.35)
 let hits=0,blasts=0
 const blocked=(a,b)=>F.trace(walls,{x:a.x,y:a.y+.85,z:a.z},{x:b.x,y:b.y+.85,z:b.z})<1
 const bombs=api(T,scene,()=>0,s=>{if(s==='boom')blasts++},blocked)
 bombs.launch(new T.Vector3(-4,0,8),hero)
 hero.z=2.65
 bombs.tick(hero,1.48,()=>hits++)
 assert.equal(blasts,1);assert.equal(hits,0)
 // A blast through an already open passage must still hit.
 hero.set(0,0,4.25)
 bombs.launch(new T.Vector3(0,0,8),hero)
 hero.z=2.55
 bombs.tick(hero,1.48,()=>hits++)
 assert.equal(blasts,2);assert.equal(hits,1)
})
