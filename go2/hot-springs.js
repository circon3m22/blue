// Mountain thermal springs. Shared native terrain, water surface, atlas, access
// trail and resting volume. Pure planning/rest rules are testable without GL.
const HotSprings=(()=>{
  const TAU=Math.PI*2,MAX=6,REST=18;
  const {sin,cos,hypot,min,max,abs}=Math;
  const clamp=x=>max(0,min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x));
  let site=null;
  function segment(x,z,a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));
    return {x:a[0]+dx*t,z:a[1]+dz*t,d:hypot(x-a[0]-dx*t,z-a[1]-dz*t)};
  }
  function nearest(x,z,paths){
    let best={d:Infinity};
    for(const path of paths)for(let i=1;i<path.length;i++){
      const q=segment(x,z,path[i-1],path[i]);if(q.d<best.d)best=q;
    }
    return best;
  }
  function q(p,x,z){
    const X=x-p.x,Z=z-p.z,u=X*p.c+Z*p.s,v=-X*p.s+Z*p.c;
    const a=Math.atan2(v/p.rz,u/p.rx),n=1+.09*sin(3*a+p.seed)+.04*cos(5*a-p.seed);
    return hypot(u/p.rx,v/p.rz)/n;
  }
  function edge(p,a,r=1){
    const n=1+.09*sin(3*a+p.seed)+.04*cos(5*a-p.seed);
    const u=p.rx*n*r*cos(a),v=p.rz*n*r*sin(a);
    return [p.x+u*p.c-v*p.s,p.z+u*p.s+v*p.c];
  }
  // Choose an existing gentle mountain shoulder, not a prebuilt floating
  // bath. The original tread, river, nests and settlements stay untouched.
  function plan(api){
    const {paths,height,safe}=api,options=[];
    for(const path of paths)for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz);
      if(len<5)continue;
      const ux=dx/len,uz=dz/len,n=Math.ceil(len/6);
      for(let j=0;j<=n;j++){
        const t=j/n,ax=a[0]+dx*t,az=a[1]+dz*t;
        for(const side of [-1,1])for(const offset of [13,16,19]){
          const x=ax-uz*side*offset,z=az+ux*side*offset;
          if(x<945||x>1310||z<1900||z>2070||!safe(x,z,10.4))continue;
          const y=height(x,z);if(y<37||y>116)continue;
          const road=nearest(x,z,paths);if(road.d<14||road.d>21.5)continue;
          let lo=y,hi=y,rough=0;
          for(let k=0;k<12;k++){
            const angle=k*TAU/12,h=height(x+8*cos(angle),z+8*sin(angle));
            lo=min(lo,h);hi=max(hi,h);rough+=abs(h-y);
          }
          if(hi-lo>9)continue;
          let grade=0,last=height(road.x,road.z),peak=0;
          for(let k=1;k<=12;k++){
            const p=k/12,h=height(road.x+(x-road.x)*p,road.z+(z-road.z)*p);
            peak=max(peak,abs(h-last)/(road.d/12));grade+=abs(h-last);last=h;
          }
          if(peak>1.3||abs((y+lo+hi)/3-height(road.x,road.z))/Math.max(1,road.d-6.8)>.69)continue;
          // Prefer an easily accessible contour with little terrain change.
          const score=rough/12+1.15*(hi-lo)+2.5*peak+.24*grade+.035*abs(y-65)+.016*hypot(x-1136,z-1994)+.03*(road.d-13);
          options.push({x,z,y,road,score,lo,hi});
        }
      }
    }
    options.sort((a,b)=>a.score-b.score||a.x-b.x||a.z-b.z);
    const best=options[0];
    if(!best){site=null;return null;}
    const {x,z,road}=best,dx=(x-road.x)/road.d,dz=(z-road.z)/road.d;
    // Local x follows the rock contour; local z points away from the trail.
    const c=dz,s=-dx,base=(best.y+best.lo+best.hi)/3;
    const point=(u,v)=>[x+u*c-v*s,z+u*s+v*c];
    const pools=[[-3.65,.25,3.25,2.50,.50,0.3],[3.55,.65,3.5,2.72,.56,2.8]].map(([u,v,rx,rz,depth,seed],i)=>{
      const [px,pz]=point(u,v);return {id:i,x:px,z:pz,rx,rz,c,s,water:base-.16-i*.20,depth,seed};
    });
    const [ex,ez]=point(0,-6.8),entry=[ex,ez],approach=[[road.x,road.z],entry,point(0,-3.3)];
    site={x,z,y:base,c,s,pools,entry,approach,roadY:height(road.x,road.z),label:'Горячие источники',score:best.score};
    return site;
  }
  function reserved(x,z,r=0){
    if(!site)return false;
    if(hypot(x-site.x,z-site.z)<10.3+r)return true;
    const line=site.approach;
    return line.slice(1).some((b,i)=>segment(x,z,line[i],b).d<1.6+r);
  }
  function basinAt(x,z){
    if(!site||hypot(x-site.x,z-site.z)>11)return null;
    return site.pools.find(p=>q(p,x,z)<1.02)||null;
  }
  const water=(x,z)=>basinAt(x,z)?.water||0;
  // Carve the actual surveyed grid below the visible water; mineral banks
  // are sculpted in the terrain, not a separate pile of rock meshes.
  function carve(grid,x0,z0,step,width){
    if(!site)return 0;
    let changed=0;
    const nx=Math.round((site.x-x0)/step),nz=Math.round((site.z-z0)/step),range=Math.ceil(24/step);
    for(let j=nz-range;j<=nz+range;j++)for(let i=nx-range;i<=nx+range;i++){
      const k=i+j*width;if(k<0||k>=grid.length)continue;
      const x=x0+i*step,z=z0+j*step,dist=hypot(x-site.x,z-site.z);
      const access=segment(x,z,site.approach[0],site.entry);
      const fromRoad=hypot(access.x-site.approach[0][0],access.z-site.approach[0][1]),full=hypot(site.entry[0]-site.approach[0][0],site.entry[1]-site.approach[0][1]);
      const accessWeight=(1-smooth((access.d-1.0)/1.8))*smooth((fromRoad-2.8)/2.0);
      if(dist>10.2&&!(accessWeight>0))continue;
      const old=grid[k],weight=1-smooth((dist-6.7)/3.5);
      let h=old+(site.y+.14-old)*weight;
      if(accessWeight>0){
        const grade=site.roadY+(site.y+.14-site.roadY)*clamp(fromRoad/full);
        h+=(grade-h)*accessWeight;
      }
      for(const p of site.pools){
        const d=q(p,x,z);if(d>1.33)continue;
        const bed=p.water-p.depth+(p.depth+.17)*smooth((d-.58)/.51);
        const grain=.025*sin(x*3.1+z*2.7)*smooth(d);
        h+=(bed+grain-h)*(1-smooth((d-1.10)/.23));
      }
      if(abs(h-old)>1e-4){grid[k]=h;changed++;}
    }
    return changed;
  }
  function paint(pixels,x0,z0,step,width){
    if(!site)return;
    const nx=Math.round((site.x-x0)/step),nz=Math.round((site.z-z0)/step),range=Math.ceil(12/step);
    for(let j=nz-range;j<=nz+range;j++)for(let i=nx-range;i<=nx+range;i++){
      const x=x0+i*step,z=z0+j*step,k=(i+j*width)*4;
      if(k<0||k>=pixels.length)continue;
      for(const p of site.pools){
        const d=q(p,x,z);if(d>1.36)continue;
        const weight=1-smooth((d-1.03)/.33),mix=smooth((d-.72)/.28);
        // Blue-green deposits under water, lime/sulphur mineral rings.
        const band=.5+.5*sin(d*29+.85*sin(x*1.6+z*.8));
        const col=[70+mix*(95+23*band),123+mix*(27+14*band),118+mix*(-23+17*band)];
        for(let c=0;c<3;c++)pixels[k+c]=Math.round(pixels[k+c]*(1-weight)+col[c]*weight);
      }
    }
  }
  function drawAtlas(g){
    if(!site)return;
    g.save();
    for(const p of site.pools){
      for(const [r,color] of [[1.14,'#b3a784'],[.99,'#2ba5a0'],[.73,'#72d3c3']]){
        g.beginPath();for(let i=0;i<36;i++){const [x,z]=edge(p,i*TAU/36,r);i?g.lineTo(x,z):g.moveTo(x,z)}
        g.closePath();g.fillStyle=color;g.fill();
      }
    }
    g.restore();
  }
  // Uninterrupted real simulation time; movement, pause, failure or leaving
  // cancels the current rest. Previously earned hearts remain persistent.
  function rest(gain){
    let elapsed=0,current=null;
    return {update({p,dt,eligible,moving,bonus,energized}){
      const pool=basinAt(p.x,p.z);
      if(!pool||abs(p.y-pool.water)>.95||!eligible||moving||energized||bonus>=MAX){elapsed=0;current=null;return {pool,elapsed,full:bonus>=MAX,energized};}
      if(current!==pool){elapsed=0;current=pool;}
      elapsed+=min(.12,max(0,Number(dt)||0));
      if(elapsed+1e-7>=REST){elapsed=0;gain();}
      return {pool,elapsed,full:bonus>=MAX,energized:false};
    },reset(){elapsed=0;current=null;}};
  }
  function create(T,scene,art,height){
    if(!site)return ()=>{};
    const root=new T.Group();root.name='Горячие источники · термальные террасы';scene.add(root);
    const rockColors=[0x786c61,0x948275,0xafa189,0x8e9390,0x625e60];
    // Tumbled, mineral-crusted edge stones; break the outline in uneven
    // clusters and leave natural walk-in gaps at each southern shore.
    const stones=art(({bud,tri,box})=>{
      for(const p of site.pools)for(let i=0;i<38;i++){
        const a=i*TAU/38,skip=sin(a)>0.50&&abs(cos(a))<.56;
        if(skip||i%7===0)continue;
        const [x,z]=edge(p,a,1.02+.035*sin(i*7.7)),h=height(x,z);
        const r=.23+.37*(.5+.5*sin(i*9.3+p.seed))**1.5;
        bud(rockColors[(i+p.id)%rockColors.length],x,h+.07,z,r*1.6,.33+r*.37,r*.91,0,a);
        if(i%3===0){const [u,v]=edge(p,a+.06,1.16);bud(0xb7b19a,u,height(u,v)+.07,v,.18,.17,.13)}
      }
      const [x,z]=site.entry,y=height(x,z);
      // A few tiny trail cairns and stones, no artificial roof or fencing.
      for(let i=0;i<4;i++){const [u,v]=edge(site.pools[1],1.2+i*.32,1.45);bud(rockColors[i],u,height(u,v)+.16,v,.32,.21,.28)}
      bud(0x847b71,x+.8,y+.19,z,.3,.38,.28);
      bud(0xa6a090,x+.8,y+.42,z,.21,.19,.19);
    },'Минеральные берега горячих источников');
    stones.castShadow=true;stones.receiveShadow=true;root.add(stones);
    // Exposed, naturally melted travertine crust follows the heightfield,
    // interrupted at the paths. No floating slabs or hard snow-covered rim.
    const crustPos=[],crustColors=[];
    const deposits=[0x9d8b63,0xc0ad83,0x897969,0xb8a17b,0x6d8070,0x8d9480];
    const color=new T.Color(),emit=(A,B,C,hex)=>{color.setHex(hex);for(const q of [A,B,C]){crustPos.push(...q);crustColors.push(color.r,color.g,color.b);}};
    for(const p of site.pools)for(let k=0;k<64;k++){
      const a=k*TAU/64,b=(k+1)*TAU/64;
      const rOuter=1.30+.10*sin(k*.65+p.seed)+.035*cos(k*2.7),rNext=1.30+.10*sin((k+1)*.65+p.seed)+.035*cos((k+1)*2.7);
      if((k+p.id*3)%17===0)continue;
      const rings=[.92,1.04,1.16,rOuter],next=[.92,1.04,1.16,rNext];
      function point(theta,r){const [x,z]=edge(p,theta,r);return [x,height(x,z)+.032,z]}
      for(let j=0;j<3;j++){
        const A=point(a,rings[j]),B=point(b,next[j]),C=point(a,rings[j+1]),D=point(b,next[j+1]);
        const shade=deposits[(j*2+(k%3===0?1:0)+p.id)%deposits.length];
        emit(A,B,C,shade);emit(B,D,C,shade);
      }
    }
    const crustGeo=new T.BufferGeometry();crustGeo.setAttribute('position',new T.Float32BufferAttribute(crustPos,3));crustGeo.setAttribute('color',new T.Float32BufferAttribute(crustColors,3));crustGeo.computeVertexNormals();
    const crust=new T.Mesh(crustGeo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));crust.receiveShadow=true;crust.name='Обнажённый травертин';root.add(crust);
    const waterUniforms={time:{value:0},night:{value:0}};
    const waterMat=new T.ShaderMaterial({uniforms:waterUniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec3 vWorld;varying vec2 vUV;void main(){vUV=uv;vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float time,night;varying vec3 vWorld;varying vec2 vUV;
        void main(){vec2 p=vWorld.xz;float d=length(vUV*2.-1.);
        float wave=sin(p.x*3.2+p.y*1.6+time*1.4)+.35*sin(p.y*6.-p.x*2.1-time*1.2);
        float glint=smoothstep(.88,1.22,wave)*.34;
        float rip=pow(.5+.5*sin(length(p*.97-vWorld.xz*.78)*5.5-time*1.6),13.);
        vec3 col=mix(vec3(.045,.23,.26),vec3(.15,.43,.42),smoothstep(.2,1.,d));
        col=mix(col,vec3(.65,.85,.77),glint+rip*.10);
        col*=mix(1.,.48,night);gl_FragColor=vec4(col,.84);
        #include <colorspace_fragment>
        }`});
    // Each pool is a single open sheet, not a closed translucent volume.
    waterMat.forceSinglePass=true;
    for(const p of site.pools){
      const pos=[p.x,p.water,p.z],uv=[.5,.5],indices=[];
      for(let i=0;i<64;i++){const a=i*TAU/64,[x,z]=edge(p,a,1.05);pos.push(x,p.water+.006,z);uv.push(.5+.5*cos(a),.5+.5*sin(a));indices.push(0,1+(i+1)%64,i+1)}
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeBoundingSphere();
      const mesh=KordaWaterInk.mark(new T.Mesh(geo,waterMat),'surface');mesh.renderOrder=8;mesh.name='Термальная вода';root.add(mesh);
    }
    // Real bounded 3D density integration in local volume, not camera-facing
    // fog sprites. Wind and three-dimensional turbulence lift steam upward.
    const steamMeshes=[];
    const vertex=`varying vec3 vWorld;void main(){vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
    const fragment=`uniform vec3 center,extent,forward;uniform float time,ortho,night,seed;varying vec3 vWorld;
      float hash(vec3 p){p=fract(p*.3183099+vec3(.11,.23,.37));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float u=mix(hash(i),hash(i+vec3(1,0,0)),f.x),v=mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x);
      float a=mix(u,v,f.y);u=mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x);v=mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x);return mix(a,mix(u,v,f.y),f.z);}
      void main(){vec3 direction=ortho>.5?forward:normalize(vWorld-cameraPosition);
        vec3 p0=(vWorld-center)/extent,dir=direction/extent;
        vec3 safeDir=sign(dir)*max(abs(dir),vec3(.00001))+vec3(1e-7);
        vec3 far=max((-1.-p0)/safeDir,(1.-p0)/safeDir);float lengthRay=max(0.,min(far.x,min(far.y,far.z)));
        float stepSize=lengthRay/14.;float accum=0.;
        for(int i=0;i<14;i++){
          vec3 q=p0+dir*(float(i)+.5)*stepSize;float h=q.y*.5+.5;
          vec2 sway=vec2(.17*sin(time*.45+h*4.+seed),.13*cos(time*.33+h*5.));
          vec2 xz=q.xz-sway*h;float shape=exp(-dot(xz,xz)*(3.7-h*1.3));
          float n=noise(q*4.2+vec3(-time*.16,-time*.55+seed,time*.09));
          n=.69*n+.31*noise(q*8.6+vec3(time*.22,-time*.91,seed));
          float density=shape*smoothstep(.08,.38,h)*(1.-smoothstep(.54,1.,h))*smoothstep(.29,.83,n);
          accum+=(1.-accum)*(1.-exp(-density*stepSize*1.95));
        }
        vec3 c=mix(vec3(.62,.70,.73),vec3(.49,.61,.72),night);
        gl_FragColor=vec4(c,min(.57,accum));#include <colorspace_fragment>
      }`.replace('));#include', '));\n#include');
    for(const p of site.pools){
      // Larger bodies of steam spread on the updraft; stagger two plumes.
      for(let i=0;i<2;i++){
        const extent=new T.Vector3(p.rx*(i?.54:.73),2.05+i*.27,p.rz*(i?.60:.80));
        const center=new T.Vector3(p.x+(i?.88:-.69),p.water+extent.y+.045,p.z+(i?-.62:.29));
        const uniforms={center:{value:center},extent:{value:extent},forward:{value:new T.Vector3()},time:waterUniforms.time,night:waterUniforms.night,ortho:{value:0},seed:{value:i*5.3+p.seed}};
        const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,side:T.FrontSide});
        const mesh=new T.Mesh(new T.BoxGeometry(extent.x*2,extent.y*2,extent.z*2),mat);mesh.position.copy(center);mesh.renderOrder=20;mesh.name='Объёмный пар';root.add(mesh);steamMeshes.push({mesh,uniforms});
      }
    }
    return (cam,time,night=0)=>{
      const d=hypot(cam.position.x-site.x,cam.position.z-site.z);
      root.visible=d<175;if(!root.visible)return;
      waterUniforms.time.value=time;waterUniforms.night.value=night;
      for(const {mesh,uniforms} of steamMeshes){mesh.visible=d<95;if(mesh.visible){cam.getWorldDirection(uniforms.forward.value);uniforms.ortho.value=+cam.isOrthographicCamera;}}
    };
  }
  return {MAX,REST,plan,carve,paint,reserved,basinAt,water,drawAtlas,rest,create,get site(){return site},edge,q};
})();
