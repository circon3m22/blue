// A small independent WebGL scene using the same rig and renderer as the island.
// Geometry is in metres. Only the sky is screen-aligned.
function shoreScene(canvas,T,knopik,merge){
 const {sin,cos,PI,max,min,abs}=Math
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.05,110)
 const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'low-power'})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let seed=942
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function group(parent,x=0,y=0,z=0){
   const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
 }
 const colors=new Map()
 function piece(parent,geo,color,x=0,y=0,z=0){
   if(!colors.has(color))colors.set(color,new T.MeshLambertMaterial({color,flatShading:true,side:T.DoubleSide}))
   const m=new T.Mesh(geo,colors.get(color))
   m.castShadow=m.receiveShadow=true
   parent.add(m);m.position.set(x,y,z);return m
 }
 const box=new T.BoxGeometry(),oval=new T.SphereGeometry(1,16,10)
 function block(parent,color,x,y,z,w,h,d){
   const m=piece(parent,box,color,x,y,z);m.scale.set(w,h,d);return m
 }
 function ball(parent,color,x,y,z,w,h,d){
   const m=piece(parent,oval,color,x,y,z);m.scale.set(w,h,d);return m
 }
 const up=new T.Vector3(0,1,0)
 function rod(parent,color,a,b,r,end=r,sides=8){
   const v=new T.Vector3(...a),d=new T.Vector3(...b).sub(v)
   const m=piece(parent,new T.CylinderGeometry(end,r,d.length(),sides),color)
   m.position.copy(v).addScaledVector(d,.5)
   m.quaternion.setFromUnitVectors(up,d.normalize())
   return m
 }
 // Batch rigid decorations by baking their transforms and colours just once.
 const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
 function batch(parent){
   const parts=[]
   for(const m of [...parent.children]){
     if(!m.isMesh)continue
     m.updateMatrix()
     const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone()
     geo.applyMatrix4(m.matrix);geo.deleteAttribute('uv')
     const c=m.material.color,values=new Float32Array(geo.attributes.position.count*3)
     for(let i=0;i<values.length;i+=3)c.toArray(values,i)
     geo.setAttribute('color',new T.BufferAttribute(values,3))
     parts.push(geo);parent.remove(m)
   }
   if(parts.length){
     const result=new T.Mesh(merge(parts),solid)
     result.castShadow=result.receiveShadow=true;parent.add(result)
   }
 }
 scene.add(new T.HemisphereLight(0xffe6f4,0xffa07b,1.52))
 const sun=new T.DirectionalLight(0xffce81,3.8)
 sun.position.set(-4,5,-4)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-3,right:3,bottom:-3,top:3,near:.3,far:16})
 sun.shadow.normalBias=.012;sun.shadow.bias=-.0002;scene.add(sun)
 const fill=new T.DirectionalLight(0xffe0c3,1.02)
 fill.position.set(1,4,5);scene.add(fill)
 const uniforms={viewport:{value:new T.Vector2()},tick:{value:0},aspect:{value:1},horizon:{value:.46},disc:{value:.55}}
 const noise=`
 float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float grain(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }`
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthWrite:false,depthTest:false,uniforms,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
   fragmentShader:`varying vec2 v;uniform float tick,aspect,horizon,disc;
   ${noise}
   void main(){
     vec2 p=vec2((v.x-disc)*aspect,v.y-1.+horizon);
     float h=clamp(p.y/horizon,0.,1.);
     vec3 col=mix(vec3(1.,.809,.365),vec3(1.,.436,.453),smoothstep(.0,.45,h));
     col=mix(col,vec3(.647,.266,.57),smoothstep(.31,.77,h));
     col=mix(col,vec3(.226,.14,.399),smoothstep(.7,1.,h));
     col+=vec3(.12,.13,.115)*step(.9976,hash(floor(p*220.)))*smoothstep(.45,.84,h);
     vec2 cloud=vec2(p.x*4.+tick*.023,p.y*23.);
     float d=grain(cloud)*.73+grain(cloud*2.7)*.23+grain(cloud*8.)*.12;
     float cloudEdge=.645+.07*h;
     col=mix(col,mix(vec3(1.,.51,.457),vec3(.493,.23,.47),h),.68*smoothstep(cloudEdge,cloudEdge+.02,d));
     if(d>cloudEdge&&d<cloudEdge+.02&&h<.67)col+=vec3(.23,.15,.035);
     float r=length(p-vec2(0,.044));
     col+=vec3(.53,.40,.077)*exp(-r*7.6);
     if(r<.082)col=vec3(1.,.996,.78)-vec3(0.,.21,.38)*step(.91,fract(p.y*86.))*step(p.y,.083);
     gl_FragColor=vec4(col,1.);
   }`
 }))
 sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky)
 const world=`varying vec3 wp;uniform float tick;
 void main(){
   vec3 q=position;
   float nearWave=1.-smoothstep(.5,2.,abs(q.z-2.1));
   q.y+=.018*sin(q.x*4.+tick*2.+q.z*6.)+.024*sin(q.z*11.-tick*2.2+sin(q.x*6.))
       +.043*nearWave*sin(tick*1.17+.56*sin(q.x*2.));
   wp=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);

 }`
 const water=new T.Mesh(new T.PlaneGeometry(150,90,220,210).rotateX(-PI/2).translate(0,-.116,-41),
   new T.ShaderMaterial({uniforms,vertexShader:world,fragmentShader:`
    uniform float tick,aspect,horizon,disc;varying vec3 wp;uniform vec2 viewport;
    ${noise}
    void main(){
      vec2 scr=gl_FragCoord.xy/viewport;vec2 p=wp.xz;
      float r=clamp((1.-scr.y-horizon)*3.48,0.,1.);
      float stripe=grain(p*vec2(2.,21.)+vec2(tick*.53,tick*1.7));
      float rip=grain(p*vec2(.72,7.3)-tick*.79);
      float gleam=abs((scr.x-disc)*aspect+.245*(rip-.5)+.095*(stripe-.5));
      vec3 sea=mix(vec3(.33,.19,.47),vec3(.825,.327,.468),smoothstep(.0,.185,r));
      sea=mix(sea,vec3(.13,.41,.62),smoothstep(.156,.74,r));
      sea=mix(sea,vec3(.05,.72,.72),smoothstep(.65,1.,r));
      if(p.y>1.)sea=mix(vec3(.19,.42,.68),vec3(.19,.78,.76),1.-smoothstep(2.2,2.87,p.y));
      sea+=.18*(stripe+rip-1.);
      sea+=vec3(.18,.086,.02)*step(.78,rip);
      sea=mix(sea,vec3(1.,.615,.33),exp(-gleam*15.)*.95*(1.-r*.58));
      sea=mix(sea,vec3(1.,.98,.67),step(gleam,.082)*step(.97,stripe+rip)*(1.-.6*r));
      float beach=min(p.y+4.12+.26*sin(p.x*1.35)+min(.092*p.x*p.x,4.),2.1-p.y);
      float edge=beach-(wp.y+.116)*2.94+(stripe-.5)*.084;
      if(edge>-.46)sea=mix(sea,vec3(.97,.92,.757),smoothstep(-.36,.0,edge)*.6);
      if(edge>-.119||edge>-.425&&stripe>.66||edge>-.6&&stripe>.88)sea=vec3(1.,.96,.795);
      gl_FragColor=vec4(sea,1.);
    }`}))
 // Concentrate vertices around the two moving shorelines.
 const oceanPos=water.geometry.attributes.position
 for(let j=0;j<oceanPos.count;j++){
   const x=oceanPos.getX(j),z=oceanPos.getZ(j)
   oceanPos.setX(j,x*.13+x**3*.000155)
   oceanPos.setZ(j,12-98*((4-z)/90)**2.1)
 }
 scene.add(water)
 const sandGeo=new T.PlaneGeometry(37,22,148,113).rotateX(-PI/2).translate(0,0,-8.12)
 const positions=sandGeo.attributes.position
 for(let j=0;j<positions.count;j++){
   const x=positions.getX(j),z=positions.getZ(j)
   const slope=max(0,z-1.74,-z-3.76-.26*sin(x*1.35)-min(.092*x*x,4))
   positions.setY(j,-slope*.33+.009*sin(2*x+z*2.3)*sin(x*4-z*2))
 }
 sandGeo.computeVertexNormals()
 const sand=new T.Mesh(sandGeo,new T.MeshLambertMaterial({color:0xffffff}))
 sand.receiveShadow=true;scene.add(sand)
 sand.material.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 beachP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbeachP=position;')
   s.fragmentShader='varying vec3 beachP;\n'+noise+'\n'+s.fragmentShader.replace('#include <color_fragment>',`
     vec2 p=beachP.xz;
     float g=grain(p*vec2(6.,17.))*.65+grain(p*vec2(1.8,5.))*.35;
     float grit=hash(floor(p*vec2(54.,107.)));
     vec3 dry=mix(vec3(1.,.59,.248),vec3(.777,.181,.22),smoothstep(-2.2,2.,p.y));
     diffuseColor.rgb=mix(dry,vec3(.44,.102,.127),smoothstep(.008,.142,-beachP.y))*(.91+.2*g+.42*step(.962,grit)-.21*step(grit,.07));
   `)
 }
 // Successive island ridges are actual folded meshes, fading from plum to coral.
 const islands=group(scene)
 for(let row=0;row<3;row++){
   const geo=new T.PlaneGeometry(145,14,360,11).rotateX(-PI/2)
   const pos=geo.attributes.position,cs=[]
   const a=new T.Color([0xbb5a83,0x793f73,0x41285a][row])
   const b=new T.Color([0xffae79,0xdb6377,0x88405e][row])
   for(let j=0;j<pos.count;j++){
     const x=pos.getX(j),z=pos.getZ(j),q=abs(x)*.68-row*3
     const ridge=(.64+.185*sin(q*.73+row)+.095*cos(q*2.7)+.043*sin(q*7.9))*(1-.073*abs(z))
     const h=max(-1,min(1,(q-3)/10)*(12.4-2.4*row)*ridge+rand()*.32-.6-.24*abs(z))
     pos.setY(j,h)
     const c=a.clone().lerp(b,max(0,min(1,.38*sin(q*1.63)+.25*sin(4*q)+.09*h-.085*z)))
     cs.push(c.r,c.g,c.b)
   }
   geo.setAttribute('color',new T.Float32BufferAttribute(cs,3))
   const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
   m.position.z=-57+12*row;islands.add(m)
 }
  // A headland with the north beacon and fishing harbour across the bay.
 const point=group(scene,0,-.11,-22),rock=new T.IcosahedronGeometry(1,0)
 const outcrop=(parent,color,x,y,z,w,h,d)=>{
   const m=piece(parent,rock,color,x,y,z);m.scale.set(w,h,d);m.rotation.y=rand()*6.28
   return m
 }
 for(let j=0;j<93;j++){
   const x=rand()*15-7,z=rand()*4-2
   const h=max(0,1.35-.122*x*x)+max(0,2.1-.29*(x-3)**2)
   outcrop(point,j%2?0x774162:0x552d55,x,.14,z,1.8,h+rand()*.63+.52,1.35)
   for(let q=0;q<3;q++){
     const tint=[0x29284b,0x563059,0x673657,0x3f3057][Math.floor(rand()*4)]
     outcrop(point,tint,x+rand()*.6,h+.35+rand()*.46,z+.1,.87,.61+rand()*.5,.81)
   }
 }
 const tower=group(point,-.46,2.19,1.21)
 for(let j=0;j<6;j++)rod(tower,j%2?0xc43940:0xffebcc,[0,j*.57,0],[0,(j+1)*.57,0],.59-j*.05,.54-j*.05,12)
 for(let j=0;j<3;j++)block(tower,0x301f38,0,j*.86+.48,.53-j*.07,.094,.27,.11)
 rod(tower,0x34213d,[0,3.41,0],[0,3.63,0],.68)
 rod(tower,0x34213d,[0,4.23,0],[0,4.68,0],.68,.04)
 rod(tower,0x34213d,[0,4.34,0],[0,4.99,0],.046)
 for(const x of [-.38,.38])block(tower,0x34213d,x,3.93,0,.062,.61,.09)
 batch(tower)
 const lamp=new T.Mesh(new T.CylinderGeometry(.37,.37,.57,10),new T.MeshBasicMaterial({color:0xfff1a9}))
 lamp.position.y=3.92;tower.add(lamp)
 for(let i=0;i<8;i++){
   const x=i*1.04-5.15,z=2.79+rand()*.88,y=.76+.54*rand()
   block(point,[0xd78c66,0xe18463,0x844b68,0x995166][i%4],x,.22+y*.5,z,.74+.21*rand(),y,.97)
   piece(point,new T.ConeGeometry(.87,.75,4),i%3?0x8c3744:0x503051,x,y+.51,z).rotation.y=.785
   block(point,0xfff17e,x,y+.02,z+.512,.19,.28,.05)
 }
 for(let j=0;j<10;j++)block(point,0x74324a,j*.84-5.75,.15,4.3,.092,.68,.097)
 block(point,0x52273b,-2.04,.42,4.3,8.35,.16,.44)
 for(let i=0;i<36;i++){
   const x=-7.65+rand()*14.8,z=1.3+rand(),h=1.23+1.6*rand()
   if(abs(x+.46)<.89)continue
   const c=0x392547
   rod(point,c,[x,.4,z],[x+.21,h,z],.05)
   for(let j=0;j<7;j++){
     const a=j*2.39
     rod(point,c,[x+.21,h,z],[x+.21+sin(a)*.67,h+.12*sin(2*a),z+.53*cos(a)],.16,.025,4)
   }
 }
 batch(point)
 // A cutter under full sail. Keel and mast rock around the water line.
 const sail=group(scene,0,0,-10)
 block(sail,0x46213a,0,.016,0,1.94,.28,.58)
 block(sail,0xffb662,0,.119,0,2.04,.062,.61)
 block(sail,0x633453,0,1.11,0,.061,2.38,.061)
 for(const side of [-1,1]){
   const cloth=new T.BufferGeometry()
   cloth.setAttribute('position',new T.Float32BufferAttribute([.07*side,.36,0,1.02*side,.36,0,.07*side,side<0?2.16:1.75,0],3))
   cloth.computeVertexNormals();piece(sail,cloth,side<0?0xffead2:0xff914c)
 }
 block(sail,0xff443b,-.23,2.22,0,.47,.16,.034)
 batch(sail)
 const gulls=Array.from({length:5},()=>{
   const g=group(scene)
   for(const s of [-1,1]){
     const wing=group(g)
     block(wing,0x411c4f,s*.13,.023,0,.285,.044,.093)
     block(wing,0x411c4f,s*.342,-.026,0,.204,.031,.084).rotation.z=-s*.51
     batch(wing)
   }
   return g
 })
 const dunes=group(scene)
 for(let i=0;i<92;i++){
   const x=rand()*16-11,z=rand()*4.6-3.24,size=.013+rand()**3*.068
   if(abs(x)<1.36&&abs(z)<.86)continue
   outcrop(dunes,[0xffd692,0x9d5262,0xf6a778][i%3],x,.013,z,size*1.52,size*.68,size)
 }
 batch(dunes)
 const grove=group(scene)
 for(const [x,z,h] of [[3.5,-3.5,2.94],[4.3,-4.58,2.02],[-4.7,-4.23,1.27],[-6.3,-5.88,2.09],[-7.6,-7.3,2.55],[5.3,-5.25,1.83]]){
   const lean=-Math.sign(x)*h*.26
   for(let j=0;j<9;j++){
     const p=u=>[x+lean*u*u,h*u-.07,z]
     rod(grove,0x542a44,p(j/9),p((j+1)/9),.09-.004*j,.072-.004*j)
   }
   for(let i=0;i<14;i++){
     const a=i*2.4,r=h*(.34+rand()*.25),b=.09-rand()*.33
     const p=u=>[x+lean+r*u*sin(a),h-.075+r*(b*u+u-1.28*u*u),z+r*u*cos(a)]
     for(let q=0;q<6;q++)rod(grove,[0x30274b,0x3c4651,0x703453][i%3],p(q/6),p((q+1)/6),.136*(1-q/7),.136*(1-(q+1)/7),4)
   }
   for(let j=0;j<9;j++)outcrop(grove,j%2?0x41315a:0x813e4c,x+rand()*1.7-.85,0,z+rand(),.46,.18+rand()*.45,.45)
 }
 batch(grove)
 const flora=[]
 for(const side of [-1,1]){
   const plants=group(scene,0,0,1.43)
   for(let k=0;k<34;k++){
     const a=k*2.4,r=.24+rand()*.84
     const p=t=>[r*t*sin(a)-side*.11,t*r*(1.9-t)*(.26+rand()*.33),t*r*cos(a)]
     const m=p(.64),c=[0x24204b,0x4f2c56,0x3b4164,0x711f48,0x383560][k%5]
     rod(plants,c,[0,0,0],m,.027,.093,4);rod(plants,c,m,p(1),.093,.004,4)
   }
   for(let j=0;j<5;j++){
     const x=rand()-.5,y=.22+rand()*.19
     for(let i=0;i<5;i++)outcrop(plants,0xee2e56,x+.073*cos(i*1.26),y+.066*sin(i*1.26),.17,.064,.065,.044)
     outcrop(plants,0xffbb39,x,y,.21,.046,.048,.045)
   }
   batch(plants);flora.push([plants,side])
 }

 const lounger=group(scene)
 const teak=0xb65525,brass=0xffb341,linen=0xfff5d6
 for(const sign of [-1,1]){
   const x=sign*.466
   for(const slope of [-1,1]){
     block(lounger,teak,x,.238,.16,.069,.074,1.48).rotation.x=.32*slope
     block(lounger,0x71322c,x,.024,.16+.68*slope,.11,.045,.155)
   }
   ball(lounger,brass,sign*.515,.25,.16,.038,.045,.045)
   block(lounger,teak,x,.47,.29,.085,.097,1.69)
   rod(lounger,teak,[x,.42,-.49],[x,1.37,-1.45],.055)
   rod(lounger,teak,[x,.45,-.66],[x,1.06,-1.115],.039)
 }
 for(const z of [-.54,1.1])block(lounger,brass,0,.49,z,.94,.062,.054)
 for(let j=-4;j<=4;j++){
   const fabric=j%2?linen:0xffa01f
   block(lounger,fabric,j*.094,.532,.315,.094,.084,1.595)
   block(lounger,fabric,j*.094,.96,-.95,.094,.086,1.29).rotation.x=.79
   block(lounger,fabric,j*.094,.477,1.102,.094,.148,.057)
 }
 ball(lounger,linen,0,1.09,-1.01,.463,.13,.27).rotation.x=.78
 batch(lounger)
 const pet=knopik(lounger,true,false)
 const {body,head,tail,dog,arms,elbows,legs,ears}=pet
 dog.position.set(0,.82,-.235);body.position.y=0
 for(let j=0;j<2;j++){
   const s=2*j-1
   legs[j].position.y=-.095;legs[j].position.z=.198
   legs[j].rotation.set(-1.51,s*.28,s*.08)
   arms[j].rotation.set(-.14,0,s*.53)
   elbows[j].rotation.set(-.82,s*.16,-s*.06)
   const paw=legs[j]
   ball(paw,0xdc775a,0,-.339,.031,.067,.017,.065)
   for(let l=-1;l<=1;l++)ball(paw,0xd06852,l*.06,-.332,.096-.015*l*l,.024,.013,.024)
 }
 tail.rotation.set(.26,0,1.18)
 const shades=group(head,0,0,.407),frameColor=0x1e1538
 for(const s of [-1,1]){
   const lens=group(shades,.225*s,0,0);lens.rotation.y=s*.31
   block(lens,frameColor,0,.119,0,.448,.054,.072)
   ball(lens,frameColor,0,.007,0,.219,.164,.065)
   ball(lens,0x4c267a,0,.009,.025,.18,.13,.054)
   block(lens,0xfe5981,0,-.028,.076,.307,.041,.009)
   block(lens,0xffac38,0,-.06,.072,.264,.021,.01)
   for(let k=0;k<2;k++)block(lens,k?0xfff6d2:0xbdb7ff,-.063+.07*k,.046,.078,.023,.09-.043*k,.009).rotation.z=-.49
   rod(lens,frameColor,[s*.196,.105,0],[s*.31,.07,-.39],.024)
   batch(lens)
 }
 block(shades,frameColor,0,.071,.047,.165,.045,.052)
 // Coconut, straw and a folded parasol on the sand.
 const drink=group(scene,-1.26,.15,.13)
 ball(drink,0x88412c,0,0,0,.146,.16,.147)
 ball(drink,linen,0,.116,0,.114,.028,.112)
 rod(drink,0xff2441,[0,.09,0],[.072,.36,0],.014)
 rod(drink,linen,[.072,.36,0],[.132,.38,0],.013)
 rod(drink,teak,[0,.1,0],[-.13,.37,0],.009)
 piece(drink,new T.ConeGeometry(.15,.077,10),0xec2863,-.12,.34,0).rotation.z=.28
 batch(drink)
 const palms=[]
 for(const s of [-1,1]){
   const palm=group(scene),crown=group(palm,-s*.85,3.54,0)
   let base=[0,-.35,0]
   for(let j=1;j<=21;j++){
     const tip=[-s*.85*(j/21)**1.4,j*3.54/21,0]
     rod(palm,j%2?0x4c223e:0x341e39,base,tip,.221-.0048*j,.184-.0047*j)
     base=tip
   }
   batch(palm)
   for(let i=0;i<15;i++){
     const a=i*2.4,r=1.19+rand()*1.34,dy=rand()-.34
     const point=u=>[r*u*sin(a),u*(dy+1.4)-2*u*u,r*u*cos(a)]
     const color=[0x201c42,0x34204d,0x552956,0x281b41][i%4]
     for(let j=0;j<14;j++){
       const t=j/14,p=point(t)
       rod(crown,color,p,point(t+1/14),.036-.018*t,.025-.018*t,4)
       for(const side of [-1,1]){
         const w=(.14+.26*sin(t*PI))*(.8+rand()*.39)*side
         const q=point(t+.12)
         rod(crown,color,p,[q[0]+w*cos(a),q[1]-.17-.15*rand(),q[2]-w*sin(a)],.097,.003,4)
       }
     }
   }
   for(let j=0;j<4;j++)ball(crown,0x592634,.17*cos(j*2.4),-.14,.13*sin(j*2.4),.15,.18,.15)
   batch(crown);palms.push({palm,crown,s})
 }
 const crabs=[]
 for(let j=0;j<2;j++){
   const crab=group(scene),feet=[],claws=[]
   const red=0xff2e16
   ball(crab,red,0,0,0,.112,.061,.092)
   ball(crab,0xff9967,0,-.028,.03,.095,.044,.069)
   for(const s of [-1,1]){
     ball(crab,linen,s*.045,.059,.046,.029,.045,.028)
     ball(crab,0x171231,s*.045,.066,.066,.018,.024,.019)
     const claw=group(crab,s*.081,-.009,.035)
     rod(claw,red,[0,0,0],[s*.073,.06,.044],.016)
     ball(claw,red,s*.076,.071,.049,.048,.045,.038)
     for(const k of [-1,1])ball(claw,red,s*.074+.029*k,.103,.057,.018,.041,.021).rotation.z=-k*.3
     batch(claw);claws.push(claw)
     for(let k=-1;k<=1;k++){
       const foot=group(crab,s*.082,0,k*.041)
       rod(foot,red,[0,0,0],[s*.064,-.012,.013*k],.016)
       rod(foot,red,[s*.064,-.012,.013*k],[s*.096,-.086,.024*k],.014,.005)
       batch(foot);feet.push(foot)
     }
   }
   batch(crab);crabs.push({crab,feet,claws})
 }
 let portrait,span,unit,last=0,frame=0,on=false,now=3.1
 function resize(){
   if(!on)return
   const aspect=innerWidth/innerHeight
   portrait=aspect<1.04
   const height=portrait?min(720,max(420,Math.round(310/aspect))):min(470,max(335,Math.round(375*aspect/1.76)))
   const width=Math.round(height*aspect)
   uniforms.viewport.value.set(width,height);renderer.setSize(width,height,false)
   const center=portrait?.595:.736,horizon=portrait?.279:.394
   unit=portrait?min(.113,aspect*.215):min(.146,aspect*.098)
   span=aspect/unit
   const d=1/(2*unit*Math.tan(PI*37/360))
   camera.position.set(0,2.7,d)
   camera.setViewOffset(width,height,(.5-center)*width,(.5-horizon)*height,width,height)
   const disc=portrait?.25:.554
   uniforms.aspect.value=aspect;uniforms.disc.value=disc;uniforms.horizon.value=horizon
   islands.position.x=(disc-center)*span*(d+51)/d
   islands.scale.x=portrait?.5:1
   point.position.x=(portrait?.79-center: .763-center)*span*(1+22/d)
   point.scale.setScalar(portrait?.49:.945)
   sail.position.x=(portrait?.312:.555)*span*(1+10/d)-center*span*(1+10/d)
   sail.scale.setScalar(portrait?.49:.755)
   for(const [plant,side] of flora)plant.position.x=((side<0?-center:1-center)-side*.041)*span*(1-1.43/d)
   drink.visible=!portrait
   for(const {palm,s} of palms){
     palm.position.set(((s<0?-center:1-center)+s*.023)*span*(d+2.35)/d,0,-2.35)
     palm.scale.setScalar((2.7+horizon*(1+2.35/d)/unit)*.234)
   }
   if(reduce.matches)draw(performance.now())
 }
 function draw(ms){
   if(!on)return
   if(!reduce.matches)frame=requestAnimationFrame(draw)
   if(ms-last<32&&last&&!reduce.matches)return
   if(!reduce.matches)now+=min(.07,(ms-last)/1000)
   last=ms
   const t=now
   uniforms.tick.value=t
   camera.position.x= .34*sin(.24*t);camera.lookAt(0,2.7,0)
   lounger.rotation.y=-1.074
   sail.rotation.z=.044*sin(t*1.31);sail.position.y=.045*sin(t*1.5)
   lamp.material.color.setRGB(1,.79+.21*sin(t*1.42),.2+.49*max(0,sin(t*1.42))**6)
   for(const [i,g] of gulls.entries()){
     g.position.set(-6.3+2.6*sin(t*.17)+i*.81,4.35+.64*cos(t*.46+i*.62),-14+2.2*sin(t*.23))
     for(const [j,wing] of g.children.entries())wing.rotation.z=(2*j-1)*(.46+.32*sin(t*4.6+i))
   }
   body.rotation.x=-.882+.024*sin(t*1.85)
   head.rotation.set(.755+.024*sin(t*1.85+.9),.76+.064*cos(.8*t),-.062,'XYZ')
   for(const [j,ear] of ears.entries())ear.rotation.z=(2*j-1)*(.044+.105*max(0,sin(1.75*t+j))**19)
   tail.rotation.y=.72+.32*sin(t*3.1)
   for(const {crown,s} of palms){
     crown.rotation.z=.058*sin(1.36*t+s)+.024*sin(2.6*t+s)
     crown.rotation.y=.118*cos(.91*t+s)
   }
   for(const [j,{crab,feet,claws}] of crabs.entries()){
     const pass=(t%12.7-1.08*j)/6.7
     crab.visible=pass>=0&&pass<1
     if(!crab.visible)continue
     crab.position.set((pass-(portrait?.612:.736))*span*.86,.084+.006*sin(23*t),.985+j*.34+.13*sin(4*t))
     crab.scale.setScalar(1.47);crab.rotation.y=.23*sin(t*3)
     feet.forEach((f,i)=>f.rotation.x=.39*sin(t*18+i*2.7))
     claws.forEach((f,i)=>f.rotation.z=.4*sin(t*8+i*2))
   }
   renderer.render(scene,camera)
 }
 addEventListener('resize',resize)
 return active=>{
   on=active;cancelAnimationFrame(frame);frame=0;last=0
   if(on){resize();if(!reduce.matches)draw(performance.now())}
   else renderer.setSize(1,1,false)
 }
}
