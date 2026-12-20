import * as T from 'three'
import {HUT,SKIS,WIND,CABIN_FURNITURE} from '../snow/src/snow-map'
import {BOUGH} from '../snow/src/snow-route'
import {SKI_START} from '../snow/src/snow-ski-course'
import {box,rock,rod,group,batch,wood,bark,snow,gold,shade} from './winter-art.js'
import {ground,U} from './winter-land.js'
const {sin,cos,hypot}=Math
const teal=0x235065,red=0xc3382a,iron=0x303447,light=0xe99549
export const glow=new T.MeshBasicMaterial({color:0xffe48a})
export function ski(g){
 box(g,red,0,0,0,.172,.07,2.1)
 box(g,iron,0,-.038,0,.18,.036,2.1)
 box(g,gold,0,.038,.62,.18,.015,.19)
 box(g,red,0,.087,1.17,.172,.074,.34).rotation.x=-.57
 box(g,teal,0,.05,.07,.19,.085,.38)
 batch(g)
}
function furniture(g){
 for(const f of CABIN_FURNITURE){
   const o=group(g,(f.x-HUT.x)/U,0,(f.y-HUT.front)/U),w=f.w/U,d=f.d/U
   switch(f.layer){
     case 'bed':
       box(o,bark,0,.35,0,w,.57,d)
       box(o,wood,0,.7,-d*.5,w,1.26,.15)
       box(o,snow,0,.7,0,w,.22,d)
       box(o,snow,0,.92,-.94,1.28,.25,.54)
       box(o,red,0,.83,.39,w+.05,.22,d-.73)
       for(let i=0;i<4;i++)box(o,gold,0,.95,.15+i*.3,w+.05,.02,.055)
       break
     case 'stove':
       box(o,iron,0,.8,0,w,1.36,d)
       box(o,0x151f2c,0,.78,.51,.92,.72,.07)
       box(o,0xff6327,0,.78,.55,.72,.51,.06)
       for(let i=-1;i<=1;i++)box(o,gold,i*.2,.75,.6,.11,.32+sin(i)*.12,.04)
       rod(o,iron,[0,1.47,0],[0,3.8,0],.22)
       break
     case 'desk':case 'chair':{
       const desk=f.layer==='desk',h=desk?.91:.52
       for(const a of [-1,1])for(const b of [-1,1])box(o,bark,a*w*.4,h*.5,b*d*.4,.116,h,.116)
       box(o,wood,0,h,0,w,.14,d)
       if(!desk){box(o,teal,0,.95,.38,w,.96,.13);break}
       box(o,red,.1,1,.12,1.11,.07,.69)
       for(const s of [-1,1]){
         box(o,snow,.1+.26*s,1.05,.12,.48,.06,.6)
         for(let j=0;j<4;j++)box(o,bark,.1+.26*s,1.09,-.07+j*.11,.32,.01,.024)
       }
       box(o,teal,-.94,1.19,.25,.21,.39,.2)
       rod(o,iron,[1,.93,0],[1,1.6,0],.045)
       rod(o,gold,[1,1.52,0],[1,1.91,0],.31,.17)
       break
     }
     case 'woodbox':
       for(let i=0;i<9;i++){
         const x=i%3*.38-.38,h=.23+Math.floor(i/3)*.33
         rod(o,wood,[x,h,-.33],[x,h,.33],.189)
         rod(o,light,[x,h,.34],[x,h,.36],.125)
       }
       break
     case 'cupboard':
       box(o,bark,0,1.22,0,w,2.44,d)
       for(let i=0;i<3;i++){box(o,wood,0,.45+i*.79,0,w+.12,.69,d+.04);box(o,gold,-.59,.48+i*.79,0,.12,.13,.17)}
       break
     default:
       box(o,bark,0,1.74,0,1.34,.16,.17)
       box(o,red,.26,1.12,-.14,.36,1.26,.18)
   }
 }
}
export function cabin(scene,e){
 const base=group(scene,HUT.x/U,0,HUT.front/U)
 const inside=group(base),shell=group(base),details=group(base)
 for(let i=0;i<19;i++)box(inside,i%3?wood:0xa04d2c,0,0,-.144-i*.29,9,.108,.28)
 for(let i=0;i<12;i++){
   const h=.19+i*.29,c=[0x894435,0xa35a3d,0xaf6241][i%3]
   rod(inside,c,[-4.7,h,-5.5],[4.7,h,-5.5],.198)
   for(const k of [-1,1]){
     rod(i<5?inside:shell,c,[4.46*k,h,-5.6],[4.46*k,h,.19],.19)
     rod(shell,c,[1.22*k,h,0],[4.7*k,h,0],.193)
   }
 }
 box(inside,0xad3332,0,.071,-2.61,2.37,.024,3.58)
 for(let i=0;i<6;i++)box(inside,gold,0,.088,-1.28-i*.51,1.98,.016,.06)
 furniture(inside)
 for(const s of [-1,1]){
   const roof=group(shell,0,4.52,-2.74+1.79*s);roof.rotation.x=s*.532
   box(roof,iron,0,0,0,10.38,.29,4.25)
   box(roof,snow,0,.29,0,10.52,.46,4.25)
   for(let j=0;j<31;j++){
     const x=-4.95+j*.33
     rock(roof,snow,x,.24,2.06*s,.33,.32+sin(j)*.09,.27)
     rod(roof,shade,[x,.14,2*s],[x,-.2-.22*sin(j*4),2.13*s],.065,.01)
   }
   for(let i=0;i<7;i++)box(shell,wood,s*4.48,3.61+i*.27,-2.74,.26,.29,5.48-i*.78)
   const x=s*2.83
   for(const z of [.22,-5.27]){
     const w=group(z>0?shell:inside,x,1.94,z)
     box(w,bark,0,0,0,1.87,1.67,.17)
     for(const i of [-1,1])for(const j of [-1,1])box(w,gold,i*.397,j*.35,.105,.69,.59,.07)
     box(w,z>0?snow:wood,0,-.83,.07,2.01,.14,.38)
   }
   box(shell,teal,1.2*s,1.49,.18,.19,3,.29)
   for(let i=0;i<5;i++)box(shell,wood,1.17*s,1.4+i*.29,.35,.22,.07,.09)
 }
 box(shell,teal,0,3.01,.16,2.62,.26,.39)
 box(shell,bark,0,1.46,0,2.29,2.91,.1)
 box(shell,0x984034,-.79,1.46,.63,1.41,2.85,.13).rotation.y=-1.05
 box(shell,iron,-1.1,5.05,-4.21,.88,2.61,.91)
 for(let i=0;i<6;i++)box(shell,i===5?snow:0x9e4735,-1.1,5.28+i*.23,-4.21,1,.196,1)
 batch(inside);batch(shell)
 const hearth=new T.PointLight(0xff9a44,7,6)
 hearth.position.set(-1.09,1.29,-3.3);base.add(hearth)
 const lamp=new T.PointLight(0xffbb60,3.8,7)
 lamp.position.set(1.95,2,-2.37);base.add(lamp)
 const smoke=[]
 for(let i=0;i<7;i++)smoke.push(rock(base,0xb6b8c5,0,0,0,1))
 for(const s of [-1,1]){
   const post=group(details,s*191/U,0,25/U)
   rod(post,bark,[0,-.1,0],[0,2.35,0],.106)
   box(post,gold,0,2.51,0,.39,.56,.39)
   rod(post,teal,[0,2.82,0],[0,3.08,0],.42,.09)
   rock(post,snow,0,3,0,.41,.19,.41)
 }
 batch(details)
 const light=group(base)
 for(const s of [-1,1]){
   const l=new T.PointLight(0xffa844,16,5.5)
   l.position.set(5.18*s,2.19,1);light.add(l)
   box(light,glow,2.83*s,1.94,.376,1.42,1.25,.04)
   box(light,wood,2.83*s,1.94,.42,.12,1.29,.08)
   box(light,wood,2.83*s,1.94,.42,1.47,.12,.08)
   box(light,glow,191/U*s,2.52,25/U,.412,.53,.412)
 }
 const mast=group(scene,WIND.x/U,ground(e,WIND.x,WIND.y),WIND.y/U)
 rod(mast,iron,[0,-.4,0],[0,5.42,0],.11,.06)
 for(const s of [-1,1])rod(mast,bark,[0,2.18,0],[.68*s,-.22,.19],.079)
 const fan=group(mast,0,4.37,.12),sock=group(mast,0,5.38,0)
 for(let i=0;i<8;i++){
   const b=group(fan);b.rotation.z=i*Math.PI/4
   box(b,i%2?red:snow,0,.69,0,.28,1.04,.1).rotation.y=.52
   rod(sock,i%2?red:snow,[.28*i,0,0],[.28*i+.28,0,0],.34-i*.03,.31-i*.03)
 }
 rock(fan,gold,0,0,.1,.22);batch(fan);batch(sock)
 const bough=group(scene,BOUGH.x/U,ground(e,BOUGH.x,BOUGH.y),BOUGH.y/U)
 for(const k of [-1,1])rod(bough,bark,[k*3,-.48,0],[k*3.25,4,0],.24,.11)
 rod(bough,bark,[-3.13,1.67,0],[3.16,1.38,0],.16)
 for(let i=0;i<14;i++)rock(bough,snow,-3+i*.46,1.89-i*.019,0,.47,.3,.38)
 batch(bough)
 const rack=group(scene)
 for(const k of [-1,1])ski(group(rack,k*.19,0,0))
 const gate=group(scene,SKI_START.x/U,ground(e,SKI_START.x,SKI_START.y),SKI_START.y/U)
 for(const k of [-1,1]){
   rod(gate,iron,[k*2.25,-.3,0],[k*2.25,2.4,0],.044)
   box(gate,red,k*2.25+.39,2.12,0,.78,.47,.054)
   box(gate,snow,k*2.25+.4,2.12,.036,.12,.47,.04)
 }
 batch(gate)
 return ()=>{
   const {x,y}=e.player,t=e.time
   base.visible=hypot(x-HUT.x,y-HUT.y)<1430
   shell.visible=light.visible=!e.inside
   hearth.intensity=7+sin(t*12);lamp.visible=e.inside
   smoke.forEach((s,i)=>{
     const u=(t*.37+i/7)%1
     s.position.set(-1.1+u*3,6.54+u*2.1,-4.21+sin(t+i)*.17);s.scale.setScalar(.43*sin(u*Math.PI))
     s.visible=!e.inside
   })
   mast.visible=hypot(x-WIND.x,y-WIND.y)<1300
   fan.rotation.z=-t*6.3;sock.rotation.z=sin(t*5)*.11-.08;sock.rotation.y=sin(t*3)*.2
   bough.visible=Math.abs(x-BOUGH.x)<1030;bough.rotation.z=.08*sin(21*t)*Math.exp(-5*(t-e.boughAt))
   gate.visible=hypot(x-SKI_START.x,y-SKI_START.y)<1200
   const spot=e.skiRun?.spill||e.skiRun?.parked||(e.skisByCabin&&SKIS)
   rack.visible=!!spot&&hypot(x-spot.x,y-spot.y)<850
   if(rack.visible){
     const up=spot===SKIS
     rack.position.set(spot.x/U,ground(e,spot.x,spot.y)+(up?1:.09),spot.y/U)
     rack.rotation.set(up?-1.26:0,up?0:Math.PI/2-spot.angle,.06)
   }
 }
}
