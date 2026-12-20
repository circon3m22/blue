import * as T from 'three'
import {icon} from './hud.js'
const {sin,min,max,PI}=Math
export const weapons=[
 {name:'Лапа',icon:'melee',interval:.34,range:1.38,damage:1},
 {name:'Пистолет',icon:'pistol',interval:.196,capacity:17,seconds:1.28},
 {name:'Дубинка',icon:'club',interval:.59,range:2.08,damage:2},
 {name:'УЗИ',icon:'uzi',interval:.082,capacity:32,seconds:1.76}
]
export function selector(drag,select){
 const wheel=document.querySelector('#wheel'),label=wheel.querySelector('span'),button=document.querySelector('#weapon')
 const slots=weapons.map(w=>{
   const el=document.createElement('div')
   el.className='panel';el.innerHTML=icon(w.icon);wheel.append(el);return el
 })
 let index=1,selected=1,timer,held=false
 function highlight(i){
   index=(i+4)%4
   slots.forEach((s,j)=>s.classList.toggle('on',j===index))
   label.textContent=weapons[index].name
   wheel.classList.add('open')
 }
 function close(commit){
   clearTimeout(timer);held=false;wheel.classList.remove('open')
   if(commit){
     selected=index;select(index);button.innerHTML=icon(weapons[index].icon)
     button.setAttribute('aria-label','Оружие · '+weapons[index].name)
     document.querySelector('#fire').innerHTML=icon(weapons[index].range?weapons[index].icon:'fire')
   }
   index=selected
 }
 close(true)
 function pick(i){
   if(held)return
   clearTimeout(timer);highlight(i);timer=setTimeout(()=>close(true),425)
 }
 function move(e){
   const b=wheel.getBoundingClientRect()
   const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
   if(Math.hypot(x,y)<22)return highlight(selected)
   highlight(Math.round(Math.atan2(x,-y)*2/PI))
 }
 drag(button,()=>{
   held=true;clearTimeout(timer)
   const r=button.getBoundingClientRect(),half=wheel.offsetWidth/2+6
   wheel.style.left=min(innerWidth-half,max(half,r.x+r.width/2))+'px'
   wheel.style.top=min(innerHeight-half,max(half,r.y+r.height/2))+'px'
   highlight(selected)
 },move,()=>close(true),()=>close(false))
 return {pick,scroll:d=>{wheel.style.left=wheel.style.top='50%';pick(index+Math.sign(d))},
   cancel:()=>close(false),get open(){return wheel.classList.contains('open')}}
}

