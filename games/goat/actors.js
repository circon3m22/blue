import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {sin,cos,PI}=Math
const black=0x201624,bark=0xa8582d,honey=0xdb8843,cream=0xffdb94,ink=0x171729
// Batch parts that move together, keeping each pivot independent.
const material=new T.MeshStandardMaterial({vertexColors:true})
function bake(p){
 const parts=p.children.filter(m=>m.isMesh)
 if(!parts.length)return
 const geos=parts.map(m=>{
   m.updateMatrix()
   const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()).applyMatrix4(m.matrix)
   const colors=new Float32Array(g.attributes.position.count*3)
   for(let i=0;i<colors.length;i+=3)m.material.color.toArray(colors,i)
   g.setAttribute('color',new T.BufferAttribute(colors,3));g.deleteAttribute('uv')
   return g
 })
 p.remove(...parts)
 const m=new T.Mesh(mergeGeometries(geos),material)
 m.castShadow=m.receiveShadow=true;p.add(m)
}
export function models({group,ball,box,tube,rod,blob}){
 function sahur(){
   const root=new T.Group(),body=group(root,0,.41),limbs=[],eyes=[]
   tube(body,honey,0,.64,0,.391,.408,1.22,24)
   tube(body,bark,0,.042,0,.409,.365,.084,24)
   tube(body,0xe19a50,0,1.27,0,.337,.394,.087,24)
   for(let i=0;i<6;i++)tube(body,i%2?0xf9c577:0xb77337,0,1.316+.002*i,0,.33-i*.054,.33-i*.054,.009,30)
   for(let i=0;i<35;i++){
     const a=i*2.4,r=.399,h=.1+.4*(i%7)/7,y=.08+(i*13%21)/21*.89
     if(y>.41&&cos(a)>.58)continue
     const m=box(body,i%2?0xc07133:0xf2a958,sin(a)*r,y+h*.4,cos(a)*r,.014+(i%3)*.008,h,.018)
     m.rotation.y=a
   }
   for(const s of [-1,1]){
     const leg=group(root,.18*s,.46),arm=group(body,.4*s,.49)
     limbs.push({arm,leg})
     tube(leg,bark,0,-.213,0,.064,.071,.42)
     ball(leg,0xb96c32,0,-.391,.057,.105,.076,.172)
     tube(arm,bark,0,-.174,0,.056,.06,.36)
     ball(arm,honey,0,-.367,.03,.085,.097,.097)
     const eye=group(body,s*.172,.842,.346);eyes.push(eye)
     eye.rotation.y=s*.28
     ball(eye,0x6a3626,0,0,0,.126,.159,.061)
     ball(eye,0xfff9df,0,0,.02,.111,.136,.065)
     ball(eye,black,-s*.014,0,.068,.064,.096,.041)
     ball(eye,0xffffff,-.022,.042,.105,.019,.025,.01)
     ball(body,0x673320,s*.172,1.045,.35,.098,.027,.039).rotation.z=s*.18
     ball(body,0xf2a556,s*.28,.657,.272,.098,.077,.055)
     if(s<0){
       const bat=group(arm,0,-.355,.02)
       bat.rotation.x=1.28;bat.rotation.z=.24
       tube(bat,0x743420,0,.045,0,.047,.035,.43)
       tube(bat,0xc57739,0,.52,0,.105,.044,.55)
       tube(bat,0xda9043,0,.86,0,.103,.105,.18)
       ball(bat,honey,0,.95,0,.104,.065,.104)
       tube(bat,0x874125,0,.79,0,.106,.106,.04)
       ball(bat,bark,0,-.162,0,.06,.049,.06);bake(bat)
     }
     bake(eye);bake(leg);bake(arm)
   }
   ball(body,0xc37131,0,.672,.41,.098,.086,.093)
   for(let i=-6;i<6;i++){
     const lip=n=>new T.Vector3(n*.035,.487+.077*(n/6)**2,.405-n*n*.00141)
     rod(body,0x5c2c26,lip(i),lip(i+1),.016)
   }
   bake(body)
   return {root,pose(t,stride,swing,blink){
     body.position.y=.41+.038*stride*Math.abs(sin(t))
     body.rotation.x=.04*stride+.21*Math.max(0,swing)
     limbs.forEach(({arm,leg},i)=>{
       leg.rotation.x=(i?1:-1)*stride*sin(t)*.67
       arm.rotation.x=i?-leg.rotation.x*.67:-.73+leg.rotation.x*.32-swing
       arm.rotation.z=i?.18:-.26
       eyes[i].scale.y=blink?.09:1
     })
   }}
 }
 function skebob(){
   const root=new T.Group(),wings=[]
   ball(root,0x37242a,0,0,0,.42,.394,.52)
   ball(root,0x693929,0,-.087,.04,.371,.305,.435)
   ball(root,0x110f1b,0,.274,.193,.431,.303,.395)
   for(let i=0;i<31;i++){
     const a=i*2.4
     blob(root,i%2?0x0d0e18:0x211c28,.357*cos(a),.34+.09*sin(i*3),.19+.26*sin(a),.086,.16+(i%4)*.03,.095).rotation.z=-cos(a)*.94
   }
   for(const s of [-1,1]){
     ball(root,0xd18c42,s*.146,.341,.534,.105,.121,.068)
     ball(root,0x263552,s*.146,.346,.581,.067,.086,.049)
     ball(root,0xffffff,s*.146-.015,.377,.627,.019,.024,.01)
     const wing=group(root,s*.325,.083,.05);wings.push(wing)
     for(let i=0;i<7;i++){
       const m=ball(wing,i%2?0x171925:0x2a2433,s*(.42-i*.042),0,-i*.104,.61-i*.039,.071,.135)
       m.rotation.y=s*(.19+i*.076)
     }
     bake(wing)
     tube(root,0xd18a33,s*.155,-.411,.05,.024,.031,.2)
     for(let j=-1;j<2;j++)ball(root,0xffbf57,s*.155+j*.049,-.501,.106,.029,.035,.096)
   }
   for(let i=0;i<12;i++){
     const u=i/12
     ball(root,i<7?(i%2?0xbb5424:0xd36828):0x341e21,0,.133-.29*u*u,.5+u*.785,.24-.181*u,.168-.082*u,.176-.091*u)
   }
   bake(root)
   return {root,pose(t,dive){wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(dive?-.34:.14+sin(t)*.73))}}
 }
 return {sahur,skebob}
}
