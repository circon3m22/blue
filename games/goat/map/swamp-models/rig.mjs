// Optional authored breeze for models with named foliage nodes but no
// native clip. Only leaf-bearing parts sway; all roots remain rock steady.
const foliageById={
 'saltwind-shelf-mangrove':/foliage/i,
 'black-mangrove':/leaves|foliage|crown|листв|крон/i,
 bruguiera:/листв|крон|ветви|листь/i,
 'ember-cypress':/хвоя|мох/
}
export function readyTree(T,model,{lod=0,id}={}){
 const exportMats=new Map(),foliage=[]
 const match=foliageById[id]
 model.traverse(o=>{
  if(!o.isMesh)return
  if(o.material.isMeshLambertMaterial){
   const old=o.material
   if(!exportMats.has(old))exportMats.set(old,new T.MeshStandardMaterial({
    roughness:1,metalness:0,flatShading:old.flatShading,side:old.side,color:old.color,
    vertexColors:old.vertexColors,name:old.name
   }))
   o.material=exportMats.get(old)
  }
  if(match?.test(o.name))foliage.push(o)
 })
 if(lod||!foliage.length||model.animations?.length)return model
 const times=[0,1.3,2.7,4.1,5.6],tracks=[]
 for(const [i,m] of foliage.entries()){
  const b=new T.Box3().setFromObject(m),pivot=new T.Group()
  b.getCenter(pivot.position);pivot.position.y=b.min.y+.20*(b.max.y-b.min.y)
  pivot.name='SwampWind'+i;model.add(pivot);pivot.attach(m)
  const values=[]
  for(const time of times){
   const phase=time/5.6*Math.PI*2+i*.42
   const x=.014*Math.sin(phase),z=.014*Math.cos(phase)
   values.push(...new T.Quaternion().setFromEuler(new T.Euler(x,0,z)).toArray())
  }
  tracks.push(new T.QuaternionKeyframeTrack(pivot.name+'.quaternion',times,values))
 }
 model.animations=[new T.AnimationClip('Бриз',5.6,tracks)]
 return model
}
