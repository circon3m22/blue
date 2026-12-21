import {Box3,BufferAttribute,Frustum,Matrix4} from 'three'

// Only a real southern-beach camera opts in. This is object culling, not
// distance LOD: an object which might affect the frame keeps the exact mesh.
const FOLIAGE_ALLOWANCE=.86
const EDGE_ALLOWANCE=.045
// The local sun sits at [-21,22,6] relative to its target. The AABB of a
// ground shadow is only a conservative keep-alive for off-frame casters;
// the original lights and the actual shadow-map pass are untouched.
const SHADOW_X=21/22,SHADOW_Z=6/22

export function beachMeshBounds(geometry,matrices,{wind=false}={}){
 if(!geometry.boundingBox)geometry.computeBoundingBox()
 const local=geometry.boundingBox,stand=new Box3(),all=new Box3()
 const padding=wind?FOLIAGE_ALLOWANCE:EDGE_ALLOWANCE
 const boxes=new Float32Array(matrices.length*6)
 for(let i=0;i<matrices.length;i++){
  stand.copy(local).applyMatrix4(matrices[i]).expandByScalar(padding)
  const {min,max}=stand,at=i*6
  boxes[at]=min.x;boxes[at+1]=min.y;boxes[at+2]=min.z
  boxes[at+3]=max.x;boxes[at+4]=max.y;boxes[at+5]=max.z
  all.union(stand)
 }
 return {boxes,all,local,padding}
}

export function beachVisibility(){
 const frustum=new Frustum(),clip=new Matrix4(),moved=new Box3()
 let valid=false
 function prepare(camera){
  valid=!!camera?.isCamera
  if(valid)frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
    camera.coordinateSystem,camera.reversedDepth)
  return valid
 }
 function intersects(x0,y0,z0,x1,y1,z1){
  for(const p of frustum.planes){
   const {x,y,z}=p.normal
   if(x*(x>=0?x1:x0)+y*(y>=0?y1:y0)+z*(z>=0?z1:z0)+p.constant<0)return false
  }
  return true
 }
 function batch({all},cast=false,movable=false){
  if(!valid||all.isEmpty())return false
  // Individual shadow tests still limit the result. A batch that is able
  // to cast shadows cannot be rejected from its unprojected model bounds.
  return cast||movable||frustum.intersectsBox(all)
 }
 function model({boxes,local,padding},i,cast=false,pose=null){
  if(!valid)return false
  const p=i*6
  let x0=boxes[p],y0=boxes[p+1],z0=boxes[p+2],x1=boxes[p+3],y1=boxes[p+4],z1=boxes[p+5]
  if(pose){
   moved.copy(local).applyMatrix4(pose).expandByScalar(padding)
   x0=moved.min.x;y0=moved.min.y;z0=moved.min.z
   x1=moved.max.x;y1=moved.max.y;z1=moved.max.z
  }
  if(intersects(x0,y0,z0,x1,y1,z1))return true
  if(!cast)return false
  const h=y1-y0+1.6
  return intersects(x0-.8,y0-1.6,z0-h*SHADOW_Z-.8,x1+h*SHADOW_X+.8,y1,z1+.8)
 }
 return {prepare,batch,model}
}

// Index only byte-identical complete tuples. Hard seams, pigment and
// wind weights stay exactly as authored; the original buffer is untouched.
export function indexExactBeachMesh(source){
 const attrs=Object.entries(source.attributes),count=source.getAttribute('position')?.count??0
 if(source.index||count===0||count%3!==0||Object.keys(source.morphAttributes).length||
    attrs.some(([,a])=>a.isInterleavedBufferAttribute||a.isInstancedBufferAttribute||
      !(a.array instanceof Float32Array)||a.count!==count))return source
 const words=attrs.map(([,a])=>[a.itemSize,new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length)])
 const oldByNew=[],map=new Map(),sequence=new Uint32Array(count)
 for(let i=0;i<count;i++){
  let key=''
  for(const [size,bits] of words)for(let k=i*size,end=k+size;k<end;k++)key+=bits[k]+','
  let n=map.get(key)
  if(n===undefined){n=oldByNew.length;map.set(key,n);oldByNew.push(i)}
  sequence[i]=n
 }
 if(oldByNew.length>=count*.995)return source
 const copy=source.clone()
 copy.setIndex(new BufferAttribute(oldByNew.length<=65536?Uint16Array.from(sequence):sequence,1))
 for(const [name,a] of attrs){
  const n=a.itemSize,data=new Float32Array(n*oldByNew.length),dst=new Uint32Array(data.buffer)
  const bits=new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length)
  for(let i=0;i<oldByNew.length;i++){
   const j=oldByNew[i]*n
   dst.set(bits.subarray(j,j+n),i*n)
  }
  const b=new BufferAttribute(data,n,a.normalized)
  b.setUsage(a.usage);b.name=a.name;copy.setAttribute(name,b)
 }
 return copy
}
