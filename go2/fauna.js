// Grounded small game. The same animated actor is used by both combat systems.
function createFauna(T,scene,art,floor,blocked){
  const models={},animals=[],root=new T.Group(),cooldown=new Map()
  scene.add(root)
  const species=['iguana','squirrel','hedgehog']
  for(const id of species){
    const reptile=id==='iguana',hog=id==='hedgehog'
    const coat=reptile?0x72954b:hog?0x7d563e:0xb55428
    const belly=reptile?0xcacf64:0xffd294
    const body=art(({bud,cone,rod})=>{
      bud(coat,0,0,0,.146,hog?.196:.144,.28)
      bud(belly,0,-.04,.1,.132,.107,.194)
      bud(coat,0,.071,.224,.117,.127,.144)
      bud(belly,0,.039,.334,.07,.057,.085)
      bud(0x291e28,0,.053,.404,.031,.029,.028)
      for(const s of [-1,1]){
        bud(0x201726,s*.092,.093,.305,.027,.035,.025)
        bud(0xffefa4,s*.098,.11,.32,.009,.009,.008)
        if(!reptile)bud(coat,s*.076,.176,.179,.048,hog?.046:.104,.042)
        if(reptile)for(let k=0;k<4;k++)bud(0x274938,s*.13,.008,.113-k*.082,.026,.067,.027)
      }
      if(hog)for(let i=0;i<35;i++){
        const a=i*2.4,r=Math.sqrt(i/35)
        cone(i%3?0x513627:0xc39c6c,.137*r*Math.cos(a),.18-.08*r*r,.212*r*Math.sin(a),.043,.185,.042,-.6)
      }
      if(reptile)for(let i=0;i<7;i++)cone(0xd0b442,0,.144-i*.006,.134-i*.061,.024,.094,.035)
    },id)
    const tail=art(({bud,rod})=>{
      if(reptile){
        for(let i=0;i<5;i++)rod(i%2?0x335544:coat,[0,0,-.111*i],[0,0,-.111*(i+1)],.067-i*.012)
      }else if(!hog){
        bud(coat,0,.159,-.097,.099,.24,.091,.41)
        bud(0xcb7333,0,.362,-.095,.124,.21,.122,-.37)
        bud(belly,0,.504,-.043,.096,.075,.097)
      }
    },'Хвост')
    const paw=art(({bud})=>{bud(coat,0,-.044,0,.041,.087,.042);bud(0x533429,0,-.115,.037,.04,.027,.082)},'Лапа')
    models[id]={body,tail,paw}
  }
  for(const id of ['coati','dartfrog']){
    const frog=id==='dartfrog',coat=frog?0x167de2:0xb76232,dark=0x251c28,light=frog?0xffcd28:0xffe6bc
    const body=art(({bud})=>{
      bud(coat,0,0,0,.159,.15,.279)
      bud(light,0,.067,.205,.157,.128,.139)
      if(!frog){
        bud(coat,0,.127,.208,.15,.108,.13)
        bud(light,0,.032,.346,.081,.069,.113)
        bud(dark,0,.012,.451,.045,.034,.035)
      }
      for(const side of [-1,1]){
        bud(dark,side*.102,.109,.281,.062,.054,.051)
        bud(0xffffff,side*.12,.127,.322,.014,.013,.012)
        if(frog){
          for(let j=0;j<4;j++)bud(dark,side*.085,.119-j*.012,.082-j*.069,.042,.034,.039)
          bud(light,side*.137,.024,0,.035,.038,.16)
        }else{
          bud(dark,side*.123,.201,.147,.058,.068,.037)
          bud(light,side*.099,.166,.273,.046,.017,.041)
        }
      }
    },id)
    const tail=frog?null:art(({rod})=>{
      const tip=t=>[0,.69*t,-.26*Math.sin(t*2.7)]
      for(let j=0;j<10;j++)rod(j%2?dark:0xefad66,tip(j/10),tip((j+1)/10),.063-j*.002)
    },'Кольчатый хвост')
    const paw=art(({bud})=>{
      bud(frog?coat:dark,0,-.045,0,.048,.095,.052)
      bud(frog?light:dark,0,-.12,.048,.052,.025,.089)
    },'Лапа')
    models[id]={body,tail,paw}
  }
  function spawn(id,x,z,key){
    const {body,tail,paw}=models[id],node=new T.Group(),rig=body.clone(),brush=tail?.clone()
    if(id==='dartfrog')node.scale.setScalar(.64)
    if(id==='coati')node.scale.setScalar(1.23)
    node.add(rig);rig.position.y=.185
    if(brush&&id!=='hedgehog'){brush.position.z=-.207;rig.add(brush)}
    const legs=[]
    for(let i=0;i<4;i++){
      const leg=paw.clone();leg.position.set(i%2?.117:-.117,.145,i<2?.13:-.13)
      if(id==='dartfrog'&&i>=2)leg.scale.set(1.62,1,1.6)
      node.add(leg);legs.push(leg)
    }
    node.position.set(x,floor(x,z).floor,z);root.add(node)
    animals.push({rabbit:true,species:id,root:node,p:node.position,rig,legs,brush,key,hp:1,
      angle:x+z,target:x+z,v:0,vy:0,phase:0,wait:0})
  }
  let next=0,clock=0
  function update(p,dt,visible){
    root.visible=visible
    if(!visible||!dt)return
    clock+=dt
    for(let i=animals.length-1;i>=0;i--){
      const a=animals[i],q=a.p,d=Math.hypot(q.x-p.x,q.z-p.z)
      if(!a.hp||d>46){
        if(!a.hp)cooldown.set(a.key,clock+90)
        root.remove(a.root);animals.splice(i,1);continue
      }
      if(d<9)FieldBook.mark(a.species)
      const scared=d<4.6
      if(scared)a.target=Math.atan2(q.x-p.x,q.z-p.z)
      if((a.wait-=dt)<0){
        if(!scared)a.target=a.angle+(Math.random()-.5)*3
        a.wait=.6+Math.random()*2.2;a.walk=Math.random()<.54
      }
      const turn=a.target-a.angle
      a.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*9)
      const frog=a.species==='dartfrog'
      if(frog&&!a.vy&&clock>=(a.hopAt||0)&&(scared||a.walk)){
        a.vy=scared?3.2:2.1;a.hopAt=clock+(scared?.62:1.45)
      }
      const fast=a.species==='hedgehog'?1.65:3.85
      if(frog)a.v=a.vy?(scared?2.9:1.35):0
      else a.v+=((scared?fast:a.walk?.64:0)-a.v)*Math.min(1,dt*6)
      const x=q.x+Math.sin(a.angle)*a.v*dt,z=q.z+Math.cos(a.angle)*a.v*dt
      const g=floor(x,z)
      let ground=g.floor
      const oldFloor=a.vy?floor(q.x,q.z).floor:q.y
      if(g.waterDepth>.035||Math.abs(g.floor-oldFloor)>.39||g.id==='board'||blocked(x,z)){
        ground=oldFloor;a.target=a.angle+2.4;a.v=0;a.wait=.6
      }else{
        q.x=x;q.z=z
        a.phase+=a.v*dt*9
        if(scared&&a.species==='squirrel'&&q.y<=g.floor+.01&&a.v>2)a.vy=1.96
      }
      a.vy-=dt*12
      q.y=Math.max(ground,q.y+a.vy*dt)
      if(q.y===ground)a.vy=0
      a.root.rotation.y=a.angle
      a.rig.position.y=.19+Math.sin(a.phase*2)*.018*Math.min(1,a.v)
      a.rig.rotation.x=-a.vy*.14
      if(a.species==='coati'&&a.v<.1)a.rig.rotation.x+=.26+.12*Math.sin(clock*6)
      if(a.brush)a.brush.rotation.y=.42*Math.sin(a.phase*.55+clock)
      a.legs.forEach((leg,j)=>leg.rotation.x=frog?a.vy*.31:(j===0||j===3?1:-1)*Math.sin(a.phase)*Math.min(.78,a.v))
    }
    if(clock<next)return
    next=clock+.6
    const i=Math.floor(p.x/18),j=Math.floor(p.z/18)
    for(let u=i-2;u<=i+2;u++)for(let v=j-2;v<=j+2;v++){
      const key=u*8192+v,h=(Math.imul(u,73856093)^Math.imul(v,19349663))>>>0
      if(animals.length>=9||cooldown.get(key)>clock||animals.some(a=>a.key===key))continue
      const x=18*u+4+h%11,z=18*v+4+(h>>>8)%11,g=floor(x,z)
      const jungle=RainForest.deep(x,z,g.floor)
      if(jungle?h%4===0:h%3)continue
      if(g.floor<.44||g.floor>86||g.waterDepth>.02||g.id==='board'||blocked(x,z)||Math.hypot(x-p.x,z-p.z)>34)continue
      spawn(jungle?['coati','dartfrog','iguana'][(h>>>12)%3]:z>2430?'iguana':h%2?'squirrel':'hedgehog',x,z,key)
    }
  }
  return {update,animals}
}

