import * as T from 'three'
import {shore, shoreSlope, across} from './shore.js'

const {PI, sin, cos, hypot, min, max}=Math, TAU=2*PI
const MOTTLE=[
 [0x885f56,0xaa7e67,0xd1a07e,0xe0b798], // iron sandstone
 [0x615057,0x806668,0x9f8275,0xc0a895], // shale, warm not cement gray
 [0x947257,0xb38b67,0xc8a784,0xe3c7a6], // salt-washed sand
]
const OUTLETS=[932,1006,1080,1192,1311,1413,1530]
const dryZ=(x,s)=>shore(x)+s*hypot(1,shoreSlope(x))
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
// The near second-line battleground/enemy pickup area stays open to attacks,
// interaction and the beach path. These margins are not new colliders.
const BATTLE=[
 [1078.2,-22.5],[1082.12,-24.83],[1073,-17.74],[1086,-12.55],[1079,-31.74],
 [1078.77,-22.75],[1077.35,-23.75],[1083.41,-28.47],[1084.5,-29.9]
]
const hazardRadius=2.24
const OPENINGS=[
 // Hand-placed formations have more recognizable silhouettes than uniform noise.
 [1068.8,-19.8,1,.97,.51],[1091.5,-20.4,0,.91,-.28],
 [1070.0,-27.5,2,.81,1.27],[1088.0,-24.3,1,.75,-.56],
 [1065.8,-30.8,0,1.03,-.52],[1101.3,-24.1,2,.92,.75],
 [1049,-29,1,1.15,.88],[1119.2,-24.3,0,1.01,-.4],
 [1099.8,-35.6,0,1.08,-1.7],[1058.7,-41.4,2,.98,.18]
]
const POCKETS=[
 [901,-32],[947,-43],[971,-35],[1023,-38],[1041,-49],[1115,-39],[1151,-33],
 [1173,-43],[1228,-27],[1255,-53],[1293,-46],[1345,-33],[1388,-52],[1437,-44],
 [1478,-34],[1513,-46],[1544,-50],[1580,-42]
]
const POCKET_LAYOUT=[
 [-1.4,.51,.76], [.06,-.55,1], [1.73,.21,.76], [.5,1.23,.56], [-1.45,-1.34,.72],
 [2.83,-1.51,.49],[-3.08,.72,.44],[.12,2.83,.48]
]

export function canPlaceSouthStone(x,z,r,{height,bed=height,sites=[],reserved=[],obstacles=[],canPlace}={},kind='stone'){
 const s=across(x,z)
 if(x<889+r||x>1597-r||z<2355+r||s<-66+r||s> -17-r)return false
 if(Math.abs(x-1080)<3.15+r)return false
 if(OUTLETS.some(k=>Math.abs(x-k-sin((s+21)*.092)*2.6)<(k===1080?3.5:2)+r))return false
 if(BATTLE.some(([a,u])=>hypot(a-x,dryZ(a,u)-z)<hazardRadius+r))return false
 if(sites.some(([a,b])=>hypot(a-x,b-z)<5.2+r))return false
 if(reserved.some(([a,b])=>hypot(a-x,b-z)<2.7+r))return false
 if(obstacles.some(([a,b,rad])=>hypot(a-x,b-z)<rad+.27+r))return false
 if(bed(x,z)<.71||height(x,z)<.74)return false
 if(canPlace&&!canPlace(x,z,r,kind))return false
 return true
}

