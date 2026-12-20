import {inShelter} from '../snow/src/snow-map'
import {inStream,lakeIce} from '../snow/src/snow-route'

// Work in SnowField units. Small plumes feed the same soft layer that the paws
// and ski edges cut. A hard-packed or bare surface cannot supply fresh powder.
export function drift(e){
 let last=0,nextGust=0,cursor=0,landed=null
 const clouds=[]
 function scatter(x,y,angle,strength,side){
   const f=e.field,h=f.height(x,y)
   if(h<3||inShelter(x,y))return
   const loose=(1-f.firmness(x,y))*Math.min(1,h/19)
   if(loose<.05)return
   const c=Math.cos(angle),s=Math.sin(angle)
   const vx=(side*-s*49-c*15)*strength,vy=(side*c*49-s*15)*strength
   clouds.push({x,y,vx,vy,t:e.time,amount:strength*loose})
 }
 let sprayAt=-1
 return ()=>{
   const t=e.time,{x,y,angle}=e.player,run=e.skiRun
   const dt=Math.min(.1,t-last)
   last=t
   if(!dt||e.riverRun)return
   const {storm}=e.storyWeather
   if(run){
     for(const a of run.sprays){
       if(a.at<=sprayAt||a.kind==='splash'||a.kind==='ice')continue
       sprayAt=a.at
       scatter(a.x,a.y,angle,a.power*1.35,Math.sign(a.edge||1))
     }
   }else if(e.lastLanding&&landed!==e.lastLanding){
     landed=e.lastLanding
     for(const side of [-1,1])scatter(e.lastLanding.x,e.lastLanding.y,angle,1.33,side)
   }
   for(let i=clouds.length-1;i>=0;i--){
     const a=clouds[i],age=t-a.t
     const drag=Math.exp(-dt*2.7)
     a.vx=a.vx*drag+(1-drag)*(e.slopeWind?.x??storm*45)
     a.vy*=drag
     a.x+=a.vx*dt;a.y+=a.vy*dt
     if(age<.39)continue
     if(!inShelter(a.x,a.y))e.field.deposit(a.x,a.y,17,11,1.28*a.amount,true)
     clouds.splice(i,1)
   }
   // Advect loose snow into old tracks from the windward lip. Only deposits
   // near the player need updating. Cap per cell is enforced by SnowField.
   if(t<nextGust||storm<.29||!e.prints.length||e.inside)return
   nextGust=t+.22
   for(let i=0;i<6;i++){
     const a=e.prints[cursor++%e.prints.length]
     if(t-a.time<3||Math.hypot(a.x-x,a.y-y)>390||inStream(a.x,a.y)||lakeIce(a.x,a.y)>.25)continue
     const lee=e.field.height(a.x-19,a.y+3)-e.field.height(a.x,a.y)
     if(lee>.9)e.field.deposit(a.x,a.y,19,10,Math.min(.54,lee*.098)*(storm+e.windSurge),true)
   }
 }
}