// Short-lived, world-space strike arcs and wood chips.
function clubImpact(T,scene){
  const particles=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),56)
  particles.frustumCulled=false;particles.visible=false;scene.add(particles)
  const ink=new T.Color()
  for(let n=0;n<56;n++){
    const i=n%28
    particles.setColorAt(n,ink.setHex(i<12?0xffefac:i%2?0xf9aa42:0xcf6836))
  }
  const pose=new T.Object3D(),bursts=[]
  function hit(from,target){
    if(bursts.length===2)bursts.shift()
    bursts.push({p:target.p.clone(),angle:Math.atan2(target.p.x-from.x,target.p.z-from.z),age:0})
  }
  function tick(dt){
    let n=0
    for(const b of bursts){
      b.age+=dt
      const t=b.age
      if(t>.42)continue
      for(let i=0;i<28;i++){
        const arc=i<12
        if(arc&&t>.15)continue
        const a=b.angle+(arc?i*.12-1.09+t*6:i*2.4)
        const r=arc?-.64:t*(1.9+i%5*.57)
        const size=arc?.036*(1-t/.15):.073*(1-t/.42)
        pose.position.copy(b.p)
        pose.position.x+=Math.sin(a)*r;pose.position.z+=Math.cos(a)*r
        pose.position.y+=arc?.71+i*.048:.94+(i%6-1)*t-7*t*t
        pose.scale.set(arc?.113:size,size,arc?size:size*2.6)
        pose.rotation.set(arc?.28:t*8,a,arc?.44:t*13)
        pose.updateMatrix();particles.setMatrixAt(n++,pose.matrix)
      }
    }
    particles.visible=!!n
    if(n){particles.count=n;particles.instanceMatrix.needsUpdate=true}
    else bursts.length=0
  }
  return {hit,tick,particles}
}
