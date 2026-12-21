import * as T from 'three'
import {ease} from '../snow/src/snow-route'
import {ground,U} from './winter-land.js'
import {rod,gold,group,batch} from './winter-art.js'
import {ski} from './winter-cabin.js'

const {abs,min,max,sin,cos,atan2,exp}=Math
const down=new T.Vector3(0,-1,0)
const clamp=(x,limit)=>min(limit,max(-limit,x))
export function skiRig(rig,avatar,e){
 const {dog,body,head,tail,arms,elbows,legs,ears}=avatar
 const skis=[],poles=[]
 for(const k of [-1,1]){
   const blade=group(rig),pole=group(rig)
   ski(blade);skis.push(blade);poles.push(pole)
   rod(pole,0x26374a,[0,.09,0],[0,-1,0],.023)
   rod(pole,0xff592c,[0,-.19,0],[0,-.69,0],.026)
   rod(pole,0x432736,[0,.088,0],[0,-.107,0],.039)
   rod(pole,gold,[0,-.903,0],[0,-.937,0],.083)
   batch(pole)
 }
 const grip=new T.Vector3(),tip=new T.Vector3(),dir=new T.Vector3()
 const [origin,normal,hand,tangent,goal]=Array.from({length:5},()=>new T.Vector3())
 const inverse=new T.Quaternion(),turn=new T.Quaternion(),blend=new T.Quaternion()
 let pitch=0,last=-1,previous=null
 function update(pose){
   const s=e.skiRun,ride=e.wearingSkis
   for(let i=0;i<2;i++){
     skis[i].visible=poles[i].visible=ride
     elbows[i].rotation.x=0;legs[i].scale.y=1
   }
   if(!ride){previous=null;return}
   s.poleTravel=36
   const {x,y,angle}=pose.player
   const along=d=>ground(e,x+d*cos(angle),y+d*sin(angle))
   const slope=clamp(atan2(along(-30)-along(30),60/U),.40)
   const air=ease(0,23,pose.lift)
   const target=slope*(1-air*.74)
   const dt=s.seconds-last
   pitch=previous===s&&dt>=0?pitch+(target-pitch)*(1-exp(-dt*13)):target
   previous=s;last=s.seconds
   dog.rotation.x=pitch

   // Reach, load both poles, extend behind the hips, then recover.
   // The drive duration shortens as the skis travel faster past the tips.
   const phase=s.polePhase,end=s.driveEnd
   const load=ease(0,.1985,phase),drive=ease(.1985,end,phase)
   const release=ease(end,end+.14,phase),recover=ease(end+.09,1,phase)
   const reach=load-drive,extend=drive-recover
   const speed=ease(30,395,s.speed),edge=s.edge*(1-air)
   const tuck=(.36*speed+.64*s.tuck)*(1-.66*reach)
   const seat=clamp(.065*tuck+.048*s.brake+.084*pose.suspension+.053*air+.041*extend+.023*abs(edge),.156)
   const stride=s.stride*(1-load+recover)
   const lean=max(.11-pitch,.165+.33*tuck+.31*extend+.091*reach+.083*s.brake+.16*air)
   body.position.set(.079*edge,.684-seat,-.037-.114*tuck-.062*s.brake+.09*reach+.041*extend)
   body.rotation.set(lean,.123*stride,-edge*(.22+.19*speed))
   head.rotation.set(-.65*lean-.63*pitch,.22*edge,-.39*body.rotation.z)
   tail.rotation.set(-.21*tuck+.17*extend-.24*air,.16*sin(e.time*4)-edge*.39,.14*stride)
   for(let i=0;i<2;i++){
     const k=i?1:-1,inside=k*edge
     const blade=skis[i],leg=legs[i]
     const z=.216*k*stride+.122*inside+.06*k*air
     const spread=.194+.132*s.brake+.033*abs(edge)
     blade.position.set(k*spread,.066+.042*max(0,inside)+.055*s.dismount,z)
     blade.rotation.set(-.124*air+.08*k*s.dismount,-k*(.154*s.brake+.033*air),-.28*edge)
     const compression=clamp(seat+.048*inside,.151)
     leg.scale.y=1-.93*compression
     leg.position.set(k*spread,blade.position.y+.083+.336*leg.scale.y,z)
     leg.rotation.set(.0,blade.rotation.y,-.086*edge)
     arms[i].rotation.set(-.57-.65*reach+1.29*extend+.36*stride*k+.33*air-.15*tuck,
       .045*k,k*(.27+.16*s.brake+.43*air)-.18*edge)
     elbows[i].rotation.x=-.69-.39*reach+.51*extend-.12*tuck
     ears[i].rotation.x=-.22*speed-.12*extend-.082*sin(9*e.time+i)
   }
   // Convert both the animated grip and the fixed snow contact into rig
   // coordinates. Rotating the skier must not drag a planted tip sideways.
   rig.updateWorldMatrix(true,false)
   const plants=s.polePlants
   for(let i=0;i<2;i++){
     const k=i?1:-1,pole=poles[i]
     elbows[i].updateWorldMatrix(true,false)
     grip.set(k*.028,-.168,.014).applyMatrix4(elbows[i].matrixWorld)
     rig.worldToLocal(grip)
     pole.position.copy(grip)
     const backswing=.66+.15*tuck+.19*extend+.06*air
     dir.set(k*(.12+.12*abs(edge)),-.41+.19*air,-backswing)
     // Bring the baskets forward before the drive starts.
     tip.set(k*.5,.014,.194+min(.167,s.speed*.028/U)).sub(grip)
     const plant=plants?.[1-i]
     if(plant){
       tip.set(plant.x/U,ground(e,plant.x,plant.y)-.018,plant.y/U)
       rig.worldToLocal(tip).sub(grip)
     }
     const weight=load*(1-release)
     // Triangle shoulder–grip–basket. Rotate the bent arm about the shoulder
     // to reach the planted pole without telescoping the shaft.
     const length=.79
     if(weight>0){
       const shoulder=rig.worldToLocal(arms[i].getWorldPosition(origin))
       const axis=normal.copy(tip).add(grip).sub(shoulder)
       const distance=max(.001,axis.length())
       axis.divideScalar(distance)
       const reach=hand.copy(grip).sub(shoulder).length()
       const along=clamp((distance*distance+reach*reach-length*length)/(2*distance),reach)
       tangent.set(0,0,1).addScaledVector(axis,-axis.z).normalize()
       goal.copy(axis).multiplyScalar(along).addScaledVector(tangent,Math.sqrt(max(0,reach*reach-along*along)))
       inverse.copy(body.quaternion).invert()
       hand.applyQuaternion(inverse).normalize()
       goal.applyQuaternion(inverse).normalize()
       turn.setFromUnitVectors(hand,goal)
       arms[i].quaternion.premultiply(blend.identity().slerp(turn,weight))
       elbows[i].updateWorldMatrix(true,false)
       tip.add(grip)
       grip.set(k*.028,-.168,.014).applyMatrix4(elbows[i].matrixWorld)
       rig.worldToLocal(grip)
       tip.sub(grip)
       pole.position.copy(grip)
     }
     dir.normalize().lerp(tip.normalize(),weight)
     pole.scale.y=length
     pole.quaternion.setFromUnitVectors(down,dir.normalize())
   }
 }
 return {update,skis,poles}
}
