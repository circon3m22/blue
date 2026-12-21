import {Box3,DoubleSide,Frustum,DynamicDrawUsage,InstancedMesh,Matrix4,MeshLambertMaterial,Group,Sphere,Vector3,Quaternion} from 'three'
import {makeAuthoredCrownGeometry} from './south-beach-forest.js'
import {SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import {SOUTH_AUTHORED_CROWNS} from './south-beach-authored-canopy-data.js'
import {keepAuthoredCrownOriginal} from './south-beach-authored-canopy-policy.js'

const TILE=80,STRIDE=7,FAR=2120
const labels=['Palm I','Palm II','Palm III','Almond','Hibiscus']
const footprint = new Box3(new Vector3(820,-15,2360),new Vector3(1680,90,3040))

export function decodeAuthoredCrownRows(){
 const text=atob(SOUTH_AUTHORED_CROWNS),bytes=Uint8Array.from(text,c=>c.charCodeAt(0)),data=new DataView(bytes.buffer)
 const values=new Float32Array(bytes.length/4)
 for(let i=0;i<values.length;i++)values[i]=data.getFloat32(i*4,true)
 return values
}

// Cheap geometric crowns use the source positions with no resort constructors,
// collisions, scoped shadows, reflective pass, photo textures or alpha sorting.
export function createAuthoredCanopy(scene){
 const root=new Group();root.name='South authored canopy';root.visible=false;root.layers.set(SOUTH_GROWTH_RENDER_LAYER);scene.add(root)
 const vis=new Frustum(),clip=new Matrix4(),model=new Matrix4(),sphere=new Sphere(),projection=new Matrix4()
 const lastEye=new Vector3(Infinity,Infinity,Infinity),lastAim=new Quaternion()
 let tiles=null,pools=null,flags=-1,lastHeight=0,selected=0,batches=0,tris=0
 function makePools(){
  const lookup=new Map(),values=decodeAuthoredCrownRows(),totals=new Uint16Array(labels.length)
  for(let i=0;i<values.length;i+=STRIDE){
   const k=values[i],x=values[i+1],y=values[i+2],z=values[i+3],a=values[i+4],c=values[i+5],s=values[i+6]
   const ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),key=ix+32768*iz
   let tile=lookup.get(key)
   if(!tile){tile={rows:[],box:new Box3()};lookup.set(key,tile)}
   const r=7.6*s
   tile.rows.push({id:i,k,x,y,z,a,c,s,r})
   tile.box.expandByPoint(sphere.center.set(x-r,y-.2,z-r));tile.box.expandByPoint(sphere.center.set(x+r,y+2*r,z+r))
   totals[k]++
  }
  tiles=[...lookup.values()]
  const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  pools=Array.from(totals,(n,k)=>{
   if(!n)return null
   const geometry=makeAuthoredCrownGeometry(k),m=new InstancedMesh(geometry,material,n)
   m.name='South authored crown '+labels[k];m.visible=false;m.count=0;m.frustumCulled=false
   m.layers.set(SOUTH_GROWTH_RENDER_LAYER);m.instanceMatrix.setUsage(DynamicDrawUsage);root.add(m)
   const owner=new Int32Array(n);owner.fill(-1)
   return {m,owner,triangles:(geometry.index?.count??geometry.attributes.position.count)/3,first:n,last:-1}
  })
 }
 function hide(){root.visible=false;flags=-1;selected=batches=tris=0}
 function update(camera,{local=false,resortActive=false,atlas=false,overview=false,inside=false,port=false,viewportHeight=typeof innerHeight==='number'?innerHeight:720}={}){
  if(!camera?.isCamera||atlas||overview||inside||port||local||footprint.distanceToPoint(camera.position)>FAR){hide();return}
  const key=(local?1:0)|(resortActive?2:0)
  if(root.visible&&key===flags&&viewportHeight===lastHeight&&lastEye.equals(camera.position)&&Math.abs(lastAim.dot(camera.quaternion))>1-1e-12&&projection.equals(camera.projectionMatrix))return
  // Caller has already applied flight motion/projection. This also handles a
  // test/caller moving the camera directly immediately before culling.
  camera.updateMatrixWorld()
  vis.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem,camera.reversedDepth)
  if(!vis.intersectsBox(footprint)){hide();return}
  if(!tiles)makePools()
  root.visible=true;flags=key;lastHeight=viewportHeight;lastEye.copy(camera.position);lastAim.copy(camera.quaternion);projection.copy(camera.projectionMatrix)
  const eye=camera.position,p=camera.matrixWorldInverse.elements,focal=camera.projectionMatrix.elements[5]*viewportHeight*.5
  selected=batches=tris=0
  for(const g of pools){if(!g)continue;g.m.count=0;g.first=g.owner.length;g.last=-1}
  for(const tile of tiles){
   if(!vis.intersectsBox(tile.box))continue
   for(const a of tile.rows){
    const {id,k,x,y,z,s,r}=a
    if(resortActive&&keepAuthoredCrownOriginal(eye,k,x,y,z))continue
    const depth=-(p[2]*x+p[6]*(y+3*s)+p[10]*z+p[14])
    if(depth>FAR+r||depth< -r||(!camera.isOrthographicCamera&&depth>0&&focal*3*s/depth<.44))continue
    sphere.center.set(x,y+3*s,z);sphere.radius=r
    if(!vis.intersectsSphere(sphere))continue
    const g=pools[k],n=g.m.count++
    if(g.owner[n]!==id){
     g.owner[n]=id;g.first=Math.min(g.first,n);g.last=Math.max(g.last,n)
     model.set(a.a,0,-a.c,x,0,s,0,y,a.c,0,a.a,z,0,0,0,1)
     g.m.setMatrixAt(n,model)
    }
   }
  }
  for(const g of pools){
   if(!g)continue
   const {m,first,last}=g;m.visible=m.count>0
   if(!m.visible)continue
   selected+=m.count;batches++;tris+=m.count*g.triangles
   if(last<0)continue
   const b=m.instanceMatrix,start=first*16,end=(last+1)*16,old=b.updateRanges[0]
   if(old){const a=Math.min(old.start,start);old.count=Math.max(old.start+old.count,end)-a;old.start=a}
   else b.addUpdateRange(start,end-start)
   b.needsUpdate=true
  }
 }
 return {update,hide,stats:()=>({selected,batches,tris,cells:tiles?.length??0,allocated:Boolean(pools)})}
}
