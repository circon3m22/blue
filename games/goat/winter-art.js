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
export function bake(root){
 const xyz=[],rgb=[],v=new T.Vector3()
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
export function plant(kind,id){
 const g=new T.Group(),rand=snowRandom(id*937+67)
 if(kind==='fir'){
   const height=5.1+rand()*1.9
   rod(g,bark,[0,-.8,0],[0,height,0],.21,.04)
   // Each whorl has drooping fans and a broken cap of heavy snow.
   for(let j=0;j<6;j++){
     const w=(1.61-j*.224)*(.88+rand()*.19),y=height*(.26+.133*j)
     const count=9-j
     for(let i=0;i<count;i++){
       const a=2*PI*i/count+j*1.41+rand()*.21,r=w*(.82+rand()*.33),fall=r*(.24+rand()*.24)
       const b=group(g,0,y,0);b.rotation.y=a
       const green=[0x124247,0x1e5352,0x32736a,0x215d61][(i+j+id)%4]
       rock(b,green,0,-fall*.46,r*.51,r*.38,.24+r*.12,r*.77).rotation.x=.42
       rock(b,rand()>.36?snow:0xd9ecfa,0,.24-fall*.47,r*.48,r*.36,.23+r*.101,r*.72).rotation.x=.47
       if(j<3&&rand()>.43)rock(b,shade,0,.12-fall,r*.94,.23,.18,.26)
     }
   }
   rod(g,snow,[0,height*.91,0],[0,height*1.07,0],.37,.024)
 }else if(kind==='rock'||kind==='wall'){
   const h=kind==='wall'?5.4:1,w=kind==='wall'?2.9:1.16
   for(let j=0;j<4;j++){
     const x=(rand()-.5)*w,z=(rand()-.5)*w,y=h*(.48+rand()*.52),r=w*(.44+rand()*.48)
     rod(g,[0x514b60,0x79666f,0x736c7c,0x54576b][j],[x,-1,z],[x+.12,y,z],r,r*.75,6)
     rock(g,snow,x+.12,y,z,r,.14+.14*r,r)
   }
 }else if(kind==='log'){
   rod(g,bark,[-5.28,.45,0],[5.28,.45,0],.45,.38,10)
   rod(g,snow,[-5.23,.74,0],[5.18,.74,0],.27,.23)
   for(let i=0;i<5;i++)rod(g,wood,[i*2-4,.44,0],[i*2-3.68,1.21,.23],.13,.052)
 }else if(kind==='stump'){
   rod(g,bark,[0,-.4,0],[0,.66,0],.41,.32)
   rock(g,snow,0,.67,0,.48,.21,.45)
 }else if(kind==='grass'){
   for(let i=0;i<8;i++)rod(g,i%2?0xa76635:0xe1a65a,[0,-.13,0],[rand()-.5,.2+rand()*.62,rand()-.5],.034,.015,4)
 }else{
   const tall=kind==='tree'||kind==='rowan',h=tall?3.7:1.12
   if(tall)rod(g,bark,[0,-.8,0],[.22,h,0],.24,.088)
   for(let i=0;i<(tall?10:7);i++){
     const b=group(g,.08,tall?1.54+i*.21:-.16,0)
     b.rotation.y=i*2.39+rand()*.49
     const w=h*(.19+rand()*.33),y=h*(.13+rand()*(tall?.17:.78))
     rod(b,bark,[0,0,0],[0,y,w],tall?.112:.06,.042,5)
     if(tall)rod(b,snow,[0,.09,0],[0,y+.073,w],.061,.035,4)
     for(const k of [-1,1]){
       rod(b,bark,[0,y*.63,w*.63],[k*w*.29,y+.46,w*1.25],.045,.014,4)
       if(!tall||kind==='rowan')for(let j=0;j<3;j++)rock(b,j?0xcb3329:0xff6833,k*w*.31+rand()*.13,y+.38+rand()*.12,w*1.21,.079)
     }
     if(!tall||i%3===0)rock(b,snow,0,y+.03,w,.26,.14,.23)
   }
 }
 return bake(g)
}
