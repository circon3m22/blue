import {waterDetail,waterGLSL} from './water-detail.js'
import * as T from 'three'
import {sea,U} from './winter-land.js'
import {snowRandom} from '../snow/src/snow-random'
import {frostMaterial} from './winter-texture.js'
import {roadY} from '../snow/src/snow-river-crossing'
import {group,box,rod,batch,bark,wood,gold,snow} from './winter-art.js'
const {abs,sin,cos,min,max}=Math
export function road(scene){
 const g=group(scene,0,sea+.28,roadY/U)
 box(g,0x899eb4,0,-.041,0,90,.08,4.87)
 for(const i of [-1,1]){
   for(const z of [-.65,.65])box(g,0x566785,0,.005,i*1.14+z,90,.015,.25)
   for(let j=0;j<90;j++)box(g,snow,j-45,.013,i*(2.1+.19*sin(j)),1.02,.035,.43+.39*cos(j*11))
 }
 for(let i=-21;i<22;i++)box(g,0xf6d994,i*2,.021,0,.81,.02,.08)
 const shed=group(g,-2.53,0,-3.69)
 for(const k of [-1,1]){
   box(shed,bark,k*1.85,1.26,0,.14,2.77,.16)
   box(shed,bark,k*1.24,.36,.33,.14,.76,.44)
 }
 box(shed,wood,0,.69,.32,3.38,.14,.56)
 for(let i=0;i<5;i++)box(shed,0x26536a,0,1.32+i*.26,0,3.82,.22,.11)
 box(shed,0x39425b,0,2.74,.35,4.36,.21,1.87)
 box(shed,snow,0,2.9,.35,4.44,.2,1.91)
 rod(shed,bark,[2.53,-.2,1],[2.53,2.64,1],.052)
 box(shed,0x19578a,2.53,2.54,1,.95,1.01,.12)
 box(shed,snow,2.53,2.54,1.08,.81,.87,.054)
 box(shed,0x244373,2.53,2.54,1.13,.53,.58,.055)
 box(shed,gold,2.53,2.63,1.17,.41,.19,.04)
 batch(g);g.visible=false;return g
}
// Cache short, forked pressure fractures in the local frame of each plate.
// Keep the roots on the perimeter and the tips inside its convex footprint.
const fractures=new WeakMap()
function faults(p){
 const cached=fractures.get(p.edge)
 if(cached)return cached
 const rand=snowRandom(517*p.id+294),segments=[]
 function line(a,b,n,scale,branch,start,duration){
   let u=a.x,v=a.y
   const x=b.x-a.x,y=b.y-a.y
   for(let j=1;j<=n;j++){
     const progress=j/n,lateral=(rand()-.5)*.136*Math.sin(progress*Math.PI)
     const X=a.x+x*progress-y*lateral,Y=a.y+y*progress+x*lateral
     const w=scale*(1.17-.78*progress)/Math.max(1,Math.hypot(X-u,Y-v))
     segments.push([u,v,X,Y,(Y-v)*w,(u-X)*w,start+duration*progress])
     if(branch&&j>=2&&j<=n-2&&j%3===2){
       const side=rand()<.5?1:-1
       line({x:X,y:Y},{x:X*.62+y*side*.17,y:Y*.62-x*side*.17},4,scale*.56,false,start+duration*progress,duration*(1-progress))
     }
     u=X;v=Y
   }
 }
 const rim=p.edge,len=rim.length
 if(!p.chip){
   const start=p.crackTip%len
   for(let j=0;j<3;j++){
     const a=rim[(start+Math.floor(j*len*.357))%len]
     const b=rim[(start+Math.floor((j*.357+.47)*len))%len]
     const t=j===0?.73:.21+.26*rand()
     line(a,{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},j?7:13,j?.55:.88,true,j*.25,.83-j*.18)
   }
 }
 fractures.set(p.edge,segments)
 return segments
}

