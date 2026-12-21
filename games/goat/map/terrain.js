import {villageHeight} from './village-plan.js'
import {paving,townShader} from './village-surface.js'
import {sandPaintUniforms,southSandGLSL} from './south-beach-sand.js'
import {southGrassGLSL} from './south-beach-grass.js'
import {mapGrassUniforms,mapGrassGLSL,terrainGrassWeight} from './map-grass.js'
import {sculpt,across,southSurfGLSL} from './shore.js'
import {southGrowthEdge,reservedSouthGrowth,meadowGrowth} from './south-beach-growth.js'
import {terrainReachLevel} from './south-beach-reach.js'
import {waterDetail,waterGLSL} from '../water-detail.js'
import {SWAMP_ZONES,swampZoneAt,swampDesign,swampHeight,swampSoil,createSwampSampler} from './swamp-zones.js'
import * as T from 'three'
const {min,max,sin,cos,exp,sqrt,floor,hypot,abs}=Math
const clamp=x=>max(0,min(1,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
// Coast control points in metres, north to south, including the lee-side coves.
const coast=[[1180,0],[1250,38],[1286,140],[1380,265],[1540,322],[1630,310],[1780,214],[1940,193],[2130,328],[2155,446],[2250,492],[2330,480],[2490,680],[2450,820],[2310,897],[2180,1064],[2050,1185],[2140,1270],[2300,1280],[2430,1390],[2460,1550],[2400,1670],[2300,1740],[2250,1650],[2140,1656],[2040,1740],[2090,1830],[2230,1910],[2370,1880],[2270,2020],[2120,2140],[1910,2160],[1740,2300],[1730,2440],[1820,2530],[1980,2590],[1940,2750],[1750,2880],[1660,2860],[1590,2730],[1420,2620],[1220,2540],[995,2600],[880,2730],[868,2860],[730,2990],[634,2930],[537,2770],[415,2680],[488,2540],[396,2370],[205,2320],[80,2200],[162,2050],[62,1920],[123,1700],[0,1550],[108,1430],[37,1170],[198,940],[128,760],[226,574],[431,298],[561,266],[749,380],[888,312],[925,170],[1040,165]]
const step=4,tile=64,w=12*tile+1,d=14*tile+1,N=w*d
const heights=new Float32Array(N),roads=new Float32Array(N),flow=new Float32Array(N)
const estuary=new Float32Array(N),shore=new Float32Array(N),wet=new Float32Array(N),rock=new Float32Array(N)
const growing=new Uint8Array(N)
let seed=455
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const table=Float32Array.from({length:65536},()=>2*random()-1)
function noise(x,z){
 const a=floor(x),b=floor(z),u=smooth(x-a),v=smooth(z-b),k=a+257*b
 return (table[k&65535]*(1-u)+table[k+1&65535]*u)*(1-v)+(table[k+257&65535]*(1-u)+table[k+258&65535]*u)*v
}
// Signed distance to the smoothed coastline. Scan line fill and two
// chamfer passes avoid testing every terrain sample against every segment.
function shoreline(){
 const path=new T.CatmullRomCurve3(coast.map(([x,z])=>new T.Vector3((x+200)/step,0,(z+200)/step)),true)
 const rows=Array.from({length:d},()=>[])
 let last=path.getPoint(0)
 for(const p of path.getPoints(2600)){
  const a=last;last=p
  for(let j=Math.ceil(min(a.z,p.z));j<max(a.z,p.z);j++)rows[j].push(a.x+(j-a.z)*(p.x-a.x)/(p.z-a.z))
 }
 shore.fill(500)
 const land=new Uint8Array(N)
 rows.forEach((xs,j)=>{
  xs.sort((a,b)=>a-b)
  for(let i=0;i<xs.length;i+=2){
   land.fill(1,j*w+Math.ceil(xs[i]),j*w+Math.ceil(xs[i+1]))
   for(const x of [xs[i],xs[i+1]])shore[j*w+Math.round(x)]=abs(x-Math.round(x))
  }
 })
 for(const s of [1,-1])for(let n=0;n<N;n++){
  const k=s===1?n:N-1-n
  if(k<w||k>=N-w||k%w===0||k%w===w-1)continue
  if(land[k]!==land[k-w])shore[k]=min(.5,shore[k])
  const a=k-s*w
  shore[k]=min(shore[k],1+min(shore[k-s],shore[a]),1.4142+min(shore[a-1],shore[a+1]))
 }
 for(let i=0;i<N;i++)shore[i]*=land[i]?step:-step
}
function stamp(field,width,...nodes){
 const curve=new T.CatmullRomCurve3(nodes.map(([x,z])=>new T.Vector3(x,0,z)))
 const r=Math.ceil(width/step)
 for(const p of curve.getSpacedPoints(Math.ceil(curve.getLength()/3))){
  const x=(p.x+200)/step,z=(p.z+200)/step
  for(let j=floor(z)-r;j<=z+r;j++)for(let i=floor(x)-r;i<=x+r;i++){
   const k=i+j*w
   field[k]=max(field[k],1-sqrt((x-i)**2+(z-j)**2)/r)
  }
 }
}
const valley=new Float32Array(N)
stamp(valley,175,[1278,756],[1246,905],[1300,1040],[1200,1140],[920,1210],[745,1130],[636,1290])
stamp(flow,38,[1278,756],[1246,905],[1300,1040],[1200,1140],[920,1210],[745,1130],[636,1290],[430,1320],[289,1510],[-60,1430])
stamp(flow,46,[640,1240],[682,1480],[500,1650],[574,1890],[412,2070],[296,2000],[-35,2140])
stamp(flow,26,[578,1290],[320,1160],[124,1270],[-32,1180])
stamp(flow,27,[273,1480],[401,1710],[235,1810],[96,1660],[-45,1730])
stamp(flow,26,[414,2050],[452,2240],[300,2390])
stamp(roads,10,[1080,2490],[966,2270],[835,2180],[724,1830],[830,1590],[800,1390],[720,1155],[882,934],[805,806],[972,641],[913,526],[1140,305],[1198,115])
stamp(roads,10,[966,2270],[1380,2130],[1670,2120],[1840,1840],[1740,1610],[1840,1360],[1690,1110],[1810,970],[2050,790])
stamp(roads,10,[1840,1840],[2050,1570],[2240,1540])
stamp(roads,10,[724,1830],[560,1935],[359,1970])
stamp(roads,8,[830,1590],[1070,1780],[1280,1660],[1550,1610],[1740,1610])
stamp(roads,8,[805,806],[569,630],[461,689])
stamp(roads,8,[720,1155],[1080,1320],[1392,1240],[1690,1110])
stamp(roads,8,[1810,970],[1670,768],[1660,550],[1380,412],[1140,305])
function height(x,z){
 const i=max(0,min(w-1.001,(x+200)/step)),j=max(0,min(d-1.001,(z+200)/step))
 const k=floor(i)+floor(j)*w,u=i%1,v=j%1
 return (heights[k]*(1-u)+heights[k+1]*u)*(1-v)+(heights[k+w]*(1-u)+heights[k+w+1]*u)*v
}
export const ground=(x,z)=>max(0,height(x,z))
export const seabed=height
export const coastClock={value:0}
export const sampleSwamp=createSwampSampler({bed:seabed})

// Queries use the same heightfield/material as rendering, not a second map
// of hand-placed green patches. The atlas suitability survives canopy baking.
function fieldAt(values,i,a,b){
 return (values[i]*(1-a)+values[i+1]*a)*(1-b)+(values[i+w]*(1-a)+values[i+w+1]*a)*b
}
export function sampleSouthBeachGrowth(x,z){
 if(x<=830||x>=1660||z<2270||z>2950)return 0
 const s=across(x,z),edge=southGrowthEdge(x,s)
 if(!edge||reservedSouthGrowth(x,z,0,s))return 0
 const u=(x+200)/step,v=(z+200)/step,px=floor(u),pz=floor(v),i=px+pz*w,a=u-px,b=v-pz
 const trail=fieldAt(roads,i,a,b)
 if(fieldAt(shore,i,a,b)<-1||trail>.21||fieldAt(estuary,i,a,b)>.12||fieldAt(wet,i,a,b)>.025||fieldAt(fen,i,a,b)>137)return 0
 const h=fieldAt(heights,i,a,b)
 if(h<.72)return 0
 const dx=(heights[i+1]-heights[i-1])/8,dz=(heights[i+w]-heights[i-w])/8
 const slope=Math.hypot(dx,dz)
 if(slope>.75)return 0
 const base=fieldAt(growing,i,a,b)/255
 const green=Math.max(base,meadowGrowth(x,s))
 return green*edge*(1-smooth((slope-.42)/.33))*(1-smooth((trail-.048)/.162))
}

const pads=[[1198,115,100,78],[2050,790,232,158],[1280,1660,106,81],[2040,1550,165,20],[1080,2460,91,6]]
// Three inland zones follow the southern watershed. Store the blend weights
// as bytes for the atlas so no biome sampling runs in the frame loop.
const plain=new Uint8Array(N),fen=new Uint8Array(N),sand=new Uint8Array(N)
function interior(x,z,k,h,wide,mid,fine,grit){
 if(x<540||x>2130||z<1120||z>2550)return h
 const u=x+wide*69+mid*31+fine*10,v=z+noise(x/153+14,z/168)*54+mid*16+fine*7
 const basin=(a,b,rx,rz,skew)=>{
  const t=(v-b)/rz
  return smooth((1-((u-a)/rx+skew*t)**2-t*t)*1.48)
 }
 const meadow=max(basin(1315,1480,575,278,.22),basin(1210,1990,409,348,-.2))
 if(meadow){
  // Gravel terraces under the pass, broad grassland below the camp.
  const terrace=19+.053*(2240-z)+wide*4+mid*1.6+fine*.38
  h+=(terrace-h)*meadow*.94
  plain[k]=255*meadow
 }
 const bog=max(basin(927,1930,295,352,-.29),basin(799,1650,180,254,.15))
 if(bog){
  const oxbow=abs(x-913-91*sin(z*.016)-34*mid)
  const pool=1.1+wide*2.7+mid*2.9+fine*1.25+grit*.43-4.1*smooth((35-oxbow)/30)
  h+=(pool-h)*bog
  // Raised roadbed across saturated ground.
  if(roads[k]>0)h=max(h,roads[k]*3.2-.6)
  fen[k]=255*bog
 }
 const dunes=max(basin(1580,1950,331,374,-.48),basin(1710,2220,260,197,.45))
 if(dunes){
  // Leeward slip faces are steeper than the exposed windward flanks.
  const drift=noise(x/110+13,z/135-7)
  const a=.063*x-.029*z+1.9*wide+.55*mid+1.35*sin(z*.021+x*.008)+1.85*drift
  const crest=.5+.5*sin(a+.57*sin(a))
  const relief=5+crest*(12+7*drift)+wide*6+mid*2
  h+=dunes*(relief+.54*(14+.038*(2300-z)-h))
  sand[k]=255*dunes
 }
 return h
}
function relief(x,z,k){
 const wide=noise(x/186,z/186),mid=noise(x/62,z/62),fine=noise(x/21,z/21),grit=noise(x/9,z/9)
 const marsh=smooth((960-x)/370)*smooth((z-840)/430)*smooth((2470-z)/360)
 const north=smooth((1450-z)/820)
 const headland=clamp(north+.6*noise(x/270,z/270)+.42*noise(x/110,z/110)+.18)
 const dist=shore[k]+(1.2*wide*38+mid*26+fine*14+grit*6)*(.35+headland*.86+marsh)
 const shelf=noise(x/115+4,z/113)*7+fine*2
 let deep=min(-.05,dist*(.095+headland*.18)+shelf*smooth(-dist/80))
 if(dist<0&&x>1820&&z>2170){
  // Broken basalt ridges instead of a string of identical cones.
  const cross=x+.85*z-4535+mid*53+fine*30
  deep=max(deep,7+wide*12+mid*24+grit*8-abs(cross)*.49-30*exp(-(((x-2270)/36)**2+((z-2680)/20)**2))-max(0,abs(z-2690)-225)*.52)
 }
 if(dist<0){
  heights[k]=min(deep,-52+min(x+200,z+200,2872-x,3384-z)*.23);rock[k]=deep>0?1:0;return
 }
 const beach=smooth((dist+5)/150)
 const u=x+mid*21+wide*30+fine*6,v=z+wide*21+fine*9
 function ridge(a,b,rx,rz,shear){
  const dx=(u-a+(v-b)*shear)/rx,dz=(v-b)/rz
  return max(0,1-sqrt(dx*dx+dz*dz))**1.55
 }
 const mass=exp(-(((x-1260)/525)**2+((z-744)/494)**2))
 const spine=max(211*ridge(1110,779,294,454,-.37),316*ridge(1450,716,301,523,.42),
   122*ridge(1050,919,368,226,.9),144*ridge(1516,856,282,312,-.72))
 const edge=1-abs(noise(u/75,v/128))
 const ribs=(edge*edge-.5)*35+(1-abs(noise(x/32,z/55)))*13+grit*3
 let h=8+smooth((2510-z)/1520)*43+north*47+wide*22+mid*7+fine*2
 h+=mass*(91+ribs)+spine+188*ridge(467,568,488,411,.33)+96*ridge(1940,698,571,420,-.25)
 h+=52*ridge(1230,1470,499,538,.45)+80*ridge(1840,2120,470,349,-.48)+45*ridge(751,2660,215,412,-.63)
 h+=north*(ribs*.68+wide*17)
 h=max(3,h)*(1-marsh)+marsh*(3.4+3.1*mid+fine*1.9+grit*.65)
 h=h*(beach*(1-headland)+headland*smooth(dist/60))+.096*min(dist,45)
 h=interior(x,z,k,h,wide,mid,fine,grit)
 // Continuous catchment from the saddle to the estuary.
 const dz=max(0,1150-z)
 const level=.19*dz+48*smooth((dz-114)/39)+39*smooth((dz-238)/100)
 const flood=smooth((x-950)/200)*smooth((1420-z)/126)
 const delta=smooth((920-x)/290)*smooth((z-920)/290)
 const warpX=delta*(wide*37+mid*17+fine*5)
 const warpZ=delta*(noise(x/94,z/107)*31+noise(x/28,z/41)*9)
 const px=warpX/step,pz=warpZ/step,ix=floor(px),iz=floor(pz)
 const u0=px-ix,v0=pz-iz,a=k+ix+w*iz
 const channel=((flow[a]*(1-u0)+flow[a+1]*u0)*(1-v0)+(flow[a+w]*(1-u0)+flow[a+w+1]*u0)*v0)||0
 const water=level*flood
 const gorge=valley[k]
 if(gorge>0){
  // Lower a broad catchment before cutting the narrow stream itself.
  const sides=clamp(gorge+(mid*.15+fine*.07)*sin(Math.PI*gorge))
  h+=(min(h,water+6+9*abs(mid))-h)*smooth(sides*1.12)
 }
 estuary[k]=channel
 if(channel>0){
  const cut=smooth(channel*(1.46+delta*(.36+mid*.64)))
  h+=(min(h,water-1.6)-h)*cut
  if(channel>.69&&water>0){wet[k]=water;h=water}
 }
 for(const [a,b,r,y] of pads){
  if(abs(x-a)>r||abs(z-b)>r)continue
  h+=(y-h)*smooth((r-hypot(x-a,z-b))/(r*.43))
 }
 heights[k]=h
 rock[k]=headland
}
// Bake slope, surface colour and sunlight into one mipmapped terrain atlas.
// The same shoreline and trails survive every change of mesh resolution.
function atlas(){
 const data=new Uint8Array(N*4)
 growing.fill(0)
 for(let j=0,k=0;j<d;j++)for(let i=0;i<w;i++,k++){
  const h=heights[k],x=i*step-200,z=j*step-200
  const grain=noise(x/12,z/12)*.34+noise(x/45,z/45)*.55+noise(x/137,z/137)*.75
  let r,g,b,stone=1
  function tint(R,G,B,t){r+=(R-r)*t;g+=(G-g)*t;b+=(B-b)*t}
  if(h<=0||wet[k]){
   r=13;g=59;b=91
   tint(12,118,151,smooth((h+46)/38))
   tint(47,193,188,smooth((h+16)/15))
   tint(160,228,199,smooth((h+5)/6))
   if(estuary[k]>.1)tint(26,104,113,.93*smooth((shore[k]+75)/97))
   if(wet[k])tint(197,241,232,clamp((heights[k-w]-h)*.12+.25))
   else tint(247,255,234,smooth((h+.85)/.82)*.8*(1-smooth(estuary[k]*5)))
   if(fen[k]){
    tint(32,75,74,fen[k]/255)
    tint(91,124,80,fen[k]/255*smooth((h+2.6)/2.6))
   }
   const light=1+grain*.115*smooth((h+40)/32)
   r*=light;g*=light;b*=light
  }else{
   const dx=(heights[k+1]-heights[k-1])/8,dz=(heights[k+w]-heights[k-w])/8
   const slope=sqrt(dx*dx+dz*dz)
   const face=(.75+.62*dx-.35*dz)/sqrt(1+slope*slope)
   let shade=0
   for(let a=1;a<80;a=a*2+1){
    const sample=heights[k-a+Math.round(.55*a)*w]
    if(sample>h)shade=max(shade,(sample-h)/(step*a))
   }
   const low=smooth((910-x)/285)*smooth((z-965)/380)*smooth((2390-z)/305)
   r=61;g=130;b=77
   tint(126,161,75,clamp(.65+grain*.43-h*.0045))
   tint(29,96,75,clamp(.85*low+grain*.18))
   tint(239,217,162,(1-low*.85)*smooth((10-h+grain*3)/7))
   stone=max(smooth((slope+grain*.25-.32)/.51),smooth((h+grain*35-242)/105),shore[k]<0&&x>1900&&z>2200?1:0)
   tint(134,127,106,stone)
   tint(211,194,163,stone*clamp(grain*.48+.48*rock[k]))
   if(plain[k]){
    const grass=clamp(.51+.6*grain+.16*sin(.033*z+.016*x+grain*3))
    tint(105+72*grass,155+22*grass,61+17*grass,plain[k]/255*.92)
   }
   if(fen[k]){
    const dry=smooth((h+grain*2)/6)
    tint(66+69*dry,102+36*dry,57-5*dry,fen[k]/255)
    tint(154,158,73,fen[k]/255*smooth((1.45-abs(h-.7))/1.4)*.69)
   }
   if(sand[k]){
    const bleach=clamp(.53+grain*.57)
    tint(213+28*bleach,153+55*bleach,87+59*bleach,sand[k]/255)
   }
   tint(214-52*sand[k]/255,168-50*sand[k]/255,103-31*sand[k]/255,.88*smooth(roads[k]*1.35))
   const light=(.65+face*.5+grain*.1+random()*.065)*(1-.34*smooth((shade-.63)/.72))
   r*=light;g*=light;b*=light
  }
  if(x>825&&x<1670&&z>2350&&h>0){
   const s=across(x,z),wind=grain*5
   const edge=smooth((x-825)/55)*smooth((1670-x)/60)*smooth((s+110)/47)
   const lane=smooth((18-abs(x-1080-3*sin(z*.081)))/12)
   tint(41+grain*21,126+grain*35,72+grain*9,edge)
   tint(161,187,78,edge*smooth((s+69+wind)/23))
   tint(255,244,208,edge*max(lane,smooth((s+45+wind)/16)))
  }
  if(x>825&&x<1670&&z>2270&&z<2950&&h>.65&&g>0){
   // Ratios cancel the small original atlas light variation.
   const grow=smooth((1-r/g-.045)/.16)*smooth((1-b/g-.09)/.34)
   growing[k]=Math.round(255*grow)
  }
  const area=swampZoneAt(x,z)
  if(area){
   const s=swampDesign(area,x,z),fresh=area.id==='marsh',soil=swampSoil(s,h)
   const mottled=noise(x/12,z/12)*8+noise(x/45,z/45)*10+noise(x/7,z/7)*6
   const wet=smooth(soil.waterDepth/.64),light=grain*7+mottled,peat=soil.mudKind==='peat',deep=soil.mudKind==='deep'
   let R=(fresh?71:78)+light,G=(fresh?76:86)+light*.98,B=(fresh?51:44)+light*.68
   if(peat){R+=13*s.hummock;G+=22*s.hummock;B+=6*s.hummock}
   else if(deep){R-=22;G-=27;B-=15}
   else{R-=3;G+=4;B+=8}
   // Dark submerged mud, olive/silver silt and warmer, distinctly legible
   // peat on the dry footpath use the same material classifier as movement.
   R+=(fresh?34:39)*s.trail*(1-wet);G+=13*s.trail*(1-wet);B+=11*s.trail*(1-wet)
   R+=(fresh?-18:-20)*wet;G+=(fresh?-8:1)*wet;B+=(fresh?11:13)*wet
   tint(R,G,B,s.blend*.97)
  }
  data[4*k]=area?max(0,min(255,r)):min(255,r);data[4*k+1]=area?max(0,min(255,g)):min(255,g);data[4*k+2]=area?max(0,min(255,b)):min(255,b)
  data[4*k+3]=Math.round(255*terrainGrassWeight(r,g,b,h,wet[k],sand[k]/255,roads[k],stone,fen[k]/255,estuary[k],shore[k]))
 }
 const map=new T.DataTexture(data,w,d)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
 map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}
// Every tile retains the same border vertices at all levels. Fan out
// coarse edge triangles to those vertices so adjacent tiles never split.
function indices(stride){
 const out=[],row=tile+1
 for(let j=0;j<tile;j+=stride)for(let i=0;i<tile;i+=stride){
  const a=j*row+i,b=a+stride,c=b+stride*row,d=c-stride
  if(stride===1||i*j&&(i+stride)<tile&&(j+stride)<tile){
   out.push(a,d,b,b,d,c);continue
  }
  const m=(a+c)/2
  function edge(start,end,inc){
   for(let v=start;v!==end;v+=inc)out.push(m,v,v+inc)
  }
  edge(a,d,i?stride*row:row);edge(d,c,j+stride===tile?1:stride)
  edge(c,b,i+stride===tile?-row:-stride*row);edge(b,a,j?-stride:-1)
 }
 return new T.Uint16BufferAttribute(out,1)
}
export function terrain(scene){
 shoreline()
 for(let j=0,k=0;j<d;j++)for(let i=0;i<w;i++,k++)relief(i*step-200,j*step-200,k)
 for(let j=638;j<=805;j++)for(let i=256;i<469;i++){
  const k=j*w+i
  heights[k]=sculpt(i*step-200,j*step-200,heights[k])
 }
 for(let j=415;j<508;j++)for(let i=530;i<=620;i++){
  const k=j*w+i
  heights[k]=villageHeight(i*step-200,j*step-200,heights[k])
 }
 // Carve only the two authored wetland masks, with an unaltered perimeter.
 for(const a of SWAMP_ZONES){
  const i0=Math.ceil((a.x-a.rx+200)/step),i1=Math.floor((a.x+a.rx+200)/step)
  const j0=Math.ceil((a.z-a.rz+200)/step),j1=Math.floor((a.z+a.rz+200)/step)
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const x=i*step-200,z=j*step-200,k=i+j*w
   if(swampZoneAt(x,z)===a)heights[k]=swampHeight(a,x,z,heights[k])
  }
 }
 const quay=paving()
 const landAtlas=atlas(),mat=new T.MeshBasicMaterial({map:landAtlas})
 // World-space detail stays put as the camera moves. Fade it before
 // individual grains become smaller than a screen pixel.
 mat.onBeforeCompile=shader=>{
  shader.uniforms.quay={value:quay}
  shader.uniforms.coastClock=coastClock;shader.uniforms.waterDetail={value:waterDetail()}
  Object.assign(shader.uniforms,sandPaintUniforms(),mapGrassUniforms())
  shader.vertexShader='varying vec3 landPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlandPos=position;')
  shader.fragmentShader=`varying vec3 landPos;
    uniform sampler2D quay;
    ${waterGLSL}
    ${southSurfGLSL}
    float grit(vec2 p){
      vec3 a=fract(vec3(p.xyx)*.1031);
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float grain(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(grit(i),grit(i+vec2(1,0)),f.x),mix(grit(i+vec2(0,1)),grit(i+1.),f.x),f.y)-.5;
    }
    ${southGrassGLSL}
    ${mapGrassGLSL}
    ${southSandGLSL}
  `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 st=landPos.xz+landPos.y*vec2(.55,-.67);
    float px=length(fwidth(st));
    vec2 grassDX=dFdx(st),grassDY=dFdy(st);
    // Atlas alpha is a material hint, not a transparent terrain surface.
    float grassMask=sampledDiffuseColor.a;
    diffuseColor.a=opacity;
    float textureGain=.28*grain(st*.26)*(1.-smoothstep(.85,5.,px))
      +.22*grain(st*1.35)*(1.-smoothstep(.25,1.1,px))
      +.18*grain(st*7.)*(1.-smoothstep(.04,.19,px));
    if(landPos.x>850.&&landPos.x<1645.&&landPos.z>2410.&&landPos.y>0.001){
     float band=smoothstep(850.,890.,landPos.x)*(1.-smoothstep(1600.,1645.,landPos.x))*smoothstep(2410.,2460.,landPos.z);
     vec3 beach=mix(vec3(.68,.46,.24),vec3(1.,.945,.755),smoothstep(.39,.84,landPos.y+.05*grain(st*.8)));
     diffuseColor.rgb=mix(diffuseColor.rgb,beach,band*smoothstep(0.,.16,landPos.y)*(1.-smoothstep(1.63,2.27,landPos.y)));
    }
    diffuseColor.rgb*=1.+textureGain*mix(.24,1.,smoothstep(.0,.8,landPos.y));
    vec2 mapVillage=landPos.xz-vec2(2110.,1660.);
    vec2 localVillage=vec2(2.*mapVillage.x-mapVillage.y,mapVillage.x+2.*mapVillage.y)*.4472135955;
    bool villageSoil=abs(localVillage.x)<116.&&localVillage.y>-144.&&localVillage.y<78.;
    float localSouthMask=0.;
    if(landPos.x>830.&&landPos.x<1660.&&landPos.z>2350.&&landPos.y<3.9)
      localSouthMask=southGroundGrassMask(diffuseColor.rgb,landPos,beachMargin(landPos.xz));
    if(!villageSoil&&localSouthMask<.001&&landPos.y>.72&&
       diffuseColor.g>diffuseColor.r+.012&&diffuseColor.g>diffuseColor.b+.032){
      float owned=smoothstep(.22,.74,grassMask);
      vec3 soil=diffuseColor.rgb*vec3(1.07,.94,.88);
      diffuseColor.rgb=worldGrassInk(diffuseColor.rgb,soil,landPos.xz,px,grassDX,grassDY,owned);
    }
    ${townShader}
    diffuseColor.rgb=southBeachSand(diffuseColor.rgb,landPos,px,grassDX,grassDY);`)
 }
 // Single draw at the island overview; individual tiles for low flights.
 const overview=new T.PlaneGeometry((w-1)*step,(d-1)*step,(w-1)/8,(d-1)/8)
 const pos=overview.attributes.position,tex=overview.attributes.uv
 for(let k=0;k<pos.count;k++){
  const i=k%((w-1)/8+1)*8,j=floor(k/((w-1)/8+1))*8
  pos.setXYZ(k,i*step-200,max(0,heights[i+j*w]),j*step-200)
  tex.setXY(k,(i+.5)/w,(j+.5)/d)
 }
 const far=new T.Mesh(overview,mat),near=new T.Group()
 scene.add(far,near)
 const levels=[1,2,4,8].map(indices),tiles=[]
 for(let j=0;j<d-1;j+=tile)for(let i=0;i<w-1;i+=tile){
  const geo=new T.BufferGeometry(),pts=[],uv=[]
  let top=0
  for(let v=0;v<=tile;v++)for(let u=0;u<=tile;u++){
   const x=i+u,z=j+v,wx=x*step-200,wz=z*step-200
   const actual=swampZoneAt(wx,wz)
   const y=actual?heights[x+w*z]:max(x>262&&x<466&&z>653&&z<790?-.65:0,heights[x+w*z])
   pts.push(wx,y,wz);top=max(top,y)
   uv.push((x+.5)/w,(z+.5)/d)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(levels[3]);geo.computeBoundingBox();geo.computeBoundingSphere()
  const mesh=new T.Mesh(geo,mat)
  const bounds=geo.boundingBox
  const southern=bounds.max.x>820&&bounds.min.x<1680&&bounds.max.z>2290&&bounds.min.z<2890
  near.add(mesh);tiles.push({geo,top,southern})
  if((i>=192&&i<=448&&j>=576&&j<=768)||(i>=512&&i<=576&&j>=384&&j<=448)){
   // LOD indices omit some vertices, so give the shadow receiver stable normals.
   const normals=new Float32Array(pts.length)
   for(let p=1;p<normals.length;p+=3)normals[p]=1
   geo.setAttribute("normal",new T.BufferAttribute(normals,3))
   const shade=new T.Mesh(geo,new T.ShadowMaterial({opacity:.34,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
   shade.receiveShadow=true;shade.visible=false;near.add(shade)
   tiles.at(-1).shade=shade
  }
 }
 const ocean=new T.Mesh(new T.PlaneGeometry(30000,30000),new T.MeshBasicMaterial({color:0x0d3b5b}))
 ocean.rotation.x=-Math.PI/2;ocean.position.y=-8;scene.add(ocean)
 function update(pos,southReach=0){
  far.visible=pos.y>2100
  near.visible=!far.visible
  if(far.visible)return
  for(const {geo,top,shade,southern} of tiles){
   if(!top)continue
   const distance=geo.boundingBox.distanceToPoint(pos)
   if(shade)shade.visible=distance<80
   const index=levels[terrainReachLevel(distance,southern?southReach:0)]
   if(geo.index!==index)geo.setIndex(index)
  }
 }
 let stamped=false
 return Object.assign(update,{stampSouthForest(coverage,crowns){
  if(stamped||typeof coverage!=='function'||!crowns?.length)return 0
  stamped=true
  const data=landAtlas.image.data,candidates=new Set()
  let changed=0
  // Visit only texels under the same generated crowns, rather than scan
  // a broad strip. The existing atlas still needs no extra overview draw.
  for(const {x,z,radius} of crowns){
   const a=(x+200)/step,b=(z+200)/step,r=(radius+.65)/step
   for(let j=Math.max(618,Math.ceil(b-r));j<=Math.min(792,floor(b+r));j++)
    for(let i=Math.max(258,Math.ceil(a-r));i<=Math.min(465,floor(a+r));i++){
     const k=j*w+i;if(growing[k])candidates.add(k)
    }
  }
  for(const k of candidates){
   const x=k%w*step-200,z=floor(k/w)*step-200,a=coverage(x,z)
   if(!(a>.025)||!sampleSouthBeachGrowth(x,z))continue
   const ink=Math.min(.53,a*.50),v=k*4
   const r=Math.round(data[v]*(1-ink)+28*ink),g=Math.round(data[v+1]*(1-ink)+92*ink),b=Math.round(data[v+2]*(1-ink)+57*ink)
   if(r===data[v]&&g===data[v+1]&&b===data[v+2])continue
   data[v]=r;data[v+1]=g;data[v+2]=b;changed++
  }
  if(changed)landAtlas.needsUpdate=true
  return changed
 }})
}
