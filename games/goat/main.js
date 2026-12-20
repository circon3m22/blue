import {paintIsland,gardens,breeze} from './bay.js'
import {battle} from './battle.js'
import {hud,icon} from './hud.js'
hud()
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {makeFilter} from './post.js'
const {sin,cos,PI,abs,sqrt,hypot,max,min}=Math, tau=2*PI,V=T.Vector3
let seed=557
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)]
const renderer=new T.WebGLRenderer({antialias:true}),canvas=renderer.domElement
document.body.append(canvas)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),perspective=new T.PerspectiveCamera(48,1,.06,160),filter=makeFilter(renderer)
const overhead=new T.OrthographicCamera(-1,1,1,-1,.06,160),heading=PI/5,elevation=.715
let camera=overhead,fixed=true,span=9.7
try{fixed=localStorage.getItem('goat-view')!=='orbit'}catch{}
scene.background=new T.Color(0xffe6bb)
scene.fog=new T.FogExp2(0xffbda2,.018)
scene.add(new T.HemisphereLight(0xffdeed,0xc17ac3,1.63))
const sun=new T.DirectionalLight(0xffde9d,2.62)
sun.position.set(-21,22,6);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:78})
const shadowSize=matchMedia("(pointer:coarse)").matches?1024:2048
sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.normalBias=.018;sun.shadow.bias=-.0002
scene.add(sun)
function group(p,x=0,y=0,z=0){
 const g=new T.Group();p.add(g);g.position.set(x,y,z);return g
}
const world=group(scene),mats=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,18,14),rock=new T.DodecahedronGeometry(1),round=new RoundedBoxGeometry(1,1,1,3,.32)
function mesh(p,geo,color,x,y,z,w=1,h=1,d=1){
 if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.86,side:T.DoubleSide}))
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
const fur=0xc56a30,honey=0xe38b43,cream=0xffebc6,dark=0x291822,red=0xe43d26
const dog=group(scene),body=group(dog,0,.54),head=group(body,0,.54,.055),legs=[],arms=[],eyes=[],ears=[]
ball(body,fur,0,.015,0,.304,.38,.245)
ball(body,cream,0,0,.095,.23,.32,.178)
mesh(head,round,honey,0,0,0,.96,.78,.79)
ball(head,cream,0,-.214,.274,.36,.175,.174)
const tail=group(body,0,-.08,-.17)
for(let i=0;i<13;i++){
 const a=i*.34
 ball(tail,i>7?cream:honey,.07+.12*sin(a*.6),.21*(1-cos(a)),-.13-.19*sin(a),.106,.108,.11)
}
for(const s of [-1,1]){
 const ear=group(head,s*.312,.26,0);ears.push(ear);ear.rotation.z=-s*.22
 for(const [color,r,z,h] of [[fur,.198,0,.47],[cream,.116,.085,.29]]){
   const tip=tube(ear,color,0,h*.5,z,.027,r,h,3);tip.scale.z*=.86;tip.rotation.y=PI
 }
 ball(head,cream,s*.255,-.142,.29,.196,.146,.143)
 ball(head,cream,s*.207,.132,.386,.084,.032,.019).rotation.z=s*.16
 const eye=group(head,s*.205,.028,.394);eyes.push(eye)
 ball(eye,dark,0,0,0,.065,.078,.036)
 ball(eye,0xffffff,-.017,.027,.031,.019,.021,.009)
 for(let j=0;j<3;j++)ball(head,0x985434,s*(.168+j*.039),-.167+.026*(j%2),.438-j*.004,.009,.009,.009)
 const leg=group(dog,s*.143,.34,0);legs.push(leg)
 ball(leg,fur,0,-.112,0,.108,.168,.108);ball(leg,cream,0,-.245,.04,.12,.099,.156)
 const arm=group(body,s*.28,.176,0);arms.push(arm)
 ball(arm,honey,0,-.16,0,.105,.18,.108);ball(arm,cream,0,-.29,.018,.099,.096,.105)
 for(let j=0;j<5;j++)ball(head,dark,s*j*.021,-.207-.014*sin(PI*j/4),.45,.017,.013,.012)
}
ball(head,dark,0,-.125,.447,.1,.062,.059)
ball(head,0x925c51,-.029,-.104,.497,.031,.011,.007)
ball(body,red,0,.24,0,.356,.108,.31)
const scarf=group(body,.15,.23,-.242)
mesh(scarf,round,red,0,0,-.225,.166,.064,.49)
ball(body,0xffac20,0,.2,.308,.064,.071,.032)
// Island surface, path and sea
const path=z=>1.9*sin(z*.44)-.16*z
const height=(x,z)=>.16*sin(x*.52)+.18*cos(z*.53)+.055*sin(x+z)+max(0,-z)*.072-max(0,hypot(x*.99,z+4)-14.8)*.72
function ground(){
 const geo=new T.PlaneGeometry(42,42,150,150).rotateX(-PI/2),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i)-4,y=height(x,z);pos.setXYZ(i,x,y,z)
   // Preserve the original island seed used to place the palms and flowers.
   if(y>=-.54){
     const d=min(abs(x-path(z)),abs(z+5+.13*x)+max(0,x+1),hypot(x-5,z+14)*.63)
     if(d>=1.17+rnd()*.4)rnd()
   }
   rnd()
 }
 geo.computeVertexNormals()
 const ground=new T.Mesh(geo,new T.MeshLambertMaterial({map:paintIsland(height,path)}));ground.receiveShadow=true;scene.add(ground)
}
ground()
for(let i=0;i<580;i++){
 const z=rnd()*26-17,x=path(z)+(i%2?1:-1)*(.72+rnd()*.67)
 blob(world,pick([0xffcf85,0xbd7d45,0xf2bc73]),x,height(x,z)+.018,z,.025+rnd()*.055,.019,.04)
}
const sea=new T.Mesh(new T.PlaneGeometry(240,240,200,200).rotateX(-PI/2),new T.ShaderMaterial({
 uniforms:{t:{value:0}},vertexShader:`uniform float t;varying vec3 p;void main(){p=position;p.y=-1.52+.09*sin(p.x*1.6+t)+.07*sin(p.z*2.+t*1.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform float t;varying vec3 p;void main(){
 float d=length(p.xz+vec2(0.,4.)),w=sin(p.z*5.+t*2.+sin(p.x*2.+t))+.52*sin(p.z*11.+p.x*1.2-t);
 vec3 c=mix(vec3(.09,.86,.68),vec3(.012,.28,.54),smoothstep(15.,29.,d));
 if(w>1.36||abs(d-17.5+sin(p.x+t)*.46)<.28)c=vec3(.79,1.,.96);
 c=mix(c,vec3(1.,.81,.59),smoothstep(23.,99.,isOrthographic?d:distance(cameraPosition,p)));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
scene.add(sea)
const sky=new T.Mesh(new T.SphereGeometry(120,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
fragmentShader:`varying vec3 v;void main(){vec3 n=normalize(v);vec3 c=mix(vec3(1.,.42,.25),vec3(.09,.37,.66),smoothstep(.015,.42,n.y));float h=distance(n,normalize(vec3(-.24,.222,-1.)));c+=vec3(1.,.68,.22)*(.22/(.1+h*9.)+1.-smoothstep(.067,.069,h));gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}))
scene.add(sky)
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
   const pt=(f,s)=>[len*f,up*f+sin(PI*f)*.62-f*f*.94-abs(s)*.18, s*.5*sin(PI*f)**.65]
   for(let i=0;i<15;i++)for(let s of [-1,1]){
     const a=i/15,b=(i+1)/15
     pts.push(...pt(a,0),...pt(b,0),...pt(min(1,b+.05),s),...pt(a,0),...pt(min(1,b+.05),s),...pt(a+.057,s))
   }
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.computeVertexNormals();mesh(leaf,geom,c,0,0,0)
 }
 for(let i=0;i<4;i++)ball(crown,0x603028,.22*cos(i*1.6),-.21,.22*sin(i*1.6),.17,.23,.17)
}
for(const [x,z] of [[-4.5,-1.7],[4.95,-4.7],[8,-6],[-6,-9],[10,2],[-9,2],[-4,7],[6,5],[-3,-14],[9,-11],[-12,-5],[2,9],[12,-2],[-10,-12]])palm(x,z,3.8+rnd()*2.2)
function house(x,z,angle,col){
 const g=group(world,x,height(x,z),z);g.rotation.y=angle
 obstacles.push([x,z,2.1,4.2])
 box(g,wood,0,.09,0,3.93,.92,3.1)
 for(let i=0;i<13;i++)box(g,i%3===0?0xffdea1:white,0,.6+i*.16,0,3.8,.153,2.92)
 for(const s of [-1,1]){
   for(const v of [-1,1])box(g,wood,s*1.84,1.44,1.45*v,.16,2.29,.17)
   for(let i=0;i<8;i++)box(g,wood,s*1.86,2.65+.135*i,0,.12,.14,2.76-i*.345)
   // A porthole on each gable catches the sky from the overhead camera.
   for(const [offset,r,color] of [[1.925,.58,wood],[1.966,.52,0xffd789],[2,.445,navy],[2.014,.378,0x297583]]){
     tube(g,color,s*offset,1.746,0,r,r,.06,20).rotation.z=PI/2
   }
   box(g,white,s*2.052,1.746,0,.06,.073,.82)
   box(g,white,s*2.052,1.746,0,.06,.82,.073)
   box(g,wood,s*2.04,1.08,0,.31,.14,1.44)
   for(let j=0;j<9;j++){
     const z=(j-4)*.154
     blob(g,0x157264,s*2.15,1.18,z,.13,.11,.14)
     blob(g,j%3?0xff653b:0xffe270,s*2.19,1.27+.064*cos(j*2),z,.077,.082,.08)
   }
   const roof=group(g,0,3.07,s*.92);roof.rotation.x=s*.61
   box(roof,wood,0,0,0,4.64,.15,2.31)
   for(let j=0;j<7;j++)for(let i=-8;i<=8;i++){
     const tint=new T.Color(col).multiplyScalar([.78,1.04,.91,1.27,1][(i*7+j*j+62)%5])
     const z=s*(j-3)*.338
     box(roof,tint.getHex(),i*.27+(j%2)*.065,.169,z,.263,.083,.326).rotation.x=-s*.12
     box(roof,0x71354b,i*.27+(j%2)*.065,.187,z+.153*s,.27,.068,.035)
   }
   for(const side of [-1,1])box(roof,0xffda8c,side*2.35,.13,0,.106,.23,2.49)
   box(roof,0xffdf99,0,.027,s*1.16,4.84,.086,.12)
   for(const t of [-1,1]){
     box(g,navy,1.16*s,1.59,1.48*t,.91,1,.12)
     box(g,0x429aaa,1.16*s,1.59,1.52*t,.76,.81,.07)
     box(g,white,1.16*s,1.59,1.56*t,.06,.87,.06)
     box(g,white,1.16*s,1.59,1.56*t,.78,.06,.06)
     box(g,col,1.16*s,1.08,1.56*t,1,.11,.31)
   }
 }
 // Painted shutters, planter boxes and signal pennants under the eaves.
 for(const side of [-1,1]){
   for(const a of [-1,1]){
     box(g,col,1.16*side+.565*a,1.59,1.53,.21,.97,.09)
     for(let k=0;k<6;k++)box(g,0xffd480,1.16*side+.565*a,1.25+k*.137,1.58,.18,.024,.039)
   }
   box(g,wood,1.16*side,1.01,1.68,1.04,.23,.26)
   for(let j=0;j<8;j++){
     const u=1.16*side-.46+j*.13
     blob(g,0x17866b,u,1.18,1.73,.14,.12,.14)
     blob(g,j%2?0xff425b:0xffbd30,u,1.26+.066*sin(j*4),1.81,.07,.07,.07)
   }
   box(g,wood,side*1.92,1.33,1.89,.12,2.33,.12)
 }
 for(let i=0;i<13;i++){
   const u=(i-6)*.29,y=2.21+.08*u*u
   rod(g,navy,new V(u-.16,y-.024*u,1.94),new V(u+.16,y+.024*u,1.94),.017)
   const color=[0xffcf33,0x19bbc0,0xff5960,0xffefb4][i%4]
   for(let k=0;k<4;k++)box(g,color,u,y-.05-.068*k,1.94,.229-k*.054,.073,.023)
 }
 box(g,navy,0,1.37,1.51,1.03,1.9,.13)
 box(g,col,0,1.34,1.59,.84,1.78,.09);ball(g,0xffbf39,.28,1.25,1.68,.06,.06,.06)
 for(let i=0;i<3;i++)box(g,wood,0,.38-i*.15,1.7+i*.24,1.36,.18,.38)
}
house(-6,-5,.62,0xe53e43);house(8,-1,-1.15,0x147a91);house(-5,4,2.3,0xda5024)
const tower=group(world,4.5,height(4.5,-14)-.5,-14)
obstacles.push([4.5,-14,1.51,9])
for(let i=0;i<5;i++)tube(tower,i%2?red:white,0,.73+1.46*i,0,1.34-i*.125,1.465-i*.125,1.47,32)
for(let i=0;i<3;i++){
 const w=group(tower);w.rotation.y=-.7+i*.68
 box(w,navy,0,2.5+i*1.78,1.24-i*.155,.43,.83,.16)
 box(w,0xffc951,0,2.5+i*1.78,1.33-i*.155,.29,.67,.06)
}
box(tower,navy,0,1.13,1.43,.93,1.76,.21)
tube(tower,navy,0,7.36,0,1.42,1.12,.32)
tube(tower,0xffb636,0,8.12,0,.65,.65,1.24)
for(let i=0;i<16;i++){
 const p=group(tower);p.rotation.y=i*tau/16
 box(p,navy,1.32,7.81,0,.043,.66,.05)
 box(p,navy,1.32,8.11,0,.065,.067,.56)
 if(!(i%2))box(p,navy,.68,8.1,0,.081,1.33,.092)
}
tube(tower,red,0,9.17,0,.13,1.07,.88)
tube(tower,navy,0,9.89,0,.04,.063,.87)
const lamp=ball(tower,0xffeca3,0,8.12,0,.69,.52,.69)
lamp.material=new T.MeshBasicMaterial({color:0xfffbc3})
for(let i=0;i<18;i++){
 const a=i*2.4,x=cos(a)*42,z=sin(a)*42
 for(let j=0;j<6;j++){
   const h=3+(i%4)*2+rnd()*1.1,r=1.5+rnd()*1.8,b=.86+rnd()*1.8
   ball(world,0xffddb4,x+j*1.84,h,z,r,b,2)
   ball(world,0xffb794,x+j*1.84,h-.65,z,r*1.45,b*.59,2.1)
 }
 if(i%3===1)for(let j=0;j<5;j++)blob(world,0x48677f,x+j*2,-2,z,4,2+rnd()*6,5)
}
for(let i=0;i<2300;i++){
 const x=rnd()*32-16,z=rnd()*32-20,y=height(x,z)
 if(y<-.94||abs(x-path(z))<1.46||abs(z+5+.13*x)<1.07&&x<1)continue
 if(i%11===0){
   const r=.21+rnd()*.63
   blob(world,pick([0x17886c,0x117165,0x5aaa49]),x,y,z,r,r*.75,r*.87)
 }else if(i%4===0){
   const c=pick([0xffab0c,0xff5d30,0xfff6d8,0xff6291])
   for(let j=-1;j<2;j++){
     const a=x+j*.13,b=z+rnd()*.12,h=.14+rnd()*.13
     box(world,0x538524,a,y+h*.45,b,.022,h+.12,.022)
     blob(world,c,a,y+h,b,.083,.067,.084)
     blob(world,0xffd534,a,y+h+.052,b,.038,.029,.038)
   }
 }else{
   const m=blob(world,pick([0x278c63,0x8ad668,0xadd844]),x,y+.08,z,.074,.14+rnd()*.14,.06)
   m.rotation.z=rnd()-.5
 }
}
for(let i=0;i<230;i++){
 const a=i*2.4,r=17+rnd()*4
 blob(world,pick([0x585669,0xb28770,0x705669]),sin(a)*r,-1.57,cos(a)*r-4,.36+rnd(),rnd()*1.34,.4+rnd())
}
gardens({world,group,blob,box,rod,height,path})
const wind=breeze(scene)
// Bake static geometry into spatial batches with vertex colours.
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
world.updateMatrixWorld()
const chunks=new Map()
world.traverse(m=>{
 if(!m.isMesh)return
 const g=m.geometry.clone().applyMatrix4(m.matrixWorld),p=new V().setFromMatrixPosition(m.matrixWorld)
 const k=Math.floor(p.x/10)+','+Math.floor(p.z/10)+','+!!g.index
 const cs=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<cs.length;i+=3)m.material.color.toArray(cs,i)
 if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(cs,3))
 g.deleteAttribute('uv')
 if(!chunks.has(k))chunks.set(k,[])
 chunks.get(k).push(g)
})
world.clear()
const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
// Cut away only foreground scenery projecting over the player's silhouette.
const reveal={value:0}
mat.onBeforeCompile=shader=>{
 shader.uniforms.reveal=reveal
 shader.fragmentShader='uniform float reveal;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(reveal>0.0 && vViewPosition.z<reveal-.48){
     float r=length(vViewPosition.xy-vec2(0.,-.12));
     float fade=smoothstep(.88,1.66,r);
     float mask=mod(floor(gl_FragCoord.x)+2.*floor(gl_FragCoord.y),4.);
     if(fade*4. < mask+.5)discard;
   }
 `)
}
for(const arr of chunks.values()){
 const m=new T.Mesh(mergeGeometries(arr),mat);world.add(m);m.castShadow=m.receiveShadow=true
}
chunks.clear()
const suns=[[path(-4),-4],[-3.4,-5],[path(-10),-10],[4.5,-11.6],[path(6),6]].map(([x,z])=>{
 const g=group(scene,x,height(x,z)+.88,z)
 tube(g,0xff9a0b,0,0,0,.244,.244,.091,12).rotation.x=PI/2
 for(let i=0;i<8;i++)box(g,0xffc218,.31*cos(i*PI/4),.31*sin(i*PI/4),0,.1,.049,.05).rotation.z=i*PI/4
 ball(g,0xffeca3,0,0,0,.18,.18,.062).material=lamp.material
 return g
})
const $=s=>document.querySelector(s),keys={},stick=$('#stick'),vel=new V()
let followY=0,yaw=0,tilt=-.034,dist=6.6,fly=false,mode=1,vY=0,jump=false,jx=0,jz=0,phase=0,time=0
const clamp=(v,a,b)=>min(b,max(a,v))
function setSpan(n){
 span=clamp(n,7,18)
 const aspect=innerWidth/innerHeight,h=span*.5*max(1,.75/aspect)
 Object.assign(overhead,{aspect,left:-h*aspect,right:h*aspect,top:h,bottom:-h})
 overhead.updateProjectionMatrix()
}
function resize(){
 perspective.aspect=innerWidth/innerHeight;perspective.updateProjectionMatrix()
 setSpan(span);renderer.setSize(innerWidth,innerHeight,false)
}
resize();addEventListener('resize',resize)
let paused=false,finished=false,firing=false,queued=false
const cursor=new T.Vector2()
let touch=matchMedia('(pointer:coarse)').matches
addEventListener('pointerdown',e=>{touch=e.pointerType==='touch';if(touch)cursor.manual=false},true)
const fight=battle({scene,group,ball,box,tube,rod,blob,arms,dog,height,obstacles,done:win=>pause(win?'Бухта спасена!':'Кнопик устал')})
function ui(){
 $('#fx').textContent='Графика · '+['3D','Пиксели','Крупные пиксели'][mode]
 $('#view').classList.toggle('on',fixed&&!fly)
 $('#view').setAttribute('aria-pressed',String(fixed&&!fly))
 $('#cam').classList.toggle('on',fly)
 document.body.classList.toggle('flying',fly)
 $('#fast').innerHTML=icon(fly?'jump':'run');$('#fast').style.transform=fly?'rotate(180deg)':''
 $('#keys div').textContent=fly?'WASD  полёт   ·   Q / E  высота   ·   Мышь  обзор   ·   F  вернуться':'WASD  идти   ·   Shift  бег   ·   Пробел  прыжок   ·   ЛКМ  огонь   ·   G  граната   ·   R  магазин   ·   C  камера'+(fixed?'':'   ·   ПКМ  обзор')
 const n=suns.filter(s=>!s.visible).length;$('#count').textContent=n+' / 5'
}
function stop(){
 for(const k in keys)keys[k]=0
 jx=jz=0;stick.style.transform='';firing=queued=jump=false;fight.cancel()
}
function pause(title){
 paused=true;finished=!!title;stop()
 $('#menu').hidden=false;$('#resume').hidden=finished
 $('h2').textContent=title||'Пауза'
 $('#help').textContent=finished?'Собрано солнц '+$('#count').textContent:'Отбей атаки с земли и воздуха. Солнца лечат. Тяни гранату для прицела и отпускай для броска. Нажми на патроны для перезарядки.'
}
function resume(){paused=false;$('#menu').hidden=true}
function reset(){
 stop();fight.reset();finished=false;resume();cursor.manual=false
 dog.position.set(0,height(0,0),0);dog.rotation.y=-.14;vel.set(0,0,0)
 followY=dog.position.y;yaw=0;tilt=-.034;dist=6.6;vY=0;jump=false;fly=false;suns.forEach(s=>s.visible=true);ui()
}
reset()
$('#ammo').onclick=()=>{if(!paused&&!fly)fight.reload()}
$('#pause').onclick=()=>pause()
$('#resume').onclick=resume
$('#audio').onclick=()=>$('#audio').innerHTML=icon(fight.mute()?'sound':'mute')
$('#home').onclick=reset
$('#cam').onclick=()=>{
 stop()
 if(!fly&&fixed){
   perspective.position.copy(overhead.position)
   yaw=heading;tilt=elevation
 }
 fly=!fly;cursor.manual=false
 if(!fly)tilt=clamp(tilt,-.08,1.2)
 ui()
}
$('#view').onclick=()=>{
 stop();fixed=fly||!fixed;fly=false;cursor.manual=false
 try{localStorage.setItem('goat-view',fixed?'fixed':'orbit')}catch{}
 ui()
}
$('#fx').onclick=()=>{mode=(mode+1)%3;ui();if(paused)filter(scene,mode,camera)}
onkeydown=e=>{
 if(e.code==='Space')e.preventDefault()
 if(e.repeat)return
 if(e.code==='Escape'&&!finished){if(paused)resume();else pause();return}
 if(paused)return
 keys[e.code]=1
 if(e.code==='Space')jump=true
 if(e.code==='KeyC')$('#view').click()
 if(e.code==='KeyF')$('#cam').click()
 if(e.code==='KeyP')$('#fx').click()
 if(e.code==='KeyG'&&!fly)fight.start()
 if(e.code==='KeyR'&&!fly)fight.reload()
 if(e.code==='KeyJ'&&!fly)queued=true
}
onkeyup=e=>{keys[e.code]=0;if(e.code==='KeyG')fight.toss()}
onblur=()=>{if(!paused)pause()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused)pause()})
// Keep the game in control of touches, including Safari's double tap gesture.
document.addEventListener('dblclick',e=>e.preventDefault(),{passive:false})
document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
function drag(el,start,move,stop,cancel=stop){
 let id=null
 el.onpointerdown=e=>{
   if(id!==null||paused)return
   e.preventDefault();id=e.pointerId;el.setPointerCapture(id);start(e)
 }
 el.onpointermove=e=>{if(id===e.pointerId)move(e)}
 el.onpointerup=e=>{if(id===e.pointerId){id=null;stop(e)}}
 el.onpointercancel=el.onlostpointercapture=e=>{if(id===e.pointerId){id=null;cancel(e)}}
 el.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
}
let sx,sy,rotating=false,middle=false
function aim(e){cursor.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);cursor.manual=true}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.addEventListener('pointermove',e=>{if(!fly&&!rotating&&e.pointerType==='mouse')aim(e)})
function finishCamera(cancel){
 if(middle){if(cancel)fight.cancel();else fight.toss()}
 middle=rotating=firing=false
}
drag(canvas,e=>{
 rotating=fly||e.pointerType!=='mouse'||e.button===2
 if(rotating){cursor.manual=false;sx=e.clientX;sy=e.clientY}
 else if(e.button===0){aim(e);firing=queued=true}
 else if(e.button===1){middle=true;aim(e);fight.start()}
},e=>{
 if((fixed&&!fly)||!rotating||pinch){sx=e.clientX;sy=e.clientY;return}
 yaw-=(e.clientX-sx)*.007;tilt=clamp(tilt+(e.clientY-sy)*.006,fly?-1.48:-.65,1.48);sx=e.clientX;sy=e.clientY
},()=>finishCamera(false),()=>finishCamera(true))
drag($('#fire'),()=>{cursor.manual=false;firing=queued=true},()=>{},()=>firing=false,()=>firing=queued=false)
let gx,gz
function aimToss(e){
 const x=e.clientX-gx,z=e.clientY-gz
 if(hypot(x,z)>12)fight.drag(x,z)
}
drag($('#toss'),e=>{
 gx=e.clientX;gz=e.clientY;cursor.manual=false;fight.start()
},aimToss,e=>{aimToss(e);fight.toss()},()=>fight.cancel())
// Pinch requires two fingers starting on the world. Exclude buttons and
// require a deliberate change in separation before adjusting the scene.
let pinch=0,pinching=false
function clearPinch(){pinch=0;pinching=false}
const separation=touches=>hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY)
canvas.addEventListener('touchstart',e=>{
 clearPinch()
 if(e.targetTouches.length===2)pinch=separation(e.targetTouches)
},{passive:true})
canvas.addEventListener('touchmove',e=>{
 if(e.targetTouches.length!==2||!pinch)return
 e.preventDefault()
 const d=separation(e.targetTouches)
 if(d<20||(!pinching&&abs(d-pinch)<14))return
 if(pinching){
   if(fixed&&!fly)setSpan(span*pinch/d);else dist=clamp(dist*pinch/d,2.2,13)
 }
 pinch=d;pinching=true
},{passive:false})
canvas.addEventListener('touchend',clearPinch)
canvas.addEventListener('touchcancel',clearPinch)
canvas.onwheel=e=>{
 e.preventDefault()
 if(e.ctrlKey||fly)return
 if(fixed)setSpan(span+e.deltaY*.008);else dist=clamp(dist+e.deltaY*.005,2.2,13)
}
function joy(e){
 const r=$('#pad').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,k=max(35,hypot(x,y))
 jx=x/k;jz=y/k;stick.style.transform='translate('+jx*35+'px,'+jz*35+'px)'
}
drag($('#pad'),joy,joy,()=>{jx=jz=0;stick.style.transform=''})
for(const id of ['up','fast'])drag($('#'+id),()=>{keys[id]=1;if(id==='up')jump=true},()=>{},()=>keys[id]=0)
const clock=new T.Clock()
function frame(){
 const dt=min(.05,clock.getDelta());if(paused){requestAnimationFrame(frame);return}
 time+=dt
 const high=fixed&&!fly
 camera=high?overhead:perspective
 scene.fog.density=high?.0045:.018
 const x=jx+(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0)
 const z=jz+(keys.KeyS||keys.ArrowDown||0)-(keys.KeyW||keys.ArrowUp||0)
 const dir=new V(x,0,z).applyAxisAngle(new V(0,1,0),high?heading:yaw).divideScalar(max(1,hypot(x,z)))
 const pos=dog.position
 if(fly){
   camera.position.addScaledVector(dir,dt*(keys.ShiftLeft?12:5))
   camera.position.y+=dt*5*((keys.KeyE||keys.up||keys.Space||0)-(keys.KeyQ||keys.fast||0))
   camera.position.clamp(new V(-36,-1,-36),new V(36,31,36))
   camera.position.y=max(camera.position.y,height(camera.position.x,camera.position.z)+.24)
   dir.set(0,0,0)
 }
 vel.lerp(dir.multiplyScalar(keys.ShiftLeft||keys.fast?5.7:3.1),1-Math.exp(-dt*13))
 pos.addScaledVector(vel,dt)
 for(const [a,b,r] of obstacles){
   const dx=pos.x-a,dz=pos.z-b,d=hypot(dx,dz)||.001
   if(d<r+.25){pos.x=a+dx*(r+.25)/d;pos.z=b+dz*(r+.25)/d}
 }
 const rad=hypot(pos.x,pos.z+4)
 if(rad>16.2){pos.x*=16.2/rad;pos.z=(pos.z+4)*16.2/rad-4}
 const grounded=vY===0&&!jump
 if(jump&&!fly&&vY===0)vY=5.8
 jump=false
 const floor=height(pos.x,pos.z)
 vY-=dt*16;pos.y+=vY*dt
 if(grounded||pos.y<=floor||vY<0&&pos.y-floor<.075){pos.y=floor;vY=0}
 const speed=vel.length(),power=min(1,speed*.45)
 if(speed>.08){
   const a=Math.atan2(vel.x,vel.z)-dog.rotation.y
   dog.rotation.y+=Math.atan2(sin(a),cos(a))*(1-Math.exp(-dt*16))
 }
 phase+=dt*(6+speed*2.7)
 body.position.y=.54+.012*sin(time*3)+power*.055*abs(sin(phase))
 body.rotation.x=.075*power;body.rotation.z=power*.04*cos(phase)
 head.rotation.y=.095*sin(time*1.6)*(1-power);head.rotation.z=.057*sin(time*2.3)
 tail.rotation.z=.7*sin(time*5+phase*.28);scarf.rotation.x=.19*sin(time*9)-.16
 for(let i=0;i<2;i++){
   const k=i?1:-1
   legs[i].rotation.x=vY?k*.72:k*sin(phase)*power*.85
   arms[i].rotation.x=-legs[i].rotation.x*.84;arms[i].rotation.z=k*(vY?1.1:.14)
   ears[i].rotation.x=.082*sin(time*4+i)+power*.13*sin(phase*2)
   eyes[i].scale.y=max(.07,min(1,abs((time%3.8)-3)*13))
 }
 for(const s of suns)if(s.visible){
   s.rotation.y=time*2;s.position.y=height(s.position.x,s.position.z)+.91+.13*sin(time*3+s.position.x)
   if(!fly&&s.position.distanceTo(pos)<1.32){s.visible=false;fight.heal();ui()}
 }
 const orbit=fly?tilt:max(-.08,tilt)
 const back=new V(sin(yaw)*cos(orbit),sin(orbit),cos(yaw)*cos(orbit))
 reveal.value=0
 if(high){
   followY+=(floor-followY)*(1-Math.exp(-dt*12))
   const target=new V(pos.x,followY+1.04,pos.z)
   const offset=new V(sin(heading)*cos(elevation),sin(elevation),cos(heading)*cos(elevation))
   camera.position.copy(target).addScaledVector(offset,24)
   camera.lookAt(target)
   reveal.value=24-(pos.y-followY)*sin(elevation)
 }else if(!fly){
   followY+=(floor+(pos.y-floor)*.38-followY)*(1-Math.exp(-dt*12))
   const target=new V(pos.x,followY+min(1.47,.85+dist*.1),pos.z)
   let limit=dist
   for(const [a,b,r,h] of obstacles){
     const u=(a-pos.x)*sin(yaw)+(b-pos.z)*cos(yaw),v=(a-pos.x)*cos(yaw)-(b-pos.z)*sin(yaw)
     if(u>0&&abs(v)<r&&target.y+u*Math.tan(orbit)<height(a,b)+h)limit=min(limit,max(2.05,(u-sqrt(r*r-v*v)-.18)/cos(orbit)))
   }
   camera.position.copy(target).addScaledVector(back,limit)
   camera.position.y=max(camera.position.y,height(camera.position.x,camera.position.z)+.25)
   // Pitch above the horizon without putting the camera underground.
   target.y+=limit*Math.tan(orbit-tilt)
   camera.lookAt(target)
 }else camera.lookAt(camera.position.clone().sub(back))
 wind(time);sky.position.copy(camera.position);sea.material.uniforms.t.value=time
 camera.updateMatrixWorld()
 fight.step(dt,{camera,fly,cursor,touch,fire:firing||queued||keys.KeyJ,moving:speed>.1||jump||vY!==0});queued=false
 filter(scene,mode,camera);requestAnimationFrame(frame)
}
frame()
