// Южная бухта · 01. Progress is independent of combat resets and journal pins.
function createRescue(T,scene,shore,floor,audio,canAct){
  const key='korda.rescue.1',root=new T.Group(),panel=document.getElementById('rescue')
  const label=panel.querySelector('span'),arrow=panel.querySelector('i'),action=panel.querySelector('button')
  const replay=document.getElementById('rescueReplay')
  let mask=0,current=null,reachable=false,until=0,message='',clock=0,flareAt=-10
  try{mask=Number(localStorage.getItem(key))&15}catch{}
  if(mask!==15)mask&=7
  scene.add(root)
  const cube=new T.BoxGeometry(),paint=new Map()
  function part(group,color,x,y,z,w,h,d){
    if(!paint.has(color))paint.set(color,new T.MeshLambertMaterial({color}))
    const mesh=new T.Mesh(cube,paint.get(color))
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh)
    return mesh
  }
  const cream=0xffefb4,red=0xe73529,iron=0x263249
  function objective(x,depth,bit){
    const group=new T.Group(),z=shore(x)-depth,station=bit===8
    group.position.set(x,floor(x,z),z);root.add(group)
    if(station){
      for(let j=0;j<10;j++)part(group,j%2?red:cream,0,.26+j*.5,0,.14,.53,.14)
      for(const s of [-1,1]){
        part(group,iron,s*.41,1.08,0,.07,2.4,.07).rotation.z=s*.36
        part(group,iron,0,1.08,s*.41,.07,2.4,.07).rotation.x=-s*.36
      }
      for(const y of [3.8,4.35,4.9])part(group,iron,0,y,0,1.27,.065,.09)
      part(group,iron,0,.96,0,1.23,.84,.72)
      for(const s of [-1,1]){
        part(group,0x33cead,-.17,1.08,s*.37,.61,.27,.03)
        part(group,red,.35,1.08,s*.38,.17,.17,.05)
        for(let i=0;i<5;i++)part(group,cream,i*.19-.38,.77,s*.37,.08,.08,.05)
      }
    }else{
      group.rotation.y=bit*.37
      part(group,0xff882b,0,.38,0,.98,.74,.87)
      for(const s of [-1,1]){
        part(group,iron,s*.35,.38,0,.072,.8,.91)
        part(group,0x97411c,0,.38+s*.32,0,1,.063,.89)
        part(group,cream,0,.4,s*.448,.51,.5,.03)
        part(group,red,0,.4,s*.47,.35,.105,.023)
        part(group,red,0,.4,s*.47,.105,.35,.023)
      }
      part(group,cream,0,.762,0,.49,.032,.49)
      part(group,red,0,.79,0,.34,.031,.1)
      part(group,red,0,.79,0,.1,.031,.34)
    }
    const pin=new T.Mesh(new T.OctahedronGeometry(.215),new T.MeshBasicMaterial({color:0xffdf48}))
    group.add(pin)
    return {bit,group,pin,station,pos:group.position}
  }
  const points=[objective(1084,7,1),objective(1063,5,2),objective(1103,8,4),objective(1080,25,8)]
  const tower=points[3],sparks=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xffb93c}),64)
  const particle=new T.Object3D()
  sparks.frustumCulled=false;root.add(sparks)
  function save(){
    try{localStorage.setItem(key,String(mask))}catch{}
    replay.hidden=mask!==15
  }
  replay.hidden=mask!==15
  replay.onclick=()=>{mask=0;until=0;flareAt=-10;save();document.getElementById('southResume').click()}
  function remaining(){
    return points.filter(p=>p.station?mask===7:!(mask&p.bit))
  }
  function act(){
    if(!reachable||!current||!canAct()||panel.hidden)return
    mask|=current.bit
    reachable=false;action.hidden=true
    audio.play('signal',current.pos,.36,current.station?1:1.28)
    if(mask===15){
      flareAt=clock
      message='01 · Груз спасён! Скебоб видит сигнал и идёт в бухту.'
    }else message=mask===7?'Все лекарства собраны. Зажги сигнальную ракету у мачты.':'Ящик спасён! Ищи следующий у воды.'
    until=clock+(mask===15?6:2.4)
    current=null;save()
  }
  action.onclick=act
  addEventListener('keydown',e=>{
    if(e.code==='KeyE'&&!e.repeat&&reachable&&canAct()){e.preventDefault();act()}
  })
  function update(p,heading,time,active){
    root.visible=active
    panel.hidden=!active
    if(!active){reachable=false;return}
    clock=time
    const age=time-flareAt
    sparks.visible=age<5
    if(sparks.visible){
      for(let i=0;i<sparks.count;i++){
        const t=Math.max(0,age-i*.009),r=Math.max(0,t-1.6),a=i*2.4
        particle.position.copy(tower.pos)
        particle.position.x+=r*Math.cos(a)*2.1
        particle.position.z+=r*Math.sin(a)*2.1
        particle.position.y+=5+Math.min(t,1.6)*8-r*r*1.35
        particle.scale.setScalar(.115*(1-age/5))
        particle.updateMatrix();sparks.setMatrixAt(i,particle.matrix)
      }
      sparks.instanceMatrix.needsUpdate=true
    }
    const targets=remaining()
    current=null
    let range=Infinity
    for(const obj of points){
      obj.group.visible=obj.station||targets.includes(obj)
      obj.pin.visible=targets.includes(obj)
      obj.pin.rotation.y=time*2
      obj.pin.position.y=(obj.station?2.45:1.42)+Math.sin(time*3)*.094
      const d=Math.hypot(obj.pos.x-p.x,obj.pos.z-p.z)
      if(obj.pin.visible&&d<range){range=d;current=obj}
    }
    reachable=!!current&&range<2.38&&Math.abs(p.y-current.pos.y)<2.5
    panel.hidden=(!current&&time>=until)||range>100&&!!current
    action.hidden=!reachable;arrow.hidden=!current||reachable
    if(panel.hidden)return
    const count=3-targets.filter(o=>!o.station).length
    if(reachable)action.textContent=current.station?'E · Передать сигнал':'E · Забрать ящик'
    if(current)arrow.style.transform='rotate('+(Math.atan2(current.pos.x-p.x,p.z-current.pos.z)-heading)+'rad)'
    const task=mask===7?'Мачта на пляже':'01 · Лекарства '+count+'/3'
    const line=time<until?message:task+' · '+Math.ceil(range)+' м'
    if(label.textContent!==line)label.textContent=line
  }
  function chart(ctx,sx,sy,rx,ry){
    for(const {pos} of remaining()){
      const x=sx(rx(pos.x)),y=sy(ry(pos.z))
      ctx.fillStyle='#622e36';ctx.fillRect(x-6,y-6,13,13)
      ctx.fillStyle='#fff5cf';ctx.fillRect(x-5,y-5,11,11)
      ctx.fillStyle='#eb4328';ctx.fillRect(x-4,y-1,9,3);ctx.fillRect(x-1,y-4,3,9)
    }
  }
  return {update,chart}
}
