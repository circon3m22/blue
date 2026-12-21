// Coordinates belong to the two named Korda landmarks. The same layout drives
// terrain, habitat, protected trails and the actual walking/water collisions.
const {min,max,sin,cos,hypot,sqrt}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const smooth=(a,b,n)=>{const u=clamp((n-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
const zone=(id,label,x,z,rx,rz,waterY,entry,path,channel)=>Object.freeze({id,label,x,z,rx,rz,waterY,entry:Object.freeze(entry),path:Object.freeze(path.map(Object.freeze)),channel:Object.freeze(channel.map(Object.freeze))})
export const SWAMP_ZONES=Object.freeze([
 zone('mangrove','Мангры',410,1310,110,94,.24,[447,1356],[[447,1356],[441,1339],[427,1327],[411,1325],[393,1315],[382,1298],[390,1275],[413,1257]],[[332,1390],[350,1361],[370,1338],[405,1313],[432,1308],[457,1299],[476,1281],[514,1262]]),
 zone('marsh','Мшистые топи',934,1930,118,106,.18,[961,1980],[[961,1980],[966,1961],[962,1944],[958,1928],[947,1911],[953,1893],[974,1881]],[[867,1843],[884,1872],[900,1898],[910,1922],[919,1945],[924,1970],[924,1992],[954,2021]])
])
export const swampById=id=>SWAMP_ZONES.find(z=>z.id===id)||null
export function swampRadius(zone,x,z){return hypot((x-zone.x)/zone.rx,(z-zone.z)/zone.rz)}
export function swampZoneAt(x,z){for(const a of SWAMP_ZONES)if(Math.abs(x-a.x)<a.rx&&Math.abs(z-a.z)<a.rz&&swampRadius(a,x,z)<1)return a;return null}
export function swampTrailDistance(a,x,z){return lineDistance(a.path,x,z)}
function lineDistance(points,x,z){
 let best=Infinity
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[c,d]=points[i],u=c-a,v=d-b
  const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v))
  best=min(best,(x-a-u*t)**2+(z-b-v*t)**2)
 }
 return sqrt(best)
}
function pool(x,z,a,b,rx,rz){return 1-smooth(.18,1,hypot((x-a)/rx,(z-b)/rz))}
export function swampDesign(a,x,z){
 const edge=swampRadius(a,x,z),blend=1-smooth(.68,1,edge),marsh=a.id==='marsh'
 const pathDistance=swampTrailDistance(a,x,z),trail=1-smooth(2.15,5.9,pathDistance)
 const channelDistance=lineDistance(a.channel,x,z)
 const delta=sin(x*.14+z*.091)*.31+sin(x*.24-z*.105)*.16+sin(x*.385+z*.17)*.055
 const hummock=(.5+.5*sin(x*.318+.45*sin(z*.152))*cos(z*.289+x*.072))*
  (.7+.3*sin(x*.075-z*.099))
 const oldBank=sin(x*.049+z*.043)*.35+cos(x*.072-z*.051)*.22
 const pockets=marsh?max(pool(x,z,963,1947,20,19),.90*pool(x,z,943,1902,23,14),.7*pool(x,z,995,1929,16,19)):
  max(.9*pool(x,z,443,1335,20,15),.76*pool(x,z,395,1274,15,20),.77*pool(x,z,474,1324,23,22))
 const depth=max(1-smooth(marsh?4.6:5.2,marsh?17:15,channelDistance+delta*3),pockets)
 // Roots rise above the same elevation used by the water mesh. The road
 // bends round the major pools; rippled toes on each side get wet first.
 let local=a.waterY+(marsh?.23:.36)+delta*.58+oldBank*.36+hummock*(marsh?.65:.42)-depth*(marsh?2.48:1.97)
 local=mix(local,a.waterY+.62+.075*sin(x*.14+z*.08),trail*.97)
 const sediment=clamp((marsh?.52:.48)+.17*oldBank+.35*pockets+.31*(1-smooth(5,14,channelDistance))+.14*delta)
 return {id:a.id,zone:a,blend,edge,local,waterY:a.waterY,pathDistance,trail,sediment,hummock}
}
export function swampHeight(a,x,z,base){const s=swampDesign(a,x,z);return mix(base,s.local,s.blend)}
export function swampSoil(s,y){
 const depth=max(0,s.waterY-y),band=1-smooth(.48,.97,depth)
 const mud=clamp(s.blend*(1-s.trail*.93)*band*
   (s.sediment*.86+(1-smooth(s.waterY+.17,s.waterY+.79,y))*.25)+s.trail*.07)
 const mudKind=mud>=.70&&s.pathDistance>=5?'deep':s.trail>.39||depth<.045&&s.hummock>.19?'peat':'silt'
 return {waterDepth:depth,mud,mudKind,soft:mud>.23,mudDepth:.62*mud}
}
export function createSwampSampler({bed}){
 return function sampleSwamp(x,z){
  const a=swampZoneAt(x,z);if(!a)return null
  const s=swampDesign(a,x,z),y=bed(x,z)
  return {...s,bed:y,ground:y,floor:y,...swampSoil(s,y)}
 }
}
// Do not clip movement at invisible valley steps. The outer falloff keeps
// players inside authored traversal; facing/tangential input remains free.
export function clampSwampTravel(zone,p,limit=.93){
 const d=swampRadius(zone,p.x,p.z);if(d<=limit)return false
 const k=limit/d;p.x=zone.x+(p.x-zone.x)*k;p.z=zone.z+(p.z-zone.z)*k;return true
}
