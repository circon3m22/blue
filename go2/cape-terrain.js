// The cave is an undercut in the original island height mesh. This module
// keeps the actual native surface, makes local portal openings, and returns
// exact transition faces from the cut edges to the lower floor/ceiling.
globalThis.CapeTerrain=(()=>{
  const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
  function undergroundMask(q){return !!q&&(q.covered||q.portal)&&Number.isFinite(q.floor)}
  function supportMask(q){return !!q&&Number.isFinite(q.floor)&&(undergroundMask(q)||q.q<=1.02)}
  function portal(q){return !!q?.portal}
  function covered(q){return !!q?.covered}
  function intersects(bounds,x0,z0,x1,z1){
    return !!bounds&&x1>=bounds[0]-2&&x0<=bounds[1]+2&&z1>=bounds[2]-2&&z0<=bounds[3]+2
  }
  function split(pos,indices,cavity,uv,cutaway){
    const outside=[],inside=[],midpoints=new Map(),edges=new Map(),rim=[];
    let portalTriangles=0,roofTriangles=0;
    const samples=new Array(pos.length/3);
    const get=i=>{
      if(samples[i]===undefined)samples[i]=cavity(pos[3*i],pos[3*i+2])||null;
      return samples[i]
    };
    const mode=q=>portal(q)?1:covered(q)?2:0;
    const point=i=>[pos[i*3],pos[i*3+1],pos[i*3+2]];
    const centroid=ids=>[ids.reduce((v,i)=>v+pos[i*3],0)/3,ids.reduce((v,i)=>v+pos[i*3+2],0)/3];
    const edgeKey=(a,b)=>Math.min(a,b)+":"+Math.max(a,b);
    const midpoint=(a,b)=>{
      const key=edgeKey(a,b);
      if(midpoints.has(key))return midpoints.get(key);
      const n=pos.length/3;
      for(let j=0;j<3;j++)pos.push((pos[a*3+j]+pos[b*3+j])*.5);
      for(let j=0;j<2;j++)uv.push((uv[a*2+j]+uv[b*2+j])*.5);
      midpoints.set(key,n);return n
    };
    function record(ids,q,removed){
      if(!uv)return;
      for(let k=0;k<3;k++){
        const a=ids[k],b=ids[(k+1)%3],key=edgeKey(a,b),row=edges.get(key)??{removed:0,kept:0};
        if(removed){row.removed++;row.a=a;row.b=b;row.inner=ids[(k+2)%3];row.q=q}
        else {row.kept++;row.near=q}
        edges.set(key,row)
      }
    }
    function face(ids,depth,refine=false){
      const a=3*ids[0],b=3*ids[1],c=3*ids[2],
        [cx,cz]=centroid(ids),center=cavity(cx,cz),q=ids.map(get);
      // Refine uniformly on all native faces touching the local cavity. Both
      // sides of every cut edge use identical original-plane midpoints.
      if(uv&&depth&&(refine||center||q.some(Boolean))){
        const [i,j,k]=ids,x=midpoint(i,j),y=midpoint(j,k),z=midpoint(k,i);
        face([i,x,z],depth-1,true);face([x,j,y],depth-1,true);face([z,y,k],depth-1,true);face([x,y,z],depth-1,true);
        return;
      }
      const dy=Math.max(pos[a+1],pos[b+1],pos[c+1])-Math.min(pos[a+1],pos[b+1],pos[c+1]);
      // Remove only the local ramp-to-roof aperture, never adjacent
      // terrain just because a vertex touched the portal edge.
      const lip=!!center&&center.q<=.45&&q.some(portal)&&q.some(covered)&&dy>.65;
      if(portal(center)||lip){portalTriangles++;record(ids,center,true);return}
      outside.push(...ids);
      if(covered(center))roofTriangles++;
      else if(!cutaway?.(cx,cz))inside.push(...ids)
      if(center||q.some(Boolean))record(ids,center,false);
    }
    for(let i=0;i<indices.length;i+=3)face([indices[i],indices[i+1],indices[i+2]],2);
    // Seal the actual hole perimeter, rather than a second independently
    // tessellated cave mask. The wall is entirely below the original
    // terrain vertices. On the covered-side edge the lower bound is an
    // arched lintel, NOT the floor: the true walkable mouth remains open.
    for(const row of edges.values()){
      if(row.removed!==1)continue;
      const A=point(row.a),B=point(row.b),I=point(row.inner),x=(A[0]+B[0])*.5,z=(A[2]+B[2])*.5;
      const dx=x-I[0],dz=z-I[2],length=Math.hypot(dx,dz)||1;
      const other=row.near??cavity(x+.23*dx/length,z+.23*dz/length);
      // Across a tile boundary the neighbour may be another removed
      // triangle; that is not an aperture perimeter.
      if(!row.kept&&portal(other))continue;
      const header=covered(other);
      const foot=(p)=>{
        const local=cavity(p[0],p[2])??row.q??other;
        const y=Number.isFinite(local?.floor)?local.floor:p[1];
        const roof=Number.isFinite(local?.ceiling)?local.ceiling:Number.isFinite(other?.ceiling)?other.ceiling:y+2.35;
        const q=Number.isFinite(local?.q)?local.q:0;
        // Elliptical open arch. Its crown fits below the actual roof.
        const arc=Math.sqrt(smooth((-q+.18)/2.45));
        const bottom=header?y+.23+Math.max(0,roof-y-.31)*arc:y-.055;
        return [p[0],Math.min(p[1]-.018,bottom),p[2]];
      };
      const a=foot(A),b=foot(B);
      if(A[1]-a[1]<.04&&B[1]-b[1]<.04)continue;
      rim.push(...A,...a,...B,...B,...a,...b);
    }
    return {outside,inside,portalTriangles,roofTriangles,refinedVertices:midpoints.size,rim};
  }
  function floorMesh(bounds,cavity,height,step=.38){
    const [xa,xb,za,zb]=bounds,N=Math.ceil((xb-xa)/step),M=Math.ceil((zb-za)/step),pos=[],index=[];
    for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
      const x=xa+(xb-xa)*i/N,z=za+(zb-za)*j/M,q=cavity(x,z),upper=height(x,z);
      let h=upper;
      if(undergroundMask(q))h=q.floor+.012;
      else if(supportMask(q)){
        // Underlap below the outside terrain edge. At the portal mouth
        // close the horizontal seam without exposing an artificial ridge.
        const t=smooth((q.q-.4)/.64);
        h=Math.min(upper-.008,q.floor+(upper-q.floor)*t-.009);
      }
      pos.push(x,h,z);
    }
    function tri(a,b,c){
      const x=(pos[3*a]+pos[3*b]+pos[3*c])/3,z=(pos[3*a+2]+pos[3*b+2]+pos[3*c+2])/3;
      if(supportMask(cavity(x,z)))index.push(a,b,c)
    }
    for(let j=0;j<M;j++)for(let i=0;i<N;i++){
      const a=i+(N+1)*j,b=a+1,c=a+N+1,d=c+1;
      tri(a,c,b);tri(b,c,d)
    }
    return {pos,index};
  }
  return {split,floorMesh,intersects,undergroundMask,supportMask};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CapeTerrain;
