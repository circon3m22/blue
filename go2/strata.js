// The terrain has one world-space gradient irrespective of tile, biome or LOD.
// Vertical cut faces and the cave floor are separate surfaces with their own normals.
const Strata=(()=>{
  function normals(positions,height,step=.63){
    const out=new Float32Array(positions.length)
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],z=positions[i+2]
      const dx=height(x-step,z)-height(x+step,z),dz=height(x,z-step)-height(x,z+step)
      const scale=1/Math.sqrt(dx*dx+dz*dz+4*step*step)
      out[i]=dx*scale;out[i+1]=2*step*scale;out[i+2]=dz*scale
    }
    return out
  }

  // Subdivide the interior only. Even the coarsest neighbouring tile
  // has one segment per survey interval on its perimeter (see NT).
  function stitch(index,id,i,j,size,n){
    const x=i*n,z=j*n,center=id(x+n/2,z+n/2)
    function fan(dx,dz,u,v,outer){
      const stride=outer?n:1
      for(let k=0;k<n;k+=stride)
        index.push(center,id(x+dx+u*k,z+dz+v*k),id(x+dx+u*(k+stride),z+dz+v*(k+stride)))
    }
    fan(0,0,0,1,!i)
    fan(0,n,1,0,j===size-1)
    fan(n,n,0,-1,i===size-1)
    fan(n,0,-1,0,!j)
  }
  return {normals,stitch}
})()
if(typeof module!=='undefined')module.exports=Strata
