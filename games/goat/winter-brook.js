import {waterDetail,waterGLSL} from './water-detail.js'
import * as T from 'three'
import {streamX,streamWidth,ease} from '../snow/src/snow-route'
import {snowRandom} from '../snow/src/snow-random'
import {rock,rod,bake,snow,painted} from './winter-art.js'

const {sin,cos,abs,min,max,exp}=Math
// Small cascades separated by deeper pools. The downstream slope is
// independent of the cross slope of the hills on either side.
function level(y){
 return -.49-.0012*(y-1220)-.155*ease(1524,1544,y)-.23*ease(1622,1638,y)
   -.18*ease(1800,1818,y)-.15*ease(1921,1937,y)
}
export function channel(x,y,base){
 if(x<1070||x>1600||y<1220||y>2130)return base
 const w=streamWidth(y),d=abs(x-streamX(y))-w
 const mix=ease(0,7,w)*(1-ease(6,72,d))
 const bank=level(y)-.139+.246*ease(-3,13,d)
 return base+(bank-base)*mix
}

function rapids(){
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide})
 const time={value:0},splash={value:new T.Vector3(0,0,-10)}
 mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{time,splash,waterDetail:{value:waterDetail()}})
   shader.vertexShader='attribute vec3 wake;varying vec3 eddy;varying vec2 reach,world;varying vec3 waterPoint;uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     reach=uv;eddy=wake;world=position.xz;waterPoint=position;
     transformed.y+=.013*sin(uv.y*13.-time*6.+uv.x*3.)+.014*wake.x*sin(uv.y*25.-time*11.);
   `)
   shader.fragmentShader=waterGLSL+'varying vec3 eddy;varying vec2 reach,world;varying vec3 waterPoint;uniform float time;uniform vec3 splash;\n'+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec2 lane=vec2(reach.x+eddy.y,reach.y-time*.88);
     vec4 flow=facets(lane*vec2(2.4,.87),time*.42);
     vec4 foam=texture2D(waterDetail,lane*vec2(.22,.15)+.04*flow.xy);
     vec2 delta=world-splash.xy;
     float age=time-splash.z;
     delta.y-=.53*age;
     float ring=length(delta)-age*.83+.086*flow.y;
     float wake=exp(-56.*ring*ring)*(1.-smoothstep(.06,.73,age));
     vec2 slope=flow.xy*(.36+.44*eddy.x)+delta/max(.02,length(delta))*wake*.28*sin(36.*ring);
     vec3 N=normalize(vec3(slope.x,1.,slope.y+.19*eddy.x+.086*cos(16.*lane.y)));
     vec3 V=waterView(waterPoint),R=reflect(-V,N);
     float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
     vec4 gravel=texture2D(waterDetail,world*.26+slope*.07);
     vec3 bed=mix(vec3(.031,.063,.078),vec3(.21,.265,.255),
          smoothstep(.13,.58,gravel.b)*(.64+.36*gravel.a));
     vec3 pool=mix(vec3(.004,.042,.084),vec3(.022,.31,.327),
        clamp(.4+eddy.z*.43+.21*flow.x+.29*slope.y,0.,1.));
     pool+=bed*(.21+.53*abs(reach.x))+.055*flow.a;
     pool=mix(pool,vec3(.51,.76,.96),.045+.76*fresnel);
     float lace=1.-smoothstep(.08,.38,foam.b);
     float froth=eddy.x*.81+smoothstep(.7,1.,abs(reach.x))*.68+.51*wake;
     float cap=smoothstep(.62,1.29,froth+.4*lace+.42*flow.b)*min(1.,froth*2.7);
     pool=mix(pool,vec3(.64,.89,1.)*(.69+.38*flow.a),cap);
     outgoingLight*=pool;
     outgoingLight+=vec3(.44,.67,.91)*sunPath(R,normalize(vec3(-.24,.49,-.84)),99.);
     #include <opaque_fragment>
   `)
 }
 return {mat,time,splash}
}

