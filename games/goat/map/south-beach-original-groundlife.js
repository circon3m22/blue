import {Group} from 'three'
import {breeze} from '../bay.js'
import {across,fade,shore,shoreSlope} from './shore.js'
import {drawSourceDetail} from './south-beach-vegetation.js'

const {sin,cos,hypot,floor,max,min,abs,PI}=Math,TAU=2*PI
const shuffle=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const WORLD_SEED=4006721
const GRID=2.4
const EDGE=[932,1006,1080,1192,1311,1413,1530]
const shoreZ=(x,s)=>shore(x)+s*hypot(1,shoreSlope(x))
const key=(x,z)=>x+65536*z
// Four native bloom palettes, plus two low predominantly leafy colonies.
// This packs several unaltered source plants into one source-material mesh.
const BEDS=[
 {name:'coral flowers',r:1.04,pieces:[['bloom',0,-.30,-.24,.90],['flowers',1,.54,.27,1.02],['grass',0,.32,-.38,.54],['groundcover',0,-.49,.34,.62],['sprout',0,-.64,-.33,1.0],['sprout',2,.16,.66,.94],['sprout',1,.67,-.23,.84]]},
 {name:'rose flowers',r:1.15,pieces:[['bloom',1,.36,-.17,.92],['flowers',3,-.48,-.29,1.0],['grass',0,-.25,.25,.58],['groundcover',1,.52,.33,.62],['sprout',1,-.28,-.48,.91],['sprout',2,-.63,.32,1.08],['sprout',0,.08,.56,.81]]},
 {name:'gold flowers',r:1.06,pieces:[['bloom',2,-.21,.38,.94],['flowers',0,.49,-.25,.95],['grass',0,.12,-.36,.51],['groundcover',2,.48,.43,.58],['sprout',2,-.52,-.30,1.04],['sprout',0,.19,-.66,.92],['sprout',1,-.53,.08,.9]]},
 {name:'cream flowers',r:1.10,pieces:[['bloom',3,.11,-.39,.90],['flowers',2,-.52,.23,1.02],['grass',0,.37,.31,.52],['groundcover',0,.46,.44,.60],['sprout',0,-.4,-.54,.9],['sprout',2,.08,.63,1.05],['sprout',1,.62,-.13,.91]]},
 {name:'split leaves',r:1.16,pieces:[['grass',0,-.39,.14,.67],['grass',0,.44,.22,.52],['groundcover',1,.12,-.48,.54],['groundcover',2,-.63,-.26,.48],['sprout',0,-.38,.59,1.0],['sprout',1,.40,-.42,.84],['sprout',2,.62,.51,.80]]},
 {name:'tender leaves',r:.98,pieces:[['grass',0,.26,.12,.43],['groundcover',0,-.25,-.11,.60],['groundcover',2,.47,-.42,.45],['sprout',0,-.53,.31,.90],['sprout',2,-.20,.50,1.0],['sprout',1,-.32,-.46,.95],['sprout',0,.63,.24,.87],['sprout',2,.21,-.57,.82]]}
]
export const southGroundlifeKinds=Object.freeze(BEDS.map(v=>v.name))
const rings=Array.from({length:8},(_,i)=>[cos(i*TAU/8),sin(i*TAU/8)])

// Draw an authentic cluster, with precisely the colour slots and shapes in
// main/bay. Only the palette index is made explicit; all other seeded shape
// calls are fed back through the unaltered extracted source constructor.
export function drawSouthGroundlife(kind,{world,mesh,blob,box}){
 const bed=BEDS[kind],cluster=new Group(),rand=shuffle(58543+kind*7331)
 world.add(cluster)
 for(const [type,color,x,z,scale] of bed.pieces){
  const node=new Group();node.position.set(x,0,z);node.scale.setScalar(scale);node.rotation.y=rand()*TAU;cluster.add(node)
  const state=shuffle((rand()*4294967296)>>>0),index=type==='groundcover'?1:type==='grass'?-1:0
  let n=0
  const rnd=()=>{
   const v=state(),pick=n++===index
   return pick?(color+.5)/(type==='flowers'||type==='bloom'?4:3):v
  }
  drawSourceDetail(type,{world:node,mesh,blob,box,rnd})
 }
 return cluster
}

