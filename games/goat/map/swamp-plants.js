// Opaque, faceted voxel-light understory. Shapes are true volumes/folded
// ribbons; stems have a centre rib and pale vertices, never billboard sheets.
const {PI,sin,cos}=Math,TWO_PI=PI*2
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export const swampPlantKinds=Object.freeze(['brackish-sedge','marsh-fern','cattail','cotton-grass','sphagnum','water-lily'])
export function makeSwampPlant(T,kind){
 const p=[],n=[],c=[],ink=new Map(),rng=rand(109801+swampPlantKinds.indexOf(kind)*5161)
 function tri(a,b,d,color){
  let col=ink.get(color)
  if(!col){col=new T.Color(color);ink.set(color,col)}
  const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=d[0]-a[0],by=d[1]-a[1],bz=d[2]-a[2]
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,k=1/(Math.sqrt(x*x+y*y+z*z)||1)
  for(const v of [a,b,d]){p.push(...v);n.push(x*k,y*k,z*k);c.push(col.r,col.g,col.b)}
 }
 function quad(a,b,d,e,color){tri(a,b,d,color);tri(a,d,e,color)}
 function blade(x,z,h,reach,w,angle,color,shade){
  const u=cos(angle),v=sin(angle),hubs=[[x,0,z],[x+reach*.17*u,h*.49,z+reach*.17*v],[x+reach*.51*u,h*.88,z+reach*.51*v],[x+reach*u,h,z+reach*v]]
  for(let i=0;i<3;i++){
   const a=hubs[i],b=hubs[i+1],f=[.14,1,.62,0]
   for(const side of [-1,1]){
    const edge=(q,l)=>[q[0]-v*w*f[l]*side,q[1]-w*f[l]*.30,q[2]+u*w*f[l]*side]
    const tint=side===1?color:shade
    const l=edge(a,i),r=edge(b,i+1)
    if(i===2)tri(l,a,b,tint)
    else quad(a,b,r,l,tint)
   }
  }
 }
 function stem(x,z,h,u,v,r,a,b){
  for(let i=0;i<5;i++){
   const a0=i*TWO_PI/5,a1=(i+1)*TWO_PI/5,k0=cos(a0),k1=cos(a1),j0=sin(a0),j1=sin(a1)
   quad([x+r*k0,0,z+r*j0],[x+r*k1,0,z+r*j1],[u+r*.68*k1,h,v+r*.68*j1],[u+r*.68*k0,h,v+r*.68*j0],i%2?a:b)
  }
 }
 const greens=kind==='brackish-sedge'?[0x346549,0x68a258,0x91af57,0x183e3c]:[0x566b37,0x91a959,0xadba6a,0x465431]
 if(kind==='brackish-sedge'||kind==='cattail'||kind==='cotton-grass'){
  const count=kind==='brackish-sedge'?13:kind==='cattail'?11:8
  for(let i=0;i<count;i++){
   const a=i*2.399+rng()*.49
   const high=kind==='cattail'?1.16:kind==='cotton-grass'?.76:.84
   blade(.07*cos(a),.07*sin(a),.29+rng()*high,.27+rng()*.56,.028+rng()*.039,a,greens[i%3],greens[3])
  }
 }
 if(kind==='cattail'||kind==='cotton-grass'){
  const cotton=kind==='cotton-grass'
  for(let i=0;i<(cotton?4:5);i++){
   const a=i*2.4,x=.23*cos(a),z=.23*sin(a),h=.73+rng()*(cotton?.32:.77),u=x+.09*cos(a+.35),v=z+.08*sin(a+.35)
   stem(x,z,h,u,v,cotton?.012:.017,0x87964e,0x536d44)
   const tipY=h+(cotton?.095:.22),r=cotton?.087:.047
   const tones=cotton?[0xede4cc,0xffefcd,0xb9cbbb,0xdcdbc6]:[0x6a483d,0x87513b,0x7d3e2e,0xb16c45]
   for(let j=0;j<6;j++){
    const a0=j*TWO_PI/6,a1=(j+1)*TWO_PI/6
    const ring=(t,q)=>[u+q*r*cos(t),h+.07,v+q*r*sin(t)]
    const aa=ring(a0,1),bb=ring(a1,1),cc=[bb[0],tipY-.04,bb[2]],dd=[aa[0],tipY-.04,aa[2]]
    tri([u,h-.045,v],bb,aa,tones[j%4])
    if(!cotton)quad(aa,bb,cc,dd,tones[j%4])
    tri(cotton?aa:dd,cotton?bb:cc,[u,tipY+.018,v],tones[(j+1)%4])
   }
  }
 }
 if(kind==='marsh-fern'){
  for(let frond=0;frond<6;frond++){
   const a=frond*2.399+rng()*.2,u=cos(a),v=sin(a),reach=.58+rng()*.58,h=.38+rng()*.24
   blade(0,0,h,reach,.012,a,0x86a75a,0x375d47)
   for(let i=1;i<=7;i++){
    const t=i/8,r=reach*(t*.89),y=h*sin(t*PI*.72)*.96,w=.247*sin(t*PI)+.028
    for(const side of [-1,1]){
     const x=r*u,z=r*v,tip=[x+u*w*.27-side*v*w,y-.048,z+v*w*.27+side*u*w]
     const root=[x-u*.075,y-.013,z-v*.075],rib=[x-side*v*w*.52,y+.040,z+side*u*w*.52]
     const front=[x+u*.094-side*v*w*.34,y+.003,z+v*.094+side*u*w*.34]
     tri(root,rib,tip,frond%2?0x578358:0x3e7854);tri(rib,front,tip,i%3?0x93af58:0x70a363)
    }
   }
  }
 }
 if(kind==='sphagnum'){
  for(let mound=0;mound<7;mound++){
   const a=mound*2.399,x=mound?.31*cos(a):0,z=mound?.34*sin(a):0,r=.22+rng()*.18,y=.083+rng()*.14
   const outer=[],mid=[]
   for(let j=0;j<8;j++){
    const b=j*TWO_PI/8+a,q=r*(.82+rng()*.30)
    outer.push([x+q*cos(b),.005,z+q*sin(b)])
    mid.push([x+q*.58*cos(b),y*(.63+rng()*.29),z+q*.58*sin(b)])
   }
   for(let j=0;j<8;j++){
    const k=(j+1)%8
    quad(outer[j],mid[j],mid[k],outer[k],j%3===0?0x597246:0x46563c)
    tri(mid[k],mid[j],[x+.065,y,z-.048],[0x9ca558,0x818e4b,0x6f934d,0xbcc073][(j+mound)%4])
   }
  }
 }
 if(kind==='water-lily'){
  for(let i=0;i<4;i++){
   const a=i*2.2+.49,u=cos(a),v=sin(a),x=.37*u,z=.43*v,y=.022+i*.009,r=.24+rng()*.18
   // Leave the classic split from the outer rim to the raised leaf hub.
   for(let j=0;j<8;j++){
    const t0=a+.21+j*(TWO_PI-.46)/8,t1=a+.21+(j+1)*(TWO_PI-.46)/8
    const e=(t,k)=>[x+r*cos(t),y+.016+.019*sin(k*2),z+r*.81*sin(t)]
    tri(e(t1,j+1),e(t0,j),[x,y+.05,z],[0x446e4b,0x699653,0x709b59,0x325f58][(j+i)%4])
   }
  }
  for(let i=0;i<6;i++){
   const a=i*PI/3,u=cos(a),v=sin(a),q=[u*.148,.115,v*.148]
   tri([0,.057,0],[u*.075-v*.041,.119,v*.075+u*.041],q,0xcba4a3)
   tri([0,.057,0],q,[u*.075+v*.041,.119,v*.075-u*.041],0xefd2c4)
  }
 }
 if(kind==='cranberry-leaves'){
  for(let i=0;i<12;i++){
   const a=i*2.399,u=cos(a),v=sin(a),r=.085+rng()*.29,y=.082+rng()*.125
   const root=[r*u*.44,y*.64,r*v*.44],tip=[r*u+.14*u,y+.019,r*v+.14*v]
   const l=[r*u-.047*v,y-.012,r*v+.047*u],right=[r*u+.047*v,y-.012,r*v-.047*u]
   const ridge=[r*u,y+.014,r*v]
   const tint=[0x316241,0x538449,0x767d41,0x3e734c][i%4]
   tri(root,l,ridge,tint);tri(l,tip,ridge,tint);tri(root,ridge,right,0x254c3c);tri(ridge,tip,right,0x438155)
  }
  stem(-.035,.04,.274,.007,-.009,.013,0x6d7241,0x55623c)
 }
 if(kind==='cranberry-fruit'){
  const origin=[.013,.316,-.012],r=.105,h=.106,levels=[-.95,-.62,-.13,.53,.90],rows=[]
  const berryTones=[0xbf2c48,0xb62940,0x983557,0xb73443,0xe95252,0xc64357,0x87314b,0x932838]
  for(let k=0;k<levels.length;k++){
   const y=levels[k],radius=r*Math.sqrt(1-y*y),row=[]
   for(let j=0;j<8;j++){
    const a=j*PI/4+.2
    row.push([origin[0]+radius*cos(a),origin[1]+h*y,origin[2]+radius*sin(a)])
   }
   rows.push(row)
  }
  for(let j=0;j<8;j++){
   const k=(j+1)%8
   tri(rows[0][j],rows[0][k],[origin[0],origin[1]-h,origin[2]],0x89293e)
   for(let i=0;i<rows.length-1;i++)
    quad(rows[i][j],rows[i+1][j],rows[i+1][k],rows[i][k],berryTones[(j+Number(i===2)*2)%8])
   tri(rows.at(-1)[k],rows.at(-1)[j],[origin[0],origin[1]+h*.91,origin[2]],0x9a2c41)
  }
  for(let i=0;i<4;i++){
   const a=i*PI/2-.16,x=origin[0]+.032*cos(a),z=origin[2]+.032*sin(a),y=origin[1]+h*.92
   tri([origin[0],y+.005,origin[2]],[x-.012*sin(a),y,z+.012*cos(a)],[x+.013*cos(a),y-.005,z+.013*sin(a)],0x703448)
  }
 }
 const out=new T.BufferGeometry(),flex=new Float32Array(p.length/3)
 if(/sedge|fern|cattail|cotton/.test(kind))
  for(let i=0;i<flex.length;i++)flex[i]=Math.min(1,p[i*3+1]**2)
 out.setAttribute('swampPlantFlex',new T.BufferAttribute(flex,1))
 out.setAttribute('position',new T.Float32BufferAttribute(p,3));out.setAttribute('normal',new T.Float32BufferAttribute(n,3));out.setAttribute('color',new T.Float32BufferAttribute(c,3))
 out.computeBoundingBox();out.computeBoundingSphere()
 return out
}
