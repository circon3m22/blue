import * as T from 'three'
import {wildlife} from '../wildlife.js'
import {across,shore} from './shore.js'
import {beachGarden,beachRabbits} from './south-beach-life.js'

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

// Beach-prototype palm: the split profile and crown layers match main.js.
// The two facets and vein are baked with separate colors into one template.
export function drawSouthPalm({world,group,tube,ball,mesh,rnd},h){
 // The legacy model consumed 1 orientation + 2 values for each of 13
 // fronds. Keep the furniture placement stream unchanged.
 for(let i=0;i<27;i++)rnd()
 const variant=randomStream(607+Math.round(h*1000))
 const root=group(world,0,-.17,0),bands=14
 const stem=f=>[f*f*h*.145,h*f,0]
 const radius=f=>.224-.079*f
 for(let i=0;i<bands;i++){
  const a=i/bands,b=(i+1)/bands,f=(a+b)*.5
  const [x,y,z]=stem(f),lean=Math.atan(.29*f)
  const bark=[0xa4593f,0xae6544,0xa65a43,0x9b543d,0xaf6246][i%5]
  tube(root,bark,x,y,z,radius(b),radius(a),h/bands*1.065,10).rotation.z=-lean
  if(i){
   const [rx,ry,rz]=stem(a)
   tube(root,0x854837,rx,ry,rz,radius(a)*1.012,radius(a)*1.044,h*.009,10).rotation.z=-lean
  }
 }
 const crown=group(root,h*.143,h-.09,0)
 const bright=[0x92c95c,0xa8d758,0x80c46b],cool=[0x2e9b69,0x258970,0x337f66]
 const low=[0x1e6e59,0x287a5c,0x1f715c],lit=[0x65b267,0x5ca857,0x569b54]
 for(let j=0;j<13;j++){
  const leaf=group(crown);leaf.rotation.y=j*2.4+(variant()-.5)*.24
  const len=2.03+variant()*.82,up=j<4?1.31:j<9?.52:.03-variant()*.24
  const layer=j<4?0:j<9?1:2,steps=28,width=(.83+variant()*.33)*.49
  function at(i,s){
   const f=i/steps,t=Math.max(0,sin(PI*f))
   const notch=i>3&&i<steps-1&&(i+(s<0?2:0))%4===0
   const wing=s*(notch?.19+.057*((i+j)%3):1)*t**.68
   const bend=.065*sin(PI*f)*sin(j*3.1)
   return [len*f+Math.abs(wing)*.24,up*f+t*.69-f*f*.9-Math.abs(wing)*.243,bend+wing*width]
  }
  function facet(s,tint,rib=false){
   const pts=[],flex=[]
   function tri(...v){
    for(const a of v){pts.push(...a);flex.push(Math.min(1,(a[0]/len)**1.5))}
   }
   for(let i=0;i<steps;i++){
    const a=at(i,0),b=at(i+1,0),c=at(i,s),d=at(i+1,s)
    if(rib){
     a[1]+=.011;b[1]+=.011;c[1]+=.014;d[1]+=.014
    }
    if(s>0){tri(a,b,d);tri(a,d,c)}
    else {tri(a,d,b);tri(a,c,d)}
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
   geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1));geo.computeVertexNormals()
   mesh(leaf,geo,tint,0,0,0)
  }
  facet(-1,(layer===0?lit:low)[j%3])
  facet(1,(layer===0?bright:layer===1?lit:cool)[j%3])
  // A solid vein catches light without a second full blade or a billboard.
  facet(.044,layer===0?0xc0df67:0x84b45b,true)
 }
 for(let i=0;i<5;i++){
  const a=i*2.4
  ball(crown,i%2?0x844838:0x66392f,.176*cos(a),-.19-(i%2)*.07,.197*sin(a),.16,.22,.17)
 }
}

/**
 * Art anchored to the existing southern shoreline, not to an extra island.
 * Keep using resort's original /goat palm/frond + shrub meshes, wind shader,
 * far-tree LOD, and static batches. Low details can never become colliders.
 */
export function southBeachArt({scene,world,template,place,group,blob,rod,obstacles,sites,reserved,trees,plants,tuft,shell,boulder,homes,height,bed}){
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
 const windDetails=beachGarden({world,template,place,isClear,shoreZ,height,detailLimits})
 // Two asymmetric gardens frame the actual beach entry. Keep a clean
 // 4.8 m strip along x1080 and leave room around all retained sun loungers.
 // The existing planted species and winding shore have not moved.
 const small=[...windDetails]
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
 return {update,detailLimits,windDetails}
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
