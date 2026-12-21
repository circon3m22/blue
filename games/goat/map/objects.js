import * as T from 'three'
import {ground as h} from './terrain.js'
export const sites=[
 ['Южная бухта',1080,2460],['Ракушки',2040,1550],['Тихая Заводь',370,1980],['Лесной стан',1280,1660],['Мангры',410,1310],['Два Клыка',1450,716],['Гнёзда',467,568],['Громовой двор',2050,790],['Северный маяк',1198,115],['Пасть',2270,2680],
 ['Ветреные луга',1330,1440],['Мшистые топи',934,1930],['Янтарные пески',1580,1950]]
export function objects(scene){
 const meshes=new Map(),dummy=new T.Object3D()
 function add(type,color,x,y,z,w,d,a,angle=0){
  if(!meshes.has(type))meshes.set(type,[])
  dummy.position.set(x,y,z);dummy.scale.set(w,d,a);dummy.rotation.y=angle;dummy.updateMatrix()
  meshes.get(type).push([dummy.matrix.clone(),new T.Color(color)])
 }
 const box=(...args)=>add('box',...args),cream=0xffefcf,red=0xd84d32,wood=0x8c4c30,dark=0x392f34
 function house(x,z,roof=red,y=h(x,z)){
  box(wood,x,y-1,z,13,5,10)
  box(cream,x,y+4.4,z,12,6,9)
  add('roof',roof,x,y+9.1,z,10,4,8,Math.PI/4)
  box(dark,x,y+3.3,z+4.6,2,3.8,.3)
  for(const s of [-1,1])box(0x285267,x+3.7*s,y+4.7,z+4.6,2,2,.3)
 }
 for(let i=0;i<5;i++)house(1048+17*i,2440+4*Math.sin(i),0xeb9337)
 for(let i=0;i<16;i++)house(2000+i%4*25,1500+Math.floor(i/4)*30,i%3?red:0xffa038)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4
  house(1280+42*Math.cos(a),1660+42*Math.sin(a),wood)
  const x=310+i*17,z=1960+(i%2?34:-14)
  house(x,z,0x138999,9)
  box(wood,x,2,z,7,14,5)
  box(wood,x,9,1969,5,1,39)
 }
 box(wood,367,9,1969,148,1,6)
 for(let i=0;i<6;i++)house(2010+i%3*40,765+Math.floor(i/3)*50,wood)
 for(const s of [-1,1]){
  box(wood,2050+s*78,164,790,4,12,150)
  box(wood,2050,164,790+s*75,156,12,4)
  for(const t of [-1,1]){
   const x=2050+s*78,z=790+t*75
   box(dark,x,169,z,15,23,15);add('roof',red,x,186,z,15,12,15,Math.PI/4)
   box(red,x,196,z,2,16,2);box(red,x+6,200,z,12,6,1)
  }
 }
 for(let i=0;i<6;i++)add('drum',i%2?red:cream,1198,83+i*10,115,10-i*.65,10,10-i*.65)
 add('drum',dark,1198,139,115,10,3,10)
 add('drum',0xffc42c,1198,145,115,7,10,7)
 add('roof',red,1198,154,115,12,9,12,Math.PI/4)
 house(1220,122)
 for(const [x,z] of [[467,568],[398,629],[547,550]]){
  add('drum',wood,x,h(x,z)+3,z,24,9,24)
  add('drum',dark,x,h(x,z)+8,z,19,2,19)
 }
 box(wood,2148,9,1760,10,2,190)
 for(let i=0;i<6;i++)box(wood,2148,4,1670+i*35,6,10,6)
 box(wood,2148,9,1850,87,2,12)
 for(const [x,z] of [[2180,1868],[2270,2680]]){
  box(0x293f53,x,2,z,51,9,15);box(cream,x,10,z,24,8,14);box(red,x+6,18,z,5,11,6)
 }
 // Footbridges over the delta. Decks follow the path tangents.
 for(const [x,z,len,angle,y] of [[545,1940,130,1.9,9],[735,1141,150,-.42,22]]){
  box(wood,x,y,z,10,2,len,angle)
 }
 // A 1.7 m silhouette and a 4 m buggy for scale at the start.
 box(red,1082,6.8,2476,4,1.5,2)
 box(dark,1078,6.85,2476,.5,1.7,.5)
 const material=new T.MeshLambertMaterial({flatShading:true})
 for(const [type,items] of meshes){
  const geo=type==='box'?new T.BoxGeometry():new T.CylinderGeometry(type==='roof'?0:1,1,1,type==='roof'?4:12)
  const mesh=new T.InstancedMesh(geo,material,items.length)
  items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
  scene.add(mesh)
 }
}
