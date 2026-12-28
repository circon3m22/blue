// Shared by the pass and travelling flocks. Queued birds have no hitbox.
// Only one bird commits to a strike at a time, even if they catch up together.
const SkebobFlight=(()=>{
  const {sin,cos,hypot,min,max,PI}=Math
  const moves=[
    {name:'dive',height:5.8,wind:.87,radius:1.13},
    {name:'sweep',height:2.1,wind:.98,radius:1.04},
    {name:'slam',height:8.2,wind:1.38,radius:2.08}
  ]
  function hide(g){
    g.hp=0
    g.root.visible=g.ring.visible=false
    g.flight=null
  }
  function interrupt(g){
    g.ring.visible=false
    g.flight.stage='climb'
    g.flight.time=0
  }
  function launch(flock,count){
    const angle=Math.random()*2*PI,first=Math.floor(Math.random()*moves.length)
    const wave={lock:0}
    flock.forEach((g,i)=>{
      hide(g)
      if(i>=count)return
      g.flight={wave,stage:'queued',time:-i*2.35,bearing:angle+i*2.4,
        move:moves[(first+i)%moves.length],age:0,turn:i%2?1:-1}
    })
  }
  function tick(flock,hero,dt,clock,floor,hurt,covered,play){
    const wave=flock.find(g=>g.flight)?.flight.wave
    if(!wave)return
    wave.lock=max(0,wave.lock-dt)
    for(const g of flock){
      const f=g.flight
      if(!f||g.gearStun)continue
      const {p,aim,ring,root}=g,{move}=f
      f.time+=dt
      if(f.stage==='queued'){
        if(f.time<0)continue
        const r=31+Math.random()*6
        p.set(hero.x+r*sin(f.bearing),0,hero.z+r*cos(f.bearing))
        p.y=max(hero.y,floor(p.x,p.z))+10
        g.hp=2;g.hit=0;root.visible=true
        f.stage='approach';f.time=0
      }
      f.age+=dt
      const x=hero.x-p.x,z=hero.z-p.z,d=hypot(x,z)
      if(!g.hp||d>68||f.age>19){hide(g);continue}
      g.hit=max(0,g.hit-dt);root.scale.setScalar(1+g.hit)
      const blocked=covered?.(p,hero)
      if(f.stage==='approach'){
        // Curve inward, circle while another bird owns the warning ring.
        const yaw=Math.atan2(x,z)+f.turn*(d>7?.24:wave.lock||blocked?1.58:.36)
        const step=dt*(d>8?8.7:5.4)
        p.x+=sin(yaw)*step;p.z+=cos(yaw)*step;root.rotation.y=yaw
        const ground=floor(p.x,p.z)
        const y=max(hero.y,ground)+move.height+min(4,d*.14)+.3*sin(clock*4)
        p.y=max(ground+1.6,p.y+max(-dt*9,min(dt*9,y-p.y)))
        if(d<6.4&&!wave.lock&&!blocked&&p.y<hero.y+move.height+2){
          f.stage='strike';f.time=0;f.start=p.clone()
          aim.copy(hero);aim.y=max(hero.y-.3,floor(hero.x,hero.z))
          wave.lock=move.wind+.94
          root.rotation.y=Math.atan2(x,z)
        }
      }else if(f.stage==='strike'){
        if(blocked){interrupt(g);continue}
        // Freeze the target before the windup. A low pass crosses it at
        // speed, the heavy plunge rises first and has a larger impact.
        const t=min(1,f.time/move.wind),u=max(0,(t-.48)/.52)
        ring.visible=true;ring.position.copy(aim);ring.position.y+=.1
        ring.scale.setScalar(move.radius*(.94+.06*t))
        p.lerpVectors(f.start,aim,move.name==='sweep'?u:u*u)
        p.y+=.7*u*u+(move.name==='slam'?1.65*sin(PI*t):0)
        p.y=max(p.y,floor(p.x,p.z)+.62)
        if(t===1){
          ring.visible=false
          if(hypot(hero.x-aim.x,hero.z-aim.z)<move.radius&&Math.abs(hero.y-aim.y)<1.55)hurt()
          play('choppy',p,.46,move.name==='slam'?.74:1.22)
          f.stage='climb';f.time=0
        }
      }else{
        const sweep=move.name==='sweep',yaw=root.rotation.y
        const step=dt*(sweep?12:8)
        p.x+=sin(yaw)*step;p.z+=cos(yaw)*step
        p.y=max(floor(p.x,p.z)+.7,p.y+dt*(sweep&&f.time<.44?1:5))
        if(f.time>3.1){hide(g);continue}
      }
      g.pose(clock*16,f.stage==='strike'&&f.time>move.wind*.52)
    }
  }
  return {launch,tick,interrupt,hide}
})()
