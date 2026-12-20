import * as T from 'three'
const {sin,cos,random:r,max,min,PI}=Math
const tau=2*PI,V=T.Vector3,up=new V(0,1,0)
const clamp=x=>max(0,min(1,x))
// A bounded particle buffer. All stains, fragments and sparks share the
// same draw calls, even when several grenades detonate in one frame.
// Camera-facing, depth-tested lobes. Quantised noise breaks up the
// silhouette without making the whole screen shimmer or soften.
function vaporMaterial(){
 return new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{clock:{value:0}},
   vertexShader:`
     varying vec2 xy;varying vec3 tint;varying float seed;
     void main(){
       vec4 p=modelViewMatrix*instanceMatrix[3];
       vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
       p.xy+=position.xy*size;
       xy=position.xy;tint=instanceColor;seed=instanceColor.g*25.+instanceColor.r*8.;
       gl_Position=projectionMatrix*p;
     }`,
   fragmentShader:`
     varying vec2 xy;varying vec3 tint;varying float seed;
     uniform float clock;
     float hash(vec2 p){
       vec3 a=fract(vec3(p.xyx)*vec3(.113,.17,.129));
       a+=dot(a,a.yzx+17.9);return fract((a.x+a.y)*a.z);
     }
     float noise(vec2 p){
       vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
       return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
     }
     void main(){
       vec2 uv=xy*3.1+vec2(seed,-clock*2.);
       float n=noise(uv)+.46*noise(uv*2.7)+.22*noise(uv*6.);
       float f=1.-length(xy)+.42*(n-1.25);
       if(f<=.0)discard;
       float opacity=clamp(f*3.6,.0,1.);
       float facing=.5+.38*(xy.y-xy.x);
       float light=floor((facing+n*.52)*5.)*.2;
       vec3 c=tint*(.41+.85*light);
       if(tint.r>.94){
         c=mix(vec3(.94,.052,.006),tint,smoothstep(.04,.39,f));
         c+=vec3(.29,.48,.31)*smoothstep(.42,.88,f);
       }else{
         opacity*=.76;
         c+=vec3(.17,.067,.028)*max(0.,-xy.y)*max(.0,.84-light*.48);
       }
       gl_FragColor=vec4(c,opacity);
       #include <colorspace_fragment>
     }`
 })
}

