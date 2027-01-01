// Ground squads share this steering policy across the island and interiors.
// State belongs to a fighter, never to the saved campaign or a global timer.
const squadRanged=new Set(['gun','grenadier','b','w','W'])
function squadOrder(g,team,hero,d,reach,dt,velocity,blocked=false){
  const shooter=squadRanged.has(g.role)
  let count=0,index=0,busy=false,pressure=false,priority=0
  for(const u of team){
    if(!u.hp||u.gearStun||u.arrival||u!==g&&u.root?.visible===false)continue
    if(u!==g&&Math.hypot(u.p.x-hero.x,u.p.z-hero.z)>24)continue
    if(u===g)index=count
    else if(u.wind){
      if(squadRanged.has(u.role)===shooter)busy=true
      else pressure=true
    }
    if(u!==g&&u.tactic?.wait>priority&&squadRanged.has(u.role)===shooter&&
       Math.hypot(u.p.x-hero.x,u.p.z-hero.z)<u.tactic.reach+1.6)priority=u.tactic.wait
    count++
  }
  if(count<2||d>24){g.tactic=null;return null}
  const x=hero.x-g.p.x,z=hero.z-g.p.z
  const s=g.tactic??={side:index%2?1:-1,axis:Math.atan2(x,z),wait:0,rest:0,age:0}
  s.reach=reach
  s.age+=dt;s.rest=Math.max(0,s.rest-dt)
  if(g.wind){s.rest=.53;s.wait=0;return null}
  if(blocked){s.wait=0;return null} // delegate to local wall navigation
  const ready=g.timer<=0&&s.rest<=0
  s.wait=ready?s.wait+dt:0
  const side=s.side
  const lead=index===0||count===2&&shooter
  // Let a fresh attacker take over after a strike. A flanker waits for
  // the runner to cross its lane, but won't wait forever on a quiet flank.
  const close=d<reach*.82
  const hold=!lead&&!close&&s.age<.52+.19*(index%3)&&d<8
  const yieldTurn=priority>1.3&&priority<3.2&&priority>s.wait+.18
  const attack=ready&&!busy&&!hold&&!yieldTurn&&(!pressure||s.wait>.32||close)
  const out={attack,x:0,z:0,pace:1}
  if(d>10)s.axis=Math.atan2(x,z)
  const reserve=(busy&&s.wait<1.3)||s.rest>0||hold||yieldTurn
  const wide=!lead&&s.age<1.6&&!close
  const speed=velocity?Math.hypot(velocity.x,velocity.z):0
  const forecast=speed>.3?Math.min(.52,3/speed):0
  // Offsets are anchored in world space so the second line can stop and
  // face the player instead of perpetually spiralling around the target.
  let a=s.axis+side*(lead?.52:index%4<2?1.32:1.98)
  let radius=shooter?7.4+index%3:reserve?3.5+.52*(index%4):wide?Math.min(4.6,d*.46):0
  if(shooter&&d<4){a=Math.atan2(x,z)+side*.45;radius=7}
  if(!shooter&&d<5&&!reserve&&!wide)return out
  out.x=x-Math.sin(a)*radius
  out.z=z-Math.cos(a)*radius
  if(velocity&&d>4&&!shooter){
    const t=forecast*(lead?.48:1)
    out.x+=velocity.x*t;out.z+=velocity.z*t
  }
  if(reserve&&d<3.1&&!shooter){
    // Backstep from the strike zone, never run through the player.
    out.x=-x+side*z*.56;out.z=-z-side*x*.56
  }
  const length=Math.hypot(out.x,out.z)
  out.pace=length<.42?0:Math.min(1,length*.78)
  if(s.rest>0||shooter&&d<10)out.pace*=.73
  return out
}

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
  const bomber={name:'bomber',height:5.5,wind:.56,radius:2.54}
  function launch(flock,count,bombs){
    const angle=Math.random()*2*PI,first=Math.floor(Math.random()*moves.length)
    const wave={lock:0,bombs,vx:0,vz:0}
    const drop=count>1?1:Math.random()<.32?0:-1
    flock.forEach((g,i)=>{
      hide(g)
      if(i>=count)return
      const loaded=bombs&&i%4===drop
      if(loaded&&!g.payload){
        g.payload=bombs.payload();g.payload.position.y=-.33
        g.payload.scale.setScalar(1.46);g.root.add(g.payload)
      }
      if(g.payload)g.payload.visible=!!loaded
      g.flight={wave,stage:'queued',time:-i*(bombs?1.58:2.35),bearing:angle+i*2.4,lane:7.6+i%3*1.35,
        move:loaded?bomber:moves[(first+i)%moves.length],age:0,turn:i%2?1:-1}
    })
  }
  function tick(flock,hero,dt,clock,floor,hurt,covered,play){
    const wave=flock.find(g=>g.flight)?.flight.wave
    if(!wave)return
    wave.lock=max(0,wave.lock-dt)
    // Smooth only continuous movement. Teleports and checkpoint resets
    // must not send birds or warning circles far beyond the player.
    if(dt>0&&wave.x!=null){
      const vx=(hero.x-wave.x)/dt,vz=(hero.z-wave.z)/dt
      const k=1-Math.exp(-dt*6)
      if(hypot(vx,vz)<22){wave.vx+=(vx-wave.vx)*k;wave.vz+=(vz-wave.vz)*k}
      else wave.vx=wave.vz=0
    }
    wave.x=hero.x;wave.z=hero.z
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
        // A bomber cuts off the escape path; a low sweep crosses it.
        // Waiting birds orbit in separate lanes until the previous pass clears.
        const waiting=wave.lock>0||blocked
        const speed=hypot(wave.vx,wave.vz)
        const lead=min(move===bomber?1.18:move.name==='sweep'?.67:.39,5/max(1,speed))
        const leadX=wave.vx*lead,leadZ=wave.vz*lead
        let yaw=Math.atan2(x+leadX,z+leadZ)
        if(waiting&&d<f.lane+6)
          yaw=Math.atan2(x,z)+f.turn*(PI*.5+max(-1.1,min(1.1,(f.lane-d)*.35)))
        else if(d>7)yaw+=f.turn*(move.name==='sweep'?.47:move===bomber?.09:.27)
        const step=dt*(waiting&&d<12?6.6:d>8?9.8:6.4)
        p.x+=sin(yaw)*step;p.z+=cos(yaw)*step;root.rotation.y=yaw
        const ground=floor(p.x,p.z)
        const y=max(hero.y,ground)+move.height+min(4,d*.14)+.3*sin(clock*4)
        p.y=max(ground+1.6,p.y+max(-dt*9,min(dt*9,y-p.y)))
        if(d<(move===bomber?8:6.4)&&!waiting&&p.y<hero.y+move.height+2){
          f.stage='strike';f.time=0;f.start=p.clone()
          aim.copy(hero);aim.y=max(hero.y-.3,floor(hero.x,hero.z))
          if(speed>.6){
            const predicted=hero.clone()
            predicted.x+=leadX;predicted.z+=leadZ
            predicted.y=floor(predicted.x,predicted.z)
            if(Math.abs(predicted.y-hero.y)<1.45&&!covered?.(p,predicted))aim.copy(predicted)
          }
          wave.lock=move.wind+(move===bomber?1.87:.94)
          root.rotation.y=Math.atan2(aim.x-p.x,aim.z-p.z)
        }
      }else if(f.stage==='strike'){
        if(blocked||covered?.(p,aim)){interrupt(g);continue}
        // Freeze the target before the windup. A low pass crosses it at
        // speed, the heavy plunge rises first and has a larger impact.
        const t=min(1,f.time/move.wind),u=max(0,(t-.48)/.52)
        ring.visible=true;ring.position.copy(aim);ring.position.y+=.1
        ring.scale.setScalar(move.radius*(.94+.06*t))
        if(move===bomber){
          // Release on the approach and fly straight through, above the blast.
          p.lerpVectors(f.start,aim,.51*t)
          p.y=f.start.y+.16*sin(PI*t)
          if(t===1){
            wave.bombs.launch(p,aim,true)
            ring.visible=g.payload.visible=false
            f.stage='climb';f.time=0
          }
          g.pose(clock*16,false)
          continue
        }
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

// Separate from the thrower's attack state: a released bomb completes its
// flight even if the thrower dies or is stunned. Reuse meshes between raids.
function hostileBombs(T,parent,floor,play,blocked){
  const pool=[]
  let blasts,body,stripe,fuse
  function payload(){
    body??=new T.DodecahedronGeometry(.216)
    stripe??=new T.CylinderGeometry(.209,.209,.081,10)
    fuse??=new T.BoxGeometry(.091,.123,.091)
    const group=new T.Group()
    const shell=new T.Mesh(body,new T.MeshLambertMaterial({color:0x352941}))
    const band=new T.Mesh(stripe,new T.MeshBasicMaterial({color:0xff4821}))
    const spark=new T.Mesh(fuse,new T.MeshBasicMaterial({color:0xffdf6c}))
    spark.position.y=.216
    group.add(shell,band,spark)
    return group
  }
  function slot(){
    const bomb=payload(),mark=new T.Group()
    const ring=new T.Mesh(new T.RingGeometry(.94,1,44),new T.MeshBasicMaterial({
      color:0xff3925,transparent:true,opacity:.94,depthWrite:false,side:T.DoubleSide}))
    const fill=new T.Mesh(new T.CircleGeometry(1,44),ring.material.clone())
    fill.material.opacity=.2
    mark.add(fill,ring);mark.rotation.x=-Math.PI/2
    parent.add(bomb,mark)
    const q={bomb,mark,ring,fill,from:new T.Vector3(),p:new T.Vector3(),live:false}
    pool.push(q)
    return q
  }
  function launch(origin,target,air=false){
    const q=pool.find(o=>!o.live)||slot()
    q.from.copy(origin);q.from.y+=air?-.3:1.38
    q.p.copy(target);q.p.y=floor(target.x,target.z)+.11
    q.radius=air?2.54:2.16
    q.flight=air?1.06:.86
    q.fuse=q.flight+(air?.28:.59)
    q.air=air;q.age=0;q.live=true;q.seed=Math.random()*13
    q.bomb.position.copy(q.from);q.bomb.scale.setScalar(air?1.46:1)
    // Tilt the warning disc with the slope at the landing point.
    const {x,z}=q.p,r=q.radius
    const normal=new T.Vector3(floor(x-r,z)-floor(x+r,z),2*r,floor(x,z-r)-floor(x,z+r)).normalize()
    q.mark.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
    q.mark.position.copy(q.p);q.mark.scale.setScalar(q.radius)
    q.ring.material.color.setHex(0xff3925)
    q.fill.scale.setScalar(.05)
    q.bomb.visible=q.mark.visible=true
    play('action2',origin,.5,air?.67:1.18)
    return q
  }
  function clear(){
    for(const q of pool)q.live=q.bomb.visible=q.mark.visible=false
    blasts?.clear()
  }
  function tick(hero,dt,hurt){
    blasts?.clear()
    let n=0
    for(const q of pool){
      if(!q.live)continue
      const {bomb,ring,fill,p}=q
      q.age+=dt
      const t=Math.min(1,q.age/q.flight),remaining=q.fuse-q.age
      if(remaining>0){
        bomb.position.lerpVectors(q.from,p,t)
        bomb.position.y+=t*(1-t)*(q.air?Math.max(0,q.from.y-p.y):9.2)
        const bounce=Math.max(0,1-(q.age-q.flight)/.31)
        if(t===1)bomb.position.y+=.09+.28*Math.sin(Math.PI*bounce)
        bomb.rotation.x=9*q.age;bomb.rotation.z=3*t
        ring.material.color.setHex(remaining<.34?0xffde57:0xff3925)
        fill.scale.setScalar(q.age/q.fuse)
        fill.material.opacity=.1+.19*(q.age/q.fuse)+.07*Math.sin(q.age*26)
        continue
      }
      if(bomb.visible){
        bomb.visible=q.mark.visible=false
        play('boom',p,.58,q.air?.81:1.16)
        if(Math.hypot(hero.x-p.x,hero.z-p.z)<q.radius&&Math.abs(hero.y-p.y)<1.86&&!blocked?.(p,hero))hurt()
      }
      if(remaining< -1.65){q.live=false;continue}
      blasts??=grenadeClouds(T,parent)
      blasts.draw(n++,{p,age:-remaining,seed:q.seed})
    }
  }
  return {payload,launch,clear,tick}
}
