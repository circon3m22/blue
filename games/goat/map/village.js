import * as T from 'three'
import {world,local,bearing,homes,sailor,shop,ruins,tideLine,roads,deck,onPier} from './village-plan.js'
import {ground,seabed} from './terrain.js'
const {cos,sin,PI,abs,max,min,hypot}=Math
const plaster=[0xf3e7d2,0xe7d2ab,0xe0bda0,0xedd9c4,0xe0c89d]
const paints=[0x395e54,0x536e76,0x325877,0x775142]
const tiles=[0xa65336,0xb86344,0xbd724c,0x995039,0xc17b59]
const stone=0xb6a187,trim=0xfff0d7,iron=0x343936,pine=0x264738,oak=0x724931,ink=0x273337
const height=(u,v)=>ground(...world(u,v))
export function harbour(scene){
 let seed=97657
 function rand(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
 const pick=a=>a[Math.floor(rand()*a.length)]
 const root=new T.Group();scene.add(root);root.position.set(2110,0,1660);root.rotation.y=bearing
 const geo=[new T.BoxGeometry(),new T.DodecahedronGeometry(1),new T.CylinderGeometry(1,1,1,10),new T.ConeGeometry(1,1,8)]
 const batches=new Map(),walls=[],props=[],dummy=new T.Object3D()
 let origin=new T.Matrix4(),detail=0
 function base(u=0,y=0,v=0,a=0){
  origin=new T.Matrix4().makeRotationY(a).setPosition(u,y,v);detail=0
 }
 function shape(kind,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix()
  const m=dummy.matrix.clone().premultiply(origin),e=m.elements
  const key=[kind,detail,Math.floor(e[12]/42),Math.floor(e[14]/42)].join()
  if(!batches.has(key))batches.set(key,{kind,detail,items:[]})
  batches.get(key).items.push([m,color])
 }
 const box=(...a)=>shape(0,...a),rock=(...a)=>shape(1,...a)
 const cyl=(c,x,y,z,r,h)=>shape(2,c,x,y,z,r,h,r)
 const pot=(x,y,z)=>{
  cyl(0xab573c,x,y+.18,z,.21,.36);cyl(0xc27350,x,y+.36,z,.25,.08)
  rock(0x51673c,x,y+.51,z,.31,.2,.29)
  for(let j=0;j<4;j++)rock(j%2?0xa82f48:0xe67872,x+.19*cos(j*2),y+.63,z+.19*sin(j*2),.083,.076,.083)
 }
 function roof(w,d,h,col){
  const pitch=.38,span=d/2+.38,rise=span*Math.tan(pitch)
  for(const s of [-1,1]){
   const len=span/cos(pitch)
   box(col,0,h+rise*.5,s*span*.5,w+.62,.18,len,s*pitch)
   box(0x734937,0,h-.065,s*span,w+.64,.19,.16)
   detail=1
   for(let j=0;j<Math.ceil((w+.55)/.27);j++){
    const x=-w/2-.23+j*.27
    box(pick(tiles),x,h+rise*.5+.115,s*span*.5,.13,.115,len,s*pitch)
   }
   for(let j=1;j<d/.72;j++){
    const f=j/(d/.72)
    box(0x8e482f,0,h+rise*(1-f)+.106,s*span*f,w+.54,.045,.045)
   }
   detail=0
   if(s===1)for(let j=0;j<12;j++)box(col===tiles[0]?plaster[0]:stone,0,h+rise*j/12,0,w,rise/12+.03,span*2*(1-j/12))
  }
  box(0xd38b61,0,h+rise+.12,0,w+.76,.25,.28)
 }
 function railing(x,y,z,w){
  box(iron,x,y+.91,z,w,.065,.06)
  for(let j=0;j<=w/.24;j++)box(iron,x-w/2+j*.24,y+.47,z,.037,.92,.037)
 }
 function windowBay(x,y,z,paint,balcony,ruin){
  box(stone,x,y,z,1.26,1.75,.15)
  box(ink,x,y,z+.09,1.07,1.55,.09)
  if(ruin){
   for(let i=0;i<3;i++)box(oak,x,y+.42*(i-1),z+.21,1.46,.18,.07,0,0,.4-rand()*.8)
   return
  }
  box(paint,x,y,z+.17,.075,1.55,.045)
  box(trim,x,y-.86,z+.14,1.4,.13,.4)
  for(const s of [-1,1]){
   box(paint,x+s*.86,y,z+.12,.51,1.57,.14,0,s*.14)
   detail=1
   for(let i=0;i<8;i++)box(0x273a34,x+s*.86,y-.61+i*.17,z+.205,.39,.038,.06)
   detail=0
  }
  if(balcony){
   box(stone,x,y-.92,z+.48,2.38,.21,1.15)
   detail=1;railing(x,y-.82,z+1,2.3)
   for(const s of [-1,1])box(iron,x+s*1.12,y+.09,z+.5,.06,.065,1)
   pot(x+.66,y-.82,z+.62);detail=0
  }
 }
 function sign(text,x,y,z,w){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=144
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#213e3b';ctx.fillRect(0,0,768,144)
  ctx.strokeStyle='#e7c596';ctx.lineWidth=6;ctx.strokeRect(9,9,750,126)
  ctx.fillStyle='#ffe2ab';ctx.textAlign='center';ctx.font='bold 72px Georgia';ctx.fillText(text,384,96,709)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const mesh=new T.Mesh(new T.PlaneGeometry(w,w*.1875),new T.MeshBasicMaterial({map}))
  mesh.position.set(x,y,z);mesh.applyMatrix4(origin);root.add(mesh)
 }
 function house(plan,id,kind='home'){
  const [u,v,w,d,n,a,t,b]=plan,y=height(u,v),h=n*3+.4,z=d/2
  const color=plaster[t],paint=paints[b],ruin=kind==='ruin'
  walls.push([u,v,w/2,d/2,a,h+y+2])
  base(u,y,v,a)
  box(0x92816d,0,-1.62,0,w+.26,4,d+.26)
  box(ruin?0xb3a38b:color,0,h/2,0,w,h,d)
  box(ruin?oak:paint,0,.48,0,w+.08,.28,d+.08)
  if(!ruin){
   roof(w,d,h,tiles[id%5])
   const chimney=(id%2?1:-1)*w*.29
   box(trim,chimney,h+1.24,-.78,.65,2.18,.66)
   box(tiles[0],chimney,h+2.35,-.78,.84,.17,.82)
   if(id%3===0)box(stone,0,3.09,0,w+.26,.12,d+.19)
  }else{
   for(let k=0;k<8;k++)box(0x695343,k-w*.43,h+.1,0,.18,.23,d*(.41+.6*rand()),.34*rand())
   for(let k=0;k<23;k++)rock(pick([stone,oak,tiles[0]]),(rand()-.5)*w,.13,z+rand()*1.9,.45,.28,.32,rand(),rand())
   for(let k=0;k<26;k++)box(0x8f8475,(rand()-.5)*w,.8+rand()*(h-.93),z+.04,.52,.19,.066)
  }
  const door=id%3===0?-w*.31:id%3===1?0:w*.31
  box(stone,door,1.34,z+.09,1.71,2.71,.21)
  box(ruin?ink:paint,door,1.25,z+.22,1.39,2.51,.12)
  for(let i=0;i<6;i++)box(ink,door-.54+i*.22,1.22,z+.29,.023,2.38,.03)
  box(stone,door,.02,z+.47,1.85,.29,.88)
  box(iron,door+.94,2.44,z+.27,.25,.42,.3)
  box(0xf1c87d,door+.94,2.44,z+.37,.19,.29,.2)
  for(let j=0;j<n;j++){
   for(const i of [-1,0,1]){
    const x=i*w*.31
    if(!j&&abs(x-door)<1.2)continue
    windowBay(x,1.93+3*j,z,paint,j===1&&(i+id)%2===0,ruin)
   }
   for(const k of [-1,1])for(const q of [-1,1]){
    box(paint,k*(w*.5+.06),1.9+3*j,q*d*.24,.15,1.56,1.38)
    box(ink,k*(w*.5+.15),1.9+3*j,q*d*.24,.06,1.37,.91)
    box(trim,k*(w*.5+.15),1.12+3*j,q*d*.24,.24,.14,1.55)
    box(paint,q*w*.26,1.86+3*j,-z-.06,1.34,1.51,.14)
   }
  }
  if(ruin)return
  if(id%3===2||kind==='shop'){
   for(let k=0;k<15;k++)box(k%2?trim:paint,(k-7)*w/16,2.89,z+.93,w/16+.01,.094,1.89,.24)
  }
  if(kind==='shop')sign('ARMERÍA',0,3.5,z+.4,4.7)
  if(kind==='sailor'){
   sign('CASA DEL MAR',0,2.96,z+.43,3.6)
   for(let k=0;k<8;k++)box(k%2?trim:0xc84a36,.58*sin(k*PI/4),1.46+.58*cos(k*PI/4),z+.37,.49,.21,.23,0,0,-k*PI/4)
   for(let k=0;k<3;k++)cyl(oak,-3+k*.68,.48,z+.82,.31,.96)
  }
  detail=1;pot(door-1.11,0,z+.55)
  if(id%2)pot(door+1.38,0,z+.61)
  detail=0
 }
 homes.forEach((v,i)=>house(v,i));house(shop,22,'shop');house(sailor,23,'sailor')
 ruins.forEach((v,i)=>house(v,24+i,'ruin'))
 // Chapel above the square. A vaulted opening, bronze bell and cross
 // are visible from the seaward end of the pier.
 base(0,height(0,-94),-94)
 walls.push([0,-94,6,8,0,33],[6,-89,2,2,0,39])
 box(stone,0,-1.5,0,12.5,4,16.3);for(let i=0;i<7;i++)box(stone,0,.16-i*.18,8.35+i*.32,5.1,.27,.39);box(trim,0,4,0,12,8,16)
 roof(12,16,8,tiles[0])
 box(0x674338,0,1.94,8.12,3,3.92,.34)
 for(let i=0;i<=18;i++){
  const a=i*PI/18
  box(stone,1.62*cos(a),3.12+1.62*sin(a),8.35,.55,.41,.42,0,0,a+PI/2)
  box(oak,1.36*cos(a),3.12+1.36*sin(a)/2,8.17,.29,1.38*sin(a)+.16,.19)
 }
 for(const s of [-1,1])box(stone,s*1.63,1.56,8.31,.45,3.13,.37)
 for(let i=0;i<16;i++){
  const a=i*PI/8
  box(ink,0,6.32,8.13,1.92,.41,.12,0,0,a)
  box(stone,0,6.32,8.23,1.87,.051,.08,0,0,a)
 }
 box(trim,6,5.6,5,4,12,4)
 for(const i of [8,11.5,15])box(stone,6,i,5,4.55,.35,4.55)
 for(const s of [-1,1])for(const j of [-1,1])box(trim,6+s*1.63,13.2,5+j*1.63,.65,3.5,.65)
 cyl(0x856339,6,13,5,.65,1.32);cyl(0x674e31,6,12.39,5,.84,.22)
 shape(3,tiles[1],6,16.5,5,3.12,3,3.12,0,PI/4)
 box(iron,6,18.55,5,.15,2.4,.15);box(iron,6,18.9,5,1.23,.14,.15)
 function tree(x,z,type){
  base(x,height(x,z)-.13,z)
  const h=5+rand()*3
  props.push([x,z,.31])
  if(type==='cypress'){
   cyl(oak,0,1,0,.19,2)
   rock(pine,0,h*.45,0,.91,h*.43,.86)
   rock(0x395138,.07,h*.7,0,.59,h*.4,.65)
   return
  }
  if(type==='palm'){
   for(let i=0;i<11;i++)cyl(i%2?0x805642:0x986947,i*i*.006,i*h/11,0,.22-i*.006,h/10)
   for(let j=0;j<14;j++){
    const a=2.4*j,b=j<6?.69:.05
    for(let i=0;i<6;i++){
     const t=(i+.5)/6,r=t*3.1
     box(pick([0x4c6a37,0x6c8343,0x3e613b]),.6+r*sin(a),h-.42+b*r-1.6*t*t,r*cos(a),.62*sin(t*PI),.105,.64,Math.atan(t-b),a)
    }
   }
   return
  }
  cyl(oak,0,1.43,0,.22,2.9)
  for(let i=0;i<7;i++){
   const a=2.4*i,y=2.66+rand()*1.08
   rock(pick([0x495d32,0x748142,0x546939]),1.11*sin(a),y,1.11*cos(a),1.41,1.03,1.38)
   detail=1
   rock(0xee912a,2.26*sin(a),y-.18,2.26*cos(a),.15,.16,.15)
   detail=0
  }
 }
 for(const x of [-55,-48,-41])for(const z of [-60,-67,-74])tree(x,z,'orange')
 for(const x of [-12,13])for(let i=0;i<4;i++)tree(x,-84-6*i,'cypress')
 for(const [x,z] of [[-60,-24],[-35,-25],[43,-24],[19,-24],[48,-51],[-29,-47],[-38,-47],[66,-55],[71,-62],[40,-83],[-31,-82],[25,-94],[-17,-88],[-48,-83]])tree(x,z,'cypress')
 for(const x of [-58,-52,-31,-22,-12,11,26,38,49,60])tree(x,-7+rand()*1.5,'palm')
 for(const x of [-13,-7,14,21])tree(x,-48,'orange')
 // Vine rows, stakes, wires and hanging grapes.
 for(let i=0;i<6;i++)for(let j=0;j<17;j++){
  const x=-68+j*1.72,z=-103+3.45*i+.83*sin(j*.33)
  base(x,height(x,z),z)
  box(oak,0,.86,0,.09,1.94,.09);box(iron,0,1.17,0,1.85,.04,.04)
  for(let k=0;k<4;k++)rock(pick([0x526627,0x75823a,0x949941]),k*.43-.66,1.34+.16*rand(),.04,.47,.42,.52)
  detail=1
  for(let k=0;k<3;k++)rock(0x4b344d,k*.61-.61,1.07,.42,.113,.2,.11)
 }
 base()
 for(let x=-87;x<90;x+=.85){
  if(abs(x)<4||abs(x+40)<17)continue
  for(let j=0;j<3;j++){
   const z=tideLine(x)+rand()*6-3,r=rand()*1.43+.4
   rock(pick([0x71675d,0x958779,0xa69883,0x665d54]),x,height(x,z)-.23,z,r*1.4,r*.92,r,rand(),rand(),rand())
   if(r>1)props.push([x,z,r*.72])
  }
 }
 // Pier slopes gently from the cobbled quay down to the moorings.
 for(let j=0;j<110;j++){
  const z=-6.8+j*.4
  box(j%4?0x956746:0xa37650,0,deck(z)-.12,z,z>=32?22:4.65,.24,.387)
 }
 for(let z=-5;z<=36;z+=4)for(const x of [-2.15,2.15]){
  cyl(oak,x,0,z,.17,5.1);cyl(0xe2d6c1,x,2.51,z,.18,.16)
 }
 for(const x of [-11,11])for(const z of [32,37])cyl(oak,x,0,z,.21,5)
 for(const [x,z,a,col] of [[-6,19,.14,0x487076],[7,26,-.37,0x9d4533],[18,33,.58,0x30516c],[-70,22,-.9,0x646e6a]]){
  base(x,.25,z,a)
  box(oak,0,.03,0,2,.29,5.7)
  for(const s of [-1,1]){
   box(col,s*1.04,.32,0,.23,.91,5.98,0,0,-s*.2)
   box(trim,s*1.15,.77,0,.22,.11,6)
   box(col,s*.64,.31,-3.76,.2,.9,2.15,0,s*.58)
   box(0xad835a,0,.55,s*1,2.11,.16,.46)
  }
  box(col,0,.29,2.94,2.2,.95,.18)
  cyl(oak,0,2.93,-1.7,.07,5.7)
  props.push([x,z,1.6])
 }
 // Central fountain, stone lip and basins.
 base(-3,height(-3,-48),-48)
 cyl(stone,0,.26,0,2.54,.79);cyl(0x447f80,0,.66,0,2.24,.05)
 cyl(trim,0,1.41,0,.33,1.7);cyl(stone,0,1.99,0,1.07,.26);rock(trim,0,2.39,0,.32,.43,.32)
 props.push([-3,-48,2.56])
 for(const x of [-16,13,35,-48])for(const z of [-13,-33,-56]){
  base(x,height(x,z),z)
  cyl(iron,0,1.64,0,.06,3.35);box(iron,0,3.46,0,.37,.57,.37);box(0xe4c084,0,3.44,0,.39,.39,.39)
  shape(3,iron,0,3.85,0,.39,.36,.39)
 }
 // Dry stone garden walls step down with the hillside. Breaks at the
 // lanes keep the way to the church and square clear.
 for(const [a,b,z] of [[-60,-44,-49],[-37,-23,-50],[-15,-8,-72],[15,34,-74],[16,38,-49],[43,51,-47],[-59,-31,-42],[-12,-5,-78],[7,15,-78],[-58,-31,-24],[19,36,-23],[42,50,-23]]){
  for(let u=a;u<b;u+=1.2){
   const v=z+.48*sin(u*.32),y=height(u,v)
   base(u,y,v)
   box(0x9b866b,0,.32,0,1.26,1.48,.57)
   box(0xdac6a0,0,1.12,0,1.23,.16,.71)
   detail=1
   for(let j=0;j<4;j++)for(const side of [-1,1])box(pick([0xbdab8d,0xc0ad90,0xa1927d]),side*.3+.08*(j%2),j*.25+.1,.298,.574,.227,.08)
   if(rand()>.36){
    rock(pick([0x516331,0x354f32,0x607a42]),0,1.17,-.55,.93,.8,.82)
    if(rand()>.55)for(let k=0;k<6;k++)rock(pick([0xb94f63,0xac3b54]),rand()-.5,1.25+.4*rand(),.1,.17,.19,.16)
   }
  }
 }
 for(const [x,z] of [[-68,-12],[-66,-17],[-73,-20],[-70,-34],[-65,-49],[37,-11],[51,-11],[51,-28],[39,-25],[28,-25],[-31,-29],[-12,-29],[-9,-23],[-53,-35],[26,-57],[35,-53],[-31,-56],[45,-70],[49,-77],[28,-81],[-33,-90],[-20,-92],[-18,-83],[-16,-42],[51,-44]])tree(x,z,'orange')
 for(let j=0;j<26;j++){
  const x=rand()<.5?-77+rand()*11:69+rand()*15
  tree(x,-20-rand()*82,j%3?'cypress':'orange')
 }
 // Bougainvillea, lean-to porches and washing lines.
 for(const [i,[x,z,w,d,n,a]] of homes.entries()){
  base(x,height(x,z),z,a)
  const side=i%2?1:-1
  if(i%3!==1){
   const r=side*(w*.5-.2)
   box(oak,r,1.5,d*.5+.35,.14,3,.12)
   for(let j=0;j<13;j++){
    const u=r-side*Math.max(0,j-6)*.27,y=Math.min(3.21,.43+j*.48)
    rock(pick([0x3f582b,0x556b33]),u,y,d*.5+.36,.49,.59,.46)
    if(j>2)rock(pick([0xa82d53,0xb14b64,0xd66a7a]),u+.26*sin(j),y+.17,d*.5+.68,.34,.31,.23)
   }
  }
  if(i%4===0){
   for(const k of [-1,1])box(oak,k*w*.43,1.4,d/2+2.6,.15,3,.15)
   for(let j=0;j<16;j++)box(oak,(j-7.5)*w/17,2.95,d/2+1.4,.15,.13,3.15,.09)
   box(oak,0,2.83,d/2+2.6,w,.16,.18)
  }
  if(i%4===1&&n===2){
   box(iron,0,4.68,d/2+1.17,w,.036,.03)
   for(let j=0;j<4;j++)box([trim,0x799498,0x9d6947,trim][j],(j-1.5)*1.01,4.21,d/2+1.18,.74,.96,.04,.12)
  }
 }
 // Quay bollards and stacked fish crates beside the entrance.
 for(const x of [-14,-9,-5,5,9,14,18,24,29]){
  const z=-5.4
  base(x,height(x,z),z)
  cyl(iron,0,.32,0,.17,.64);cyl(iron,0,.68,0,.26,.12)
 }
 for(const x of [-7,-6,5,6,7,14]){
  const z=-6.8
  base(x,height(x,z),z,.05*x)
  for(let j=0;j<(x%2?2:1);j++){
   box(oak,0,.29+.57*j,0,.89,.54,.73)
   for(let k=0;k<3;k++)box(0xbd8b55,0,.12+j*.57+.175*k,.38,.91,.134,.05)
   for(const s of [-1,1])box(0xe4c088,s*.37,.28+.57*j,.42,.076,.57,.07)
  }
 }
 const mat=new T.MeshLambertMaterial()
 const chunks=[]
 for(const {kind,items,detail} of batches.values()){
  const m=new T.InstancedMesh(geo[kind],mat,items.length)
  items.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,new T.Color(col))})
  m.computeBoundingSphere();m.castShadow=m.receiveShadow=true
  root.add(m);chunks.push({m,detail})
 }
 const focus=new T.Vector3()
 function update(pos){
  root.visible=Math.hypot(pos.x-2110,pos.z-1660,pos.y)<1250
  if(!root.visible)return
  const [u,v]=local(pos.x,pos.z);focus.set(u,pos.y,v)
  for(const {m,detail} of chunks){
   const b=m.boundingSphere,d=focus.distanceTo(b.center)-b.radius
   m.visible=!detail||d<85;m.castShadow=d<43
  }
 }
 function contact(p,limit=true){
  let [u,v]=local(p.x,p.z)
  if(limit){
   u=max(-88,min(88,u));v=max(-113,min(46,v))
  }
  for(const [x,z,w,d,a,roof] of walls){
   if(!limit&&p.y>roof)continue
   const X=(u-x)*cos(a)-(v-z)*sin(a),Z=(v-z)*cos(a)+(u-x)*sin(a)
   const dx=w+.37-abs(X),dz=d+.37-abs(Z)
   if(dx<=0||dz<=0)continue
   if(dx<dz){u+=Math.sign(X||1)*dx*cos(a);v-=Math.sign(X||1)*dx*sin(a)}
   else {u+=Math.sign(Z||1)*dz*sin(a);v+=Math.sign(Z||1)*dz*cos(a)}
  }
  if(limit)for(const [x,z,r] of props){
   const l=hypot(u-x,v-z)
   if(l<r+.25&&l>.00001){u+=(u-x)*(r+.25-l)/l;v+=(v-z)*(r+.25-l)/l}
  }
  ;[p.x,p.z]=world(u,v)
 }
 function floor(x,z){
  const [u,v]=local(x,z)
  return onPier(u,v)?max(ground(x,z),deck(v)):seabed(x,z)
 }
 return {update,contact,floor,walls}
}
