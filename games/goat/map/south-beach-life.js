import * as T from 'three'

const {cos,sin,PI,hypot,max,min}=Math, TAU=2*PI
export const beachSeed=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const clamp=(v,lo,hi)=>max(lo,min(hi,v))
const ease=u=>u*u*(3-2*u)

export function beachRabbits({scene,land,safe,homes}){
 const random=beachSeed(8001),rabbits=[]
 // The mini-island rabbit is 0.8m nose to tail, with its ears <0.8m
 // above the ground. Keep those same world-space parts and original inks.
 const fur=[0xfff0cc,0xc3ac9d,0xf0c385]
 const material=new T.MeshLambertMaterial()
 const make=(geo,n)=>{
  const m=new T.InstancedMesh(geo,material,n)
  m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);return m
 }
 const round=make(new T.DodecahedronGeometry(1),homes.length*18)
 const cube=make(new T.BoxGeometry(2,2,2),homes.length*2)
 const base=new T.Matrix4(),local=new T.Matrix4(),pivot=new T.Matrix4(),pose=new T.Matrix4()
 const color=new T.Color(),v=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),angles=new T.Euler()
 const inside=(a,x,z)=>hypot(x-a.cx,z-a.cz)<=a.radius
 function valid(a,x,z){return inside(a,x,z)&&safe(x,z)}
 for(const [cx,cz,radius] of homes){
  const a={cx,cz,radius,x:cx,z:cz,wait:.17+.85*random(),heading:random()*TAU,
    phase:random()*TAU,tint:fur[rabbits.length%3],hop:null,lift:0,stride:0}
  // A damp or occupied burrow stays unpopulated. Never place the fallback
  // at a known invalid height or inside a cottage.
  if(!valid(a,a.x,a.z)){
   let found=false
   for(let i=0;i<32;i++){
    const angle=i*2.39996323,d=.5+radius*.8*i/32
    const x=cx+d*sin(angle),z=cz+d*cos(angle)
    if(!valid(a,x,z))continue
    a.x=x;a.z=z;found=true;break
   }
   if(!found)continue
  }
  a.y=land(a.x,a.z);rabbits.push(a)
 }
 function route(a,x,z){
  const dx=x-a.x,dz=z-a.z,n=max(1,Math.ceil(hypot(dx,dz)/.18))
  let y=land(a.x,a.z)
  for(let i=1;i<=n;i++){
   const u=a.x+dx*i/n,v=a.z+dz*i/n
   if(!valid(a,u,v))return false
   const next=land(u,v)
   // Roots of large dunes and lips of rocks are not little bunny steps.
   if(Math.abs(y-next)>.16)return false
   y=next
  }
  return true
 }
 function begin(a,player){
  const distance=hypot(a.x-player.x,a.z-player.z)
  const alert=distance<2.6
  const forward=alert?Math.atan2(a.x-player.x,a.z-player.z):a.heading+(random()-.5)*1.6
  const homeward=Math.atan2(a.cx-a.x,a.cz-a.z)
  for(let i=0;i<18;i++){
   let az,reach
   if(i<10){
    az=forward+(i===0?0:(i%2?1:-1)*.34*Math.ceil(i/2))
    reach=.87+(alert?.48:0)+random()*.32
   }else{
    az=homeward+(i-13)*.44;reach=.38+random()*.23
   }
   const x=a.x+sin(az)*reach,z=a.z+cos(az)*reach
   if(!route(a,x,z))continue
   if(alert&&i<10&&hypot(x-player.x,z-player.z)<distance+.08)continue
   a.hop={fx:a.x,fz:a.z,tx:x,tz:z,phase:0,turn:az,
     duration:alert?.34:.46,height:alert?.43:.27}
   a.wait=alert?.12:.35+random()*1.42;return
  }
  // No valid segment in this pocket: pause and try alternate headings on
  // the next beat instead of pushing through a solid or jittering in place.
  a.wait=.5+random()*.35;a.heading+=1.2
 }
 function advance(a,dt,player){
  if(a.hop){
   const h=a.hop,u=h.phase=min(1,h.phase+dt/h.duration),f=ease(u)
   a.x=h.fx+(h.tx-h.fx)*f;a.z=h.fz+(h.tz-h.fz)*f
   const jump=max(0,sin(u*PI))
   a.lift=h.height*jump**1.15;a.stride=jump
   // Sample the floor along the path, not a straight interpolation of the
   // two endpoints. Landing even on a slope is a ground contact, not a pop.
   if(u===1){a.hop=null;a.lift=a.stride=0}
   const diff=Math.atan2(sin(h.turn-a.heading),cos(h.turn-a.heading))
   a.heading+=diff*(1-Math.exp(-dt*17))
  }else if((a.wait-=dt)<0){
   begin(a,player)
  }
  a.y=land(a.x,a.z)+a.lift
 }
 function part(shape,c,x,y,z,w,h,d){
  local.compose(v.set(x,y,z),q.identity(),scale.set(w,h,d))
  local.premultiply(pose)
  shape.setMatrixAt(shape.count,local);shape.setColorAt(shape.count++,color.set(c))
 }
 function joint(x,y,z,rx=0,rz=0){
  pivot.makeRotationFromEuler(angles.set(rx,0,rz));pivot.setPosition(x,y,z)
  pose.multiplyMatrices(base,pivot)
 }
 function draw(a,t){
  const {tint,stride:stretch}=a,ink=0x291e32,white=0xfff6df
  const ears=.105*sin(t*4+a.phase)+.045*sin(t*15+a.phase)
  const glance=.031*sin(t*5+a.phase)
  base.makeRotationY(a.heading);base.setPosition(a.x,a.y,a.z)
  joint(0,0,0)
  part(round,tint,0,.195,-.04,.205,.211,.262+.076*stretch)
  part(round,white,0,.211,-.301-.074*stretch,.103,.096,.105)
  // Shape, silhouette and proportions match the prototype; motion separate.
  joint(0,glance*.43,0)
  part(round,tint,0,.318,.183,.194,.176,.175)
  part(round,white,0,.26,.27,.15,.104,.111)
  part(cube,0xb96569,0,.294,.376,.032,.024,.021)
  for(const s of [-1,1]){
   joint(0,glance*.43,0)
   part(round,ink,s*.112,.341,.315,.03,.039,.03)
   part(round,white,s*.116,.356,.341,.012,.013,.012)
   joint(0,0,0)
   part(round,tint,s*.144,.144,-.128,.104,.14,.145)
   function foot(x,z,w,h,d){
    const c=cos(a.heading),si=sin(a.heading)
    const dy=land(a.x+x*c+z*si,a.z+z*c-x*si)-land(a.x,a.z)
    // Height of the bottom dodecahedron vertex (.93417*radius) puts the
    // contact precisely on the sampled terrain; the whole actor hops above it.
    part(round,white,x,clamp(dy,-.105,.105)+h*.93417+.003,z,w,h,d)
   }
   foot(s*.127,-.065-.245*stretch,.082,.054,.121)
   foot(s*.085,.196+.102*stretch,.064,.058,.103)
   joint(.085*s,.412,.16,-.16-.77*stretch+ears,-.19*s)
   part(round,tint,0,.153,0,.065,.185,.054)
   part(round,0xef9f98,0,.154,.039,.037,.134,.021)
  }
 }
 function update(pos,dt,t,player){
  round.count=cube.count=0
  for(const a of rabbits){
   if(hypot(pos.x-a.x,pos.z-a.z,pos.y-a.y)>33)continue
   advance(a,dt,player);draw(a,t)
  }
  for(const m of [round,cube]){
   m.visible=m.count>0
   if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
  }
 }
 return {update,rabbits}
}

