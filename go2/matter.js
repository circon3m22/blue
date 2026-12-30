// Plan one short leg at a time. Sweep even at low frame rates and climb
// vertically when enclosed. Keeping positive forward travel prevents loops.
function matterLeg(p,bearing,blocked){
  for(const turn of [0,.28,-.28,.56,-.56,.86,-.86,1.18,-1.18]){
    const a=bearing+turn,dx=Math.cos(a),dz=Math.sin(a)
    for(let i=1;i<=12;i++){
      const d=i*.4
      if(blocked(p.x+d*dx,p.y+d*.16,p.z+d*dz))break
      if(i===12)return p.clone().set(p.x+d*dx,p.y+d*.16,p.z+d*dz)
    }
  }
  return p.clone().setY(p.y+2)
}

// Synthesise at the game clock's cue, through the same mute/pause bus as
// the environment. The two slightly detuned voices beat against one another.
function matterEnergy(context,output){
  const bus=context.createGain(),pan=context.createStereoPanner?.()
  bus.gain.value=0
  if(pan)bus.connect(pan).connect(output)
  else bus.connect(output)
  const voices=new Map()
  let released=false
  function voice(hz,level,type='sine',delay=0,sweep){
    const source=context.createOscillator(),gain=context.createGain()
    const t=context.currentTime+delay
    source.type=type
    source.frequency.setValueAtTime(hz,t)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(level,t+.012)
    source.connect(gain).connect(bus)
    voices.set(source,gain)
    source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect()}
    source.start(t)
    if(sweep){
      for(const [time,f] of sweep)source.frequency.exponentialRampToValueAtTime(f,t+time)
      const end=t+sweep.at(-1)[0]
      gain.gain.exponentialRampToValueAtTime(.0001,end)
      source.stop(end+.02)
    }
    return source
  }
  const low=voice(139,.052),high=voice(142,.034),overtone=voice(422,.014,'triangle')
  voice(370,.085,'sine',0,[[.09,1190],[.52,690]])
  voice(1540,.042,'sine',.075,[[.28,2050],[.68,1030]])
  return {
    move(distance,side,age,fade){
      const t=context.currentTime
      const strength=1/(1+(distance/9)**2)
      pan?.pan.setTargetAtTime(side*.78,t,.06)
      bus.gain.setTargetAtTime((1-fade)*(released?1:strength),t,.045)
      if(released)return
      const pitch=123+50*strength+4*Math.sin(age*3.1)
      low.frequency.setTargetAtTime(pitch,t,.06)
      high.frequency.setTargetAtTime(pitch+2+3*strength,t,.06)
      overtone.frequency.setTargetAtTime(3*pitch,t,.05)
    },
    launch(){
      if(released)return
      released=true
      const t=context.currentTime
      for(const tone of [low,high,overtone]){
        tone.frequency.cancelScheduledValues(t)
        tone.frequency.setValueAtTime(tone.frequency.value,t)
        tone.frequency.exponentialRampToValueAtTime(970,t+.085)
        voices.get(tone).gain.setTargetAtTime(0,t+.048,.009)
        tone.stop(t+.09)
      }
      // Capacitor snap, low impact and a falling Doppler tail.
      voice(2850,.092,'triangle',0,[[.032,820],[.18,190]])
      voice(184,.17,'sine',.015,[[.06,82],[.36,44]])
      voice(480,.14,'triangle',.046,[[.09,1670],[.28,680],[.92,148]])
      voice(1950,.055,'sine',.125,[[.33,1120],[1.1,310]])
    },
    stop(){
      const t=context.currentTime
      bus.gain.cancelScheduledValues(t)
      bus.gain.setTargetAtTime(0,t,.016)
      for(const source of voices.keys())source.stop(t+.09)
    }
  }
}

