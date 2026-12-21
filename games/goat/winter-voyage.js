import {waterDetail,waterGLSL} from './water-detail.js'
import * as T from 'three'
import {ease} from '../snow/src/snow-route'
import {road} from './winter-ice.js'
import {box,rod,rock,group,batch,snow,gold,wood,bark,plant,painted} from './winter-art.js'
const {sin,cos,PI,abs,min,max}=Math
const teal=0x165876,glass=0x2d506a,iron=0x262940,red=0xc23c36
function coach(g){
 const bus=group(g)
 box(bus,teal,0,1.63,0,8.52,2.38,2.41)
 box(bus,0xffbb4a,0,1.99,0,8.55,1.73,2.46)
 box(bus,snow,0,2.87,0,8.47,.18,2.48)
 box(bus,glass,4.29,2.03,0,.066,1.18,2.25)
 for(const s of [-1,1]){
   for(let i=0;i<7;i++){
     box(bus,iron,i*1.17-3.52,2.06,1.242*s,1.04,1.12,.044)
     box(bus,i===6?glass:0xffe6a1,i*1.17-3.52,2.06,1.28*s,.914,1,.045)
     box(bus,bark,i*1.17-3.68,1.75,1.31*s,.46,.39,.042)
   }
   for(const k of [-1,1]){
     rod(bus,iron,[k*2.88,.6,s],[k*2.88,.6,1.31*s],.6,.6,16)
     rod(bus,0xa0adbc,[k*2.88,.6,1.31*s],[k*2.88,.6,1.35*s],.34,.34,12)
   }
   box(bus,snow,0,1.19,1.262*s,8.52,.11,.08)
   box(bus,0xfff1b1,4.31,.98,.92*s,.08,.29,.45)
   box(bus,glass,2.43,1.48,s*1.33,1.05,2.14,.095)
   box(bus,iron,2.43,1.48,s*1.39,.08,2.14,.064)
 }
 batch(bus)
 return bus
}
function vessel(root){
 const ship=group(root)
 for(const s of [-1,1]){
   box(ship,teal,-.63,.69,1.73*s,12.6,2.33,.27)
   box(ship,red,-.63,.14,1.86*s,12.64,.53,.12)
   box(ship,snow,-.63,1.91,1.75*s,12.72,.21,.38)
   for(let i=0;i<5;i++){
     const w=1.86-i*.31
     box(ship,teal,5.84+i*.47,.65,0,.5,2.61,w*2)
     box(ship,snow,5.84+i*.47,2,0,.5,.16,w*2)
     box(ship,gold,-3.96+i*1.08,4.03,1.46*s,.81,.62,.05)
   }
   for(let i=0;i<12;i++){
     if(s>0&&i>7&&i<10)continue
     rod(ship,iron,[i-6,1.88,s*1.76],[i-6,2.49,s*1.76],.036)
     rod(ship,glass,[i-6,1.23,s*1.86],[i-6,1.23,s*1.94],.14)
   }
   if(s<0)box(ship,snow,-.56,2.49,s*1.76,11,.05,.05)
   else {box(ship,snow,-2.5,2.49,1.76,7,.05,.05);box(ship,snow,4,2.49,1.76,2,.05,.05)}
 }
 box(ship,bark,-.61,1.85,0,12.64,.2,3.54)
 box(ship,snow,-1.81,3.23,0,5.8,2.51,2.89)
 box(ship,glass,1.12,4,0,.055,.69,2.52)
 box(ship,red,-1.81,4.57,0,6.21,.2,3.36)
 rod(ship,iron,[-3.33,4.61,0],[-3.33,6.47,0],.48)
 rod(ship,red,[-3.33,5.3,0],[-3.33,6,0],.49)
 rod(ship,iron,[.07,4.6,0],[.07,7,0],.061)
 box(ship,red,-.52,6.76,0,1.13,.45,.06)
 for(let i=0;i<3;i++)box(ship,i===1?red:wood,4,2.18+i*.56,-.56,1.47,.54,1.23)
 batch(ship);return ship
}
function port(g){
 const pier=group(g)
 for(let i=0;i<24;i++)box(pier,i%2?wood:0x9b5739,2,1.09,4.4+i*.44,4,.28,.414)
 for(let i=0;i<5;i++)for(const k of [0,4])rod(pier,bark,[k,-2,4.64+i*2],[k,1.68,4.64+i*2],.176)
 box(pier,wood,2,1.66,3,1.62,.17,3.11).rotation.x=.29
 for(const x of [-14,-9,10,15]){
   box(pier,glass,x,1,7,4.8,4,5)
   box(pier,snow,x,3,7,5,.31,5.1)
   for(let i=0;i<4;i++)box(pier,gold,x-1.6+i,2,4.48,.6,.62,.1)
   rod(pier,iron,[x,.42,5],[x,10,5],.15)
   rod(pier,iron,[x,9,5],[x-4,9.3,2],.12)
 }
 batch(pier);return pier
}
function beach(g){
 const sand=group(g)
 box(sand,0xffdc98,13,-.70,0,20,2.61,42).rotation.z=.08
 for(let i=0;i<15;i++){
   const h=3+sin(i)*1.24,x=8+sin(i*32)*2,z=i*1.7-12
   if(z>-.8&&x<10)continue
   rod(sand,wood,[x,-.4,z],[x+.83,h,z],.17,.09)
   for(let j=0;j<7;j++){
     const a=j*2*PI/7
     rock(sand,j%2?0x19745e:0x699936,x+.83+sin(a),h,z+cos(a),.45,.34,1.54).rotation.set(.23,a,0,'YXZ')
   }
 }
 batch(sand);return sand
}
const shots=[
 [7.1,'Северный перевал','Последний рейс до порта. Успел!'],
 [5.2,'Ночной рейс','Скебоб по рации · Жду у третьего причала. Везём лекарства на Корду.'],
 [6.4,'Северный порт','На борт «Четверга»! Трап качается, держись за поручень.'],
 [7,'Шестой день в океане','Скебоб · Маяк погас! Дальше рифы. На шлюпке пройдёшь, а я останусь с грузом.'],
 [8,'Корда · Южная бухта','Скебоб · Как выберешься на берег, ответь по рации!']
]
// The same wind field as the bay, riding the long swell of the crossing.
// Local hull space keeps the bow wave and wake attached to the moving boat.
function crossingWater(){
 const material=new T.MeshPhongMaterial({shininess:47,specular:0x274565})
 const seaState={value:new T.Vector4()}
 material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{waterDetail:{value:waterDetail()},seaState})
   shader.vertexShader='varying vec3 seaPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     seaPoint=position;
   `)
   shader.fragmentShader=waterGLSL+'varying vec3 seaPoint;uniform vec4 seaState;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float t=seaState.x,storm=seaState.y,launch=seaState.z;
     vec2 q=seaPoint.xz;
     vec4 wave=facets(q.yx,t*(1.+storm));
     vec3 V=waterView(seaPoint);
     vec3 N=normalize(cross(dFdx(seaPoint),dFdy(seaPoint)));
     N=normalize(N+vec3(wave.r,0.,wave.g)*(.3+.23*storm));
     float fresnel=.058+.75*pow(1.-clamp(dot(N,V),0.,1.),4.);
     vec3 R=reflect(-V,N);
     vec3 cloud=mix(vec3(.32,.54,.73),vec3(.073,.113,.23),storm);
     outgoingLight=mix(outgoingLight*(.72+.35*wave.b),cloud*(.77+.34*wave.a),fresnel);
     outgoingLight+=vec3(.58,.78,1.)*sunPath(R,normalize(vec3(.04,.45,-.91)),95.)*(.54-.37*storm);
     vec2 local=q-vec2(seaState.w,0.);
     float span=mix(6.6,1.77,launch);
     float beam=mix(1.86,.75,launch);
     float edge=length(local/vec2(span,beam));
     float bow=1.-smoothstep(.0,.27,abs(edge-1.)+.15*wave.r);
     float path=abs(abs(local.y)-beam+min(.0,local.x)*.225);
     float wake=(1.-smoothstep(.02,.58,path+.29*wave.g))*smoothstep(.0,1.2,-local.x)*(1.-smoothstep(3.,11.,-local.x));
     float froth=storm*smoothstep(.22,.96,seaPoint.y)*(.51+.54*wave.a)+bow*.89+wake*.67;
     froth+=launch*smoothstep(3.1,5.1,q.x+.5*wave.b);
     vec3 white=mix(vec3(.75,.95,1.),vec3(.32,.48,.62),storm);
     outgoingLight=mix(outgoingLight,white,smoothstep(.75,1.6,froth+.43*wave.b+.19*wave.a+.26*(1.-smoothstep(.06,.32,texture2D(waterDetail,q*.23+.042*wave.xy-t*.043).b))));
     #include <opaque_fragment>
   `)
 }
 return {material,seaState}
}
export function passage(avatar,island,audio){
 const scene=new T.Scene(),{dog,legs,arms,body}=avatar
 const strip=road(scene);strip.position.set(0,0,0);strip.visible=true
 const forest=group(scene),bus=coach(scene)
 const trees=new T.InstancedMesh(plant('fir',1),painted,68),o=new T.Object3D()
 forest.add(trees)
 box(forest,snow,0,-.55,0,100,1,80)
 for(let i=0;i<68;i++){
   o.position.set(i<48?i*1.95-45:(i-58)*2.1,-.18,i<48?-14-abs(sin(i)*9):7+abs(sin(i)*6))
   o.scale.setScalar(.78+.46*sin(i*3.86));o.updateMatrix();trees.setMatrixAt(i,o.matrix)
 }
 const ship=vessel(scene),pier=port(scene),isle=beach(scene),boat=group(scene)
 for(const s of [-1,1]){
   box(boat,red,0,.22,s*.75,3.3,.57,.17)
   box(boat,snow,0,.48,s*.75,3.4,.09,.19)
   box(boat,wood,s*1.61,.22,0,.17,.57,1.49)
 }
 box(boat,wood,0,.12,0,3.5,.23,1.58);batch(boat)
 const ocean=new T.PlaneGeometry(110,110,140,140).rotateX(-PI/2),surf=ocean.attributes.position
 const {material,seaState}=crossingWater(),water=new T.Mesh(ocean,material)
 const hemi=new T.HemisphereLight(0xfff2ee,0x869ec7,1.2),sun=new T.DirectionalLight(0xffdcac,2)
 sun.position.set(11,14,-4);scene.add(hemi,sun,water,dog)
 scene.background=new T.Color();scene.fog=new T.Fog(0x899ac1,7,40)
 const lantern=new T.PointLight(0xffb039,9,7)
 scene.add(lantern)
 const drops=new T.InstancedMesh(new T.BoxGeometry(.012,.43,.012),new T.MeshBasicMaterial({color:0x97a8bb,transparent:true,opacity:.51}),700)
 scene.add(drops);drops.frustumCulled=false
 const label=document.createElement('div')
 label.style.cssText='position:fixed;left:50%;bottom:84px;transform:translateX(-50%);width:min(90vw,540px);text-align:center;font-size:19px;padding:12px;background:#11182ac9'
 document.body.append(label)
 const fade=document.querySelector('#fadeWinter')
 let shot=0,t=0,ended=false,foley=0
 function update(dt,cam){
   if(ended)return
   t+=dt
   if(t>=shots[shot][0]){
     t=0;shot++
     if(shot===shots.length){ended=true;island();return}
   }
   const [length,name,text]=shots[shot],u=t/length,storm=shot===3
   if(label.dataset.shot!==String(shot)){label.dataset.shot=String(shot);label.innerHTML='<span style="color:#ffcb6e">'+name+'</span><br>'+text}
   fade.style.opacity=max(0,1-min(t,length-t)*3)
   cam.fixedView=false;cam.photo=true;cam.fov=cam.aspect<.82?62:42;cam.updateProjectionMatrix()
   scene.background.setHex([0xffc6a5,0x313751,0xa8bdd8,0x364661,0xb7e6fb][shot])
   scene.fog.color.copy(scene.background)
   sun.intensity=storm?(.43+(sin(t*3)>.978?5:0)):shot===1?.26:1.75
   hemi.intensity=storm?.61:shot===1?.74:1.59
   forest.visible=strip.visible=bus.visible=shot<2
   trees.count=shot===0?68:48
   ship.visible=shot===2||storm;water.visible=shot>=2;pier.visible=shot===2
   isle.visible=boat.visible=shot===4;dog.visible=true
   lantern.visible=shot>1&&shot<4
   lantern.position.set(1.7,4.3,1.84)
   drops.visible=storm
   if(storm){
     for(let i=0;i<700;i++){
       o.scale.setScalar(1)
       o.position.set((i*14.23+t*6)%38-18,12-((i*3.743+t*17)%14),i*8.371%24-10)
       o.rotation.z=.33;o.updateMatrix();drops.setMatrixAt(i,o.matrix)
     }
     drops.instanceMatrix.needsUpdate=true
   }
   dog.rotation.set(0,0,0)
   let walk=0
   function look(x,y,z,a,b,c){cam.position.set(x,y,z);cam.lookAt(a,b,c)}
   if(shot===0){
     bus.position.x=-2.43-18*(1-ease(0,3,t))**2+19*ease(5.1,7.44,t)
     const f=ease(3.12,4.85,t)
     dog.position.set(.03,.44*f,-2.61+1.79*f);dog.visible=f<.93
     walk=sin(f*13)
     look(9-u*3,5.4,-10,.16,1.4,-.78)
   }else if(shot===1){
     bus.position.x=-19+38*u;dog.visible=false
     look(bus.position.x+9,4+u*3,10,bus.position.x,1.75,0)
   }else if(shot===2){
     ship.position.y=.077*sin(t*3)
     const z=9-8.42*ease(.24,6.2,t)
     dog.position.set(2,1.28+.76*ease(4.5,1.54,z),z);dog.rotation.y=PI
     walk=sin(t*10)
     look(10-u*3,6,10-u*3,2,2.1,z-1.1)
   }else if(storm){
     ship.position.set(0,.57*sin(2.4*t),0);ship.rotation.set(.103*cos(t*2),0,.136*sin(2.4*t+.7))
     ship.updateMatrix()
     dog.position.set(2,2.04,.99).applyMatrix4(ship.matrix)
     look(13-8*u,4+sin(t),15,1,2.12,0)
   }else{
     const f=ease(0,.7,u),g=ease(.66,.97,u)
     boat.position.set(-11+15.2*f,.13*sin(t*3),0);boat.rotation.z=.054*sin(t*3+.4)
     dog.position.set(boat.position.x+g*2.6,.24+boat.position.y*(1-g)+.89*sin(g*PI),0)
     dog.rotation.y=PI/2;walk=sin(g*10)
     look(boat.position.x+3,3.3,8,boat.position.x+2,1,0)
   }
   body.position.y=.54+.049*abs(walk)
   for(let i=0;i<2;i++){legs[i].rotation.x=(i?1:-1)*walk*.75;arms[i].rotation.x=-legs[i].rotation.x*.72}
   if(water.visible){
     seaState.value.set(t,+storm,+(shot===4),shot===4?boat.position.x:0)
     water.material.color.setHex(storm?0x135174:shot===4?0x19b9bf:0x427ea3)
     for(let i=0;i<surf.count;i++){
       const x=surf.getX(i),z=surf.getZ(i)
       surf.setY(i,(storm?.75:.11)*(sin(x*.48-2.4*t+sin(z))+.37*sin(z*.94+x*.9+t*3)))
     }
     surf.needsUpdate=true;ocean.computeVertexNormals()
   }
   cam.updateMatrixWorld()
   audio.tick(dt,dog.position,cam,{storm:storm?1:.1,river:water.visible?1:0,speed:shot===1?.95:.23})
   foley-=dt
   if(foley<0){
     audio.play(storm?'splash':walk?'tool':shot===4?'water':'choppy',dog.position,storm?.48:.12,storm?.72:.69)
     foley=walk?.33:1.2
   }
 }
 return {scene,update}
}
