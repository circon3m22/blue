import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {cottages} from '../cottages.js'
import {crab} from '../crabs.js'
import {shore} from './shore.js'
import {ground} from './terrain.js'
// Model builders from GOAT main.js, beach.js and shrubs.js, adapted for
// instanced placement along the bay instead of a fixed miniature island.
const {sin,cos,PI,abs,sqrt,hypot,max,min}=Math, tau=2*PI,V=T.Vector3
let seed=557
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)]
function group(p,x=0,y=0,z=0){
 const g=new T.Group();p.add(g);g.position.set(x,y,z);return g
}
function foliage(kind,rand){
 const points=[],colors=[],flex=[]
 const palettes=[
   [0x104e49,0x166a52,0x278957,0x54ab50,0x9aca57,0xc0df67],
   [0x123e4b,0x145553,0x197960,0x2a9879,0x63bd64,0xa9d957],
   [0x26433f,0x396134,0x51923c,0x88af39,0xb7d551,0xe1ec77]
 ]
 const paint=palettes[kind]
 function tri(a,b,c,ink){
   const color=new T.Color(ink)
   for(const v of [a,b,c]){
     points.push(...v);colors.push(color.r,color.g,color.b);flex.push(.34*v[1]**2)
   }
 }
 if(kind===1){
   // Broad-leaved hibiscus with multiple crowns and outward-facing leaves.
   for(let j=0;j<7;j++){
     const a=j*2.4,r=j?.5:0,cx=r*sin(a),cz=r*cos(a),cy=j?.42+.14*rand():.74
     for(let k=0;k<32;k++){
       const v=k*2.4+j,t=k/32,l=.33*Math.sqrt(1-t*t)
       const x=cx+sin(v)*l,z=cz+cos(v)*l,y=cy+t*.34
       const base=[cx,cy-.29,cz],tip=[x+sin(v)*.148,y-.072,z+cos(v)*.148]
       const middle=[x,y+.035,z],tone=min(4,Math.floor(t*3+rand()+(j?0:1)))
       for(const s of [-1,1]){
         const edge=[x+s*.117*cos(v)-.042*sin(v),y-.058,z-s*.117*sin(v)-.042*cos(v)]
         tri(base,middle,edge,paint[tone]);tri(middle,tip,edge,paint[tone+(s>0?1:0)])
       }
     }
   }
 }else for(let tier=0;tier<4;tier++){
   const n=19-3*tier
   for(let j=0;j<n;j++){
     const a=tau*j/n+rand()*.36+tier*.97,l=.91-.14*tier+rand()*.24
     const h=.14+tier*.19+.22*rand(),width=.126+rand()*.072
     const tilt=rand()-.5
     function pt(t,s){
       const w=width*s*sin(PI*t)**.77
       const r=l*t+.082
       const y=.035+h*t+sin(PI*t)*.235-Math.abs(w)*.54+w*tilt
       return [r*cos(a)-w*sin(a),y,r*sin(a)+w*cos(a)]
     }
     for(const side of [-1,1]){
       const tone=max(0,tier+(side===1?1:0)-(rand()>.82?1:0))
       for(let i=0;i<4;i++){
         const a=i/4,b=(i+1)/4,color=paint[tone+(i>2?1:0)]
         tri(pt(a,0),pt(a,side),pt(b,0),color)
         tri(pt(b,0),pt(a,side),pt(b,side),color)
       }
     }
   }
 }
 for(let j=0;j<(kind===2?2:6);j++){
   const a=j*2.4,r=.46+.27*rand()
   const x=r*cos(a),z=r*sin(a),y=kind===1?.87+rand()*.117:.98-r*.52+rand()*.065
   const c=[x,y,z]
   for(let k=0;k<5;k++){
     const v=tau*k/5
     const petal=(l,w,h)=>[x+l*cos(v)-w*sin(v),y+h,z+l*sin(v)+w*cos(v)]
     const tip=petal(.125,0,.065),left=petal(.084,-.056,.054),right=petal(.084,.056,.054)
     tri(c,left,tip,[0xff5151,0xffeee0,0xffcb43][kind])
     tri(c,tip,right,[0xf0274d,0xffb49c,0xf57b2b][kind])
     tri(c,petal(.034,.031,.083),petal(.034,-.031,.083),0xffcf38)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
 geo.computeVertexNormals()
 return geo
}
export function resort(scene){
const height=ground,audio={play(){}}
const world=new T.Group(),mats=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,8,6),rock=new T.DodecahedronGeometry(1)
function mesh(p,geo,color=0x218581,x,y,z,w=1,h=1,d=1){
 if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color,side:T.DoubleSide}))
 const m=new T.Mesh(geo,mats.get(color));m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m
}
const box=(p,c,...a)=>mesh(p,cube,c,...a),ball=(p,c,...a)=>mesh(p,sphere,c,...a),blob=(p,c,...a)=>mesh(p,rock,c,...a)
const cylinders=new Map()
function tube(p,c,x,y,z,rt,rb,h,n=16){
 const key=rt/rb+':'+n
 if(!cylinders.has(key))cylinders.set(key,new T.CylinderGeometry(rt/rb,1,1,n))
 return mesh(p,cylinders.get(key),c,x,y,z,rb,h,rb)
}
function rod(p,c,a,b,r){
 const v=b.clone().sub(a),m=tube(p,c,...a.clone().lerp(b,.5),r,r,v.length(),8)
 m.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());return m
}
const obstacles=[],navy=0x20344b,wood=0x8a4750,white=0xffeed2
function palm(x,z,h){
 const y=height(x,z),g=group(world,x,y-.3,z);g.rotation.y=rnd()*tau
 obstacles.push([x,z,.44,h+1])
 for(let i=0;i<13;i++){
   let f=i/13
   tube(g,i%2?0xb96941:0x864157,f*f*h*.15,f*h,0,.174-.07*f,.226-.072*f,h/12,9).rotation.z=-f*.31
 }
 const crown=group(g,h*.135,h-.27)
 for(let j=0;j<13;j++){
   const leaf=group(crown);leaf.rotation.y=j*2.4
   const len=1.92+rnd()*.8,up=j<5?1.35:j<10?.56:.1
   const pts=[],c=pick(j<5?[0x76ce65,0xb2db49]:[0x128469,0x28b276,0x196471])
   // Continuous folded fronds. Each split tapers toward the spine.
   function pt(i,s){
     const f=i/28,notch=i>3&&i<27&&(i+(s<0?2:0))%4===0
     const w=s*(notch?.16+.066*((i+j)%3):1)*sin(PI*f)**.68
     return [len*f+abs(w)*.265,up*f+sin(PI*f)*.68-f*f*.94-abs(w)*.235,w*.48]
   }
   for(let i=0;i<28;i++)for(let s of [-1,1]){
     const a=pt(i,0),b=pt(i+1,0),u=pt(i,s),v=pt(i+1,s)
     pts.push(...a,...b,...v,...a,...v,...u)
   }
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setAttribute('flex',new T.Float32BufferAttribute(pts.filter((_,i)=>i%3===0).map(x=>(x/len)**1.5),1));geom.computeVertexNormals();mesh(leaf,geom,c,0,0,0)
 }
 for(let i=0;i<4;i++)ball(crown,0x603028,.22*cos(i*1.6),-.21,.22*sin(i*1.6),.17,.23,.17)
}
const homes=cottages({scene,group,box,tube,ball,blob,obstacles,height,audio})
function house(x,z,angle,col){
 const g=group(world,x,height(x,z),z);g.rotation.y=angle
 const {roof:cover,front,back,left,right}=homes.create(g,angle,col)
 box(g,wood,0,.09,0,3.93,.92,3.1)
 for(const s of [-1,1]){
   const wall=s>0?right:left
   for(const v of [-1,1])box(wall,wood,s*1.84,1.44,1.45*v,.16,2.29,.17)
   for(let i=0;i<8;i++)box(cover,wood,s*1.86,2.65+.135*i,0,.12,.14,2.76-i*.345)
   // A porthole on each gable catches the sky from the overhead camera.
   for(const [offset,r,color] of [[1.925,.58,wood],[1.966,.52,0xffd789],[2,.445,navy],[2.014,.378,0x297583]]){
     tube(wall,color,s*offset,1.746,0,r,r,.06,20).rotation.z=PI/2
   }
   box(wall,white,s*2.052,1.746,0,.06,.073,.82)
   box(wall,white,s*2.052,1.746,0,.06,.82,.073)
   box(wall,wood,s*2.04,1.08,0,.31,.14,1.44)
   for(let j=0;j<9;j++){
     const z=(j-4)*.154
     blob(wall,0x157264,s*2.15,1.18,z,.13,.11,.14)
     blob(wall,j%3?0xff653b:0xffe270,s*2.19,1.27+.064*cos(j*2),z,.077,.082,.08)
   }
   const roof=group(cover,0,3.07,s*.92);roof.rotation.x=s*.61
   box(roof,wood,0,0,0,4.64,.15,2.31)
   // Overlapping ceramic shingles, with their own shadowed lips.
   for(let j=0;j<7;j++)for(let i=-6;i<=6;i++){
     const tint=new T.Color(col).multiplyScalar([.78,1.04,.91,1.17,1][(i*7+j*j+62)%5])
     const z=s*(j-3)*.338
     const tile=group(roof,i*.35+(j%2-.5)*.094,.157,z)
     tile.rotation.x=-s*.18
     const ridge=tube(tile,tint.getHex(),0,-.045,0,.18,.18,.389,12)
     ridge.scale.z=.147;ridge.rotation.x=PI/2
   }
   for(const side of [-1,1])box(roof,0xffda8c,side*2.35,.13,0,.106,.23,2.49)
   box(roof,0xffdf99,0,.027,s*1.16,4.84,.086,.12)
   for(const t of [-1,1]){
     box(t>0?front:back,navy,1.16*s,1.59,1.48*t,.91,1,.12)
     box(t>0?front:back,0x429aaa,1.16*s,1.59,1.52*t,.76,.81,.07)
     box(t>0?front:back,white,1.16*s,1.59,1.56*t,.06,.87,.06)
     box(t>0?front:back,white,1.16*s,1.59,1.56*t,.78,.06,.06)
     box(t>0?front:back,col,1.16*s,1.08,1.56*t,1,.11,.31)
   }
 }
 // Painted shutters, planter boxes and signal pennants under the eaves.
 for(const side of [-1,1]){
   for(const a of [-1,1]){
     box(front,col,1.16*side+.565*a,1.59,1.53,.21,.97,.09)
     for(let k=0;k<6;k++)box(front,0xffd480,1.16*side+.565*a,1.25+k*.137,1.58,.18,.024,.039)
   }
   box(front,wood,1.16*side,1.01,1.68,1.04,.23,.26)
   for(let j=0;j<8;j++){
     const u=1.16*side-.46+j*.13
     blob(front,0x17866b,u,1.18,1.73,.14,.12,.14)
     blob(front,j%2?0xff425b:0xffbd30,u,1.26+.066*sin(j*4),1.81,.07,.07,.07)
   }
   box(front,wood,side*1.92,1.33,1.89,.12,2.33,.12)
 }
 for(let i=0;i<13;i++){
   const u=(i-6)*.29,y=2.58+.08*u*u
   rod(front,navy,new V(u-.16,y-.024*u,1.94),new V(u+.16,y+.024*u,1.94),.017)
   const color=[0xffcf33,0x19bbc0,0xff5960,0xffefb4][i%4]
   for(let k=0;k<4;k++)box(front,color,u,y-.05-.068*k,1.94,.229-k*.054,.073,.023)
 }
 for(let i=0;i<3;i++)box(g,wood,0,.38-i*.15,1.7+i*.24,1.36,.18,.38)
}
 const pale=0xfff3cf,oak=0xab6350,teal=0x009b9c,red=0xff483f
 function chair(x,z,angle,paint){
   const g=group(world,x,height(x,z),z)
   g.rotation.y=angle
   for(const s of [-1,1]){
     for(const v of [-1,1])rod(g,oak,new T.Vector3(s*.47,-.15,v*.68),new T.Vector3(s*.47,.42,-v*.72),.048)
     rod(g,oak,new T.Vector3(s*.47,.4,-.37),new T.Vector3(s*.47,1.14,-1.03),.05)
   }
   for(let i=-3;i<=3;i++){
     const c=i%2?paint:pale
     box(g,c,i*.132,.396,.21,.133,.076,1.23)
     box(g,c,i*.132,.753,-.705,.133,.08,.99).rotation.x=.84
   }
   box(g,pale,0,1.068,-.887,.71,.136,.29).rotation.x=.84
 }
 function parasol(x,z,color){
   const pole=group(world,x,height(x,z),z)
   tube(pole,oak,0,1.31,0,.043,.053,2.8)
   const top=group(pole,0,2.65,0);top.rotation.z=.14
   ball(top,0xffbd36,0,.04,0,.092,.11,.092)
   for(let i=0;i<12;i++){
     const p=(j,r,y)=>[cos(j*PI/6)*r,y,sin(j*PI/6)*r]
     const a=p(i,.84,-.19),b=p(i+1,.84,-.19),c=p(i,1.55,-.56),d=p(i+1,1.55,-.56)
     const geo=new T.BufferGeometry()
     geo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,...b,...a,...a,...b,...c,...b,...d,...c,...c,...d,...p(i+.5,1.55,-.74)],3))
     geo.computeVertexNormals()
     // Use the island material so each canopy can be hidden independently.
     const panel=box(top,i%2?color:pale,0,0,0,1,1,1);panel.geometry=geo
     rod(top,pale,new T.Vector3(...a),new T.Vector3(...c),.017)
   }
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const timer={value:0},walker={value:new V()}
 const breeze=mat.clone()
 breeze.onBeforeCompile=s=>{
  s.uniforms.clock=timer;s.uniforms.walker=walker
  s.vertexShader='uniform float clock;uniform vec3 walker;attribute float flex;\n'+s.vertexShader.replace('#include <project_vertex>',`
   vec4 windPos=instanceMatrix*vec4(transformed,1.);
   vec2 delta=windPos.xz-walker.xz;
   float gust=sin(clock*1.54+windPos.x*.71+windPos.z*.4)+.43*sin(clock*2.39+windPos.z);
   transformed+=flex*vec3(.16,.064,.043)*gust;
   #include <project_vertex>
   vec2 sway=delta*max(0.,1.4-length(delta))*flex;
   mvPosition+=viewMatrix*vec4(sway.x,0.,sway.y,0.);
   gl_Position=projectionMatrix*mvPosition;
  `)
 }
 // Merge construction primitives by movable layer, retaining the sliding
 // doors and roof cutaways. Templates stay in local coordinates.
 function bake(root){
  root.updateMatrixWorld(true)
  const layers=new Map()
  root.traverse(m=>{
   if(!m.isMesh)return
   let parent=m
   while(parent!==root&&!parent.userData.layer)parent=parent.parent
   const id=parent.userData.layer||0
   const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
   g.applyMatrix4(m.matrixWorld);g.deleteAttribute('uv')
   const n=g.attributes.position.count,cs=new Float32Array(n*3)
   for(let j=0;j<cs.length;j+=3)m.material.color.toArray(cs,j)
   g.setAttribute('color',new T.BufferAttribute(cs,3))
   if(!g.attributes.flex)g.setAttribute('flex',new T.BufferAttribute(new Float32Array(n),1))
   if(!layers.has(id))layers.set(id,[])
   layers.get(id).push(g)
  })
  root.clear()
  return Array.from(layers,([id,parts])=>[id,mergeGeometries(parts)])
 }
 const blocks=[],sites=[]
 for(const [x,z,angle,col] of [
  [1060,2450,.38,red],[1075,2441,.12,teal],[1096,2446,-.25,0xf5a536],[1115,2457,-.52,red],
  [956,shore(956)-54,.46,teal],[1043,shore(1043)-43,.22,0xff9834],
  [1080,shore(1080)-37,0,red],[1094,shore(1094)-40,-.22,teal],
  [1190,shore(1190)-42,.19,0xf59638],[1310,shore(1310)-44,-.16,red],
  [1420,shore(1420)-57,-.49,teal],[1530,shore(1530)-59,-.76,red]]){
   house(x,z,angle,col);sites.push([x,z])
   const meshes=[]
   for(const [id,g] of bake(world)){
    const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true
    scene.add(m);meshes.push(m)
    if(id)homes.parts.get(id).push(m)
   }
   const door=homes.houses.at(-1).door
   blocks.push({x,z,meshes,door})
 }
 const templates=[]
 function template(fn){
  fn();templates.push(bake(world)[0][1]);return templates.length-1
 }
 const trees=[0,1,2].map(i=>template(()=>palm(0,0,4.7+i*.62)))
 obstacles.splice(-3)
 const plants=[0,1,2].map(i=>templates.push(foliage(i,rnd))-1)
 const sets=[red,teal,0xf3a62d].map(c=>template(()=>{
  parasol(0,0,c);chair(-1.16,.91,.19,c);chair(1.16,.85,-.22,c)
 }))
 const boulder=template(()=>{
  for(let i=0;i<6;i++)blob(world,i%2?0x805650:0x9c7563,cos(i)*1.25,-.28,sin(i)*.78,1.34,.87+rnd(),1.12).rotation.x=i
 })
 const shell=template(()=>{
   for(let k=0;k<5;k++)blob(world,0xf57549,.09*sin(k*tau/5),.03,.09*cos(k*tau/5),.043,.032,.124).rotation.y=k*tau/5
 })
 const tuft=template(()=>{
  for(let i=0;i<14;i++){
   const a=i*2.4
   blob(world,pick([0x769c37,0x9db842,0x3e973d]),.19*cos(a),.12,.19*sin(a),.055,.16+rnd()*.18,.052).rotation.z=cos(a)*.62
  }
  for(let i=0;i<3;i++)blob(world,i?0xff6234:0xffe071,.1*i,.36+i*.048,0,.079,.077,.081)
 })
 const dummy=new T.Object3D(),bins=new Map()
 function place(id,x,z,scale=1,angle=rnd()*tau,y=height(x,z)){
  const key=id+':'+floor(x/48)
  if(!bins.has(key))bins.set(key,{id,items:[]})
  dummy.position.set(x,y,z);dummy.scale.setScalar(scale);dummy.rotation.y=angle;dummy.updateMatrix()
  bins.get(key).items.push(dummy.matrix.clone())
 }
 function floor(n){return Math.floor(n)}
 const reserved=[]
 for(const x of [927,936,1011,1047,1065,1073,1088,1097,1150,1159,1221,1277,1350,1364,1430,1510,1519,1581]){
  const z=shore(x)-14-rnd()*4
  place(pick(sets),x,z,1,-Math.atan((shore(x+1)-shore(x-1))*.5))
  reserved.push([x,z]);obstacles.push([x,z,.44,2.8])
 }
 const open=(x,z,r)=>abs(x-1080)>3.4&&sites.every(([a,b])=>hypot(a-x,b-z)>4.8+r)&&reserved.every(([a,b])=>hypot(a-x,b-z)>2.6+r)
 const planted=[]
 function tree(x,z){
  if(!open(x,z,.65)||planted.some(([a,b])=>hypot(x-a,z-b)<3.2))return
  planted.push([x,z]);place(pick(trees),x,z,.83+rnd()*.67)
  obstacles.push([x,z,.39,6])
 }
 for(const x of [1074,1086,1068,1091])tree(x,shore(x)-25)
 for(let i=0;i<750;i++){
  const x=878+rnd()*734,z=shore(x)-21-rnd()*67
  if(sin(x*.07+z*.13)+rnd()>.17)tree(x,z)
 }
 for(let i=0;i<3600;i++){
  const x=878+rnd()*734,z=shore(x)-23-rnd()*67
  if(open(x,z,0)&&sin(.126*x+.21*z)+cos(x*.19)+rnd()>.09)place(i%3?pick(plants):tuft,x,z,.44+1.04*rnd())
 }
 for(let i=0;i<560;i++){
  const x=883+rnd()*721,z=shore(x)-2-rnd()*16
  place(shell,x,z,.5+rnd()*.68)
 }
 for(let i=0;i<82;i++){
  const x=887+rnd()*707
  if(abs(x-1080)<19)continue
  const z=shore(x)+rnd()*19-4,s=.47+rnd()*1.23
  place(boulder,x,z,s,rnd()*tau,-.48);obstacles.push([x,z,s*1.33,1.6])
 }
 // Far silhouettes share the very same transforms as the close models.
 const crowns=trees.map((_,i)=>template(()=>{
  const h=4.7+i*.62
  tube(world,0x905043,h*.063,h*.47,0,.127,.225,h,5).rotation.z=-.135
  for(let j=0;j<9;j++){
   const a=j*2.4,r=j<4?.81:1.04
   const leaf=blob(world,j<4?0x71bc52:0x148569,h*.135+cos(a)*r,h+(j<4?0:-.63),sin(a)*r,1.44,.178,.49)
   leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=j<4?.11:-.35
  }
 }))
 const scrub=template(()=>{
  for(let j=0;j<3;j++)blob(world,[0x2d8147,0x539d44,0x21643b][j],.29*cos(j*2.1),.29,.29*sin(j*2.1),.57,.43,.49)
 })
 const batches=[]
 for(const {id,items} of bins.values()){
  const build=(index,wind)=>{
   const m=new T.InstancedMesh(templates[index],wind?breeze:mat,items.length)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   items.forEach((v,i)=>m.setMatrixAt(i,v))
   m.computeBoundingSphere();m.receiveShadow=true
   scene.add(m);return m
  }
  const m=build(id,id<6)
  const far=id<6?build(id<3?crowns[id]:scrub,false):null
  batches.push({m,far,items,limit:id<3?42:id<6?19:id===shell?27:id===tuft?34:104,
    horizon:id<3?355:93})
 }
 const crabs=[]
 for(const x of [1077,1084,925,999,1050,1128,1170,1203,1250,1331,1390,1480,1550,1599]){
  const a=crab({scene,group,rod,blob,ball,box},x===1203)
  a.root.scale.setScalar(.6);crabs.push({...a,x,z:shore(x)-6-rnd()*3})
 }
 function update(pos,dt,t,p,yaw){
  timer.value=t;walker.value.copy(p)
  for(const {m,far,items,limit,horizon} of batches){
   const b=m.boundingSphere,d=pos.distanceTo(b.center)-b.radius
   let nearCount=0,farCount=0
   if(d<(far?horizon:limit))for(const matrix of items){
    const e=matrix.elements,r=(pos.x-e[12])**2+(pos.y-e[13])**2+(pos.z-e[14])**2
    if(r<limit*limit)m.setMatrixAt(nearCount++,matrix)
    else if(far&&r<horizon*horizon)far.setMatrixAt(farCount++,matrix)
   }
   m.visible=nearCount>0;m.count=nearCount;m.castShadow=d<28
   if(m.visible)m.instanceMatrix.needsUpdate=true
   if(far){
    far.visible=farCount>0;far.count=farCount
    if(far.visible)far.instanceMatrix.needsUpdate=true
   }
  }
  for(const {x,z,meshes,door} of blocks){
   const visible=hypot(pos.x-x,pos.z-z,pos.y)<134
   for(const m of meshes)m.visible=visible
   door.parent.visible=visible
  }
  const inside=homes.visit(p,dt,-yaw)
  for(const {x,z,meshes} of blocks)if(hypot(pos.x-x,pos.z-z,pos.y)>=134)for(const m of meshes)m.visible=false
  for(const a of crabs){
   a.root.visible=hypot(a.x-pos.x,a.z-pos.z,pos.y)<26
   if(!a.root.visible)continue
   const x=a.x+sin(t*.72+a.x)*1.85,z=a.z+sin(t*.39+a.x)
   a.root.position.set(x,height(x,z),z);a.root.rotation.y=.27*sin(t+a.x);a.pose(6*t,hypot(x-p.x,z-p.z)<2?1:0,0)
  }
  return inside
 }
 return {obstacles,homes,update}
}
