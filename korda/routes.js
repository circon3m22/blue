// North-up navigation on the island height grid. No scene objects or WebGL resources.
function islandRoutes({width:w,height:h,x0,z0,step,heights,surface,point}){
  const count=w*h,weight=new Uint8Array(count),levels=new Float32Array(heights)
  const {abs,round,min,max,hypot,ceil}=Math
  const X=i=>x0+i%w*step,Z=i=>z0+Math.floor(i/w)*step
  const index=(x,z)=>round((x-x0)/step)+round((z-z0)/step)*w
  const buildings=[],nearBuilding=new Uint8Array(count)
  const clearance=.46
  const inGrid=k=>k>=w&&k<count-w&&k%w>0&&k%w<w-1
  // Intersect a swept disc with the two local axes of each rotated footprint.
  function hit(a,b,pad=.46){
    const dx=b.x-a.x,dz=b.z-a.z
    for(const box of buildings){
      const {x,z,c,s,r,l,extent}=box
      if(min(a.x,b.x)>x+extent+pad||max(a.x,b.x)<x-extent-pad||
         min(a.z,b.z)>z+extent+pad||max(a.z,b.z)<z-extent-pad)continue
      const u=(a.x-x)*c-(a.z-z)*s,v=(a.x-x)*s+(a.z-z)*c
      const du=dx*c-dz*s,dv=dx*s+dz*c
      let lo=0,hi=1
      if(abs(du)<1e-8){if(abs(u)>r+pad)continue}
      else{
        const t=(-r-pad-u)/du,q=(r+pad-u)/du
        lo=max(lo,min(t,q));hi=min(hi,max(t,q))
        if(lo>hi)continue
      }
      if(abs(dv)<1e-8){if(abs(v)>l+pad)continue}
      else{
        const t=(-l-pad-v)/dv,q=(l+pad-v)/dv
        lo=max(lo,min(t,q));hi=min(hi,max(t,q))
      }
      if(lo<=hi)return box
    }
    return null
  }
  function house(x,z,r,l,a=0,door=0){
    const c=Math.cos(a),s=Math.sin(a),extent=hypot(r,l)
    const entrance=point(x+door*c+(l+1.24)*s,z-door*s+(l+1.24)*c)
    buildings.push({x,z,r,l,c,s,extent,entrance})
    const n=ceil((extent+step*3)/step),center=index(x,z)
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
      const k=center+i+w*j,dx=X(k)-x,dz=Z(k)-z
      if(inGrid(k)&&abs(dx*c-dz*s)<r+.78&&abs(dx*s+dz*c)<l+.78)weight[k]=255
      if(inGrid(k)&&abs(dx*c-dz*s)<r+step*2&&abs(dx*s+dz*c)<l+step*2)nearBuilding[k]=1
    }
  }
  function road(knots,breadth){
    const radius=max(step*.79,breadth*.5),margin=ceil(radius/step)
    for(let t=1;t<knots.length;t++){
      const [x,z]=knots[t-1],[u,v]=knots[t],n=max(1,ceil(hypot(x-u,z-v)*2/step))
      for(let j=0;j<=n;j++){
        const a=x+(u-x)*j/n,b=z+(v-z)*j/n,id=index(a,b)
        for(let l=-margin;l<=margin;l++)for(let m=-margin;m<=margin;m++){
          const k=id+m+w*l
          if(inGrid(k)&&weight[k]!==255&&(X(k)-a)**2+(Z(k)-b)**2<=radius**2)weight[k]=1
        }
      }
    }
  }
  function tree(x,z){
    const k=index(x,z)
    if(inGrid(k)&&!weight[k])weight[k]=2
  }
  function cost(k){
    if(weight[k]>2)return weight[k]
    const cell=surface(X(k),Z(k),k,weight[k]===1)
    if(cell.y!=null)levels[k]=cell.y
    return weight[k]=min(254,cell.cost+(weight[k]===2?18:0))
  }
  // Sample the real surface, including narrow boardwalks between grid cells.
  function localCost(p){
    const k=index(p.x,p.z)
    if(!inGrid(k))return 255
    return surface(p.x,p.z,k,weight[k]===1||weight[k]===4).cost
  }
  function clearWalk(a,b,pad=clearance){
    if(hit(a,b,pad))return false
    const n=max(1,ceil(hypot(a.x-b.x,a.z-b.z)/(step*.45)))
    for(let i=1;i<=n;i++){
      const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}
      if(localCost(p)>=32)return false
    }
    return true
  }
  function snap(p){
    const cx=min(w-2,max(1,round((p.x-x0)/step))),cz=min(h-2,max(1,round((p.z-z0)/step)))
    let best=-1,distance=Infinity
    for(let r=0;r<=10;r++){
      for(let j=max(1,cz-r);j<=min(h-2,cz+r);j++)for(let i=max(1,cx-r);i<=min(w-2,cx+r);i++){
        const k=i+j*w
        if(weight[k]===255||max(abs(i-cx),abs(j-cz))!==r)continue
        const v={x:X(k),z:Z(k)},d=(v.x-p.x)**2+(v.z-p.z)**2
        if(d<distance&&!hit(p,v,.24)){best=k;distance=d}
      }
      if(best>=0)return best
    }
    return -1
  }
  // Typed search buffers are shared by all routes. Reset only visited cells.
  const score=new Float32Array(count),parent=new Int32Array(count),visited=[]
  const dirs=[-1,1,-w,w,-w-1,-w+1,w-1,w+1]
  function find(a,b){
    const inside=hit(a,a,0),target=hit(b,b,0)
    if(inside&&inside===target)return [a,b]
    const start=inside?.entrance??a,end=target?.entrance??b
    if(hypot(a.x-b.x,a.z-b.z)<5&&clearWalk(a,b,.24))return [a,b]
    const src=snap(start),goal=snap(end)
    if(src<0||goal<0)return []
    for(const k of visited)score[k]=0
    visited.length=0
    const heap=[],gx=goal%w,gz=Math.floor(goal/w)
    function add(k,from,g){
      if(!score[k])visited.push(k)
      score[k]=g;parent[k]=from
      const u=abs(k%w-gx),v=abs(Math.floor(k/w)-gz)
      const entry={k,f:g+5.9*(max(u,v)+.4142*min(u,v)),g:score[k]}
      let i=heap.length
      while(i>0){
        const j=(i-1)>>1
        if(heap[j].f<=entry.f)break
        heap[i]=heap[j];i=j
      }
      heap[i]=entry
    }
    cost(src);add(src,-1,1)
    while(heap.length){
      const {k,g}=heap[0],last=heap.pop()
      if(k===goal)break
      if(heap.length){
        let j=0
        while(2*j+1<heap.length){
          let child=2*j+1
          if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++
          if(last.f<=heap[child].f)break
          heap[j]=heap[child];j=child
        }
        heap[j]=last
      }
      if(score[k]!==g)continue
      for(let d=0;d<8;d++){
        const j=k+dirs[d]
        if(!inGrid(j)||weight[j]===255)continue
        if(d>=4&&(weight[k+dirs[d%2]]===255||weight[k+(d<6?-w:w)]===255))continue
        if((nearBuilding[k]||nearBuilding[j])&&hit({x:X(k),z:Z(k)},{x:X(j),z:Z(j)},clearance))continue
        const effort=cost(j),run=d<4?1:1.4142,rise=abs(levels[k]-levels[j])
        // Do not cut a diagonal across the wet corner of a bridge or bank.
        const wetCorner=d>=4&&(cost(k+dirs[d%2])>=32||cost(k+(d<6?-w:w))>=32)
        const price=g+effort*(effort>=32?5:1)*run+rise*3+max(0,rise-step*run*.75)*44+(wetCorner?350:0)
        if(!score[j]||price+.001<score[j])add(j,k,price)
      }
    }
    if(!score[goal])return []
    const nodes=[]
    for(let i=goal;i>=0;i=parent[i])nodes.push(i)
    nodes.reverse()
    const result=[start]
    // Preserve bends, especially the inside corners of buildings and bridges.
    for(let i=0;i<nodes.length;i++){
      const k=nodes[i]
      if(i&&i<nodes.length-1&&k-nodes[i-1]===nodes[i+1]-k)continue
      const v=point(X(k),Z(k))
      if(hypot(v.x-result.at(-1).x,v.z-result.at(-1).z)>.05)result.push(v)
    }
    result.push(end)
    if(inside)result.unshift(a)
    if(target)result.push(b)
    return result
  }
  // Rejoin a section by projection instead of re-running A* on every step.
  function follow(cache,a,b){
    let route=cache.route
    if(route&&hypot(cache.x-b.x,cache.z-b.z)<.75){
      let best=2.4,join,idx
      for(let i=1;i<route.length;i++){
        const u=route[i-1],v=route[i],dx=v.x-u.x,dz=v.z-u.z
        const t=min(1,max(0,((a.x-u.x)*dx+(a.z-u.z)*dz)/(dx*dx+dz*dz||1)))
        const x=u.x+t*dx,z=u.z+t*dz,d=hypot(x-a.x,z-a.z)
        if(d<=best){idx=i;best=d;join={x,z}}
      }
      if(join&&clearWalk(a,join,.24)){
        const suffix=route.slice(idx)
        if(suffix.length>1&&hypot(join.x-suffix[0].x,join.z-suffix[0].z)<.38&&clearWalk(a,suffix[1],clearance))suffix.shift()
        if(!clearWalk(a,suffix[0],clearance))suffix.unshift(point(join.x,join.z))
        return [a,...suffix]
      }
    }
    cache.x=b.x;cache.z=b.z
    cache.route=find(point(a.x,a.z),point(b.x,b.z))
    return cache.route
  }
  function steer(guard,player){
    const p=guard.p,target=hit(player,player,clearance)?.entrance??player
    if(clearWalk(p,target,clearance))return target
    const route=follow(guard.navigation??={},p,target)
    for(let i=1;i<route.length;i++){
      const next=route[i]
      if(hypot(next.x-p.x,next.z-p.z)>.18&&clearWalk(p,next,clearance))return next
    }
    return p
  }
  // The actual spawn may be interpolated between nodes or offset from an
  // objective. Keep ground guards outside masonry and off deep water.
  function spawn(p,others=[],spacing=.95){
    const valid=q=>!hit(q,q,clearance)&&localCost(q)<32&&others.every(g=>!g.hp||hypot(g.p.x-q.x,g.p.z-q.z)>=spacing)
    if(valid(p))return p
    for(let radius=.5;radius<=16;radius+=.5){
      const n=max(8,ceil(radius*12))
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,q=point(p.x+radius*Math.cos(a),p.z+radius*Math.sin(a))
        if(valid(q))return q
      }
    }
    return null
  }
  function move(g,dir,amount,others,dt,spacing){
    const p=g.p
    if(hit(p,p,clearance)){
      const safe=spawn(p,others.filter(other=>other!==g),spacing)
      if(safe){p.copy(safe);g.navigation=null}
      return
    }
    const q=p.clone().addScaledVector(dir,amount)
    for(const other of others)if(other!==g&&hypot(other.p.x-p.x,other.p.z-p.z)<spacing)
      q.addScaledVector(p.clone().sub(other.p).normalize(),dt*2)
    if(clearWalk(p,q,clearance)){p.x=q.x;p.z=q.z;return}
    if(clearWalk(p,{x:q.x,z:p.z},clearance))p.x=q.x
    if(clearWalk(p,{x:p.x,z:q.z},clearance))p.z=q.z
  }
  return {hit,house,road,tree,find,follow,steer,move,spawn}
}
