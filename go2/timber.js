// The renderers share a world-space key, so swapping LOD, camera or player
// controller cannot bring a fallen tree back. No per-tree work far from play.
globalThis.createTimber=function createTimber(T,scene,floor,sound,history){
  const {sin,cos,PI,min,max,hypot}=Math
  const nearby=new Map(),cuts=new Map(),down=new Set(Array.isArray(history?.ids)?history.ids.filter(Number.isSafeInteger):[]),motion=new Map(),remains=[],stumps=new Map()
  const key=(x,z)=>Math.round(x*64)*1048576+Math.round(z*64)
  const pivot=new T.Vector3(),axis=new T.Vector3(),tmp=new T.Object3D(),color=new T.Color()
  const wood=new T.MeshLambertMaterial({color:0x754133,flatShading:true})
  const cut=new T.MeshLambertMaterial({color:0xffc478})
  const trunk=new T.CylinderGeometry(.82,1,1,9),ring=new T.CylinderGeometry(.74,.82,.025,9)
  const chips=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),192)
  chips.frustumCulled=false;chips.visible=false;scene.add(chips)
  const bits=[],bark=[0x633626,0xbe7743,0xffd591],leaf=[0x31743a,0x829c28,0xd1d851]
  let focus=null,time=0
  function removed(x,z){return down.size>0&&down.has(key(x,z))}
  function observe(source,matrix,r=.26){
    const e=matrix.elements,x=e[12],z=e[14]
    if(!focus||Math.abs(x-focus.x)>28||Math.abs(z-focus.z)>28)return removed(x,z)
    const id=key(x,z)
    if(down.has(id)){if(!motion.has(id)&&!stumps.has(id))restore(id,x,z,r);return true}
    let tree=nearby.get(id)
    if(!tree){
      tree={id,x,z,y:e[13],matrix:matrix.clone(),source,r}
      nearby.set(id,tree)
    }
    tree.seen=time
    return motion.has(id)
  }
  function wetland(row,model){
    if(removed(row.x,row.z)){if(focus&&hypot(row.x-focus.x,row.z-focus.z)<25&&!motion.has(key(row.x,row.z))&&!stumps.has(key(row.x,row.z)))restore(key(row.x,row.z),row.x,row.z,row.collar);return true}
    if(!model||!focus||Math.abs(row.x-focus.x)>25||Math.abs(row.z-focus.z)>25)return false
    tmp.position.set(row.x,row.y,row.z);tmp.rotation.set(0,row.rotation,0)
    tmp.scale.setScalar(row.scale);tmp.updateMatrix()
    return observe(model,tmp.matrix,row.collar)
  }
  function spray(p,count,leaves=false){
    for(let i=0;i<count;i++){
      const a=i*2.4+time,v=.75+Math.random()*(leaves?4:2.35)
      bits.push({x:p.x,y:p.y,z:p.z,vx:cos(a)*v,vz:sin(a)*v,vy:1+Math.random()*3.7,
        born:time,leaves,c:(leaves?leaf:bark)[i%3],size:leaves?.17:.078})
    }
    if(bits.length>chips.instanceMatrix.count)bits.splice(0,bits.length-chips.instanceMatrix.count)
  }
  function piece(base,shape,mat,x,y,z,w,h,d){
    const mesh=new T.Mesh(shape,mat)
    mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
    mesh.castShadow=mesh.receiveShadow=true;base.add(mesh)
    return mesh
  }
  function stumpAt(x,z,r){
    const stump=new T.Group();scene.add(stump)
    stump.position.set(x,floor(x,z),z);
    piece(stump,trunk,wood,0,.136,0,r,.413,r)
    piece(stump,ring,cut,0,.347,0,r,1,r)
    for(let i=0;i<5;i++){
      const a=i*2.4
      piece(stump,trunk,i%2?wood:cut,r*.67*cos(a),.348,r*.67*sin(a),.037,.13+.08*sin(i),.04).rotation.z=.28*sin(a)
    }
    return stump;
  }
  function keep(id,stump){
    stumps.set(id,stump);remains.push({id,stump,start:time});
    if(remains.length>52){const old=remains.shift();stumps.delete(old.id);old.stump.removeFromParent()}
  }
  function restore(id,x,z,r){keep(id,stumpAt(x,z,min(.37,max(.145,Number(r)||.26))))}
  function hit(tree,dx,dz,blast){
    const {id,x,z,source,matrix}=tree
    if(down.has(id))return
    const base=floor(x,z),r=min(.37,max(.145,tree.r))
    let state=motion.get(id)
    if(!state){
      const root=new T.Group()
      const treeBody=source.isMesh?new T.Mesh(source.geometry,source.material):source.clone(true)
      treeBody.applyMatrix4(matrix)
      root.position.set(x,base+.34,z)
      treeBody.position.sub(root.position)
      treeBody.castShadow=treeBody.receiveShadow=true;root.add(treeBody);scene.add(root)
      const bounds=new T.Box3().setFromObject(root)
      state={root,height:max(2,min(14,bounds.max.y-base)),r};motion.set(id,state)
    }
    const distance=hypot(dx,dz)||1
    state.dx=dx/distance;state.dz=dz/distance;state.start=time
    const count=(cuts.get(id)||0)+1
    cuts.set(id,count)
    spray(pivot.set(x,base+.66,z),blast?18:6)
    if(!blast&&count<5)return
    down.add(id);cuts.delete(id);history?.record?.(id)
    state.falling=true;state.duration=blast?.74:1.13
    sound.play('cracky',state.root.position,.71,.72)
    state.stump=stumpAt(x,z,r);state.id=id;
  }
  function strike(p,facing,reach){
    let target,rank=Infinity
    for(const tree of nearby.values()){
      if(down.has(tree.id)||Math.abs(tree.y-p.y)>1.65)continue
      const x=tree.x-p.x,z=tree.z-p.z,d=hypot(x,z),front=(x*facing.x+z*facing.z)/(d||1)
      if(front<.48||d>reach+tree.r)continue
      const score=d+.95*(1-front)
      if(score<rank){target=tree;rank=score}
    }
    if(!target)return false
    hit(target,facing.x,facing.z,false)
    return true
  }
  function explode(p){
    for(const tree of nearby.values()){
      const x=tree.x-p.x,z=tree.z-p.z
      if(hypot(x,z,tree.y+.7-p.y)<4.8)hit(tree,x||.001,z,true)
    }
  }
  function split(state){
    const {root,stump,height,dx,dz,r}=state
    root.removeFromParent()
    const {x,y,z}=stump.position
    sound.play('choppy',root.position,.66,.57)
    for(let j=0;j<3;j++){
      const d=(j+.68)*height*.205,s=(j-1)*.19
      const log=new T.Group();stump.add(log)
      const w=r*(.92-j*.15),len=height*.181
      log.position.set(dx*d+dz*s,0,dz*d-dx*s)
      log.position.y=floor(x+log.position.x,z+log.position.z)-y+w*.81
      const rise=floor(x+log.position.x+dx*len*.5,z+log.position.z+dz*len*.5)
        -floor(x+log.position.x-dx*len*.5,z+log.position.z-dz*len*.5)
      log.quaternion.setFromUnitVectors(axis.set(0,1,0),pivot.set(dx+dz*s,rise/len,dz-dx*s).normalize())
      piece(log,trunk,wood,0,0,0,w,len,w)
      for(const sign of [-1,1])piece(log,ring,cut,0,sign*len*.5,0,w,1,w)
      spray(pivot.copy(log.position).add(stump.position),6)
    }
    pivot.set(x+dx*height*.76,0,z+dz*height*.76)
    pivot.y=floor(pivot.x,pivot.z)+.68
    spray(pivot,36,true)
    keep(state.id,stump)
  }
  function tick(p,t){
    time=t;focus=p
    for(const [id,tree] of nearby)if(time-tree.seen>.55||!p||hypot(tree.x-p.x,tree.z-p.z)>29)nearby.delete(id)
    for(const [id,state] of motion){
      const {root,falling,dx,dz}=state,age=max(0,t-state.start)
      const u=falling?min(1,age/state.duration):0
      const angle=falling?1.51*(.16*u+.84*u*u):.055*sin(age*23)*Math.exp(-age*7)
      root.quaternion.setFromAxisAngle(axis.set(dz,0,-dx),angle)
      if(falling&&u>=1){split(state);motion.delete(id)}
      if(!falling&&age>.46){root.removeFromParent();motion.delete(id)}
    }
    for(let i=remains.length-1;i>=0;i--){
      const obj=remains[i];
      if(!p||hypot(obj.stump.position.x-p.x,obj.stump.position.z-p.z)>34){
        obj.stump.removeFromParent();stumps.delete(obj.id);remains.splice(i,1);continue;
      }
      const age=t-obj.start
      if(age>6&&obj.stump.children.length>7){
        const f=max(0,1-(age-6)*.67)
        for(let j=7;j<obj.stump.children.length;j++)obj.stump.children[j].scale.setScalar(f)
        if(!f)for(const m of obj.stump.children.slice(7))m.removeFromParent()
      }
    }
    for(let j=bits.length-1;j>=0;j--){
      const b=bits[j],age=max(0,t-b.born),u=age/(b.leaves?1.28:.76)
      if(u>=1){bits.splice(j,1);continue}
      const drift=age*(1-.41*u)
      tmp.position.set(b.x+b.vx*drift,b.y+age*(b.vy-age*(b.leaves?3.8:7)),b.z+b.vz*drift)
      tmp.rotation.set(8*age+j,j*2.4,11*age)
      const size=b.size*(1-u*u)
      tmp.scale.set(size,.39*size,size*1.68);tmp.updateMatrix()
      chips.setMatrixAt(j,tmp.matrix);chips.setColorAt(j,color.setHex(b.c))
    }
    chips.count=bits.length;chips.visible=!!chips.count
    if(chips.visible){chips.instanceMatrix.needsUpdate=true;chips.instanceColor.needsUpdate=true}
  }
  return {observe,wetland,removed,strike,explode,tick}
}
