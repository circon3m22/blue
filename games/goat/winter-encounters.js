import * as T from 'three'
import {snowRandom} from '../snow/src/snow-random'
import {ease} from '../snow/src/snow-route'
import {props} from '../snow/src/snow-map'
import {ground,U} from './winter-land.js'
import {group,batch,box,rock,snow} from './winter-art.js'

const {sin,cos,hypot,max,abs}=Math
const black=0x291e32
function bullfinch(root){
 const bird=group(root),body=group(bird)
 rock(body,0xe64a34,0,0,.025,.113,.121,.148)
 rock(body,black,0,.108,.09,.099,.085,.097)
 rock(body,0x8992aa,0,.041,-.05,.121,.107,.116)
 rock(body,black,0,.081,.195,.037,.031,.064)
 box(body,black,0,.05,-.21,.087,.036,.214)
 for(const k of [-1,1])rock(body,snow,.069*k,.12,.14,.016)
 batch(body)
 const wings=[-1,1].map(s=>{
   const w=group(bird,s*.072,.049,0)
   rock(w,black,.129*s,0,-.09,.187,.041,.092).rotation.y=s*.48
   box(w,snow,.14*s,.037,-.077,.046,.026,.13)
   batch(w);return w
 })
 return {bird,wings}
}

// No writes to mission or movement state. Use an independent random stream so
// rerolling an encounter cannot change avalanche or river simulation seeds.
export function encounters(scene,e,audio,seed=Math.random()*4294967296){
 const rand=snowRandom(seed>>>0),actors=group(scene)
 const birds=Array.from({length:6},()=>bullfinch(actors))
 const snowlets=new T.InstancedMesh(new T.IcosahedronGeometry(),
   new T.MeshBasicMaterial({color:0xe6f4ff,transparent:true,opacity:.64,depthWrite:false}),216)
 snowlets.frustumCulled=false;actors.add(snowlets)
 actors.visible=false
 const tmp=new T.Object3D()
 let event=null,previous='',next=2.1+rand()*2.9
 function cue(name,x,y,level,pitch=1){
   audio.play(name,new T.Vector3(x/U,ground(e,x,y)+.41,y/U),level,pitch)
 }
 function begin(){
   const {x,y,angle}=e.player
   const list=['flock','powder','squall'].filter(k=>k!==previous)
   let kind=list[Math.floor(rand()*list.length)]
   if(e.forestEvent?.kind==='gust'&&previous!=='squall')kind='squall'
   const loc={x:x+cos(angle)*91,y:y+sin(angle)*91}
   if(kind==='powder'||kind==='flock'){
     let closest=192
     for(const p of props){
       if(abs(p.x-x)>190||abs(p.y-y)>178)continue
       if(kind==='powder'?!['fir','tallFir'].includes(p.kind):!['rowan','shrub','thicket'].includes(p.kind))continue
       const d=hypot(p.x-loc.x,p.y-loc.y)
       if(d>=closest)continue
       closest=d;loc.tree=p
     }
     if(loc.tree){loc.x=loc.tree.x;loc.y=loc.tree.y}
     else if(kind==='powder')kind='squall'
   }
   event={kind,at:e.time,...loc,sign:rand()<.5?-1:1,landed:false}
   previous=kind
   actors.visible=true
   birds.forEach(({bird})=>bird.visible=kind==='flock')
   snowlets.count=0
   if(kind==='powder')cue('cracky',loc.x,loc.y,.28,.84)
   if(kind==='flock')cue('choppy',loc.x,loc.y,.18,1.65)
   if(kind==='squall')cue('snow',loc.x,loc.y,.3,.49)
 }
 function finish(){
   actors.visible=false;event=null;next=e.time+5+rand()*6.5
 }
 function flush(a,t){
   birds.forEach(({bird,wings},i)=>{
     const u=max(0,t-.11*i),yaw=a.sign*1.32+.51*sin(i*7.4)
     const x=a.x+sin(7*i)*27+sin(yaw)*u*174,y=a.y+cos(9*i)*28+cos(yaw)*u*148
     bird.position.set(x/U,ground(e,a.x,a.y)+.69+u*(1.71+.21*i)+.105*sin(u*8+i),y/U)
     bird.rotation.set(-.42,yaw,0,'YXZ')
     bird.scale.setScalar(1.27*ease(0,.16,t)*(1-ease(1.45,2.2,u)))
     wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(u?.97*sin(34*u+i):1.06))
   })
   return t>2.91
 }
 function gust(a,t){
   const powder=a.kind==='powder'
   const h=ground(e,a.x,a.y)
   snowlets.count=0
   // Loose crystals ride narrow bands of wind. Release gradually and
   // fade into the snow instead of bouncing solid chunks across the trail.
   for(let i=0;i<216;i++){
     const lane=i%6,seed=(i*.618034)%1
     const age=t-(i*.371%1)*.68
     const life=powder?1.26:1.75+seed*.41
     if(age<=0||age>=life)continue
     const dx=powder?sin(i*41)*.96+age*(.57+seed):age*(6.7+seed*1.63)-7.7
     const x=a.x/U+dx
     const z=a.y/U+(powder?cos(i*17)*.9:(lane-2.5)*1.24+.32*sin(dx*1.43+lane))+
       .19*sin(i+age*3.1)
     const floor=ground(e,x*U,z*U)
     const drop=h+2.55+cos(i*76)*1.18-4.25*age*age
     const y=powder?drop:floor+.055+(.11+.18*seed)*(.5+.5*sin(age*4+lane+i*.2))
     const fade=ease(0,.15,age)*(1-ease(life-.43,life,age))*(powder?ease(0,.22,y-floor):1)
     if(fade<=0)continue
     tmp.position.set(x,y,z)
     const size=(.015+.028*seed)*fade
     tmp.scale.set(size*(powder?1.19:2.27),size*(powder?1:.56),size*.74)
     tmp.rotation.y=powder?age*2+i:.14*sin(dx+lane);tmp.updateMatrix()
     snowlets.setMatrixAt(snowlets.count++,tmp.matrix)
   }
   snowlets.instanceMatrix.needsUpdate=true
   if(t>.94&&!a.landed){
     a.landed=true
     if(powder){
       e.field.deposit(a.x+29,a.y,55,41,5,true)
       cue('snow',a.x,a.y,.5,.69)
     }
   }
   return t>2.89
 }
 return ()=>{
   const now=e.time
   const allowed=!e.inside&&!e.skiRun&&!e.riverRun&&!e.talking&&!e.storyWork&&e.stage!=='gorge'&&e.stage!=='arrival'
   if(!allowed&&event)finish()
   if(allowed&&!event&&now>next){
     if(!e.cinematic||e.stage==='approach')begin()
   }
   if(event){
     const age=now-event.at
     const done=event.kind==='flock'?flush(event,age):gust(event,age)
     if(done)finish()
   }
   return event?.kind
 }
}