function current(){
 const geo=new T.PlaneGeometry(88,88,176,176).rotateX(-Math.PI/2)
 const material=new T.ShaderMaterial({
   uniforms:{waterDetail:{value:waterDetail()},clock:{value:0},waves:{value:Array.from({length:6},()=>new T.Vector4(0,0,9,0))}},
   vertexShader:`
    uniform float clock; varying vec3 world;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);

      p.y+=.043*sin(3.9*p.z+sin(p.x-clock)+clock)+.028*cos(p.x*3.-clock*4.+p.z*1.6);
      world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
    }`,
   fragmentShader:`
    uniform float clock; varying vec3 world;
    uniform vec4 waves[6];
    ${waterGLSL}
    void main(){
      vec2 p=world.xz;
      vec2 q=vec2(p.x-clock*.92,p.y+.13*sin(1.43*p.x-clock*1.72));
      vec4 film=facets(q*vec2(.78,1.46),clock*.47);
      vec4 fleck=texture2D(waterDetail,q*vec2(.13,.25)+film.xy*.032);
      vec2 slope=film.xy*.44;
      float air=.0;
      for(int i=0;i<6;i++){
        vec4 w=waves[i];
        if(w.z>1.3)continue;
        vec2 delta=p-w.xy-vec2(.36*w.z,0.);
        float d=length(delta);
        float ring=d-(.12+w.z*1.62)+film.x*.11;
        float packet=exp(-19.*ring*ring)*(1.-w.z/1.3)*min(w.w,1.5);
        slope+=packet*.52*sin(27.*ring)*delta/max(.026,d);
        air+=packet*(.24+.52*film.b+.25*sin(23.*ring));
      }
      vec3 normal=normalize(vec3(slope.x+.11*sin(4.*q.x-1.6*clock),1.,slope.y+.13*sin(5.*q.y+clock)));
      vec3 eye=waterView(world),R=reflect(-eye,normal);
      float rim=1.-clamp(dot(normal,eye),0.,1.);
      float deep=.45+.21*sin(q.y*3.2+q.x*.4)+.43*(film.a-.5)+.2*film.y;
      vec3 bed=mix(vec3(.002,.021,.057),vec3(.014,.196,.231),deep);
      vec3 overcast=mix(vec3(.21,.42,.59),vec3(.73,.84,1.),smoothstep(.19,.62,film.b+.22*R.y));
      vec3 c=mix(bed,overcast,.036+.87*rim*rim);
      c+=vec3(.55,.78,.96)*sunPath(R,normalize(vec3(-.25,.58,-.8)),108.)*.52;
      float slush=smoothstep(.69,.94,fleck.a)*(1.-smoothstep(.07,.34,fleck.b));
      c=mix(c,vec3(.63,.86,.97),clamp(slush*.71+air*(1.-fleck.b),0.,.91));
      gl_FragColor=vec4(c,1.);
    }
`
 })
 return new T.Mesh(geo,material)
}

