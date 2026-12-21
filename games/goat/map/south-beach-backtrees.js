import * as T from 'three'

const {sin,cos,hypot,PI}=Math,TAU=2*PI,V=T.Vector3
export const secondLineTreeKinds=Object.freeze(['almond','sea-hibiscus'])
const bark={
 almond:[0x70413a,0x985442,0x9b624b,0xbe7850,0x8a523e],
 'sea-hibiscus':[0x583a3e,0x764842,0x945a45,0xa96a49,0x805047]
}
const ink={
 almond:[[0x237a55,0x4ca85d,0x8dc96e],[0x2d8861,0x55b475,0x9fd27a],[0x3c8e50,0x78b952,0xb7d77c],[0x9d7042,0xd19355,0xe3b863]],
 'sea-hibiscus':[[0x176c57,0x228d65,0x62b76b],[0x216d52,0x388f5a,0x72b968],[0x2a855b,0x4da86b,0x9ace74],[0x8c8540,0xb6ab4e,0xcac060]]
}
const pt=(x,y,z)=>new V(x,y,z)
const radial=(a,r,y)=>pt(r*cos(a),y,r*sin(a))
const plus=(p,a,r,y)=>p.clone().add(radial(a,r,y))
const stretch=(p,q,t)=>p.clone().lerp(q,t)
function stream(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}

