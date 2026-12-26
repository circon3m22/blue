import * as T from 'three'
import {snowRandom} from '../snow/src/snow-random'
import {props,HUT,ridgeY,inShelter,canStand} from '../snow/src/snow-map'
import {inStream,lakeIce,ease,routeAt,routePoint,ROUTE_LENGTH} from '../snow/src/snow-route'
import {SKI_START,skiApproachY,riverEdge,riverFarBank,RIVER_Y,inSkiCreek,skiSlope,skiIce} from '../snow/src/snow-ski-course'
import {roadY} from '../snow/src/snow-river-crossing'
import {frostMaterial,granite,woodland} from './winter-texture.js'
import {channel,brook} from './winter-brook.js'
import {plant,painted} from './winter-art.js'
const {abs,sin,cos,min,max,hypot,floor}=Math
export const U=36
const tile=288
// Integrate SNOW's fall line to get the mountain profile in metres.
const drop=[0]
for(let y=0;y<RIVER_Y;y+=12)drop.push(drop.at(-1)-.245*skiSlope(SKI_START.x,y+6).grade*12/U)
export const sea=drop.at(-1)
export function bed(x,y){
 if(y>RIVER_Y-140)return sea+.17*ease(riverFarBank(x),riverFarBank(x)+40,y)
 if(inShelter(x,y))return 0
 const i=max(0,floor(y/12)),grade=drop[i]+(drop[i+1]-drop[i])*max(0,y/12-i)
 const edge=ridgeY(x)-y,bank=ease(-32,206,edge)
 const roll=.45*sin(x/134+y/232)+.25*sin(y/63+x/101)+.15*cos(y/49-x/82)
 const level=ease(220,566,hypot(x-HUT.x,y-HUT.y))
 const valley=ease(230,907,abs(x-SKI_START.x))*ease(860,1650,y)*4.5
 const dunes=(.033*sin((y+x*.24)/9+sin(x/36))+.048*cos(y/19+x/54))*level
 return channel(x,y,grade+((roll+dunes*level+bank*(4.4+sin(x/94)*1.3))+valley)*(1-ease(RIVER_Y-646,RIVER_Y-140,y)))
}
export function ground(e,x,y){
 if(inShelter(x,y))return .055
 if(y>roadY-88&&y<roadY+88)return sea+.28
 return bed(x,y)+e.field.height(abs(x),y)/U
}
const buckets=new Map()
function addProp(p){
 const k=floor(p.x/tile)+':'+floor(p.y/tile)
 if(!buckets.has(k))buckets.set(k,[])
 buckets.get(k).push(p)
}
// Keep the playable corridors, cabin yard and ski gates clear. A second
// stem grows inside an existing solid or beyond the natural ridge.
const rand=snowRandom(925041)
for(const p of props){
 addProp(p)
 if(p.x>7560||p.y>2160)continue
 if(['tree','fir','tallFir','rock'].includes(p.kind)){
   const a=rand()*6.28,variant=floor(rand()*27)
   const x=p.x+cos(a)*15,y=p.y+sin(a)*15
   if(!canStand(x,y,5)&&rand()<.52)addProp({x,y,kind:'tree',scale:.54+rand()*.37,variant})
   for(let j=0;j<3;j++){
     const x=p.x+cos(a+j*1.1)*(24+rand()*43),y=p.y+sin(a+j*1.1)*(26+rand()*39)
     if(routeAt(x,y).distance>53&&!inStream(x,y)&&lakeIce(x,y)<.2)
       addProp({x,y,kind:j?'grass':'shrub',scale:.34+rand()*.57,variant:variant+j})
   }
 }
}
for(let x=-600;x<7410;x+=65+rand()*67){
 const y=ridgeY(x)-73-rand()*91
 addProp({x,y,kind:rand()<.34?'wall':'tree',scale:.61+rand()*.69,variant:floor(rand()*29)})
}
// Continue the trees into the off-map margin visible from the first bend.
for(let x=-480;x<0;x+=78)for(let y=890;y<1700;y+=91)
 addProp({x,y:y+rand()*39,kind:rand()<.56?'tree':'fir',scale:.48+rand()*.65,variant:floor(rand()*16)})
