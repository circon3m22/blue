// Generated from unchanged /goat sources by extract-south-beach-vegetation.mjs.
 // Only scope adapters around the original builders differ; renderer and
 // placement remain map responsibilities.
import * as T from 'three'
import {lighting} from '../lighting.js'
const {sin,cos,PI,abs,min,max}=Math,tau=PI*2
const coconuts=new T.SphereGeometry(1,18,14)

export function drawSourcePalm({world,group,tube,mesh,rnd},h){
 const height=()=>0,obstacles=[],pick=a=>a[Math.floor(rnd()*a.length)]
 const ball=(p,c,...a)=>mesh(p,coconuts,c,...a)
function palm(x,z,h){
 const y=height(x,z),g=group(world,x,y-.3,z);g.rotation.y=rnd()*tau
 obstacles.push([x,z,.44,h+1])
 for(let i=0;i<13;i++){
   let f=i/13
   tube(g,i%2?0xb96941:0x864157,f*f*h*.15,f*h,0,.174-.07*f,.226-.072*f,h/12,9).rotation.z=-f*.31
 }
 const crown=group(g,h*.135,h-.27)
 for(let j=0;j<13;j++){
   const leaf=group(crown);leaf.rotation.y=j*2.4
   const len=1.92+rnd()*.8,up=j<5?1.35:j<10?.56:.1
   const pts=[],c=pick(j<5?[0x76ce65,0xb2db49]:[0x128469,0x28b276,0x196471])
   // Continuous folded fronds. Each split tapers toward the spine.
   function pt(i,s){
     const f=i/28,notch=i>3&&i<27&&(i+(s<0?2:0))%4===0
     const w=s*(notch?.16+.066*((i+j)%3):1)*sin(PI*f)**.68
     return [len*f+abs(w)*.265,up*f+sin(PI*f)*.68-f*f*.94-abs(w)*.235,w*.48]
   }
   for(let i=0;i<28;i++)for(let s of [-1,1]){
     const a=pt(i,0),b=pt(i+1,0),u=pt(i,s),v=pt(i+1,s)
     pts.push(...a,...b,...v,...a,...v,...u)
   }
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pts,3));geom.setAttribute('flex',new T.Float32BufferAttribute(pts.filter((_,i)=>i%3===0).map(x=>(x/len)**1.5),1));geom.computeVertexNormals();mesh(leaf,geom,c,0,0,0)
 }
 for(let i=0;i<4;i++)ball(crown,0x603028,.22*cos(i*1.6),-.21,.22*sin(i*1.6),.17,.23,.17)
}
 return palm(0,0,h)
}

