import * as T from 'three'
import {snowRandom} from '../snow/src/snow-random'
const {cos,sin,PI}=Math
export const snow=0xfffbf4,shade=0xb4d5ef,bark=0x5d3940,wood=0xb86438,gold=0xffb337
const materials=new Map()
const cube=new T.BoxGeometry(),stone=new T.IcosahedronGeometry(1),rods=new Map()
export function group(root,x=0,y=0,z=0){
 const g=new T.Group()
 root.add(g);g.position.set(x,y,z);return g
}
export function paint(color){
 if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color,flatShading:true}))
 return materials.get(color)
}
function shape(root,geo,c,x,y,z,w,h,d){
 const o=new T.Mesh(geo,c.isMaterial?c:paint(c))
 o.scale.set(w,h,d);o.position.set(x,y,z);o.receiveShadow=o.castShadow=true
 root.add(o);return o
}
export const box=(r,c,x,y,z,w,h,d)=>shape(r,cube,c,x,y,z,w,h,d)
export const rock=(r,c,x,y,z,w,h=w,d=w)=>shape(r,stone,c,x,y,z,w,h,d)
export function rod(r,c,a,b,width,end=width,n=6){
 const key=[end/width,n].join()
 if(!rods.has(key))rods.set(key,new T.CylinderGeometry(end/width,1,1,n))
 const dir=new T.Vector3(...b).sub(new T.Vector3(...a))
 const o=shape(r,rods.get(key),c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,dir.length(),width)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o
}
// Bake coloured primitives once. Mutable parts stay separate from the batch.
export const painted=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
export function bake(root,xyz=[],rgb=[]){
 const v=new T.Vector3()
 root.updateMatrixWorld(true)
 const inv=root.matrixWorld.clone().invert()
 root.traverse(o=>{
   if(!o.isMesh)return
   const m=inv.clone().multiply(o.matrixWorld),{index,attributes:{position}}=o.geometry
   const c=o.material.color
   for(let i=0;i<(index||position).count;i++){
     v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(m)
     xyz.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b)
   }
 })
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.computeVertexNormals();geo.computeBoundingSphere()
 return geo
}
export function batch(root){
 const mesh=new T.Mesh(bake(root),painted)
 mesh.castShadow=mesh.receiveShadow=true
 root.clear();root.add(mesh);return mesh
}
// Branches are ridged, scalloped fans. The separate layer on top stops
// before the tips so a dark fringe of needles shows through the snow.
function spruce(g,id,rand,tri){
 const [height,width,whorls,load,lean]=[
   [5.9,1.34,8,.84,.12],[4.8,1.58,6,.76,-.22],[6.62,1.14,9,.91,.05],
   [3.3,1.12,5,.88,.09],[5.3,1.48,7,.54,.36],[4.6,1.11,7,.69,-.21]
 ][id]
 const greens=[0x123348,0x19515b,0x1d6264,0x34766e,0x488b80]
 rod(g,bark,[0,-.8,0],[lean,height,0],.17,.034)
 for(let j=0;j<whorls;j++){
   const k=j/whorls,r=width*(1-.83*k)*(.93+rand()*.16)
   const top=(.27+.77*k)*height
   const count=9-Math.floor(k*4)
   for(let i=0;i<count;i++){
     const a=2*PI*i/count+j*2.39+rand()*.21
     const length=r*(.79+rand()*.38),wide=length*(.41+.21*k)
     const fall=.28+length*(.27+rand()*.25),bend=(rand()-.5)*.24
     const point=(u,w,h)=>[lean*k+cos(a)*(w*wide+u*bend)+sin(a)*length*u,
       top-fall*u+h,cos(a)*length*u-sin(a)*(w*wide+u*bend)]
     const base=point(0,0,.09),rib=point(.48,0,.035),tip=point(1.05,0,-.08)
     const green=greens[(i+j+id)%3]
     tri(base,tip,point(.48,-.89,-.21),greens[0])
     for(const side of [-1,1]){
       let left=point(.23,side*.62,-.09)
       tri(base,left,rib,green)
       for(let tooth=0;tooth<4;tooth++){
         const u=.26+tooth*.173,b=side*(1-tooth*.175)
         const end=point(u+.27,b,-.18-rand()*.08)
         const right=point(u+.15,b*.61,-.136)
         tri(rib,left,end,greens[(i+tooth+j)%3+1])
         tri(rib,end,right,green)
         left=right
       }
       tri(rib,left,tip,greens[(i+j)%3+1])
     }
     if(rand()>.36+load)continue
     const reach=Math.min(.99,load*(.77+rand()*.47))
     const crest=point(.42*reach,0,.225),head=point(.02,0,.17),nose=point(reach,0,.026)
     for(const side of [-1,1]){
       const shoulder=point(.32*reach,.78*side,.019),lip=point(.77*reach,.62*side,-.01)
       const lower=point(.71*reach,.66*side,-.118)
       tri(head,crest,shoulder,snow)
       tri(crest,lip,shoulder,side===1?0xe5f4ff:0xf8fdff)
       tri(crest,nose,lip,rand()>.42?0xe8f5ff:0xc2def2)
       tri(lip,lower,shoulder,shade)
       tri(lip,nose,lower,0x9bbdd9)
     }
   }
 }
 rod(g,greens[1],[lean,height*.87,0],[lean,height*1.059,0],.26,.012,5)
 rod(g,snow,[lean,height*.955,0],[lean+.036,height*1.071,0],.173,.015,5)
}
// Displaced rings form outcrops with strata, a dark joint and an overhanging
// snow cornice. Reuse the same profiles on the small stones at their feet.
function outcrop(wall,id,rand,tri){
 const colors=[0x35405d,0x4a506b,0x5d6682,0x756e85,0x8c8390,0xa0929b]
 function slab(cx,cz,w,h,d){
   const count=6+Math.floor(rand()*3),phase=rand(),tilt=(rand()-.5)*.48
   const corners=[]
   for(let j=0;j<count;j++){
     const a=phase+2*PI*(j+rand()*.38)/count
     corners.push([w*cos(a)*(.76+rand()*.28),d*sin(a)*(.73+rand()*.34),rand()*.17,j%3])
   }
   let prev
   const ledge=rand()*.24+.28
   const rings=[[-.64,1.25,0],[ledge,1.12,1],[ledge+.039,.94,0],[.71,.98,2],[.86,.89,3],[.88,.97,6],[1,.77,7]]
   if(wall&&w>.43){
     rings.splice(1,0,[.074,1.18,2],[.118,1.04,0])
     rings.splice(5,0,[.59,.98,2],[.627,.90,0])
   }
   for(const [z,r,shadeIndex] of rings){
     const ring=corners.map(([x,y,dip],i)=>{
       const relief=.042*sin(i*31.1+z*17+id)
       return [cx+x*(r+relief)+tilt*z*w,h*(z-dip+tilt*x*.27/w+relief*.38),cz+y*(r+relief)]
     })
     if(prev)for(let i=0;i<count;i++){
       const j=(i+1)%count,p=prev[i],q=prev[j],u=ring[i],v=ring[j]
       const point=t=>p.map((x,k)=>x+(q[k]-x)*t)
       if(wall&&w>.43&&shadeIndex===0&&(i+id)%4!==2){
         // Broken ribbons of snow caught on the upward faces of ledges.
         const depth=.06+rand()*.16
         let last
         for(let m=0;m<=6;m++){
           const t=m/6,root=point(t),off=.52+rand()*.58
           const nx=(root[0]-cx)/w,nz=(root[2]-cz)/d
           const base=[root[0]+nx*.05,root[1]-.02,root[2]+nz*.05]
           const ridge=[root[0]+nx*.036,root[1]+depth*off,root[2]+nz*.036]
           const back=[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t+.044,u[2]+(v[2]-u[2])*t]
           if(last){
             tri(last.base,last.ridge,ridge,0x829dc0);tri(last.base,ridge,base,shade)
             tri(last.ridge,last.back,back,snow);tri(last.ridge,back,ridge,0xc0d7ef)
           }
           last={base,ridge,back}
         }
       }
       if(wall&&w>.54&&((shadeIndex===7&&i%2===0)||(shadeIndex===0&&i%3===0))){
         const len=.17+rand()*.69
         for(let m=0;m<7;m++){
           const t=.14+m*.112+.033*sin(i*7+m*11),a=point(t),r=.021+rand()*.038
           const nx=(a[0]-cx)/w,nz=(a[2]-cz)/d
           const root=[a[0]+nx*.115,a[1]+.045,a[2]+nz*.115]
           const end=[root[0]+.021,root[1]-len*(.31+rand()*.71),root[2]]
           const left=[root[0]-nz*r,root[1],root[2]+nx*r],right=[root[0]+nz*r,root[1],root[2]-nx*r]
           const peak=[root[0]+nx*r,root[1],root[2]+nz*r]
           if(sin(i*47+m*23+w*38+z*13)<-.46)continue
           tri(left,peak,end,0x85bad9);tri(peak,right,end,0xd4faff)
           tri(a,left,peak,0xc4e4ff);tri(a,peak,right,snow)
         }
       }
       const c=Math.min(5,shadeIndex+corners[i][3])
       tri(p,u,v,shadeIndex===7?0xdaebfb:shadeIndex===6?0x9ebbd9:colors[c])
       tri(p,v,q,shadeIndex===7?shade:shadeIndex===6?0x7d99bf:colors[Math.max(0,c-1)])
     }
     prev=ring
   }
   for(let j=0;j<count;j++)tri(prev[j],prev[(j+1)%count],[cx+tilt*w,h*1.047,cz],j%4?snow:0xd9edff)
 }
 const r=wall?2.11:.92,h=(wall?4.65:.83)*(.75+rand()*.49)
 slab(0,0,r,h,r*.82)
 for(let i=0;i<(wall?9:5);i++){
   const a=i*2.4+id,w=r*(.19+rand()*.36)
   slab(cos(a)*r*.92,sin(a)*r*.74,w,h*(.12+rand()*.59),w*.88)
 }
 for(let i=0;i<(wall?31:9);i++){
   const a=rand()*PI*2,w=r*(.036+rand()*.113)
   slab(cos(a)*r*1.32,sin(a)*r*1.1,w,w*1.04,w*.78)
 }
}
function snag(g,id,rand){
 const birch=id%3===1,h=[4.9,4.24,3.54,5.61,4.01][id%5]
 const trunk=birch?0xd4c0af:0x603e46,twig=birch?0x614d59:0x402c3b
 const p=[0,-.5,0],lean=(rand()-.5)*1.1
 let prev=p
 for(let j=1;j<=6;j++){
   const next=[lean*j/6+rand()*.19,h*j/6,rand()*.21]
   const width=.22-j*.029
   rod(g,trunk,prev,next,width+.027,width,6)
   if(birch)rod(g,twig,prev,[prev[0]+.01,prev[1]+.063,prev[2]],width+.044)
   if(j===1)for(let r=0;r<4;r++)rod(g,trunk,[0,.54,0],[cos(r*1.57)*.43,-.22,sin(r*1.57)*.47],.13,.061)
   if(j>1)for(let i=0;i<2;i++){
     const a=2.41*j+i*PI+rand()*.73,reach=h*(.51-.045*j)*(.73+rand()*.46)
     const point=(u,v,t)=>[prev[0]+reach*u*cos(a+t),prev[1]+h*v,prev[2]+reach*u*sin(a+t)]
     const elbow=point(.51,.056,0),fork=point(.78,.15,.13),end=point(1.04,.23+rand()*.17,.09)
     rod(g,trunk,prev,elbow,.092,.068,5)
     rod(g,twig,elbow,fork,.069,.042,4)
     rod(g,twig,fork,end,.046,.017,4)
     if((i+j)%3)rod(g,snow,prev.map((v,k)=>v+(k===1?.086:0)),[elbow[0],elbow[1]+.066,elbow[2]],.063,.043,4)
     for(let q=0;q<3;q++){
       const d=point(.83+q*.081,.11+q*.082+rand()*.08,(q%2?1:-1)*(.32+rand()*.42))
       rod(g,twig,q===0?elbow:fork,d,.04,.018,4)
       rod(g,twig,d,[d[0]+rand()*.38-.19,d[1]+rand()*.43,d[2]-.16],.021,.009,3)
     }
   }
   prev=next
 }
}
// Small, layered silhouettes sit below the player's knees. The wind has
// scoured pockets under the needles and built pillows on their lee side.
function understory(g,id,rand,tri){
 const conifer=id<3,cone=id===3
 for(let j=0;j<5;j++){
   const a=j*2.39,x=cos(a)*(.34+rand()*.28),z=sin(a)*.47
   rock(g,j%2?0xe1f2ff:snow,x,-.024,z,.27+rand()*.28,.14+rand()*.15,.27+rand()*.21)
 }
 if(conifer){
   const h=.68+.28*id
   rod(g,bark,[0,-.17,0],[0,h,0],.082,.027,5)
   for(let j=0;j<16;j++){
     const a=j*2.4,r=(.78-j*.033)*(.87+rand()*.31),y=(.31+j*.045)*h
     const P=(u,v,w)=>[(cos(a)*u+sin(a)*v)*r,y+w,(sin(a)*u-cos(a)*v)*r]
     for(const side of [-1,1]){
       const top=P(.39,0,.03),base=P(0,0,0)
       for(let i=0;i<4;i++){
         const u=.18+i*.18
         tri(i?top:base,P(u,.21*side,-.028),P(u+.4,.32*side,-.12),[0x1b5762,0x32776b,0x214158][(i+j)%3])
         tri(top,P(u+.4,.32*side,-.12),P(u+.28,.08*side,-.091),0x255354)
       }
       if(j%3!==1){
         tri(P(0,0,.06),P(.76,0,.06),P(.6,.23*side,-.023),j%2?snow:0xd9eafb)
         tri(P(0,0,.06),P(.3,.22*side,.028),P(.6,.23*side,-.023),shade)
       }
     }
   }
 }else if(cone){
   rod(g,bark,[-.67,.11,-.29],[.71,.19,.28],.059,.024)
   for(let i=0;i<6;i++){
     const x=rand()*1.34-.72,z=rand()-.5
     rock(g,0x7d4233,x,.153,z,.097,.083,.162).rotation.y=i
     rock(g,0xdf9250,x,.207,z,.059,.044,.098)
   }
 }else for(let j=0;j<17;j++){
   const x=(rand()-.5)*1.12,z=(rand()-.5)*1.17,h=.21+rand()*.62
   const c=[0xbd6941,0x87523b,0xc1894e,0x82423e][j%4]
   rod(g,c,[x,-.08,z],[x+.13,h,z+.09],.023,.01,3)
   if(j%3){
     rock(g,id===4?0xec993c:0xb53926,x+.14,h,z+.086,.056,.091,.053)
     rock(g,snow,x+.125,h+.046,z+.084,.052,.045,.054)
   }
 }
}
export function plant(kind,id){
 const g=new T.Group(),rand=snowRandom(id*937+67)
 const xyz=[],rgb=[],ink=new T.Color()
 function tri(a,b,c,hex){
   xyz.push(...a,...b,...c)
   ink.setHex(hex)
   for(let k=0;k<3;k++)rgb.push(ink.r,ink.g,ink.b)
 }
 if(kind==='understory')understory(g,id,rand,tri)
 else if(kind==='fir')spruce(g,id,rand,tri)
 else if(kind==='tree')snag(g,id,rand)
 else if(kind==='rock'||kind==='wall')outcrop(kind==='wall',id,rand,tri)
 else if(kind==='log'){
   rod(g,bark,[-5.28,.45,0],[5.28,.45,0],.45,.38,10)
   for(let j=0;j<24;j++){
     const x=-5+j*.43
     const h=.83+rand()*.068
     rock(g,snow,x,h,-.052,.42,.111+rand()*.104,.407)
     if(j%4===0){
       rod(g,wood,[x,.44,0],[x-.23,1.05+rand()*.35,.27],.122,.048)
       rod(g,bark,[x,.52,0],[x+.16,.91,.58],.084,.041)
     }
     rod(g,j%2?0x8c4d39:0x372435,[x,.56,.431],[x+.34,.68,.39],.035,.016,4)
   }
 }else if(kind==='stump'){
   rod(g,bark,[0,-.4,0],[0,.66,0],.41,.32)
   rock(g,snow,0,.67,0,.48,.21,.45)
 }else if(kind==='grass'){
   for(let i=0;i<8;i++)rod(g,i%2?0xa76635:0xe1a65a,[0,-.13,0],[rand()-.5,.2+rand()*.62,rand()-.5],.034,.015,4)
 }else{
   const tall=kind==='rowan',h=tall?3.7:[.89,1.14,1.42,.84][id%4]
   if(tall)rod(g,bark,[0,-.8,0],[.22,h,0],.24,.088)
   for(let i=0;i<(tall?10:7);i++){
     const b=group(g,.08,tall?1.54+i*.21:-.16,0)
     b.rotation.y=i*2.39+rand()*.49
     const w=h*(.19+rand()*.33),y=h*(.13+rand()*(tall?.17:.78))
     rod(b,bark,[0,0,0],[0,y,w],tall?.112:.06,.042,5)
     if(tall)rod(b,snow,[0,.09,0],[0,y+.073,w],.061,.035,4)
     for(const k of [-1,1]){
       rod(b,bark,[0,y*.63,w*.63],[k*w*.29,y+.46,w*1.25],.045,.014,4)
       if(tall||id===0||id===3)for(let j=0;j<3;j++)rock(b,j?0xe93131:0xff8034,k*w*.31+rand()*.13,y+.38+rand()*.12,w*1.21,.067)
       else rod(b,id===2?0xb96b37:0x783c45,[k*w*.24,y+.28,w],[k*w*.61,y+.49+rand()*.28,w*1.39],.035,.012,4)
     }
     if(!tall||i%3===0)rock(b,snow,0,y+.03,w,.26,.14,.23)
   }
 }
 return bake(g,xyz,rgb)
}
