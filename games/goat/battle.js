import * as T from 'three'
import {models} from './actors.js'
const V=T.Vector3,{sin,cos,hypot,min,max,PI}=Math
const $=s=>document.querySelector(s)
export function battle(tools){
 const {scene,group,box,tube,ball,blob,arms,dog,height,obstacles,done}=tools
 const {sahur,skebob}=models(tools)
 const player=dog.position,actors=[],effects=[],bombs=[],groundY=p=>height(p.x,p.z)
 let health,immune,shot,throwTime,focus,active,elapsed,charging,charge,release,lastDive,aimTime
 let audio,enabled=true
 function unlock(){if(!audio&&window.AudioContext)audio=new AudioContext();if(audio?.state==='suspended')audio.resume()}
 addEventListener('pointerdown',unlock);addEventListener('keydown',unlock)
 function sound(freq,len,volume,noise=false){
   if(!enabled||!audio)return
   const c=audio,g=c.createGain(),t=c.currentTime
   let src
   if(noise){
     const buf=c.createBuffer(1,Math.floor(c.sampleRate*len),c.sampleRate),a=buf.getChannelData(0)
     for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
     src=c.createBufferSource();src.buffer=buf
     const f=c.createBiquadFilter();f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(110,t+len);src.connect(f);f.connect(g)
   }else{
     src=c.createOscillator();src.frequency.setValueAtTime(freq,t);src.frequency.exponentialRampToValueAtTime(freq*.3,t+len);src.connect(g)
   }
   g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);g.connect(c.destination);src.start();src.stop(t+len)
 }
 const pistol=group(arms[0],0,-.32,.022)
 box(pistol,0x211d30,0,.026,0,.11,.214,.123).rotation.x=.17
 box(pistol,0x292c3c,0,.137,.121,.121,.123,.427)
 box(pistol,0x606d81,0,.18,.12,.125,.044,.427)
 box(pistol,0x171728,0,.217,.3,.031,.048,.035)
 for(let i=0;i<5;i++)box(pistol,0x19172c,0,.156,-.061+.027*i,.132,.068,.011)
 tube(pistol,0x10121a,0,.139,.341,.036,.036,.026).rotation.x=PI/2
 const muzzle=group(pistol,0,.139,.36),flash=blob(muzzle,0xffcf48,0,0,.115,.104,.104,.26)
 flash.material=new T.MeshBasicMaterial({color:0xffe177})
 const mark=new T.Mesh(new T.RingGeometry(.92,1,44),new T.MeshBasicMaterial({color:0xff4029,side:T.DoubleSide}))
 scene.add(mark);mark.rotation.x=-PI/2
 const dots=Array.from({length:18},()=>{const m=blob(scene,0xffcb43,0,0,0,.05,.05,.05);m.material=flash.material;return m})
 for(const [x,z] of [[-1.8,-3.75],[2.12,-6.2],[-7,1],[6,5.9],[-1,-13]]){
   const a=sahur();actors.push({...a,x,z,air:false})
 }
 for(let i=0;i<3;i++)actors.push({...skebob(),air:true,offset:i*2.094})
 for(const a of actors){scene.add(a.root);a.p=a.root.position}
 function reset(){
   health=3;immune=shot=throwTime=elapsed=charge=aimTime=0;lastDive=-2;focus=null;active=release=charging=false
   for(const a of actors){
     a.root.visible=true;a.root.scale.setScalar(1);a.root.rotation.set(0,0,0)
     a.hp=a.air?2:3;a.last=-10;a.timer=a.hit=a.phase=0;a.state='idle'
     if(!a.air)a.p.set(a.x,height(a.x,a.z),a.z)
   }
   for(const obj of [...effects,...bombs])obj.m.removeFromParent()
   effects.length=bombs.length=0;flash.visible=mark.visible=false
   $('#hurt').style.opacity=0;$('#ret').hidden=true;update()
 }
 function update(){
   document.querySelectorAll('.heart').forEach((el,i)=>el.classList.toggle('empty',i>=health))
   const left=actors.filter(a=>a.hp>0).length
   $('#left').textContent=left+' враг'+(['ов','','а','а','а'][left]??'ов')
 }
 function particle(m,v,life,gravity=0){effects.push({m,v,life,gravity})}
 function burst(p,n,colors,speed){
   for(let j=0;j<n;j++){
     const m=box(scene,colors[j%colors.length],...p,.082,.086,.093)
     particle(m,new V(Math.random()-.5,Math.random()*.95,Math.random()-.5).multiplyScalar(speed),.22+Math.random()*.45,13)
   }
 }
 function hit(a,dmg){
   if(a.hp<=0)return
   a.hp=max(0,a.hp-dmg);a.hit=.16
   const p=center(a)
   burst(p,a.hp>0?5:19,a.air?[0x1b1933,0xe68837]:[0xbc632c,0xffce88],4)
   if(a.hp<=0){a.root.visible=false;update();sound(312,.27,.12)}
 }
 function hurt(){
   if(immune>0)return
   health--;immune=1.48;update();sound(119,.42,.3)
 }
 const center=a=>a.p.clone().add(new V(0,a.air?.06:1,0))
 // Earliest intersection along the segment, including terrain and solid cover.
 function trace(from,to,ignoreGround=false){
   const v=to.clone().sub(from),len=v.length()
   let fraction=1
   const k=v.x*v.x+v.z*v.z
   for(const [x,z,r,h] of obstacles){
     const dx=x-from.x,dz=z-from.z,u=(dx*v.x+dz*v.z)/(k||1)
     const d2=(dx-u*v.x)**2+(dz-u*v.z)**2
     if(d2>=r*r)continue
     const delta=Math.sqrt((r*r-d2)/(k||1)),f=max(0,u-delta)
     if(u+delta>=0&&f<fraction&&from.y+v.y*f<height(x,z)+h)fraction=f
   }
   if(!ignoreGround)for(let f=.2/len;f<fraction;f+=.2/len){
     if(from.y+f*v.y<height(from.x+v.x*f,from.z+v.z*f)){fraction=f;break}
   }
   return fraction
 }
 function choose(cursor,camera){
   let best=Infinity,chosen=null
   for(const a of actors){
     if(a.hp<=0)continue
     const p=center(a),q=p.clone().project(camera),d=p.distanceTo(player)
     if(!cursor.manual&&d>10)continue
     if(q.z>1||q.z< -1||Math.abs(q.x)>1||Math.abs(q.y)>1||d>23)continue
     const screen=hypot((q.x-cursor.x)*camera.aspect,q.y-cursor.y)
     if(cursor.manual&&screen>(camera.isOrthographicCamera?.85/camera.top:max(.17,1.35/d)))continue
     const score=cursor.manual?screen:d+screen*2-(a.state==='dive'?5:0)
     if(score<best&&trace(player.clone().add(new V(0,.82,0)),p)===1&&(camera.isOrthographicCamera||trace(camera.position,p)===1)){chosen=a;best=score}
   }
   return chosen
 }
 function shoot(point){
   const origin=muzzle.getWorldPosition(new V()),dir=point.clone().sub(origin).normalize()
   let range=32*trace(origin,origin.clone().addScaledVector(dir,32)),victim
   for(const a of actors){
     if(a.hp<=0)continue
     const p=center(a).sub(origin),d=p.dot(dir)
     if(d>0&&d<=range&&p.addScaledVector(dir,-d).length()<(a.air?.57:.55)){victim=a;range=d}
   }
   const end=origin.clone().addScaledVector(dir,range)
   const m=box(scene,0xffdd44,...origin.clone().lerp(end,.5),.024,.024,range)
   m.material=flash.material;m.lookAt(end);particle(m,new V(),.069)
   if(victim)hit(victim,1)
   else if(range<32)burst(end,5,[0xffd568,0xffefb4],3)
   sound(4500,.23,.67,true);sound(212,.137,.29);shot=.235
 }
 function arc(point){
   const start=player.clone().add(new V(0,1.13,0))
   const delta=point.clone().sub(start);delta.y=0;delta.clampLength(1,12)
   const duration=.46+delta.length()*.065
   const end=start.clone().add(delta);end.y=groundY(end)+.14
   const v=end.sub(start).divideScalar(duration);v.y+=8*duration
   return {start,v}
 }
 function explode(p){
   sound(1680,.95,.94,true);sound(86,.81,.62)
   burst(p,54,[0xff5d11,0xffb314,0xffde59,0x482933],8)
   for(let i=0;i<16;i++){
     const s=.31+Math.random()*.54,smoke=i>8
     const m=blob(scene,smoke?0x56434a:0xfe6022,...p,s,s,s)
     particle(m,new V(3*cos(i*2.4),1+Math.random()*4,3*sin(i*2.4)),smoke?.7:.34)
   }
   for(const a of actors)if(a.hp>0&&center(a).distanceTo(p)<3.75&&trace(p,center(a),true)===1)hit(a,4)
 }
 function groundAI(a,i,dt,d){
   const p=a.p,dx=player.x-p.x,dz=player.z-p.z
   let swing=0,stride=0
   if(a.state==='attack'){
     swing=a.timer>.32?1.46*min(1,(.93-a.timer)*4):max(-.47,(a.timer-.22)*11)
     if(a.timer<=.21&&!a.struck){
       a.struck=true;sound(430,.18,.22,true)
       if(d<1.92&&trace(center(a),player.clone().add(new V(0,.8,0)))===1&&player.y-p.y<.92&&dx*sin(a.root.rotation.y)+dz*cos(a.root.rotation.y)>0)hurt()
     }
     if(a.timer<=0){a.state='idle';a.timer=.94}
   }else{
     a.root.rotation.y=Math.atan2(dx,dz)
     if(active&&d<1.45&&a.timer<=0){a.timer=.93;a.state='attack';a.struck=false}
     else if(active&&d>1.15&&d<10){
       const dir=new V(dx,0,dz).normalize()
       for(const [x,z,r] of obstacles){
         const vx=x-p.x,vz=z-p.z,u=vx*dir.x+vz*dir.z,cross=vx*dir.z-vz*dir.x
         if(u>0&&u<r+1.05&&Math.abs(cross)<r+.42)dir.applyAxisAngle(new V(0,1,0),cross>0?-1.24:1.24)
       }
       stride=1;a.phase+=dt*8;p.addScaledVector(dir,dt*(a.hit>0?-.56:1.49+i*.09))
       for(const b of actors)if(a!==b&&b.hp>0&&!b.air){
         const diff=p.clone().sub(b.p);diff.y=0
         if(diff.length()<1.04)p.addScaledVector(diff.normalize(),dt*1.24)
       }
       for(const [x,z,r] of obstacles){
         const dis=hypot(p.x-x,p.z-z)||.01
         if(dis<r+.32){p.x=x+(p.x-x)*(r+.32)/dis;p.z=z+(p.z-z)*(r+.32)/dis}
       }
       p.y=groundY(p)
     }
   }
   a.pose(a.phase,stride,swing,(elapsed+i*.83)%3.6<.12)
 }
 function birdAI(a,dt){
   const p=a.p,old=p.clone(),angle=elapsed*.49+a.offset
   const orbit=new V(6.6*sin(angle),4.94+.55*sin(angle*2),-5-6.3*cos(angle))
   if(a.state==='idle'){
     p.copy(orbit)
     if(active&&elapsed-lastDive>4.4&&p.distanceTo(player)<14&&!actors.some(b=>b.air&&b.hp>0&&b.last<a.last&&b.p.distanceTo(player)<13&&trace(b.p,player.clone().add(new V(0,.58,0)))===1)){
       const target=player.clone();target.y=groundY(target)+.58
       if(trace(p,target)===1){
         a.last=lastDive=elapsed;a.state='warn';a.timer=1;a.target=target;a.start=p.clone()
         sound(1780,.43,.09)
       }
     }
   }else if(a.state==='warn'){
     p.y=a.start.y+.45*sin(a.timer*PI)
     a.root.lookAt(a.target)
     if(a.timer<=0){a.state='dive';a.timer=.8;sound(3300,.7,.25,true)}
   }else if(a.state==='dive'){
     p.lerpVectors(a.start,a.target,1-max(0,a.timer/.8)**1.5)
     if(a.timer<=0){
       if(p.distanceTo(player)<1.33)hurt()
       a.start=p.clone();a.state='rise';a.timer=1.6
     }
   }else{
     const u=min(1,1-a.timer/1.6)
     p.lerpVectors(a.start,orbit,u*u);p.y+=sin(PI*u)*2.6
     if(a.timer<=0)a.state='idle'
   }
   if(a.state==='warn'||a.state==='dive'){
     mark.visible=true;mark.position.copy(a.target);mark.position.y-=.50
     mark.scale.setScalar(1.2+.11*sin(elapsed*18))
   }
   if(a.state!=='warn'&&old.distanceTo(p)>.0001)a.root.lookAt(p.clone().add(p.clone().sub(old)))
   a.pose(elapsed*11+a.offset,a.state==='dive')
 }
 function step(dt,input){
   const {camera,cursor,fire,fly,moving}=input
   const ret=$('#ret')
   if(fly){ret.hidden=true;flash.visible=false;dots.forEach(m=>m.visible=false);return}
   if(moving||fire||charging||release)active=true
   elapsed+=dt;shot-=dt;immune-=dt;throwTime-=dt;aimTime-=dt
   $('#hurt').style.opacity=max(0,(immune-1.08)*2.5)
   mark.visible=false
   actors.forEach((a,i)=>{
     if(a.hp<=0)return
     a.timer-=dt;a.hit-=dt
     a.root.scale.setScalar(a.hit>0?.89:1)
     if(a.air)birdAI(a,dt)
     else groundAI(a,i,dt,hypot(player.x-a.p.x,player.z-a.p.z))
   })
   focus=choose(cursor,camera)
   const ray=new T.Raycaster();ray.setFromCamera(cursor,camera)
   let point=focus?center(focus):ray.ray.at(17,new V())
   if(!focus&&camera.isOrthographicCamera){
     if(cursor.manual){
       // Intersect the cursor ray with the sloping island, even when zoomed.
       const offset=charging||release?0:.88
       let y=player.y+offset
       for(let i=0;i<5;i++){
         ray.ray.at((y-ray.ray.origin.y)/ray.ray.direction.y,point)
         y=groundY(point)+offset
       }
     }else point=player.clone().add(new V(8*sin(dog.rotation.y),.85,8*cos(dog.rotation.y)))
   }
   ret.hidden=!focus&&!cursor.manual
   if(!ret.hidden){
     const q=point.clone().project(camera)
     ret.style.left=(q.x+1)*50+'%';ret.style.top=(1-q.y)*50+'%'
     ret.style.color=focus?'#ffce56':'#fff'
   }
   const diff=point.clone().sub(player)
   if(fire||charging||release)aimTime=.42
   if(aimTime>0)dog.rotation.y=Math.atan2(diff.x,diff.z)
   const pitch=aimTime>0?Math.atan2(diff.y-.83,hypot(diff.x,diff.z)):0
   arms[0].rotation.set(aimTime>0?-1.57-pitch:-.57,-.03,-.17)
   pistol.rotation.x=-arms[0].rotation.x+(aimTime>0?-pitch:.5)
   if(fire&&shot<=0&&!charging&&!release){
     const offset=muzzle.getWorldPosition(new V()).sub(pistol.getWorldPosition(new V()))
     pistol.lookAt(point.clone().sub(offset))
     shoot(point)
   }
   flash.visible=shot>.17
   pistol.rotation.x-=max(0,shot-.105)*1.95
   if(charging)charge=min(1,charge+dt)
   $('#toss').classList.toggle('cool',throwTime>0)
   dots.forEach(m=>m.visible=false)
   if((charging||release)&&throwTime<=0){
     let target=point
     if(!focus){
       const dir=diff.clone();dir.y=0
       target=player.clone().addScaledVector(dir.normalize(),5.3+6*charge)
     }
     const {start,v}=arc(target)
     let prev=start
     for(let i=0;i<dots.length;i++){
       const t=(i+1)*.075,m=dots[i],p=m.position
       p.copy(start).addScaledVector(v,t);p.y-=8*t*t
       if(p.y<groundY(p)||trace(prev,p,true)<1)break
       prev=p;m.visible=charging
     }
     if(release){
       const m=group(scene,...start)
       blob(m,0x596330,0,0,0,.123,.149,.123)
       box(m,0x323545,0,.149,0,.124,.088,.087)
       bombs.push({m,v,life:1.75});throwTime=1.05;sound(738,.13,.09)
     }
   }
   release=false
   for(let i=bombs.length-1;i>=0;i--){
     const b=bombs[i],p=b.m.position,old=p.clone()
     p.addScaledVector(b.v,dt);p.y-=8*dt*dt;b.v.y-=16*dt;b.life-=dt;b.m.rotation.z+=dt*8
     const f=trace(old,p,true)
     if(f<1||p.y<groundY(p)+.12||b.life<=0){
       p.lerp(old,1-f);p.y=max(p.y,groundY(p)+.14);explode(p);b.m.removeFromParent();bombs.splice(i,1)
     }
   }
   for(let i=effects.length-1;i>=0;i--){
     const e=effects[i];e.life-=dt
     if(e.life<=0){e.m.removeFromParent();effects.splice(i,1);continue}
     e.v.y-=e.gravity*dt;e.m.position.addScaledVector(e.v,dt)
     if(e.m.material!==flash.material)e.m.scale.multiplyScalar(Math.exp(-dt*2))
   }
   if(!health||actors.every(a=>a.hp<=0))done(health>0)
 }
 return {step,reset,heal(){health=min(3,health+1);update()},
   mute(){enabled=!enabled;return enabled},
   start(){if(throwTime<=0){charging=true;charge=0}},
   toss(){release=charging;charging=false},
   cancel(){release=charging=false}}
}
