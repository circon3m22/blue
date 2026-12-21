import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {PI,sin,cos,hypot,atan2,abs,min,max}=Math,TAU=2*PI
const mood={mangrove:{pace:.71,hop:[.53,1.30],age:6.4,size:[.84,1.06],count:10,
 inks:[0x685646,0x927550,0x493634,0xbfaa72,0xedc074,0x23413a,0x3e5440], tint:[0xffe6c1,0xd3ca84,0xbeede4,0xffd5a5],glow:0xadd86d},
 marsh:{pace:1.04,hop:[.42,1.07],age:8.1,size:[.94,1.23],count:11,
 inks:[0x566338,0x819650,0x3b4141,0xbbbb81,0xddb266,0x395d49,0x687343],tint:[0xd2f5af,0xe3eab7,0xb6ccc4,0xf2d796],glow:0xd9ca7b}}
export function swampRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296}}
const mix=(a,b,t)=>a+(b-a)*t
function paintGeometry(geometry,color){
 const ink=new T.Color(color),n=geometry.attributes.position.count,colors=new Float32Array(n*3)
 for(let k=0;k<n;k++)colors.set([ink.r,ink.g,ink.b],3*k)
 geometry.setAttribute('color',new T.BufferAttribute(colors,3));return geometry
}
function part(list,color,x,y,z,sx,sy,sz,{shape='sphere',tilt=0,turn=0}={}){
 let g=shape==='wart'?new T.DodecahedronGeometry(1,0):new T.SphereGeometry(1,8,5)
 if(g.index){const old=g;g=g.toNonIndexed();old.dispose()}
 g.scale(sx,sy,sz);g.rotateX(tilt);g.rotateY(turn);g.translate(x,y,z);list.push(paintGeometry(g,color))
}
function pack(list){const result=mergeGeometries(list,false);for(const g of list)g.dispose();return result}
function toadParts(kind){
 const [skin,back,shade,cream,iris,blotch,wart]=mood[kind].inks
 const body=[],fore=[],hind=[],rng=swampRandom(13881)
 // Flattened low-poly silhouette; +Z is the face. The shoulder/eye ledge
 // and paired wart rows remain legible under the map's overhead pixel shader.
 part(body,shade,0,.108,-.025,.211,.106,.258)
 part(body,skin,0,.153,-.035,.211,.117,.255)
 part(body,back,0,.234,-.048,.163,.054,.184,{tilt:.1})
 part(body,skin,0,.157,.157,.193,.094,.133)
 part(body,cream,0,.108,.218,.153,.036,.089)
 part(body,shade,0,.139,.264,.141,.012,.031)
 for(const side of [-1,1]){
  const x=.128*side
  part(body,blotch,.158*side,.193,-.06,.051,.030,.140,{turn:-side*.22})
  part(body,skin,x,.227,.157,.077,.075,.078)
  part(body,shade,x,.246,.184,.059,.052,.059)
  part(body,iris,x,.259,.203,.047,.034,.039)
  part(body,0x171d1c,x,.263,.232,.029,.012,.014)
  part(body,0xfff0b4,x-.010,.277,.236,.009,.009,.008,{shape:'wart'})
  for(let i=0;i<5;i++){
   const z=-.190+i*.069,s=.018+rng()*.020
   part(body,i%2?wart:blotch,side*(.064+rng()*.058),.252+rng()*.012,z,s,.013+rng()*.014,s*.85,{shape:'wart',turn:rng()*TAU})
  }
  part(hind,shade,side*.174,.070,-.148,.111,.056,.120,{turn:side*.25})
  part(hind,skin,side*.213,.096,-.144,.111,.061,.118,{turn:side*.31})
  part(hind,back,side*.256,.090,-.076,.051,.036,.095,{turn:-side*.31})
  part(fore,skin,side*.155,.059,.108,.040,.048,.095,{turn:side*.67})
  part(fore,shade,side*.216,.036,.175,.064,.029,.047,{turn:side*.76})
  for(let j=0;j<3;j++){
   const s=(j-1)*.025
   part(hind,j===1?cream:skin,side*(.256+s),.026,-.008+(j===1?.018:0),.014,.016,.046,{turn:side*(j-1)*.29})
   part(fore,j===1?cream:skin,side*(.226+s),.022,.217+(j===1?.010:0),.012,.013,.036,{turn:side*(j-1)*.35})
  }
 }
 return [pack(body),pack(hind),pack(fore)]
}
function dry(surfaceAt,x,z){
 const floor=surfaceAt(x,z)
 return floor&&Number.isFinite(floor.y)&&(floor.kind==='dry'||floor.kind==='leaf')?floor:null
}
const occupied=(frogs,f,x,z)=>frogs.some(o=>o!==f&&hypot(o.x-x,o.z-z)<.49)
function chooseHop(f,frogs,surfaceAt,player,scared,rng,profile){
 const away=scared?atan2(f.x-player.x,f.z-player.z):rng()*TAU
 for(let n=0;n<10;n++){
  const angle=away+(rng()-.5)*(scared?2.36:TAU)
  const distance=mix(...profile.hop,rng())*(scared?1.26:1)
  const x=f.x+sin(angle)*distance,z=f.z+cos(angle)*distance
  if(hypot(x-f.homeX,z-f.homeZ)>6.1||occupied(frogs,f,x,z))continue
  if(player&&hypot(x-player.x,z-player.z)<(scared?1.21:.81))continue
  if(scared&&hypot(x-player.x,z-player.z)<hypot(f.x-player.x,f.z-player.z)+.23)continue
  const floor=dry(surfaceAt,x,z),middle=dry(surfaceAt,(x+f.x)*.5,(z+f.z)*.5)
  if(!floor||!middle||abs(floor.y-f.y)>.58||middle.y>max(floor.y,f.y)+.21)continue
  return {x,z,y:floor.y,angle,duration:scared?.33:.42,amp:(scared?.25:.14)+.13*distance,elapsed:0}
 }
 return null
}
function fireflies(anchors,kind,rng){
 const positions=[],phase=[]
 const groups=min(6,anchors.length),counts=kind==='mangrove'?6:5
 for(let j=0;j<groups;j++){
  const a=anchors[Math.floor(j*anchors.length/groups)]
  for(let i=0;i<counts;i++){
   const r=.18+rng()*1.7,t=rng()*TAU
   positions.push(a.x+cos(t)*r,a.y+.36+rng()*.97,a.z+sin(t)*r);phase.push(rng()*TAU)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('aPhase',new T.Float32BufferAttribute(phase,1))
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 uniforms:{uTime:{value:0},uMotion:{value:1},uTint:{value:new T.Color(mood[kind].glow)}},
 vertexShader:`uniform float uTime,uMotion;
 attribute float aPhase;
 varying float vPulse;
 void main(){
  vec3 p=position+uMotion*vec3(sin(uTime*.71+aPhase)*.22,sin(uTime*.63+aPhase*1.71)*.14,cos(uTime*.55+aPhase)*.18);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float phase=sin(uTime*(.53+.23*sin(aPhase))+aPhase);
  float distanceFade=1.0-smoothstep(29.0,41.0,-mv.z);
  vPulse=(.38+.58*smoothstep(-.4,.69,mix(.29,phase,uMotion)))*distanceFade;
  gl_PointSize=3.0+3.0*vPulse;gl_Position=projectionMatrix*mv;
 }`,
 fragmentShader:`uniform vec3 uTint;
 varying float vPulse;
 void main(){
  float r=length(gl_PointCoord-.5)*2.0;
  if(r>1.0||vPulse<.001)discard;
  float core=1.0-smoothstep(.15,.43,r),halo=(1.0-smoothstep(.21,1.0,r))*.29;
  gl_FragColor=vec4(mix(uTint,vec3(1.0,.95,.66),core*.83),vPulse*(core+halo));
 }`})
 const points=new T.Points(geo,mat);points.frustumCulled=false;return points
}

