import * as T from 'three'
import {snowRandom} from '../snow/src/snow-random'
import {ease} from '../snow/src/snow-route'
import {GORGE_SLOPE,AVALANCHE_BANKS,AVALANCHE_BREAK,AVALANCHE_DURATION} from '../snow/src/gorge-avalanche'
import {ground,U} from './winter-land.js'

const {sin,cos,abs,max,sqrt}=Math
const lip=GORGE_SLOPE.x/U-1.38,axis=GORGE_SLOPE.y/U
// The head of the slide reaches each real deposit when SnowField creates it.
// The tail has to clear the cliff before the runout can settle.
const stops=[[0,AVALANCHE_BREAK],[.91,.88],
 ...AVALANCHE_BANKS.map(b=>[lip-b.x/U,b.at]),[6.1,2.52]]
function arrival(d){
 let i=1
 while(i<stops.length-1&&stops[i][0]<d)i++
 const [a,t]=stops[i-1],[b,v]=stops[i]
 return t+(v-t)*(d-a)/(b-a)
}
function fall(d){
 return 4.61*(1-ease(.06,1.07,d))+1.72*(ease(.06,1.07,d)-ease(1.07,2.09,d))
}
function center(d){return axis-.172*d+.123*sin(d*1.14)}

// Scalloped, feathered dust made once, shaded dark underneath. The camera
// faces these wisps only. The slab, rolling front and ejecta are solid 3D.
function plume(){
 const n=96,pixels=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x*2/n-1,v=y*2/n-1,k=(x+y*n)*4
   const f=.076*sin(9*u+sin(7*v)*3)+.052*cos(17*v-3*u)+.033*sin(28*u+17*v)+.018*cos(47*v)
   const r=sqrt(u*u+v*v)+f,light=ease(-.8,.73,v+f*2.35)
   pixels[k]=151+104*light;pixels[k+1]=188+67*light;pixels[k+2]=240+15*light
   pixels[k+3]=184*(1-ease(.07,.88,r))
 }
 const texture=new T.DataTexture(pixels,n,n)
 texture.colorSpace=T.SRGBColorSpace;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearFilter;texture.needsUpdate=true
 return texture
}