function createMatter(T,scene,api){
  const root=new T.Group(),p=new T.Vector3(),home=new T.Vector3()
  root.name='Жёлтая материя';root.visible=false;scene.add(root)
  const core=new T.Mesh(new T.IcosahedronGeometry(.27,2),new T.MeshBasicMaterial({color:0xfffdd2,fog:false}))
  root.add(core)
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d'),ramp=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.12,.93],[.26,.39],[.57,.1],[1,0]])ramp.addColorStop(r,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=ramp;ctx.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(canvas),glow={map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}
  const halo=new T.Sprite(new T.SpriteMaterial({...glow,color:0xffc900}))
  const pool=new T.Mesh(new T.PlaneGeometry(4,4),new T.MeshBasicMaterial({...glow,color:0xffb000,side:T.DoubleSide}))
  pool.rotation.x=-Math.PI/2
  const dust=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffe252,fog:false}),48)
  const mote=new T.Object3D(),tail=Array.from({length:24},()=>new T.Vector3())
  dust.frustumCulled=false;root.add(halo,pool,dust)
  const wave=new T.Mesh(new T.RingGeometry(.92,1,32),new T.MeshBasicMaterial({
    transparent:true,color:0xffe868,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide
  }))
  wave.rotation.x=-Math.PI/2;wave.visible=false;root.add(wave)
  const burst=new T.Sprite(new T.SpriteMaterial({...glow,color:0xffe980}))
  burst.visible=false;root.add(burst)
  let sound,phase,groundY
  let wait=24+Math.random()*65,age=0,flight=-1,bearing,goal,fade=0,trailTime=0
  function reset(){
    root.visible=wave.visible=burst.visible=false
    sound?.stop();sound=null
    wait=105+Math.random()*160
  }
  function spawn(player){
    for(let i=0;i<16;i++){
      const angle=Math.random()*Math.PI*2,r=6+Math.random()*5
      const x=player.x+Math.cos(angle)*r,z=player.z+Math.sin(angle)*r
      const ground=api.floor(x,z)
      if(!Number.isFinite(ground.bed)||ground.waterDepth>.04||Math.abs(ground.bed-player.y)>2.6)continue
      home.set(x,ground.bed+1.23,z)
      if(api.blocked(x,home.y,z))continue
      groundY=ground.bed;phase=angle
      root.visible=true;p.copy(home);age=fade=trailTime=0;flight=-1;goal=null
      for(const q of tail)q.copy(p)
      return
    }
    wait=8
  }
  function update(player,dt,active){
    if(!active){if(root.visible)reset();return}
    if(!root.visible){
      wait-=dt
      if(wait<=0)spawn(player)
      if(!root.visible)return
    }
    age+=dt
    if(!sound&&flight<0)sound=api.energy()
    const gentle=api.reduced()
    if(flight<0){
      const drift=gentle?.32:1
      const x=home.x+drift*(.82*Math.sin(age*1.14+phase)+.23*Math.sin(age*2.07))
      const z=home.z+drift*.68*Math.cos(age*1.37+phase)
      const y=home.y+drift*(.26*Math.sin(age*2.7)+.09*Math.sin(age*4.3))
      const k=1-Math.exp(-dt*5)
      const nx=p.x+(x-p.x)*k,nz=p.z+(z-p.z)*k
      const ground=api.floor(nx,nz)
      if(ground.waterDepth<=.04&&Math.abs(ground.bed-(home.y-1.23))<.52&&!api.blocked(nx,y,nz)){
        p.set(nx,y,nz)
        groundY=ground.bed
      }
      pool.position.set(p.x,groundY+.06,p.z)
      const dist=Math.hypot(player.x-p.x,player.z-p.z)
      if(!fade&&dist<4.6&&Math.abs(player.y+1-p.y)<2.35){
        bearing=Math.atan2(p.z-player.z,p.x-player.x)
        flight=0
        wave.position.copy(p);burst.position.copy(p)
        sound?.launch()
      }else if(age>40||dist>35)fade+=dt
    }else{
      flight+=dt
      if(flight>.08){
        let distance=Math.min(dt,flight-.08)*Math.min(36,12+(flight-.08)*27)
        while(distance>0){
          if(!goal)goal=matterLeg(p,bearing,api.blocked)
          const d=p.distanceTo(goal)
          if(d>distance){p.lerp(goal,distance/d);break}
          p.copy(goal);goal=null;distance-=d
        }
        if(Math.hypot(p.x-home.x,p.z-home.z)>145||flight>10)fade+=dt*.78
      }
    }
    if(fade>=1){reset();return}
    const range=Math.hypot(p.x-player.x,p.z-player.z)
    sound?.move(range,(p.x-player.x)/Math.max(1,range),age,fade)
    const flash=flight<0?0:Math.exp(-flight*7)*(gentle?.3:1)
    wave.visible=burst.visible=flight>=0&&flight<.52
    if(wave.visible){
      wave.scale.setScalar(.32+2.55*(1-Math.exp(-flight*6)))
      wave.material.opacity=.88*flash
      burst.scale.setScalar(7+5*flash)
      burst.material.opacity=flash
    }
    const pulse=flight>=0?1+1.65*flash:1+.08*Math.sin(age*5)
    const size=pulse*Math.min(1,age*1.6)*(1-fade)
    core.position.copy(p);core.scale.setScalar(size)
    halo.position.copy(p);halo.scale.setScalar(4.5*size)
    pool.material.opacity=.7*size*Math.max(0,1-Math.max(0,flight-.08)*4)
    trailTime+=dt
    while(trailTime>=.02){tail.unshift(tail.pop().copy(p));trailTime-=.02}
    for(let i=0;i<dust.count;i++){
      const t=i/dust.count,a=age*(2+t)+i*2.4,r=(.36+t*.45+fade*3)*(flight>.08?.5:1)
      mote.position.copy(tail[i>>1])
      mote.position.x+=r*Math.cos(a);mote.position.z+=r*Math.sin(a)
      mote.position.y+=r*Math.sin(a*1.7)
      mote.scale.setScalar((.024+.065*(1-t))*size)
      mote.updateMatrix();dust.setMatrixAt(i,mote.matrix)
    }
    dust.instanceMatrix.needsUpdate=true
  }
  return {update,reset}
}
