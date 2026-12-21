/*
 * GOAT | Медный болотный кипарис
 * Original mesh, painted faces, no external textures or source models.
 * Ground plane is Y=0, size is in world metres. LODs change geometry,
 * never the position, rotation, or base proportions of the tree.
 */
export const spec=Object.freeze({
 id:'ember-cypress',
 name:'Медный болотный кипарис',
 description:'Одиночный болотный кипарис: ребристый комель, «колени» у воды, раздельные ярусы хвои и тонкие нити мха.',
 size:[5.6,8.4,5.6],
})

const BOUGHS=[
 // height, azimuth, reach, climb, droop, width.
 [2.78,1.30,1.21,.06,.27,.68],
 [3.19,3.98,1.84,.20,.34,.86],
 [3.57,5.93,2.24,.23,.33,.92],
 [3.97,2.17,2.09,.22,.33,.91],
 [4.42,.03,2.22,.30,.34,.90],
 [4.63,3.38,1.91,.27,.23,.84],
 [5.06,5.21,1.98,.32,.28,.84],
 [5.38,1.37,1.63,.40,.23,.79],
 [5.80,3.77,1.57,.42,.18,.78],
 [6.12,6.12,1.52,.38,.16,.72],
 [6.48,2.33,1.25,.48,.12,.63],
 [6.86,4.84,1.03,.44,.09,.55],
 [7.23,.77,.94,.46,.07,.50],
 [7.62,3.19,.67,.40,.06,.42],
]
const PROFILE=[
 [0,.82],[.28,.65],[.74,.44],[1.30,.345],[2.12,.277],[3.22,.218],
 [4.28,.179],[5.49,.128],[6.68,.083],[7.56,.055],[8.24,.017],[8.32,.004],
]
const V=[
 0x512f45,0x71404e,0x995549,0xbd7254,0xd18d67,0x624652,0x51634f,0x757753,
 0x234d4a,0x216450,0x347a59,0x469057,0x6a9c46,0xa0ae4f,0xc5ac54,
 0x3e5855,0x678368,0x8e9b65,0xacaa72,0x67414a,0x9b6552,
]
const {sin,cos,sqrt,max,min,PI}=Math
const TAU=2*PI
const rndFor=(seed,salt=0)=>{
 let a=((Number(seed)||0)^salt^0x9e3779b9)>>>0
 return ()=>{
  a=(a+0x6d2b79f5)>>>0
  let n=Math.imul(a^(a>>>15),1|a)
  n^=n+Math.imul(n^(n>>>7),61|n)
  return ((n^(n>>>14))>>>0)/4294967296
 }
}
const mix=(a,b,t)=>a+(b-a)*t
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const sub=(a,b)=>add(a,b,-1)
const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n)}
const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const axis=a=>[cos(a),0,sin(a)]
const trim=(v,lo,hi)=>max(lo,min(hi,v))