// Grow groups along the margins of the actual winding route. Leave the
// middle of the trail, the brook, frozen lake, and training obstacles legible.
for(let along=42;along<ROUTE_LENGTH-470;along+=34+rand()*53){
 const p=routePoint(along),side=rand()<.5?1:-1
 const offset=(62+rand()*114)*side
 for(let j=0;j<3;j++){
   const x=p.x+p.uy*offset+rand()*69-31,y=p.y-p.ux*offset+rand()*58-29
   if(routeAt(x,y).distance<55||lakeIce(x,y)>.18||inStream(x,y)||!canStand(x,y,6))continue
   const variant=Math.floor(rand()*6)
   addProp({x,y,kind:'understory',variant,scale:(.47+rand()*.65)*(j?.68:1.04)})
 }
}
// Scree fans below the two walls. Small fragments only, off the jump line.
for(const p of props){
 if(p.kind!=='wall'||p.x<3130||p.x>4220)continue
 const side=Math.sign(3740-p.x)
 for(let j=0;j<20;j++){
   const x=p.x+side*(76+rand()*74),y=p.y+rand()*173-87
   if(abs(x-3740)<83||routeAt(x,y).distance<73)continue
   addProp({x,y,kind:'rock',scale:.076+rand()**3*.44,variant:floor(rand()*6)})
 }
}
const white=new T.Color(0xf3fcff),packed=new T.Color(0x497eac),frost=new T.Color(0x97d6ef),pool=new T.Color(0x387899)
const tint=new T.Color(),scratch=new Float32Array(2)
function patch(e,x,y,step,material){
 const n=tile/step,w=n+1,unit=tile/U
 const geo=new T.PlaneGeometry(unit,unit,n,n).rotateX(-Math.PI/2)
 const pos=geo.attributes.position,col=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 const iceWeight=new T.BufferAttribute(new Float32Array(pos.count),1)
 geo.setAttribute('iceWeight',iceWeight);geo.setAttribute('color',col)
 const mesh=new T.Mesh(geo,material)
 mesh.receiveShadow=true
 mesh.position.set((x+tile/2)/U,0,(y+tile/2)/U)
 const base=new Float32Array(pos.count)
 // Bake ambient shading at the roots once per patch, outside the snow update.
 const contact=new Float32Array(pos.count)
 for(let u=x-tile;u<=x+tile;u+=tile)for(let v=y-tile;v<=y+tile;v+=tile){
   for(const p of buckets.get(u/tile+':'+v/tile)||[]){
     if(p.kind==='grass')continue
     const radius=(p.kind==='wall'?91:p.kind==='fir'?54:37)*p.scale
     if(p.x+radius<x||p.x-radius>x+tile||p.y+radius<y||p.y-radius>y+tile)continue
     const strength=p.kind==='fir'?.56:.41
     for(let j=max(0,floor((p.y-y-radius)/step));j<=min(n,(p.y-y+radius)/step);j++){
       for(let i=max(0,floor((p.x-x-radius)/step));i<=min(n,(p.x-x+radius)/step);i++){
         const r2=((x+i*step-p.x)**2+(y+j*step-p.y)**2)/(radius*radius)
         if(r2<1)contact[j*w+i]=max(contact[j*w+i],strength*(1-r2)**2)
       }
     }
   }
 }
 function update(rect){
   const a=rect?max(0,floor((rect.x-x)/step)):0,b=rect?min(n,Math.ceil((rect.x+rect.w-x)/step)):n
   const c=rect?max(0,floor((rect.y-y)/step)):0,d=rect?min(n,Math.ceil((rect.y+rect.h-y)/step)):n
   if(a>b||c>d)return
   for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
     const ix=i+j*w,X=x+i*step,Y=y+j*step
     if(!rect)base[ix]=bed(X,Y)
     e.field.readHeight(abs(X),Y,scratch)
     const h=scratch[0],h0=scratch[1]
     let height=base[ix]+h/U
     const bank=Y>RIVER_Y-100&&Y>riverEdge(X)&&Y<riverFarBank(X)
     const stream=inStream(X,Y)||(Y>7600&&inSkiCreek(X,Y))
     const lake=X<5700?lakeIce(X,Y):Y>4600&&Y<18500?skiIce(X,Y):0
     tint.copy(white).lerp(packed,min(.78,contact[ix]+max(0,h0-h)*.035+e.field.firmness(X,Y)*.27))
     iceWeight.setX(ix,bank&&e.riverRun&&Y>=e.riverRun.ice.top+12?0:bank?1:lake)
     if(stream)tint.copy(pool)
     else if(bank||lake)tint.lerp(frost,bank?1:lake)
     else if(Y>roadY-88)height=min(height,sea+.23)
     if(bank&&e.riverRun&&Y>=e.riverRun.ice.top-12)height=Y>=e.riverRun.ice.top+12?sea-1.6:sea-.015
     // Stitch fine vertices to the adjacent grid without skirts.
     pos.setY(ix,height);col.setXYZ(ix,tint.r,tint.g,tint.b)
   }
   if(step===6)for(let k=1;k<n;k+=2)for(const [i,s] of [[k,1],[n*w+k,1],[k*w,w],[k*w+n,w]])pos.setY(i,(pos.getY(i-s)+pos.getY(i+s))*.5)
   geo.computeVertexNormals()
   // Sample beyond the tile for a common normal at both LODs.
   const normal=geo.attributes.normal
   function seam(i,j){
     const u=x+i*step,v=y+j*step,index=i+j*w
     if(v>RIVER_Y&&v<riverFarBank(u))return
     const dx=ground(e,u-6,v)-ground(e,u+6,v),dz=ground(e,u,v-6)-ground(e,u,v+6)
     const length=hypot(dx,12/U,dz)
     normal.setXYZ(index,dx/length,12/U/length,dz/length)
   }
   for(let i=a;i<=b;i++){if(c===0)seam(i,0);if(d===n)seam(i,n)}
   for(let j=c;j<=d;j++){if(a===0)seam(0,j);if(b===n)seam(n,j)}
   pos.needsUpdate=col.needsUpdate=normal.needsUpdate=iceWeight.needsUpdate=true
   if(!rect){geo.computeBoundingSphere();geo.boundingSphere.radius+=2}
 }
 update()
 return {mesh,update,step,x,y,river:!!e.riverRun}
}
export function terrain(scene,e){
 const cache=new Map(),types=new Map(),falls=new Map()
 const brookView=brook(scene,e,U)
 const mat=frostMaterial(e),stone=granite(),branches=woodland()
 const matrix=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(),tmp=new T.Object3D()
 const glow=new T.MeshBasicMaterial({color:0xbe8aff,transparent:true,depthWrite:false})
 const trail=new T.InstancedMesh(new T.BoxGeometry(.115,.062,.28),glow,140)
 trail.frustumCulled=false;scene.add(trail)
 function guide(){
   const p=e.player,goal=e.goal(),t=e.time
   trail.count=0
   if(e.inside||e.cinematic||e.talking||e.chapter==='crossing'||e.chapter==='river')return
   const intro=e.stage!=='free',ski=e.chapter==='approach'&&!e.skiRun.spill
   if(!intro&&!goal)return
   const start=intro?routeAt(p.x,p.y).along:p.x
   const end=intro?ROUTE_LENGTH:ski?SKI_START.x:start+hypot(goal.x-p.x,goal.y-p.y)
   const f=d=>intro?routePoint(d):ski?{x:d,y:skiApproachY(d)}:goal
   let x=p.x,y=p.y,at=start
   glow.opacity=.24+.69*(.5+.5*cos(t*2.15))**2
   for(let i=0;i<125;i++){
     const q=f(min(end,at+24)),dx=q.x-x,dy=q.y-y,len=hypot(dx,dy)
     if(len<1)break
     const step=min(8,len)
     x+=dx/len*step;y+=dy/len*step
     if(i>1){
       tmp.position.set(x/U,ground(e,x,y)+.082,y/U)
       tmp.rotation.set(0,Math.atan2(dx,dy),0)
       tmp.scale.set(1+.48*sin(i*.36-t*6),1,1);tmp.updateMatrix()
       trail.setMatrixAt(trail.count++,tmp.matrix)
     }
     if(at+24>=end&&len<=8)break
     if(len<=31)at+=step
   }
   trail.instanceMatrix.needsUpdate=true
 }
 function flora(p){
   const tall=p.kind.startsWith('tall'),shrub=p.kind==='thicket'
   let kind=tall?p.kind.slice(4).toLowerCase():shrub?(p.variant%4?'shrub':'grass'):p.kind
   if(kind==='lamp'||kind==='wind')return
   const hash=(Math.imul(Math.round(p.x),13085237)^Math.imul(Math.round(p.y),35437601))>>>0
   const scale=p.scale*(tall?1.15:shrub?.62:1)*(kind==='fir'?.83+hash%39*.01:1)
   const y=ground(e,p.x,p.y),r=kind==='fir'||kind==='tree'||kind==='wall'?4.5:kind==='log'?6:1.75
   sphere.center.set(p.x/U,y+r*.7*scale,p.y/U);sphere.radius=r*scale*1.12
   // Include the projected footprint of casters at the screen boundary.
   if(!frustum.intersectsSphere(sphere)){
     if(r<3)return
     sphere.center.x+=r*scale*.9;sphere.center.z+=r*scale*.42;sphere.center.y=y
     if(!frustum.intersectsSphere(sphere))return
   }
   const bent=e.skiRun?.fallenShrubs.get(p)
   const fell=e.felled.has(p)
   if(fell&&!falls.has(p))falls.set(p,e.time)
   const age=falls.has(p)?e.time-falls.get(p):0
   if(fell&&age>1.3)kind='stump'
   const id=(hash+p.variant)%(kind==='fir'||kind==='rock'||kind==='understory'?6:kind==='tree'||kind==='wall'?5:kind==='shrub'?4:2),key=kind+id
   if(!types.has(key)){
     const m=new T.InstancedMesh(plant(kind,id),kind==='wall'||kind==='rock'?stone:kind==='log'?painted:branches,320)
     m.frustumCulled=false;m.count=0;m.receiveShadow=true
     m.castShadow=kind!=='grass'
     scene.add(m);types.set(key,m)
   }
   const batch=types.get(key)
   if(batch.count===320)return
   tmp.position.set(p.x/U,y-.04,p.y/U)
   tmp.rotation.set(0,kind==='log'?0:p.x*.54,0)
   if(fell&&age<=1.3)tmp.rotation.x=ease(0,.66,age)*1.56
   else if(kind==='tree'||kind==='fir')tmp.rotation.z=.023*sin(p.x+e.time*2.65)*e.stormForce
   tmp.scale.setScalar(scale)
   if(bent){
     const t=e.skiRun.seconds-bent.at
     tmp.rotation.z=bent.side*(1.17+.28*sin(t*12)*Math.exp(-t*3))
     tmp.scale.y*=.58
   }
   tmp.updateMatrix()
   batch.setMatrixAt(batch.count++,tmp.matrix)
 }
 function update(camera,focus){
   brookView(focus)
   mat.contactY=ground(e,e.player.x,e.player.y)
   frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   const dirty=e.field.takeDirty(),cx=floor(focus.x*U/tile),cy=floor(focus.z*U/tile)
   for(const [key,p] of cache){
     if(abs(p.x/tile-cx)>5||abs(p.y/tile-cy)>5||p.river!==!!e.riverRun&&p.y>RIVER_Y-tile){
       scene.remove(p.mesh);p.mesh.geometry.dispose();cache.delete(key);continue
     }
     p.mesh.visible=false
     for(const rect of dirty)p.update(rect)
   }
   for(const m of types.values())m.count=0
   for(let i=cx-5;i<=cx+5;i++)for(let j=cy-5;j<=cy+5;j++){
     const x=i*tile,y=j*tile,k=i+':'+j
     const X=x+tile/2,Y=y+tile/2
     const distance=hypot(X-focus.x*U,Y-focus.z*U)
     if(distance>1320)continue
     sphere.center.set(X/U,bed(X,Y)+2,Y/U);sphere.radius=9
     if(!frustum.intersectsSphere(sphere))continue
     const step=distance<370?6:12
     let p=cache.get(k)
     if(!p||p.step>step){
       if(p){scene.remove(p.mesh);p.mesh.geometry.dispose()}
       p=patch(e,x,y,step,mat);cache.set(k,p);scene.add(p.mesh)
     }
     p.mesh.visible=true
     for(const prop of buckets.get(k)||[])flora(prop)
   }
   for(const m of types.values()){
     m.visible=m.count>0
     if(m.visible)m.instanceMatrix.needsUpdate=true
   }
   guide()
 }
 return update
}