// Unlike a uniform scatter, grassy colonies thicken on the shoulders and
// leave irregular sandy gaps. The dense near band serves the walking camera;
// the smaller colonies trace the same existing terrain mask along the bay.
export function planSouthBeachGroundlife({height,sampleGrowth,occupancy=()=>false,hardOccupancy=occupancy,softHabitat=()=>false,seed=WORLD_SEED}){
 const rand=shuffle(seed),placements=[],cells=new Map()
 function blocked(x,z,r){
  for(let j=floor((z-r-1.6)/GRID);j<=floor((z+r+1.6)/GRID);j++){
   for(let i=floor((x-r-1.6)/GRID);i<=floor((x+r+1.6)/GRID);i++){
    const near=cells.get(key(i,j));if(!near)continue
    for(const a of near)if((x-a.x)**2+(z-a.z)**2<(.83*(r+a.radius))**2)return true
   }
  }
  return false
 }
 for(let j=0;j<8000&&placements.length<980;j++){
  const near=j<1750
  const x=near?1056+52*rand():889+710*rand(),s=near?-20.22-33.8*rand():-21-51*rand(),z=shoreZ(x,s)
  const value=rand(),type=rand(),variation=rand(),angle=rand()*TAU
  const growth=sampleGrowth(x,z)
  const wave=.5+.24*sin(.41*x+.37*s+sin(x*.105+s*.31))+.18*cos(.57*s-.14*x)
  const shade=fade((s+72)/14)*fade((-s-20.15)/4.2)
  if(!(growth>(near?.15:.19))||value>growth*shade*(.31+.78*wave))continue
  const k=type<(near?.53:.43)?floor(4*variation):4+floor(2*variation)
  const size=(near?.69:.64)+.51*rand(),r=BEDS[k].r*size
  if(EDGE.some(a=>abs(x-(a+sin((s+21)*.092)*2.6))<(a===1080?3.5:2)+r)
    ||(abs(x-1080)<3.15+r&&s>-45)||occupancy(x,z,r)||blocked(x,z,r))continue
  const y=height(x,z)
  if(!(y>.69))continue
  let low=y,high=y,live=true
  for(const [a,b] of rings){
   const u=x+a*r,v=z+b*r
   if(sampleGrowth(u,v)<=.012){live=false;break}
   const h=height(u,v)
   if(!(h>.62)){live=false;break}
   low=min(low,h);high=max(high,h)
  }
  if(!live||high-low>.135+.035*size)continue
  const pos={kind:k,x,y:y-.022*size,z,radius:r,scale:size,angle}
  placements.push(pos)
  const bucket=key(floor(x/GRID),floor(z/GRID))
  if(cells.has(bucket))cells.get(bucket).push(pos);else cells.set(bucket,[pos])
 }
 // The small original garden accents can sit by an existing decorative leaf.
 // Do not demand a full metre of lawn between tiny flowers: at the entry the
 // older leafy placements already occupy much of that space. Still protect
 // the full crown of each accent from gameplay, furniture, buildings and sand lanes.
 const small=shuffle(seed^941382),before=placements.length
 for(let j=0;j<1250&&placements.length-before<116;j++){
  const x=1067+27*small(),s=-17.4-18*small(),z=shoreZ(x,s),value=small(),rotation=small()*TAU
  const side=abs(x-1080),density=fade((side-3.4)/2.1)*fade((13.5-side)/3)*fade((-s-17.35)/2.2)
  const grow=sampleGrowth(x,z),bank=softHabitat(x,z,1.10)
  if((!(grow>.09)&&!bank)||value>density*(.53+.47*grow))continue
  const type=small(),k=type<.71?floor(4*small()):4+floor(2*small())
  const size=.49+.24*small(),r=BEDS[k].r*size,y=height(x,z)
  if(!(y>.84)||side<3.15+r||abs(x-(1080+sin((s+21)*.092)*2.6))<3.5+r
    ||hardOccupancy(x,z,r)||occupancy(x,z,.065)||blocked(x,z,r))continue
  const low=Math.min(...rings.map(([a,b])=>height(x+a*r,z+b*r)))
  if(!(low>.81)||y-low>.095)continue
  const row={kind:k,x,y:y-.022*size,z,radius:r,scale:size,angle:rotation}
  placements.push(row)
  const bucket=key(floor(x/GRID),floor(z/GRID))
  if(cells.has(bucket))cells.get(bucket).push(row);else cells.set(bucket,[row])
 }
 return placements
}

// Not bushes, hit targets, or standalone flowers: just a few extra templates
// for the existing renderer's instanced/source-material batching.
export function decorateSouthBeachGround({world,template,place,mesh,blob,box,height,sampleGrowth,occupancy,hardOccupancy,softHabitat}){
 const placements=planSouthBeachGroundlife({height,sampleGrowth,occupancy,hardOccupancy,softHabitat})
 const templates=BEDS.map((_,kind)=>template(()=>drawSouthGroundlife(kind,{world,mesh,blob,box})))
 const detailLimits=new Map(templates.map((id,k)=>[id,k<4?[27,27]:[31,31]]))
 const footprints=[]
 for(const a of placements){
  place(templates[a.kind],a.x,a.z,a.scale,a.angle,a.y)
  // Only decorative competition for generic foreground grass, not collision.
  footprints.push([a.x,a.z,a.radius*.53])
 }
 return {ids:new Set(templates),placements,footprints,detailLimits}
}

// This is bay.js's actual geometry, palette, 158 slots and motion function.
// The only adaptations are the world offset and confining it to this beach.
export function mountSouthBeachPetals(scene,height,{renderLayer=0,reduced=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null}={}){
 const root=new Group(),x=1080,z=shoreZ(x,-23.2)
 root.name='South beach original petals';root.position.set(x,height(x,z)+.4,z);root.visible=false
 root.layers.set(renderLayer);scene.add(root)
 let tick=null,last=NaN
 return (position,t,enabled=true)=>{
  const r=root.position
  root.visible=enabled&&!reduced?.matches&&hypot(position.x-r.x,position.z-r.z,position.y-r.y)<38
  if(!root.visible)return
  if(!tick){
   tick=breeze(root)
   for(const m of root.children){m.layers.set(renderLayer);m.name='Source bay petals';m.castShadow=false}
  }
  if(t===last)return
  last=t;tick(t)
 }
}
