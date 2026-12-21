export const spec = {
 id:'red-mangrove',name:'Красный мангр',description:'Низкие раскидистые веера и мощные опорные корни, уходящие в воду.',
 size:[7.5,6.6,6.7]
}
const {sin,cos,PI,max,min,abs,sqrt}=Math, TAU=2*PI
const wood=[0x3f273a,0x56313c,0x7d4242,0xa85745,0xc58254,0xe29d68]
const crown=[0x104c49,0x1b684e,0x218761,0x3a9c5e,0x69b86b,0x99cc68]
const makeRandom=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)

export function create(T,{lod=0,seed=1}={}){
 lod=max(0,min(2,Math.round(lod)));seed=Number(seed)>>>0
 const model=new T.Group();model.name=spec.id
 const random=makeRandom(seed^652114),form=makeRandom(seed^58111),V=(...x)=>new T.Vector3(...x)
 const leafMat=new T.MeshStandardMaterial({roughness:.92,vertexColors:true,side:T.DoubleSide})
 const barkMat=new T.MeshStandardMaterial({roughness:.98,vertexColors:true,side:T.FrontSide})
 const tree=[]
 function vertices(dst,color,...p){
  let c=new T.Color(color)
  for(const a of p)dst.push(a.x,a.y,a.z,c.r,c.g,c.b)
 }
 function mesh(dst,material,name,parent=model){
  if(!dst.length)return
  const p=new Float32Array(dst.length/2),c=new Float32Array(p.length)
  for(let i=0,o=0;i<dst.length;i+=6,o+=3){p.set(dst.slice(i,i+3),o);c.set(dst.slice(i+3,i+6),o)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3))
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
  const m=new T.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m
 }
 function tube(dst,points,r,n,s,inks=wood){
  const curve=new T.CatmullRomCurve3(points,false,'centripetal')
  const rows=[];let cross,previous
  const rotation=new T.Quaternion()
  for(let j=0;j<=s;j++){
   const u=j/s,p=curve.getPoint(u),t=curve.getTangent(u)
   if(!cross)cross=(abs(t.y)<.84?V(0,1,0):V(1,0,0)).cross(t).normalize()
   else cross.applyQuaternion(rotation.setFromUnitVectors(previous,t)).normalize()
   previous=t
   const second=t.clone().cross(cross).normalize()
   // Prop-root wood becomes richer at the waxed/wet belt, with warm ridges
   // along an asymmetric profile instead of cylindrical painted stripes.
   const radius=(r[0]*(1-u)+r[1]*u)*(1+.08*sin(j*2.9))
   const ridgeAngle=.35+.05*j
   const row=[]
   for(let i=0;i<n;i++){
    const a=TAU*i/n+ridgeAngle,k=radius*(1+.11*cos(i*2.4+j*.98))
    row.push(p.clone().addScaledVector(cross,k*cos(a)).addScaledVector(second,k*sin(a)))
   }
   rows.push(row)
  }
  for(let j=0;j<s;j++)for(let i=0;i<n;i++){
   const k=(i+1)%n,a=rows[j][i],b=rows[j][k],c=rows[j+1][i],d=rows[j+1][k]
   let tone=min(inks.length-1,2+(i*3+j)%4)
   if(points[0].y<.12&&j<1)tone=max(0,tone-2)
   vertices(dst,inks[tone],a,b,c);vertices(dst,inks[max(0,tone-(i%3===0?1:0))],b,d,c)
  }
  // Caps prevent holes in the low representation, or on an aerial root tip.
  for(const j of [0,s])for(let i=1;i<n-1;i++){
   const row=rows[j]
   vertices(dst,inks[2],row[0],row[j===0?i+1:i],row[j===0?i:i+1])
  }
 }
 const s=lod===0?7:lod===1?5:3,n=lod===0?7:lod===1?5:3
 const stem=[V(-.24,-.08,.12),V(-.26,.78,.08),V(-.45,2.13,.14),V(-.16,3.54,.18),V(-.32,4.52,.23)]
 tube(tree,stem,[.61,.14],n,s)
 const angles=[.15,.88,1.68,2.27,2.95,3.67,4.58,5.36,5.96].map(a=>a+.28*(form()-.5))
 const feet=[]
 for(const [i,a] of angles.entries()){
  const distance=2.3+form()*.95,top=1.54+form()*1.14,c=cos(a),d=sin(a)
  const foot=V(distance*c,-.075,distance*d)
  feet.push(foot)
  if(i>= (lod===0?9:lod===1?7:4))continue
  const pts=[foot,V(distance*.74*c,.13+form()*.32,distance*.79*d),V(distance*.53*c,.63+top*.27,distance*.51*d),V(.65*c,top,.63*d),V(-.28+.17*c,top+.19,.07+.21*d)]
  // The main arch is thick at the trunk and narrows toward the water.
  tube(tree,pts,[.073,.245],max(3,n-1),lod===2?3:s)
  if(lod===0 && i!==2&&i!==6){
   const b=a+.48*(i%2?1:-1),u=distance*.85
   const branch=V(u*cos(b)+.5*cos(a),-.065,u*sin(b)+.5*sin(a))
   tube(tree,[branch,V(.81*branch.x,.43,.81*branch.z),pts[2].clone()],[.032,.099],4,4)
  }
 }
 const lobes=[
  {p:V(-2.04,4.69,.67),radius:1.55,yaw:.7,h:.67},
  {p:V(1.48,5.02,1.01),radius:1.54,yaw:3.0,h:.68},
  {p:V(.05,5.61,-1.23),radius:1.47,yaw:1.75,h:.72},
  {p:V(-1.22,5.01,-1.42),radius:1.38,yaw:4.7,h:.52},
  {p:V(1.56,4.42,-.75),radius:1.37,yaw:5.7,h:.55}
 ]
 // Bent low leaders are visible between crown lobes à la coastal bonsai.
 for(const [i,l] of lobes.entries()){
  const p=l.p,join=stem[i===1||i===4?2:3]
  const joint=V((join.x+p.x)*.49,(join.y+p.y)*.46, (join.z+p.z)*.46+.38)
  tube(tree,[join,joint,p.clone().add(V(0,-.52,0)),p],[i===2?.35:.26,.07],n,lod===2?3:s)
  if(lod===0)for(let k=0;k<3;k++){
   const a=l.yaw+k*2.43,r=.68+.12*k,node=p.clone().add(V(r*cos(a),.34,r*sin(a)))
   tube(tree,[p.clone().add(V(0,-.38,0)),p.clone().lerp(node,.58).add(V(0,-.15,0)),node],[.073,.019],4,3)
  }
 }
 mesh(tree,barkMat,'red-bark-and-stilt-roots')

 const canopyAll=[],wind=[]
 function leaf(dst,p,a,w,l,slope,ink){
  const d=V(cos(a),0,sin(a)),side=V(-sin(a),0,cos(a))
  const tip=p.clone().addScaledVector(d,l).add(V(0,slope,0))
  const crease=p.clone().addScaledVector(d,l*.47).add(V(0,.085,0))
  const left=crease.clone().addScaledVector(side,w*.46).add(V(0,-.085,0))
  const right=crease.clone().addScaledVector(side,-w*.46).add(V(0,-.10,0))
  if(lod===0){
   vertices(dst,crown[ink],p,crease,left);vertices(dst,crown[min(ink+1,5)],crease,tip,left)
   vertices(dst,crown[max(0,ink-1)],p,right,crease);vertices(dst,crown[ink],crease,right,tip)
   if(ink>2&&random()>.72){
    let vein=p.clone().lerp(crease,.5).add(V(0,.007,0)),r=vein.clone().addScaledVector(side,.014)
    vertices(dst,0xb5cd75,vein,r,crease.clone().lerp(tip,.64).add(V(0,.007,0)))
   }
  }else{
   vertices(dst,crown[ink],p,tip,left);vertices(dst,crown[max(0,ink-1)],p,right,tip)
  }
 }
 function mantle(dst,center,r,h,ink,n=7){
  const rim=[]
  for(let j=0;j<n;j++){
   const a=TAU*j/n+.4,rr=r*(.86+.25*random())
   rim.push(center.clone().add(V(rr*cos(a),.052*sin(j*4),rr*sin(a))))
  }
  const cap=center.clone().add(V(.06,h,.025)),bottom=center.clone().add(V(.01,-h*.67,.03))
  for(let j=0;j<n;j++){
   const a=rim[j],b=rim[(j+1)%n]
   vertices(dst,crown[min(5,ink+(j%3===1?1:0))],cap,a,b)
   vertices(dst,crown[max(0,ink-2)],bottom,b,a)
  }
 }
 for(const [i,l] of lobes.entries()){
  const fresh=lod===0,offset=fresh?V(0,0,0):l.p,host=fresh?new T.Group():model
  if(fresh){
   host.name='RedMangroveCrown'+i;host.position.copy(l.p);model.add(host);wind.push(host)
  }
  const dst=fresh?[]:canopyAll
  if(lod===2){
   for(let j=0;j<3;j++){
    const a=l.yaw+j*2.4,rr=.56+j*.09
    mantle(dst,offset.clone().add(V(rr*cos(a),.08*sin(j*2),rr*sin(a))),l.radius*.56,l.h*.59,j<1?4:3,4)
   }
  }else{
   // Filled compact interior leaves a believable silhouette at a distance;
   // distinct folded blades define the edge, never a sphere of triangles.
   for(let j=0;j<5;j++){
    const a=l.yaw+j*2.4,rr=j?l.radius*.53:0
    mantle(dst,offset.clone().add(V(rr*cos(a),.18+j%3*.081,rr*sin(a))),l.radius*(j?.39:.49),l.h*(j?.50:.65),j%3+2)
   }
   const shoots=fresh?12:8,leaves=fresh?6:5
   for(let j=0;j<shoots;j++){
    const a=j*2.39996323+l.yaw,r=l.radius*(.55+random()*.42),fade=j/shoots
    const base=offset.clone().add(V((r-.48)*cos(a),.45-.53*fade+random()*.22,(r-.48)*sin(a)))
    for(let k=0;k<leaves;k++){
     const side=k%2?-1:1,step=k/leaves
     const p=base.clone().add(V(.51*step*cos(a),.27*sin(PI*step)-.18*step,.51*step*sin(a)))
     const span=.26+random()*.36
     leaf(dst,p,a+side*(.66-.29*step)+random()*.34,span*.65,span,.06-.34*step,2+Math.floor(random()*4))
    }
   }
   if(fresh)for(let j=0;j<3;j++){
    // The thin hanging propagules distinguish Rhizophora even up close.
    const a=j*2.4+l.yaw,r=l.radius*.83,p=V(r*cos(a),.21-random()*.21,r*sin(a))
    tube(dst,[p,p.clone().add(V(.021,-.11,.018)),p.clone().add(V(.059,-.57-random()*.11,.029))],
      [.033,.018],4,3,[0x437846,0x5c934e,0x748f48,0x8ba344,0xb6b452,0xbe8f46])
   }
  }
  if(fresh)mesh(dst,leafMat,'Folded canopy '+i,host)
 }
 if(lod>0)mesh(canopyAll,leafMat,'Folded silhouetted canopy')
 if(wind.length){
  const times=[0,1.4,2.8,4.2,5.6],tracks=[]
  for(const [index,lobe] of wind.entries()){
   const values=[],a=.013+(index%3)*.008
   for(const time of times){
    const t=time/5.6*TAU
    values.push(...new T.Quaternion().setFromEuler(new T.Euler(a*sin(t+index*.8),.007*sin(t+index),a*1.1*cos(t+index*.5))).toArray())
   }
   tracks.push(new T.QuaternionKeyframeTrack(lobe.name+'.quaternion',times,values))
  }
  model.animations=[new T.AnimationClip('Бриз',5.6,tracks)]
 }
 model.userData={...spec,lod,seed,root:'mudline',collision:{type:'cylinder',radius:.49,height:2.4}}
 return model
}