// Only the visible part of the ice sheet streams into the buffer. A bevel,
// blue side wall and pale waterline share the exact motion of the collider.
export function river(scene,e){
 const capacity=105000
 const geo=new T.BufferGeometry()
 const attribute=size=>new T.BufferAttribute(new Float32Array(capacity*size),size).setUsage(T.DynamicDrawUsage)
 const pts=attribute(3),colors=attribute(3),uv=attribute(2),weight=attribute(1)
 geo.setAttribute('iceWeight',weight)
 // Lambert's shadow bias shader needs a valid normal even with flat shading.
 const normals=new Int8Array(capacity*3)
 for(let i=1;i<normals.length;i+=3)normals[i]=1
 geo.setAttribute('normal',new T.BufferAttribute(normals,3))
 geo.setAttribute('position',pts);geo.setAttribute('color',colors);geo.setAttribute('uv',uv)
 const plates=new T.Mesh(geo,frostMaterial(e,true))
 plates.frustumCulled=false;plates.receiveShadow=true
 const water=current(),stop=road(scene)
 scene.add(plates,water)
 const lip=new T.Color(0xe4fdff),edge=new T.Color(0x24779f),breakage=new T.Color(0x2a608b),ice=new T.Color()
 const rime=new T.Color(0xbaf5ff),blue=new T.Color(0x359abc),chip=new T.Color(0x81d8f6)
 const frustum=new T.Frustum(),sphere=new T.Sphere(),view=new T.Matrix4()
 let n=0,x,z,h,c,s,dx,dz,bx,bz
 function vert(u,v,offset,color){
   const X=u*c-v*s,Z=u*s+v*c
   pts.setXYZ(n,x+X/U,h+offset+(X*dx+Z*dz)/U,z+Z/U)
   weight.setX(n,color===ice?1:0)
   uv.setXY(n,(bx+u)/U,(bz+v)/U)
   colors.setXYZ(n++,color.r,color.g,color.b)
 }
 function strip(a,b,A,B,first,last){
   vert(...a,first);vert(...b,first);vert(...A,last)
   vert(...b,first);vert(...B,last);vert(...A,last)
 }
 return (focus,camera)=>{
   const r=e.riverRun
   stop.visible=!!r&&abs(e.player.y-roadY)<1210
   if(stop.visible)stop.position.x=r.center/U
   water.visible=plates.visible=!!r
   if(!r)return
   if(camera)frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   water.position.set(Math.floor(focus.x),sea-.22,Math.floor(focus.z))
   water.material.uniforms.clock.value=e.time
   const waves=water.material.uniforms.waves.value
   let used=0
   for(let j=r.bursts.length-1;j>=0&&used<waves.length;j--){
     const b=r.bursts[j],age=r.seconds-b.at
     if(age>1.3)break
     if(b.kind==='stress'||b.kind==='crack')continue
     waves[used++].set(b.x/U,b.y/U,age,b.power)
   }
   while(used<waves.length)waves[used++].z=9
   plates.material.contactY=sea+r.surface/U
   n=0
   for(const p of r.ice.piecesNear(focus.x*U,focus.z*U,1100)){
     if(p.submerged>=.99)continue
     x=p.x/U;z=p.y/U;h=sea+p.bob/U
     sphere.center.set(x,h,z);sphere.radius=p.radius/U+.84
     if(camera&&!frustum.intersectsSphere(sphere))continue
     c=cos(p.angle);s=sin(p.angle);dx=p.tiltX;dz=p.tiltY;bx=p.homeX;bz=p.homeY
     const stress=p.warned?min(1,(r.seconds-p.warnAt)/Math.max(.09,p.releaseAt-p.warnAt)):0
     const gap=p.free?.986:1
     ice.setHex(0x97d6ef)
     if(p.free)ice.lerp(lip,.14+.14*sin(p.id)).lerp(blue,p.submerged*.86)
     const rim=p.edge,split=p.free||p.warned
     if(n+rim.length*(split?21:3)+1600>capacity)break
     const bevel=split?min(.18,5.25/p.radius):0
     const growth=p.free?1:min(1,stress*1.16)
     function progress(j){
       const along=abs(j-p.crackTip)/rim.length
       return min(1,max(0,(growth-1.69*min(along,1-along))*8))
     }
     function corners(j){
       const {x:u,y:v}=rim[j],scale=gap-bevel*progress(j)*(.66+.39*sin(j*8.478+p.id))
       return [[u*scale,v*scale,0],[u*gap,v*gap,p.free?.046*sin(j*7.42)-.022:.002],
         [u*gap,v*gap,-.11],[u*gap,v*gap,-.51]]
     }
     let a=corners(rim.length-1)
     for(let j=0;j<rim.length;j++){
       const b=corners(j)
       vert(0,0,0,ice);vert(...b[0],ice);vert(...a[0],ice)
       if(split&&(progress(j)||progress((j+rim.length-1)%rim.length))){
         const warning=p.free?lip:breakage
         strip(a[0],b[0],a[1],b[1],j%4===0?chip:rime,warning)
         strip(a[1],b[1],a[2],b[2],warning,blue)
         strip(a[2],b[2],a[3],b[3],j%3?blue:chip,edge)
       }
       a=b
     }
     if(!split)continue
     for(const [u,v,U1,V1,wx,wz,progress] of faults(p)){
       if(!p.free&&progress>stress+.09)continue
       const width=p.free?.98:1.56,ax=wx*width,az=wz*width
       const A=[u*gap,v*gap,.016],B=[U1*gap,V1*gap,.016]
       strip(A,B,[A[0]+ax*1.62,A[1]+az*1.62,.016],[B[0]+ax*1.62,B[1]+az*1.62,.016],lip,rime)
       strip(A,B,[A[0]-ax*1.85,A[1]-az*1.85,.016],[B[0]-ax*1.85,B[1]-az*1.85,.016],breakage,p.free?blue:breakage)
     }
   }
   for(const attr of [pts,colors,uv,weight]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,n*attr.itemSize);attr.needsUpdate=true
   }
   geo.setDrawRange(0,n)
 }
}
