// North Cape • natural dirt circuit. World metres, +Z is the front of the bike.
const PitBike=(()=>{
  const {sin,cos,hypot,abs,min,max,atan2,PI}=Math, tau=2*PI
  const size=1.1,axleOffset=.62*size,radius=.315*size
  const X=1161,Z=1837,rx=38,rz=24,home=[X-5,Z-2],label='Мототрасса «Северный вираж»'
  const clamp=(n,a=0,b=1)=>max(a,min(b,n)),smooth=n=>clamp(n)**2*(3-2*clamp(n))
  const reserved=(x,z,r=0)=>abs(x-X)<rx+12+r&&abs(z-Z)<rz+12+r
  // Phase zero is on the home straight. Match the tyre grooves, gates and race clock.
  const railOffset=7.6,segments=96,rails=[]
  // Shear the back straight into an S. Fade before the banked hairpins.
  const bend=x=>3.45*sin(x*.16)*(1-smooth((abs(x)-15)/15))
  function path(a,d=0){
    const x=rx*sin(a),z=rz*cos(a),scale=1+d/hypot(x,z)
    return [X+x*scale,Z+z*scale+(z*scale< -5?bend(x*scale):0)]
  }
  function tangent(a){
    const [x,z]=path(a-.001),[u,v]=path(a+.001)
    return atan2(u-x,v-z)
  }
  function field(x,z){
    const u=(x-X)/rx,v=(z-Z-(z<Z-5?bend(x-X):0))/rz,a=atan2(u,v)
    const d=(hypot(u,v)-1)*hypot(rx*sin(a),rz*cos(a))
    const jump=(c,w,h)=>h*(1-smooth(abs(x-X-c)/w))
    const ramp=v>0?jump(13,5.8,1.42):jump(-11,6,1.12)+jump(8,6,.86)
    const road=52+smooth((d+16)/10)*(.72*v-.65*u+ramp+(.14*clamp(d,-3,3)+.36*smooth((d-1)/4))*sin(a)**4)
    const yard=max(abs(x-home[0])-3,abs(z-home[1]-2)-7)
    return {d,a,road,yard,weight:1-smooth((d-14)/10)}
  }
  // Inspect the entire exit lane, including the transition back to native ground.
  function layRails(height){
    let gate=0,bestSlope=Infinity
    for(let i=0;i<segments;i+=4){
      let slope=0
      for(const lane of [-2,-1,0,1,2]){
        const a=tau*(i+lane)/segments
        let last=height(...path(a,8))
        for(let d=9;d<=27;d++){
          const y=height(...path(a,d))
          slope=max(slope,abs(y-last))
          last=y
        }
      }
      if(slope<bestSlope){gate=i;bestSlope=slope}
    }
    rails.length=0
    for(let i=0;i<segments;i++){
      if((i-gate+segments+2)%segments<4)continue
      const [x,z]=path(i*tau/segments,railOffset)
      const [u,v]=path((i+1)*tau/segments,railOffset)
      const dx=u-x,dz=v-z
      rails.push({x,z,dx,dz,len2:dx*dx+dz*dz})
    }
  }
  // Damp hollows on the racing line. Higher ramp faces drain faster.
  let wetness=0,rain=()=>0
  function bog(x,z,d){
    const edge=1-smooth((abs(d)-3.8)/1.35)
    if(!edge)return 0
    const u=x-X,v=z-Z
    const pool=(a,b,w,h)=>1-smooth(((u-a)/w)**2+((v-b)/h)**2)
    const hollow=max(pool(-19,20,8,4),pool(36,5,4,10),pool(0,-24,7,4),pool(-34,-9,4,8))
    const grain=.09*sin(x*2+z)+.07*cos(z*3-x*.4)
    return edge*clamp(hollow*(.86+grain)+wetness*(.32+.14*cos(d*2+grain)+grain))
  }
  function mudAt(x,z){
    return reserved(x,z)?bog(x,z,field(x,z).d):0
  }
  function grade(grid,x0,z0,step,width,pixels=null,surface=null){
    const rows=Math.floor(grid.length/width)
    const col=x=>clamp(Math.round((x-x0)/step),0,width-1)
    const row=z=>clamp(Math.round((z-z0)/step),0,rows-1)
    const xEnd=col(X+rx+25),zEnd=row(Z+rz+25)
    for(let j=row(Z-rz-25);j<=zEnd;j++)
      for(let i=col(X-rx-25);i<=xEnd;i++){
        const x=x0+i*step,z=z0+j*step,k=i+j*width,{d,road,yard,weight}=field(x,z)
        if(!weight)continue
        const pad=1-smooth(yard/6)
        if(!pixels){
          const h=weight===1?road:grid[k]+weight*(road-grid[k])
          grid[k]=h+pad*(52-h)
        }else{
          const mix=max(1-smooth((abs(d)-4.5)/1.4),pad*.86)
          if(!mix)continue
          const groove=abs(abs(d+.22*sin(x*.64+z*.39))-1.6)
          const grit=sin(k*37)*10+cos(k*.95)*7-33*(1-smooth(groove/.76))+12*smooth((abs(d)-3.4)/1.1)
          const damp=bog(x,z,d)
          for(let c=0;c<3;c++)pixels[k*4+c]+=mix*([174,115,73][c]-damp*[91,67,44][c]+grit-pixels[k*4+c])
          surface[k*4+2]=mix*255
        }
      }
    if(!pixels)layRails((x,z)=>grid[col(x)+width*row(z)])
  }
  // The rendered beams and collision capsules share endpoints. Resolve each
  // physics substep in XZ so a jump cannot skip a barrier.
  function guard(p){
    if(!reserved(p.x,p.z))return
    const u=(p.x-X)/rx,v=(p.z-Z)/rz,r2=u*u+v*v
    if(r2<.99||r2>2.42)return
    const radius=.88
    for(const r of rails){
      const x=p.x-r.x,z=p.z-r.z
      if(abs(x)>5||abs(z)>5)continue
      const t=clamp((x*r.dx+z*r.dz)/r.len2)
      const dx=x-t*r.dx,dz=z-t*r.dz,d=hypot(dx,dz)
      if(d>=radius)continue
      if(d<1e-7){p.x+=r.dz*radius/Math.sqrt(r.len2);p.z-=r.dx*radius/Math.sqrt(r.len2)}
      else{p.x+=dx*(radius/d-1);p.z+=dz*(radius/d-1)}
    }
  }
  const key='go2.pitbike.1'
  let beacon,world,rig,stand,fork,wheels,door,roof,park,front,body,hud,action,music,terrain,motor,fx,clock=0,opening=0
  let ovalBest=0,legacyBest=0,unlocked=false,riding=false,best=0,race=null,buttonText='',state
  function save(){
    try{localStorage.setItem(key,JSON.stringify({unlocked,best,legacyBest,ovalBest,park,layout:3}))}catch{}
  }
  function load(){
    let value
    try{value=JSON.parse(localStorage.getItem(key))}catch{}
    unlocked=value?.unlocked===true
    legacyBest=(value?.layout>=2?value.legacyBest:value?.best)||0
    ovalBest=(value?.layout===2?value.best:value?.ovalBest)||0
    best=value?.layout===3&&Number.isFinite(value?.best)&&value.best>0?value.best:0
    park={x:home[0],z:home[1],yaw:0}
    const p=value?.park
    if(unlocked&&p&&[p.x,p.z,p.yaw].every(Number.isFinite)&&p.x>657&&p.x<1674&&p.z>1646&&p.z<2835&&terrain(p.x,p.z)>.4)park=p
    guard(park)
    opening=Number(unlocked)
  }
  function contact(p){
    guard(p)
    const dx=p.x-home[0],dz=p.z-home[1]
    if(abs(dx)>2.1||abs(dz)>3.8)return
    if(abs(dx)<1.86&&dz> -3.4&&dz<3.4){
      if(!unlocked||opening<.86){
        if(1.86-abs(dx)<3.4-abs(dz))p.x=home[0]+Math.sign(dx||1)*1.86
        else p.z=home[1]+Math.sign(dz||1)*3.4
      }else if(dz< -2.85)p.z=home[1]+(dz< -3.1?-3.4:-2.85)
      else if(abs(dx)>1.24)p.x=home[0]+Math.sign(dx)*(abs(dx)>1.56?1.86:1.24)
    }
  }
  function chassis(yaw){
    return {rearSpin:0,mud:0,spinSlip:0,roost:0,yaw,course:yaw,roadPitch:0,weight:0,crouch:0,speed:0,steer:0,vy:0,air:0,pitch:0,lean:0,spin:0,spring:0,compression:0,load:0,slip:0,brakeTime:0}
  }
  const wrap=a=>atan2(sin(a),cos(a))
  // The wheelbase bridges small ruts. Limit height changes at walls and cliffs.
  function axle(p,yaw,sample,center){
    const x=axleOffset*sin(yaw),z=axleOffset*cos(yaw)
    const wheel=d=>{
      const y=sample(p.x+d*x,p.z+d*z).floor
      return Number.isFinite(y)&&abs(y-center)<.68?y:center
    }
    const a=wheel(1),b=wheel(-1)
    return {floor:max(center-.07,(a+b)*.5),pitch:atan2(b-a,2*axleOffset)}
  }
  function drive(s,p,dx,dz,dt,sample,collide,brake){
    if(!(dt>0)||!Number.isFinite(dt))return
    const throttle=clamp((hypot(dx,dz)-.055)/.945),n=max(1,Math.ceil(dt*120)),h=dt/n
    if(brake)s.brakeTime=.46
    let ground=sample(p.x,p.z),contact=axle(p,s.yaw,sample,ground.floor)
    const ease=k=>1-Math.exp(-h*k)
    for(let i=0;i<n;i++){
      const braking=s.brakeTime>0
      s.brakeTime=max(0,s.brakeTime-h)
      const angle=wrap(atan2(dx,dz)-s.yaw),flying=s.air>.006
      // Keep the chosen side when the stick crosses the +/- pi seam.
      const error=abs(angle)>2.94&&abs(s.steer)>.2?Math.sign(s.steer)*abs(angle):angle
      const turn=throttle?clamp(error*1.95,-1,1):0
      const ax=axleOffset*sin(s.yaw),az=axleOffset*cos(s.yaw)
      const frontMud=flying?0:mudAt(p.x+ax,p.z+az)
      const rearMud=flying?0:mudAt(p.x-ax,p.z-az)
      s.mud=rearMud
      const grip=(ground.waterDepth>.05?.64:ground.material==='silt'?.75:1)*(1-.29*frontMud)
      s.steer+=(turn-s.steer)*ease(throttle?10:17)
      const yawLimit=min(3.3,25/max(1,s.speed),.48+s.speed*1.36)
      const rate=s.steer*yawLimit*(flying?.14:grip)
      s.yaw+=rate*h
      // Roll through tight turns rather than stopping to pivot on the spot.
      const want=braking?0:throttle*17*(1-.87*smooth((abs(error)-.36)/1.76))
      const old=s.speed
      const spinTarget=braking?-old*.63:clamp(want-old,0,9)
      s.spinSlip+=(rearMud*spinTarget-s.spinSlip)*ease(13)
      s.roost=rearMud*clamp((old+abs(s.spinSlip)*1.5)/13+abs(s.slip)*.65)
      if(!flying){
        // Front tyre leads, rear follows. Reduced traction under hard braking.
        const lag=wrap(s.yaw-s.course)
        const traction=(braking?6:11)*grip*(1-.47*rearMud)+22*(1-smooth(s.speed/9))
        s.course+=lag*ease(traction)
        s.slip=wrap(s.yaw-s.course)
        const accel=want>old?10.6:braking?19:throttle?9+5*smooth(abs(error)/2):4.4+.16*old
        const driveGrip=grip*(1-rearMud*(braking?.31:.24))
        const loss=rearMud*(.24*old+.65*smooth(old/3))+abs(s.slip)*4+(ground.waterDepth>.05?5:0)
        s.speed=clamp(old+clamp(want-old,-accel*h*driveGrip,accel*h*driveGrip)
          +h*(sin(contact.pitch)*9.81-loss),0,19)
        if((!throttle||braking)&&old<.18)s.speed=0
      }
      const x=p.x,z=p.z,y=p.y,step=s.speed*h
      const vx=sin(s.course)*step,vz=cos(s.course)*step
      p.x+=vx;p.z+=vz
      collide()
      const f=sample(p.x,p.z),rise=f.floor-ground.floor
      const mx=p.x-x,mz=p.z-z,travel=hypot(mx,mz)
      if(!Number.isFinite(f.floor)||f.waterDepth>.31||rise>step*.98+.018||rise< -step*1.35-.055||travel>step+.004){
        p.x=x;p.z=z;s.speed=0
      }else{
        // Preserve the tangential component of a glancing contact.
        if(hypot(mx-vx,mz-vz)>.0001){
          if(travel>.0001&&mx*vx+mz*vz>0){
            s.speed=min(s.speed,travel/h)
            s.course=atan2(mx,mz)
          }else{s.speed=0;p.x=x;p.z=z}
        }
        if(p.x!==x||p.z!==z)ground=f
      }
      const previous=contact.floor
      contact=axle(p,s.yaw,sample,ground.floor)
      const slopeSpeed=clamp((contact.floor-previous)/h,-9,8)
      const free=y+s.vy*h-11*h*h
      s.vy-=22*h
      if(free<=contact.floor+.002){
        if(flying)s.spring+=clamp((slopeSpeed-s.vy)*.23,0,2.7)
        s.vy=slopeSpeed;s.air=0;p.y=contact.floor
      }else{p.y=free;s.air=free-contact.floor}
      s.load+=(clamp((old-s.speed)/h,-10,17)*.004-s.load)*ease(9)
      const attitude=s.air>.006?-atan2(s.vy,max(s.speed,3)):contact.pitch+s.load
      s.pitch+=(attitude-s.pitch)*ease(s.air>.006?3.5:16)
      s.spring+=(-175*s.compression-18*s.spring)*h
      s.compression=clamp(s.compression+s.spring*h,-.04,.115)
      s.lean+=(-.56*Math.tanh(rate*s.speed/17)-s.lean)*ease(flying?2:8)
      s.roadPitch=s.air>.006?s.pitch:contact.pitch
      // The rider braces under braking and absorbs impacts after the frame.
      s.weight+=(clamp(-s.load*1.65,-.08,.09)-s.weight)*ease(6)
      s.crouch+=(clamp(s.compression*.65+s.air*.09,0,.085)-s.crouch)*ease(12)
      s.spin+=s.speed*h/radius;s.rearSpin+=max(0,s.speed+s.spinSlip)*h/radius
    }
  }
  const steering=s=>s.steer*(.42-.26*smooth(s.speed/16))
  // Work in the suspended frame. Knopik has single-piece limbs, so align the
  // paw centres with the moving grips and boots with the fixed foot pegs.
  function seat(T,actor,frame,offset){
    const {body,head,tail,arms,legs,eyes,ears}=actor
    const target=new T.Vector3(),axis=new T.Vector3(),inverse=new T.Quaternion()
    function reach(limb,x,y,z){
      axis.set(x,y,z)
      const length=abs(y),distance=Math.sqrt(max(0,target.lengthSq()-x*x-z*z))
      limb.scale.set(1,clamp(distance/length,.85,1.23),1)
      axis.y*=limb.scale.y
      limb.quaternion.setFromUnitVectors(axis.normalize(),target.normalize())
    }
    return (s,time)=>{
      if(!s){
        frame.position.set(0,.79,0);frame.rotation.set(0,0,0);offset.position.set(0,-.79,0)
        for(const limb of [...arms,...legs]){limb.rotation.set(0,0,0);limb.scale.setScalar(1)}
        return
      }
      frame.position.set(0,-s.compression,0);frame.rotation.set(s.pitch,0,s.lean)
      offset.position.set(0,0,0)
      const steer=steering(s),tuck=.13+.082*s.speed/17+s.weight+s.crouch
      body.rotation.set(tuck,steer*.94,-s.lean*.12)
      body.position.set(0,.859*size+.215-s.crouch*.24,-.046+.2*sin(tuck))
      head.position.set(0,.616-s.crouch*.55,.035)
      head.rotation.set(-tuck*.77-s.pitch*.42,steer*.68,-s.lean*.41)
      tail.rotation.set(.28,.65+.12*sin(time*4),s.lean*.4)
      inverse.copy(body.quaternion).invert()
      for(let i=0;i<2;i++){
        const side=i?1:-1,arm=arms[i],leg=legs[i]
        arm.position.set(side*.28,.21,0)
        target.set(side*.297*cos(steer)-.05*sin(steer),1.049,.335-.05*cos(steer)-side*.297*sin(steer))
          .multiplyScalar(size).sub(body.position).applyQuaternion(inverse).sub(arm.position)
        reach(arm,side*.049,-.329,.014)
        leg.position.set(side*.147,.859*size+.04,-.061)
        target.set(side*.202*size,.567*size,.033*size).sub(leg.position)
        reach(leg,0,-.336,.035)
        eyes[i].scale.y=max(.07,min(1,abs(time%3.8-3)*13))
        ears[i].rotation.x=-s.speed*.009+.04*sin(time*9+i)
      }
    }
  }
  function lap(p,dt,toast){
    const {a,d}=field(p.x,p.z)
    if(!reserved(p.x,p.z)||abs(d)>6.35){
      if(race?.next)toast('Съезд с трассы · вернись к старту')
      race=null
      return
    }
    if(!race){race={last:a,time:0,next:0,back:0};return}
    const r=race,delta=atan2(sin(a-r.last),cos(a-r.last)),gate=r.next*tau/8
    const gap=atan2(sin(gate-r.last),cos(gate-r.last))
    r.last=a
    r.back=clamp(r.back-delta,0,.32)
    if(r.next)r.time+=dt
    if(delta>0&&gap>=-1e-8&&gap<=delta+1e-8){
      // Split this frame at the line so consecutive laps share no time.
      const remainder=dt*clamp(1-gap/delta)
      if(r.next===8){
        const time=r.time-remainder,record=!best||time<best
        if(record){best=time;save()}
        toast((record?'Рекорд':'Круг')+' · '+time.toFixed(2)+' с')
        r.next=0
      }
      if(!r.next)r.time=remainder
      r.next++
    }
  }
  // World-space clods keep their launch velocity when the rider turns.
  // Recycle both particles and tyre prints, including on long sessions.
  let spray
  function mudEffects(T,scene,cube,height){
    const mesh=new T.InstancedMesh(cube,new T.MeshStandardMaterial({roughness:.43}),156)
    mesh.frustumCulled=false;mesh.visible=false;mesh.receiveShadow=true
    scene.add(mesh)
    const obj=new T.Object3D(),color=new T.Color(),clods=[],tracks=[]
    let cursor=0,print=0,budget=0,last=null
    function stamp(x,y,z,w,h,d,yaw,pitch,tint){
      obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,0,'YXZ')
      obj.scale.set(w,h,d);obj.updateMatrix()
      mesh.setColorAt(mesh.count,color.setHex(tint))
      mesh.setMatrixAt(mesh.count++,obj.matrix)
    }
    return (p,s,dt)=>{
      if(!s){mesh.visible=false;clods.length=tracks.length=budget=cursor=print=0;last=null;return}
      if(!clods.length&&!tracks.length&&s.roost<=.018)return
      if(s.roost>.018){
        const a=sin(s.yaw),b=cos(s.yaw),x=p.x-a*axleOffset,z=p.z-b*axleOffset,y=height(x,z)
        budget+=dt*76*s.roost
        const rand=Math.random
        while(budget>=1){
          budget--
          const back=1+rand()*4+s.spinSlip*.26,side=(rand()-.5)*3+s.slip*4
          clods[cursor]={x,y:y+.086,z,dx:-a*back+b*side,dz:-b*back-a*side,dy:1+rand()*4*s.roost,
            size:.035+rand()*.082,age:0,tint:rand()<.6?0x502d20:0x815033}
          cursor=(cursor+1)%36
        }
        if(!last||hypot(x-last.x,z-last.z)>.19){
          last=tracks[print]={x,y,z,age:0,yaw:s.course,pitch:s.roadPitch,width:.13+.12*s.roost+.12*abs(s.slip)}
          print=(print+1)%120
        }
      }else last=null
      mesh.count=0
      for(const t of tracks){
        t.age+=dt
        if(t.age<8)stamp(t.x,t.y+.012,t.z,t.width*min(1,(8-t.age)/3),.028,.32,t.yaw,t.pitch,0x522f20)
      }
      for(const c of clods){
        if(c.age>.8)continue
        c.age+=dt;c.x+=dt*c.dx;c.z+=dt*c.dz;c.dy-=14*dt;c.y+=dt*c.dy
        if(c.y<=height(c.x,c.z)){c.age=1;continue}
        stamp(c.x,c.y,c.z,c.size,c.size*.8,c.size*1.35,c.age*12,c.age*9,c.tint)
      }
      if(!mesh.count&&s.roost<=.018)clods.length=tracks.length=cursor=print=0
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }
  function build(T,scene,height){
    const dark=0x232033,steel=0x9295a2,white=0xffeed2,red=0xef4424,gold=0xffb521,rust=0x984025
    const cube=new T.BoxGeometry(),mat=new T.MeshStandardMaterial({roughness:.72})
    function group(parent,x=0,y=0,z=0){
      const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
    }
    function batch(parent){
      const list=[]
      parent.box=(color,x,y,z,w,h,d,pitch=0,yaw=0,roll=0)=>list.push({color,x,y,z,w,h,d,pitch,yaw,roll})
      return ()=>{
        const mesh=new T.InstancedMesh(cube,mat,list.length),o=new T.Object3D()
        list.forEach(({color,x,y,z,w,h,d,pitch,yaw,roll},i)=>{
          o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(pitch,yaw,roll,'YXZ');o.updateMatrix()
          mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,new T.Color(color))
        })
        mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);delete parent.box
      }
    }
    world=group(scene,X,0,Z)
    const finish=batch(world),b=world.box
    // Direction chevrons face the approaching rider on the outside of each bend.
    for(const a of [1.1,1.58,2.1,4.24,4.72,5.25]){
      const [x,z]=path(a,6.45),y=height(x,z),yaw=tangent(a)-PI/2
      for(const u of [-.78,.78])b(steel,x-X+cos(yaw)*u,y+.26,z-Z-sin(yaw)*u,.085,1.18,.085)
      b(dark,x-X,y+1,z-Z,2.25,.84,.13,0,yaw)
      for(const i of [-1,0,1])for(const side of [-1,1]){
        const u=.68*i
        b(gold,x-X+cos(yaw)*u,y+1+side*.155,z-Z-sin(yaw)*u,.47,.136,.16,0,yaw,-side*.75)
      }
    }
    // A single floating pair of gate lights, moved only to the current target.
    beacon=group(world)
    const lights=batch(beacon)
    for(const side of [-1,1])for(const tilt of [-1,1])
      beacon.box(0x43ffad,side*5.35+tilt*.145,0,0,.43,.14,.21,0,0,tilt*.74)
    lights()
    beacon.children[0].material=new T.MeshBasicMaterial()
    beacon.children[0].castShadow=false
    beacon.visible=false
    beacon.gates=[]
    for(let i=0;i<8;i++){
      const a=i*tau/8,[x,z]=path(a),angle=tangent(a),y=height(x,z)
      let top=y
      for(const side of [-1,1]){
        const u=x-X+side*cos(angle)*5.35,v=z-Z-side*sin(angle)*5.35,h=height(X+u,Z+v)
        top=max(top,h)
        b(dark,u,h+1.1,v,.16,2.7,.16)
        for(let j=0;j<4;j++)b(j%2?white:red,u,h+.38+j*.43,v,.175,.24,.175)
        b(gold,u,h+2.32,v,.5,.38,.09,0,angle)
        if(!i)b(dark,u,y+1.5,v,.2,3.8,.2)
      }
      beacon.gates.push({x:x-X,z:z-Z,angle,y:top+(i?2.95:4.15)})
      if(!i){
        for(const side of [-1,1]){
          b(gold,0,y+3.26+side*.37,rz,.26,.09,11)
          b(red,0,y+2.55,rz+side*5.35,.37,.69,.38)
        }
        b(dark,0,y+2.66,rz,.26,.43,1.82)
        for(let l=-1;l<=1;l++)b(0x52ee9b,0,y+2.66,rz+l*.54,.32,.26,.31)
      }
      if(!i)for(let j=0;j<34;j++)for(let r=0;r<2;r++)b((j+r)%2?dark:white,x-X,y+3.1+.31*r,z-Z+(j-16.5)*.32,.19,.32,.32)
    }
    // Low segmented kerbs follow both the grade and the turn, leaving the yard open.
    for(const center of [PI/2,3*PI/2])for(const side of [-1,1]){
      const count=side>0?36:26
      for(let i=0;i<count;i++){
        const a=center-.69+1.38*i/count
        const [x,z]=path(a,side*4.85),[u,v]=path(a+1.38/count,side*4.85)
        const y=height(x,z),h=height(u,v),length=hypot(u-x,v-z)
        b(i%2?white:red,(u+x)/2-X,(y+h)/2+.06,(z+v)/2-Z,.38,.22,hypot(length,h-y),atan2(y-h,length),atan2(u-x,v-z))
      }
    }
    // Hazard pennants on the approach to each jump.
    for(const a of [.18,PI-.39,PI+.13])for(const side of [-1,1]){
      const [x,z]=path(a,side*5.28),y=height(x,z),angle=tangent(a)
      b(dark,x-X,y+.84,z-Z,.085,1.95,.085)
      for(let j=0;j<4;j++){
        const offset=side*(.43-j*.075)
        b(j%2?dark:gold,x-X+offset*cos(angle),y+1.76-j*.15,z-Z-offset*sin(angle),abs(offset)*2,.155,.07,0,angle)
      }
    }
    // Bolt both striped beams to the same posts, following the bank and crests.
    if(!rails.length)layRails(height)
    for(const [i,{x,z,dx,dz,len2}] of rails.entries()){
      const y=height(x,z),dy=height(x+dx,z+dz)-y
      const yaw=atan2(-dz,dx),roll=atan2(dy,Math.sqrt(len2))
      const u=x-X+dx/2,v=z-Z+dz/2,w=hypot(dx,dy,dz)+.065
      b(dark,x-X,y+.45,z-Z,.18,1.32,.18)
      b(steel,u,y+dy/2+.39,v,w,.24,.18,0,yaw,roll)
      b(i%2?white:red,u,y+dy/2+.86,v,w,.32,.22,0,yaw,roll)
    }
    // Container with recessed ribs, rusty corners, locking bars and salvage inside.
    const shed=group(world,home[0]-X,52,home[1]-Z),seal=batch(shed),box=shed.box
    box(0x513744,0,.026,0,3.16,.09,6.2)
    box(0xbd7115,0,1.27,-3,3.16,2.54,.12)
    roof=group(shed,0,2.58);const cover=batch(roof)
    roof.box(gold,0,0,0,3.26,.12,6.29)
    for(let j=0;j<15;j++)roof.box(j===4||j===11?rust:0xd89014,0,.075,j*.408-2.85,3,.04,.16)
    cover()
    door=[]
    for(const side of [-1,1]){
      box(0xcb8412,side*1.52,1.27,0,.12,2.54,6.14)
      for(let j=0;j<18;j++){
        const z=j*.33-2.8
        box(gold,side*1.59,1.3,z,.07,2.32,.18)
        if(j%3===0)box(rust,side*1.64,.18,z,.02,.1+j*.018,.14)
      }
      for(const z of [-3,3])box(rust,side*1.53,1.28,z,.19,2.64,.19)
      const leaf=group(shed,side*1.54,0,3.08),close=batch(leaf)
      door.push({leaf,side})
      leaf.box(gold,-side*.77,1.28,0,1.52,2.54,.11)
      for(let j=0;j<2;j++){
        const x=-side*(.29+j*.94)
        leaf.box(steel,x,1.27,.09,.07,2.39,.07)
        leaf.box(dark,x,.85,.14,.21,.1,.09)
      }
      for(let j=0;j<5;j++)leaf.box(dark,-side*(.16+j*.3),2.27,.065,.15,.3,.04,0,0,-.5)
      leaf.box(rust,-side*.76,.14,.072,1.48,.15,.035)
      leaf.box(white,-side*.76,1.42,.07,.61,.5,.04)
      leaf.box(red,-side*.76,1.42,.095,.34,.34,.025,0,0,.78)
      close()
    }
    for(let i=0;i<3;i++)box(0x825232,i-.97,.34,-2,.87,.68,.91)
    seal();finish()
    // Compact electric dirt bike. Local +Z points towards the fork.
    const orange=0xff7110,edge=0xffa331,carbon=0x141521,rubber=0x101018,graphite=0x303240
    rig=group(scene);rig.scale.setScalar(size);body=group(rig)
    const weld=batch(body),part=body.box
    function beam(box,color,x,y,z,Y,Z,w,h=w){
      box(color,x,(y+Y)/2,(z+Z)/2,w,h,hypot(Y-y,Z-z),atan2(y-Y,Z-z))
    }
    const bar=(...args)=>beam(part,...args)
    wheels=[]
    for(const side of [-1,1]){
      const pivot=group(rig,0,.315,side*.62)
      if(side>0)front=pivot
      const wheel=group(pivot),join=batch(wheel),rim=wheel.box
      wheels.push(wheel)
      for(let i=0;i<32;i++){
        const a=i*tau/32,c=cos(a),s=sin(a),offset=i%2?1:-1
        rim(rubber,0,.276*c,.276*s,.105,.058,.061,a)
        rim(graphite,offset*.026,.306*c,.306*s,.088,.018,.036,a)
        rim(orange,0,.242*c,.242*s,.085,.023,.052,a)
        rim(edge,0,.231*c,.231*s,.087,.006,.048,a)
        beam(rim,graphite,.019*offset,.04*cos(a+.42*offset),.04*sin(a+.42*offset),.23*c,.23*s,.008)
        rim(steel,.055,.094*c,.094*s,.01,.02,.02,a)
        if(i%4===0)rim(steel,.055,.057*c,.057*s,.012,.08,.014,a)
        if(side<0)rim(carbon,-.06,.08*c,.08*s,.015,.048,.019,a)
      }
      rim(carbon,0,0,0,.16,.084,.084);rim(steel,0,0,0,.217,.032,.032);join()
      const x=.091*side
      bar(carbon,x,.315,-.62,.419,-.195,.044,.058)
      bar(graphite,x,.315,-.62,.542,-.236,.031)
      bar(orange,x,.43,-.19,.659,-.12,.032)
      bar(orange,x,.41,-.19,.828,.315,.046,.054)
      bar(orange,x,.665,-.11,.884,.308,.038)
      bar(orange,x,.41,-.19,.26,-.134,.034)
      bar(orange,x,.26,-.134,.26,-.02,.034)
      bar(graphite,x,.67,-.11,.817,.22,.025)
      for(let i=0;i<4;i++)part(carbon,x*1.28,.512+i*.029,-.042+i*.035,.009,.012,.032,-.69)
      // A stepped saddle, thin contrasting piping and upswept tail.
      bar(carbon,x,.425,-.19,.749,-.263,.032)
      bar(graphite,x,.625,-.26,.842,-.618,.032,.044)
      bar(orange,x*1.24,.709,-.25,.875,-.633,.01,.012)
      bar(orange,x*1.24,.709,-.25,.845,.154,.01,.012)
      part(steel,side*.125,.421,-.19,.025,.032,.032)
      bar(steel,side*.145,.41,-.19,.55,.033,.036)
      part(carbon,side*.194,.55,.033,.14,.034,.095)
    }
    bar(orange,-.097,.405,-.448,.43,-.698,.018,.027)
    for(const h of [-.08,.08])bar(graphite,-.077,.315+h,-.62,.41+h*.6,-.19,.014)
    bar(orange,0,.795,.349,.929,.296,.203,.058)
    bar(carbon,0,.358,-.083,.643,.18,.157,.234)
    bar(graphite,0,.39,-.134,.658,.095,.16,.105)
    part(carbon,0,.39,-.091,.161,.215,.146)
    for(let i=0;i<6;i++)part(steel,0,.578+i*.015,.241-i*.014,.17,.011,.078,-.76)
    bar(steel,0,.452,-.197,.707,.015,.062)
    for(let i=0;i<8;i++)part(orange,0,.503+i*.023,-.155+i*.019,.08,.013,.087,-.69)
    bar(carbon,0,.717,-.14,.795,.195,.17,.061)
    bar(carbon,0,.75,-.25,.872,.166,.22,.106)
    bar(carbon,0,.75,-.26,.877,-.599,.219,.098)
    bar(graphite,0,.802,-.252,.92,.16,.205,.032)
    bar(graphite,0,.802,-.252,.915,-.602,.191,.03)
    bar(carbon,0,.886,-.55,.936,-.737,.17,.032)
    part(red,0,.89,-.676,.098,.029,.045,.24)
    weld()
    fork=group(body,0,.85,.335)
    const finishFork=batch(fork),f=fork.box
    for(const side of [-1,1]){
      const x=.092*side
      beam(f,carbon,x,.135,-.065,-.346,.184,.045)
      beam(f,orange,x,-.296,.157,-.535,.285,.038)
      beam(f,steel,x,-.428,.226,-.535,.285,.042)
      f(carbon,side*.142,.165,-.02,.21,.03,.034,0,.22*side,.36*side)
      f(rubber,side*.297,.199,-.05,.157,.046,.052)
      f(steel,side*.279,.182,.014,.118,.012,.017,0,.25*side)
    }
    f(carbon,0,.116,0,.26,.048,.057)
    f(carbon,0,.029,.072,.15,.207,.045,-.44)
    f(graphite,0,.019,.098,.12,.099,.025,-.44)
    f(white,0,.016,.115,.084,.029,.012,-.44)
    beam(f,carbon,0,-.038,.052,-.015,.263,.165,.035)
    beam(f,carbon,0,-.015,.263,-.05,.449,.143,.024)
    finishFork()
    stand=group(body)
    const finishStand=batch(stand)
    beam(stand.box,carbon,-.18,.295,-.121,-.015,-.17,.022)
    stand.box(carbon,-.18,-.015,-.17,.056,.015,.069)
    finishStand()
    body.rotation.z=.085
    rig.position.set(park.x,height(park.x,park.z),park.z)
    rig.rotation.y=park.yaw
    spray=mudEffects(T,scene,cube,height)
    fx=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xeac498,transparent:true,opacity:.58}),18)
    fx.frustumCulled=false;fx.visible=false;scene.add(fx)
    const mote=new T.Object3D()
    return (p,s)=>{
      rig.position.copy(p);rig.rotation.y=s.yaw
      body.rotation.set(s.pitch,0,s.lean);body.position.y=-s.compression/size
      for(const [j,w] of wheels.entries()){
        w.rotation.x=j?s.spin:s.rearSpin
        const z=j?.62:-.62
        w.parent.rotation.set(0,0,s.lean)
        const steer=j?steering(s):0
        w.parent.position.set(-.315*sin(s.lean)+.285*sin(steer),.315*cos(s.lean)-z*sin(s.roadPitch),
          z*cos(s.pitch)+.315*sin(s.pitch)+.285*(cos(steer)-1))
      }
      fork.rotation.y=front.rotation.y=steering(s)
      stand.visible=false
      fx.visible=s.mud<.15&&s.speed>5&&s.air<.03
      if(!fx.visible)return
      for(let i=0;i<18;i++){
        const t=(clock*2.7+i/18)%1,l=.7+s.speed*t*.16,r=sin(i*132)*t*.55
        mote.position.set(p.x-sin(s.yaw)*l+r,p.y+.13+t*(.4+abs(cos(i))*.44),p.z-cos(s.yaw)*l-r)
        mote.scale.setScalar((1-t)*.125);mote.rotation.set(i,clock+i,t);mote.updateMatrix()
        fx.setMatrixAt(i,mote.matrix)
      }
      fx.instanceMatrix.needsUpdate=true
    }
  }
  let pose,rider,sound,allowed,notify,lastDust=0
  function mountAudio(){
    try{startMotor()}catch{motor=null}
  }
  function startMotor(){
    if(document.hidden)return
    const ctx=sound.unlock()
    if(!ctx?.createOscillator)return
    const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),osc=ctx.createOscillator()
    osc.type='sawtooth';osc.frequency.value=38;filter.frequency.value=230;gain.gain.value=0
    osc.connect(filter);filter.connect(gain);gain.connect(KordaMix.channel(ctx,Campaign.master(ctx),'sfx'))
    osc.start()
    motor=(speed,stop=false)=>{
      const now=ctx.currentTime
      osc.frequency.setTargetAtTime(38+speed*3.9+sin(clock*26)*1.6,now,.065)
      gain.gain.setTargetAtTime(stop?0:.055+.003*speed,now,.035)
      if(stop){osc.stop(now+.16);osc.onended=()=>gain.disconnect()}
    }
  }
  function stop(){
    if(!riding)return
    KordaScore.setBikeMusic(false)
    music.hidden=true
    riding=false;race=null;motor?.(0,true);motor=null
    document.body.classList.remove('pitRiding')
    rider.bikePose(null)
    fx.visible=false;spray(null,null,0)
    rig.position.set(park.x,terrain(park.x,park.z),park.z)
    rig.rotation.y=park.yaw;body.rotation.set(0,0,.085);body.position.y=0
    stand.visible=true;fork.rotation.y=0
    for(const wheel of wheels){wheel.parent.position.set(0,.315,wheel===wheels[0]?-.62:.62);wheel.parent.rotation.set(0,0,0)}
    action.hidden=hud.hidden=true
    save()
  }
  function act(){
    if(action.hidden||!allowed())return false
    const p=rider.p
    if(!unlocked){
      unlocked=true;save();action.hidden=true;sound.play('action4',p,.5,.68)
      notify('В контейнере — питбайк. Подойди к седлу.')
    }else if(riding){
      if(state.air>.04||state.speed>1.3){notify('Остановись, чтобы спешиться');return true}
      stop();rider.stepOff(park.yaw)
    }else if(hypot(p.x-park.x,p.z-park.z)>2.25){
      park={x:home[0],z:home[1],yaw:0}
      rig.position.set(park.x,52,park.z);rig.rotation.y=0;save()
      notify('Питбайк вернулся в контейнер')
    }else{
      rider.cancel();riding=true;stand.visible=false;state=chassis(park.yaw)
      p.copy(rig.position);p.y=terrain(p.x,p.z)
      document.body.classList.add('pitRiding')
      mountAudio()
      notify('Управление · джойстик или WASD · тормоз · свайп вверх или пробел')
    }
    return true
  }
  function init(T,scene,height,audio,canUse,toast,weather=()=>0){
    rain=weather
    terrain=height;sound=audio;allowed=canUse;notify=toast
    load();pose=build(T,scene,height)
    const root=document.getElementById('southBeachHud')
    action=document.createElement('button');action.id='pitAction';action.type='button'
    hud=document.createElement('output');hud.id='pitSpeed'
    const controls=document.createElement('div')
    controls.id='pitControls'
    music=document.createElement('button');music.id='pitMusic';music.type='button'
    music.hidden=action.hidden=hud.hidden=true
    controls.append(action,music);root.append(controls,hud)
    TouchPlay.button(music,()=>{
      if(!riding||music.hidden||!allowed())return
      sound.unlock()
      if(!KordaScore.setBikeMusic(!KordaScore.bikeMusic))notify('Проверь настройки звука и музыки')
    })
    TouchPlay.button(action,act)
    addEventListener('keydown',e=>{
      if(e.code==='KeyE'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&act()){
        e.preventDefault();e.stopImmediatePropagation()
      }
    },true)
    addEventListener('visibilitychange',()=>{if(document.hidden){motor?.(0,true);motor=null}})
  }
  function draw(hero,live,dt){
    if(!action)return
    const moisture=clamp(rain()||0)
    wetness+=(moisture-wetness)*(1-Math.exp(-dt/(moisture>wetness?5:42)))
    const p=hero.p
    if(riding&&(rider!==hero||!live&&hypot(p.x-rig.position.x,p.z-rig.position.z)>2))stop()
    rider=hero
    const dx=p.x-home[0],dz=p.z-home[1],inYard=abs(dx)<4&&abs(dz)<6
    world.visible=hypot(p.x-X,p.z-Z)<210
    beacon.visible=riding&&reserved(p.x,p.z)
    if(beacon.visible){
      const gate=beacon.gates[(race?.next||0)%8]
      beacon.position.set(gate.x,gate.y+.14*sin(clock*5),gate.z)
      beacon.rotation.y=gate.angle
    }
    rig.visible=riding||hypot(p.x-park.x,p.z-park.z)<120
    if(unlocked)opening=min(1,opening+dt*1.55)
    for(const {leaf,side} of door)leaf.rotation.y=side*smooth(opening)*1.77
    roof.visible=!(unlocked&&inYard)
    const near=unlocked&&opening>.86&&hypot(p.x-park.x,p.z-park.z)<2.25&&abs(p.y-rig.position.y)<2.4
    const atDoor=abs(dx)<2.25&&dz>=3&&dz<5.55
    const recall=atDoor&&unlocked&&hypot(park.x-home[0],park.z-home[1])>6
    action.hidden=!live||!allowed()||!(riding||near||atDoor&&!unlocked||recall)
    hud.hidden=!live||!riding
    music.hidden=hud.hidden||action.hidden
    if(!music.hidden){
      const on=KordaScore.bikeMusic
      if(music.getAttribute('aria-pressed')!==String(on)){
        music.setAttribute('aria-pressed',String(on))
        music.textContent=on?'Выключить музыку':'Включить музыку'
      }
    }
    if(!action.hidden){
      const text=(riding?'Слезть':near?'Сесть на питбайк':recall?'Вернуть питбайк':'Открыть контейнер')+(matchMedia('(pointer:coarse)').matches?'':' · E')
      if(text!==buttonText)action.textContent=buttonText=text
    }
    if(!hud.hidden){
      const info=race?.back>.16?' · Развернись':race?.next?' · '+race.time.toFixed(1)+' с · '+race.next+'/8':reserved(p.x,p.z)?' · Старт →':''
      const text=Math.round(state.speed*3.6)+' км/ч'+info+(best&&info?' · ★ '+best.toFixed(2):'')
      if(text!==hud.textContent)hud.textContent=text
    }
  }
  function step(p,dx,dz,dt,sample,collide,brake){
    if(hypot(p.x-rig.position.x,p.z-rig.position.z)>3){stop();return}
    clock+=dt
    drive(state,p,dx,dz,dt,sample,collide,brake)
    if(!state.air)park={x:p.x,z:p.z,yaw:state.yaw}
    spray(p,state,dt);pose(p,state);rider.bikePose(state);lap(p,dt,notify)
    if(!motor&&!document.hidden)mountAudio()
    motor?.(state.speed)
    if(clock-lastDust>.4){lastDust=clock;FieldStealth.noise(p,12+state.speed,'engine')}
  }
  return {init,draw,step,seat,stop,contact,reserved,grade,path,label,home,drive,chassis,
    get riding(){return riding},get speed(){return state?.speed||0},get airborne(){return riding&&state.air>.04},
    checkpoint(){if(riding)save()},mute(){motor?.(0,true);motor=null}}
})()