export function drawSourceShrub(kind,rand){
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

export function drawSourceDetail(kind,{world,blob,box,mesh,rnd}){
 const x=0,y=0,z=0,height=()=>0
 const i=kind==='groundcover'?0:kind==='flowers'?4:1
 const pick=a=>a[Math.floor(rnd()*a.length)]
 if(kind!=='grass'&&kind!=='bloom'){
 if(i%11===0){
   const r=.21+rnd()*.63
   blob(world,pick([0x17886c,0x117165,0x5aaa49]),x,y-.08,z,r*.56,r*.42,r*.7)
 }else if(i%4===0){
   const c=pick([0xffab0c,0xff5d30,0xfff6d8,0xff6291])
   for(let j=-1;j<2;j++){
     const a=x+j*.13,b=z+rnd()*.12,h=.14+rnd()*.13
     box(world,0x538524,a,y+h*.45,b,.022,h+.12,.022)
     blob(world,c,a,y+h,b,.083,.067,.084)
     blob(world,0xffd534,a,y+h+.052,b,.038,.029,.038)
   }
 }else{
   const m=blob(world,pick([0x278c63,0x8ad668,0xadd844]),x,y+.08,z,.074,.14+rnd()*.14,.06)
   m.rotation.z=rnd()-.5
 }
  return
 }
 const rand=rnd,leaves=[],colors=[]
 function tri(a,b,c,tint){
   leaves.push(...a,...b,...c)
   const ink=new T.Color(tint)
   for(let k=0;k<3;k++)colors.push(ink.r,ink.g,ink.b)
 }
 function rosette(x,z,s){
   const y=height(x,z)-.06
   for(let k=0;k<10;k++){
     const a=k*2.4+x,b=s*(.47+rand()*.54),h=s*(.36+rand()*.54)
     const tip=[x+b*cos(a),y+h*(k%2?.54:1),z+b*sin(a)]
     const mid=[x+.55*b*cos(a),y+h*.78,z+.55*b*sin(a)]
     const base=[x,y,z]
     for(const side of [-1,1]){
       const v=[mid[0]-side*b*.18*sin(a),mid[1]-.05,mid[2]+side*b*.18*cos(a)]
       const tint=side>0?pick([0x187769,0x218663,0x3eaf67]):pick([0x73c956,0x9edd58,0x53c886])
       tri(base,mid,v,tint);tri(mid,tip,v,tint)
     }
   }
 }
 if(kind==='bloom'){
  const s=.62
   const c=pick([0xff4250,0xff658b,0xff9b14,0xffefe0])
   for(let k=0;k<4;k++){
     const u=x+rand()*.55-.28,v=z+rand()*.55-.28,h=height(u,v)+s*.53+.07+rand()*.13
     box(world,0x147e56,u,h-.22,v,.024,.48,.024)
     for(let j=0;j<5;j++){
       const a=j*1.257
       blob(world,c,u+.073*cos(a),h+.037*sin(a),v+.073*sin(a),.068,.048,.067)
     }
     blob(world,0xffdc37,u,h+.041,v,.058,.058,.059)
   }
  return
 }
 rosette(0,0,1)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(leaves,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 // The tiny rosette of the source garden is rigid, like its original.
 const g=mesh(world,geo,0xffffff,0,0,0)
 return g
}

// Same frame colour, gusts and depth shader as /goat. The desktop map uses
// instanced models; give the native shader the instance's world location.
// The old game's non-instanced lighting.js and mini-island bundle stay unchanged.
export function sourceVegetation(){
 const source=lighting(),impact={value:new T.Vector4(0,0,-1e6,0)}
 const material=source.apply(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true)
 function adapt(m,colored){
  const before=m.onBeforeCompile
  m.customProgramCacheKey=()=>colored?'south-source-vegetation':'south-source-vegetation-depth'
  m.onBeforeCompile=(shader,renderer)=>{
   before.call(m,shader,renderer)
   shader.uniforms.beachFrondImpact=impact
   shader.vertexShader='uniform vec4 beachFrondImpact;\n'+shader.vertexShader.replace(
    'float phase=seconds*1.53+position.x*.82+position.z*.53;',
    `vec3 coastVegetationPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
      float phase=seconds*1.53+coastVegetationPoint.x*.82+coastVegetationPoint.z*.53;`)
   // The extra localized response uses the exact original flex weights.
   // Bark and anchors have zero flex; the crown and shadow sway together.
   shader.vertexShader=shader.vertexShader.replace(
    'transformed+=vec3(.132,.093,.055)*gust*flex;',
    `transformed+=vec3(.132,.093,.055)*gust*flex;
      float hitAge=seconds-beachFrondImpact.z;
      if(flex>.001&&beachFrondImpact.w>0.&&hitAge>=0.&&hitAge<.84){
        vec2 delta=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz-beachFrondImpact.xy;
        float range=length(delta);
        float strength=(1.-clamp(range/4.5,0.,1.))*exp(-hitAge*4.2)*sin(hitAge*24.)*min(.24,beachFrondImpact.w*.016);
        transformed+=vec3(delta.x,0.,delta.y)/max(.2,range)*(strength*flex);
      }`)
   if(colored)shader.vertexShader=shader.vertexShader.replace(
    'islandPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
    'islandPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
  }
 }
 adapt(material,true);adapt(source.depth,false)
 return {...source,material,impact}
}