export function avalanche(scene,e,audio){
 const group=new T.Group()
 group.visible=false;scene.add(group)
 const rows=42,cols=18,count=(rows+1)*(cols+1)
 const surface=new T.BufferGeometry(),faces=[]
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
   const k=i*(cols+1)+j,l=k+cols+1
   faces.push(k,l,k+1,k+1,l,l+1)
 }
 surface.setIndex(faces)
 const attr=()=>new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const xyz=attr(),rgb=attr()
 surface.setAttribute('position',xyz);surface.setAttribute('color',rgb)
 const normals=new Float32Array(count*3)
 for(let i=1;i<normals.length;i+=3)normals[i]=1
 surface.setAttribute('normal',new T.BufferAttribute(normals,3))
 const sheet=new T.Mesh(surface,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide}))
 sheet.frustumCulled=false;sheet.castShadow=sheet.receiveShadow=true
 const snow=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshLambertMaterial({color:0xe6f4ff,flatShading:true}),404)
 snow.castShadow=snow.receiveShadow=true
 const dust=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:plume(),transparent:true,opacity:.41,color:0xe1ecfc,depthWrite:false}),88)
 snow.frustumCulled=dust.frustumCulled=false
 group.add(sheet,snow,dust)
 const rand=snowRandom(875401),tmp=new T.Object3D()
 const particles=Array.from({length:snow.instanceMatrix.count+dust.instanceMatrix.count},(_,i)=>{
   const mist=i>=snow.instanceMatrix.count
   const d=rand()**1.2*5.7
   return {mist,d,side:rand()*2-1,spin:rand()*6.28,delay:rand()*.78,rate:.68+rand()*.61,
     radius:mist?.5+rand()*.74:.024+.137*rand()**3}
 })
 const point=new T.Vector3()
 let cue=0
 return camera=>{
   const age=e.avalancheAge
   group.visible=age>=0&&age<AVALANCHE_DURATION
   if(!group.visible)return
   if(!cue){
     point.set(lip,ground(e,lip*U,axis*U)+4.63,axis)
     audio.play('cracky',point.clone(),.75,.69);cue++
   }
   if(cue===1&&age>1.18){
     audio.play('snow',point.set(lip-2.2,ground(e,(lip-2.2)*U,axis*U),axis).clone(),.84,.49)
     cue++
   }
   // The leading edge accelerates down the face, then spreads into a fan.
   // Fade each strip into the accumulated snow instead of shrinking the mass.
   const front=stops.findIndex(([d,t])=>t>age)
   let length=6.1
   if(front===0)length=.015
   if(front>0){
     const [a,t]=stops[front-1],[b,v]=stops[front]
     const f=(age-t)/(v-t)
     length=a+(b-a)*(front===1?f*f:f)
   }
   sheet.visible=age>=AVALANCHE_BREAK&&age<3.64
   if(sheet.visible){
     for(let i=0;i<=rows;i++){
       const d=length*i/rows,x=lip-d,base=fall(d),elapsed=age-arrival(d)
       const width=.84+.74*ease(0,5,d)+.12*sin(5*d-age*4)
       const height=(1-ease(.21,1.23,elapsed))*ease(0,.15,age-AVALANCHE_BREAK)
       const edge=ease(0,.58,length-d)
       for(let j=0;j<=cols;j++){
         const k=i*(cols+1)+j,s=j*2/cols-1,z=center(d)+s*width
         const bevel=(.43*s*s+.081*sin(11*s+age*7))*ease(.4,2.1,d)
         const curl=sin(9*d-26*age+2.6*sin(s*7+d))*.085+.063*cos(s*22+5*d-age*13)
         const arch=(1-s*s)*(.79+curl+.18*cos(s*9+d))
         const top=ground(e,x*U,z*U)+base
         const h=height*edge*arch
         xyz.setXYZ(k,x+bevel,top+h-(1-height*edge)*.24-.12*s**6,z)
         const shade=.415+.27*h+.51*curl
         rgb.setXYZ(k,shade,shade+.114,shade+.26)
       }
     }
     xyz.needsUpdate=rgb.needsUpdate=true
   }
   dust.count=snow.count=0
   for(const p of particles){
     const {d,side,spin,delay,rate,radius,mist}=p
     const t=age-arrival(d)-delay
     const life=mist?1.52:1.04
     if(t<=0||t>=life)continue
     const drift=rate*t*(mist?.77:1.64)
     const distance=d+drift,x=lip-distance
     const z=center(distance)+side*(.66+.084*d+drift*.54)
     const h=ground(e,x*U,z*U)
     const y=h+fall(distance)
     const fade=ease(0,.12,t)*(1-ease(life*.51,life,t))*(1-ease(3.49,4.43,age))
     if(mist){
       tmp.position.set(x,y+.27+rate*t+.17*sin(spin+3*t),z)
       tmp.quaternion.copy(camera.quaternion)
       tmp.rotateZ(spin+t*side)
       tmp.scale.setScalar(radius*fade*(.53+t*.8))
       tmp.updateMatrix();dust.setMatrixAt(dust.count++,tmp.matrix)
     }else{
       // Airborne fragments follow a ballistic arc until they hit the
       // slope, then bounce and roll with progressively smaller hops.
       const launch=ground(e,(lip-d)*U,center(d)*U)+fall(d)+.44
       const arc=launch+rate*t*2.25-7.5*t*t
       tmp.position.set(x,max(arc,y+abs(sin(t*11+spin))*.33*(1-t/life))+radius,z)
       tmp.rotation.set(t*9,spin,spin+t*rate*7)
       tmp.scale.set(radius*1.45*fade,radius*.73*fade,radius*fade)
       tmp.updateMatrix();snow.setMatrixAt(snow.count++,tmp.matrix)
     }
   }
   dust.instanceMatrix.needsUpdate=snow.instanceMatrix.needsUpdate=true
 }
}
