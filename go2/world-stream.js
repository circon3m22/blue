// Spatial and instance caches shared by the lowlands and ridge.
const WorldStream=(()=>{
  // Each node bounds the centres of its spheres. For each frustum plane we
  // use the most favourable centre, radius and shadow sweep in the node.
  // This is conservative even for the separate plane tests in islandView.sees.
  function forest(cells,ridge=false){
    const leaves=[]
    for(const [id,cell] of cells){
      const i=id%128,j=Math.floor(id/128)
      const node={i,j,cell}
      if(ridge){
        node.x0=node.y0=node.z0=Infinity
        node.x1=node.y1=node.z1=-Infinity
        node.r=0
        for(const p of cell.rows){
          const y=p.y+p.height*.4
          node.x0=Math.min(node.x0,p.x);node.x1=Math.max(node.x1,p.x)
          node.z0=Math.min(node.z0,p.z);node.z1=Math.max(node.z1,p.z)
          node.y0=Math.min(node.y0,y);node.y1=Math.max(node.y1,y)
          node.r=Math.max(node.r,p.height*.64+2*p.s)
        }
      }else{
        node.x0=node.x1=i*22+11;node.z0=node.z1=j*22+11
        node.y0=node.y1=(cell.bottom+cell.top)*.5
        node.r=21+(cell.top-cell.bottom)*.5
      }
      node.i0=node.i1=i;node.j0=node.j1=j
      leaves.push(node)
    }
    function build(nodes){
      if(nodes.length<2)return nodes[0]
      let i0=Infinity,j0=Infinity,i1=-Infinity,j1=-Infinity
      for(const n of nodes){
        i0=Math.min(i0,n.i);i1=Math.max(i1,n.i)
        j0=Math.min(j0,n.j);j1=Math.max(j1,n.j)
      }
      // Split the longer axis so whole off-screen regions exit together.
      // The order is fixed at creation, independent of subsequent camera turns.
      const axis=i1-i0>=j1-j0?'i':'j'
      const mid=axis==='i'?(i0+i1)>>1:(j0+j1)>>1
      nodes.sort((a,b)=>a[axis]-b[axis])
      const split=nodes.findIndex(n=>n[axis]>mid)
      const a=build(nodes.slice(0,split)),b=build(nodes.slice(split))
      const parent={a,b,r:Math.max(a.r,b.r)}
      for(const k of ['x','y','z','i','j']){
        parent[k+'0']=Math.min(a[k+'0'],b[k+'0'])
        parent[k+'1']=Math.max(a[k+'1'],b[k+'1'])
      }
      return parent
    }
    const root=build(leaves)
    const result=[],sweep=new Float64Array(6)
    let planes,cx,cz,range,brush
    function visit(n){
      if(n.i0>cx+range||n.i1<cx-range||n.j0>cz+range||n.j1<cz-range)return
      // The player can bend plants just outside the image.
      const near=ridge?brush&&n.x0<brush.x+3&&n.x1>brush.x-3&&n.z0<brush.z+3&&n.z1>brush.z-3:
        Math.max(0,n.i0-cx,cx-n.i1)+Math.max(0,n.j0-cz,cz-n.j1)<=2
      if(!near)for(let k=0;k<6;k++){
        const {normal:v,constant}=planes[k]
        const d=constant+v.x*(v.x<0?n.x0:n.x1)+v.y*(v.y<0?n.y0:n.y1)+v.z*(v.z<0?n.z0:n.z1)
        if(d+n.r+sweep[k]*(2*n.r+2)<-1e-6)return
      }
      if(n.cell)result.push(n)
      else{visit(n.a);visit(n.b)}
    }
    return (fr,key,overhead,x,z,r,player)=>{
      result.length=0;planes=fr.planes;cx=x;cz=z;range=r;brush=player
      for(let k=0;k<6;k++)sweep[k]=overhead?Math.max(0,-planes[k].normal.dot(key)/Math.max(.3,key.y)):0
      if(root)visit(root)
      return result
    }
  }

  // Cache by occupied slot, not by every plant on the island. A slot can
  // change owners on culling, LOD transitions or removal of a felled tree.
  function instances(T,brush,timber){
    const obj=new T.Object3D(),bent=new T.Matrix4(),buffers=new WeakMap()
    function add(mesh,row,scale,tree,bend,density){
      let batch=buffers.get(mesh)
      if(!batch){batch={slots:[],first:Infinity,last:-1};buffers.set(mesh,batch)}
      const index=mesh.count
      let slot=batch.slots[index]
      if(!slot)slot=batch.slots[index]={base:new T.Matrix4()}
      if(slot.row!==row||slot.scale!==scale){
        obj.position.set(row.x,row.y,row.z)
        obj.rotation.set(row.pitch??0,row.rot??row.a,row.roll??0,row.rot==null?'XYZ':'YXZ')
        obj.scale.set(scale,row.stemY??scale,scale)
        obj.updateMatrix()
        slot.base.copy(obj.matrix)
        slot.row=row;slot.scale=scale;slot.dirty=true
      }
      if(tree&&timber.observe(mesh,slot.base,row.collar))return
      mesh.count++
      const moving=bend>0&&brush.near(row.x,row.z)
      if(!moving&&!slot.moving&&!slot.dirty)return
      const mat=moving?bent.copy(slot.base):slot.base
      if(moving)brush.bend(mat,bend,density)
      slot.moving=moving;slot.dirty=false
      const arr=mesh.instanceMatrix.array,offset=index*16
      for(let k=0;k<16;k++)if(arr[offset+k]!==Math.fround(mat.elements[k])){
        mesh.setMatrixAt(index,mat)
        batch.first=Math.min(batch.first,index);batch.last=Math.max(batch.last,index)
        break
      }
    }
    function flush(mesh){
      const batch=buffers.get(mesh)
      if(!batch||batch.last<0)return
      const attr=mesh.instanceMatrix
      // Unrendered passes can leave ranges pending. Merge them until Three
      // consumes the buffer, including when a batch was temporarily hidden.
      let first=batch.first*16,end=(batch.last+1)*16
      for(const range of attr.updateRanges){
        first=Math.min(first,range.start);end=Math.max(end,range.start+range.count)
      }
      attr.clearUpdateRanges();attr.addUpdateRange(first,end-first)
      attr.needsUpdate=true
      batch.first=Infinity;batch.last=-1
    }
    return {add,flush}
  }

  // Box distance changes by at most the distance travelled. After a rebuild
  // only tiles within that margin of an actual transition can change state.
  function terrain(T,tiles,levels){
    const anchor=new T.Vector3(),last=new T.Vector3(),fringe=[],margin=14
    const land=tiles.filter(t=>t.top)
    for(const tile of land){
      const {min:a,max:b}=tile.geo.boundingBox
      tile.crown=b.y>78&&a.z<2110
      tile.force=a.x<1173&&b.x>1115&&a.z<2100&&b.z>1945?485:
        tile.crown?255:a.x<1530&&b.x>1290&&a.z<2330&&b.z>2120?165:0
      tile.sand=tile.geo.sandDetail?(a.z<1930?156:98):0
    }
    let lastSouth,previousRadius,previousUltra,previousCut,previousActive
    return (pos,south,cut,view)=>{
      const reach=view.radius+46,shadow=Math.max(80,reach)
      const rebuild=previousRadius!==reach||previousUltra!==view.ultra||previousCut!==cut||
        previousActive!==view.active||anchor.distanceToSquared(pos)>=margin*margin
      if(rebuild){
        anchor.copy(pos);fringe.length=0
        previousRadius=reach;previousUltra=view.ultra;previousCut=cut
        previousActive=view.active
      }else if(last.equals(pos)&&lastSouth===south)return
      last.copy(pos);lastSouth=south
      for(const t of rebuild?land:fringe){
        const g=t.geo,d=g.boundingBox.distanceToPoint(pos)
        const force=Math.max(t.force,view.ultra?680:0,view.active?reach:0)
        const e=t.southern?Math.max(0,Math.min(1,south)):0
        const fine=Math.max(force,82+32*e),medium=t.crown?510:214+50*e
        if(t.shade)t.shade.visible=d<shadow
        let target=levels[d<fine?0:d<medium?1:2]
        if(d<t.sand)target=g.sandDetail
        if(g.caveOutside&&(cut||d<390))target=cut?g.caveInside:g.caveOutside
        if(g.index!==target)g.setIndex(target)
        if(rebuild){
          // Southern detail can change during flight even at fixed position.
          const changing=t.southern&&((d>=82-margin&&d<=114+margin)||(d>=214-margin&&d<=264+margin))
          if(changing||Math.abs(d-shadow)<=margin||Math.abs(d-fine)<=margin||
             Math.abs(d-medium)<=margin||
             t.sand&&Math.abs(d-t.sand)<=margin||g.caveOutside&&Math.abs(d-390)<=margin)fringe.push(t)
        }
      }
    }
  }
  // Static port batches live in their root-local coordinates. Index the
  // conservative XZ extent of each bounding sphere, then perform the exact
  // original 3D test on candidates. Include the old candidate set for one
  // update so falling shadows, LODs and bent shrubs reset when leaving a cell.
  function portBatches(batches,cellSize=32){
    const index=new Map(),near=new Set(),previous=new Set(),work=new Set()
    const bucket=(x,z)=>x+":"+z
    for(const entry of batches){
      const {center,radius}=entry.m.boundingSphere
      for(let z=Math.floor((center.z-radius)/cellSize);z<=Math.floor((center.z+radius)/cellSize);z++)
        for(let x=Math.floor((center.x-radius)/cellSize);x<=Math.floor((center.x+radius)/cellSize);x++){
          const key=bucket(x,z)
          if(!index.has(key))index.set(key,[])
          index.get(key).push(entry)
        }
    }
    let mode
    return (pos,view,update)=>{
      const next=view.ultra?2:view.active?1:0
      const range=next===2?96:next===1?Math.max(18,view.radius+70):85
      near.clear();work.clear()
      for(let z=Math.floor((pos.z-range)/cellSize);z<=Math.floor((pos.z+range)/cellSize);z++)
        for(let x=Math.floor((pos.x-range)/cellSize);x<=Math.floor((pos.x+range)/cellSize);x++)
          for(const entry of index.get(bucket(x,z))||[])near.add(entry)
      // Defaults depend on camera mode, not on camera position. Initialize
      // *every* batch on transition, even offscreen, preserving orbit/Ultra
      // silhouettes and the original always-visible detail-0 objects.
      if(next!==mode){for(const entry of batches)work.add(entry);mode=next}
      else{for(const entry of previous)work.add(entry);for(const entry of near)work.add(entry)}
      for(const entry of work)update(entry)
      previous.clear();for(const entry of near)previous.add(entry)
      return work.size
    }
  }
  return {forest,instances,terrain,portBatches}
})()
