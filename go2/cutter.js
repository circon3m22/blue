// Bearings in the x,z plane, positive to starboard. Distances in metres.
const Passage=(()=>{
  const {sin,cos,hypot,atan2,exp,abs,min,max}=Math
  const clamp=x=>max(-1,min(1,x))
  const wrap=x=>atan2(sin(x),cos(x))
  const channel=[[1494,2304],[1557,2330],[1550,2401],[1506,2479],[1440,2553]]
  const distance=(p,[x,z])=>hypot(x-p.x,z-p.z)
  const bearing=(p,[x,z])=>atan2(z-p.z,x-p.x)
  function pilot(world,home){
    const [x,z]=world.moorings[home?1:0]
    const core=world.sites.core
    // Arrival is a shoreline, not a waypoint sequence. The cutter is tied
    // up at the rescue dock during the cut to the walking scene.
    const target=home?world.moorings[0]:[core[0],core[1]+7.9]
    const radius=home?17:35
    const p={x,z,target,radius,speed:0,turn:0,slip:0,roll:0,pitch:0,y:0,heave:0,
      heading:home?-1.77:.24,rudder:0,error:0}
    p.step=(dt,steer,gas,water,time)=>{
      if(distance(p,target)<=radius)return true
      const axis=v=>abs(v)<.075?0:Math.sign(v)*min(1,(abs(v)-.075)/.84)
      const throttle=axis(gas),helm=axis(steer)
      const pace=min(1,abs(p.speed)/16)
      p.rudder+=(helm-p.rudder)*(1-exp(-12*dt))
      // Outboard steering, reduced lock at speed. Neutral damps yaw but
      // never changes course towards the island or a navigation light.
      const lock=.93+.73*min(1,abs(p.speed)/4)-.64*pace
      p.turn+=(p.rudder*lock*(p.speed<-.6?-1:1)-p.turn)*(1-exp(-(helm?7:10)*dt))
      p.heading=wrap(p.heading+p.turn*dt)
      const c=cos(p.heading),s=sin(p.heading)
      const brake=p.speed*throttle<0
      const thrust=throttle*(brake?15:throttle<0?4.7:9.6)
      const drag=.14+.026*abs(p.speed)+.21*abs(p.turn)+(throttle?0:.24)
      p.speed+=(thrust-p.speed*drag)*dt
      p.slip=(p.slip-p.turn*p.speed*dt)*exp(-4.3*dt)
      const x=p.x+(p.speed*c-p.slip*s)*dt,z=p.z+(p.speed*s+p.slip*c)*dt
      const lead=p.speed>=0?2.95:-2.7
      const clear=(u,v)=>water(x+c*u-s*v,z+s*u+c*v)
      p.blocked=!clear(0,0)||!clear(lead,0)||!clear(.48*lead,1.12)||!clear(.48*lead,-1.12)
      if(!p.blocked){p.x=x;p.z=z}
      else {p.speed=0;p.slip=0}
      p.error=wrap(bearing(p,target)-p.heading)
      const probe=(u,v)=>world.swell(p.x+c*u-s*v,p.z+s*u+c*v,time)
      const bow=probe(2.35,0),stern=probe(-2.35,0),left=probe(0,-1.13),right=probe(0,1.13)
      const height=(bow+stern+left+right+2*probe(0,0))/6+.05+.13*pace
      p.heave+=(height-p.y)*76*dt
      p.heave*=exp(-10*dt)
      p.y+=p.heave*dt
      const trim=.065*pace+.004*thrust
      p.pitch+=(atan2(bow-stern,4.7)+trim-p.pitch)*(1-exp(-6*dt))
      p.roll+=(atan2(left-right,2.26)+p.turn*p.speed*.014-p.roll)*(1-exp(-5*dt))
      return distance(p,target)<=radius
    }
    return p
  }
  function surf(T,scene,world){
    const foam=new T.InstancedMesh(new T.OctahedronGeometry(1,0),
      new T.MeshBasicMaterial({color:0xd9f5fc,transparent:true,opacity:.76,depthWrite:false}),720)
    foam.frustumCulled=false;scene.add(foam)
    const dot=new T.Object3D(),trail=[]
    let last=-1
    return (time,p,wave,eye)=>{
      let n=0
      function draw(x,y,z,r,h,d,yaw){
        dot.position.set(x,y,z);dot.scale.set(r,h,d);dot.rotation.y=yaw
        dot.updateMatrix();foam.setMatrixAt(n++,dot.matrix)
      }
      const [a,b]=world.sites.core
      if(hypot(eye.x-a,eye.z-b)<120){
        world.teeth.forEach(([u,v,r],j)=>{
          const angle=atan2(v,u),c=cos(angle),s=sin(angle)
          const x=a+u+r*c,z=b+7.9+v+r*s
          const crest=wave(x,z,time)
          const lift=max(0,crest-wave(x,z,time-.18))
          const impact=max(0,min(1,.27+.49*crest+lift))
          for(let i=0;i<11;i++){
            const t=(time*.81+i*.353+j*.071)%1
            const width=sin(72*i+j)*r,drift=.22+t*(1.9+impact)
            const height=i<5?0:4*t*(1-t)*impact*(2.2+1.6*cos(i))
            const size=i<5?.45+.38*impact:(.06+.21*impact)*(1-t)
            draw(x+drift*c-width*s,crest+.17+height,z+drift*s+width*c,size,size*.46,size*1.83,-angle)
          }
        })
      }
      if(p&&time-last>.042&&abs(p.speed)>1){
        last=time;trail.push([time,p.x-2.55*cos(p.heading),p.z-2.55*sin(p.heading),p.heading,p.speed])
      }
      while(trail.length&&time-trail[0][0]>1.63)trail.shift()
      for(const [stamp,x,z,dir,speed] of trail){
        const age=time-stamp,c=cos(dir),s=sin(dir),r=min(1,abs(speed)/11)*(1-age/1.63)
        for(const side of [-1,1]){
          const offset=side*(1.35+age*2.7),u=x-offset*s,v=z+offset*c
          draw(u,wave(u,v,time)+.11+max(0,.27-age)*r,v,r*.87,r*.4,r*.51,-dir)
        }
      }
      if(p&&p.speed>2){
        const c=cos(p.heading),s=sin(p.heading),power=min(1,(p.speed-2)/12)
        for(const side of [-1,1])for(let i=0;i<24;i++){
          const t=(time*2.7+i*.618)%1
          const u=2.16-t*(2.5+.7*sin(i)),v=side*(1.04+t*power*(1.6+.32*sin(2*i)))
          const x=p.x+c*u-s*v,z=p.z+s*u+c*v,r=(.05+.095*(1-t))*power
          draw(x,wave(x,z,time)+.1+3.1*t*(1-t)*power,z,r*1.6,r,r,-p.heading)
        }
      }
      foam.visible=n>0;foam.count=n;foam.instanceMatrix.needsUpdate=true
    }
  }
  function launch(T,scene,world,bed,portLocal){
    const camera=new T.PerspectiveCamera(54,1,.12,1800)
    const hull=world.cutter,breakers=surf(T,scene,world)
    const dial=document.createElement('div')
    dial.id='helm';dial.hidden=true
    dial.innerHTML='<b></b><span></span><small></small>'
    document.body.append(dial)
    const [arrow,info,help]=dial.children
    const lever=document.createElement('div')
    lever.id='thrustLever';lever.hidden=true
    lever.innerHTML='<span>▲<br>ГАЗ</span><span>РЕВЕРС<br>▼</span>'
    document.body.append(lever)
    let throttle=null
    const resetLever=TouchPlay.stick(lever,()=>!!trip&&!document.hidden,e=>{
      const rect=lever.getBoundingClientRect()
      throttle=clamp((.5-(e.clientY-rect.top)/rect.height)*3.2)
      lever.dataset.gear=throttle>.08?'ahead':throttle<-.08?'astern':''
    },()=>{throttle=null;lever.dataset.gear=''})
    const water=(x,z)=>{
      if(x<900||x>2040||z<1990||z>3020||bed(x,z)>-.38)return false
      const [u,v]=portLocal(x,z)
      if(v>=-6&&v<=38&&abs(u)<=13)return false
      if(z>2560){
        const dx=x-world.sites.core[0],dz=z-world.sites.core[1]-7.9
        if(world.teeth.some(([a,b,r])=>hypot(a-dx,b-dz)<r+1.5)||hypot(dx+6,dz-16)<8)return false
      }
      return true
    }
    const marks=channel.map(([x,z])=>{
      const mark=new T.Group()
      const band=(y,r,h,color)=>{
        const m=new T.Mesh(new T.CylinderGeometry(r*.83,r,h,8),new T.MeshBasicMaterial({color}))
        m.position.y=y;mark.add(m);return m
      }
      band(.22,.74,.98,0xba4226);band(1,.17,1.3,0x263344);band(.57,.61,.23,0xffecc9)
      const lamp=band(1.81,.24,.46,0xffcf52)
      mark.position.set(x,0,z);scene.add(mark)
      return {mark,lamp}
    })
    let trip,done,camAngle=0,camHeight=0
    world.sail=(home,onDock)=>{
      if(trip)return
      world.beforeBoard()
      trip=pilot(world,home);trip.home=home;done=onDock
      camAngle=trip.heading;camHeight=0
      world.onBoard()
      document.body.classList.add('sailing')
      dial.hidden=false;lever.hidden=!TouchPlay.mobile
    }
    function stop(complete=false){
      if(!trip)return
      const home=complete?trip.home:!trip.home
      trip=null;dial.hidden=lever.hidden=true;resetLever();hull.userData.wheel.rotation.x=0
      document.body.classList.remove('sailing')
      world.disembark(home)
      if(complete)done()
    }
    function drive(dt,time,x,z,actor){
      const p=trip
      for(let rest=dt;rest>0;rest-=1/60){
        if(p.step(min(rest,1/60),x,throttle??-z,water,time-rest)){
          stop(true);return null
        }
      }
      hull.position.set(p.x,p.y,p.z)
      hull.rotation.set(p.roll,-p.heading,p.pitch,'YZX')
      hull.userData.wheel.rotation.x=p.rudder*.86
      actor.pilotPose(time,p.rudder,p.roll,p.pitch)
      actor.dog.position.set(-.23,.71,0).applyQuaternion(hull.quaternion).add(hull.position)
      actor.dog.quaternion.copy(hull.quaternion)
      actor.dog.rotateY(Math.PI/2)
      camAngle+=wrap(p.heading-camAngle)*(1-exp(-5.4*dt))
      camHeight+=(p.y-camHeight)*(1-exp(-2.6*dt))
      const c=cos(camAngle),s=sin(camAngle),back=9.18+abs(p.speed)*.106
      camera.fov=49+min(7,abs(p.speed)*.44)
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      camera.position.set(p.x-c*back,4.62+camHeight*.67,p.z-s*back)
      camera.lookAt(p.x+c*3.4-s*p.turn,1.07+camHeight*.46,p.z+s*3.4+c*p.turn)
      camera.updateMatrixWorld()
      arrow.style.transform='rotate('+wrap(bearing(p,p.target)-camAngle)+'rad)'
      info.textContent=(p.home?'Ракушки':'Пасть')+'  ·  '+Math.ceil(max(0,distance(p,p.target)-p.radius))+' м  ·  '+Math.round(abs(p.speed)*3.6)+' км/ч'
      help.textContent=p.blocked?'Мель · дай задний ход или развернись':p.home?'Подойди к пирсу Ракушек':'К острову любым курсом'
      if(!p.blocked&&p.speed>2){
        const ahead=5+p.speed*.72
        if(!water(p.x+cos(p.heading)*ahead,p.z+sin(p.heading)*ahead)&&distance(p,p.target)>p.radius+ahead)
          help.textContent='Впереди мель · сбрось газ'
      }
      if(!p.blocked&&abs(p.speed)<1)help.textContent=TouchPlay.mobile?'Слева руль · справа газ и реверс':'W Газ · S Тормоз и реверс · A D Руль'
      return camera
    }
    function draw(pos,time){
      if(!trip){
        const [x,z]=world.moorings[Number(distance(pos,world.moorings[1])<120)]
        hull.position.set(x,world.swell(x,z,time)*.72+.05,z)
        hull.rotation.set(.05*sin(time*1.9),z>2500?-1.57:.464,.06*sin(time*1.43),'YZX')
      }
      marks.forEach(({mark,lamp},i)=>{
        const {x,z}=mark.position
        mark.position.y=world.swell(x,z,time)
        mark.rotation.z=.13*sin(time*2+i)
        lamp.scale.setScalar(trip?1.12+.27*sin(4*time+i):1)
      })
      breakers(time,trip,world.swell,pos)
    }
    return {drive,draw,stop,get rpm(){return trip?min(1,abs(trip.speed)/14):null},get active(){return !!trip}}
  }
  return {launch,pilot}
})()
