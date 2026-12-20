import * as T from 'three'
const {abs,cos,sin,hypot,max,min,PI}=Math
const scale=1.23
export function cottages({scene,group,box,tube,ball,blob,obstacles,height,audio}){
 const houses=[],parts=new Map()
 const lamp=new T.PointLight(0xffbf73,0,4.7,1.7)
 scene.add(lamp)
 const wood=0x84443a,oak=0xd7894d,ink=0x372637,cream=0xffeed2,sea=0x1e8686,gold=0xffc33e
 function create(base,angle,paint){
   const {x,y,z}=base.position,c=cos(angle),s=sin(angle),id=houses.length
   base.scale.set(scale,1,scale)
   function panel(){
     const tag=parts.size+1,g=group(base)
     parts.set(tag,[])
     g.userData.layer=tag
     return g
   }
   const roof=panel(),front=panel(),back=panel(),left=panel(),right=panel(),room=group(base,0,.58,0)
   const local=(u,v)=>[((u-x)*c-(v-z)*s)/scale,((u-x)*s+(v-z)*c)/scale]
   const point=(u,v)=>[x+scale*(c*u+s*v),z+scale*(c*v-s*u)]
   function solid(u,v,r,h){
     const [a,b]=point(u,v)
     obstacles.push([a,b,r*scale,h,base.id])
   }
   // Sample the perimeter with overlapping colliders, leaving a continuous
   // passage between the door jambs. Combat uses the same obstacles.
   for(let i=-6;i<=6;i++){
     solid(i*.3,-1.45,.156,3.8)
     if(abs(i)>1)solid(i*.3,1.45,.156,3.8)
   }
   for(let i=-4;i<=4;i++)for(const side of [-1,1])solid(side*1.83,i*.29,.156,4.2)
   for(let i=0;i<13;i++){
     const tint=i%3===0?0xffdfa8:cream,h=.6+i*.16
     box(back,tint,0,h,-1.42,3.8,.163,.124)
     for(const side of [-1,1]){
       box(side===1?right:left,tint,side*1.83,h,0,.131,.163,2.85)
       box(front,tint,side*1.234,h,1.42,1.32,.163,.124)
     }
   }
   // Interior window reveals, painted trim and tongue-and-groove wainscot.
   for(const g of [front,back,left,right]){
     const sign=g===back||g===left?-1:1,side=g===left||g===right
     const w=side?2.74:3.58
     const wall=group(g,side?sign*1.75:0,.59,side?0:sign*1.35)
     wall.rotation.y=side?-sign*PI/2:sign>0?PI:0
     for(let i=0;i<17;i++){
       const u=(i-8)*w/17
       if(g===front&&abs(u)<.66)continue
       box(wall,i%2?0x398782:0x296e72,u,.24,0,w/17-.006,.48,.055)
     }
     if(g!==front)box(wall,wood,0,.51,0,w,.082,.103)
     if(side){
       for(const [z,r,color] of [[.016,.42,wood],[.058,.34,gold],[.077,.30,0x6ccfe3]]){
         tube(wall,color,0,1.18,z,r,r,.045,20).rotation.x=PI/2
       }
       box(wall,cream,0,1.18,.114,.63,.039,.037)
       box(wall,cream,0,1.18,.114,.042,.63,.037)
     }else{
       for(const k of [-1,1]){
         box(wall,wood,k*1.14,1.09,.025,.79,.87,.062)
         box(wall,0x7bc7da,k*1.14,1.09,.069,.68,.77,.045)
         box(wall,cream,k*1.14,1.09,.105,.69,.041,.045)
         box(wall,cream,k*1.14,1.09,.105,.041,.79,.045)
         box(wall,oak,k*1.14,.654,.115,.9,.084,.23)
         for(const v of [-1,1])box(wall,paint,k*1.14+v*.345,1.17,.142,.139,.82,.077).rotation.z=-v*.09
       }
     }
   }
   for(const side of [-1,1])box(front,wood,side*.596,1.57,1.515,.083,2.08,.14)
   box(front,navy,0,2.55,1.52,1.3,.15,.13)
   const track=group(scene,x,y,z);track.rotation.y=angle;track.scale.set(scale,1,scale)
   const door=group(track,0,1.54,1.509)
   box(door,ink,0,0,0,1.13,1.94,.085)
   for(let j=-2;j<=2;j++)box(door,paint,.217*j,0,.047,.21,1.87,.033)
   box(door,cream,0,.422,.073,.68,.59,.049)
   box(door,0x26657d,0,.422,.108,.577,.476,.037)
   box(door,cream,0,.422,.135,.039,.48,.032)
   ball(door,gold,.42,-.19,.112,.061,.061,.061)
   for(let i=-6;i<=6;i++)box(room,[0xb46241,0xc9794a,0xd78c59][(i+6)%3],0,-.013,i*.217,3.67,.04,.21)
   const rug=[0x287789,0xce4240,0x2e9786][id]
   box(room,ink,0,.022,.09,1.67,.023,1.54)
   box(room,rug,0,.038,.09,1.58,.018,1.46)
   for(const k of [-1,1]){
     box(room,gold,0,.055,.09+k*.58,1.55,.012,.05)
     for(let j=-4;j<=4;j++)box(room,cream,j*.17,.052,.09+k*.793,.073,.016,.105)
   }
   box(room,gold,0,.055,.09,.55,.013,.55).rotation.y=.785
   box(room,rug,0,.064,.09,.37,.012,.37).rotation.y=.785
   function table(u,v,w,d,h){
     box(room,wood,u,h,v,w,.096,d)
     box(room,oak,u,h+.056,v,w+.04,.05,d+.04)
     for(const k of [-1,1]){
       for(const j of [-1,1])box(room,wood,u+k*(w/2-.08),h/2,v+j*(d/2-.08),.09,h,.09)
       solid(u+k*(w/2-.23),v,.245,h+.77)
     }
   }
   function jar(u,h,v,color,r){
     tube(room,color,u,h+.115,v,r*.87,r,.23,10)
     tube(room,cream,u,h+.23,v,r*.97,r,.043,10)
   }
   function pot(u,v){
     jar(u,0,v,paint,.208)
     for(let j=0;j<9;j++){
       const a=j*2.4
       const m=blob(room,j%2?0x629f41:0x227258,u+.14*sin(a),.377+.064*sin(j),v+.14*cos(a),.081,.254,.082)
       m.rotation.set(cos(a)*.69,0,-sin(a)*.69)
       if(j%3===0)blob(room,0xff5843,u+.24*sin(a),.58,v+.24*cos(a),.079,.077,.071)
     }
     solid(u,v,.149,.95)
   }
   // One hanging map, a sunset painting or a workshop clock.
   box(back,wood,0,1.95,-1.303,.94,.88,.095)
   box(back,id===1?0x357e9d:cream,0,1.95,-1.245,.84,.77,.036)
   if(id===2){
     tube(back,gold,0,1.95,-1.19,.32,.32,.05,20).rotation.x=PI/2
     box(back,ink,.068,2,-1.14,.18,.036,.03).rotation.z=.54
     box(back,ink,0,2.055,-1.14,.03,.24,.03)
   }else{
     for(let i=-3;i<=3;i++)box(back,id?0x194e63:sea,i*.104,1.83+.08*sin(i),-1.205,.108,.14+.11*cos(i),.031)
     ball(back,id?gold:0xdc3939,.16,2.068,-1.185,.103,.106,.021)
   }
   if(id===0){
     // Cartographer's room: field chart, compass, books and a lantern.
     table(0,-1.001,1.76,.636,.625)
     solid(0,-1,.241,1.32)
     box(room,cream,-.17,.716,-.956,.87,.022,.484).rotation.y=.14
     for(let j=0;j<7;j++)box(room,sea,-.42+j*.091,.734,-1+.09*sin(j),.073,.024,.094)
     tube(room,gold,.492,.75,-.814,.128,.128,.08)
     box(room,paint,.49,.8,-.81,.165,.02,.025).rotation.y=.61
     pot(1.43,.93)
   }else if(id===1){
     table(1.23,-.88,.84,.68,.59)
     jar(1.49,.68,-.91,sea,.12)
     box(room,wood,-1.207,.207,-.21,.954,.399,2.04)
     box(room,cream,-1.207,.442,-.21,.936,.159,2.03)
     box(room,paint,-1.207,.517,.072,.952,.12,1.43)
     for(let j=0;j<4;j++)box(room,gold,-1.207,.587,-.22+j*.21,.949,.017,.041)
     box(room,cream,-1.207,.603,-.921,.795,.177,.405)
     for(let j=0;j<4;j++)solid(-1.207,-.956+j*.48,.402,1.14)
     pot(1.41,.84)
   }else{
     table(.52,-1,2.22,.616,.68)
     solid(.48,-1,.235,1.49)
     for(let j=0;j<3;j++){
       jar(1.204-j*.25,.772,-1.02,[paint,sea,gold][j],.093)
       tube(room,ink,1.204-j*.25,1.124,-1,.024,.027,.29).rotation.z=.22
     }
     box(room,navy,.02,.899,-.999,.654,.291,.412)
     for(const k of [-1,1])box(room,gold,.02+.214*k,.899,-.999,.042,.303,.429)
     // Fishing tackle, a work stool and coiled rope.
     table(1.34,.84,.68,.68,.57)
     for(let j=0;j<4;j++){
       const coil=new T.TorusGeometry(.191-.012*j,.031,5,18)
       const rope=box(room,j%2?0xd39a44:0xffd787,1.34,.67+j*.053,.84,1,1,1)
       rope.geometry=coil;rope.rotation.x=PI/2
     }
     tube(room,wood,.96,.243,-.212,.163,.22,.46,10)
     tube(room,oak,.96,.485,-.212,.272,.272,.071,12)
     solid(.96,-.212,.206,1.08)
     pot(-1.43,-.97)
   }
   // Timber bookcase with individually bound books.
   if(id!==2){
     const u=id?1.189:-.69,v=id?-.83:-1.07,h=id?.69:.719
     tube(room,wood,u,h+.031,v,.13,.13,.055)
     tube(room,0xffcb61,u,h+.187,v,.091,.097,.269)
     tube(room,wood,u,h+.364,v,.048,.155,.104)
     for(const sign of [-1,1])box(room,ink,u+sign*.095,h+.18,v,.019,.284,.025)
   }
   const k=id===1?1:-1
   const shelf=group(room,1.476*k,0,.09);shelf.rotation.y=-k*PI/2
   for(let j=0;j<4;j++)box(shelf,wood,0,.067+.36*j,0,.96,.061,.384)
   for(const v of [-1,1])box(shelf,wood,v*.48,.614,0,.073,1.211,.38)
   for(let j=0;j<3;j++)for(let n=0;n<7;n++){
     const h=.231+.06*cos(j*4+n),u=(n-3)*.123
     box(shelf,[paint,cream,sea,gold,0x844372][(j+n)%5],u,.099+.36*j+h/2,0,.107,h,.266)
     box(shelf,gold,u,.16+.36*j,.137,.107,.026,.016)
   }
   solid(1.476*k,.09,.297,1.86)
   houses.push({local,point,roof,front,back,left,right,door,y,x,z,base,open:0,inside:false})
   return {roof,front,back,left,right}
 }
 const navy=0x273650
 function near(x,z,margin=.05){
   return houses.some(h=>{
     const [a,b]=h.local(x,z)
     return abs(a)<2+margin&&abs(b)<1.64+margin||abs(a)<.89+margin&&b>1.3&&b<2.33+margin
   })
 }
 function floor(x,z){
   const terrain=height(x,z)
   for(const h of houses){
     if(abs(h.x-x)>4||abs(h.z-z)>4)continue
     const [u,v]=h.local(x,z)
     if(abs(u)<1.92&&abs(v)<1.548)return h.y+.641
     if(abs(u)<.721&&v>=1.548&&v<2.363)return max(terrain,h.y+.47-.15*max(0,Math.floor((v-1.58)/.24)))
   }
   return terrain
 }
 function show(g,on){for(const m of parts.get(g.userData.layer))m.visible=on}
 function visit(p,dt,view){
   let current=null
   for(const h of houses){
     const [u,v]=h.local(p.x,p.z)
     const inside=abs(u)<1.79&&v> -1.42&&v<1.53||abs(u)<.66&&v>=1.53&&v<1.91
     const approach=inside||abs(u)<.96&&v>1.39&&v<2.68
     if(approach!==h.approach&&h.approach!==undefined)audio.play('action2',h.base.position,.19,.76)
     h.approach=approach
     h.open+=(Number(approach)-h.open)*(1-Math.exp(-dt*13))
     h.door.position.x=h.open*1.19;h.door.visible=h.open<.92
     const d=view-h.base.rotation.y
     show(h.roof,!inside)
     show(h.front,!inside||cos(d)<.12)
     show(h.back,!inside||cos(d)>-.12)
     show(h.left,!inside||sin(d)>-.12)
     show(h.right,!inside||sin(d)<.12)
     h.inside=inside
     if(inside)current=h
   }
   lamp.intensity=current?2.54:0
   if(current)lamp.position.set(current.x,current.y+2.6,current.z)
   return current
 }
 return {create,near,visit,floor,parts,houses}
}
