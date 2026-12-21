import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// One unit in the turnaround is one pixel of the 256-high reference.
const unit=.007, toast=0x9e5431,ginger=0xb96939,gold=0xd58a4c,cream=0xffefc9,ivory=0xfff7db,shade=0xe0b783,ink=0x45231e
const fur=new T.MeshStandardMaterial({vertexColors:true,roughness:.98,fog:false})
// A little warm reflected light preserves the chest and brow markings in shade.
fur.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   outgoingLight+=diffuseColor.rgb*vec3(.285,.205,.135);
   outgoingLight=min(outgoingLight,diffuseColor.rgb*1.28+vec3(.025));
   #include <opaque_fragment>
 `)
}
const edge=new T.MeshBasicMaterial({color:ink,fog:false,side:T.BackSide})
const shine=new T.MeshBasicMaterial({color:0xfff9d1})
export function knopik(scene,articulated=false){
 const joints=new Map()
 function joint(parent,x,y,z){
   const g=new T.Group()
   g.position.set(x*unit,y*unit,z*unit);parent.add(g);joints.set(g,[]);return g
 }
 const dog=joint(scene,0,0,0),body=joint(dog,0,78,0),head=joint(body,0,88,5)
 const legs=[],arms=[],elbows=[],ears=[],eyes=[]
 // Horizontal sections from sole to crown. The fourth field paints the
 // lower fur band, and the final two move the centre in depth and width.
 function loft(parent,rows,power=1){
   const xyz=[],rgb=[],idx=[],n=32
   const sp=t=>Math.sign(t)*Math.pow(Math.abs(t),power)
   rows.forEach(([y,w,d,c,z=0,x=0],j)=>{
     const color=new T.Color(c)
     for(let i=0;i<n;i++){
       const a=i*2*Math.PI/n,k=j*n+i,l=j*n+(i+1)%n
       xyz.push(unit*(x+w*sp(Math.sin(a))),unit*y,unit*(z+d*sp(Math.cos(a))))
       rgb.push(color.r,color.g,color.b)
       if(j)idx.push(k-n,l-n,k,k,l-n,l)
     }
   })
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);g.computeVertexNormals()
   joints.get(parent).push(g)
 }
 function oval(g,x,y,z,w,h,d,c){
   const rows=[]
   for(let i=0;i<=10;i++){
     const a=i*Math.PI/10
     rows.push([y-h*Math.cos(a),w*Math.sin(a),d*Math.sin(a),c,z,x])
   }
   loft(g,rows)
 }
 loft(head,[
   [-51,0,0,toast],[-48,34,32,toast],[-41,52,43,toast],[-31,62,49,toast],
   [-15,67,54,ginger],[-4,66,55,ginger],[4,65,54,ginger],[6,64,53,gold],
   [29,60,49,gold],[42,50,43,gold],[49,33,32,gold],[51,0,0,0xf5b875]
 ],.72)
 loft(body,[[-34,0,0,toast],[-31,24,21,toast],[-20,37,29,toast],[-5,40,34,ginger],
   [19,37,32,ginger],[35,28,25,gold],[42,0,0,gold]])
 loft(body,[[-17,0,0,shade,33],[-9,9,5,cream,33],[17,25,11,ivory,26],[31,26,10,cream,21],[38,0,0,shade,17]],.78)
 // The chin and both cheeks meet in a short protruding muzzle.
 loft(head,[[-52,0,0,shade,42],[-49,24,16,shade,44],[-39,38,25,cream,48],
   [-29,32,27,ivory,50],[-18,19,21,cream,51],[-16,0,0,cream,49]])
 loft(head,[[-30,0,0,ink,72],[-25,12,7,0x21161b,73],[-20,17,8,0x21161b,73],
   [-16,16,7,0x392020,73],[-15,0,0,ink,72]],.68)
 oval(head,-1,-18,80,10,1.3,1,0x986750)
 oval(head,0,-31,77,2.4,5,2,ink)
 for(const s of [-1,1]){
   const ear=joint(head,43*s,36,0);ears.push(ear)
   loft(ear,[[-5,0,0,toast],[1,21,22,toast],[15,20,20,ginger,0,2*s],
     [32,14,15,ginger,-2,7*s],[49,6,6,gold,-4,12*s],[53,0,0,ink,-4,13*s]],.72)
   loft(ear,[[8,0,0,shade,18],[12,14,8,shade,16,3*s],[25,12,7,cream,13,6*s],
     [46,0,0,ivory,6,12*s]],.74)
   oval(head,s*35,-27,44,25,18,21,cream)
   oval(head,s*37,-26,55,17,11,11,ivory)
   oval(head,s*58,-30,24,11,6,13,toast)
   const eye=joint(head,s*36,0,52);eyes.push(eye)
   eye.rotation.y=s*.29
   oval(eye,0,0,1,11.3,11.4,6.2,0x2d191d)
   oval(eye,0,-4,5,6.6,5.2,2.4,0x62351e)
   const glint=new T.Mesh(new T.BoxGeometry(.046,.042,.018),shine)
   glint.position.set(-.022,.022,.05);eye.add(glint)
   oval(head,s*37,16,49,14,5.1,5.5,ivory)
   oval(head,s*6,-36,75,7.3,1.95,2.6,ink)
   oval(head,s*13,-34,73,3.8,2,2.7,ink)
   oval(head,s*34,-33,65,1.7,1.3,1.7,shade)
   oval(head,s*40,-29,66,1.7,1.3,1.7,shade)
   oval(head,s*49,-24,61,7,4,5,ivory)
   const arm=joint(body,s*40,30,0);arms.push(arm)
   if(articulated){
     loft(arm,[[-28,0,0,toast],[-24,11,11,toast,0,s*3],[-11,11,12,ginger,0,s*2],[0,9,9,gold],[5,0,0,ginger]])
     const elbow=joint(arm,s*3,-23,0);elbows.push(elbow)
     loft(elbow,[[-25,0,0,toast],[-20,11,11,toast,1,s*3],[-1,11,11,ginger],[6,0,0,ginger]])
     oval(elbow,s*4,-24,2,15,12,15,cream)
     oval(elbow,s*3,-32,4,11,4,10,shade)
   }else{
     loft(arm,[[-48,0,0,toast],[-43,11,11,toast,1,s*6],[-11,11,12,ginger,0,s*2],[0,9,9,gold],[5,0,0,ginger]])
     oval(arm,s*7,-47,2,15,12,15,cream)
     oval(arm,s*6,-55,4,11,4,10,shade)
   }
   const leg=joint(dog,s*21,48,0);legs.push(leg)
   loft(leg,[[-35,0,0,toast],[-32,11,11,toast],[-14,10,10,ginger],[-3,14,14,ginger],[7,0,0,toast]])
   loft(leg,[[-48,0,0,shade,5],[-47,18,19,shade,5],[-41,18,19,cream,5],
     [-36,14,15,cream,3],[-32,13,12,ginger],[-30,0,0,toast]],.77)
   for(let i=-1;i<=1;i++)oval(leg,i*9,-42,20-i*i*2,5,4,4,ivory)
 }
 const tail=joint(body,0,-19,-22)
 loft(tail,[[-11,0,0,toast],[-7,25,24,toast,-17,-23],[3,32,33,toast,-27,-41],
   [19,33,32,ginger,-43,-58],[34,30,30,gold,-51,-65],[39,27,27,shade,-52,-65],
   [42,26,26,cream,-53,-65],[57,22,23,ivory,-52,-63],[68,13,13,ivory,-50,-61],[72,0,0,ivory,-49,-60]])
 for(const s of [-1,1]){
   oval(tail,-64+15*s,42,-39,8,11,8,cream)
   oval(body,s*18,16,31,8,6,4,cream)
 }
 for(const [g,parts] of joints){
   if(!parts.length)continue
   const geometry=mergeGeometries(parts),skin=new T.Mesh(geometry,fur)
   skin.castShadow=skin.receiveShadow=true;g.add(skin)
   // Inverted hull keeps fine ink contours in the unfiltered 3D view too.
   const shell=geometry.clone(),{position,normal}=shell.attributes
   const offset=g===head||g===body||g===tail?.026:.017
   for(let i=0;i<position.count;i++){
     position.setXYZ(i,position.getX(i)+offset*normal.getX(i),position.getY(i)+offset*normal.getY(i),position.getZ(i)+offset*normal.getZ(i))
   }
   g.add(new T.Mesh(shell,edge))
 }
 return {dog,head,body,tail,legs,arms,elbows,ears,eyes}
}
