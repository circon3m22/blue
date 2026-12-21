import * as T from 'three'
import {battle} from './south-beach-battle-source.js'
import {shore} from './shore.js'
import {ground,seabed} from './terrain.js'

const {sin,cos,hypot,min,max,PI}=Math
const TAU=PI*2
export const isSouthBeach=(x,z)=>x>=884&&x<=1604&&z>=shore(x)-103&&z<=shore(x)+39
// Use original local placements around the central bay, following the Korda shoreline.
export const southMiniPoint=(x,z)=>{
 const east=1080+x
 return {x:east,z:shore(east)-18.75+z}
}
const originalSuns=[[1.9*sin(-4*.44)-.16*(-4),-4],[-2.65,-5],[1.9*sin(-10*.44)-.16*(-10),-10],[4.5,-11.6],[1.9*sin(6*.44)-.16*6,6]]
export function mountSouthBeachBattle({scene,group,water,town,dog,head,arms,audio,revive}){
 const arena=group(scene)
 // These are the exact mini-island primitive resolutions, kept separate
 // from the large map's cheaper environmental shapes.
 const unit=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,18,14),rock=new T.DodecahedronGeometry(1)
 const colors=new Map(),cylinders=new Map()
 function mesh(parent,geo,color,x,y,z,w=1,h=1,d=1){
  if(!colors.has(color))colors.set(color,new T.MeshLambertMaterial({color,side:T.DoubleSide}))
  const piece=new T.Mesh(geo,colors.get(color))
  piece.scale.set(w,h,d);piece.position.set(x,y,z);piece.castShadow=piece.receiveShadow=true;parent.add(piece)
  return piece
 }
 const box=(p,c,...a)=>mesh(p,unit,c,...a),ball=(p,c,...a)=>mesh(p,sphere,c,...a),blob=(p,c,...a)=>mesh(p,rock,c,...a)
 function tube(p,c,x,y,z,rt,rb,h,n=16){
  const key=rt+'/'+rb+'/'+n
  if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(rt,rb,1,n))
  return mesh(p,cylinders.get(key),c,x,y,z,1,h,1)
 }
 function rod(p,c,a,b,r){
  const v=b.clone().sub(a),m=tube(p,c,...a.clone().lerp(b,.5),r,r,v.length(),8)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
  return m
 }
 const height=(x,z)=>seabed(x,z)>0?town.homes.floor(x,z):seabed(x,z)
 const cursorFallback=new T.Vector2()
 let clock=0,peace=false,active=false
 function legal(x,z,isCrab=false,margin=.3){
  if(!isSouthBeach(x,z)||town.homes.near(x,z,.15))return false
  if(height(x,z)<(isCrab?.12:.28))return false
  return !town.obstacles.some(([a,b,r])=>hypot(a-x,b-z)<r+margin)
 }
 function projectEnemy(x,z,isCrab=false){
  const ideal=southMiniPoint(x,z)
  for(const distance of [0,.9,1.6,2.4,3.8,5.6,8,11])for(let i=0;i<16;i++){
   const angle=i*TAU/16,nx=ideal.x+distance*cos(angle),nz=ideal.z+distance*sin(angle)
   if(legal(nx,nz,isCrab)&&hypot(nx-1080,nz-(shore(1080)-14.5))>2.2)return {x:nx,z:nz}
  }
  throw new Error('No safe south-beach spawn near '+x+','+z)
 }
 const sea={
  get visible(){return active},
  surface:(x,z,t)=>water.surface(x,z,t,seabed(x,z)),
  wake:(p,size)=>water.wake(p,clock,size),
  blast:(p,t)=>water.blast(p,t),
  reset:()=>water.reset()
 }
 const core=battle({scene:arena,dog,group,box,ball,tube,rod,blob,arms,head,height,audio,revive,
  sea,bushes:town.bushes,fauna:town.fauna,furniture:town.furniture,homes:town.homes,obstacles:town.obstacles,
  reefs:town.reefs,insideBeach:isSouthBeach,projectEnemy,toWorld:southMiniPoint})
 const suns=originalSuns.map(([x,z])=>{
  const p=projectEnemy(x,z)
  const g=group(arena,p.x,height(p.x,p.z)+.88,p.z)
  tube(g,0xff9a0b,0,0,0,.244,.244,.091,12).rotation.x=PI/2
  for(let i=0;i<8;i++)box(g,0xffc218,.31*cos(i*PI/4),.31*sin(i*PI/4),0,.1,.049,.05).rotation.z=i*PI/4
  ball(g,0xffeca3,0,0,0,.18,.18,.062).material=new T.MeshBasicMaterial({color:0xfffbc3})
  return g
 })
 function count(){
  const badge=document.getElementById('count')
  badge.textContent=suns.filter(s=>!s.visible).length+' / '+suns.length
 }
 return {
  setActive(show){arena.visible=active=show;if(!show){core.cancel();core.showWeapon(false)}},
  step(dt,t,camera,{fire=false,touch=false,cursor=cursorFallback,moving=false,rolling=false,swim=false,fly=false}={}){
   if(!active)return
   clock=t
   for(const s of suns)if(s.visible){
    s.rotation.y=t*2;s.position.y=height(s.position.x,s.position.z)+.91+.13*sin(t*3+s.position.x)
    if(!fly&&s.position.distanceTo(dog.position)<1.32){s.visible=false;core.heal();count()}
   }
   core.step(dt,{camera,time:t,fly,rolling,swim,moving,cursor,touch,fire})
  },
  reset(){core.reset();suns.forEach(s=>s.visible=true);town.bushes.reset();count()},
  cancel:core.cancel,equip:core.equip,reload:core.reload,start:core.start,drag:core.drag,toss:core.toss,
  setPeace(on){peace=Boolean(on);core.peaceful(peace);return peace},
  get peace(){return peace}
 }
}
