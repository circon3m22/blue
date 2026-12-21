// Generated from ../battle.js by bake-south-beach-battle.mjs. Do not edit by hand.
import {effectsSystem} from '../effects.js'
import {weapons,weaponRig} from '../weapons.js'
import {crab,scuttle} from '../crabs.js'
import * as T from 'three'
import {models} from '../actors.js'
const V=T.Vector3,{sin,cos,hypot,min,max,PI}=Math
const $=s=>document.querySelector(s)
export function battle(tools){
 const {scene,group,box,tube,ball,blob,arms,dog,height,obstacles,revive}=tools
 const {sahur,skebob}=models(tools)
 const fx=effectsSystem(tools),{fauna,furniture,insideBeach,projectEnemy,toWorld}=tools
 const propByCollider=new Map(furniture.props.map(o=>[o.collider,o]))
 const player=dog.position,actors=[],effects=[],bombs=[],groundY=p=>height(p.x,p.z)
 let hurtTimer=0,health,immune,shot,throwTime,focus,active,elapsed,charging,release,lastDive
 const rounds=[]
 let gesture,buffered,ammo,reloading
 const {play}=tools.audio
 let peaceful=false,cleared=false
 const rig=weaponRig(tools),{muzzle}=rig
 let index=1,weapon=weapons[index],stock=[],lastShot=1,invulnerable=false,worldTime=0,struck=false
 function equip(i){
   if(i===index)return
   if(weapon.capacity)stock[index]=ammo
   index=i;weapon=weapons[i];ammo=stock[i];reloading=0;lastShot=1;shot=0
   play('action3',player,.27);updateMagazine(0)
   if(!ammo&&weapon.capacity)reload()
 }
 const seaY=p=>tools.sea.surface(p.x,p.z,worldTime)
 function spray(p,y,count){
   for(let i=0;i<count;i++){
     const a=i*2.4,s=.66+Math.random()*1.33
     const m=blob(scene,i%2?0xa9fffa:0xffffff,p.x+.23*cos(a),y,p.z+.23*sin(a),.045,.086,.045)
     particle(m,new V(s*cos(a),s*(count>15?3.7:1.44),s*sin(a)),.3+s*.18,10)
   }
 }
 const mark=new T.Mesh(new T.RingGeometry(.92,1,44),new T.MeshBasicMaterial({color:0xff4029,side:T.DoubleSide}))
 scene.add(mark);mark.rotation.x=-PI/2
 // The guide is projected from the actual flight samples and remains legible
 // against foliage, regardless of the scene's pixel resolution.
 const guide=$('#guide'),marks=guide.querySelector('path'),ring=guide.querySelector('ellipse')
 function preview(camera,points,land){
   const screen=p=>{
     const q=p.clone().project(camera)
     if(q.z< -1||q.z>1)return
     return [Math.round((1+q.x)*innerWidth/2),Math.round((1-q.y)*innerHeight/2)]
   }
   guide.toggleAttribute('hidden',!points.length)
   if(!points.length)return
   guide.classList.toggle('lob',!!land)
   marks.setAttribute('d',points.map(p=>{
     const xy=screen(p)
     return xy?'M'+(xy[0]-2)+' '+(xy[1]-2)+'h4v4h-4z':''
   }).join(''))
   const end=land&&screen(land)
   ring.style.display=end?'':'none'
   if(end){
     ring.setAttribute('cx',end[0]);ring.setAttribute('cy',end[1])
     ring.setAttribute('rx',17);ring.setAttribute('ry',11)
   }
 }
 for(const [x,z] of [[-1.8,-3.75],[2.12,-6.2],[-7,1],[6,5.9],[-1,-13]]){
   const a=sahur();actors.push({...a,...projectEnemy(x,z),air:false})
 }
 for(let i=0;i<3;i++)actors.push({...skebob(),air:true,offset:i*2.094})
 for(const [x,z,purple] of [[-2.8,18],[3.6,20],[-8,21,true],[10,19],[.6,24,true]]){
   actors.push({...crab(tools,purple),...projectEnemy(x,z,true),air:false})
 }
 for(const a of actors){scene.add(a.root);a.p=a.root.position}
 function reset(){
   fx.reset();furniture.reset();fauna.reset()
   cleared=false
   gesture=buffered=null;stock=weapons.map(w=>w.capacity);ammo=stock[index];lastShot=1;reloading=0;updateMagazine(0)
   hurtTimer=0;health=3;immune=shot=throwTime=elapsed=0;lastDive=-2;focus=null;active=release=charging=false
   for(const a of actors){
     a.root.visible=!peaceful;a.root.scale.setScalar(1);a.root.rotation.set(0,0,0)
     a.hp=a.crab?(a.purple?3:2):a.air?2:3;a.last=-10;a.timer=a.hit=a.phase=0;a.state='idle'
     if(!a.air)a.p.set(a.x,height(a.x,a.z),a.z)
   }
   for(const obj of [...effects,...bombs,...rounds])obj.m.removeFromParent()
   effects.length=bombs.length=rounds.length=0;rig.light.intensity=0;mark.visible=false
   $('#hurt').style.opacity=0;$('#ret').hidden=true;update()
 }
 function update(){
   document.querySelectorAll('.heart').forEach((el,i)=>el.classList.toggle('empty',i>=health))
   const left=actors.filter(a=>a.hp>0).length
   $('#left').textContent=peaceful?'Прогулка':!left?'Бухта спасена!':left+' враг'+(left===1?'':left>1&&left<=4?'а':'ов')
 }
 function particle(m,v,life,gravity=0){effects.push({m,v,life,gravity})}
 function burst(p,n,colors,speed){
   for(let j=0;j<n;j++){
     const m=box(scene,colors[j%colors.length],...p,.082,.086,.093)
     particle(m,new V(Math.random()-.5,Math.random()*.95,Math.random()-.5).multiplyScalar(speed),.22+Math.random()*.45,13)
   }
 }
 function hit(a,dmg,dir,point){
   if(!a.hp||peaceful&&!a.rabbit)return
   a.hp=max(0,a.hp-dmg);a.hit=.16
   const p=point||center(a)
   if(dir)fx.blood(p,dir,!a.hp)
   if(!a.rabbit)burst(p,a.hp>0?4:13,a.air?[0x1b1933,0xe68837]:[0xbc632c,0xffce88],4)
   if(!a.hp){
     if(!a.rabbit){a.root.visible=false;update()}
     play('choppy',p,.5)
   }
 }
 function damageProp(o,amount,dir,p){
   if(!o.life)return
   o.life=max(0,o.life-amount)
   burst(p,6,[o.paint,0xffcf91,0x985032],3.1)
   if(o.life){furniture.impact?.(o,p,dir,amount);play('tool',p,.42,1.14)}
   else{
     furniture.breakProp(o);fx.fragments(o,dir)
     play('cracky',p,.78,.74);play('choppy',o.base,.55,.81)
   }
 }
 function hurt(){
   if(immune>0||invulnerable)return
   health--;hurtTimer=.4;immune=1.48;update();play('cracky',player,.42,.78);play('yelp',player,.85,1.17);$('#hurt').style.opacity=1
 }
 const center=a=>a.p.clone().add(new V(0,a.air?.06:a.rabbit?.25:a.crab?.26:1,0))
 // Earliest intersection along the segment, including terrain and solid cover.
 function trace(from,to,ignoreGround=false,contact=null,except=null){
   const v=to.clone().sub(from),len=v.length()
   let fraction=1
   const k=v.x*v.x+v.z*v.z
   for(const obstacle of obstacles){
     const [x,z,r,h]=obstacle
     const prop=propByCollider.get(obstacle)
     if(except&&prop===except)continue
     const dx=x-from.x,dz=z-from.z,u=(dx*v.x+dz*v.z)/(k||1)
     const d2=(dx-u*v.x)**2+(dz-u*v.z)**2
     // The parasol canopy is much wider than its pole.
     if(prop?.pole&&v.y){
       const f=(prop.base.y+2.25-from.y)/v.y
       if(f>0&&f<fraction&&hypot(dx-v.x*f,dz-v.z*f)<1.53){
         fraction=f;if(contact)contact.prop=prop
       }
     }
     if(d2>=r*r)continue
     const delta=Math.sqrt((r*r-d2)/(k||1))
     let f=max(0,u-delta)
     if(u+delta<f||f>=fraction)continue
     const top=(prop?prop.base.y:height(x,z))+h
     if(from.y+v.y*f>top){
       if(v.y>=0)continue
       f=(top-from.y)/v.y
     }
     if(f<=u+delta&&f<fraction){fraction=f;if(contact)contact.prop=prop}
   }
   for(let f=.2/len;f<fraction;f+=.2/len){
     const x=from.x+v.x*f,z=from.z+v.z*f
     if(!insideBeach(x,z)||!ignoreGround&&from.y+f*v.y<height(x,z)){fraction=f;if(contact)contact.prop=null;break}
   }
   return fraction
 }
 function* targets(){
   if(!peaceful)for(const a of actors)if(a.hp)yield a
   for(const bunny of fauna.rabbits)if(bunny.hp)yield bunny
 }
 function choose(cursor,camera,forward){
   let best=Infinity,chosen=null
   for(const a of targets()){
     const p=center(a),q=p.clone().project(camera),d=p.distanceTo(player)
     if(!cursor.manual){
       const dir=p.clone().sub(player);dir.y=0
       if(d>10||dir.normalize().dot(forward)<.95)continue
     }
     if(q.z>1||q.z< -1||Math.abs(q.x)>1||Math.abs(q.y)>1||d>23)continue
     const screen=hypot((q.x-cursor.x)*camera.aspect,q.y-cursor.y)
     if(cursor.manual&&screen>(camera.fixedView?.85/camera.top:max(.17,1.35/d)))continue
     const score=cursor.manual?screen:d+screen*2-(a.state==='dive'?5:0)+(a.rabbit?11:0)
     if(score<best&&trace(player.clone().add(new V(0,.82,0)),p)===1&&(camera.fixedView||trace(camera.position,p)===1)){chosen=a;best=score}
   }
   return chosen
 }
 function reload(){
   if(!weapon.capacity||reloading>0||ammo===weapon.capacity)return
   reloading=weapon.seconds
 }
 function updateMagazine(dt){
   if(reloading>0){
     const prev=1-reloading/weapon.seconds
     reloading=max(0,reloading-dt)
     for(const [phase,id,gain] of [[.19,'action1',.37],[.59,'action2',.46],[.82,'action4',.42]]){
       if(prev<phase&&1-reloading/weapon.seconds>=phase){
         play(id,player,gain,1.21)
         if(phase===.19){
           const mag=box(scene,0x2a2331,...muzzle.getWorldPosition(new V()).addScaledVector(muzzle.getWorldDirection(new V()),index===3?-.55:-.36),.092,.236,.102)
           mag.position.y-=.21;particle(mag,new V(-.44,0,.25),.46,9)
         }
       }
     }
     if(!reloading){ammo=weapon.capacity}
   }
   const el=$('#ammo'),label=!weapon.capacity?weapon.name:reloading?'Смена · '+reloading.toFixed(1):ammo+' / ∞'
   el.disabled=!weapon.capacity
   if(el.textContent!==label)el.textContent=label
   el.classList.toggle('loading',reloading>0)
 }
 function shoot(point){
   const start=muzzle.getWorldPosition(new V()),dir=point.clone().sub(start).normalize()
   const m=box(scene,0xffdd44,...start,.034,.034,.68)
   m.material=rig.core;m.lookAt(point)
   rounds.push({m,p:start,dir,life:.75})
   const casing=box(scene,0xffc14b,...start.clone().addScaledVector(dir,-.26),.035,.035,.086)
   particle(casing,new V(dir.z*2,2.25,-dir.x*2),.53,12)
   if(index===3){
     dir.x+=(Math.random()-.5)*.045;dir.y+=(Math.random()-.5)*.038;dir.z+=(Math.random()-.5)*.045;dir.normalize()
   }
   play(index===3?'rattle':'pop',start.clone(),index===3?.56:.91,index===3?1.27:1)
   fauna.frighten(start,6)
   lastShot=0;shot=weapon.interval
   if(!--ammo)reload()
   updateMagazine(0)
 }
 function strike(forward){
   let connected=false
   const start=player.clone();start.y+=.67
   for(const a of targets()){
     const p=center(a),delta=p.clone().sub(start)
     if(delta.length()>weapon.range||trace(start,p)<1)continue
     delta.y=0
     if(delta.normalize().dot(forward)<(index===2?.22:.5))continue
     hit(a,weapon.damage);connected=true
     if(!index)break
   }
   if(!connected||index===2)for(const o of furniture.props){
     if(!o.life)continue
     const p=o.base.clone();p.y+=.62
     const delta=p.clone().sub(start);delta.y=0
     if(delta.length()>weapon.range+o.collider[2]||delta.normalize().dot(forward)<.44||trace(start,p,false,null,o)<1)continue
     damageProp(o,weapon.damage,forward,p);connected=true
     if(!index)break
   }
   play(connected?'choppy':'sand',player,.48,index===2?.86:1.4)
 }
 function advanceRounds(dt){
   for(let i=rounds.length-1;i>=0;i--){
     const b=rounds[i],{p,dir,m}=b
     const distance=min(dt,b.life)*32,end=p.clone().addScaledVector(dir,distance)
     const contact={},f=trace(p,end,false,contact)
     let range=distance*f,victim
     for(const a of targets()){
       const to=center(a).sub(p),t=to.dot(dir),r=a.air?.57:a.rabbit?.31:a.crab?.42:.55
       const disc=r*r-to.lengthSq()+t*t
       if(disc<=0||t<0&&to.lengthSq()>r*r)continue
       const near=max(0,t-Math.sqrt(disc))
       if(near<range){victim=a;range=near}
     }
     p.addScaledVector(dir,range)
     m.position.copy(p).addScaledVector(dir,-.24)
     b.life-=dt
     if(victim||f<1||b.life<=0||p.y<seaY(p)){
       if(victim)hit(victim,1,dir,p)
       else if(contact.prop)damageProp(contact.prop,1,dir,p)
       else if(p.y<seaY(p)){tools.sea.wake(p,.53);spray(p,seaY(p),6)}
       else if(f<1){burst(p,5,[0xffd568,0xffefb4],3);play('cracky',p,.27,1.35)}
       m.removeFromParent();rounds.splice(i,1)
     }
   }
 }
 // Snow throwPath, scaled to the island. A single sampled path drives both
 // the dots and the projectile so a blocked arc ends at the visible contact.
 function arc(point){
   const delta=point.clone().sub(player);delta.y=0
   if(!delta.lengthSq())delta.z=1
   delta.clampLength(.84,12.25)
   const length=delta.length(),end=player.clone().add(delta)
   const start=player.clone().addScaledVector(delta,.48/length);start.y+=1.17
   const duration=.32+length*.0027/.07,peak=.98+length*.21
   end.y=max(groundY(end),tools.sea.surface(end.x,end.z,worldTime+duration))+.12
   const path=[start]
   for(let j=1;j<=36;j++){
     const u=j/36,p=start.clone().lerp(end,u)
     p.y+=4*u*(1-u)*peak
     const prev=path[j-1],f=trace(prev,p,true)
     const tide=tools.sea.surface(p.x,p.z,worldTime+duration*u)
     if(p.y<=tide&&groundY(p)<tide&&f===1){p.y=tide;path.push(p);break}
     p.lerp(prev,1-f);path.push(p)
     if(f<1||p.y<=groundY(p)+.12)break
   }
   return {path,duration:duration*(path.length-1)/36}
 }
 function launch(target){
   const flight=arc(target),m=group(scene,...flight.path[0])
   blob(m,0x679332,0,0,0,.139,.172,.139)
   tube(m,0xffdc50,0,.016,0,.143,.143,.05,9)
   box(m,0x323545,0,.162,0,.134,.088,.087)
   bombs.push({m,...flight,age:0});throwTime=.65;play('sand',player,.53,1.72)
 }
 function advanceBombs(dt){
   for(let i=bombs.length-1;i>=0;i--){
     const b=bombs[i],last=b.path.length-1
     b.age+=dt
     if(b.age>=b.duration){
       explode(b.path[last]);b.m.removeFromParent();bombs.splice(i,1)
     }else{
       const u=b.age/b.duration*last,j=Math.floor(u)
       b.m.position.lerpVectors(b.path[j],b.path[j+1],u-j);b.m.rotation.z+=dt*9
     }
   }
 }
 function explode(p){
   tools.bushes.impulse(p,15);fauna.frighten(p,11)
   const water=seaY(p),wet=groundY(p)<water&&p.y<water+.65
   if(wet){
     p.y=water;play('boom',p,.71,.66);play('splash',p,1.04,.72)
     tools.sea.wake(p,2.4)
   }else play('boom',p,.96,.96)
   fx.explode(p,wet,worldTime)
   for(const o of furniture.props){
     if(!o.life)continue
     const target=o.base.clone();target.y+=.58
     const dir=target.clone().sub(p),d=dir.length()
     if(d<4.7&&trace(p,target,true,null,o)===1)damageProp(o,d<3.96?4:1,dir.normalize(),target)
   }
   for(const a of targets()){
     const target=center(a)
     if(target.distanceTo(p)<3.75&&trace(p,target,true)===1)hit(a,4)
   }
 }
 function groundAI(a,i,dt,d){
   const p=a.p,dx=player.x-p.x,dz=player.z-p.z,previous=p.clone()
   let swing=0,stride=0
   if(a.state==='attack'){
     swing=a.timer>.32?1.46*min(1,(.93-a.timer)*4):max(-.47,(a.timer-.22)*11)
     if(a.timer<=.21&&!a.struck){
       a.struck=true;play('choppy',p,.52,.85)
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
       stride=1
       const step=Math.floor(a.phase/PI)
       a.phase+=dt*8
       if(Math.floor(a.phase/PI)!==step)play('sand',p,.18,.79)
       p.addScaledVector(dir,dt*(a.hit>0?-.56:1.49+i*.09))
       for(const b of actors)if(a!==b&&b.hp>0&&!b.air){
         const diff=p.clone().sub(b.p);diff.y=0
         if(diff.length()<1.04)p.addScaledVector(diff.normalize(),dt*1.24)
       }
       for(const [x,z,r] of obstacles){
         const dis=hypot(p.x-x,p.z-z)||.01
         if(dis<r+.32){p.x=x+(p.x-x)*(r+.32)/dis;p.z=z+(p.z-z)*(r+.32)/dis}
       }
       if(groundY(p)<.21)p.addScaledVector(dir,-dt*2.6)
       if(!insideBeach(p.x,p.z))p.copy(previous)
       p.y=groundY(p)
     }
   }
   a.pose(a.phase,stride,swing,(elapsed+i*.83)%3.6<.12)
 }
 function birdAI(a,dt){
   const p=a.p,old=p.clone(),angle=elapsed*.49+a.offset
   const {x,z}=toWorld(6.6*sin(angle),-5-6.3*cos(angle))
   const orbit=new V(x,height(x,z)+3.42+.55*sin(angle*2),z)
   if(a.state==='idle'){
     p.copy(orbit)
     if(active&&elapsed-lastDive>4.4&&p.distanceTo(player)<14&&!actors.some(b=>b.air&&b.hp>0&&b.last<a.last&&b.p.distanceTo(player)<13&&trace(b.p,player.clone().add(new V(0,.58,0)))===1)){
       const target=player.clone();target.y=groundY(target)+.58
       if(trace(p,target)===1){
         a.last=lastDive=elapsed;a.state='warn';a.timer=1;a.target=target;a.start=p.clone()
         play('gull',p,.44,1.3)
       }
     }
   }else if(a.state==='warn'){
     p.y=a.start.y+.45*sin(a.timer*PI)
     a.root.lookAt(a.target)
     if(a.timer<=0){a.state='dive';a.timer=.8;play('sand',p,.5,.72)}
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
   const busy=input.rolling||input.swim
   worldTime=input.time;invulnerable=input.rolling
   fauna.tick(dt,worldTime,player)
   if(tools.sea.visible)fx.breakers(input.camera,worldTime)
   if(fly){fx.tick(dt,worldTime);mark.visible=false;ret.hidden=true;rig.light.intensity=0;guide.setAttribute("hidden","");return}
   if(moving||fire||charging||release)active=true
   elapsed+=dt;lastShot+=dt;shot-=dt;immune-=dt;throwTime-=dt
   hurtTimer=max(0,hurtTimer-dt);$('#hurt').style.opacity=hurtTimer*2.5
   mark.visible=false
   actors.forEach((a,i)=>{
     if(peaceful||a.hp<=0)return
     a.timer-=dt;a.hit-=dt
     a.root.scale.setScalar(a.hit>0?.89:1)
     if(a.crab){
       const previous=a.p.clone();scuttle(a,dt,player,active,elapsed,height,obstacles,hurt,play)
       if(!insideBeach(a.p.x,a.p.z)||height(a.p.x,a.p.z)<.10)a.p.copy(previous)
     }
     else if(a.air)birdAI(a,dt)
     else groundAI(a,i,dt,hypot(player.x-a.p.x,player.z-a.p.z))
   })
   if(busy){charging=release=false;gesture=buffered=null}
   const tossing=charging||release
   if(!busy&&!tossing)updateMagazine(dt)
   const forward=new V(sin(dog.rotation.y),0,cos(dog.rotation.y))
   focus=tossing?null:choose(cursor,camera,forward)
   let point=focus?center(focus):player.clone().addScaledVector(forward,tossing?5.81:10)
   if(gesture&&tossing){
     const dir=new V(gesture.x,0,gesture.z)
     if(camera.fixedView)dir.z/=max(.45,camera.matrixWorld.elements[5])
     const heading=Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10])
     point=player.clone().addScaledVector(dir.applyAxisAngle(new V(0,1,0),heading),.0854)
   }else if(!focus&&cursor.manual){
     const ray=new T.Raycaster();ray.setFromCamera(cursor,camera)
     const {origin,direction}=ray.ray
     let y=player.y+(tossing?0:.88)
     for(let i=0;i<5;i++){
       const t=(y-origin.y)/direction.y
       ray.ray.at(t>0&&t<52?t:32,point)
       y=max(.02,groundY(point))+(tossing?0:.88)
       if(!camera.fixedView&&!tossing)break
     }
   }else if(!focus)point.y+=.86
   ret.hidden=busy||tossing||(!focus&&!cursor.manual)
   if(!ret.hidden){
     const q=point.clone().project(camera)
     ret.style.left=(q.x+1)*50+'%';ret.style.top=(1-q.y)*50+'%'
     ret.style.color=focus?'#ffce56':'#fff'
   }
   const diff=point.clone().sub(player)
   if(!busy&&(cursor.manual||gesture&&tossing))dog.rotation.y=Math.atan2(diff.x,diff.z)
   const pitch=Math.atan2(diff.y-.83,hypot(diff.x,diff.z))
   const ready=(fire||cursor.manual||input.touch||shot>0||!!reloading)&&!tossing
   if(busy||tossing)struck=true
   if(!busy&&fire&&!tossing&&!weapon.capacity&&shot<=0){
     shot=weapon.interval;struck=false
     if(index===2)play('sand',player,.39,1.53)
   }
   const swing=weapon.range&&shot>0?1-shot/weapon.interval:0
   rig.pose({index,pitch,point,aim:ready,hidden:busy||tossing,swing,remaining:lastShot,loading:reloading?1-reloading/weapon.seconds:0})
   if(!busy&&ready&&weapon.capacity){
     tools.head.rotation.x-=.135+.07*max(0,1-lastShot*8)
     if(fire&&shot<=0&&!reloading)shoot(point)
     rig.illuminate(lastShot)
   }
   if(swing>=(index===2?.49:.34)&&!struck&&!busy&&!tossing){
     struck=true;strike(new V(sin(dog.rotation.y),0,cos(dog.rotation.y)))
   }
   $('#toss').classList.toggle('cool',throwTime>0)
   const guidePoints=[]
   let targetRing
   if(tossing){
     arms[1].rotation.x=-2.43
     const {path}=arc(point)
     if(charging){
       for(let i=1;i<path.length;i+=2){
         guidePoints.push(path[i])
       }
       targetRing=path.at(-1)
     }
     if(release){buffered=point.clone();gesture=null}
   }else if(input.touch&&!reloading&&!busy&&weapon.capacity){
     const start=muzzle.getWorldPosition(new V()),delta=point.clone().sub(start)
     const length=min(6.72,delta.length())
     delta.setLength(length)
     const limit=trace(start,start.clone().add(delta))
     for(let j=0;j<10;j++){
       const u=(j+1)/10
       if(u>limit)break
       guidePoints.push(start.clone().addScaledVector(delta,u))
     }
   }
   preview(camera,guidePoints,targetRing)
   if(buffered&&throwTime<=0){launch(buffered);buffered=null}
   if(throwTime>.34&&!tossing&&!busy)arms[1].rotation.x=-2.46*(throwTime-.34)/.31
   release=false
   advanceBombs(dt);advanceRounds(dt);fx.tick(dt,worldTime)
   for(let i=effects.length-1;i>=0;i--){
     const e=effects[i];e.life-=dt
     if(e.life<=0){e.m.removeFromParent();effects.splice(i,1);continue}
     e.v.y-=e.gravity*dt;e.m.position.addScaledVector(e.v,dt)
     if(e.m.material!==rig.core)e.m.scale.multiplyScalar(Math.exp(-dt*2))
   }
   if(!health){
     revive(actors)
     health=3;immune=2.35;shot=throwTime=0;focus=null
     update()
   }
   else if(!peaceful&&!cleared&&actors.every(a=>a.hp<=0)){
     cleared=true;mark.visible=false;play('action4',player,.28,1.3)
   }
 }
 return {step,reset,equip,spray,actors,showWeapon(show){if(!show)rig.muzzle.parent.visible=false},heal(){health=min(3,health+1);update()},
   peaceful(on){
     peaceful=on
     for(const a of actors)a.root.visible=!on&&a.hp>0
     mark.visible=false;focus=null;immune=1.05
     if(on){$('#hurt').style.opacity=0;$('#ret').hidden=true}
     update()
   },
   reload,
   start(){if(!charging&&!release){charging=true;gesture=null}},
   drag(x,z){if(charging)gesture={x,z}},
   toss(){if(charging){release=true;charging=false}},
   cancel(){release=charging=false;gesture=buffered=null}}
}