export function create(T,{lod=0,seed=1}={}){
 lod=max(0,min(2,Math.floor(lod)||0))
 const result=new T.Group()
 result.name=spec.id+'-LOD'+lod
 result.userData={id:spec.id,lod,seed,origin:'Y=0 soil/water line'}
 const main=rndFor(seed,14),paint=V.map(c=>new T.Color(c).toArray())
 const mesh=(name)=>({name,p:[],c:[]})
 const wood=mesh('волнистый ствол и болотные колени')
 const needles=mesh('ярусная ажурная хвоя')
 const moss=mesh('свисающий мох и шишки')
 function face(o,a,b,c,k,other=k,dim=1){
  const n=cr(sub(b,a),sub(c,a))
  if(n[0]**2+n[1]**2+n[2]**2<1e-12)return
  o.p.push(...a,...b,...c)
  for(const [i,t] of [k,k,other].entries()){
   const p=paint[t],s=dim*(i===1?.975:1)
   o.c.push(p[0]*s,p[1]*s,p[2]*s)
  }
 }
 function close(o,points,center,tint){
  for(let i=0;i<points.length;i++)face(o,center,points[i],points[(i+1)%points.length],tint)
 }
 function tube(o,path,n,style){
  const circles=[]
  for(let i=0;i<path.length;i++){
   const [center,r]=path[i]
   const f=norm(sub(path[min(path.length-1,i+1)][0],path[max(0,i-1)][0]))
   const ref=Math.abs(f[1])>.88?[0,0,1]:[0,1,0],u=style.vertical?[1,0,0]:norm(cr(f,ref)),v=style.vertical?[0,0,1]:norm(cr(u,f))
   const ring=[]
   for(let j=0;j<n;j++){
    const a=TAU*j/n+(style.spin??0),rr=r*(style.rib?style.rib(i,j):1)
    const p=add(add(center,u,cos(a)*rr),v,sin(a)*rr)
    p[1]=max(0,p[1]);ring.push(p)
   }
   circles.push(ring)
  }
  for(let i=0;i<circles.length-1;i++)for(let j=0;j<n;j++){
   const k=(j+1)%n,[a,b,c,d]=[circles[i][j],circles[i][k],circles[i+1][j],circles[i+1][k]]
   const col=style.color(i,j)
   face(o,a,c,b,col[0],col[1],col[2]);face(o,b,c,d,col[0],col[1],col[2])
  }
  // With the planted base closed, the mesh also previews cleanly on a turntable.
  if(!style.uncapped){
   close(o,circles[0],path[0][0],style.color(0,0)[0])
   close(o,circles.at(-1),path.at(-1)[0],style.color(path.length-2,0)[0])
  }
 }
 const [bendX,bendZ,az]=[(main()-.15)*.64,(main()-.55)*.76,main()*.56-.28]
 const spine=y=>{
  const f=y/8.32
  return [bendX*f*f+.135*sin(f*PI*1.72),y,bendZ*f*f-.155*sin(f*PI)]
 }
 const trunkIds=[Array.from({length:PROFILE.length},(_,i)=>i),[0,1,2,4,5,7,9,11],[0,2,4,7,9,11]][lod]
 const bark=[[0,1],[1,2],[2,3],[2,3],[3,4],[1,2],[0,1],[0,5],[2,3],[1,2],[0,1]]
 const sides=[11,8,6][lod]
 tube(wood,trunkIds.map(i=>[spine(PROFILE[i][0]),PROFILE[i][1]]),sides,{
  vertical:true,spin:az*.7,uncapped:lod===2,
  rib:(i,j)=>1+(.085+.21*(1-min(1,PROFILE[trunkIds[i]][0]/1.8)))*cos(j*TAU*(sides===11?5:3)/sides)+.07*sin(j*2.7+i*.55),
  color:(i,j)=>{
   const at=PROFILE[trunkIds[i]][0],p=bark[(j*3+i%2)%bark.length]
   if(at<.3&&j%4!==2)return [j%3===0?6:5,7,.80]
   return [...p,.86+.13*(sin(j*3.1+i*.7)*.5+.5)]
  }
 })
 // Short feet flare into the ground. No high prop roots or arching mangrove legs.
 const kneeCount=[9,4,3][lod]
 const kneeRng=rndFor(seed,30)
 for(let i=0;i<9;i++){
  const a=i*TAU/9+kneeRng()*.42-.21+az
  const spread=.87+kneeRng()*.99
  const tall=.32+kneeRng()*.61
  const r=.095+kneeRng()*.063,foot=axis(a)
  if(i>=kneeCount)continue
  let p=[add([0,.045,0],foot,spread-.19),add([0,tall*.34,0],foot,spread),
    add([0,tall*.76,0],foot,spread+.028),add([0,tall,0],foot,spread-.069)]
  let radii=[r*1.45,r,r*.7,r*.24]
  if(lod===2){p=[p[0],p[3]];radii=[radii[0],radii[3]]}
  tube(wood,p.map((v,j)=>[v,radii[j]]),[6,4,4][lod],{
   vertical:true,spin:a,uncapped:lod===2,
   rib:(j,k)=>1+.12*cos(k*TAU/3+i),
   color:(j,k)=>j===0&&k%3===0?[6,7,.84]:[k%3===0?1:2,k%3===0?2:3,.79+.09*sin(a+j*.6+k)]
  })
  if(lod===0&&i!==1){
   const tail=axis(a+.11)
   tube(wood,[[add([0,.09,0],tail,.57),r*.78],[add([0,.085,0],tail,(spread+.57)*.53),r*.66],
     [add([0,.045,0],tail,spread-.06),r*.30]],5,{spin:0,color:(j,k)=>[k%3===0?0:6,k%2?7:2,.93]})
  }
 }
 // Engrave the warm side of the fluted bark with small broken raised seams.
 if(!lod)for(let i=0;i<14;i++){
  const r=rndFor(seed,200+i),a=r()*TAU
  const y=.44+r()*3.26,h=.18+r()*.62
  const baseR=y<1.3?mix(.51,.327,trim((y-.44)/.86,0,1)):mix(.324,.19,trim((y-1.3)/2.8,0,1))
  const glue=(at,offset,dr)=>add(spine(at),axis(a+offset),baseR+dr)
  const A=glue(y,-.057,0),B=glue(y+.028,.056,0),C=glue(y+h,-.007,-.082*h),D=glue(y+h*.58,.011,-.038*h+.019)
  face(wood,A,D,C,1,5);face(wood,A,B,D,4,2)
 }
 function foliage(a,b,w,segments,salt){
  const r=rndFor(seed,salt),delta=sub(b,a),side=norm([-delta[2],0,delta[0]])
  const rings=[]
  const tints=[9,10,11,12,13],idx=(salt>>>1)%4
  const arch=.06+w*.42*(.67+r()*.43),sag=w*.38,lean=(r()-.5)*.24
  for(let i=0;i<=segments;i++){
   const t=i/segments,s=sin(t*PI),serrated=(i%2?.95:.76)*(.86+.24*r())
   const radius=w*max(.007,s**.77*serrated),c=add(lerp(a,b,t),side,lean*s)
   c[1]+=arch*s-sag*t*t
   rings.push([
    add(add(c,side,-radius),[0,-radius*.17,0]),
    add(c,[0,radius*.64+.012,0]),
    add(add(c,side,radius*.94),[0,-radius*.23,0]),
    add(c,[0,-radius*.37-.019,0]),
   ])
  }
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<4;j++){
   const k=(j+1)%4,A=rings[i][j],B=rings[i][k],C=rings[i+1][j],D=rings[i+1][k]
   const tone=j<2?tints[(idx+i%2+j)%5]:8+(idx+j+i)%3
   const tip=j<2?min(14,tone+Number(i>1&&i%3===0)):tone
   const light=.84+.15*r()
   // Triangular, crimped facets; physically thick, not a cut-out card.
   face(needles,A,B,C,tone,tip,light);face(needles,C,B,D,tone,tip,light)
  }
 }
 const keep=lod===0?new Set(BOUGHS.map((_,i)=>i)):lod===1?new Set([1,2,3,4,6,7,9,11,13]):new Set([2,3,5,6,9,13])
 const tips=[]
 for(let i=0;i<BOUGHS.length;i++){
  const [y,plain,len,climb,droop,width]=BOUGHS[i],r=rndFor(seed,400+i)
  const a=plain+az+(r()-.5)*.22,dir=axis(a),side=axis(a+PI/2),reach=len*(.93+.14*r())
  const start=spine(y),middle=add(add(add(start,dir,reach*.53),side,.12*sin(i*1.93)),[0,climb*.65+.16*sin(.4+i*2.39),0])
  const outer=add(add(add(start,dir,reach),side,(r()-.52)*.34),[0,climb-droop*.42,0])
  if(!keep.has(i))continue
  const limbR=.094-(y-2.78)*.009
  if(lod<2)tube(wood,[[start,limbR],[middle,limbR*.58],[outer,max(.012,limbR*.15)]],lod===0?6:5,{
   color:(j,k)=>[k%3===0?1:2,k%2?3:2,.79+(k%4)*.06]
  })
  else if(i===2||i===5||i===9)tube(wood,[[start,limbR*.83],[outer,.015]],4,{uncapped:true,color:(j,k)=>[k%2?2:1,3,.94]})
  const sprays=lod===0?4:lod===1?3:2
  for(let q=0;q<sprays;q++){
   const sideSign=q%2===0?1:-1
   const t=q===0?.31:mix(.38,.84,q/(sprays-1))
   const p=t<.53?lerp(start,middle,t/.53):lerp(middle,outer,(t-.53)/.47)
   const vane=a+sideSign*(q===sprays-1?.16:.70+q*.079)+(r()-.5)*.18
   const l=(reach*(1-t)*.69+.45)*(.84+.19*r())
   const up=.045+r()*.16
   const tip=add(add(p,axis(vane),l),[0,up-droop*.41,0])
   const ww=width*(.23+.085*r())*(q===0?.92:1)
   foliage(p,tip,ww,[4,3,2][lod],500+i*37+q)
   if(lod===0&&(q===1||q===3&&i%3===0)){
    const from=lerp(p,tip,.44),twig=add(add(from,axis(vane+sideSign*.62),width*.43),[0,-.074+r()*.16,0])
    foliage(from,twig,ww*.42,2,1000+i*37+q)
   }
  }
  if(lod===0||lod===1&&i%2===0)foliage(lerp(middle,outer,.24),add(outer,[0,.17,0]),width*.24,[4,3][lod],1400+i)
  if(lod===0&&[2,3,4,6,8,11].includes(i)||lod===1&&[2,4,6].includes(i)){
   const inner=lerp(start,middle,.61)
   const twig=add(add(inner,axis(a+(i%2?.9:-.74)),width*.74),[0,width*.17,0])
   foliage(inner,twig,width*.255,2,1700+i)
  }
  if(i===2||i===3||i===4||i===6||i===7||i===9||i===11)tips.push([middle,outer,a,i])
 }
 const leader=spine(7.83)
 foliage(leader,add(add(leader,axis(2.2+az),.44),[0,.34,0]),.155,lod===0?3:2,2231)
 if(lod<2){
  // Tarnished pale green drapery follows the limbs, not the trunk like roots.
  for(const [from,to,a,i] of tips){
   if(lod===1&&i%2===1)continue
   const r=rndFor(seed,800+i),side=axis(a+PI/2),along=axis(a)
   const strands=[5,3][lod]
   for(let k=0;k<strands;k++){
    const t=.22+k*.105+r()*.12
    const root=add(add(lerp(from,to,t),side,(r()-.48)*.24),[0,-.035,0])
    const length=(.32+r()*.48)*(i<5?1:.69)
    let upper=root
    for(let j=0;j<3;j++){
     const f=(j+1)/3
     const bottom=add(add(add(root,side,sin(k*1.8+f*2.7)*.13*f),along,(r()-.35)*.13*f),[0,-length*f,0])
     const w=(.027+.024*r())*(1-f*.68)
     const left=add(upper,side,-w*1.36),right=add(upper,side,w*1.36),tipL=add(bottom,side,-w),tipR=add(bottom,side,w)
     const ink=15+((k+i+j)%4)
     face(moss,left,tipL,right,ink,min(18,ink+1));face(moss,right,tipL,tipR,ink,16)
     if(!lod&&j!==2){
      const cross=add(bottom,along,w*1.3)
      face(moss,add(upper,along,-w*1.1),cross,add(upper,along,w),16+Number((j+k)%3===0),18)
     }
     upper=bottom
    }
   }
   if(lod===0&&i%2===0){
    const p=add(lerp(from,to,.39),[0,-.08,0])
    tube(moss,[[p,.053],[add(p,[0,-.095,0]),.071],[add(p,[0,-.17,0]),.018]],4,{
     color:(j,i)=>[i%2?20:19,20,.98]
    })
   }
  }
 }
 for(const item of [wood,needles,moss]){
  if(item.p.length===0)continue
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(item.p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(item.c,3))
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
  const m=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  m.name=item.name;m.castShadow=true;m.receiveShadow=true
  result.add(m)
 }
 return result
}
