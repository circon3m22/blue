// Port-local metres, one home, trade and pair of destinations per resident.
const Townsfolk=(()=>{
  const {sin,cos,hypot,PI,abs,max,min}=Math
  const people=[
    ['Марта',0,'baker',0xb95638,0xffdb9c,[-25,-10],[-2,-30]],
    ['Бруно',1,'clock',0x375979,0xeae3cf,[-42,-30],[-5,-52]],
    ['Финн',2,'pots',0x60884c,0x743c2e,[-22,-29],[-39,-10]],
    ['Оливия',3,'herbs',0x506952,0xd97536,[-7,-9],[4,-49]],
    ['Тео',4,'sailor',0x265876,0xece1cf,[2,-9],[40,-10]],
    ['Грета',5,'milk',0x9e3951,0x693935,[20,-10],[2,-30]],
    ['Лукас',6,'music',0x7d486a,0xe19857,[16,-30],[1,-48]],
    ['Лея',7,'book',0x457a80,0x63362a,[-15,-55],[-3,-80]],
    ['Морис',8,'lamp',0x28504b,0xc0ad94,[-51,-55],[-65,-11]],
    ['Лина',9,'sew',0x965680,0xf7ba68,[-12,-30],[-6,-52]],
    ['Ян',10,'survey',0xb57d2f,0x613326,[13,-30],[1,-54]],
    ['Роза',12,'flowers',0x397d66,0xcd643b,[31,-30],[50,-55]],
    ['Поль',15,'apple',0xc05132,0xc9a073,[-16,-80],[0,-58]],
    ['Сильва',17,'honey',0xb0782d,0x764331,[30,-80],[8,-55]],
    ['Альдо',26,'repair',0x3f6282,0xdbd6b7,[68,-10],[56,-29]],
    ['Лотта',30,'post',0x9e4034,0x593638,[77,-55],[39,-80]],
    ['Феликс',36,'stars',0x455487,0xffe6b2,[0,-104],[12,-80]],
    ['Хлоя',38,'seed',0x4b7758,0xc17547,[34,-104],[56,-80]]
  ]
  function model(T,art,row,id){
    const [name,,job,coat,hair]=row
    const rig=new T.Group(),body=new T.Group(),legs=[],arms=[]
    rig.name=name;rig.add(body);rig.scale.setScalar(.91+.034*(id%5))
    const skin=[0xf1ad74,0xcf835f,0xf5bd8c,0xaf624a][id%4],brown=0x533332,ink=0x282134,brass=0xf9bd54
    const scarf=[0xf0af42,0xc44236,0x9ad0c7,0xf7dda8][id%4],braid=id%2===1&&id!==1||id===0
    const piece=(parent,x,y,z,draw)=>{
      const obj=art(draw,name);obj.position.set(x,y,z);parent.add(obj);return obj
    }
    const head=piece(body,0,1.05,0,({bud,pole,box,cone,rod})=>{
      bud(skin,0,.053,0,.384,.383,.341)
      bud(hair,0,.1,-.169,.397,.38,.285)
      for(const d of [-1,1]){
        bud(skin,d*.367,.024,0,.098,.137,.101)
        bud(0xce684f,d*.397,.032,.039,.037,.078,.069)
        bud(0xe68269,d*.199,-.007,.266,.112,.061,.041)
        bud(ink,d*.148,.091,.314,.067,.088,.034)
        bud(0xfff5e5,d*.143,.113,.349,.023,.025,.013)
        bud(brown,d*.155,.196,.291,.105,.032,.043,0,0,d*.19)
        for(let l=0;l<4;l++){
          if(braid)bud(hair,d*(.321+.018*sin(l*3)),.078-l*.114,.111,.102,.107,.099)
          else bud(hair,d*(.253-.047*l),-.086-.074*l,.18+.033*l,.131,.162,.13)
        }
        if(braid)bud(scarf,d*.326,-.296,.113,.104,.046,.094)
        else bud(hair,d*.113,-.062,.364,.153,.067,.071,0,0,-d*.27)
        if(id%3===1){
          for(let j=0;j<12;j++){
            const p=a=>[d*.151+.104*cos(a),.084+.1*sin(a),.365]
            rod(brass,p(j*PI/6),p((j+1)*PI/6),.012)
          }
          box(brass,0,.087,.367,.1,.019,.021)
        }
      }
      bud(0xf3976b,0,.012,.357,.113,.086,.099)
      bud(ink,0,-.106,.324,.071,.028,.028)
      if(!braid)bud(hair,0,-.237,.257,.175,.172+id%3*.034,.134)
      const brim=job==='baker'?0xffe7c4:coat
      pole(brim,0,.294,0,.442,.152,.421)
      pole(scarf,0,.239,0,.438,.046,.425)
      if(job==='baker')for(let j=-1;j<2;j++)bud(brim,j*.212,.498,0,.241,.205,.317)
      else if(id%4===0){
        pole(coat,0,.418,0,.363,.217,.34)
        pole(brass,0,.305,0,.51,.052,.506)
      }else{
        cone(coat,.045,.58,-.06,.412,.63+id%3*.084,.398,-.21,0,-.14)
        bud(scarf,.102,.891+id%3*.043,-.119,.083,.086,.083)
      }
      box(brass,0,.314,.421,.084,.085,.025,0,0,.785)
    })
    piece(body,0,.622,0,({bud,pole,box})=>{
      bud(coat,0,0,0,.317,.375,.264)
      pole(coat,0,-.153,0,.325,.206,.28)
      pole(scarf,0,.227,0,.298,.103,.25)
      pole(brown,0,-.126,0,.337,.086,.285);box(brass,0,-.124,.289,.132,.093,.027)
      for(let j=0;j<3;j++)bud(brass,0,.137-j*.086,.265,.022,.023,.014)
      box(brown,0,0,-.247,.42,.366,.18)
      box(0xa06239,0,.068,-.345,.44,.144,.048)
      box(brass,0,.017,-.376,.075,.078,.017)
    })
    for(const d of [-1,1]){
      legs.push(piece(rig,.158*d,.412,0,({bud,pole,box})=>{
        pole(ink,0,-.146,0,.098,.282,.097)
        pole(brown,0,-.249,0,.121,.155,.112)
        bud(brown,0,-.326,.056,.132,.09,.19)
        box(ink,0,-.382,.052,.231,.054,.299)
      }))
      arms.push(piece(body,d*.304,.774,0,({bud,pole,box,rod})=>{
        bud(coat,0,-.122,0,.117,.209,.123)
        pole(scarf,0,-.248,0,.106,.08,.105)
        bud(skin,0,-.339,.014,.1,.117,.095)
        if(d<0)return
        const stick=(c,r,len)=>rod(c,[0,-.34,-.064],[.05,-.34,len],r)
        if(['flowers','herbs','seed'].includes(job)){
          for(let j=-1;j<=1;j++){
            rod(0x407042,[0,-.34,0],[j*.133,-.34,.4],.021)
            bud(job==='herbs'?0x7faf48:j?0xff7357:0xffdd52,j*.133,-.34,.408,.098,.124,.091)
          }
        }else if(job==='music'){
          bud(0xbe733d,0,-.42,.09,.176,.25,.088);stick(brown,.048,.61)
          bud(ink,0,-.38,.19,.072,.077,.022)
          for(let j=-1;j<=1;j++)rod(brass,[j*.022,-.55,.18],[j*.022,-.32,.56],.005)
        }else if(['repair','clock','lamp','survey','stars'].includes(job)){
          stick(brown,.041,.46)
          if(job==='lamp'){
            box(brass,.04,-.35,.35,.2,.26,.23)
            box(ink,.04,-.35,.49,.22,.28,.044)
          }else if(job==='survey'||job==='stars')stick(brass,.082,.55)
          else box(0x79767c,.05,-.34,.408,.29,.15,.13)
        }else if(['book','post','sew'].includes(job)){
          box(job==='post'?0xffe4b7:0x8e3932,0,-.39,.133,.28,.067,.395)
          box(brass,0,-.44,.14,.08,.04,.074)
        }else{
          pole(0x8c4e30,0,-.385,.145,.165,.161,.159)
          for(let j=-1;j<=1;j++)bud(job==='apple'?0xd84333:job==='milk'?0xfdf1d1:job==='pots'?0xaf5032:brass,j*.074,-.432,.17,.078,.098,.168)
        }
      }))
    }
    return {rig,strike(t){
      const swing=max(0,min(1,(t-.44)*4))
      body.rotation.y=.62-1.42*swing
      body.rotation.x=-.24+.63*swing
      arms[1].rotation.x=-2.9+1.75*swing
      arms[0].rotation.x=-.34-.72*swing
      head.rotation.y=-body.rotation.y*.65
    },pose(t,walk,work,look){
      const step=sin(t),swing=work*sin(t*.71)
      body.position.y=abs(step)*walk*.051+.012*cos(t*.43)
      body.rotation.y=step*walk*.12;body.rotation.x=work*(.16+.1*swing)
      head.rotation.y=look+.17*sin(t*.18);head.rotation.z=.036*sin(t*.26)
      legs[0].rotation.x=step*walk*.59;legs[1].rotation.x=-legs[0].rotation.x
      arms[0].rotation.x=-.19-step*walk*.39-.57*work
      arms[1].rotation.x=-.73+step*walk*.23-work*.42+swing*(job==='repair'||job==='clock'?.69:.29)
    }}
  }
  // Bake one walkable graph for the town. Each agent reuses routes between
  // stops. Buildings are clipped in their own rotated coordinate frame.
  function network(H,solids,walls){
    const W=200,key=(x,z)=>Math.round(x)+100+(Math.round(z)+130)*W
    const point=k=>[k%W-100,Math.floor(k/W)-130]
    const open=new Uint8Array(W*143)
    const stamp=(x,z,r,d,a,value)=>{
      const range=Math.ceil(hypot(r,d)),c=cos(a),s=sin(a)
      for(let u=Math.round(x)-range;u<=x+range;u++)for(let v=Math.round(z)-range;v<=z+range;v++){
        if(abs((u-x)*c-(v-z)*s)<=r&&abs((u-x)*s+(v-z)*c)<=d)open[key(u,v)]=value
      }
    }
    for(const [w,...points] of H.roads)for(let j=1;j<points.length;j++){
      const [x,z]=points[j-1],[u,v]=points[j]
      if(z>0||v>0)continue
      stamp((x+u)/2,(z+v)/2,hypot(u-x,v-z)/2+.7,w*.45+.32,Math.atan2(z-v,u-x),1)
    }
    for(const [x,z,w,d] of H.squares)stamp(x,z,w/2-.45,d/2-.45,0,1)
    for(const [x,z,r,l,a] of walls)stamp(x,z,r+.43,l+.43,a,0)
    for(const [x,z,r] of solids)stamp(x,z,r+.38,r+.38,0,0)
    const queue=new Int32Array(open.length),prev=new Int32Array(open.length)
    function route(start,end){
      prev.fill(-1)
      let n=1
      prev[start]=queue[0]=start
      for(let j=0;j<n;j++){
        const k=queue[j]
        if(k===end)break
        for(const d of [1,-1,W,-W,W+1,W-1,1-W,-1-W]){
          const next=k+d
          if(!open[next]||prev[next]!==-1)continue
          if(abs(d)!==1&&abs(d)!==W&&(!open[k+Math.sign(d)*W]||!open[next-Math.sign(d)*W]))continue
          prev[next]=k;queue[n++]=next
        }
      }
      if(end==null)return queue.slice(0,n)
      const path=[]
      for(let k=end;k!==start&&k>=0;k=prev[k])path.push(point(k))
      return path.reverse()
    }
    const cells=route(key(0,-29),null)
    function nearest([x,z]){
      let best=Infinity,cell
      for(const k of cells){
        const dx=k%W-100-x,dz=Math.floor(k/W)-130-z,d=dx*dx+dz*dz
        if(d<best){best=d;cell=k}
      }
      return cell
    }
    return {path:(a,b)=>route(nearest(a),nearest(b)),snap:p=>point(nearest(p)),count:cells.length}
  }
  function create(T,parent,art,H,ground,solids,walls,sky,random=Math.random){
    const layer=new T.Group();layer.name='Жители Ракушек';parent.add(layer)
    let graph,previous=0,time=0,nextEvent=18,event=null
    const residents=[],visiting=new Set()
    const floor=(x,z)=>H.paving(x,z)??ground(x,z)
    const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1])
    function init(){
      graph=network(H,solids,walls)
      for(const [i,row] of people.entries()){
        const h=H.homes[row[1]],door=H.town(h,h.door,h.l),outside=H.town(h,h.door,h.l+1.15)
        const inside=H.town(h,h.door,h.l-1.11)
        const work=graph.snap(row[5]),errand=graph.snap(row[6])
        const paths=[graph.path(outside,work),graph.path(work,errand),graph.path(errand,outside)]
        if(!paths[1].length)paths[1].push(errand)
        paths[0].unshift(door,outside)
        paths[2].push(outside,door,inside)
        const leg=i%3,points=paths[leg]
        const index=Math.min(points.length-1,Math.floor(points.length*random()*.8))
        residents.push({i,h,row,paths,leg,index,x:points[index][0],z:points[index][1],angle:0,walk:0,wait:0,door,inside,
          speed:1.04+random()*.72,work,errand,steps:0})
      }
    }
    // A passing band, a seed exchange and a floating lantern procession.
    const lanterns=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffbc53}),36)
    const transform=new T.Object3D()
    lanterns.visible=false;lanterns.frustumCulled=false;layer.add(lanterns)
    function festivities(){
      if(event&&time>event.end)event=null
      if(time>=nextEvent){
        const k=sky.rain.x>.35?3:sky.solar.z>.5?2:Math.floor(random()*3)
        const centre=[[1,-48],[1,-80],[0,-9],[-22,-30]][k]
        event={k,centre,start:time,end:time+44}
        nextEvent=time+69+random()*54
        const ids=[[6,0,1,3,7],[11,12,13,16,17],[4,2,5,8,14],[2,3,9,10,7]][k]
        ids.forEach((id,j)=>{
          const a=residents[id]
          if(a.indoor||distance([a.x,a.z],centre)>55)return
          const at=graph.snap([centre[0]+sin(j*2.4)*2,centre[1]+cos(j*2.4)*2])
          const path=graph.path([a.x,a.z],at)
          if(path.length>0&&path.length<54){
            a.outing={path,back:path.slice(0,-1).reverse().concat([[a.x,a.z]]),index:0,returning:false}
            a.wait=0
          }
        })
      }
      lanterns.visible=event?.k===2
      if(!lanterns.visible)return
      const t=time-event.start
      for(let j=0;j<36;j++){
        const u=(t+j*1.9)%12
        transform.position.set((j%9-4)*1.41+sin(j+u),2.72+u*.86,-8+cos(j*2.4)*1.42+u*.19)
        transform.scale.set(.152,.245,.152).multiplyScalar(min(1,u,12-u,max(0,event.end-time)))
        transform.rotation.y=u;transform.updateMatrix();lanterns.setMatrixAt(j,transform.matrix)
      }
      lanterns.instanceMatrix.needsUpdate=true
    }
    const tune=[0,7,10,14,12,10,7,null,3,7,12,15,14,null,10,7,-2,5,9,12,10,9,5,null,0,7,10,14,12,7,0,null]
    // Only direct attacks provoke residents. They never enter the aim-assist list.
    let counter=null
    const counterCue=new T.Mesh(new T.RingGeometry(.92,1,40),new T.MeshBasicMaterial({color:0xff5331,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide}));
    counterCue.rotation.x=-Math.PI/2;counterCue.scale.setScalar(2.15);counterCue.visible=false;layer.add(counterCue);
    function* targets(){
      if(!layer.visible)return
      for(const a of residents){
        if(!a.body?.rig.visible||(a.indoor?a.h!==H.room:!!H.room))continue
        a.p??=new T.Vector3()
        a.body.rig.getWorldPosition(a.p)
        a.civilian=true
        yield a
      }
    }
    function resetFight(){counter=null;counterCue.visible=false}
    function provoke(a){
      if(counter)return false
      counter={a,age:0,room:H.room};return true
    }
    function retaliate(dt,hero,trace){
      if(!counter)return false
      const {a,room}=counter
      if(room!==H.room||!layer.visible||!a.body?.rig.visible||hero.distanceTo(a.p)>6){resetFight();return false}
      counter.age+=dt
      const rig=a.body.rig,local=layer.worldToLocal(hero.clone())
      rig.rotation.y=Math.atan2(local.x-a.x,local.z-a.z)
      counterCue.visible=true;counterCue.position.copy(rig.position);counterCue.position.y+=.10;
      counterCue.material.color.setHex(counter.age>.5?0xffdb53:0xff5331);
      rig?.updateMatrixWorld?.();a.body.strike(Math.min(1,counter.age/.72));
      if(counter.age<.72)return false
      const from=a.p.clone(),to=hero.clone();from.y+=.65;to.y+=.55;
      const hit=Math.hypot(a.p.x-hero.x,a.p.z-hero.z)<2.15&&Math.abs(a.p.y-hero.y)<1.4&&(!trace||trace(from,to));
      resetFight();return hit?a.p:false
    }
    function advance(a,dt,eye){
      if(counter?.a===a)return
      const o=a.outing,points=o?o.path:a.paths[a.leg],j=o?o.index:a.index
      const resting=a.wait>0
      if(resting)a.wait-=dt
      else if(j>=points.length){
        if(o){
          if(!o.returning){
            o.returning=true;o.path=o.back;o.index=0;a.wait=6+random()*7
          }else a.outing=null
        }else{
          a.wait=(a.leg===2?9:5)+random()*8
          a.leg=(a.leg+1)%3;a.index=0
        }
      }else{
        const dx=points[j][0]-a.x,dz=points[j][1]-a.z,d=hypot(dx,dz)
        const speed=a.speed*(sky.rain.x>.35?1.46:1)
        const step=min(d,dt*speed)
        if(d>.0001){
          a.x+=dx*step/d;a.z+=dz*step/d;a.steps+=step
          const turn=Math.atan2(dx,dz)-a.angle
          a.angle+=Math.atan2(sin(turn),cos(turn))*min(1,dt*10)
        }
        if(d<=step+.0001){if(o)o.index++;else a.index++}
      }
      const {x,z,h}=a
      const dist=hypot(x-a.door[0],z-a.door[1])
      if(!resting&&dist<1.6)visiting.add(h)
      a.indoor=dist<1.4&&H.local(h,x,z)[1]<h.l
      const show=a.indoor?H.room===h:!H.room&&hypot(eye.x-x,eye.z-z)<48
      if(!show){if(a.body)a.body.rig.visible=false;return}
      if(!a.body){a.body=model(T,art,a.row,a.i);layer.add(a.body.rig)}
      const mesh=a.body.rig;mesh.visible=true
      const y=floor(x,z),blend=max(0,min(1,(1.26-dist)*1.4))
      mesh.position.set(x,a.indoor?h.base+.115:y+(h.base+.115-y)*blend,z)
      mesh.rotation.y=a.angle
      a.walk+=(Number(!resting)-a.walk)*min(1,dt*9)
      const work=resting&&!a.indoor
      const job=a.row[2],beat=Math.floor(time/.24)
      if(work&&job==='music'&&beat!==a.beat){
        a.beat=beat
        const note=tune[beat%tune.length],volume=max(0,1-hypot(eye.x-x,eye.z-z)/23)
        if(volume>.01&&note!==null)H.playNote?.(note,volume)
      }
      const pace=job==='music'?9.22:job==='repair'||job==='clock'?6:job==='book'?1.2:3
      a.body.pose(a.steps*5+time*(work?pace:1.15)+a.i,a.walk,work?1:0,work?.28*sin(time+a.i):0)
    }
    function tick(eye,now){
      const dt=min(.12,max(0,now-previous));previous=now
      layer.visible=abs(eye.x)<138&&eye.z<62&&eye.z> -164&&eye.y<82
      if(!layer.visible)return
      if(!graph)init()
      time+=dt;visiting.clear();festivities()
      for(const a of residents)advance(a,dt,eye)
    }
    return {tick,visiting,residents,targets,provoke,retaliate,resetFight,get event(){return event},get graph(){return graph}}
  }
  return {create,people,network,model}
})()