// Build in stream coordinates. Each boulder bends the UVs and leaves
// a widening turbulent wake downstream. Only the time and footfall are live.
function build(scene,U){
 const rand=snowRandom(474317),group=new T.Group(),stones=new T.Group()
 const {mat,time,splash}=rapids(),rocks=[]
 const pos=[],uv=[],wake=[],indices=[]
 function boulder(y,t,size){
   const x=(streamX(y)+t*streamWidth(y))/U,h=level(y),z=y/U
   rocks.push({y,t,size})
   const high=size*(.55+rand()*.41)
   rock(stones,rand()<.52?0x4a5067:0x393d56,x,h-.027,z,size,high,size*1.14).rotation.y=y
   rock(stones,0x8293a8,x,h+high*.41,z,size*.88,high*.56,size*.88).rotation.y=y
   if(size>.174)rock(stones,snow,x-.018,h+high*.72,z-.03,size*.93,high*.61,size*.84).rotation.y=y
 }
 for(let y=1350;y<2030;y+=13+rand()*23){
   const side=rand()<.5?-1:1
   boulder(y,side*(.8+rand()*.42),.134+rand()*.28)
   for(let j=0;j<4;j++)boulder(y+rand()*24-10,side*(.33+rand()*.68),.054+rand()*.092)
   if(abs(y-1700)>46&&rand()<.5)boulder(y,.55-rand(),.16+rand()*.14)
 }
 const cols=16
 let row=0
 for(let y=1260;y<=2100;y+=2,row++){
   const h=level(y),w=streamWidth(y),center=streamX(y)
   const cascade=(level(y-12)-level(y+1))*3.6
   for(let j=0;j<=cols;j++){
     const t=2*j/cols-1,X=center+t*(w+3)
     let bend=0,froth=cascade
     for(const r of rocks){
       const dy=(y-r.y)/(r.size*U),dx=(t-r.t)*w/(r.size*U)
       if(dy< -2||dy>6||abs(dx)>4)continue
       const plume=exp(-dx*dx/(1.04+max(0,dy)*.26)-abs(dy-1)*.52)
       bend-=.36*dx*plume
       froth+=plume*.87
     }
     pos.push(X/U,h,y/U);uv.push(t,(y-1260)/U)
     wake.push(min(1.4,froth),bend,.64*sin(y*.081)+abs(t))
     const k=row*(cols+1)+j
     if(row&&j)indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
   }
   if(y%6===0&&w>5)for(const side of [-1,1]){
     const x=(center+side*(w+3))/U,z=y/U
     const width=.141+rand()*.119
     rock(stones,0x83cee9,x,h+.031,z,width,.103,.234)
     rock(stones,0xe3fbff,x,h+.069,z,width*.95,.084,.217)
     rock(stones,snow,x+side*.133,h+.108,z,.271,.112+rand()*.093,.275)
     if(rand()<.18){
       for(let j=0;j<5;j++){
         const X=x+side*(.13+rand()*.18),Z=z+rand()*.3
         rod(stones,j%2?0xb37544:0x885343,[X,h,Z],[X+side*(rand()-.5)*.24,h+.27+rand()*.46,Z+.11],.018,.006,4)
       }
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('wake',new T.Float32BufferAttribute(wake,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const water=new T.Mesh(geo,mat),bank=new T.Mesh(bake(stones),painted)
 bank.castShadow=bank.receiveShadow=water.receiveShadow=true
 group.add(water,bank);scene.add(group)
 return {group,time,splash}
}

export function brook(scene,e,U){
 let reach,steps=e.footfall
 return focus=>{
   const y=focus.z*U,x=focus.x*U
   const near=y>466&&y<2910&&abs(x-1320)<1070
   if(!near){if(reach)reach.group.visible=false;return}
   if(!reach)reach=build(scene,U)
   reach.group.visible=true;reach.time.value=e.time
   if(steps!==e.footfall){
     steps=e.footfall
     const p=e.player
     if(abs(p.x-streamX(p.y))<streamWidth(p.y))reach.splash.value.set(p.x/U,p.y/U,e.time)
   }
 }
}