function foldedRock(palette,seed,w,h,d){
 const rnd=random(seed),pos=[],color=[],ring=[]
 const n=7,shape=Array.from({length:n},(_,i)=>[
  i*TAU/n+(rnd()-.5)*.24,.82+rnd()*.23,.84+rnd()*.31
 ])
 const seams=[{r:.89,y:-.54,x:.0,z:0},{r:1,y:.04,x:.0,z:0},
  {r:.91,y:.42,x:-.08,z:.05},{r:.58,y:.76,x:-.15,z:.07}]
 for(const row of seams)ring.push(shape.map(([a,r,k])=>[
   (row.x+row.r*r*cos(a))*w,
   (row.y+(k-.9)*.69+.14*cos(a+.4))*h,
   (row.z+row.r*r*sin(a))*d
 ]))
 const ink=palette.map(c=>new T.Color(c)),mix=new T.Color()
 function tri(a,b,c,slot){
  pos.push(...a,...b,...c)
  const tint=mix.copy(ink[slot]).lerp(ink[min(slot+1,3)],rnd()*.43).multiplyScalar(.8+ .31*rnd())
  for(let i=0;i<3;i++)color.push(tint.r,tint.g,tint.b)
 }
 for(let k=0;k<ring.length-1;k++)for(let i=0;i<n;i++){
  const j=(i+1)%n,lo=ring[k],hi=ring[k+1]
  tri(lo[i],hi[i],lo[j],k);tri(hi[i],hi[j],lo[j],k)
 }
 const crown=[-.08*w,.83*h,.06*d]
 for(let i=0;i<n;i++)tri(crown,ring[3][(i+1)%n],ring[3][i],3)
 const result=new T.BufferGeometry()
 result.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 result.setAttribute('color',new T.Float32BufferAttribute(color,3))
 result.computeVertexNormals()
 return result
}
function grassGeometry(seed){
 const rnd=random(seed),pos=[],color=[]
 const swatch=[0x8e7051,0xa38862,0xc19d63,0xe0bc77].map(c=>new T.Color(c))
 const tri=(a,b,c,tones)=>{pos.push(...a,...b,...c);for(const n of tones)color.push(...swatch[n].toArray())}
 for(let i=0;i<12;i++){
  const a=i*2.39,c=cos(a),s=sin(a),h=.11+rnd()*.25,r=.07+rnd()*.16,b=.012+rnd()*.015
  const x=(rnd()-.5)*.27,z=(rnd()-.5)*.24
  const foot=[x-b*s,-.035,z+b*c],heel=[x+b*s,-.035,z-b*c]
  const middle=[x+c*r*.36,h*.67,z+s*r*.36]
  const fold=[middle[0]+s*b*.72,h*.52,middle[2]-c*b*.72],tip=[x+c*r,h,z+s*r]
  tri(foot,heel,middle,[0,0,1]);tri(heel,fold,middle,[0,1,2]);tri(middle,fold,tip,[1,2,3])
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 g.computeVertexNormals()
 return g
}

/** Dry, non-blocking second-line props using the resort's existing renderer. */
export function southBeachStones(env){
 const {world,template,place,mesh,height,includeDryGrass=true}=env
 const rnd=random(6144783),detailLimits=new Map(),windDetails=new Set(),positions=[]
 const types=[]
 const make=(fn,limit,horizon)=>{const id=template(fn);detailLimits.set(id,[limit,horizon]);return id}
 for(let k=0;k<3;k++){
  const palette=MOTTLE[k]
  // Tilted low strata; maximum relief .49 m when fully exposed.
  const ledge=make(()=>{
   mesh(world,foldedRock(palette,4239+k*47,.72,.38,.38),0xffffff,-.20,-.009,.025).rotation.y=-.09
   mesh(world,foldedRock(palette,4467+k*41,.32,.24,.31),0xffffff,.48,-.005,-.05).rotation.y=.3
   mesh(world,foldedRock(palette,4517+k*5,.22,.151,.22),0xffffff,.04,-.006,.25).rotation.y=.74
  },54,76)
  // Scattered weathered pieces read as separate silhouettes, with generous sand gaps.
  const scatter=make(()=>{
   const arr=[[-.34,.15,.25,.175,.21],[.23,-.16,.19,.141,.15],[.39,.19,.135,.095,.134],[-.08,-.32,.105,.087,.09]]
   for(const [i,[x,z,w,h,d]] of arr.entries())
    mesh(world,foldedRock(palette,1806+i*187+k*69,w,h,d),0xffffff,x,-.004,z).rotation.y=i*.91
  },36,50)
  types.push({ledge,scatter})
 }
 let grass
 if(includeDryGrass){
  grass=make(()=>mesh(world,grassGeometry(6441),0xffffff,0,0,0),30,43)
  windDetails.add(grass)
 }
 function add(x,s,type,scale,yaw,kind){
  const z=dryZ(x,s),r=scale*(kind==='ledge'?.99:kind==='grass'?.43:.69)
  if(!canPlaceSouthStone(x,z,r,env,kind)||positions.some(p=>hypot(x-p.x,z-p.z)<r+p.r+.16))return false
  const y=height(x,z),edges=[height(x+r*.6,z),height(x-r*.6,z),height(x,z+r*.6),height(x,z-r*.6)]
  const low=Math.min(y,...edges),high=Math.max(y,...edges)
  if(high-low>Math.max(.16,.42*scale)||low<.69)return false
  // Buried underside and sloped seating prevent floating at the dune shoulder.
  const base=y-(y-low)*.47-.018*scale
  place(type,x,z,scale,yaw,base);positions.push({x,z,r,base,y,type,scale,kind})
  return true
 }
 for(const [x,s,k,size,yaw] of OPENINGS){
  add(x,s,types[k].ledge,size,yaw,'ledge')
  for(const [u,v] of [[-1.42,.23],[1.21,.68],[.37,-1.16],[1.85,-.95]]){
   const a=x+u*cos(yaw)-v*sin(yaw),b=s+v*cos(yaw)+u*sin(yaw)
   add(a,b,types[k].scatter,.66+rnd()*.33,yaw+rnd(),'scatter')
   if(grass!==undefined)add(a+.56,b-.68,grass,.72+rnd()*.50,yaw+rnd()*2,'grass')
  }
 }
 for(const [i,[center,back]] of POCKETS.entries()){
  const spin=rnd()*TAU,k=i%3,dx=cos(spin),dz=sin(spin)
  for(const [j,[u,v,m]] of POCKET_LAYOUT.entries()){
   const x=center+1.6*(u*dx-v*dz),s=back+1.22*(v*dx+u*dz)
   const size=m*(.78+rnd()*.36),large=j===1||(j===4&&i%3===0)
   add(x,s,types[k][large?'ledge':'scatter'],size,spin+rnd(),large?'ledge':'scatter')
   if(grass!==undefined&&j%2===0)add(x+.8,s-.65,grass,.64+rnd()*.52,spin+rnd(),'grass')
  }
 }
 return {detailLimits,windDetails,positions}
}