// Draw around visible woody skeletons. Leaves are folded blades with colored
// faces, not a canopy sphere, sprite or image. Both LODs share the same limbs.
export function drawSecondLineTree(kind,{world,mesh},lod=0){
 if(!secondLineTreeKinds.includes(kind))throw new Error('Unknown dry-shore tree: '+kind)
 const almond=kind==='almond',rnd=stream(almond?742911:844713),far=lod>0
 const positions=[],colors=[],flex=[],palette=new Map()
 function tri(a,b,c,hex,sway=0){
  if(!palette.has(hex))palette.set(hex,new T.Color(hex))
  const col=palette.get(hex)
  for(const [i,p] of [a,b,c].entries()){
   positions.push(p.x,p.y,p.z);colors.push(col.r,col.g,col.b)
   flex.push(typeof sway==='number'?sway:sway[i])
  }
 }
 function wood(points,radii,phase=0,sides=far?5:8){
  const rings=points.map((p,i)=>{
   const n=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
   const u=pt(0,1,0).cross(n)
   if(u.lengthSq()<.012)u.set(1,0,0).cross(n)
   u.normalize();const v=n.clone().cross(u)
   return Array.from({length:sides},(_,j)=>{
    const a=TAU*j/sides,k=radii[i]*(1+.12*sin(j*2.7+phase))
    return p.clone().addScaledVector(u,k*cos(a)).addScaledVector(v,k*sin(a))
   })
  })
  for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
   const k=(j+1)%sides,c=bark[kind][(j+phase+(i===1?0:1))%5]
   const [a,b,c0,d]=[rings[i-1][j],rings[i-1][k],rings[i][j],rings[i][k]]
   tri(a,c0,b,c);tri(b,c0,d,c)
  }
  for(let j=0;j<sides;j++)tri(points.at(-1),rings.at(-1)[j],rings.at(-1)[(j+1)%sides],bark[kind][1])
 }
 function leaf(p,a,len,w,rise,tone,bend){
  const sw=.38+.25*rnd(),palette=ink[kind][tone],mid=[],edgeL=[],edgeR=[]
  const ts=far?[0,.45,1]:[0,.23,.65,1]
  for(let j=0;j<ts.length;j++){
   const t=ts[j],f=sin(PI*t),hw=t===0||t===1?0:w*(almond?f**.80*(.63+.59*t):f**.70*(1.22-.48*t))
   const curve=rise*t+len*.22*f+bend*t*t
   const ridge=plus(p,a,len*t,curve)
   const l=plus(ridge,a+PI*.5,hw,-hw*.27),r=plus(ridge,a-PI*.5,hw,-hw*.43)
   if(!almond&&j===1){l.add(radial(a,-len*.085,0));r.add(radial(a,-len*.085,0))}
   mid.push(ridge);edgeL.push(l);edgeR.push(r)
  }
  for(let i=1;i<ts.length;i++){
   const a0=mid[i-1],b=mid[i],c=edgeL[i-1],d=edgeL[i],e=edgeR[i-1],f=edgeR[i]
   // The petiole is rooted; use the same per-vertex flex on both faces.
   const u=sw*ts[i-1]**1.4,v=sw*ts[i]**1.4
   if(i>1){tri(a0,c,b,palette[1],[u,u,v]);tri(a0,b,e,palette[0],[u,v,u])}
   if(i<ts.length-1){tri(b,c,d,palette[i===2?2:1],[v,u,v]);tri(e,b,f,palette[i===2?0:1],[u,v,v])}
  }
  if(!far&&len>.67){
   const m=mid[2].clone().add(pt(0,.009,0))
   const first=mid[1].clone().add(pt(0,.009,0)),last=mid[3].clone().lerp(m,.18).add(pt(0,.009,0))
   const v1=plus(m,a+PI*.5,.014,0),v2=plus(m,a-PI*.5,.014,0)
   const q=sw*ts[2]**1.4
   tri(first,v1,v2,palette[2],[sw*ts[1]**1.4,q,q]);tri(last,v2,v1,palette[2],[sw*.84,q,q])
  }
 }
 function bouquet(p,a,i){
  // Five curved petals, a darker throat and a small sunlit stamen.
  const core=plus(p,a,.12,-.07),pedicel=stretch(p,core,.52),shades=[0xe99d43,0xffcb58,0xffd77d,0xf6a744,0xffc64a]
  wood([p,pedicel,core],[.023,.014,.009],i%5,4)
  for(let k=0;k<5;k++){
   const q=k*TAU/5+a,tip=plus(core,q,.19,.075),m=plus(core,q,.106,.019)
   const l=plus(m,q+PI*.5,.078,.018),r=plus(m,q-PI*.5,.078,.026)
   tri(core,l,m,0xae5145,[0,.38,.31]);tri(core,m,r,0xe08345,[0,.31,.38])
   tri(m,l,tip,shades[(k+i)%5],[.31,.38,.68]);tri(m,tip,r,shades[(k+i+1)%5],[.31,.68,.38])
  }
  const cap=plus(core,a,.048,.092)
  tri(core,plus(core,a+PI*.5,.02,.02),cap,0xf4bf50,[0,.08,.28])
  tri(core,cap,plus(core,a-PI*.5,.02,.02),0xffe491,[0,.28,.08])
 }
 function rootFlare(count,r0,y0,lean){
  for(let j=0;j<count;j++){
   const a=j*TAU/count+lean+.17*sin(j*2.2),r=r0*(.79+.27*sin(j*4.8+.6))
   wood([radial(a,.17,y0),radial(a,r*.43,.21),radial(a+.11,r*.76,.062),radial(a+.21,r,-.12)],
     [.18,.126,.069,.023],j%5,far?4:6)
  }
 }
 function crownBranch(bend,tip,a,idx,depth,style){
  const sideCount=far?3:4
  for(let k=0;k<sideCount;k++){
   const seed=(idx+1)*179+k*557+depth*207,leafRng=stream(seed)
   const r=.21+k*(.74/Math.max(1,sideCount-1)),at=stretch(bend,tip,r)
   const heading=a+(k%2?1:-1)*(.46+.63*leafRng()),sprig=plus(at,heading,.39+.33*leafRng(),.13+.23*leafRng())
   const joint=stretch(at,sprig,.51).add(pt(0,.04,0))
   if(!far)wood([at,joint,sprig],[.055,.031,.011],(idx+k)%5,4)
   const n=far?4:5
   for(let j=0;j<n;j++){
    const f=j/Math.max(n-1,1),base=stretch(joint,sprig,f*.91)
    const facing=heading+(j%2?1:-1)*(.62+.57*leafRng())+f*.23
    const length=(style ? .51 : .58)+.38*leafRng()-.09*depth
    const tone=leafRng()>.94?3:(Math.floor(leafRng()*3)+(idx%2===0?0:1))%3
    leaf(base,facing,length,length*(style ? .39 : .30),.22+.21*leafRng(),tone,-.09-.12*leafRng())
   }
   if(style&&!(idx%3)&&k===1&&!far)bouquet(sprig,a,idx)
  }
  // Upward leaves break the lip of each folded skirt and are visible
  // from the original high camera, rather than only from the ground.
  for(let j=0;j<(far?3:6);j++){
   const base=stretch(bend,tip,.44+j*(far?.18:.104)).add(pt(0,.03,0))
   const len=.51+.29*rnd()
   leaf(base,a+j*2.4,len,len*(style ? .41 : .29),.23+.40*rnd(),j%3,-.08)
  }
 }
 if(almond){
  // Terminalia catappa: widely separated horizontal tiers, lighter new
  // growth at the crown, flaring roots and a clear trunk under the shade.
  const trunk=[pt(0,-.17,0),pt(.05,.46,-.02),pt(-.06,1.30,.03),pt(.05,2.38,.02),pt(.23,3.54,.15),pt(.19,4.57,.23),pt(.33,5.51,.21)]
  wood(trunk,[.36,.32,.28,.218,.153,.092,.032]);rootFlare(far?4:7,1.11,.48,.21)
  const layers=[[2.30,2.12,5,.14],[3.32,1.93,5,.73],[4.30,1.51,4,1.04],[5.00,1.03,3,.46]]
  for(const [depth,[y,r,n,start]] of layers.entries())for(let j=0;j<n;j++){
   if(far&&depth<2&&j===n-1)continue
   const a=start+j*TAU/n,z=.08+depth*.05,b0=pt(.045+depth*.07,y+(j%3-1)*.09,z)
   const distance=r*(.86+.21*sin(j*5.2+depth)),shoulder=plus(b0,a,.36,.19)
   const bend=plus(b0,a+.12*sin(j),distance*.54,.47+depth*.026)
   const tip=plus(b0,a+.14*cos(j*2),distance,.29+.23*sin(j*2.3)+depth*.052)
   wood([b0,shoulder,bend,tip],[.143-depth*.019,.112-depth*.012,.065,.016],(j+depth)%5)
   crownBranch(bend,tip,a,j+depth*8,depth*.34,false)
  }
 }else{
  // Sea hibiscus: asymmetrical low crown over a trio of spreading stems.
  // The heart leaves stand in different planes; blooms sit on exposed tips.
  wood([pt(0,-.17,0),pt(-.06,.53,.04),pt(-.12,1.1,.07)],[.31,.27,.15],1)
  rootFlare(far?4:6,.96,.48,-.35)
  const stems=[[.25,2.9,1.16],[-1.85,3.63,.88],[2.67,3.21,1.34]]
  for(const [i,[head,h,out]] of stems.entries()){
   const foot=radial(head,.12,.17),elbow=radial(head-.18,out*.55,1.39)
   const crown=radial(head+.21,out*.87,h*.74),tip=radial(head+.18,out,h)
   wood([foot,elbow,crown,tip],[.231,.192,.117,.031],i+1)
   for(let j=0;j<(far?3:4);j++){
    const a=head+(j-1.42)*.78+.18*sin(i+j),a0=stretch(elbow,crown,.57+j*.10)
    const bend=plus(a0,a,.42+j*.06,.53+.11*sin(j*2))
    const leafTip=plus(crown,a,.82+.37*sin(j*1.6+i)+j*.16,.23+(j%2)*.38)
    const rib=stretch(bend,leafTip,.61).add(pt(0,.12,0))
    wood([a0,bend,rib,leafTip],[.111,.079,.055,.017],(i+j+2)%5)
    crownBranch(bend,leafTip,a,j+i*4,i*.18,true)
   }
   crownBranch(crown,tip,head+.35,i*5+2,1,true)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
 geo.computeVertexNormals();geo.computeBoundingBox()
 return mesh(world,geo,0xffffff,0,0,0)
}
