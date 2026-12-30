// Stable 18 m cells. Only cells around the walker keep live meshes.
function createForage(T,scene,art,ground,free,notify,habitat){
  const models={
    apple:art(({bud,rod})=>{
      bud(0xb85627,0,.146,0,.168,.16,.164)
      bud(0x65312a,.085,.188,.072,.089,.092,.081)
      bud(0x8c942d,-.06,.244,-.06,.078,.05,.079)
      rod(0x543329,[0,.262,0],[.041,.374,.03],.019)
    },'Гнилое яблоко'),
    hemp:art(({rod,tri})=>{
      rod(0x677535,[0,-.04,0],[0,1.08,0],.024)
      for(let j=0;j<7;j++){
        const a=j*2.4,y=.28+j*.115
        const base=[.17*Math.cos(a),y,.17*Math.sin(a)]
        rod(0x648337,[0,y-.12,0],base,.011)
        for(let i=-3;i<=3;i++){
          const b=a+i*.4,c=Math.cos(b),s=Math.sin(b),r=.32-.046*Math.abs(i)
          const tip=[base[0]+c*r,y+.13,base[2]+s*r]
          for(const k of [-1,1])tri(k<0?0x337044:0x83a635,base,[base[0]+c*r*.44+k*s*.036,y+.095,base[2]+s*r*.44-k*c*.036],tip)
        }
      }
    },'Конопля'),
    berry:art(({bud,rod})=>{
      for(let i=0;i<8;i++){
        const a=i*2.4,x=.28*Math.cos(a),z=.28*Math.sin(a),y=.16+i%3*.065
        rod(0x49552b,[0,-.06,0],[x,y,z],.022)
        bud(i%2?0x609132:0x326338,x,y,z,.22,.11,.14,0,-a,.47)
        bud(0xdb1237,x*.74,y+.092,z*.74,.079,.085,.079)
      }
    },'Клюква'),
    orchard:art(({bud,rod})=>{
      rod(0x673d2c,[0,-.4,0],[.16,1.67,0],.22)
      for(let i=0;i<7;i++){
        const a=i*2.4,x=1.14*Math.cos(a),z=1.14*Math.sin(a),y=2.1+i%3*.42
        rod(0x77412e,[.09,1.21,0],[x,y,z],.098)
        bud([0x477336,0x67912d,0x819d37][i%3],x,y,z,1.17,.9,1.09)
        bud(0x9aaa39,.64*x,y+.68,.64*z,.93,.69,.79)
        for(let j=0;j<3;j++)bud(j?0xcb3924:0xee8231,x*1.35+.44*Math.cos(a+j*2),y-.66+.17*j,z*1.36+.56*Math.sin(a+j*2),.128,.14,.12)
      }
    },'Яблоня')
  }
  const cells=new Map(),group=new T.Group()
  scene.add(group)
  let previous
  function plant(i,j){
    let seed=Math.imul(i,213791)^Math.imul(j,372031)^1607
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
    random();random()
    const rows=[],x=(i+.13+.74*random())*18,z=(j+.13+.74*random())*18,r=random()
    function add(kind,x,z,index){
      const id='crop:'+i+':'+j+':'+index
      const g=ground(x,z)
      if(!g||g.id==='board'||g.onTrail||g.waterDepth>.015||!Number.isFinite(g.floor)||g.floor>91||g.floor<.32)return
      if(!free(x,z,kind==='orchard'?1.5:.34))return
      const mesh=models[kind].clone()
      mesh.position.set(x,g.floor,z);mesh.rotation.y=x*3+z
      mesh.castShadow=true;group.add(mesh)
      rows.push({mesh,id,kind,p:mesh.position})
      return true
    }
    const biome=habitat(x,z)
    if(biome!=='bog'&&r<.065&&z>2070&&z<2510&&add('orchard',x,z,0)){
      const a=random()*6.28
      add('apple',x+Math.sin(a)*1.32,z+Math.cos(a)*1.32,1)
      if(random()<.45)add('apple',x-Math.sin(a),z-Math.cos(a),2)
    }else if(r<.16)add('apple',x,z,0)
    else if(biome&&r<.84){
      const crop=biome==='bog'?'berry':'hemp'
      add(crop,x,z,0)
      if(random()<.45)add(crop,x+.82,z+.55,1)
    }
    return rows
  }
  function update(p,enabled,visible){
    group.visible=visible
    if(!visible)return
    const x=Math.floor(p.x/18),z=Math.floor(p.z/18),cell=x+','+z
    if(cell!==previous){
      previous=cell
      const used=new Set()
      for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
        const key=i+','+j
        if(!cells.has(key))cells.set(key,plant(i,j))
        used.add(key)
      }
      for(const [key,rows] of cells)if(!used.has(key)){
        for(const row of rows)group.remove(row.mesh)
        cells.delete(key)
      }
    }
    for(const rows of cells.values())for(const {p:q,id,kind,mesh} of rows){
      const d=(p.x-q.x)**2+(p.z-q.z)**2
      const tree=kind==='orchard'
      mesh.visible=tree||(!Arsenal.state.opened[id]&&d<26*26)
      if(!mesh.visible||!enabled||Math.abs(q.y-p.y)>1.1)continue
      if(tree){
        if(d<100)FieldBook.mark('apple')
        if(d<.6**2){const a=Math.atan2(p.z-q.z,p.x-q.x);p.x=q.x+.6*Math.cos(a);p.z=q.z+.6*Math.sin(a)}
      }else if(d<1.38){
        Arsenal.state.opened[id]=true
        Arsenal.give(kind,1);mesh.visible=false
        notify('+1  '+Arsenal.catalog[kind][0])
        GearKit.sound('tick')
      }
    }
  }
  function hints(out){
    if(group.visible)for(const rows of cells.values())for(const row of rows)
      if(row.kind!=='orchard'&&row.mesh.visible)out.push(row.p)
  }
  return {update,hints}
}
