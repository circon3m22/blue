// One small, authored household reward per reachable residence. These stable
// IDs belong to the save's existing Arsenal.opened dictionary, not to world
// mesh instance IDs, player proximity, random seeds or frame counters.
const HouseLoot=(()=>{
  // Values are deliberately modest: domestic materials, one doubloon, a
  // handful of cartridges. A few useful supply chests reward exploration.
  const table={
    port:[
      'a2','coin','h1','b2','s5','a1','a2','coin','food','h2',
      'coin','a2','b2','b2','coin','a1','coin','h1','a2','b1',
      'm4','coin',null,null,null,'s5','m3','coin','h2','coin',
      'coin','coin','b2','h2','s5','m3','h1','m3','b2','m6c',
      'h2','m3','s5','h1','a2','b2','coin','a2','h1'
    ],
    // The seven waterfront huts are homes/shops, not repeatable dispensers.
    cove:['h2','b2','coin','m3','fire6','a2','h2'],
    cedar:['s5','h2','b2','m5','a2','a2','h2','frag6','h2','m3'],
    forest:['s5','a2','m4'],
    beach:['a2','m3','h1','coin','m3','b2','s5']
  }
  for(const rows of Object.values(table))Object.freeze(rows)
  Object.freeze(table)
  const boxes={
    s5:{ammo:5,smoke:1},
    food:{apple:2,berry:2},
    m6c:{ammo:6},
    fire6:{ammo:6,fire:1},
    frag6:{ammo:6,frag:1}
  }
  const names={a:'apple',b:'berry',h:'hemp',m:'ammo'}
  const models={a:'houseApple',b:'houseBerry',h:'houseHemp',m:'drop'}
  const key=(kind,index)=>'house-loot-v1:'+kind+':'+index
  function reward(kind,index){
    const code=table[kind]?.[index]
    if(!code)return null
    if(code==='coin')return {id:key(kind,index),type:'drop',model:'houseCoin',items:{},prize:'Дублон'}
    if(Object.hasOwn(boxes,code))return {id:key(kind,index),type:'chest',model:'chest',items:{...boxes[code]}}
    return {id:key(kind,index),type:'drop',model:models[code[0]],items:{[names[code[0]]]:Number(code.slice(1))}}
  }
  function locator({Harbour,Fl,Nf,Cove,Cedar,cedarRoom,Wilds,beach}){
    const cache=new WeakMap()
    const {abs}=Math
    function spot(h,kind,index,point,y){
      if(cache.has(h))return cache.get(h)
      const loot=reward(kind,index)
      if(!loot)return null
      const x=.38*(index%2?1:-1)
      const depth=kind==='port'?(h.i===25?.55:-h.l+(h.multi?2.36:1.24)):.16
      const [a,z]=point(x,depth),[dx,dz]=point(-x,depth)
      const label=h.name||h.room||h.label||(kind==='beach'?'Береговой дом '+(index+1):'Дом '+(index+1))
      const item={...loot,x:a,y:y+.025,z,detail:{x:dx,y:y+.018,z:dz,kind,index,label}}

      cache.set(h,item)
      return item
    }
    function find(p){
      const h=Harbour.room
      if(h?.name==="Чёрный прилив")return null // The cellar hatch owns the interaction here.
      if(h&&!h.ruin&&h.level<.3&&abs(p.y-h.base-.115)<1.02){
        const [u,v]=Harbour.local(h,...Nf(p.x,p.z))
        if(abs(u)<h.r-.12&&abs(v)<h.l-.12)
          return spot(h,'port',h.i,(x,z)=>Fl(...Harbour.town(h,x,z)),h.base+.115)
      }
      const cove=Cove.nearby(p.x,p.z)&&Cove.room(p.x,p.z)
      if(cove&&abs(p.y-Cove.deck)<1.02)
        return spot(cove,'cove',cove.id,(x,z)=>[cove.x+x*cove.dir,cove.z+z*cove.dir],Cove.deck)
      const north=Cedar.near(p.x,p.z)&&cedarRoom(p.x,p.z)
      if(north&&abs(p.y-north.y-.105)<1.02)
        return spot(north,'cedar',north.i,(x,z)=>[Cedar.X+north.x+x*north.c+z*north.s,Cedar.Z+north.z-x*north.s+z*north.c],north.y+.105)
      const forest=Wilds.room(p)
      if(forest&&abs(p.y-forest.y)<1.02)
        return spot(forest,'forest',forest.id,(x,z)=>[forest.x+x,forest.z+z],forest.y)
      // The beach walker has a separate rotated/scaled floor and the actual
      // door cutaway. Use exactly its interior footprint, never the roof.
      const homes=beach()
      for(let i=0;i<homes.length;i++){
        const home=homes[i]
        if(abs(p.x-home.x)>4||abs(p.z-home.z)>4||abs(p.y-home.y-.641)>1.02)continue
        const [u,v]=home.local(p.x,p.z)
        if(abs(u)<1.79&&v>-1.42&&v<1.53)
          return spot(home,'beach',i,home.point,home.y+.641)
      }
      return null
    }
    return find
  }
  return {table,key,reward,locator}
})()
