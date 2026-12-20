import * as T from 'three'
const {sin,cos,hypot,max,min,PI}=Math
const tau=2*PI
// Three shared meshes. Each blade has a raised midrib, folded edges and
// lighter new growth. Its root stays anchored during the wind deformation.
function foliage(kind,rand){
 const points=[],colors=[],flex=[]
 const palettes=[
   [0x104e49,0x166a52,0x278957,0x54ab50,0x9aca57,0xc0df67],
   [0x123e4b,0x145553,0x197960,0x2a9879,0x63bd64,0xa9d957],
   [0x26433f,0x396134,0x51923c,0x88af39,0xb7d551,0xe1ec77]
 ]
 const paint=palettes[kind]
 function tri(a,b,c,ink){
   const color=new T.Color(ink)
   for(const v of [a,b,c]){
     points.push(...v);colors.push(color.r,color.g,color.b);flex.push(.34*v[1]**2)
   }
 }
 if(kind===1){
   // Broad-leaved hibiscus with multiple crowns and outward-facing leaves.
   for(let j=0;j<7;j++){
     const a=j*2.4,r=j?.5:0,cx=r*sin(a),cz=r*cos(a),cy=j?.42+.14*rand():.74
     for(let k=0;k<32;k++){
       const v=k*2.4+j,t=k/32,l=.33*Math.sqrt(1-t*t)
       const x=cx+sin(v)*l,z=cz+cos(v)*l,y=cy+t*.34
       const base=[cx,cy-.29,cz],tip=[x+sin(v)*.148,y-.072,z+cos(v)*.148]
       const middle=[x,y+.035,z],tone=min(4,Math.floor(t*3+rand()+(j?0:1)))
       for(const s of [-1,1]){
         const edge=[x+s*.117*cos(v)-.042*sin(v),y-.058,z-s*.117*sin(v)-.042*cos(v)]
         tri(base,middle,edge,paint[tone]);tri(middle,tip,edge,paint[tone+(s>0?1:0)])
       }
     }
   }
 }else for(let tier=0;tier<4;tier++){
   const n=19-3*tier
   for(let j=0;j<n;j++){
     const a=tau*j/n+rand()*.36+tier*.97,l=.91-.14*tier+rand()*.24
     const h=.14+tier*.19+.22*rand(),width=.126+rand()*.072
     const tilt=rand()-.5
     function pt(t,s){
       const w=width*s*sin(PI*t)**.77
       const r=l*t+.082
       const y=.035+h*t+sin(PI*t)*.235-Math.abs(w)*.54+w*tilt
       return [r*cos(a)-w*sin(a),y,r*sin(a)+w*cos(a)]
     }
     for(const side of [-1,1]){
       const tone=max(0,tier+(side===1?1:0)-(rand()>.82?1:0))
       for(let i=0;i<4;i++){
         const a=i/4,b=(i+1)/4,color=paint[tone+(i>2?1:0)]
         tri(pt(a,0),pt(a,side),pt(b,0),color)
         tri(pt(b,0),pt(a,side),pt(b,side),color)
       }
     }
   }
 }
 for(let j=0;j<(kind===2?2:6);j++){
   const a=j*2.4,r=.46+.27*rand()
   const x=r*cos(a),z=r*sin(a),y=kind===1?.87+rand()*.117:.98-r*.52+rand()*.065
   const c=[x,y,z]
   for(let k=0;k<5;k++){
     const v=tau*k/5
     const petal=(l,w,h)=>[x+l*cos(v)-w*sin(v),y+h,z+l*sin(v)+w*cos(v)]
     const tip=petal(.125,0,.065),left=petal(.084,-.056,.054),right=petal(.084,.056,.054)
     tri(c,left,tip,[0xff5151,0xffeee0,0xffcb43][kind])
     tri(c,tip,right,[0xf0274d,0xffb49c,0xf57b2b][kind])
     tri(c,petal(.034,.031,.083),petal(.034,-.031,.083),0xffcf38)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
 geo.computeVertexNormals()
 return geo
}
export function shrubs({scene,height,path,homes,obstacles,light,audio}){
 let seed=873
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const list=[]
 for(let i=0;i<420&&list.length<98;i++){
   const x=rand()*32-16,z=rand()*32-19,s=.54+.62*rand()
   if(height(x,z)<-.56||homes.near(x,z,.67)||Math.abs(x-path(z))<1.38||Math.abs(z+5+.13*x)<1.17&&x<1)continue
   if(obstacles.some(([u,v,r])=>hypot(u-x,v-z)<r+s*.51)||list.some(b=>hypot(b.x-x,b.z-z)<(s+b.s)*.68))continue
   list.push({x,z,s,y:height(x,z)-.057,angle:tau*rand(),kind:list.length%3,vx:0,vz:0,dx:0,dz:0,press:0})
 }
 const mat=light.apply(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true)
 const batches=[0,1,2].map(kind=>{
   const items=list.filter(b=>b.kind===kind)
   const m=new T.InstancedMesh(foliage(kind,rand),mat,items.length)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.customDepthMaterial=light.depth
   m.castShadow=m.receiveShadow=true;m.frustumCulled=false;scene.add(m)
   return {items,m}
 })
 const matrix=new T.Matrix4(),size=new T.Vector3()
 let lastRustle=-1
 function impulse(p,power){
   for(const b of list){
     const u=b.x-p.x,v=b.z-p.z,r=hypot(u,v)
     const force=max(0,1-r/4.5)*power/max(.2,r)
     b.vx+=u*force;b.vz+=v*force
   }
 }
 function update(dt,time,p,velocity,rolling){
   for(const {items,m} of batches){
     items.forEach((b,i)=>{
       const u=b.x-p.x,v=b.z-p.z,d=hypot(u,v)
       const contact=max(0,1-d/(b.s+.42))*max(0,1-Math.abs(b.y-p.y)*1.3)
       const force=contact*(rolling?1.54:.93)/max(.26,d)
       const gust=.041*sin(time*1.72+b.x)+.028*sin(b.z+time*3.1)
       const drag=Math.exp(-dt*8.6)
       b.vx=(b.vx+(force*u+velocity.x*.046*contact+gust-b.dx)*dt*157)*drag
       b.vz=(b.vz+(force*v+velocity.z*.046*contact+.4*gust-b.dz)*dt*157)*drag
       b.dx+=dt*b.vx;b.dz+=dt*b.vz
       b.press+=(contact*(rolling?.83:.44)-b.press)*(1-Math.exp(-dt*12))
       if(contact>.29&&velocity.lengthSq()>1&&time-lastRustle>.43){
         audio.play('sand',b,.27,1.58);lastRustle=time
       }
       matrix.makeRotationY(b.angle).scale(size.set(b.s,b.s*(1-b.press),b.s))
       matrix.elements[4]=b.dx*b.s;matrix.elements[6]=b.dz*b.s
       matrix.setPosition(b.x,b.y,b.z);m.setMatrixAt(i,matrix)
     })
     m.instanceMatrix.needsUpdate=true
   }
 }
 return {update,impulse}
}
