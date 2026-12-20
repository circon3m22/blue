import * as T from 'three'
import {knopik} from './knopik.js'
import {keeperTrails,keeperEnd,keeperY} from '../snow/src/snow-keeper-trail'
import {rollDuration} from '../snow/lab/roll'
import {AVALANCHE_CREST} from '../snow/src/gorge-avalanche'
import {sloughX,sloughY,sloughProgress,SLOUGH_END} from '../snow/src/snow-slope-snow'
import {riverEdge,riverFarBank} from '../snow/src/snow-ski-course'
import {group,rock,rod,box,batch,shade,snow,gold,paint} from './winter-art.js'
import {ski} from './winter-cabin.js'
import {ground,bed,U,sea} from './winter-land.js'
const {abs,PI,max,min,cos,sin,random,hypot}=Math
export function hero(scene,e){
 const avatar=knopik(scene),{dog,body,head,tail,legs,arms,ears,eyes}=avatar
 const parts=[...dog.children],pivot=group(dog,0,.79,0),rig=group(pivot,0,-.79,0)
 rig.add(...parts)
 const skis=[],poles=[]
 for(const k of [-1,1]){
   const blade=group(rig,k*.177,.064,0),pole=group(rig,k*.42,.65,.13)
   ski(blade);skis.push(blade);poles.push(pole)
   rod(pole,0x26374a,[0,.15,0],[0,-1.13,0],.024)
   rod(pole,gold,[0,-1,0],[0,-1.04,0],.115)
 }
 const coat=group(body)
 for(const i of [-1,1]){
   rock(coat,snow,i*.29,.22,0,.144,.069,.17)
   rock(coat,shade,i*.24,-.09,.12,.105,.07,.092)
 }
 dog.traverse(o=>o.layers.enable(1))
 function animate(){
   const pose=e.renderPose(),{x,y,angle}=pose.player,t=e.time,r=e.riverRun,s=e.skiRun,ride=e.wearingSkis
   const cycle=e.dodgeTime?1-e.dodgeTime/rollDuration:0,tuck=sin(PI*cycle)**.65
   const swim=r?.swimming,fall=s?.fallPose||0,sleep=e.chapter==='sleeping'
   const power=ride?0:r?Number(r.moving):pose.weight,phase=pose.gait*.14
   const surface=ground(e,x,y)
   let h=surface-min(pose.sink/U,.65)*(ride||r||e.inside?0:.73)
   if(ride)h=bed(x,y)+pose.surface/U+.02
   if(r&&y>=riverEdge(x)&&y<riverFarBank(x))h=sea+(r.surface-r.depth)/U-(swim?.21:0)
   dog.position.set(x/U,h+pose.lift/U,y/U)
   dog.rotation.set(ride?Math.atan2(surface-ground(e,x,y+14),14/U):0,PI/2-angle,0,'YXZ')
   pivot.rotation.set(2*PI*(cycle-.099*sin(2*PI*cycle)),0,fall*1.52+(r?.fallPitch||0)*.014)
   pivot.position.y=.79+.156*sin(PI*cycle)-.196*tuck-.16*fall
   if(sleep){
     dog.position.set(7677/U,.7,474/U)
     dog.rotation.set(0,0,0);pivot.rotation.x=-PI/2
   }
   const work=e.storyWork?.kind,activity=work?.5+.5*sin(t*12):0,push=ride?sin(s.polePhase*PI):0
   body.position.y=.54+.012*sin(t*3)+power*.055*abs(sin(phase))-(ride?.12*s.tuck+.06*abs(s.edge):0)
   body.position.z=-.106*tuck
   body.rotation.set(ride?.19+s.tuck*.34+push*.21:swim?.69:.08*power+.28*tuck+activity*.34,e.shake?.33*sin(t*41):0,ride?-s.edge*.47:power*.04*cos(phase))
   head.position.set(0,.616-.176*tuck,.035+.036*tuck)
   head.rotation.set(.97*tuck-body.rotation.x*.72+.24*activity,.095*sin(t*1.6)*(1-power),.057*sin(t*2.3))
   tail.rotation.set(1.03*tuck,.27*sin(t*3+phase*.22)-.63*tuck,.09*sin(t*5+phase*.28))
   coat.visible=e.coat>.01;coat.scale.setScalar(.78+e.coat*.22)
   for(let i=0;i<2;i++){
     const k=i?1:-1
     legs[i].position.set(k*.147,.336+.118*tuck,.168*tuck)
     legs[i].rotation.x=ride?-.27*s.stride*k:((pose.lift?k*.72:k*sin(phase)*power*.85)*(1-tuck)-2.15*tuck)
     arms[i].rotation.set(ride?-.78+push*.97:swim?sin(t*9)*k:work?-1.31+activity*.49:-legs[i].rotation.x*.84*(1-tuck)-1.86*tuck,0,k*(ride?.23:pose.lift&&!tuck?1.12:.14))
     eyes[i].scale.y=sleep?.04:max(.07,min(1,abs((t%3.8)-3)*13))*(1-.88*tuck)
     ears[i].rotation.x=.082*sin(t*4+i)+power*.13*sin(phase*2)-1.23*tuck
     skis[i].visible=poles[i].visible=ride
     if(ride){
       skis[i].position.z=k*s.stride*.19;skis[i].rotation.set(-.087*s.lift/35,-k*s.brake*.11,s.edge*.21)
       poles[i].position.set(k*.42,.55,.18-.29*push)
       poles[i].rotation.set(1.08-push*.58,0,k*.24)
     }
   }
   return dog
 }
 return {avatar,animate}
}
function animal(scene,kind){
 const g=group(scene),body=group(g),hare=kind==='hare',c=kind==='raven'?0x202139:kind==='owl'?0xae794e:snow
 rock(body,c,0,.25,0,.22,.21,.31)
 rock(body,c,0,.43,.24,.21,.212,.2)
 rock(body,hare?0x453747:gold,0,.42,.438,.057,.044,.08)
 const wings=[]
 for(const s of [-1,1]){
   rock(body,0x241d37,.14*s,.47,.36,.044)
   if(hare)rock(body,snow,.119*s,.68,.22,.08,.23,.069).rotation.z=-.24*s
   else wings.push(rock(g,c,.18*s,.36,0,.37,.075,.19))
 }
 batch(body)
 return {g,wings}
}
export function life(scene,e,audio){
 const critters=new Map(),tmp=new T.Object3D()
 const specks=new T.InstancedMesh(new T.IcosahedronGeometry(),paint(snow),500)
 const prints=new T.InstancedMesh(new T.IcosahedronGeometry(),paint(0x779bba),460)
 specks.frustumCulled=prints.frustumCulled=false;scene.add(specks,prints)
 let steps=0,cue=0,spray=-1,rumble=-6,glide=0,shed=0
 const particles=[]
 function puff(x,y,n,power,water=false){
   const h=water?sea-.15:ground(e,x,y)
   for(let i=0;i<n&&particles.length<208;i++)particles.push({x:x/U,y:h,z:y/U,dx:(random()-.5)*power*4,dy:(random()+.24)*power*3,dz:(random()-.5)*4*power,t:e.time,r:.052+random()*.076})
 }
 function put(x,y,z,r){
   if(specks.count>=500)return
   tmp.position.set(x,y,z);tmp.scale.setScalar(r);tmp.updateMatrix()
   specks.setMatrixAt(specks.count++,tmp.matrix)
 }
 function slide(age,x,y,lift,size){
   for(let i=0;i<112;i++){
     const f=(i*.373)%1,a=i*13.72+age*1.5
     put(x/U+sin(a)*f*2.7,ground(e,x,y)+lift+abs(cos(i*88+age*3))*size*2,y/U+cos(a)*2.8*f,(.21+.53*f)*size)
   }
 }
 return (pos)=>{
   const t=e.time,{x,y}=e.player,r=e.riverRun,s=e.skiRun
   specks.count=prints.count=0
   if(steps!==e.footfall){
     const land=e.footfallType==='land'
     steps=e.footfall
     audio.play(e.inside?'tool':r?'ice':'snow',pos,e.inside?.09:land?.55:.31,land?.84:1)
     if(!r&&!e.inside)puff(x,y,land?23:6,land?1.27:.66)
   }
   if(e.shakeSerial!==shed){shed=e.shakeSerial;puff(x,y,35,2)}
   if(s){
     if(e.wearingSkis&&s.speed>30&&!s.lift&&t>glide){audio.play(s.ice>.5?'ice':'snow',pos,.09+s.speed/1570,.78);glide=t+.175}
     for(const a of s.sprays)if(a.at>spray){spray=a.at;puff(a.x,a.y,9,a.power*1.44)}
   }
   if(r)for(const a of r.sounds)if(a.serial>cue){
     cue=a.serial
     const splash=['wake','splash','sink'].includes(a.kind)
     if(a.kind!=='step')audio.play(splash?'splash':a.kind==='hurt'?'yelp':'cracky',new T.Vector3(a.x/U,sea,a.y/U),min(.68,a.power*.52+.07),a.kind==='break'?.57:.94)
     if(splash||a.kind==='chip')puff(a.x,a.y,12,a.power+1,true)
   }
   for(let i=particles.length-1;i>=0;i--){
     const p=particles[i],a=t-p.t
     if(a>.68||p.dy<a*5.7){particles.splice(i,1);continue}
     const drift=(e.slopeWind?.x??e.storyWeather.storm*45)*a*a*.028
     put(p.x+p.dx*a+drift,p.y+p.dy*a-5.7*a*a,p.z+p.dz*a,p.r*(1-a))
   }
   for(const p of e.slopeClumps.moving)put(p.x/U,ground(e,p.x,p.y)+p.radius/U,p.y/U,p.radius/U)
   const age=e.avalancheAge
   if(age>0&&age<4.46){
     const f=min(1,max(0,(age-.46)*.51))
     slide(age,AVALANCHE_CREST.x-f*254,AVALANCHE_CREST.y-29*f,5.6*(1-f)**3,sin(age*PI/4.46)*1.44)
   }
   for(const a of e.downhillSlides){
     const age=t-a.at
     if(age<0||age>SLOUGH_END)continue
     const f=sloughProgress(age)
     slide(age,sloughX(a,f),sloughY(a,f),0,sin(age*PI/SLOUGH_END)*a.strength)
   }
   const av=e.avalancheAudio
   if(av&&t>rumble){audio.play('boom',pos,.28*av.volume,.49);rumble=t+1.6}
   specks.instanceMatrix.needsUpdate=true
   for(const trail of keeperTrails){
     for(let X=trail.x,i=0;X<keeperEnd(trail);X+=21,i++){
       if(Math.abs(x-X)>460)continue
       const Y=keeperY(trail,X)+(i%2?5:-5)
       if(Math.abs(y-Y)>437)continue
       tmp.position.set(X/U,ground(e,X,Y)+.014,Y/U)
       tmp.rotation.y=-Math.atan2(keeperY(trail,X+10)-keeperY(trail,X-10),20)
       tmp.scale.set(.217,.034,.091);tmp.updateMatrix()
       prints.setMatrixAt(prints.count++,tmp.matrix)
     }
   }
   for(const p of e.prints){
     if(prints.count>=460||hypot(p.x-x,p.y-y)>570)continue
     tmp.position.set(p.x/U,ground(e,p.x,p.y)+.018,p.y/U)
     tmp.rotation.y=-p.angle;const fade=Math.max(0,1-Math.max(0,t-p.time-6)*e.storyWeather.storm/26)
     if(!fade)continue
     tmp.scale.set((p.animal?.07:.133)*fade,.027,.077*fade);tmp.updateMatrix()
     prints.setMatrixAt(prints.count++,tmp.matrix)
   }
   prints.instanceMatrix.needsUpdate=true
   for(const a of e.wildlife.animals){
     const near=a.alpha>.04&&hypot(a.xNow-x,a.yNow-y)<740
     let m=critters.get(a)
     if(!near){if(m)m.g.visible=false;continue}
     if(!m){m=animal(scene,a.kind);critters.set(a,m)}
     m.g.visible=true;m.g.rotation.y=a.sign*PI/2
     m.g.position.set(a.xNow/U,ground(e,a.xNow,a.yNow)+a.lift/U,a.yNow/U)
     m.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(a.flying?sin(t*25):1.24))
   }
 }
}
