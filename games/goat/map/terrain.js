import * as T from 'three'
const {min,max,sin,cos,exp,sqrt,floor,hypot}=Math
const clamp=x=>max(0,min(1,x))
function smooth(x){x=clamp(x);return x*x*(3-2*x)}
const coast=[[1190,0],[1290,55],[1380,253],[1660,361],[1880,267],[2130,337],[2206,495],[2420,580],[2500,870],[2350,1080],[2150,1150],[2170,1260],[2410,1370],[2460,1570],[2310,1700],[2180,1650],[2070,1780],[2100,1880],[2280,1940],[2180,2120],[1880,2190],[1780,2420],[1900,2670],[1780,2940],[1640,2980],[1570,2700],[1360,2560],[1140,2550],[920,2640],[780,2850],[700,3000],[510,2850],[430,2600],[540,2400],[210,2310],[60,2110],[150,1870],[0,1570],[88,1340],[0,1170],[175,860],[240,525],[473,310],[764,370],[939,249]]
const step=8,w=364,d=426,N=w*d
const heights=new Float32Array(N),roads=new Float32Array(N),flow=new Float32Array(N)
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
stamp(flow,52,[1280,790],[1280,1080],[980,1190],[745,1130],[636,1290],[430,1320],[289,1510],[-60,1430])
stamp(flow,68,[640,1240],[682,1480],[500,1650],[574,1890],[412,2070],[296,2000],[-35,2140])
stamp(flow,38,[578,1290],[320,1160],[124,1270],[-32,1180])
stamp(flow,42,[273,1480],[401,1710],[235,1810],[96,1660],[-45,1730])
stamp(flow,35,[414,2050],[452,2240],[300,2390])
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
function land(x,z,k){
 let inside=false,best=1e8
 for(let i=0,j=coast.length-1;i<coast.length;j=i++){
  const [a,b]=coast[j],[c,d]=coast[i],u=c-a,v=d-b
  if((b>z)!=(d>z)&&x<a+u*(z-b)/v)inside=!inside
  const t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v))
  best=min(best,(x-a-u*t)**2+(z-b-v*t)**2)
 }
 const ripple=sin(x*.048+z*.017)*cos(z*.063)+.46*sin(x*.124-z*.18)
 const dist=(inside?1:-1)*sqrt(best)+7*ripple+18*cos(z*.021+x*.016)
 const peak=(a,b,r,s)=>exp(-((x-a)**2/(r*r)+(z-b)**2/(s*s)))
 const north=smooth((1500-z)/600)
 const marsh=smooth((950-x)/380)*smooth((z-930)/300)*smooth((2450-z)/300)
 const noise=sin(x*.017+cos(z*.02))*cos(z*.013)+.052*ripple
 let h=8+34*smooth((2450-z)/1150)+north*73+noise*(4+north*10)
 h+=328*peak(1120,790,158,266)+377*peak(1444,750,142,255)+180*peak(467,568,225,230)+80*peak(1985,710,390,248)
 h+=peak(1200,1480,359,364)*54+44*peak(1880,2240,255,190)
 h=h*(1-marsh)+marsh*(3.4+3.4*noise)
 h*=smooth(dist/(190-134*north))
 h+=min(0,dist)*.16+min(max(dist,0),35)*.12
 const f=flow[k]
 if(f>0){
   const bed=-4+max(0,1110-z)*.60
   h+=(min(h,bed)-h)*smooth(f*1.65)
  }
 for(const [a,b,r,y] of pads)h+=(y-h)*smooth((r-hypot(x-a,z-b))/(r*.42))
 // Isolated reef spires southeast of the harbour.
 if(x>1920&&z>2200)for(let i=0;i<18;i++){
  const a=2020+i*30,b=2920-32*i+sin(i*1.7)*56
  h=max(h,18+sin(i*21)*12-hypot(x-a,z-b)*.69)
 }
 return h
}
const pads=[[1198,115,74,78],[2050,790,200,158],[1280,1660,92,81],[2040,1550,158,20],[1080,2460,74,6]]
export function terrain(scene){
 const g=new T.PlaneGeometry(2904,3400,w-1,d-1).rotateX(-Math.PI/2),p=g.attributes.position
 const col=new T.BufferAttribute(new Float32Array(N*3),3),c=new T.Color(),sand=new T.Color(0xffdf96),rock=new T.Color(0x877167),path=new T.Color(0xe4ae65)
 for(let k=0;k<N;k++)heights[k]=land(p.getX(k)+1252,p.getZ(k)+1500,k)
 for(let k=0;k<N;k++){
  const x=p.getX(k)+1252,z=p.getZ(k)+1500,h=heights[k]
  const slope=Math.hypot((heights[k-1]??h)-(heights[k+1]??h),(heights[k-w]??h)-(heights[k+w]??h))/10
  p.setXYZ(k,x,max(0,h),z)
  if(h<=0){
   c.setHex(0x124b70).lerp(new T.Color(0x13afbb),smooth(1+h/29)).lerp(new T.Color(0x93f1d8),smooth(1+h/6))
   if(h>-.6)c.setHex(0xd2fff1)
  }else{
   c.setHex(0x79b85b).lerp(new T.Color(0x418c75),smooth((890-x)/320)*smooth((z-930)/380)*smooth((2450-z)/340)).lerp(new T.Color(0x2a8163),smooth(h/105))
   if(h<9)c.lerp(sand,smooth((9-h)/5))
   c.lerp(rock,max(smooth((slope-.34)/.65),smooth((h-180)/110)))
   c.lerp(new T.Color(0xe6c79e),smooth((h-300)/150))
   c.multiplyScalar(.94+.05*sin(x*.035+z*.017)+.04*cos(z*.051))
   c.lerp(path,smooth(roads[k]*1.65))
   if(flow[k]>.48&&z>800)c.setHex(0x56cace)
  }
  col.setXYZ(k,c.r,c.g,c.b)
 }
 g.setAttribute('color',col);g.computeVertexNormals()
 const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 mat.onBeforeCompile=s=>{
  s.vertexShader='varying float alt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nalt=position.y;')
  s.fragmentShader='varying float alt;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat line=abs(fract(alt/25.+.5)-.5);diffuseColor.rgb*=1.-.145*step(12.,alt)*(1.-smoothstep(.0,.04+min(.18,fwidth(alt)*.022),line));')
 }
 scene.add(new T.Mesh(g,mat))
 const ocean=new T.Mesh(new T.PlaneGeometry(30000,30000),new T.MeshLambertMaterial({color:0x124b70}))
 ocean.rotation.x=-Math.PI/2;ocean.position.y=-8;scene.add(ocean)
}
