// Final shot inside the playable bay. The boat, rider and camera use the
// same world coordinates, sea clock and shoreline as normal movement.
function southLanding(T,scene,player,shore,ground,audio,finish){
  const boat=new T.Group(),cam=new T.PerspectiveCamera(42,1,.06,1100)
  const {sin,abs,PI,max,min}=Math
  const x=1080,coast=shore(x),end=coast-4.8
  const red=0xe24229,ink=0x17253c,cream=0xffecd4,wood=0xb06a36
  const parts=[],tmp=new T.Object3D(),color=new T.Color()
  function box(c,x,y,z,w,h,d,yaw=0,pitch=0){
    tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(pitch,yaw,0,'YXZ');tmp.updateMatrix()
    parts.push([c,tmp.matrix.clone()])
  }
  // Hull plates taper toward the bow, rising above the spray line.
  const stations=[[1.92,.76,.58],[1.61,.91,.56],[-.66,.92,.57],[-1.42,.71,.64],[-1.94,.37,.74],[-2.26,0,.81]]
  for(const s of [-1,1]){
    for(let i=1;i<stations.length;i++){
      const [a,b,h]=stations[i-1],[u,v,k]=stations[i]
      const yaw=Math.atan2(s*(b-v),a-u),len=Math.hypot(a-u,b-v)+.048
      const top=(h+k)/2
      for(const [dy,height,w,c] of [[-.48,.84,.13,red],[-.21,.084,.144,cream],[-.07,.091,.156,ink],[0,.075,.174,cream]]){
        box(c,s*(b+v)*.5,top+dy,(a+u)*.5,w,height,len,yaw,Math.atan2(k-h,len))
      }
    }
    for(const z of [-.54,.6,1.3]){
      box(ink,.91*s,.61,z,.12,.17,.13)
      box(cream,.955*s,.39,z,.126,.42,.14)
    }
    box(ink,.67*s,.35,.32,.045,.045,2.38)
    box(wood,.67*s,.35,1.34,.13,.06,.47)
  }
  for(const z of [-.82,.22,1.08])box(wood,0,.46,z,1.61,.11,.34)
  for(let i=-4;i<=4;i++)box(i%2?0xa56138:wood,.168*i,.21,.17,.161,.15,3.36)
  box(red,0,.13,1.89,1.58,.82,.16)
  box(cream,0,.49,1.89,1.58,.085,.19)
  box(ink,0,.29,2.09,.39,1.26,.37)
  box(0x235975,0,.83,2.09,.57,.45,.54)
  box(cream,0,.86,2.09,.59,.063,.56)
  box(ink,.24,.68,1.59,.098,.103,.75)
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length)
  parts.forEach(([c,m],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(c))})
  mesh.castShadow=mesh.receiveShadow=true;boat.add(mesh);scene.add(boat)
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0xe5ffff}),70)
  spray.frustumCulled=false;scene.add(spray)
  const overlay=document.createElement('div')
  overlay.id='landfall'
  overlay.innerHTML='<button>Пропустить</button><span>ДИКИЙ ПЛЯЖ</span><p></p>'
  document.body.append(overlay)
  const line=overlay.querySelector('p'),title=overlay.querySelector('span')
  const heave=IslandWaves.spring(),pitch=IslandWaves.spring(),roll=IslandWaves.spring()
  let age=0,skip=false,lastWake=-1,landed=false
  const ease=(a,b,t)=>{const u=min(1,max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
  const view={photo:true,frame:()=>cam}
  const bypass=()=>{skip=true}
  function key(e){
    if(['Escape','Enter','Space'].includes(e.code))bypass()
    e.stopImmediatePropagation();e.preventDefault()
  }
  overlay.querySelector('button').onclick=bypass
  addEventListener('keydown',key,true)
  document.body.classList.add('landing')
  player.combat('setActive',false)
  function tick(delta,time){
    age=skip?11:age+delta
    const u=min(1,age/7.2),glide=1-(1-u)**1.62
    const z=coast+1.15+24*(1-glide)
    const jump=ease(6.88,8.08,age),walk=ease(8.08,10.48,age)
    const sea=(dx,dz)=>player.seaLevel(x+dx,z+dz,time)
    const calm=1-.88*ease(.62,1,u)
    const bow=sea(0,-1.34),stern=sea(0,1.34),port=sea(-.73,0),starboard=sea(.73,0)
    const water=.4*sea(0,0)+.15*(bow+stern+port+starboard)
    const level=max(ground(x,z)+.035,heave(water,delta,16)*calm+.033)
    boat.position.set(x,level,z)
    boat.rotation.x=calm*pitch(Math.atan2(bow-stern,2.68),delta,12)
    boat.rotation.z=calm*roll(Math.atan2(starboard-port,1.46),delta,10)
    if(age-lastWake>.19&&u<1){
      player.boatWake(boat.position,time,1.12-.66*u);lastWake=age
    }
    for(let j=0;j<spray.count;j++){
      const f=(j*.618+age*1.1)%1,s=j%2?1:-1
      tmp.position.set(x+s*(.54+f*1.22),level+.08+sin(f*PI)*.57*abs(sin(j)),z-1.42+f*4.68)
      tmp.scale.setScalar((.046+.094*sin(j*75)**2)*(1-f)*(1-ease(.68,1,u)))
      tmp.rotation.set(0,0,0);tmp.updateMatrix();spray.setMatrixAt(j,tmp.matrix)
    }
    spray.instanceMatrix.needsUpdate=true
    const p=player.p
    p.x=x;p.z=z+.22-3.63*jump-(coast-2.26-end)*walk
    p.y=(level+.515)*(1-jump)+ground(x,p.z)*jump+1.05*sin(PI*jump)
    player.dog.rotation.set(boat.rotation.x*(1-jump),PI,boat.rotation.z*(1-jump),'YXZ')
    player.seatedPose(age,sin(PI*jump),sin(4*PI*walk))
    if(!landed&&jump>.975){landed=true;audio.play('grit',p,.42,.92)}
    const track=ease(0,6.8,age),follow=ease(7.5,10.9,age)
    cam.aspect=innerWidth/innerHeight
    cam.fov=cam.aspect<1?60:43;cam.updateProjectionMatrix()
    const offset=cam.aspect<.8?1.32:1
    cam.position.set(x+offset*(4.4-9.75*track)*(1-follow),2.43+track*1.16+1.38*follow,
      p.z+offset*(5.68+1.37*track-2.68*follow))
    cam.lookAt(x,p.y+1.23,p.z-1.97+follow*1.7)
    cam.updateMatrixWorld()
    player.update(cam.position,time,delta,true,0,cam.rotation.x,0,0,false,false,view)
    title.style.opacity=String(1-ease(2,3,age))
    line.textContent=age<5?'Черемша · Слышу тебя! Берег захватили сахуры.':'Сначала сбей дозорного лапой и подбери его дубинку!'
    line.style.opacity=String(ease(.35,1,age)*(1-ease(9.68,10.65,age)))
    overlay.style.backgroundColor='rgba(12,21,38,'+max(1-ease(0,.61,age),ease(10.47,11,age))+')'
    if(age>=11){
      removeEventListener('keydown',key,true)
      document.body.classList.remove('landing')
      spray.removeFromParent();spray.dispose();spray.geometry.dispose();spray.material.dispose()
      p.set(x,ground(x,end),end);player.dog.rotation.set(0,PI,0)
      player.seatedPose(age,0,0);player.combat('setActive',true)
      overlay.replaceChildren();overlay.style.pointerEvents='none'
      overlay.style.transition='opacity .52s';overlay.style.opacity='0'
      setTimeout(()=>overlay.remove(),560)
      history.replaceState(null,'','#beach')
      finish()
      return null
    }
    return cam
  }
  return {tick}
}