// Batched close foliage: articulated blade folds, warm flowers with gold
// centres, two kinds of seed pods. Each clip-patch is placed as one model.
export function beachGarden({world,template,place,isClear,shoreZ,height,detailLimits}){
 const random=beachSeed(7018),windDetails=new Set()
 const materials=new Map()
 const add=(ink,verts,flex)=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1));geo.computeVertexNormals()
  if(!materials.has(ink))materials.set(ink,new T.MeshLambertMaterial({color:ink,side:T.DoubleSide}))
  world.add(new T.Mesh(geo,materials.get(ink)))
 }
 function model(kind){
  const id=template(()=>{
   const buckets=new Map()
   function tri(ink,a,b,c){
    if(!buckets.has(ink))buckets.set(ink,[[],[]])
    const [pts,f]=buckets.get(ink)
    for(const v of [a,b,c]){pts.push(...v);f.push(.85*v[1]**1.75)}
   }
   const leafColors=[[0x176953,0x297e55,0x70b747],[0x2d6c3e,0x4c8f49,0x88af39],[0x456b3d,0x749e45,0xaac66a]]
   function blade(x,z,w,h,a,l,palette){
    const y=.009,point=(r,j,v)=>[x+r*cos(a)-v*sin(a),y+j,z+r*sin(a)+v*cos(a)]
    const foot=point(0,0,0),rib=point(.29*l,.69*h,0)
    const u=point(.29*l,.64*h,-w),v=point(.29*l,.59*h,w),tip=point(l,h,0)
    tri(palette[0],foot,u,rib);tri(palette[0],u,tip,rib)
    tri(palette[1],foot,rib,v);tri(palette[2],rib,tip,v)
   }
   for(let tuft=0;tuft<5;tuft++){
    const a=tuft*2.4,r=tuft?.14+.48*random():0,x=r*cos(a),z=r*sin(a)
    for(let i=0;i<8;i++){
     blade(x,z,.028+random()*.025,.1+random()*.42,a+i*2.4,.15+random()*.22,leafColors[(tuft+i+kind)%3])
    }
   }
   for(let i=0;i<(kind===2?3:7);i++){
    const a=i*2.4,r=.17+random()*.48,x=r*cos(a),z=r*sin(a),h=.21+random()*.27
    blade(x,z,.034,h,a,.08,leafColors[(i+kind)%3])
    const xr=x+.075*cos(a),zr=z+.075*sin(a),c=[xr,h,zr],point=(d,j,k)=>[xr+d*cos(k),h+j,zr+d*sin(k)]
    const inks=[[0xff6566,0xb32e50,0xffb6a1],[0xffdd66,0xe29d3c,0xfff1a2],[0xfff2d4,0xd78e88,0xffcbb8]][kind]
    const petals=kind===1?6:5,size=.055+random()*.068
    for(let j=0;j<petals;j++){
     const az=j*TAU/petals+i
     const tip=point(size,.031,az),inner=point(size*.63,.014,az-.36),outer=point(size*.63,.016,az+.36)
     tri(inks[0],c,inner,tip);tri(inks[1],c,tip,outer)
     tri(inks[2],point(.017,.018,az-.3),point(.017,.018,az+.3),point(.031,.023,az))
    }
    const center=point(0,.026,0)
    for(let j=0;j<5;j++)tri(0xffaf3c,center,point(.027,.005,j*TAU/5),point(.027,.005,(j+1)*TAU/5))
   }
   for(const [ink,[pts,flex]] of buckets)add(ink,pts,flex)
  })
  detailLimits.set(id,[kind===2?21:34,34]);windDetails.add(id);return id
 }
 const ids=[0,1,2].map(model)
 // The start camera reads these as small gardens framing a continuous
 // strip of clean beach. They are never physical barriers.
 const entries=[
  [1074.6,-19.7,1,1.08],[1074.1,-22.3,0,1.18],[1074.6,-25.1,2,.81],
  [1075.45,-26.4,1,.84],[1072.9,-27.1,0,1.21],[1070.8,-24.3,2,1.27],
  [1085.2,-17.35,1,1.11],[1085.7,-20.4,0,1.24],[1086.65,-22.25,1,1.07],
  [1085.8,-25.7,2,1.25],[1087.6,-27.35,0,1.11],[1089.1,-24.3,2,1.14]
 ]
 const anchors=[932,1006,1036,1080,1117,1192,1274,1311,1413,1502,1530,1565]
 for(const x of anchors){
  for(const dir of [-1,1])for(let n=0;n<11;n++){
   const s=-20-24*random(),u=x+dir*(5+4.4*random()+max(0,-s-29)*.32)
   entries.push([u,s,n%3,.64+random()*.56])
  }
 }
 const placed=[]
 for(const [x,s,k,size] of entries){
  if(!isClear(x,s,size*.6))continue
  const z=shoreZ(x,s),y=height(x,z)
  if(y<.55||placed.some(([a,b])=>hypot(a-x,b-z)<1.17))continue
  placed.push([x,z]);place(ids[k],x,z,size,random()*TAU)
 }
 return windDetails
}
