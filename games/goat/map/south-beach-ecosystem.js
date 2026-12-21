import {Vector3} from 'three'
import {ground,sampleSouthBeachGrowth} from './terrain.js'
import {across,fade} from './shore.js'
import {reservedSouthGrowth,SOUTH_GROWTH_RENDER_LAYER} from './south-beach-growth.js'
import {makeSouthBeachForest} from './south-beach-forest.js'
import {makeSouthBeachVolumeGrass} from './south-beach-volume-grass.js'

export function beachRearTreeGrowth(x,z){
 // The meticulously authored frontal groves already reach -97 m. New
 // trunks stay behind both those groves and the playable south boundary.
 return sampleSouthBeachGrowth(x,z)*fade((-across(x,z)-106)/14)
}

export function createSouthBeachEcosystem(scene,updateTerrain){
 const forest=makeSouthBeachForest({scene,height:ground,sampleGrowth:beachRearTreeGrowth,occupancy:reservedSouthGrowth,renderLayer:SOUTH_GROWTH_RENDER_LAYER})
 const stamp=updateTerrain.stampSouthForest(forest.coverageAt,forest.layout),atlas=stamp>0
 const dir=new Vector3(),focus=new Vector3()
 let grass=null,authored=null
 const blocked=(x,z,r)=>reservedSouthGrowth(x,z,r)||forest.occupied(x,z,r)||Boolean(authored?.(x,z,r))
 const coarse=typeof matchMedia==='function'?matchMedia('(pointer: coarse)'):null
 function update(camera,dt,t,{local=false,inside=false,port=false,photo=false,walker=null,authoredFootprints=null,viewportHeight=720}={}){
  camera.layers.enable(SOUTH_GROWTH_RENDER_LAYER)
  const p=camera.position,wide=!local&&p.y>2100
  forest.update(camera,dt,t,{local,inside,port,overview:wide,viewportHeight,atlas})
  if(!port&&authored!==authoredFootprints){
   authored=authoredFootprints
   grass?.setOccupancy(blocked)
  }
  // Arm close grass only after the actual resort footprints are available;
  // the general overview and remote flights don't create instance buffers.
  const rangeX=p.x>795&&p.x<1705,rangeZ=p.z>2240&&p.z<2950
  const height=p.y-ground(p.x,p.z)
  const draw=Boolean(authored&&!port&&!inside&&!wide&&(local||rangeX&&rangeZ&&height<37))
  if(!draw){grass?.update(camera,dt,t,{local:false,overview:wide});return}
  if(!grass)grass=makeSouthBeachVolumeGrass({scene,sampleGrowth:sampleSouthBeachGrowth,heightAt:ground,occupancy:blocked,renderLayer:SOUTH_GROWTH_RENDER_LAYER})
  let anchor=walker
  if(!local||photo||!anchor){
   camera.getWorldDirection(dir)
   const n=Math.min(23,Math.max(3,Math.max(1,height)/Math.max(.32,-dir.y)*.65))
   anchor=focus.copy(p).addScaledVector(dir,n)
  }
  grass.update(camera,dt,t,{local:true,anchor,mobile:Boolean(coarse?.matches)||viewportHeight<450})
 }
 return {update,atlasCount:stamp,forest,grassStats:()=>grass?.stats()}
}
