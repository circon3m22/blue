import * as T from 'three'
import {wildlife} from '../wildlife.js'
import {across,shore} from './shore.js'
import {beachRabbits} from './south-beach-life.js'
import {drawSourceDetail} from './south-beach-vegetation.js'
import {drawSecondLineTree,secondLineTreeKinds} from './south-beach-backtrees.js'

const {sin,cos,hypot,min,max,PI,floor}=Math
const TAU=2*PI
const SWATCH={sand:0xfff3cf,peach:0xffaf8a,star:0xff733e,stone:0x836464,stoneShade:0x574757}
const OUTLETS=[932,1006,1080,1192,1311,1413,1530]
function shoreZ(x,s){
 return shore(x)+s*hypot(1,(shore(x+1)-shore(x-1))*.5)
}
function trailX(x,s){
 // Matches the walk-up from the starting shallows to the red
 // cottage: leave both the old straight walk axis and the bend passable.
 return x+sin((s+21)*.092)*2.6
}
function nearOutlet(x,s,r){
 return OUTLETS.some(k=>Math.abs(x-trailX(k,s))<(k===1080?3.5:2)+r)
   ||Math.abs(x-1080)<3.15+r
}
function randomStream(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

/**
 * Art anchored to the existing southern shoreline, not to an extra island.
 * Keep using resort's original /goat palm/frond + shrub meshes, wind shader,
 * far-tree LOD, and static batches. Low details can never become colliders.
 */
export function southBeachArt({scene,world,template,place,group,blob,box,mesh,rod,obstacles,sites,reserved,trees,plants,tuft,shell,boulder,homes,height,bed}){
 const rnd=randomStream(496),pick=a=>a[floor(rnd()*a.length)],angle=()=>rnd()*TAU
 const detailLimits=new Map()
 const make=(l,fn)=>{const id=template(fn);detailLimits.set(id,[l,l]);return id}
 const position=(id,x,s,size=1,spin=angle(),y)=>place(id,x,shoreZ(x,s),size,spin,y)
 const isClear=(x,s,r)=>{
  const z=shoreZ(x,s)
  return x>884+r&&x<1604-r&&z>2350&&s>-103&&s<39
    &&!nearOutlet(x,s,r)
    &&sites.every(([a,b])=>hypot(a-x,b-z)>4.85+r)
    &&reserved.every(([a,b])=>hypot(a-x,b-z)>2.7+r)
 }
 const planted=[]
 function palm(x,s,idx,size){
  const z=shoreZ(x,s)
  if(!isClear(x,s,1.35)||height(x,z)<.54||planted.some(([a,b])=>hypot(a-x,b-z)<3.15))return
  const i=idx??floor(rnd()*trees.length),scale=size??(.84+rnd()*.56)
  planted.push([x,z]);place(trees[i],x,z,scale,angle())
  obstacles.push([x,z,.44*scale,(5.7+i*.62)*scale])
 }
 // Original beach's staggered ten silhouettes, instead of a straight row.
 // Deliberately keep an open foreground and leave the nearest trunk off-axis.
 const originalPalmLayout=[
  [-12,9],[-8,11],[-3.4,12.5],[5,11.1],[9.2,12],[13,8],
  [-15,14.4],[15.2,15.3],[-10,17],[10.5,17.1]
 ]
 for(const [i,[x,z]] of originalPalmLayout.entries()){
  palm(1080+x*1.35,-52+z*2,[2,0,1,1,0,2,2,2,0,1][i],i%3===0?1.12:.9+.24*rnd())
 }
 // Larger groves separated by breathing spaces. The irregular depths and
 // soft tails make trees occupy a shoreline, not a row across its horizon.
 const grove=[
  [901,-42,13,13],[946,-55,19,17],[982,-35,15,12],[1034,-58,17,19],
  [1113,-41,18,14],[1157,-61,23,21],[1207,-35,18,11],[1254,-52,26,17],
  [1303,-68,19,22],[1365,-39,23,16],[1410,-60,18,21],[1462,-38,26,16],
  [1514,-56,24,17],[1574,-49,19,17],[1592,-68,13,12]
 ]
 for(const [cx,cs,rx,rs] of grove){
  for(let i=0;i<30;i++){
   const a=angle(),r=Math.sqrt(rnd())
   palm(cx+rx*r*cos(a),cs+rs*r*sin(a))
  }
 }
 // Accents extend back to the dunes, not up into another biome.
 for(let i=0;i<115;i++){
  const x=888+rnd()*710,s=-44-53*rnd()
  if(sin(x*.07+s*.14)+rnd()>-.08)palm(x,s,undefined,.8+.52*rnd())
 }
 const understory=[]
 function plant(x,s,id,size){
  const z=shoreZ(x,s)
  if(!isClear(x,s,.72*size)||height(x,z)<.32
     ||planted.some(([a,b])=>hypot(a-x,b-z)<.55*size+.44)
     ||understory.some(([a,b,r])=>hypot(a-x,b-z)<.42*size+r))return
  understory.push([x,z,.34*size]);place(id,x,z,size,angle())
 }
 for(const [cx,cs,rx,rs] of grove){
  for(let j=0;j<7;j++){
   const x=cx+(rnd()-.5)*rx*2,s=cs+(rnd()-.5)*rs*2
   const radius=2.65+rnd()*4.25
   for(let i=0;i<15;i++){
    const a=angle(),r=Math.sqrt(rnd())*radius
    const id=i%5===2?tuft:plants[(j+i%3)%plants.length]
    plant(x+r*cos(a),s+r*sin(a),id,.57+1.01*rnd()**2)
   }
  }
 }
 // Hand-placed grass pockets close enough to read at ground level.
 const framing=[[-20,-21,1],[-13,-18,0],[-8.9,-18.5,2],[-7.5,-25,0],[-11.5,-30,1],
  [7.6,-22,2],[9.1,-19,1],[12.2,-26,0],[15.5,-29,1],[22,-23,2]]
 const clump=[[-1.45,.38,.72],[0,0,1.54],[.98,-.53,.93],[-.5,1.36,.74],[1.77,.9,.65]]
 for(const [x,s,k] of framing)for(const [dx,dz,size] of clump)plant(1080+x+dx,s+dz,plants[k],size)
 // Flecks of the original warm sand, spiral shells and starfish. Merge each
 // hand-shaped patch once, then place sparsely enough to preserve scale.
 const shellFan=make(29,()=>{
  for(let k=-2;k<=2;k++)blob(world,k%2?SWATCH.peach:SWATCH.sand,k*.032,.015,0,.026,.043,.096).rotation.y=k*.22
 })
 const shellPair=make(28,()=>{
  for(const [x,z,r,c] of [[-.27,.16,.069,SWATCH.sand],[.38,-.1,.048,0xf9c17b],[.09,.29,.052,0xf9c17b],[-.44,-.16,.038,SWATCH.sand]]){
   const m=blob(world,c,x,.013,z,r,.026,r*.72);m.rotation.y=angle()
  }
 })
 const pebbles=make(34,()=>{
  for(let k=0;k<8;k++){
   const a=angle(),r=.062+rnd()*.044,d=.16+rnd()*.7
   const m=blob(world,pick([0xffcf85,0xbd7d45,0xf2bc73]),d*cos(a),.02,d*sin(a),r,.022,r*.72)
   m.rotation.y=a
  }
 })
 const driftwood=make(60,()=>{
  const ends=[new T.Vector3(-.69,.06,-.2),new T.Vector3(-.23,.14,-.047),new T.Vector3(.26,.12,.028),new T.Vector3(.77,.054,.18)]
  for(let k=0;k<3;k++){
   rod(world,[0x9d694f,0xae795a,0xd1a173][k],ends[k],ends[k+1],.107-k*.024)
   const top=ends[k].clone().add(new T.Vector3(.027,.068,-.035))
   rod(world,0xd4a97b,top,ends[k+1].clone().add(new T.Vector3(0,.045,-.034)),.019-k*.003)
  }
  rod(world,0x966149,ends[1],new T.Vector3(-.17,.085,-.49),.04)
  rod(world,0xb98564,ends[2],new T.Vector3(.45,.19,.38),.036)
 })
 for(let i=0;i<440;i++){
  const x=888+rnd()*711,s=-1.52-19*rnd()
  if(height(x,shoreZ(x,s))<.035)continue
  const scale=(i%11===0?.85: .58)+.49*rnd()
  position(i%11===0?shell:i%6===0?shellFan:shellPair,x,s,scale)
 }
 for(const k of OUTLETS)for(let i=0;i<46;i++){
  const s=-4-41*rnd(),x=trailX(k,s)+(i%2?1:-1)*((k===1080?3.6:2.4)+rnd()*.85)
  position(pebbles,x,s,.63+.39*rnd())
 }
 for(const [x,s,idx,scale] of [[1072,-4,shell,1.52],[1086,-10,shellFan,1.2],[1069,-7,shellPair,1.4],[1090,-13,shell,1.26],
  [1074,-5,driftwood,1.07],[1096,-9,driftwood,1.33],[1052,-7,driftwood,.85],[1129,-13,driftwood,1.25]]){
  position(idx,x,s,scale)
 }
 for(let i=0;i<31;i++){
  const x=891+rnd()*705,s=-4.5-9*rnd()
  if(isClear(x,s,1.25))position(driftwood,x,s,.66+.89*rnd())
 }
 // Same muted basalt / mauve silhouettes as beach.js. Seven individually
 // bedded stones give the reef a thinning outer edge, no floating blocks.
 const stone=Array.from({length:3},(_,i)=>make(88,()=>{
  const m=blob(world,i%2?SWATCH.stoneShade:SWATCH.stone,0,0,0,1.18,.88+i*.07,.83+i*.11)
  m.rotation.set(i*.61,.4+i*.44,.16+i*.18)
 }))
 const reefs=[[899,10],[921,17],[959,6],[985,20],[1023,10],[1055,18],[1102,19],[1136,10],[1173,18],
  [1211,12],[1242,22],[1281,4],[1328,20],[1370,12],[1400,7],[1446,16],[1488,9],[1547,18],[1590,10]]
 for(const [cx,cs] of reefs){
  const spin=angle()
  for(let j=0;j<7;j++){
   const a=spin+j*2.4,d=j*.62,x=cx+d*cos(a),s=cs+d*sin(a),z=shoreZ(x,s)
   if(!isClear(x,s,1.2))continue
   const scale=(1.34-j*.105)*(.83+.38*rnd()),base=max(-.62,bed?bed(x,z):-.095*s)
   place(stone[j%3],x,z,scale,angle(),base-scale*.19)
   if(j<5)obstacles.push([x,z,scale*.79,scale*1.62])
  }
 }
 for(const [x,s,scale] of [[1058,-17,1.05],[1104,-20,1.12],[1142,-24,.72],[1271,-19,1.21],[1387,-27,.89],[1466,-20,1.12],[1558,-24,1.17]]){
  if(!isClear(x,s,2))continue
  const z=shoreZ(x,s)
  position(boulder,x,s,scale)
  obstacles.push([x,z,scale*1.1,scale*1.54])
 }
 // The original bay's flowers, split-leaf rosettes, sprouts and low
 // cover, generated from source, then batched on the map rather than
 // having each individual petal add a draw call.
 const sourceRng=randomStream(7339)
 // Template is supplied by the resort's production code. A test recording
 // only placements can pass stand-ins: the callbacks are never evaluated.
 const ids={}
 for(const [kind,limit] of [['grass',33],['flowers',27],['sprout',23],['groundcover',34],['bloom',31]]){
  ids[kind]=make(limit,()=>drawSourceDetail(kind,{world,blob,box,mesh,rnd:sourceRng}))
 }
 const sourceDetailIds=new Set(Object.values(ids)),windDetails=sourceDetailIds
 const sourcePlaces=[]
 function detail(x,s,id,size,spin=angle()){
  const z=shoreZ(x,s)
  if(!isClear(x,s,.52*size)||height(x,z)<.62
      ||obstacles.some(([a,b,r])=>hypot(a-x,b-z)<r+.28)
      ||sourcePlaces.some(([a,b])=>hypot(a-x,b-z)<.31))return
  sourcePlaces.push([x,z]);place(id,x,z,size,spin)
 }
 // A stronger, irregular second line behind the sun loungers. Rooted native
 // trees carry the shape; groups of rosettes, hibiscus and flowering grass
 // fill their transitions with clear sand gaps maintained at every outlet.
 const bankRng=randomStream(49601)
 const banks=[]
 for(let j=0;j<33;j++){
  const x=902+21.4*j+(bankRng()-.5)*8,s=-24-13*bankRng()-3*sin(x*.053)
  banks.push([x,s,3.8+3.1*bankRng(),2.45+2.55*bankRng()])
 }
 banks.push([1072,-23.9,5.1,3.7],[1087.25,-23.8,5.2,3.8],[1071.25,-29.4,6.1,5],[1092.3,-29.6,5.3,4.6])
 for(const [cx,cs,rx,rs] of banks){
  for(let i=0;i<4;i++){
   const a=bankRng()*TAU,r=Math.sqrt(bankRng())
   palm(cx+rx*r*cos(a),cs-2+rs*r*sin(a),undefined,.86+.22*bankRng())
  }
  for(let i=0;i<14;i++){
   const a=bankRng()*TAU,r=Math.sqrt(bankRng())
   plant(cx+rx*r*cos(a),cs+rs*r*sin(a),plants[i%3],.65+.42*bankRng())
  }
  for(let i=0;i<19;i++){
   const a=bankRng()*TAU,d=Math.sqrt(bankRng()),x=cx+rx*d*cos(a),s=cs+rs*d*sin(a)
   const kind=['grass','grass','grass','bloom','groundcover','flowers','sprout'][i%7]
   const scale=(kind==='grass'?.43:.82)+bankRng()*(kind==='grass'?.46:.28)
   detail(x,s,ids[kind],scale)
  }
 }
 const small=[ids.bloom,ids.flowers,ids.grass]
 const entryBeds=[
  [1074.95,-18.95,plants[1],1.29,-1.47],[1075.68,-20.47,plants[0],.83,1.8],
  [1073.91,-20.21,small[1],1.29,-.6],[1075.73,-17.76,small[1],1.16,.85],
  [1076.36,-18.62,small[0],.79,-.75],[1074.55,-21.52,small[2],.91,1.01],
  [1085.28,-21.85,plants[0],1.31,1.2],[1086.03,-20.75,plants[2],.89,-1.35],
  [1084.17,-21.18,small[0],1.17,.23],[1084.89,-19.7,small[2],1.13,1.91],
  [1085.48,-18.56,small[1],1.29,-.64],[1086.3,-22.37,small[0],1.01,.71],
  [1083.88,-22.34,small[1],.82,.33]
 ]
 for(const [x,s,id,size,spin] of entryBeds){
  const z=shoreZ(x,s),pad=.79*size
  if(height(x,z)<.69||Math.abs(x-1080)<2.4+pad
   ||sites.some(([a,b])=>hypot(a-x,b-z)<4.85+pad)
   ||reserved.some(([a,b])=>hypot(a-x,b-z)<2.8+pad)
   ||obstacles.some(([a,b,r])=>hypot(a-x,b-z)<r+pad))continue
  place(id,x,z,size,spin)
 }
 for(const [x,s,i,size,spin] of [[1071.8,-22.1,1,.96,2.1],[1086.5,-23.25,2,.94,-.77]]){
  const z=shoreZ(x,s)
  if(!isClear(x,s,1.12)||height(x,z)<.65||planted.some(([a,b])=>hypot(a-x,b-z)<3.05))continue
  place(trees[i],x,z,size,spin)
  obstacles.push([x,z,.44*size,(5.7+i*.62)*size])
 }
 // The original fixed camera sees these plants in its upper third.
 // The open strip stays straight toward the water; no low one collides.
 const outlookPalms=[[1076.42,-17.35,0,.91,-.77],[1084.28,-19.58,1,.93,1.84]]
 for(const [x,s,i,size,spin] of outlookPalms){
  const z=shoreZ(x,s),r=.44*size
  if(height(x,z)<.69||Math.abs(x-1080)<3.15+r
    ||sites.some(([a,b])=>hypot(a-x,b-z)<5.4)
    ||reserved.some(([a,b])=>hypot(a-x,b-z)<2.75)
    ||obstacles.some(([a,b,r0])=>hypot(a-x,b-z)<r0+r+.42)
    ||planted.some(([a,b])=>hypot(a-x,b-z)<2.45))continue
  place(trees[i],x,z,size,spin)
  obstacles.push([x,z,r,(5.7+i*.62)*size]);planted.push([x,z])
 }
 const outlookBeds=[
  // One rosette bed just beyond the left lounger and another tucked
  // beneath the right palm, with flowers visible between long shadows.
  [1076.56,-18.68,plants[0],.93,2.1],[1075.85,-17.36,plants[1],1.01,1.77],
  [1076.47,-16.18,ids.grass,.83,-.4],[1075.94,-16.69,ids.bloom,1.18,.4],
  [1077.04,-18.05,ids.flowers,1.12,-.7],[1076.76,-19.65,ids.grass,.81,-1.23],
  [1075.49,-18.04,ids.groundcover,1.18,1.0],[1074.92,-18.12,ids.grass,.84,2.05],
  [1083.57,-20.44,plants[1],1.19,-1.02],[1084.56,-20.51,plants[0],1.04,.66],
  [1084.13,-18.58,ids.grass,.89,.73],[1083.22,-19.75,ids.flowers,1.10,1.35],
  [1084.62,-18.81,ids.bloom,1.15,-3.04],[1085.02,-20.69,ids.grass,.76,1.54],
  [1083.93,-21.65,ids.bloom,.88,2.36]
 ]
 for(const [x,s,id,size,spin] of outlookBeds){
  const z=shoreZ(x,s),pad=(id>=3&&id<=5?.64:.23)*size
  if(height(x,z)<.62||Math.abs(x-1080)<2.4+pad
    ||sites.some(([a,b])=>hypot(a-x,b-z)<4.8+pad)
    ||reserved.some(([a,b])=>hypot(a-x,b-z)<2.2+pad)
    ||obstacles.some(([a,b,r])=>hypot(a-x,b-z)<r+.13+pad))continue
  place(id,x,z,size,spin)
 }
 // The second line sits behind the open sand. Bridge gaps between the
 // established groves with uneven, two-depth meadows of the native rosette.
 // Do this last with its own seed: beach entry, props and old plantings stay put.
 const vergeRng=randomStream(522601)
 // The collection glade stays readable at player height, including the two
 // east-side suns near the path and the deep approach to the red cottage.
 const glade=[[1077.35,-23.75],[1083.41,-28.47],[1084.5,-29.9],[1079,-31.74]]
 const gladeClear=(x,z,r)=>glade.every(([a,s])=>hypot(a-x,shoreZ(a,s)-z)>r)
 const dry=(x,s,r)=>s>=-41.8&&s<=-24.8&&isClear(x,s,r)&&height(x,shoreZ(x,s))>.78
 const coves=[
  // Tall leaves gather in the lee of each grove; lower spears show in
  // the foreground before the trees, rather than underneath shrub meshes.
  [1067.9,-27.5,4.2,2.1,16],[1072.55,-31.5,3.55,3.8,24],
  [1069.4,-37.4,6.2,3.55,25],[1074.85,-36.6,1.8,3.0,12],
  [1088.3,-26.65,3.2,2.0,18],[1087.3,-33.5,2.7,3.25,18],
  [1090.9,-36.3,4.4,4.05,23],[1100.1,-34.25,4.7,3.75,16]
 ]
 const newPalms=[
  [1064.15,-29.0,2,.97],[1066.8,-39.62,0,1.09],[1072.9,-35.4,1,1.02],
  [1074.45,-39.28,2,.94],[1086.55,-36.56,0,.96],[1088.45,-40.64,1,.97],
  [1094.5,-33.56,2,1.05],[1099.77,-37.1,0,1.01]
 ]
 for(let j=1;j<33;j++){
  const [a]=banks[j-1],[b]=banks[j],gap=b-a
  if(gap<15||a>1048&&a<1110)continue
  const x=a+gap*(.38+.24*vergeRng()),s=-28.6-5.3*vergeRng()
  coves.push([x,s,3.8+1.9*vergeRng(),2.3+vergeRng(),12+j%4])
  if(j%4!==2)coves.push([x+2.7*(j%2?1:-1),s-5.3,2.9+1.9*vergeRng(),2.6,7+j%5])
  newPalms.push([x+2.4*(j%2?-1:1),s-5.1,j%3,.88+.31*vergeRng()])
  if(j%3!==1)newPalms.push([x-3.1*(j%2?-1:1),s-8,(j+1)%3,.83+.27*vergeRng()])
 }
 for(const [x,s,i,size] of newPalms){
  const z=shoreZ(x,s),r=.44*size
  if(!dry(x,s,1.35)||!gladeClear(x,z,3.5*size)
    ||obstacles.some(([a,b,r0])=>hypot(a-x,b-z)<r0+r+.78)
    ||planted.some(([a,b])=>hypot(a-x,b-z)<3.4))continue
  place(trees[i],x,z,size,vergeRng()*TAU)
  obstacles.push([x,z,r,(5.7+i*.62)*size]);planted.push([x,z])
 }
 const verge=[]
 for(const [cx,cs,rx,rs,n] of coves){
  const turn=vergeRng()*TAU
  for(let j=0;j<n;j++){
   const a=turn+j*2.39996+(vergeRng()-.5)*.37,d=Math.sqrt((j+.45)/n)
   const x=cx+rx*d*cos(a),s=cs+rs*d*sin(a)+(x-cx)*.19
   const z=shoreZ(x,s),grass=j%11!==5&&j%11!==9
   const size=grass?.68+.44*(1-d)+.43*vergeRng():.68+.37*vergeRng()
   if(!dry(x,s,.52*size)||!gladeClear(x,z,1.48+.38*size)
     ||obstacles.some(([a,b,r])=>hypot(a-x,b-z)<r+.4*size)
     ||understory.some(([a,b,r])=>hypot(a-x,b-z)<r+.31*size)
     ||sourcePlaces.some(([a,b])=>hypot(a-x,b-z)<.45+.13*size)
     ||verge.some(([a,b,r])=>hypot(a-x,b-z)<r+.27*size))continue
   verge.push([x,z,.34*size])
   place(grass?ids.grass:j%2?ids.flowers:ids.bloom,x,z,size,vergeRng()*TAU)
  }
 }
 // The original palms still lead the view. Deeper, irregular groves
 // add two different broadleaf silhouettes to the back of the same strip.
 const treeLods=new Map()
 const treesByKind=secondLineTreeKinds.map(kind=>{
  const id=template(()=>drawSecondLineTree(kind,{world,mesh}))
  treeLods.set(id,template(()=>drawSecondLineTree(kind,{world,mesh},1)))
  detailLimits.set(id,[48,285]);return id
 })
 const canopyRng=randomStream(771906)
 const backwoods=[
  [1061.7,-38.9,1,1.08],[1072.0,-36.85,0,1.03],[1071.65,-42.5,1,.91],
  [1085.8,-42.9,1,1.03],[1087.36,-33.13,0,.92],[1100.18,-33.1,0,1.02],[1108.28,-43.1,1,1.01]
 ]
 for(let j=0;j<33;j++){
  const [cx,cs]=banks[j]
  if(cx>1048&&cx<1115)continue
  const side=j%2?1:-1
  const x=cx+side*(4.2+4.1*canopyRng()),s=-35.6-canopyRng()*6.6
  backwoods.push([x,s,j%2,.88+.25*canopyRng()])
  if(j%4!==1)backwoods.push([x-side*(5.2+5.0*canopyRng()),s+(cs<-32?3.7:-4.7),(j+1)%2,.86+.22*canopyRng()])
 }
 const broadleaf=[]
 for(const [x,s,kind,size] of backwoods){
  const z=shoreZ(x,s),r=(kind===0?.45:.49)*size
  if(s< -44||s> -33||!isClear(x,s,1.35)||height(x,z)<.97||!gladeClear(x,z,3.8*size)
    ||obstacles.some(([a,b,r0])=>hypot(a-x,b-z)<r0+r+.9)
    ||planted.some(([a,b])=>hypot(a-x,b-z)<3.15)
    ||broadleaf.some(([a,b])=>hypot(a-x,b-z)<4.35))continue
  place(treesByKind[kind],x,z,size,canopyRng()*TAU)
  obstacles.push([x,z,r,(kind===0?6.31:4.17)*size]);broadleaf.push([x,z])
 }
 // A dry pocket around the beach entry. Start left/right of the path, with
 // dispersed burrows. Native rabbits are rendered with the map's own floor
 // and bounded hop routing; the source island and its wildlife are untouched.
 const rabbitGroup=new T.Group();rabbitGroup.name='south-beach-rabbits';scene.add(rabbitGroup)
 const burrows=[[1076.5,-21.5,4.0],[1084.5,-22.3,4.5],
  [1074.6,-29.4,4.4],[1090.9,-28.25,4.3],[1062.4,-24.3,4.7],[1107.6,-30.51,4.1]]
 const rabbitSafe=(x,z)=>{
  if(Math.abs(x-1080)<1.9||across(x,z)>-11||across(x,z)<-39||height(x,z)<.71||homes.near(x,z,.56))return false
  return obstacles.every(([a,b,r])=>(x-a)**2+(z-b)**2>(r+.38)**2)
 }
 const rabbits=beachRabbits({scene:rabbitGroup,land:height,safe:rabbitSafe,
  homes:burrows.map(([x,s,radius])=>[x,shoreZ(x,s),radius])})
 // Reuse the original birds and butterflies with their source animation.
 const habitatX=1085,habitatZ=shoreZ(habitatX,-29)
 const life=new T.Group();life.name='south-beach-habitat';life.position.set(habitatX,0,habitatZ);life.visible=false
 scene.add(life)
 const localPlayer=new T.Vector3()
 const fauna=wildlife({scene:life,
  obstacles:obstacles.filter(([x,z])=>hypot(x-habitatX,z-habitatZ)<39)
    .map(([x,z,r,h])=>[x-habitatX,z-habitatZ,r,h]),
  homes:{near:(x,z,r)=>homes.near(x+habitatX,z+habitatZ,r)},
  height:(x,z)=>{
   const a=x+habitatX,b=z+habitatZ
   return across(a,b)<-5&&hypot(x,z)<19?height(a,b):-1.4
  }
 })
 // Only the rabbits owned by this map-local copy are replaced.
 for(const a of fauna.rabbits)a.hp=0
 function update(pos,dt,t,p){
  rabbits.update(pos,dt,t,p)
  life.visible=hypot(pos.x-habitatX,pos.z-habitatZ,pos.y)<34
  if(!life.visible)return
  fauna.tick(dt,t,localPlayer.set(p.x-habitatX,p.y,p.z-habitatZ))
 }
 return {update,detailLimits,windDetails,sourceDetailIds,treeLods,plantKinds:new Map(Object.entries(ids).map(([k,id])=>[id,k==='flowers'?'flower':'grass'])),
  fauna:{rabbits:rabbits.rabbits,tick(){/* drawn once in update() */},
   reset(){rabbits.reset();fauna.reset();for(const a of fauna.rabbits)a.hp=0},
   frighten(p,radius){rabbits.frighten(p,radius);fauna.frighten(localPlayer.set(p.x-habitatX,p.y,p.z-habitatZ),radius)}
  }}
}

// For the existing terrain material, after the base sand blend. Same
// coast-relative frame as the prop placements; no material/texture request.
export const southBeachSurfaceDetail=`
vec3 southBeachDryDetail(vec3 base, vec3 point, float px) {
  if(point.x <= 860. || point.x >= 1635. || point.z <= 2350. || point.y <= 0.) return base;
  float u=point.x-1200.;
  float line=2542.+.00119*u*u+.0000000035*u*u*u*u+4.4*sin(u*.046)+1.2*sin(u*.15)+max(u,0.)*.057;
  float deriv=.00238*u+.000000014*u*u*u+.2024*cos(u*.046)+.18*cos(u*.15)+(u>0.?.057:0.);
  float s=(point.z-line)*inversesqrt(1.+deriv*deriv);
  float mask=smoothstep(860.,895.,point.x)*(1.-smoothstep(1600.,1635.,point.x))
    *smoothstep(-52.,-30.,s)*(1.-smoothstep(-12.,-5.,s));
  vec2 p=vec2(point.x,s);
  float footprint=1.-smoothstep(.19,.62,px);
  float clean=1.-smoothstep(1.15,2.4,point.y);
  float warp=grain(p*vec2(.04,.18))*.94+grain(p*.43)*.13;
  float stripe=sin(s*8.15+point.x*.33+warp*3.);
  // Island brushwork: broad ochre grain and wind-formed tiny scallops.
  float swell=grain(p*vec2(.5,.31));
  float flecks=grain(floor(p*16.)*.68+vec2(11.,7.));
  float coarse=.095*swell+.054*stripe*footprint+.15*flecks*footprint;
  vec3 sand=base*(1.+coarse*clean);
  sand+=vec3(.039,.016,-.024)*smoothstep(.12,.44,swell)*clean;
  return mix(base,sand,mask);
}
`
