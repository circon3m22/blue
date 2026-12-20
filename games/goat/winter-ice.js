import * as T from 'three'
import {sea,U} from './winter-land.js'
import {iceHeight} from '../snow/src/snow-ice-sheet'
import {roadY} from '../snow/src/snow-river-crossing'
import {group,box,rod,batch,bark,wood,gold,snow} from './winter-art.js'
const {abs,sin,cos,min}=Math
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
// Stream nearby plates into one buffer. The same moving rim, tilt and waterline
// that support the player form both the face and the deep blue exposed edge.
export function river(scene,e){
 const capacity=90000
 const geo=new T.BufferGeometry(),pts=new T.BufferAttribute(new Float32Array(capacity*3),3),colors=new T.BufferAttribute(new Float32Array(capacity*3),3)
 geo.setAttribute('position',pts);geo.setAttribute('color',colors)
 const plates=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
 plates.frustumCulled=false;plates.receiveShadow=true
 const surface=new T.PlaneGeometry(90,90,110,110).rotateX(-Math.PI/2),v=surface.attributes.position
 const col=new T.BufferAttribute(new Float32Array(v.count*3),3)
 surface.setAttribute('color',col)
 const water=new T.Mesh(surface,new T.MeshPhongMaterial({vertexColors:true,shininess:39,specular:0xa2e1ff,flatShading:true}))
 const stop=road(scene)
 scene.add(plates,water)
 const lip=new T.Color(0xe4fdff),edge=new T.Color(0x3e91b5),breakage=new T.Color(0x2d567a),ice=new T.Color()
 let n=0
 function vert(x,y,z,c){pts.setXYZ(n,x,y,z);colors.setXYZ(n++,c.r,c.g,c.b)}
 return focus=>{
   const r=e.riverRun
   stop.visible=!!r&&abs(e.player.y-roadY)<1210
   if(stop.visible)stop.position.x=r.center/U
   water.visible=plates.visible=!!r
   if(!r)return
   const t=e.time
   water.position.set(Math.round(focus.x),sea-.22,Math.round(focus.z))
   for(let i=0;i<v.count;i++){
     const x=v.getX(i)+water.position.x,z=v.getZ(i)+water.position.z
     const f=sin(z*3.1+sin(x*.72-t)+t)*.48+cos(x*2.7-t*3+sin(z*4.8))*.43
     v.setY(i,f*.085)
     col.setXYZ(i,.017+.024*f,.13+f*.08,.225+f*.16)
   }
   v.needsUpdate=col.needsUpdate=true;surface.computeVertexNormals()
   n=0
   for(const p of r.ice.piecesNear(focus.x*U,focus.z*U,1020)){
     if(p.submerged>=.99)continue
     const c=cos(p.angle),s=sin(p.angle),x=p.x/U,z=p.y/U,h=sea+p.bob/U
     const gap=p.free?.963:p.warned?.979:.999
     ice.setHex([0x83cee5,0xa0e0ec,0x9bd5ed,0x89cae1][p.id%4])
     if(p.free)ice.lerp(lip,.4)
     const border=p.edge
     function point(o){
       const X=(o.x*c-o.y*s)*gap,Z=(o.x*s+o.y*c)*gap
       return [x+X/U,sea+iceHeight(p,p.x+X,p.y+Z)/U,z+Z/U]
     }
     let a=point(border.at(-1))
     for(const o of border){
       if(n>capacity-10)break
       const b=point(o),color=p.warned&&!p.free?breakage:p.free?lip:ice
       vert(x,h,z,ice);vert(...b,color);vert(...a,color)
       if(p.free||p.warned){
         vert(...a,lip);vert(...b,lip);vert(a[0],a[1]-.52,a[2],edge)
         vert(...b,lip);vert(b[0],b[1]-.52,b[2],edge);vert(a[0],a[1]-.52,a[2],edge)
       }
       a=b
     }
   }
   for(const attr of [pts,colors]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true
   }
   geo.setDrawRange(0,n)
 }
}