// One zone instance: at most three opaque model batches plus one bounded glow
// draw. `surfaceAt` is the authoritative no-route dry/leaf footprint sampler.
export function createSwampLife(scene,{kind='mangrove',seed=872731,anchors=[],surfaceAt=()=>null,reducedMotion=()=>false,onCroak=()=>{}}={}){
 const profile=mood[kind]??mood.mangrove,rng=swampRandom(seed)
 if(!mood[kind])kind='mangrove'
 const root=new T.Group();root.name='goat-swamp-life-'+kind;root.visible=false;scene.add(root)
 const frogs=[]
 for(const a of anchors){
  const floor=dry(surfaceAt,a.x,a.z)
  if(!floor||occupied(frogs,null,a.x,a.z))continue
  frogs.push({x:a.x,y:floor.y,z:a.z,homeX:a.x,homeZ:a.z,angle:rng()*TAU,size:mix(...profile.size,rng()),rest:(.67+rng()*4)*profile.pace,fleeDelay:0,hop:null,croak:4+rng()*profile.age})
  if(frogs.length===profile.count)break
 }
 const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
 const temporary=new T.Object3D(),rotation=new T.Euler(0,0,0,'YXZ')
 const batches=frogs.length?toadParts(kind).map((geo,n)=>{
  const m=new T.InstancedMesh(geo,material,frogs.length);m.name=['swamp-toad-body','swamp-toad-hind-legs','swamp-toad-front-legs'][n]
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;root.add(m)
  frogs.forEach((f,i)=>m.setColorAt(i,new T.Color(profile.tint[i%profile.tint.length])));return m
 }):[]
 const lights=fireflies(frogs,kind,rng);lights.name='goat-swamp-fireflies';root.add(lights)
 let time=0,cleared=false
 function update(dt,{active,player,camera}={}){
  if(cleared)return
  const focus=camera?.position??camera??player
  const near=!!focus&&frogs.some(f=>hypot(f.homeX-focus.x,f.homeZ-focus.z)<45)
  root.visible=!!active&&near
  if(!root.visible)return
  const step=min(max(0,dt||0),.08),motion=!reducedMotion()
  time+=step;lights.material.uniforms.uTime.value=time;lights.material.uniforms.uMotion.value=Number(motion)
  const counts=[0,0,0]
  frogs.forEach((f,id)=>{
   if(hypot(f.x-focus.x,f.z-focus.z)>45)return
   f.rest-=step;f.croak-=step;f.fleeDelay-=step
   let scared=false,pitch=0,bend=0,air=0
   if(!f.hop){
    scared=!!player&&abs(player.y-f.y)<1.9&&hypot(player.x-f.x,player.z-f.z)<1.55
    if((scared&&f.fleeDelay<=0)||f.rest<=0){
     f.hop=chooseHop(f,frogs,surfaceAt,player,scared,rng,profile)
     if(f.hop)Object.assign(f.hop,{x0:f.x,y0:f.y,z0:f.z})
     else{f.rest=.60+rng()*.42;f.fleeDelay=.35}
    }else if(!scared&&f.croak<=0&&player&&hypot(player.x-f.x,player.z-f.z)<13){
     onCroak({x:f.x,y:f.y+.18,z:f.z});f.croak=profile.age*(1+rng()*1.76)
    }
   }
   if(f.hop){
    const h=f.hop,t=min(1,(h.elapsed+=step)/h.duration)
    f.angle=h.angle;f.x=mix(h.x0,h.x,t);f.z=mix(h.z0,h.z,t);f.y=mix(h.y0,h.y,t)
    air=4*t*(1-t)*h.amp*(motion?1:.53);pitch=motion?(.5-t)*.47:0;bend=air*1.55
    if(t>=1){f.hop=null;f.rest=(1.3+rng()*3.8)*profile.pace}
   }
   for(let part=0;part<batches.length;part++){
    const batch=batches[part],index=counts[part]++,breath=(motion&&!f.hop)?.019*sin(time*2.7+id):0
    rotation.set(part===1?-bend:part===2?bend*.72:pitch,f.angle,0)
    temporary.rotation.copy(rotation);temporary.position.set(f.x,f.y+air+(part===1?bend*.025:0),f.z)
    temporary.scale.set(f.size*(1+breath*.7),f.size*(1+breath-(part===1?bend*.30:0)),f.size*(1+(part===1?bend*.54:0)))
    temporary.updateMatrix();batch.setMatrixAt(index,temporary.matrix)
    batch.setColorAt(index,palette[id%palette.length])
   }
  })
  for(let i=0;i<batches.length;i++){
   const batch=batches[i];batch.count=counts[i];batch.instanceMatrix.needsUpdate=true
   if(batch.instanceColor)batch.instanceColor.needsUpdate=true
  }
 }
 const palette=profile.tint.map(ink=>new T.Color(ink))
 function dispose(){
  if(cleared)return
  cleared=true;scene.remove(root)
  for(const m of batches){m.geometry.dispose();m.dispose()}
  material.dispose();lights.geometry.dispose();lights.material.dispose()
 }
 return {root,update,dispose}
}