export function weaponRig({scene,arms,group,box,tube,blob}){
 const grip=group(arms[0],-.042,-.323,.018)
 const pistol=group(grip),slide=group(pistol),uzi=group(grip),club=group(grip)
 box(pistol,0x211d30,0,.026,0,.11,.214,.123).rotation.x=.17
 box(slide,0x292c3c,0,.137,.121,.121,.123,.427)
 box(slide,0x606d81,0,.18,.12,.125,.044,.427)
 box(slide,0x171728,0,.217,.3,.031,.048,.035)
 for(let i=0;i<5;i++)box(slide,0x19172c,0,.156,-.061+.027*i,.132,.068,.011)
 tube(pistol,0x10121a,0,.139,.341,.036,.036,.026).rotation.x=PI/2
 box(uzi,0x1e222b,0,.135,.12,.159,.178,.58)
 box(uzi,0x4e566a,0,.22,.115,.145,.041,.59)
 box(uzi,0x26202e,0,.012,0,.123,.243,.139)
 box(uzi,0x373344,0,.041,.289,.155,.106,.23)
 for(let i=0;i<5;i++)box(uzi,0x1b1924,0,.051,.21+.042*i,.163,.098,.017)
 for(const z of [-.135,.35])box(uzi,0x19162a,0,.263,z,.065,.052,.04)
 tube(uzi,0x272533,0,.139,.472,.047,.047,.155,12).rotation.x=PI/2
 const bolt=box(uzi,0x14162b,0,.26,.12,.06,.062,.074)
 const magazine=group(grip)
 box(magazine,0x2a2634,0,.081,0,.103,.185,.111)
 box(magazine,0x626071,0,0,0,.118,.043,.13)
 tube(club,0x84402b,0,.21,0,.089,.045,.69,10)
 tube(club,0xc67338,0,.578,0,.11,.09,.43,10)
 blob(club,0xb05a2d,0,.79,0,.108,.07,.108)
 for(let i=0;i<3;i++)tube(club,0xf5c470,0,.121+i*.047,0,.072,.072,.029)
 tube(club,0x4f2a28,0,-.139,0,.069,.083,.05)
 const muzzle=group(grip,0,.139,.36),flash=group(muzzle)
 const core=new T.MeshBasicMaterial({color:0xfff9c2}),fire=new T.MeshBasicMaterial({color:0xff9b27})
 blob(flash,0xffffff,0,0,.138,.087,.086,.226).material=core
 for(let i=0;i<7;i++){
   const ray=group(flash);ray.rotation.z=i*2.4
   const spark=blob(ray,0xffffff,.083,0,.098,.137,.018,.031)
   spark.rotation.y=-.59;spark.material=i%2?fire:core
 }
 const light=new T.PointLight(0xffab42,0,3.8,1.8);scene.add(light)
 const V=T.Vector3
 function pose({index,aim,pitch,point,loading,remaining,hidden,swing}){
   const automatic=index===3,gun=index===1||automatic
   // Bring both shoulders forward under the muzzle of the face.
   for(const arm of arms){
     arm.position.y=.21-(gun&&aim&&!hidden?.078:0)
     arm.position.z=gun&&aim&&!hidden?.154:0
   }
   grip.visible=!hidden&&index!==0
   pistol.visible=index===1;uzi.visible=automatic;club.visible=index===2
   magazine.visible=gun;flash.visible=false;light.intensity=0
   if(hidden||!index&&!swing)return
   if(index===2){
     // Plant the feet, draw back over the right shoulder and let the
     // wrist follow the torso. The head of the club crosses at 49%.
     const ease=(a,b)=>T.MathUtils.smoothstep(swing,a,b)
     const draw=ease(0,.29),cut=ease(.28,.65),recover=ease(.65,1)
     const back=draw-cut,through=cut-recover,reach=sin(PI*cut)
     const body=arms[0].parent
     body.rotation.y=-.63*back+.72*through
     body.rotation.z+=.13*back-.22*through
     body.rotation.x+=.22*reach
     arms[0].rotation.set(-.76-1.42*back-.48*through-1.01*reach,0,-.38-.6*back+.96*through+.51*reach)
     arms[0].position.z=.16*reach
     arms[1].rotation.set(-.56-1.04*back+.58*through,0,.26+.6*through)
     const direction=new V(-.4-1.02*back+1.49*through,.84-.48*back-1.33*through-.34*reach,.58-1.34*back+.83*reach)
     direction.applyQuaternion(arms[0].quaternion.clone().invert())
     grip.quaternion.setFromUnitVectors(new V(0,1,0),direction.normalize())
     return
   }
   if(!gun){
     const u=sin(PI*swing)
     arms[0].rotation.set(-.6-u*1.35,0,-.28+u*.88)
     arms[0].scale.y=1+.38*u
     grip.rotation.set(.85+u*1.97,0,.7-1.42*swing)
     arms[0].parent.rotation.y=sin(2*PI*swing)*.48
     return
   }
   const f=loading,change=sin(PI*f),kick=max(0,1-remaining/(automatic?.078:.145))
   const recoil=kick*(automatic?.14:.29)
   arms[0].rotation.set(aim?-1.45-pitch+change*.48-recoil:-.57,0,aim?.52+.17*change:-.17)
   grip.rotation.set(0,0,0)
   muzzle.position.z=automatic?.554:.36
   if(aim){
     const origin=grip.getWorldPosition(new V())
     grip.lookAt(point)
     grip.lookAt(point.clone().sub(muzzle.getWorldPosition(new V()).sub(origin)))
     grip.rotateX(-recoil-change*.45);grip.rotateZ(-.69*change)
   }else grip.rotation.x=1.99
   const rack=max(0,1-Math.abs(f-.81)*11)
   slide.position.z=-.106*max(kick,rack);bolt.position.z=.15-.182*max(kick,rack)
   const reach=max(0,min(1,(f-.19)/.17,(.59-f)/.19))
   magazine.scale.y=automatic?1.7:1
   magazine.position.set(reach*.17,(automatic?-.232:-.091)-.237*reach,-.04*reach)
   if(aim){
     // Solve the support paw against the moving grip, magazine and slide.
     const support=arms[1]
     const contact=new V(.082,-.024,automatic?.283:.071)
     const grab=max(0,min(1,f/.18,(.72-f)/.13))
     contact.lerp(magazine.position.clone().add(new V(.048,.016,0)),grab)
     contact.lerp(new V(.076,.19,-.07-.1*rack),max(0,min(1,(f-.64)/.1,(.96-f)/.11)))
     const target=support.parent.worldToLocal(grip.localToWorld(contact)).sub(support.position)
     const palm=new V(.049,-.329,.014)
     support.scale.y=min(1.8,max(.76,target.length()/.334))
     support.quaternion.setFromUnitVectors(palm.multiply(support.scale).normalize(),target.normalize())
   }
 }
 function illuminate(age){
   flash.visible=age<.054
   flash.scale.setScalar(max(.1,1-age*14))
   flash.rotation.z=age*66
   if(age<.095){
     muzzle.getWorldPosition(light.position)
     light.intensity=6.7*(1-age/.095)**2
   }
 }
 return {pose,muzzle,illuminate,core,light}
}
