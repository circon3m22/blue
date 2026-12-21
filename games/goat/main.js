import {shrubs} from './shrubs.js'
import {cottages} from './cottages.js'
import {selector} from './weapons.js'
import {height,drift} from './coast.js'
import {beach} from './beach.js'
import {audioScene} from './sound.js'
import {lighting,ocean} from './lighting.js'
import {paintIsland,gardens,breeze} from './bay.js'
import {battle} from './battle.js'
import {hud,icon} from './hud.js'
hud()
import * as T from 'three'
import {knopik} from './knopik.js'
import {topCamera,frameTop,followSun,portraitScale} from './retro-camera.js'
import {makeFilter} from './post.js'
const {sin,cos,PI,abs,sqrt,hypot,max,min}=Math, tau=2*PI,V=T.Vector3
let seed=557
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(rnd()*a.length)]
const renderer=new T.WebGLRenderer({antialias:true}),canvas=renderer.domElement
document.body.append(canvas)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),perspective=new T.PerspectiveCamera(48,1,.06,160),filter=makeFilter(renderer)
const overhead=topCamera(),heading=PI/5,elevation=.803
let camera=overhead,fixed=true,span=9.1
try{fixed=localStorage.getItem('goat-view')!=='orbit'}catch{}
scene.background=new T.Color(0xffe6bb)
scene.fog=new T.FogExp2(0xffbda2,.018)
scene.add(new T.HemisphereLight(0xbde9ff,0xff99a1,1.62))
const sun=new T.DirectionalLight(0xffde9d,2.94)
sun.position.set(-21,22,6);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:78})
const shadowSize=matchMedia("(pointer:coarse)").matches?1024:2048
sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.normalBias=.018;sun.shadow.bias=-.0002
sun.shadow.camera.updateProjectionMatrix()
const moveSun=followSun(sun,sun.position.clone())
scene.add(sun,sun.target)
function group(p,x=0,y=0,z=0){
 const g=new T.Group();p.add(g);g.position.set(x,y,z);return g
}
const light=lighting(),audio=audioScene()
const world=group(scene),mats=new Map(),cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,18,14),rock=new T.DodecahedronGeometry(1)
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
const red=0xe43d26
const {dog,body,head,tail,legs,arms,eyes,ears}=knopik(scene)
const parts=[...dog.children],pivot=group(dog,0,.79,0),rig=group(pivot,0,-.79,0)
rig.add(...parts)
let rollRequest=false,roll=0,rest=0,swim=false,wet=false,wakeTime=0
const rollDir=new V()
// Island surface, path and sea
const path=z=>1.9*sin(z*.44)-.16*z
function ground(){
 const geo=new T.PlaneGeometry(72,72,288,288).rotateX(-PI/2),pos=geo.attributes.position
 for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)))
 geo.computeVertexNormals()
 const ground=new T.Mesh(geo,light.apply(new T.MeshLambertMaterial({map:paintIsland(height,path)})));ground.receiveShadow=true;scene.add(ground)
}
ground()
for(let i=0;i<580;i++){
 const z=rnd()*26-17,x=path(z)+(i%2?1:-1)*(.72+rnd()*.67)
 blob(world,pick([0xffcf85,0xbd7d45,0xf2bc73]),x,height(x,z)+.018,z,.025+rnd()*.055,.019,.04)
}
const reefs=[]
const sky=new T.Mesh(new T.SphereGeometry(120,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}`,
fragmentShader:`varying vec3 v;
void main(){
 vec3 n=normalize(v);
 // Sunset bands with the edge of the disc cut by low haze.
 float h=clamp(n.y,0.,1.);
 float band=mix(h,floor(h*68.)/68.,.66);
 vec3 c=mix(vec3(1.,.48,.204),vec3(.86,.201,.233),smoothstep(.0,.21,band));
 c=mix(c,vec3(.185,.104,.38),smoothstep(.18,.48,band));
 c=mix(c,vec3(.035,.154,.369),smoothstep(.42,.85,band));
 vec3 sun=normalize(vec3(-.32,.095,1.));
 float d=distance(n,sun);
 float halo=exp(-d*6.);
 c+=vec3(.69,.325,.075)*halo;
 vec2 q=n.xz/max(.015,h+.019);
 float cloud=sin(q.x*.62+sin(q.y))+cos(q.y*.91+q.x*.45)+.45*sin(q.y*2.+q.x*1.72);
 float veil=smoothstep(.014,.092,h)*(1.-smoothstep(.23,.44,h));
 c=mix(c,vec3(.453,.165,.265)+halo*vec3(.5,.3,.2),smoothstep(1.05,1.18,cloud)*veil*.62);
 float bars=smoothstep(.039,.041,h)-smoothstep(.044,.046,h)
   +smoothstep(.056,.057,h)-smoothstep(.059,.060,h);
 c=mix(c,mix(vec3(1.,.59,.18),vec3(1.,1.,.684),smoothstep(.02,.117,h)),
       (1.-smoothstep(.068,.070,d))*(1.-bars));
 gl_FragColor=vec4(c,1.);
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
for(const [x,z] of [[-8.75,-1.55],[4.95,-4.7],[8,-6],[-6,-9],[12.7,1.45],[-9,2],[-7.63,8.4],[7.7,5],[-3,-14],[9,-11],[-12,-5],[2,9],[12,-2],[-10,-12]])palm(x,z,3.8+rnd()*2.2)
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
 const a=i*2.4,x=cos(a)*64,z=sin(a)*64
 for(let j=0;j<6;j++){
   const h=3+(i%4)*2+rnd()*1.1,r=1.5+rnd()*1.8,b=.86+rnd()*1.8
   ball(world,0xffddb4,x+j*1.84,h,z,r,b,2)
   ball(world,0xffb794,x+j*1.84,h-.65,z,r*1.45,b*.59,2.1)
 }
 if(i%3===1)for(let j=0;j<5;j++)blob(world,0x48677f,x+j*2,-2,z,4,2+rnd()*6,5)
}
for(let i=0;i<2300;i++){
 const x=rnd()*32-16,z=rnd()*32-20,y=height(x,z)
 if(homes.near(x,z)||y<-.72||z>10.9||abs(x-path(z))<1.46||abs(z+5+.13*x)<1.07&&x<1)continue
 if(i%11===0){
   const r=.21+rnd()*.63
   blob(world,pick([0x17886c,0x117165,0x5aaa49]),x,y-.08,z,r*.56,r*.42,r*.7)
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
 if(cos(a)*r>5)continue
 const stone=blob(world,pick([0x585669,0xb28770,0x705669]),sin(a)*r,-1.57,cos(a)*r-4,.36+rnd(),rnd()*1.34,.4+rnd())
 if(stone.scale.y>.12)reefs.push(stone)
}
const furniture=beach({world,group,box,tube,rod,blob,ball,palm,height,obstacles,reefs,rnd})
const sea=ocean(reefs)
scene.add(sea)
gardens({world,group,blob,box,rod,height,path,homes})
const wind=breeze(scene)
const bushes=shrubs({scene,height,path,homes,obstacles,light,audio})
// Bake static geometry into spatial batches with vertex colours.
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
world.updateMatrixWorld()
const chunks=new Map()
world.traverse(m=>{
 if(!m.isMesh)return
 const g=m.geometry.clone().applyMatrix4(m.matrixWorld),p=new V().setFromMatrixPosition(m.matrixWorld)
 let parent=m.parent
 while(parent&&!parent.userData.layer)parent=parent.parent
 const layer=parent?.userData.layer||0
 const k=layer+','+Math.floor(p.x/10)+','+Math.floor(p.z/10)+','+!!g.index
 const cs=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<cs.length;i+=3)m.material.color.toArray(cs,i)
 if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(cs,3))
 if(!g.attributes.flex)g.setAttribute('flex',new T.BufferAttribute(new Float32Array(g.attributes.position.count),1))
 g.deleteAttribute('uv')
 if(!chunks.has(k))chunks.set(k,[])
 chunks.get(k).push(g)
})
world.clear()
const mat=light.apply(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true)
for(const [key,arr] of chunks){
 const m=new T.Mesh(mergeGeometries(arr),mat);m.customDepthMaterial=light.depth;world.add(m);m.castShadow=m.receiveShadow=true
 const layer=parseInt(key)
 const parts=layer<0?furniture.parts:homes.parts
 parts.get(layer)?.push(m)
}
chunks.clear()
const suns=[[path(-4),-4],[-2.65,-5],[path(-10),-10],[4.5,-11.6],[path(6),6]].map(([x,z])=>{
 const g=group(scene,x,height(x,z)+.88,z)
 tube(g,0xff9a0b,0,0,0,.244,.244,.091,12).rotation.x=PI/2
 for(let i=0;i<8;i++)box(g,0xffc218,.31*cos(i*PI/4),.31*sin(i*PI/4),0,.1,.049,.05).rotation.z=i*PI/4
 ball(g,0xffeca3,0,0,0,.18,.18,.062).material=lamp.material
 return g
})
const $=s=>document.querySelector(s),keys={},stick=$('#stick'),vel=new V()
let roomZoom=0,followY=0,yaw=0,tilt=-.034,dist=6.6,fly=false,mode=1,vY=0,jump=false,jx=0,jz=0,phase=0,time=0
const clamp=(v,a,b)=>min(b,max(a,v))
function setSpan(n){
 span=clamp(n,7,18)
 const aspect=innerWidth/innerHeight,h=span*.5*max(1,.75/aspect)*portraitScale(aspect)
 frameTop(overhead,2*h,aspect)
}
function resize(){
 perspective.aspect=innerWidth/innerHeight
 perspective.fov=2*Math.atan(Math.tan(24*PI/180)*portraitScale(perspective.aspect))*180/PI
 perspective.updateProjectionMatrix()
 setSpan(span);renderer.setSize(innerWidth,innerHeight,false)
}
resize();addEventListener('resize',resize)
let paused=false,finished=false,firing=false,queued=false
const cursor=new T.Vector2()
let touch=matchMedia('(pointer:coarse)').matches
addEventListener('pointerdown',e=>{touch=e.pointerType==='touch';if(touch)cursor.manual=false},true)
const fight=battle({audio,scene,group,ball,box,tube,rod,blob,arms,dog,head,height:homes.floor,obstacles,sea,bushes,furniture,homes,reefs,revive})
const wheel=selector(drag,fight.equip)
dog.traverse(part=>part.layers.enable(1))
let peaceful=false,walked=0
try{peaceful=localStorage.getItem('goat-peaceful')==='1'}catch{}
function setPeace(value){
 peaceful=value;fight.peaceful(value)
 $('#peace').textContent=value?'Без врагов · вкл':'Без врагов · выкл'
 $('#peace').setAttribute('aria-pressed',String(value))
 $('#peace').classList.toggle('on',value)
 try{localStorage.setItem('goat-peaceful',value?'1':'0')}catch{}
}
$('#peace').onclick=()=>setPeace(!peaceful)
function ui(){
 $('#fx').textContent='Графика · '+['3D','Пиксели','Крупные пиксели'][mode]
 $('#view').classList.toggle('on',fixed&&!fly)
 $('#view').setAttribute('aria-pressed',String(fixed&&!fly))
 $('#cam').classList.toggle('on',fly)
 document.body.classList.toggle('flying',fly)
 $('#fast').innerHTML=icon(fly?'jump':'run');$('#fast').style.transform=fly?'rotate(180deg)':''
 $('#keys div').textContent=fly?'WASD  полёт   ·   Q / E  высота   ·   Мышь  обзор   ·   F  вернуться':'WASD · Shift бег · Пробел прыжок · Q кувырок · ЛКМ атака · 1–4 оружие · G граната · R магазин · C камера'+(fixed?'':'   ·   ПКМ  обзор')
 const n=suns.filter(s=>!s.visible).length;$('#count').textContent=n+' / 5'
}
function stop(){
 wheel.cancel()
 for(const k in keys)keys[k]=0
 jx=jz=0;stick.style.transform='';firing=queued=jump=rollRequest=false;fight.cancel()
}
function pause(title){
 audio.pause(true);paused=true;finished=!!title;stop()
 $('#menu').hidden=false;$('#resume').hidden=finished
 $('h2').textContent=title||'Пауза'
 $('#help').textContent=finished?'Собрано солнц '+$('#count').textContent:'Солнца лечат. Оружие выбирай колесом мыши или веди палец от кнопки оружия. Для масштаба зажми Shift и крути колесо. На телефоне разведи два пальца.'
}
function resume(){audio.pause(false);paused=false;$('#menu').hidden=true}
function revive(actors){
 const p=dog.position
 let best=-Infinity,spot=p.clone()
 // Prefer the nearest open patch away from living enemies and deep water.
 for(const radius of [2.8,4,5.8,8,11])for(let i=0;i<32;i++){
   const a=i*tau/32,x=p.x+radius*sin(a),z=p.z+radius*cos(a)
   if(hypot(x,z-3)>31||height(x,z)<-1.06||homes.near(x,z,.19))continue
   if(obstacles.some(([u,v,r])=>hypot(u-x,v-z)<r+.55))continue
   const separation=actors.reduce((d,b)=>b.hp?min(d,hypot(x-b.p.x,z-b.p.z)):d,5)
   const score=separation-.42*radius
   if(score>best){best=score;spot.set(x,height(x,z),z)}
 }
 stop();vel.set(0,0,0);roll=rest=vY=0;swim=wet=false
 p.copy(spot);followY=p.y
}
function reset(){
 stop();roll=rest=0;rollRequest=swim=wet=false;fight.reset();finished=false;resume();cursor.manual=false
 dog.position.set(0,height(0,0),0);dog.rotation.y=.035;vel.set(0,0,0)
 followY=dog.position.y;yaw=0;tilt=-.034;dist=6.6;vY=0;jump=false;fly=false;suns.forEach(s=>s.visible=true);ui()
}
reset();setPeace(peaceful)
$('#ammo').onclick=()=>{if(!paused&&!fly)fight.reload()}
$('#pause').onclick=()=>pause()
$('#resume').onclick=resume
$('#audio').onclick=()=>$('#audio').innerHTML=icon(audio.mute()?'sound':'mute')
$('#home').onclick=reset
$('#shore').onclick=()=>{
 if(finished)reset()
 stop();fly=false;roll=rest=0;swim=wet=false;vel.set(0,0,0);vY=0
 dog.position.set(0,height(0,16),16);followY=dog.position.y
 cursor.manual=false;dog.rotation.y=0;yaw=PI;tilt=.16;dist=6.6;ui();resume()
}
$('#cam').onclick=()=>{
 stop()
 if(!fly&&fixed){
   // Match the visible scale when switching from the orthographic view.
   yaw=heading;tilt=elevation
   const target=dog.position.clone();target.y+=1
   const distance=overhead.top/overhead.zoom/Math.tan(perspective.fov*PI/360)
   perspective.position.copy(target).addScaledVector(overhead.position.clone().sub(target).normalize(),distance)
 }
 fly=!fly;cursor.manual=false;lastTap=null;photoDrag=null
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
 if(e.code==='Escape'&&fly&&!paused){$('#cam').click();return}
 if(e.code==='Escape'&&!finished){if(paused)resume();else pause();return}
 if(paused)return
 keys[e.code]=1
 if(e.code==='Space')jump=true
 if(e.code==='KeyQ'&&!fly)rollRequest=true
 if(!fly&&/^Digit[1-4]$/.test(e.code)){wheel.pick(+e.code.at(-1)-1);return}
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
let sx,sy,rotating=false,middle=false,photoDrag,lastTap
function aim(e){cursor.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);cursor.manual=true}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.addEventListener('pointermove',e=>{if(!fly&&!rotating&&e.pointerType==='mouse')aim(e)})
function finishCamera(cancel){
 if(middle){if(cancel)fight.cancel();else fight.toss()}
 if(photoDrag){
   jx=jz=0;photoDrag=null
 }
 middle=rotating=firing=false
}
drag(canvas,e=>{
 if(fly&&e.pointerType!=='mouse'){
   photoDrag={x:e.clientX,y:e.clientY,left:e.clientX<innerWidth*.45,t:performance.now()}
 }
 rotating=fly||e.pointerType!=='mouse'||e.button===2
 if(rotating){cursor.manual=false;sx=e.clientX;sy=e.clientY}
 else if(e.button===0){aim(e);firing=queued=true}
 else if(e.button===1){middle=true;aim(e);fight.start()}
},e=>{
 if(photoDrag&&photoDrag.left&&!pinch){
   const dx=e.clientX-photoDrag.x,dz=e.clientY-photoDrag.y,k=max(50,hypot(dx,dz))
   jx=dx/k;jz=dz/k;return
 }
 if((fixed&&!fly)||!rotating||pinch){sx=e.clientX;sy=e.clientY;return}
 yaw-=(e.clientX-sx)*.007;tilt=clamp(tilt+(e.clientY-sy)*.006,fly?-1.48:-.65,1.48);sx=e.clientX;sy=e.clientY
},e=>{
 const tap=photoDrag&&performance.now()-photoDrag.t<300&&hypot(e.clientX-photoDrag.x,e.clientY-photoDrag.y)<12&&!pinch
 finishCamera(false)
 if(!tap)return
 const now=performance.now()
 if(lastTap&&now-lastTap.t<370&&hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<40)$('#cam').click()
 else lastTap={x:e.clientX,y:e.clientY,t:now}
},()=>finishCamera(true))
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
 if(e.targetTouches.length===2){
   pinch=separation(e.targetTouches)
   if(fly){jx=jz=0;lastTap=photoDrag=null}
 }
},{passive:true})
canvas.addEventListener('touchmove',e=>{
 if(e.targetTouches.length!==2||!pinch)return
 e.preventDefault()
 const d=separation(e.targetTouches)
 if(d<20||(!pinching&&abs(d-pinch)<14))return
 if(pinching){
   if(fly)perspective.position.y+=(d-pinch)*.025
   else if(fixed)setSpan(span*pinch/d);else dist=clamp(dist*pinch/d,2.2,13)
 }
 pinch=d;pinching=true
},{passive:false})
canvas.addEventListener('touchend',clearPinch)
canvas.addEventListener('touchcancel',clearPinch)
canvas.onwheel=e=>{
 e.preventDefault()
 if(e.ctrlKey||fly)return
 if(!e.shiftKey){wheel.scroll(e.deltaY);return}
 if(fixed)setSpan(span+e.deltaY*.008);else dist=clamp(dist+e.deltaY*.005,2.2,13)
}
function joy(e){
 const r=$('#pad').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,k=max(35,hypot(x,y))
 jx=x/k;jz=y/k;stick.style.transform='translate('+jx*35+'px,'+jz*35+'px)'
}
drag($('#pad'),joy,joy,()=>{jx=jz=0;stick.style.transform=''})
for(const id of ['up','fast'])drag($('#'+id),()=>{keys[id]=1;if(id==='up')jump=true},()=>{},()=>keys[id]=0)
drag($('#roll'),()=>{if(!fly)rollRequest=true},()=>{},()=>{})
const clock=new T.Clock()
function frame(){
 const dt=min(.05,clock.getDelta());if(paused||wheel.open){requestAnimationFrame(frame);return}
 time+=dt
 const high=fixed&&!fly
 camera=high?overhead:perspective
 camera.photo=fly
 scene.fog.density=high?.0045:.018
 const x=jx+(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0)
 const z=jz+(keys.KeyS||keys.ArrowDown||0)-(keys.KeyW||keys.ArrowUp||0)
 const dir=new V(x,0,z).applyAxisAngle(new V(0,1,0),high?heading:yaw).divideScalar(max(1,hypot(x,z)))
 const pos=dog.position
 if(fly){
   camera.position.addScaledVector(dir,dt*(keys.ShiftLeft?12:5))
   camera.position.y+=dt*5*((keys.KeyE||keys.up||keys.Space||0)-(keys.KeyQ||keys.fast||0))
   camera.position.clamp(new V(-36,-1,-36),new V(36,31,36))
   camera.position.y=max(camera.position.y,-.54,height(camera.position.x,camera.position.z)+.24)
   dir.set(0,0,0)
 }
 rest=max(0,rest-dt)
 if(rollRequest&&!rest&&!fly&&!vY&&!swim){
   roll=.61;rest=1.04
   rollDir.copy(dir.lengthSq()>.02?dir.normalize():new V(sin(dog.rotation.y),0,cos(dog.rotation.y)))
   dog.rotation.y=Math.atan2(rollDir.x,rollDir.z)
   fight.cancel();audio.play(wet?'splash':'sand',pos,.55,.77)
 }
 rollRequest=false
 $('#roll').classList.toggle('cool',rest>0||swim)
 const rolling=roll>0
 roll=max(0,roll-dt)
 const cycle=rolling?1-roll/.61:0
 // Close the pose before rotating, hold it through the inversion, then
 // plant the feet and carry the last part of the impulse into the run.
 const tuck=T.MathUtils.smoothstep(cycle,0,.235)*(1-T.MathUtils.smoothstep(cycle,.775,1))
 const speedLimit=swim?2.45:(keys.ShiftLeft||keys.fast?5.7:3.1)*(wet?.72:1)
 if(rolling)vel.copy(rollDir).multiplyScalar(5.65+7.5*sin(PI*Math.sqrt(cycle))**2)
 else vel.lerp(dir.multiplyScalar(speedLimit),1-Math.exp(-dt*(swim?5:13)))
 pos.addScaledVector(vel,dt)
 if(wet&&!fly)drift(pos,dt,time,height(pos.x,pos.z),swim)
 for(const [a,b,r] of obstacles){
   const dx=pos.x-a,dz=pos.z-b,d=hypot(dx,dz)||.001
   if(d<r+.25){pos.x=a+dx*(r+.25)/d;pos.z=b+dz*(r+.25)/d}
 }
 const rad=hypot(pos.x,pos.z-3)
 if(rad>31.5){pos.x*=31.5/rad;pos.z=(pos.z-3)*31.5/rad+3}
 const room=homes.visit(pos,dt,high?heading:yaw)
 const bottom=homes.floor(pos.x,pos.z),water=sea.surface(pos.x,pos.z,time,bottom)
 const grounded=vY===0&&!jump
 if(jump&&!fly&&!rolling&&!swim&&vY===0)vY=5.8
 jump=false
 const floor=max(bottom,water-.82)
 vY-=dt*16;pos.y+=vY*dt
 if(grounded||pos.y<=floor||vY<0&&pos.y-floor<.075){pos.y=floor;vY=0}
 const entered=!wet&&pos.y<water-.06
 wet=water>pos.y+(wet?.01:.06)
 swim=wet&&water-pos.y>(swim?.63:.77)
 if(swim)roll=0
 if(wet&&(entered||time>wakeTime)){
   sea.wake(pos,entered?1.12:.59+vel.length()*.1);wakeTime=time+(vel.length()>.3?.22:.93)
   if(entered)audio.play('splash',pos,.46)
   if(entered||vel.length()>.6)fight.spray(pos,water,entered?12:5)
 }
 const speed=vel.length(),power=min(1,speed*.45)
 if(speed>.08){
   const a=Math.atan2(vel.x,vel.z)-dog.rotation.y
   dog.rotation.y+=Math.atan2(sin(a),cos(a))*(1-Math.exp(-dt*16))
 }
 phase+=dt*(6+speed*2.7)
 body.position.y=.54+.012*sin(time*3)+power*.055*abs(sin(phase))
 body.rotation.x=.075*power;body.rotation.z=power*.04*cos(phase)
 head.rotation.y=.095*sin(time*1.6)*(1-power);head.rotation.z=.057*sin(time*2.3)
 tail.rotation.z=.09*sin(time*5+phase*.28);tail.rotation.y=.27*sin(time*3+phase*.22)
 for(let i=0;i<2;i++){
   const k=i?1:-1
   legs[i].rotation.x=vY?k*.72:k*sin(phase)*power*.85
   arms[i].rotation.x=-legs[i].rotation.x*.84;arms[i].rotation.z=k*(vY?1.1:.14)
   ears[i].rotation.x=.082*sin(time*4+i)+power*.13*sin(phase*2)
   eyes[i].scale.y=max(.07,min(1,abs((time%3.8)-3)*13))
 }
 pivot.rotation.x=tau*(cycle-.099*sin(tau*cycle))
 pivot.position.y=.79+.156*sin(PI*cycle)-.196*tuck
 body.rotation.y=0;head.rotation.x=.97*tuck
 head.position.set(0,.616-.176*tuck,.035+.036*tuck)
 body.position.z=-.106*tuck
 for(const arm of arms){arm.scale.setScalar(1);arm.rotation.y=0}
 for(const leg of legs){leg.position.set(leg.position.x,.336+.118*tuck,.168*tuck)}
 if(rolling){
   body.position.y+=tuck*.034;body.rotation.x=.28*tuck
   tail.rotation.set(1.03*tuck,-.63*tuck,-.21*tuck)
   for(let i=0;i<2;i++){
     legs[i].rotation.x=legs[i].rotation.x*(1-tuck)-2.15*tuck
     arms[i].rotation.set(-1.86*tuck,0,(i?1:-1)*.14)
     ears[i].rotation.x-=1.23*tuck
     eyes[i].scale.y*=1-.88*tuck
   }
 }else{
   tail.rotation.x=swim?.53:0
   if(swim){
     body.rotation.x=.68;head.rotation.x=-.56;body.position.y=.7+.046*sin(phase)
     for(let i=0;i<2;i++){
       const k=i?1:-1
       legs[i].rotation.x=1.1+k*.37*sin(phase)
       arms[i].rotation.set(-1.65+k*.78*cos(phase),0,k*(.91+.51*sin(phase)))
     }
   }
 }
 for(const s of suns)if(s.visible){
   s.rotation.y=time*2;s.position.y=height(s.position.x,s.position.z)+.91+.13*sin(time*3+s.position.x)
   if(!fly&&s.position.distanceTo(pos)<1.32){s.visible=false;fight.heal();ui()}
 }
 roomZoom+=(Number(!!room)-roomZoom)*(1-Math.exp(-dt*6))
 const zoom=1+.56*roomZoom
 if(abs(overhead.zoom-zoom)>.0001){overhead.zoom=zoom;overhead.updateProjectionMatrix()}
 const orbit=fly?tilt:max(-.08,tilt)+roomZoom*max(0,.52-tilt)
 const back=new V(sin(yaw)*cos(orbit),sin(orbit),cos(yaw)*cos(orbit))
 if(high){
   followY+=(max(bottom,-2.16)-followY)*(1-Math.exp(-dt*12))
   const target=new V(pos.x,followY+1.04,pos.z)
   const pitch=elevation+.342*roomZoom
   const offset=new V(sin(heading)*cos(pitch),sin(pitch),cos(heading)*cos(pitch))
   camera.position.copy(target).addScaledVector(offset,32)
   camera.lookAt(target)
 }else if(!fly){
   followY+=(floor+(pos.y-floor)*.38-followY)*(1-Math.exp(-dt*12))
   const target=new V(pos.x,followY+min(1.47,.85+dist*.1),pos.z)
   let limit=dist+(min(4.5,dist)-dist)*roomZoom
   for(const [a,b,r,h,houseId] of obstacles){
     if(room&&room.base.id===houseId)continue
     const u=(a-pos.x)*sin(yaw)+(b-pos.z)*cos(yaw),v=(a-pos.x)*cos(yaw)-(b-pos.z)*sin(yaw)
     if(u>0&&abs(v)<r&&target.y+u*Math.tan(orbit)<height(a,b)+h)limit=min(limit,max(2.05,(u-sqrt(r*r-v*v)-.18)/cos(orbit)))
   }
   camera.position.copy(target).addScaledVector(back,limit)
   camera.position.y=max(camera.position.y,-.54,height(camera.position.x,camera.position.z)+.25)
   // Pitch above the horizon without putting the camera underground.
   target.y+=limit*Math.tan(max(-.08,tilt)-tilt)*(1-roomZoom)
   camera.lookAt(target)
 }else camera.lookAt(camera.position.clone().sub(back))
 bushes.update(dt,time,pos,vel,rolling)
 moveSun(fly?camera.position:pos)
 light.clock.value=time;light.paws.value.copy(pos);wind(time);sky.position.copy(camera.position);sea.material.uniforms.t.value=time
 camera.updateMatrixWorld()
 camera.waterline=wet?water+.05:-100
 // Skip the reflection pass only when even the far corners are inland.
 const radius=overhead.top*hypot(overhead.aspect,1.56)
 sea.visible=!high||hypot(pos.x,pos.z+4)+radius*1.35>14
 if(sea.visible)sea.updateWindow(camera)
 audio.tick(dt,fly?camera.position:pos,camera,obstacles)
 if(!fly){
   if(!vY)walked+=speed*dt
   if((!grounded&&!vY)||walked>.79){
     walked=0;audio.play(wet?'water':'sand',pos,!grounded?.47:.21+speed*.024,!grounded?.88:1)
   }
 }
 fight.step(dt,{camera,fly,rolling,swim,time,cursor,touch,fire:firing||queued||keys.KeyJ,moving:speed>.1||jump||vY!==0});queued=false
 filter(scene,mode,camera);requestAnimationFrame(frame)
}
frame()
