import * as T from 'three'
const {cos,sin,PI,random:r,max,min,hypot}=Math
const tau=2*PI,V=T.Vector3
// The same two instance buffers hold the entire population. Pose joints
// are local to the root so movement, aim and the hit volume stay together.
export function wildlife({scene,obstacles,homes,height}){
 const animals=[],rabbits=[]
 const mat=new T.MeshLambertMaterial()
 function make(geo){
   const m=new T.InstancedMesh(geo,mat,512)
   m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m
 }
 const round=make(new T.DodecahedronGeometry(1)),cube=make(new T.BoxGeometry(2,2,2))
 const base=new T.Matrix4(),local=new T.Matrix4(),pivot=new T.Matrix4(),pose=new T.Matrix4()
 const color=new T.Color(),v=new V(),scale=new V(),q=new T.Quaternion(),angles=new T.Euler()
 function part(shape,c,x,y,z,w,h,d,rx=0,rz=0){
   local.compose(v.set(x,y,z),q.setFromEuler(angles.set(rx,0,rz)),scale.set(w,h,d))
   local.premultiply(pose)
   shape.setMatrixAt(shape.count,local);shape.setColorAt(shape.count++,color.set(c))
 }
 function joint(x,y,z,rx,rz){
   pivot.makeRotationFromEuler(angles.set(rx,0,rz));pivot.setPosition(x,y,z)
   pose.multiplyMatrices(base,pivot)
 }
 function safe(x,z){
   return height(x,z)>-.69&&!homes.near(x,z,.42)&&!obstacles.some(([a,b,rad])=>hypot(a-x,b-z)<rad+.32)
 }
 function randomPoint(range){
   for(let i=0;i<80;i++){
     const x=r()*range*2-range,z=r()*23-13
     if(safe(x,z)&&hypot(x,z)>1.4)return new V(x,height(x,z),z)
   }
   return new V(0,height(0,2),2)
 }
 function reset(){
   animals.length=rabbits.length=0
   for(let i=0;i<32;i++){
     const rabbit=i<8,bird=i>=8&&i<16,p=randomPoint(i<2?4:13)
     const a={rabbit,bird,p,hp:1,angle:r()*tau,wait:r()*3,phase:r()*tau,flight:0,panic:0,
       tint:rabbit?[0xfff0cc,0xc3ac9d,0xf0c385][i%3]:bird?[0x3394ba,0xf69642,0x4ca078][i%3]:[0xff7822,0xf568a7,0x4cc4ff,0xffde41][i%4]}
     if(rabbit)rabbits.push(a)
     animals.push(a)
   }
 }
 function frighten(point,radius){
   for(const a of animals){
     if(a.hp&&a.p.distanceToSquared(point)<radius*radius){
       a.panic=1.84;a.wait=0
       a.angle=Math.atan2(a.p.x-point.x,a.p.z-point.z)
     }
   }
 }
 function hop(a,player,dt,t){
   const {p}=a
   const close=p.distanceToSquared(player)<(a.bird?8:4)
   if(a.flight>0){
     a.flight=max(0,a.flight-dt)
     const f=1-a.flight/a.duration
     p.lerpVectors(a.from,a.to,f)
     p.y+=sin(PI*f)*a.jump
   }else if((a.wait-=dt)<0||close||a.panic>0){
     const afraid=close||a.panic>0
     for(let i=0;i<10;i++){
       const angle=i>2?tau*r():(close?Math.atan2(p.x-player.x,p.z-player.z):a.angle)+(r()-.5)*(afraid?1.2:3)
       const length=(a.bird?(afraid?4.7:2.1):afraid?1.62:.77)*(.67+r()*.65)
       const x=p.x+length*sin(angle),z=p.z+length*cos(angle)
       if(!safe(x,z)||!safe((x+p.x)/2,(z+p.z)/2))continue
       a.from=p.clone();a.to=new V(x,height(x,z),z);a.angle=angle
       a.jump=a.bird?(afraid?2.45:1.16):afraid?.48:.29
       a.duration=a.flight=a.bird?1.15:afraid?.34:.46
       a.wait=afraid?.05:.3+r()*2.9
       break
     }
   }
   base.makeRotationY(a.angle);base.setPosition(p)
   const stretch=a.flight?sin(a.flight/a.duration*PI):0
   const bob=.014*sin(4*t+a.phase)
   const ink=0x291e32,white=0xfff6df
   joint(0,bob,0,0,0)
   if(a.bird){
     part(round,a.tint,0,.151,0,.13,.129,.19)
     part(round,white,0,.139,.061,.118,.098,.144)
     part(round,a.tint,0,.253,.099,.117,.11,.119)
     part(cube,0xffad31,0,.238,.229,.046,.023,.055)
     part(cube,ink,0,.18,-.224,.073,.027,.12,.19)
     for(const s of [-1,1]){
       part(round,ink,s*.077,.273,.178,.026,.026,.024)
       part(cube,0xb35426,s*.05,.039,.037,.012,.046,.016)
       joint(.087*s,.18,0,0,s*(a.flight?1.09*sin(t*34+a.phase):-.91))
       part(round,a.tint,.11*s,0,-.045,.158,.046,.102)
       part(cube,ink,.215*s,0,-.11,.056,.023,.069)
     }
   }else{
     part(round,a.tint,0,.195,-.04,.205,.211,.262+.076*stretch)
     part(round,white,0,.211,-.301-.074*stretch,.103,.096,.105)
     part(round,a.tint,0,.318,.183,.194,.176,.175)
     part(round,white,0,.26,.27,.15,.104,.111)
     part(cube,0xb96569,0,.294,.376,.032,.024,.021)
     for(const s of [-1,1]){
       part(round,ink,s*.112,.341,.315,.03,.039,.03)
       part(round,white,s*.116,.356,.341,.012,.013,.012)
       part(round,a.tint,s*.144,.144,-.128,.104,.14,.145)
       part(round,white,s*.127,.045,-.065-.245*stretch,.082,.054,.121)
       part(round,white,s*.085,.054,.196+.102*stretch,.064,.058,.103)
       joint(.085*s,.412,.16,-.16-.77*stretch+.09*sin(t*4+s+a.phase),-.19*s)
       part(round,a.tint,0,.153,0,.065,.185,.054)
       part(round,0xef9f98,0,.154,.039,.037,.134,.021)
     }
   }
 }
 function flutter(a,t,dt){
   const {p,phase}=a
   a.angle+=dt*(1.2*sin(t*1.35+phase)+.63)
   if(hypot(p.x,p.z+2)>15)a.angle=Math.atan2(-p.x,-p.z-2)
   const speed=dt*(a.panic>0?2.3:.67)
   p.x+=sin(a.angle)*speed;p.z+=cos(a.angle)*speed
   p.y=max(-.15,height(p.x,p.z))+.94+.31*sin(t*2+phase)+.16*sin(t*4.8+phase)+(a.panic>0?.6*a.panic:0)
   base.makeRotationY(a.angle);base.setPosition(p)
   joint(0,0,0,0,0)
   part(cube,0x37202b,0,0,0,.016,.02,.086)
   for(const s of [-1,1]){
     joint(0,0,0,0,s*(.42+.86*sin(24*t+phase)))
     part(round,0x382645,.097*s,0,.049,.112,.017,.089)
     part(round,a.tint,.088*s,0,.045,.086,.023,.071)
     part(round,a.tint,.068*s,0,-.059,.071,.016,.061)
     part(cube,0xffefb5,.164*s,.017,.071,.018,.009,.023)
   }
 }
 function tick(dt,t,player){
   round.count=cube.count=0
   for(const a of animals)if(a.hp){
     a.panic-=dt
     if(a.rabbit||a.bird)hop(a,player,dt,t)
     else flutter(a,t,dt)
   }
   for(const m of [round,cube]){
     m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   }
 }
 reset()
 return {reset,rabbits,tick,frighten}
}
