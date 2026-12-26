import {group,rock,box,batch} from './winter-art.js'
import {waterDetail,waterGLSL} from './water-detail.js'
import * as T from 'three'
import {ease} from '../snow/src/snow-route'
import {road} from './winter-ice.js'
import {coach,vessel,port,valley} from './voyage-models.js'
import {sky} from './voyage-sky.js'
const {sin,cos,PI,abs,min,max}=Math
function cheremsha(ball,box){
  const fur=0x9a7966,ash=0x624a48,light=0xe6c6a4,white=0xffecd0,ink=0x302336;
  for(const s of [-1,1]){
    ball(ash,s*.165,.14,0,.136,.172,.165);
    ball(light,s*.165,.096,.073,.152,.093,.173);
    ball(fur,s*.31,.47,.02,.113,.214,.119,0,0,s*.14);
    ball(white,s*.34,.318,.053,.099,.098,.103);
  }
  ball(fur,0,.504,0,.342,.413,.303);
  ball(light,0,.465,.128,.26,.335,.203);
  for(let j=0;j<20;j++){
    const a=j*2.4;
    ball(j%3?0xc0a088:light,.312*Math.sin(a),.705+.049*Math.cos(5*a),.265*Math.cos(a),.146,.23,.143,0,0,.52*Math.sin(a));
  }
  ball(0x126572,0,.79,0,.432,.115,.382);
  ball(0xffc15a,0,.761,.395,.092,.091,.032);
  ball(fur,0,1.121,0,.459,.386,.405);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const r=[.146,.151,.093][j];
      ball(j===2?ash:fur,s*(.235+j*.09),1.468+j*.178,0,r,.228,.088,0,0,-s*.43);
      ball(j===2?0xb07678:0xecac96,s*(.235+j*.09),1.468+j*.178,.048,r*.62,.186,.058,0,0,-s*.43);
      ball(j%2?light:0xd9b395,s*(.343+j*.026),1.126-j*.081,.096,.147,.129,.19,0,0,s*.48);
    }
    ball(ash,s*.168,1.172,.304,.133,.16,.086);
    ball(ink,s*.168,1.147,.374,.087,.113,.047);
    ball(0xe4a341,s*.168,1.139,.409,.06,.076,.026);
    ball(ink,s*.166,1.148,.429,.043,.066,.02);
    ball(white,s*.154,1.19,.446,.024,.024,.012);
    ball(light,s*.19,1.296,.346,.113,.033,.036,0,0,s*.27);
    ball(white,s*.09,1.014,.365,.148,.104,.099);
    for(let j=0;j<3;j++)box(ash,.273*s,1.021+j*.023,.439,.271,.008,.01,0,0,s*(j-1)*.19);
  }
  ball(ink,0,1.073,.455,.079,.049,.043);
  ball(light,0,.937,.351,.136,.069,.061);
}
const shots=[
 [7.6,'Северный перевал','Последний автобус до порта. Успел!'],
 [5.6,'Ночной рейс','Черемша по рации · Кнопик, жду у третьего причала.'],
 [7.8,'Северный порт','Везём лекарства на Корду. Помоги закрепить ящики!'],
 [9.4,'Шестая ночь в океане','Маяк погас! Дальше рифы!'],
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
     float t=seaState.x,storm=seaState.y;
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
     float span=6.6;
     float beam=1.86;
     float edge=length(local/vec2(span,beam));
     float bow=1.-smoothstep(.0,.27,abs(edge-1.)+.15*wave.r);
     float path=abs(abs(local.y)-beam+min(.0,local.x)*.225);
     float wake=(1.-smoothstep(.02,.58,path+.29*wave.g))*smoothstep(.0,1.2,-local.x)*(1.-smoothstep(3.,11.,-local.x));
     float froth=storm*smoothstep(.22,.96,seaPoint.y)*(.51+.54*wave.a)+bow*.89+wake*.67;

     vec3 white=mix(vec3(.75,.95,1.),vec3(.32,.48,.62),storm);
     outgoingLight=mix(outgoingLight,white,smoothstep(.75,1.6,froth+.43*wave.b+.19*wave.a+.26*(1.-smoothstep(.06,.32,texture2D(waterDetail,q*.23+.042*wave.xy-t*.043).b))));
     #include <opaque_fragment>
   `)
 }
 return {material,seaState}
}
export function passage(avatar,island,audio){
 const scene=new T.Scene(),{dog,legs,arms,body}=avatar
 const strip=road(scene);strip.position.set(-1.85,0,0)
 const forest=valley(scene),{bus,drive}=coach(scene)
 const {ship,flag,radar,load}=vessel(scene),pier=port(scene)
 const mate=group(ship,2.77,2.09,.61),coat=group(mate)
 cheremsha((c,x,y,z,a,b,d,r=0,h=0,k=0)=>rock(coat,c,x,y,z,a,b,d).rotation.set(r,h,k),
   (c,x,y,z,a,b,d,r,h,k)=>box(coat,c,x,y,z,a,b,d).rotation.set(r,h,k))
 batch(coat)
 const dome=sky(scene)
 const ocean=new T.PlaneGeometry(144,144,168,168).rotateX(-PI/2),surf=ocean.attributes.position
 const {material,seaState}=crossingWater(),water=new T.Mesh(ocean,material)
 const hemi=new T.HemisphereLight(0xfff2ee,0x869ec7,1.2),sun=new T.DirectionalLight(0xffdcac,2)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.4,far:68})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;sun.shadow.bias=-.00023
 scene.add(hemi,sun,sun.target,water,dog)
 scene.fog=new T.Fog(0x899ac1,12,56)
 const drops=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xc2dcff,transparent:true,opacity:.49,depthWrite:false}),620)
 scene.add(drops);drops.frustumCulled=false
 const mist=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({transparent:true,opacity:.35,depthWrite:false}),90)
 scene.add(mist);mist.frustumCulled=false
 const o=new T.Object3D(),label=document.createElement('div')
 label.style.cssText='position:fixed;left:50%;bottom:max(4vh,env(safe-area-inset-bottom));transform:translateX(-50%);width:94%;text-align:center;font:clamp(14px,2.2vw,18px)/1.4 Tiny,sans-serif;color:white;text-shadow:1px 2px 2px #121427;pointer-events:none'
 const title=document.createElement('div')
 title.style.cssText='position:fixed;top:max(18px,5vh);left:4vw;color:#fff4cc;font:clamp(14px,2vw,18px) Tiny,sans-serif;text-shadow:1px 2px 2px #121427;letter-spacing:1px'
 document.body.append(label,title)
 // A fresh tab needs a gesture to start Web Audio. Arrival from the bus
 // already has one, so only the standalone replay waits for the viewer.
 let waiting=location.hash==='#voyage'
 if(waiting){
   const play=document.createElement('button')
   play.className='gold'
   play.textContent='▶  Путь на Корду'
   play.style.cssText='position:fixed;bottom:15%;left:50%;transform:translateX(-50%);white-space:nowrap;z-index:5'
   play.onclick=()=>{waiting=false;play.remove()}
   document.body.append(play)
 }
 const fade=document.querySelector('#fadeWinter')
 let shot=0,t=0,ended=false,foley=0,cue=0
 const sounds=[[[.15,'diesel',.55]],[[0,'diesel',.36],[1.1,'signal',.24]],[[.24,'foghorn',.58]],[[1.65,'thunder',.87],[5.53,'splash',.9]]]
 const detailed=typeof KORDA_WINTER!=='undefined'&&KORDA_WINTER
 function update(dt,cam){
   if(ended)return
   if(waiting)dt=0
   t+=dt
   while(t>=shots[shot][0]){
     t-=shots[shot][0];shot++;cue=0;foley=0
     if(shot===shots.length){ended=true;island();return}
   }
   const [length,name,text]=shots[shot],u=t/length,storm=shot===3,night=shot===1
   if(detailed)KordaScore.enter(['winter','winter','harbour','battle'][shot])
   mate.position.x=storm?2.77:3.26
   mate.rotation.y=storm?.28:.15
   coat.rotation.z=.049*sin(t*3)
   coat.position.y=.024*sin(t*4)
   const line=storm?(t<3.1?"Черемша · Волной пробило борт! Нас сносит к Дикому пляжу!":
     t<6.35?"За бортом три ящика с лекарствами. На берегу сахуры!":
     "Кнопик, бери шлюпку! Найдёшь груз — дай сигнал. Я спасу судно."):text
   if(label.textContent!==line){
     title.textContent=name.toUpperCase()
     label.innerHTML='<span style="padding:3px 8px;background:#0b1528b8;box-decoration-break:clone">'+line+'</span>'
   }
   title.style.opacity=String(1-ease(2.4,3.8,t))
   label.style.opacity=String(ease(.61,1.1,t)*(1-ease(length-.68,length-.25,t)))
   fade.style.opacity=waiting?"0":String(max(0,1-min(t,length-t)*3.3))
   cam.fixedView=false;cam.photo=true
   const flash=storm?Math.exp(-abs(t-1.6)*11)+.54*Math.exp(-abs(t-1.92)*16):0
   scene.fog.color.setHex([0xffc7b1,0x373f72,0xffccb3,0x536e91,0xabe7ed][shot])
   sun.intensity=storm?.6+flash*5:night?.48:2.27
   sun.color.setHex(storm||night?0xc1dcff:0xffe1ae)
   hemi.intensity=storm?.83+flash:night?.67:1.55
   forest.visible=strip.visible=bus.visible=shot<2
   ship.visible=shot===2||storm;water.visible=shot>=2;pier.visible=shot===2
   dog.visible=true
   drops.visible=shot<3||storm
   mist.visible=shot>=2
   dog.rotation.set(0,0,0)
   let walk=0,brace=0
   function look(x,y,z,a,b,c,fov=38,roll=0){
     cam.fov=2*Math.atan(Math.tan(fov*PI/360)*Math.max(1,Math.min(2.05,1.22/cam.aspect)))*180/PI
     cam.updateProjectionMatrix()
     cam.position.set(x,y,z);cam.lookAt(a,b,c);cam.rotateZ(roll)
     sun.target.position.set(a,0,c);sun.position.set(a+8,17,c+9)
   }
   if(shot===0){
     const x=waiting?-2.55:-2.55-17*(1-ease(0,3.12,t))**2+13*ease(5.83,8.48,t)
     drive(x,ease(2.69,3.44,t)-ease(5.03,5.62,t))
     const f=ease(3.21,5.12,t)
     dog.position.set(.13*(1-f),.57*ease(.48,.97,f),-2.67+1.62*f);dog.visible=f<.94
     walk=sin(f*13)
     if(t<2.82)look(x+10.7,1.46+u*3,-7.2,x+1.8,1.64,0,33)
     else if(t<5.53)look(3.66-u*2,1.41,-5.98,.12,1.18,-1.92,36)
     else look(-8.2,2.46,-6.8,x-.78,1.37,0)
   }else if(night){
     const x=-16+32*u;drive(x,0);dog.visible=false
     look(x+9-13*u,2.3+3*u,11+4*u,x,2.57,0,39)
   }else if(shot===2){
     ship.position.y=.054*sin(t*2.5)
     const z=10.4-9.83*ease(.38,7.36,t)
     dog.position.set(2.41,1.35+.74*ease(4.4,1.78,z),z);dog.rotation.y=PI
     walk=sin(t*10)*ease(.38,1.32,t)*(1-ease(6.54,7.36,t))
     if(t<3.6)look(15-u*6,7.9-u*5,17,1.55,3,2,38)
     else look(5.9-u,3.24,2.4+z,2.4,dog.position.y+1,z-.64,41)
   }else if(storm){
     ship.position.set(0,.61*sin(2.4*t),0);ship.rotation.set(.13*cos(t*2),0,.136*sin(2.4*t+.7))
     ship.updateMatrix()
     dog.position.set(1.48,2.09,1.16).applyMatrix4(ship.matrix)
     dog.quaternion.copy(ship.quaternion);dog.rotateY(.74);brace=1
     const f=ease(3.2,5.82,t)
     load.position.set(3.99-f*2,2.53+.87*sin(PI*f)-2.9*f**5,.81+f*2.98)
     load.rotation.x=-f*3.42;load.rotation.y=.6*f
     if(t<3.42)look(17-8*u,2.2+.63*sin(t),14,1,3.26,0,36,.047*sin(t*2))
     else if(t<6.32)look(5.86,3.57-f,6.53,2.36,2.97-f,1.3+f,41,.054*sin(t*2))
     else look(5.65-u,3.65,5.7,2.13,dog.position.y+.92,.92,cam.aspect<.8?47:33,.03*sin(t*3))
   }
   flag.rotation.y=.19*sin(t*5);radar.rotation.y=t*1.9
   body.position.y=.54+.049*abs(walk)-.065*brace
   avatar.head.rotation.set(-.06+.075*sin(t*2),.19*sin(t*1.6),-.055*cos(t*2))
   avatar.tail.rotation.y=.42*sin(t*5)
   for(let i=0;i<2;i++){
     legs[i].rotation.x=(i?1:-1)*walk*.75
     arms[i].rotation.x=-legs[i].rotation.x*.72-brace*1.32
     avatar.eyes[i].scale.y=max(.06,min(1,abs((t%3.8)-2.7)*12))
   }
   dome(cam,shot,t,flash)
   if(drops.visible){
     for(let i=0;i<drops.count;i++){
       const s=.014+.021*(i%13)/13
       o.scale.set(s,storm?.48:s,s)
       o.position.set(cam.position.x+((i*14.23+t*(storm?6:.46))%32-16),13-((i*3.743+t*(storm?17:1.32))%14),cam.position.z+i*8.371%32-16)
       o.rotation.z=storm?.33:0;o.updateMatrix();drops.setMatrixAt(i,o.matrix)
     }
     drops.instanceMatrix.needsUpdate=true
   }
   if(water.visible){
     seaState.value.set(t,+storm,0,0)
     water.material.color.setHex(storm?0x135174:0x427ea3)
     for(let i=0;i<surf.count;i++){
       const x=surf.getX(i),z=surf.getZ(i)
       surf.setY(i,(storm?.75:.11)*(sin(x*.48-2.4*t+sin(z))+.37*sin(z*.94+x*.9+t*3)))
     }
     surf.needsUpdate=true;ocean.computeVertexNormals()
     for(let j=0;j<mist.count;j++){
       const f=(j*.618+t*(storm?1.17:.51))%1
       if(shot===2){
         o.position.set(-3.73-f*3,6+f*4,sin(j)*.42);o.scale.setScalar(.31+.62*f)
       }else{
         const size=(.03+.16*sin(j*27)**2)*(1-f)
         o.scale.set(size*1.7,size,size)
         o.position.set(7.3-f*6,.18+sin(f*PI)*2.36*abs(sin(j*6.56)),(j%2?1:-1)*(.48+f*2.56))
       }
       o.updateMatrix();mist.setMatrixAt(j,o.matrix)
     }
     mist.material.color.setHex(shot===2?0x63708e:0xe6fcff);mist.instanceMatrix.needsUpdate=true
   }
   cam.updateMatrixWorld()
   audio.tick(dt,dog.position,cam,{storm:storm?1:.1,river:water.visible?1:0,speed:night?.95:.23})
   const next=sounds[shot][cue]
   if(!waiting&&detailed&&next&&t>=next[0]){audio.play(next[1],dog.position.clone(),next[2]);cue++}
   foley-=dt
   if(foley<0&&abs(walk)>.5){
     audio.play(detailed?shot===0?'powder':shot===2?'deck':'grit':'tool',dog.position,.23)
     foley=.29
   }
 }
 return {scene,update}
}
