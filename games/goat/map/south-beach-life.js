import * as T from 'three'

const {cos,sin,PI,hypot,max,min}=Math, TAU=2*PI
export const beachSeed=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
const ease=u=>u*u*(3-2*u)

export function beachRabbits({scene,land,safe,homes}){
 const random=beachSeed(8001),rabbits=[]
 // The mini-island rabbit is 0.8m nose to tail, with its ears <0.8m
 // above the ground. Keep those same world-space parts and original inks.
 const fur=[0xfff0cc,0xc3ac9d,0xf0c385]
 const material=new T.MeshLambertMaterial()
 const make=(geo,n)=>{
  const m=new T.InstancedMesh(geo,material,n)
  m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m
 }
 const round=make(new T.DodecahedronGeometry(1),homes.length*18)
 const cube=make(new T.BoxGeometry(2,2,2),homes.length*2)
 const base=new T.Matrix4(),local=new T.Matrix4(),pivot=new T.Matrix4(),pose=new T.Matrix4()
 const color=new T.Color(),v=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),angles=new T.Euler()
 const inside=(a,x,z)=>hypot(x-a.cx,z-a.cz)<=a.radius
 function valid(a,x,z){return inside(a,x,z)&&safe(x,z)}
 for(const [cx,cz,radius] of homes){
  const a={cx,cz,radius,x:cx,z:cz,wait:.17+.85*random(),heading:random()*TAU,
    phase:random()*TAU,tint:fur[rabbits.length%3],hop:null,lift:0,stride:0}
  // A damp or occupied burrow stays unpopulated. Never place the fallback
  // at a known invalid height or inside a cottage.
  if(!valid(a,a.x,a.z)){
   let found=false
   for(let i=0;i<32;i++){
    const angle=i*2.39996323,d=.5+radius*.8*i/32
    const x=cx+d*sin(angle),z=cz+d*cos(angle)
    if(!valid(a,x,z))continue
    a.x=x;a.z=z;found=true;break
   }
   if(!found)continue
  }
  a.y=land(a.x,a.z);a.p=new T.Vector3(a.x,a.y,a.z);a.hp=1;a.rabbit=true;a.panic=0
  a.homeX=a.x;a.homeZ=a.z;rabbits.push(a)
 }
 function route(a,x,z){
  const dx=x-a.x,dz=z-a.z,n=max(1,Math.ceil(hypot(dx,dz)/.18))
  let y=land(a.x,a.z)
  for(let i=1;i<=n;i++){
   const u=a.x+dx*i/n,v=a.z+dz*i/n
   if(!valid(a,u,v))return false
   const next=land(u,v)
   // Roots of large dunes and lips of rocks are not little bunny steps.
   if(Math.abs(y-next)>.16)return false
   y=next
  }
  return true
 }
 function begin(a,player){
  const distance=hypot(a.x-player.x,a.z-player.z)
  const alert=distance<2.6||a.panic>0
  const forward=alert?(a.panic>0?a.heading:Math.atan2(a.x-player.x,a.z-player.z)):a.heading+(random()-.5)*1.6
  const homeward=Math.atan2(a.cx-a.x,a.cz-a.z)
  for(let i=0;i<18;i++){
   let az,reach
   if(i<10){
    az=forward+(i===0?0:(i%2?1:-1)*.34*Math.ceil(i/2))
    reach=.87+(alert?.48:0)+random()*.32
   }else{
    az=homeward+(i-13)*.44;reach=.38+random()*.23
   }
   const x=a.x+sin(az)*reach,z=a.z+cos(az)*reach
   if(!route(a,x,z))continue
   if(alert&&i<10&&hypot(x-player.x,z-player.z)<distance+.08)continue
   a.hop={fx:a.x,fz:a.z,tx:x,tz:z,phase:0,turn:az,
     duration:alert?.34:.46,height:alert?.43:.27}
   a.wait=alert?.12:.35+random()*1.42;return
  }
  // No valid segment in this pocket: pause and try alternate headings on
  // the next beat instead of pushing through a solid or jittering in place.
  a.wait=.5+random()*.35;a.heading+=1.2
 }
 function advance(a,dt,player){
  if(a.hop){
   const h=a.hop,u=h.phase=min(1,h.phase+dt/h.duration),f=ease(u)
   a.x=h.fx+(h.tx-h.fx)*f;a.z=h.fz+(h.tz-h.fz)*f
   const jump=max(0,sin(u*PI))
   a.lift=h.height*jump**1.15;a.stride=jump
   // Sample the floor along the path, not a straight interpolation of the
   // two endpoints. Landing even on a slope is a ground contact, not a pop.
   if(u===1){a.hop=null;a.lift=a.stride=0}
   const diff=Math.atan2(sin(h.turn-a.heading),cos(h.turn-a.heading))
   a.heading+=diff*(1-Math.exp(-dt*17))
  }else if((a.wait-=dt)<0){
   begin(a,player)
  }
  a.y=land(a.x,a.z)+a.lift;a.p.set(a.x,a.y,a.z);a.panic=max(0,a.panic-dt)
 }
 function part(shape,c,x,y,z,w,h,d){
  local.compose(v.set(x,y,z),q.identity(),scale.set(w,h,d))
  local.premultiply(pose)
  shape.setMatrixAt(shape.count,local);shape.setColorAt(shape.count++,color.set(c))
 }
 function joint(x,y,z,rx=0,rz=0){
  pivot.makeRotationFromEuler(angles.set(rx,0,rz));pivot.setPosition(x,y,z)
  pose.multiplyMatrices(base,pivot)
 }
 function draw(a,t){
  const {tint,stride:stretch}=a,ink=0x291e32,white=0xfff6df
  const ears=.105*sin(t*4+a.phase)+.045*sin(t*15+a.phase)
  const glance=.031*sin(t*5+a.phase)
  base.makeRotationY(a.heading);base.setPosition(a.x,a.y,a.z)
  joint(0,0,0)
  part(round,tint,0,.195,-.04,.205,.211,.262+.076*stretch)
  part(round,white,0,.211,-.301-.074*stretch,.103,.096,.105)
  // Shape, silhouette and proportions match the prototype; motion separate.
  joint(0,glance*.43,0)
  part(round,tint,0,.318,.183,.194,.176,.175)
  part(round,white,0,.26,.27,.15,.104,.111)
  part(cube,0xb96569,0,.294,.376,.032,.024,.021)
  for(const s of [-1,1]){
   joint(0,glance*.43,0)
   part(round,ink,s*.112,.341,.315,.03,.039,.03)
   part(round,white,s*.116,.356,.341,.012,.013,.012)
   joint(0,0,0)
   part(round,tint,s*.144,.144,-.128,.104,.14,.145)
   function foot(x,z,w,h,d){
    const c=cos(a.heading),si=sin(a.heading)
    const dy=land(a.x+x*c+z*si,a.z+z*c-x*si)-land(a.x,a.z)
    // Height of the bottom dodecahedron vertex (.93417*radius) puts the
    // contact precisely on the sampled terrain; the whole actor hops above it.
    part(round,white,x,clamp(dy,-.105,.105)+h*.93417+.003,z,w,h,d)
   }
   foot(s*.127,-.065-.245*stretch,.082,.054,.121)
   foot(s*.085,.196+.102*stretch,.064,.058,.103)
   joint(.085*s,.412,.16,-.16-.77*stretch+ears,-.19*s)
   part(round,tint,0,.153,0,.065,.185,.054)
   part(round,0xef9f98,0,.154,.039,.037,.134,.021)
  }
 }
 function update(pos,dt,t,player){
  round.count=cube.count=0
  for(const a of rabbits){
   if(!a.hp||hypot(pos.x-a.x,pos.z-a.z,pos.y-a.y)>33)continue
   advance(a,dt,player);draw(a,t)
  }
  for(const m of [round,cube]){
   m.visible=m.count>0
   if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
 }
 function reset(){
  for(const a of rabbits){
   a.hp=1;a.x=a.homeX;a.z=a.homeZ;a.y=land(a.x,a.z)
   a.p.set(a.x,a.y,a.z);a.lift=a.stride=a.panic=0;a.hop=null;a.wait=.15+.85*random()
  }
 }
 function frighten(p,radius){
  for(const a of rabbits)if(a.hp&&a.p.distanceToSquared(p)<radius*radius){
   a.wait=0;a.panic=1.6;a.heading=Math.atan2(a.x-p.x,a.z-p.z)
  }
 }
 return {update,rabbits,reset,frighten}
}
