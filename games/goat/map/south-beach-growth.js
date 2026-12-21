import {across,fade,shore} from './shore.js'

export const SOUTH_GROWTH_RENDER_LAYER=2

export const beachCottages=[
 [1060,2450],[1075,2441],[1096,2446],[1115,2457],
 [956,shore(956)-54],[1043,shore(1043)-43],
 [1080,shore(1080)-37],[1094,shore(1094)-40],
 [1190,shore(1190)-42],[1310,shore(1310)-44],
 [1420,shore(1420)-57],[1530,shore(1530)-59]
]
// Stable, extra visual clearance for important spaces; these are not colliders.
export const southSunLocations=[
 [1.9*Math.sin(-4*.44)-.16*(-4),-4],[-2.65,-5],[1.9*Math.sin(-10*.44)-.16*(-10),-10],
 [4.5,-11.6],[1.9*Math.sin(6*.44)-.16*6,6]
].map(([x,z])=>[1080+x,shore(1080+x)-18.75+z])

export function southGrowthEdge(x,s){
 if(x<=830||x>=1660||s<=-235||s>=-20)return 0
 return fade((x-830)/35)*fade((1660-x)/35)*fade((s+235)/26)*fade((-20-s)/5)
}

export function reservedSouthGrowth(x,z,radius=0,s=across(x,z)){
 const dx=Math.abs(x-(1080+Math.sin((s+21)*.092)*2.6))
 if(dx<3.25+radius&&s>-116)return true
 if(Math.hypot(x-1080,z-(shore(1080)-14.5))<4+radius)return true
 const house=4.85+radius,pickup=2.2+radius
 for(const [a,b] of beachCottages)if(Math.abs(a-x)<house&&(a-x)**2+(b-z)**2<house*house)return true
 for(const [a,b] of southSunLocations)if(Math.abs(a-x)<pickup&&(a-x)**2+(b-z)**2<pickup*pickup)return true
 return false
}

// The original sand material blends green only into uneven shoulders opposite
// the playable route. Its pre-existing shader mask is mirrored here at roots.
const fract=x=>x-Math.floor(x)
function grit(x,z){
 let a=fract(x*.1031),b=fract(z*.1031),c=a
 const add=a*(b+33.33)+b*(c+33.33)+c*(a+33.33)
 a+=add;b+=add;c+=add
 return fract((a+b)*c)
}
function grain(x,z){
 const a=Math.floor(x),b=Math.floor(z),f=fade(x-a),g=fade(z-b)
 return (grit(a,b)*(1-f)+grit(a+1,b)*f)*(1-g)+(grit(a,b+1)*(1-f)+grit(a+1,b+1)*f)*g-.5
}
export function meadowGrowth(x,s){
 if(s<=-35||s>=-20)return 0
 const f=Math.abs(x-(1080+Math.sin((s+21)*.092)*2.6)),u=x-1200
 const turf=fade((f-3.2)/1.9)*fade((12-f)/3.3)*fade((s+35)/7)*fade((-12-s)/5)
 // The sparse tan gaps stay bare, not filled by neighbouring cells.
 const gust=Math.sin(u*.67+Math.sin(s*.59))+.61*Math.sin(s*.87+u*.16)
 const grow=grain(u*.64,s*.59)+.18*Math.sin(s*.87+u*.62)+.05*gust
 return fade((turf*fade((grow+.30)/.46)-.18)/.55)
}

export function makeGrowthFootprints(entries,cell=7){
 const buckets=new Map(),index=(x,z)=>Math.floor(x/cell)*32768+Math.floor(z/cell)
 let reach=0
 for(const [x,z,r] of entries){
  if(!Number.isFinite(x+z+r)||r<=0)continue
  const key=index(x,z),items=buckets.get(key)
  if(items)items.push([x,z,r]);else buckets.set(key,[[x,z,r]])
  reach=Math.max(reach,r)
 }
 return (x,z,r=0)=>{
  const rr=Math.max(0,r)+reach,a=Math.floor((x-rr)/cell),b=Math.floor((x+rr)/cell),c=Math.floor((z-rr)/cell),d=Math.floor((z+rr)/cell)
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){
   const records=buckets.get(i*32768+j)
   if(!records)continue
   for(const [u,v,w] of records)if((x-u)**2+(z-v)**2<(r+w)**2)return true
  }
  return false
 }
}
