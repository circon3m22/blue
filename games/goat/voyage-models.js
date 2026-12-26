import * as T from 'three'
import {box,rod,rock,group,batch,snow,gold,wood,bark,plant,painted} from './winter-art.js'
const {sin,cos,PI,abs}=Math
const teal=0x11657a,glass=0x25445d,iron=0x192138,red=0xe74732,chrome=0xb1c3c6,cream=0xffe6aa
function wire(g,a,b,sag=.4,r=.018){
 let last=a
 for(let j=1;j<=10;j++){
   const u=j/10,v=a.map((x,k)=>x+(b[k]-x)*u-(k===1?sag*sin(PI*u):0))
   rod(g,iron,last,v,r);last=v
 }
}
function ring(g,x,y,z,r){
 for(let j=0;j<20;j++){
   const p=i=>[x+cos(i*PI/10)*r,y+sin(i*PI/10)*r,z]
   rod(g,j%5===0?snow:red,p(j),p(j+1),r*.27)
 }
}
function light(g,x,y,z,color=0xffedb2,power=2,range=4){
 const lamp=new T.PointLight(color,power,range)
 g.add(lamp);lamp.position.set(x,y,z)
 return lamp
}
export function coach(root){
 const bus=group(root),hull=group(bus),wheels=[],doors=[]
 // Lower body stops at the boarding well on the kerb side.
 box(hull,iron,0,.49,0,8.48,.24,1.94)
 box(hull,teal,0,.92,.16,8.56,.83,2.1)
 box(hull,cream,0,1.51,.16,8.56,.43,2.1)
 box(hull,glass,0,2.17,.16,8.48,1.07,2.04)
 box(hull,0xf19532,0,2.78,0,8.54,.35,2.48)
 box(hull,snow,0,2.99,0,8.41,.14,2.45)
 for(const s of [-1,1]){
   for(const [x,w] of (s<0?[[-1.16,6.23],[3.72,1.12]]:[[0,8.55]])){
     for(const [y,h,c] of [[.85,.7,teal],[.63,.045,chrome],[1.24,.09,red],[1.41,.25,cream],[1.58,.075,gold]])
       box(hull,c,x,y,s*1.225,w,h,.115)
   }
   for(let j=0;j<8;j++){
     if(j===6&&s<0)continue
     const x=-3.71+j*1.058
     box(hull,cream,x,2.13,s*1.21,1.062,1,.1)
     box(hull,iron,x,2.13,s*1.27,.99,.99,.045)
     box(hull,j<7?0xffbe64:glass,x,2.13,s*1.3,.898,.9,.03)
     if(j<7){
       box(hull,0xffe59a,x,2.4,s*1.32,.88,.34,.018)
       box(hull,0x704635,x-.17,1.88,s*1.337,.38,.4,.018)
       if(j%3!==1)rock(hull,0x674342,x+.07,2.09,s*1.34,.173,.206,.023)
       box(hull,0xc16440,x+.36,2.18,s*1.34,.104,.75,.029)
     }
     box(hull,iron,x,2.39,s*1.36,.94,.045,.02)
     box(hull,0xffefd5,x-.25,2.18,s*1.365,.037,.39,.01).rotation.z=-.49
   }
   for(const x of [-2.83,2.97]){
     const w=group(bus,x,.55,s*1.21)
     for(const [r,z,c] of [[.557,0,iron],[.38,.165,chrome],[.31,.19,glass],[.188,.22,teal]])
       rod(w,c,[0,0,(z-.23)*s],[0,0,z*s],r,r,20)
     for(let i=0;i<8;i++)box(w,cream,.24*cos(i*PI/4),.24*sin(i*PI/4),s*.21,.055,.055,.05)
     batch(w);wheels.push(w)
     box(hull,iron,x-.58,.52,s*1.19,.07,.61,.29)
   }
   for(let i=0;i<9;i++)box(hull,iron,-4+i*.105,.9,s*1.296,.057,.37,.025)
   for(let i=0;i<3;i++){
     box(hull,0x124659,-1.69+i*1.1,.89,s*1.29,.993,.45,.02)
     box(hull,teal,-1.69+i*1.1,.89,s*1.31,.96,.417,.02)
     box(hull,chrome,-1.69+i*1.1,1.02,s*1.33,.16,.045,.02)
   }
   rod(hull,iron,[4,2.61,s*1.22],[4.3,2.42,s*1.69],.033)
   box(hull,iron,4.31,2.22,s*1.69,.13,.43,.22)
   box(hull,chrome,4.26,2.17,s*1.69,.08,.28,.19)
   box(hull,iron,4.29,2.08,s*.568,.13,1.16,1.11)
   box(hull,glass,4.37,2.08,s*.568,.045,1.04,1.01)
   box(hull,0x60859a,4.402,2.46,s*.568,.02,.22,1)
   rod(hull,iron,[4.43,1.57,s*.36],[4.43,1.89,s*.82],.023)
   for(let j=0;j<2;j++){
     const z=s*(.818+j*.255)
     rod(hull,chrome,[4.22,.96,z],[4.38,.96,z],.141,.141,12)
     rod(hull,cream,[4.38,.96,z],[4.4,.96,z],.1)
   }
   box(hull,gold,4.32,2.83,s*1.02,.08,.095,.15)
   box(hull,red,-4.29,.97,s, .1,.36,.175)
   box(hull,iron,0,3.21,s*.87,5.4,.047,.05)
   for(let x=-2.6;x<=2.7;x+=1.3)box(hull,iron,x,3.14,s*.87,.052,.23,.05)
   const leaf=group(bus,2.55+s*.61,0,-1.29)
   box(leaf,teal,-s*.302,1.51,0,.61,2.22,.093)
   box(leaf,iron,-s*.302,1.77,-.052,.51,1.58,.037)
   box(leaf,glass,-s*.302,1.77,-.076,.413,1.42,.022)
   box(leaf,gold,-s*.11,1.37,-.1,.035,.56,.035)
   batch(leaf);doors.push(leaf)
 }
 for(let j=0;j<3;j++)box(hull,chrome,2.55,.18+j*.175,-1.45+j*.24,1.22,.095,.29)
 box(hull,iron,2.55,1.6,-.93,1.25,2.12,.09)
 box(hull,0xe29b4d,2.55,1.59,-.99,1.01,2.04,.04)
 box(hull,chrome,4.32,.56,0,.23,.18,2.6)
 for(let i=0;i<6;i++)box(hull,iron,4.3,.79+i*.075,0,.065,.044,1.19)
 box(hull,red,4.36,1.23,0,.08,.18,.16)
 for(let i=0;i<4;i++){
   box(hull,[red,teal,wood,bark][i],-2+i*1.14,3.3,0,1.07,.53,.98)
   for(const s of [-1,1])box(hull,iron,-2+i*1.14+s*.31,3.32,0,.054,.54,1)
   box(hull,snow,-2+i*1.14,3.61,0,1.02,.057,.92)
 }
 batch(hull)
 light(bus,4.93,1.04,0,0xffd18e,12,8)
 const doorLight=light(bus,2.55,1.72,-1.64)
 const beams=new T.MeshBasicMaterial({color:0xfff49e,transparent:true,opacity:.09,depthWrite:false,blending:T.AdditiveBlending})
 for(const s of [-1,1]){
   box(bus,new T.MeshBasicMaterial({color:0xfff1bd}),4.41,.96,s*.94,.02,.165,.39)
   const beam=new T.Mesh(new T.ConeGeometry(1.13,6,16,1,true),beams)
   beam.rotation.z=PI/2-.13;beam.position.set(7.25,.61,s*.94);bus.add(beam)
 }
 return {bus,drive(x,f){
   bus.position.x=x
   for(const w of wheels)w.rotation.z=-x/.55
   doors.forEach((v,i)=>v.rotation.y=(i?-1:1)*1.5*f)
   doorLight.intensity=f*4
 }}
}
// Chine, rubbing strake and bulwark share the same curved stations.
function hull(g,scale,color){
 const stations=[[-7,1.51],[-6.56,1.82],[-5,1.93],[1,1.98],[3.4,1.91],[5.16,1.64],[6.26,1.19],[7.35,.61],[8,.025]]
 const levels=[[-1,.61,iron],[-.37,.88,red],[.29,.94,color],[1.55,1,iron],[1.69,1.02,cream],[1.83,1.02,color],[2.04,1,snow]]
 const p=(j,k,s)=>{
   const [x,w]=stations[j],[y,b]=levels[k]
   return [x*scale,(y+Math.max(0,x-3)**2*.022)*scale,w*b*s*scale]
 }
 const pos=[],rgb=[]
 function panel(a,b,c,d,ink){
   const col=new T.Color(ink)
   for(const v of [a,b,c,a,c,d]){pos.push(...v);rgb.push(col.r,col.g,col.b)}
 }
 for(let j=1;j<stations.length;j++){
   for(let k=1;k<levels.length;k++)for(const s of [-1,1])
     panel(p(j-1,k-1,s),p(j,k-1,s),p(j,k,s),p(j-1,k,s),levels[k-1][2])
   panel(p(j-1,6,-1),p(j,6,-1),p(j,6,1),p(j-1,6,1),wood)
 }
 for(const j of [0,8])panel(p(j,0,1),p(j,6,1),p(j,6,-1),p(j,0,-1),color)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,painted);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh)
}
export function cargo(g,x,y,z){
 const c=group(g,x,y,z)
 box(c,0xee8733,0,0,0,.96,.72,.84)
 for(const s of [-1,1]){
   box(c,iron,s*.33,0,0,.076,.77,.89)
   box(c,cream,0,0,s*.43,.46,.48,.026)
   box(c,red,0,0,s*.46,.113,.36,.03);box(c,red,0,0,s*.46,.36,.113,.03)
   box(c,bark,0,s*.31,0,1,.065,.878)
 }
 batch(c);return c
}
export function vessel(root){
 const ship=group(root),g=group(ship)
 hull(ship,1,teal)
 for(let i=0;i<16;i++)box(g,i%2?wood:0xb26b40,-1.6,2.05,i*.211-1.6,10.36,.045,.204)
 for(const s of [-1,1]){
   for(let i=0;i<14;i++){
     const x=i-6.5,z=s*(1.79-Math.max(0,x-3)**2*.074),y=2.1+Math.max(0,x-3)**2*.022
     if(s>0&&i===9)continue
     rod(g,chrome,[x,y-.08,z],[x,y+.72,z],.034)
     if(i!==13&&!(s>0&&i===8))for(const h of [.33,.71]){
       const f=Math.max(0,x-2)**2
       rod(g,h>.5?cream:iron,[x,y+h,z],[x+1,2.1+h+f*.022,s*(1.79-f*.074)],.03)
     }
     if(i>1&&i<11){
       rod(g,chrome,[x,1.15,s*1.74],[x,1.15,s*2],.171,.171,12)
       rod(g,iron,[x,1.15,s*2],[x,1.15,s*2.03],.119)
     }
   }
   for(const x of [-4,-1,3]){
     rod(g,iron,[x,2.8,s*1.78],[x,1.34,s*2.03],.022)
     rod(g,iron,[x,.79,s*2.04],[x,1.52,s*2.04],.17)
   }
   for(const [x,y,w] of [[-2.06,2.97,5.68],[-1.08,4.58,3.48]]){
     if(s>0)box(g,snow,x,y,0,w,1.73,2.86)
     if(s>0)box(g,red,x,y+.82,0,w+.36,.18,3.36)
     for(let j=0;j<(w>5?6:4);j++){
       const u=x-w/2+.5+j*.856
       box(g,iron,u,y+.21,s*1.452,.741,.726,.078)
       box(g,0xffb451,u,y+.23,s*1.504,.602,.56,.057)
       box(g,cream,u,y+.4,s*1.54,.59,.19,.016)
     }
   }
   ring(g,-3.18,2.93,s*1.6,.34);ring(g,.24,2.93,s*1.6,.34)
   wire(g,[-.12,8.18,0],[6.98,3.57,s*.56],.65)
   wire(g,[-.12,8.4,0],[-6,3,s*1.56],.46)
   if(s>0)for(let j=0;j<4;j++)box(g,glass,.701,4.72,-1+j*.67,.13,.79,.53)
   rod(g,iron,[6.68,2.41,s*.75],[6.68,3.25,s*.75],.083)
   rod(g,chrome,[6.68,3.25,s*.75],[7.87,3.39,0],.044)
 }
 for(let j=0;j<8;j++)box(g,wood,-5.56+j*.25,2.13+j*.225,0,.28,.12,.87)
 rod(g,iron,[-3.72,3.79,0],[-3.72,6.16,0],.54)
 rod(g,red,[-3.72,4.49,0],[-3.72,5.78,0],.57)
 rod(g,snow,[-3.72,4.95,0],[-3.72,5.31,0],.58)
 rod(g,iron,[-.12,5.38,0],[-.12,8.94,0],.09,.043)
 for(const y of [6.4,7.44])box(g,cream,-.12,y,0,.09,.08,2.16)
 for(const z of [-1,1])box(g,z>0?red:0x3dcc88,-.12,6.54,z,.15,.23,.16)
 box(g,snow,-.12,8.91,0,.14,.23,.14)
 for(let j=0;j<3;j++)box(g,wood,4.4,2.43+j*.66,-.67,1.83,.64,1.03)
 for(const x of [3.87,4.92])box(g,iron,x,3.13,-.67,.074,2.08,1.08)
 batch(g)
 const flag=group(ship,-.12,8.46,0)
 box(flag,red,-.82,0,0,1.58,.56,.055);box(flag,cream,-.82,0,0,1.6,.12,.065);batch(flag)
 const radar=group(ship,-1.95,5.9,0)
 box(radar,iron,0,-.17,0,.13,.64,.13);box(radar,chrome,0,.14,0,.21,.23,1.57);batch(radar)
 light(ship,1.38,4,1.6,0xffab5b,7,6)
 const load=cargo(ship,3.99,2.53,.81)
 cargo(ship,5.15,2.61,.61)
 return {ship,flag,radar,load}
}
export function port(root){
 const pier=group(root)
 for(let i=0;i<27;i++)box(pier,i%3?wood:0xa05536,2.4,1.19,4.4+i*.44,4.8,.31,.423)
 for(let i=0;i<6;i++)for(const x of [.18,4.61]){
   const z=4.62+i*2
   rod(pier,bark,[x,-2,z],[x,1.96,z],.167)
   rod(pier,cream,[x,1.77,z],[x,1.83,z],.19)
   if(i<5)wire(pier,[x,1.83,z],[x,1.83,z+2],.25,.04)
 }
 for(let i=0;i<14;i++)box(pier,wood,2.41,2.04-i*.057,1.8+i*.204,1.42,.12,.19)
 for(const x of [1.71,3.11]){
   for(let j=0;j<3;j++)rod(pier,chrome,[x,2-j*.34,1.8+j*1.3],[x,2.8-j*.34,1.8+j*1.3],.038)
   rod(pier,chrome,[x,2.8,1.8],[x,2.12,4.4],.042)
 }
 for(const x of [-23,-17,-11,-5,11,17,23]){
   box(pier,glass,x,.28,10,5.9,1,12)
   const h=4+sin(x)
   box(pier,x%3?0x954438:teal,x,h*.5,9,5.8,h,6)
   for(let i=0;i<5;i++){
     box(pier,gold,x-2+i,h-.87,5.96,.68,.96,.1)
     box(pier,iron,x-2+i,h-.88,5.88,.72,.093,.1)
   }
   for(const s of [-1,1])box(pier,snow,x+s*1.5,h+.41,9,3.2,.26,6.6).rotation.z=-s*.32
   for(let j=0;j<5;j++)box(pier,bark,x,h+j*.16,6,5.7-j*1.17,.17,.12)
 }
 for(const x of [-14,12]){
   for(const s of [-1,1])rod(pier,red,[x+s*1.6,.6,5],[x+s*.21,11,5],.18)
   rod(pier,gold,[x+2,9,6],[x-4,12,0],.18)
   wire(pier,[x-4,12,0],[x,11,5],.13,.052)
   rod(pier,iron,[x-4,12,0],[x-4,5,0],.038)
   box(pier,iron,x-4,5,0,.41,.62,.41)
   box(pier,gold,x,8,5,1.98,1.56,1.66)
   box(pier,glass,x,8.31,5,2.06,.53,1.71)
 }
 batch(pier)
 cargo(pier,.99,1.77,7);cargo(pier,3.97,1.77,9)
 return pier
}
export function valley(scene){
 const forest=group(scene),trees=new T.InstancedMesh(plant('fir',1),painted,54),o=new T.Object3D()
 box(forest,snow,0,-.55,0,145,1,100)
 for(let i=0;i<54;i++){
   o.position.set((i%27)*3-39,-.27,i<27?5+abs(sin(i)*5):-9-abs(sin(i)*6))
   o.scale.setScalar(.68+.32*sin(i*3.86));o.rotation.y=i*2.4;o.updateMatrix();trees.setMatrixAt(i,o.matrix)
 }
 for(let i=0;i<26;i++){
   const x=i*3-37
   rock(forest,0xc1dbf7,x,-.18,4.6,3,.7+sin(i)*.27,1.72)
   if(abs(x)>5)rock(forest,snow,x,-.22,-4.8,3,.96+sin(i)*.3,1.96)
 }
 for(let j=-4;j<=4;j++){
   const x=j*9
   rod(forest,bark,[x,0,3.2],[x,6.1,3.2],.087)
   box(forest,bark,x,5.56,3.2,.17,.17,1.42)
   for(const z of [2.67,3.76])wire(forest,[x,5.64,z],[x+9,5.64,z],.64)
 }
 batch(forest);forest.add(trees)
 return forest
}
