// Bearings in the x,z plane, positive to starboard. Distances in metres.
const Passage=(()=>{
  const {sin,cos,hypot,atan2,exp,abs,min,max}=Math
  const clamp=x=>max(-1,min(1,x))
  const wrap=x=>atan2(sin(x),cos(x))
  const channel=[[1494,2304],[1557,2330],[1550,2401],[1506,2479],[1440,2553]]
  const distance=(p,[x,z])=>hypot(x-p.x,z-p.z)
  const bearing=(p,[x,z])=>atan2(z-p.z,x-p.x)
  function pilot(world,home){
    const path=[world.moorings[0],...channel,world.moorings[1]]
    if(home)path.reverse()
    const [x,z]=path.shift()
    const p={x,z,speed:0,turn:0,heading:bearing({x,z},path[0]),roll:0,pitch:0,y:0,heave:0}
    p.target=path[0]
    p.step=(dt,steer,gas,water,time)=>{
      const range=distance(p,p.target)
      if(range<(path.length===1?6:15)){
        if(path.length===1)return true
        path.shift();p.target=path[0]
      }
      p.error=wrap(bearing(p,p.target)-p.heading)
      // A light course correction only with the helm centred and throttle open.
      const rudder=abs(steer)>.09?clamp(steer):gas>.1?clamp(p.error*1.65):0
      p.turn+=(rudder*(1.39-.035*abs(p.speed))-p.turn)*(1-exp(-4.9*dt))
      p.heading+=p.turn*dt
      const c=cos(p.heading),s=sin(p.heading)
      const thrust=clamp(gas)*(gas<0?5:7.8)
      p.speed+=(thrust-p.speed*(.34+.018*abs(p.speed)+.24*abs(p.turn)))*dt
      if(path.length===1)p.speed=min(p.speed,3+.42*range)
      const x=p.x+p.speed*c*dt,z=p.z+p.speed*s*dt
      const lead=p.speed>=0?2.8:-2.8
      p.blocked=!water(x,z)||!water(x+c*lead,z+s*lead)
      if(!p.blocked){p.x=x;p.z=z}
      else p.speed=0
      const probe=(u,v)=>world.swell(p.x+c*u-s*v,p.z+s*u+c*v,time)
      const bow=probe(2.35,0),stern=probe(-2.35,0),left=probe(0,-1.13),right=probe(0,1.13)
      const height=(bow+stern+left+right)*.25+.04+.009*abs(p.speed)
      p.heave+=(height-p.y)*55*dt
      p.heave*=exp(-8*dt)
      p.y+=p.heave*dt
      p.pitch+=(atan2(bow-stern,4.7)+p.speed*.006-p.pitch)*(1-exp(-6*dt))
      p.roll+=(atan2(left-right,2.26)-p.turn*p.speed*.017-p.roll)*(1-exp(-5*dt))
      return false
    }
    return p
  }
  function surf(T,scene,world){
    const foam=new T.InstancedMesh(new T.OctahedronGeometry(1,0),
      new T.MeshBasicMaterial({color:0xd9f5fc,transparent:true,opacity:.76,depthWrite:false}),620)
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
        last=time;trail.push([time,p.x,p.z,p.heading,p.speed])
      }
      while(trail.length&&time-trail[0][0]>1.63)trail.shift()
      for(const [stamp,x,z,dir,speed] of trail){
        const age=time-stamp,c=cos(dir),s=sin(dir),r=min(1,abs(speed)/11)*(1-age/1.63)
        for(const side of [-1,1]){
          const offset=side*(1.35+age*2.7),u=x-offset*s,v=z+offset*c
          draw(u,wave(u,v,time)+.11+max(0,.27-age)*r,v,r*.87,r*.4,r*.51,-dir)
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
    const water=(x,z)=>{
      if(x<1380||x>1600||z<2270||z>2660||bed(x,z)>-.38)return false
      const [u,v]=portLocal(x,z)
      if(v<=38&&abs(u)<=13)return false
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
      dial.hidden=false
    }
    function stop(complete=false){
      if(!trip)return
      const home=complete?trip.home:!trip.home
      trip=null;dial.hidden=true
      document.body.classList.remove('sailing')
      world.disembark(home)
      if(complete)done()
    }
    function drive(dt,time,x,z,actor){
      const p=trip
      for(let rest=dt;rest>0;rest-=1/60){
        if(p.step(min(rest,1/60),x,-z,water,time-rest)){
          stop(true);return null
        }
      }
      hull.position.set(p.x,p.y,p.z)
      hull.rotation.set(p.roll,-p.heading,p.pitch,'YZX')
      actor.p.copy(hull.position)
      actor.dog.position.set(1.01,.85,0).applyQuaternion(hull.quaternion).add(hull.position)
      actor.dog.quaternion.copy(hull.quaternion)
      actor.dog.rotateY(Math.PI/2)
      camAngle+=wrap(p.heading-camAngle)*(1-exp(-5.4*dt))
      camHeight+=(p.y-camHeight)*(1-exp(-2.6*dt))
      const c=cos(camAngle),s=sin(camAngle),back=9.7+abs(p.speed)*.14
      camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
      camera.position.set(p.x-c*back,4.7+camHeight*.6,p.z-s*back)
      camera.lookAt(p.x+c*5,1.32+camHeight*.43,p.z+s*5)
      camera.updateMatrixWorld()
      arrow.style.transform='rotate('+p.error+'rad)'
      info.textContent=(p.home?'Ракушки':'Пасть')+'  ·  '+Math.round(distance(p,p.target))+' м  ·  '+Math.round(abs(p.speed)*3.6)+' км/ч'
      help.textContent=p.blocked?'Мель · поверни или дай задний ход':channel.includes(p.target)?'К следующему бую':'К причалу'
      if(!p.blocked&&abs(p.speed)<1)help.textContent=TouchPlay.mobile?'Джойстик вверх — газ, в стороны — руль':'W / S — газ и реверс · A / D — руль'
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
        lamp.scale.setScalar(trip?.target===channel[i]?1.7+.6*sin(6*time):1)
      })
      breakers(time,trip,world.swell,pos)
    }
    return {drive,draw,stop,get rpm(){return trip?min(1,abs(trip.speed)/14):null},get active(){return !!trip}}
  }
  return {launch,pilot}
})()
