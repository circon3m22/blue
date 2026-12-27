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
  const veil=document.createElement('div')
  veil.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:9999;background:radial-gradient(#fffed8,#ffe038 70%,#ffc018);opacity:0'
  document.body.append(veil)
  let wait=24+Math.random()*65,age=0,flight=-1,bearing,goal,fade=0,trailTime=0
  function reset(){
    root.visible=false;veil.style.opacity='0';wait=105+Math.random()*160
  }
  function spawn(player){
    for(let i=0;i<16;i++){
      const angle=Math.random()*Math.PI*2,r=6+Math.random()*5
      const x=player.x+Math.cos(angle)*r,z=player.z+Math.sin(angle)*r
      const ground=api.floor(x,z)
      if(!Number.isFinite(ground.bed)||ground.waterDepth>.04||Math.abs(ground.bed-player.y)>2.6)continue
      home.set(x,ground.bed+1.23,z)
      if(api.blocked(x,home.y,z))continue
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
    if(flight<0){
      p.y=home.y+.14*Math.sin(age*2.7)
      const dist=Math.hypot(player.x-p.x,player.z-p.z)
      if(!fade&&dist<1.75&&Math.abs(player.y+1-p.y)<1.65){
        bearing=Math.atan2(p.z-player.z,p.x-player.x)
        flight=0;api.chime()
      }else if(age>40||dist>35)fade+=dt
    }else{
      flight+=dt
      const flash=Math.min(1,flight/.12)*Math.exp(-Math.max(0,flight-.27)*3.9)
      veil.style.opacity=String(flash*(api.reduced()?.14:.94))
      if(flight>.32){
        let distance=dt*Math.min(36,8+(flight-.32)*25)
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
    const pulse=flight>=0?1+2.6*Math.exp(-flight*5):1+.07*Math.sin(age*5)
    const size=pulse*Math.min(1,age*1.6)*(1-fade)
    core.position.copy(p);core.scale.setScalar(size)
    halo.position.copy(p);halo.scale.setScalar(4.5*size)
    pool.position.copy(home);pool.position.y-=1.17
    pool.material.opacity=.7*size*Math.max(0,1-Math.max(0,flight-.32)*3)
    trailTime+=dt
    while(trailTime>=.02){tail.unshift(tail.pop().copy(p));trailTime-=.02}
    for(let i=0;i<dust.count;i++){
      const t=i/dust.count,a=age*(2+t)+i*2.4,r=(.36+t*.45+fade*3)*(flight>.32?.5:1)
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