export function effectsSystem({scene,sea,height,reefs}){
 const batches=[],matrix=new T.Matrix4(),color=new T.Color(),scale=new V(),rot=new T.Quaternion(),euler=new T.Euler()
 const particles=[],blasts=[]
 function batch(geometry,material,capacity){
   const m=new T.InstancedMesh(geometry,material,capacity)
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false
   m.receiveShadow=material.isMeshLambertMaterial||false
   scene.add(m);batches.push(m)
   return m
 }
 const flat=new T.MeshBasicMaterial(),lit=new T.MeshLambertMaterial()
 const chips=batch(new T.BoxGeometry(),flat,720)
 const chunks=batch(new T.BoxGeometry(),lit,240)
 const clouds=batch(new T.PlaneGeometry(2,2),vaporMaterial(),380)
 clouds.renderOrder=12
 const fire=batch(new T.IcosahedronGeometry(1),flat,180)
 const jet=batch(new T.CylinderGeometry(.08,1,1,8),flat,120)
 const flash=new T.PointLight(0xff9d36,0,8,1.75)
 scene.add(flash)
 const pos=new V(),tmp=new V()
 function draw(m,p,c,w,h,d){
   if(m.count>=m.instanceMatrix.count)return
   matrix.compose(p,rot,scale.set(w,h,d))
   m.setMatrixAt(m.count,matrix);m.setColorAt(m.count++,color.set(c))
 }
 function launch(kind,p,v,c,size,life,gravity,extra={}){
   if(particles.length>=820)particles.shift()
   particles.push({kind,p:p.clone(),v,c,size,life,gravity,age:0,spin:r()*tau,...extra})
 }
 function blood(p,dir,fatal){
   for(let i=0;i<(fatal?31:20);i++){
     const v=new V(r()-.5,r()*.82-.16,r()-.5).multiplyScalar(3.9)
     v.addScaledVector(dir,(i%3?-1:1)*(.9+r()*2.2))
     const side=(i%2?-1:1)*(.74+2.42*r())
     v.x+=side*dir.z;v.z-=side*dir.x;v.y+=.59
     launch('drop',p,v,[0x780f2e,0xb31632,0xe63438,0x9d1128][i%4],.044+r()*.058,1.25,14)
   }
   for(let i=0;i<5;i++){
     const a=i*tau/5
     launch('spark',p,new V(cos(a),sin(a),.25).multiplyScalar(2.9),i%2?0xffbe71:0xfff0cc,.028,.105,3)
   }
 }
 function fragments(object,dir){
   const {pole,paint,base}=object
   for(let i=0;i<(pole?19:14);i++){
     const a=tau*r(),cloth=i%3!==0,speed=1.1+r()*3.15
     const p=base.clone().add(new V(cos(a)*(pole?.78:.4),pole?2.16:.55,sin(a)*.56))
     const v=new V(speed*cos(a),1.3+r()*3.1,speed*sin(a)).addScaledVector(dir,1.61)
     const c=cloth?(i%2?paint:0xffefbf):i%2?0x9f4f2e:0xe49951
     launch('debris',p,v,c,(pole?.47:.31)+r()*.47,7+5*r(),cloth?8:15,{cloth})
   }
 }
 function explode(p,wet,time){
   if(blasts.length>=5)blasts.shift()
   blasts.push({p:p.clone(),wet,age:0,seed:r()*5})
   if(wet)sea.blast(p,time)
   for(let j=0;j<(wet?148:84);j++){
     const a=j*2.4,speed=1.5+r()*5.4
     if(wet){
       const vy=2.9+8.8*r()*(1.16-speed*.078)
       const v=new V(speed*cos(a),vy,speed*sin(a))
       launch('spray',p,v,[0xc8faff,0x82dce5,0xfaffdf,0xe9ffff][j%4],.029+.072*r(),1.72,15)
     }else{
       const v=new V(speed*cos(a),1.8+6*r(),speed*sin(a))
       launch('spark',p,v,[0xffd64b,0xff9834,0xfff8be,0xff5414][j%4],.026+.037*r(),.35+.63*r(),10)
       if(j%3===0)launch('dirt',p,v.clone().multiplyScalar(.82),j%2?0x643a39:0xae6137,.046+.093*r(),1.15,15)
     }
   }
 }
 function plume(b,t){
   // The column breaks up into foam and individual droplets as it falls.
   for(let i=0;i<28;i++){
     const a=b.seed+i*2.4,inner=i<10
     const rise=(inner?10.4:7.6)+1.62*sin(i*8.21),speed=(inner?1.27:3.46)+.9*sin(i*4.83)
     const age=t-.004*(i%9),h=age*(rise-age*10.4)
     if(h<=0)continue
     const reach=age*speed,w=(inner?.48:.236)*(.74+.26*cos(i*4.4))*clamp(2.1*h)*clamp(2.05-1.97*age)
     tmp.set(reach*cos(a),h,reach*sin(a))
     const length=tmp.length()
     rot.setFromUnitVectors(up,tmp.normalize())
     pos.copy(b.p).addScaledVector(tmp,length*.5);pos.y-=.12
     const column=w*clamp((.77-age)*4)
     if(column>0)draw(jet,pos,i%3?0x70cada:0xa7eced,column,length+.12,column)
     const cap=w*1.6
     pos.x+=sin(a*14)*.122;pos.z+=cos(a*15)*.122
     draw(clouds,pos,i%2?0xa2e9ef:0xd9faff,cap*1.5,cap*1.65,1)
     for(let k=0;k<4;k++){
       const f=1-k*.14,rad=w*(.72+.21*k)
       pos.copy(b.p).addScaledVector(tmp,length*f)
       pos.x+=.12*sin(7*k+a);pos.z+=.1*cos(7*k+a)
       if(k===0)draw(fire,pos,0xf0fffb,rad*.5,rad*.72,rad*.5)
       else draw(clouds,pos,k===1?0xeafdfa:0xa0e7eb,rad*1.37,rad*1.37,1)
     }
   }
 }
 // On the upstroke spray peels away from the seaward side of rocks.
 let nextSpray=0
 function breakers(camera,t){
   if(t<nextSpray||particles.length>450)return
   nextSpray=t+.085
   const eye=camera.position
   for(const rock of reefs){
     const x=rock.position.x,z=rock.position.z+rock.scale.z*.84
     if((eye.x-x)**2+(eye.z-z)**2>(camera.fixedView?39:19)**2||r()>.35)continue
     const y=sea.surface(x,z,t)
     if(y< -1.32||y<=height(x,z)||sea.surface(x,z,t-.1)>y-.024)continue
     for(let i=0;i<5;i++){
       pos.set(x+r()*.48-.24,y,z)
       launch('spray',pos,new V(2*r()-1,1.3+r()*2.9,-1.85*r()),i%2?0xa9dfe9:0xe9ffff,.026+.026*r(),.66,11)
     }
   }
 }
 function detonation(b,t){
   const radius=1-Math.exp(-t*14)
   for(let i=0;i<30;i++){
     const a=b.seed+i*2.4,k=.5+.5*sin(i*13.4),speed=.41+1.23*k
     const rise=t*(1.91+1.15*cos(i*4.63))
     rot.setFromEuler(euler.set(a,t*2+a,a*.45))
     const size=(.44+.39*(1-k))*radius
     if(t<.57){
       const f=size*clamp(1.66-t*2.91)
       pos.set(cos(a)*speed*radius,rise+.46*sin(i)**2,sin(a)*speed*radius).add(b.p)
       draw(clouds,pos,t+.21*k<.21?0xfff7ad:t+.21*k<.36?0xffb129:0xfc4811,f*1.42,f*1.54,f)
       if(i%3===0)draw(fire,pos,0xffdb41,f*.62,f*.83,f*.62)
     }
     if(t>.19+.15*k){
       const f=size*clamp((t-.19-.15*k)*5)*clamp((1.85-t-.33*k)*1.39)
       pos.set(cos(a)*speed*radius+.52*t,rise+.39,sin(a)*speed*radius+.14*t).add(b.p)
       draw(clouds,pos,i%2?0x514452:0x826666,f*1.46,f*1.57,f)
     }
     if(t<.76){
       pos.set(cos(a),0,sin(a)).multiplyScalar(3.84*(1-Math.exp(-t*4))).add(b.p)
       pos.y=height(pos.x,pos.z)+.12
       const f=(.76-t)*(.26+.43*k)
       if(Math.abs(pos.y-b.p.y)<.8)draw(clouds,pos,i%2?0xf2bc82:0xde9961,f*1.76,f*.88,f)
     }
   }
 }
 function tick(dt,time){
   clouds.material.uniforms.clock.value=time
   for(const m of batches)m.count=0
   flash.intensity=0
   for(let i=blasts.length-1;i>=0;i--){
     const b=blasts[i],t=b.age+=dt
     if(t>(b.wet?1.38:1.9)){blasts.splice(i,1);continue}
     if(b.wet)plume(b,t)
     else{
       detonation(b,t)
       if(t<.32){
         flash.position.copy(b.p);flash.position.y+=1.2
         flash.intensity=max(flash.intensity,48*(1-t/.32)**3)
       }
     }
   }
   for(let i=particles.length-1;i>=0;i--){
     const item=particles[i],{p,v,c,kind,spin}=item
     item.age+=dt
     if(item.age>=item.life){particles.splice(i,1);continue}
     let s=item.size*clamp((item.life-item.age)*3)
     if(item.landed&&p.y<-.8&&p.y<sea.surface(p.x,p.z,time)){
       particles.splice(i,1);continue
     }
     if(!item.landed){
       v.y-=item.gravity*dt;p.addScaledVector(v,dt)
       const floor=height(p.x,p.z)
       const water=p.y<-.65?sea.surface(p.x,p.z,time): -Infinity
       if(p.y<water&&water>floor&&v.y<0){
         if(kind==='spray'&&spin>5.85)sea.wake(p,.31)
         particles.splice(i,1);continue
       }
       if(p.y<=floor+.01&&v.y<0){
         if(kind==='drop'||kind==='debris'){
           p.y=floor+(kind==='drop'?.018:.049)
           if(kind==='debris'&&v.y< -1.2&&!item.cloth)v.set(v.x*.47,-v.y*.3,v.z*.47)
           else{
             item.landed=true
             if(kind==='drop'){item.age=0;item.life=4+r()*4;item.size*=1.38}
           }
         }else{particles.splice(i,1);continue}
       }
     }
     if(kind==='debris'){
       const angle=item.landed?0:item.age*(spin+6)
       rot.setFromEuler(euler.set(angle,spin,angle*.39))
       draw(chunks,p,c,s,item.cloth?.027:.069,item.cloth?s*.45:.079)
     }else if(item.landed){
       rot.setFromAxisAngle(up,spin);draw(chips,p,c,s*1.6,.012,s)
     }else{
       rot.setFromUnitVectors(up,tmp.copy(v).normalize())
       const length=kind==='spark'?s+v.length()*.041:kind==='dirt'?s:s*(1+v.length()*.16)
       draw(chips,p,c,s,length,s)
     }
   }
   for(const m of batches){
     m.visible=m.count>0
     if(m.visible){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
   }
 }
 function reset(){
   particles.length=blasts.length=0;sea.reset();flash.intensity=0
   clouds.material.uniforms.clock.value=0
   for(const m of batches)m.count=0
 }
 return {tick,explode,blood,fragments,breakers,reset}
}
