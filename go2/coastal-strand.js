// The intertidal survey: only water connected to the outside of the real heightfield
// is sea. Do not scatter maritime debris around inland lakes or inside the fen.
// Local coordinates are in physical world metres, never in atlas pixels.
const TidalStrand=(()=>{
  const {min,max,abs,hypot,floor,sin,cos,PI}=Math,tau=2*PI;
  const clamp=v=>min(1,max(0,v)), ease=v=>(v=clamp(v))*v*(3-2*v);
  const names=["Тёмный сланцевый риф","Известняковая плита","Ледниковый валун","Штормовая галька","Штормовой плавник","Лента фукуса","Морской колосняк","Кремнёвая россыпь"];
  function seed(x,z,s=17){
    let h=Math.imul(x^0x576a18c3,0x21f0aaad)^Math.imul(z^s,0x735a2d97);
    h=Math.imul(h^(h>>>16),0x45d9f3b);return (h^(h>>>16))>>>0
  }
  function random(s){return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
  function field(x,z,s){
    const i=floor(x),j=floor(z),u=ease(x-i),v=ease(z-j),N=(a,b)=>seed(a,b,s)/4294967296;
    return (1-v)*((1-u)*N(i,j)+u*N(i+1,j))+v*((1-u)*N(i,j+1)+u*N(i+1,j+1))
  }
  function outline(data,w,h,step,X,Z){
    const n=w*h,wet=new Uint8Array(n),q=new Int32Array(n);let head=0,tail=0;
    function put(k){if(!wet[k]&&data[k]<=0){wet[k]=1;q[tail++]=k}}
    for(let i=0;i<w;i++){put(i);put(n-w+i)}
    for(let j=1;j<h-1;j++){put(j*w);put(j*w+w-1)}
    while(head<tail){
      const k=q[head++],x=k%w;
      if(x)put(k-1);if(x<w-1)put(k+1);
      if(k>=w)put(k-w);if(k<n-w)put(k+w)
    }
    const cells=new Map(),dxs=[1,0,-1,0],dzs=[0,1,0,-1],cell=6.8;
    for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++){
      const k=i+j*w,y=data[k];if(y<=0)continue;
      for(let d=0;d<4;d++){
        const dx=dxs[d],dz=dzs[d],v=k+dx+dz*w;if(!wet[v])continue;
        const f=y/(y-data[v]),x=X+(i+dx*f)*step,z=Z+(j+dz*f)*step;
        const gx=floor(x/cell),gz=floor(z/cell),key=gx+gz*65536,score=seed(i,j,101+d);
        if(cells.has(key)&&cells.get(key).score<score)continue;
        // The ocean-facing normal is the downslope, falling back to the
        // actual crossed edge for knife-edged spits/level tidal pools.
        let nx=data[k-1]-data[k+1],nz=data[k-w]-data[k+w],len=hypot(nx,nz);
        if(len<.002||nx*dx+nz*dz<.22*len){nx=dx;nz=dz;len=1}
        cells.set(key,{x,z,nx:nx/len,nz:nz/len,score})
      }
    }
    return [...cells.values()]
  }
  // Exposed shelves step down in the direction of bedding, not like concentric
  // rings. Feather both ends and keep the sign of the original shoreline height.
  function bed(x,z,h,d,rock,fold){
    if(abs(d)>27||rock<.38||abs(h)<.16||h>29||h< -5)return h;
    const seam=x*.31-z*.19+2.7*fold+.21*h;
    const band=2*ease((.5+.5*sin(seam)-.31)/.36)-1;
    const splinter=sin(.63*x+.26*z-1.6*fold);
    const weight=ease((rock-.38)/.56)*ease((27-abs(d))/10)*ease((abs(h)-.16)/1.4);
    const delta=weight*(.57*band-.16*splinter+.22*cos(.22*x+.13*z));
    return h>0?max(.08,h+delta):min(-.08,h+delta)
  }
  function plan({data,w,h,step,X,Z,height,forbid,wetland,resort,centre}){
    const contour=outline(data,w,h,step,X,Z),tiles=new Map(),counts=Array(8).fill(0);
    const directions={N:0,E:0,S:0,W:0},samples={},solids=new Map(),rows=[];
    const key=(a,b)=>a+b*65536,tile=(x,z)=>key(floor(x/32),floor(z/32));
    for(const o of contour){
      const {x,z,nx,nz}=o,tx=nz,tz=-nx,rand=random(o.score),angle=-Math.atan2(tz,tx);
      const inner=height(x-5*nx,z-5*nz),outer=height(x+8*nx,z+8*nz);
      if(!Number.isFinite(inner+outer))continue;
      const stone=field(x/54,z/54,73),patch=field(x/18,z/18,531),sand=resort(x,z);
      const marsh=wetland(x,z),exposure=clamp(.19*max(0,inner)+.067*max(0,-outer)+.49*stone-.13);
      const hard=!marsh&&!sand&&(exposure>.61||stone>.83);
      // Shore geology varies along the strand, but boulders and chips in a
      // single little bay share their parent stone. Keep occasional calm, empty bays.
      if(patch<.15&&rand()<.81)continue;
      const family=hard?(stone>.53?0:1):2,shelf=family===1;
      function emit(k,u,v,s,stretch=1,lift=1,twist=0){
        const px=x+u*tx+v*nx,pz=z+u*tz+v*nz,y=height(px,pz);
        const rock=k<3,large=rock&&s>.61,r=s*(rock?max(1.25,1.18*stretch):.65);
        if(!Number.isFinite(y)||y< (rock?-3.2:-.86)||y>(rock?8.1:4.7)||forbid(px,pz,r))return;
        if(k===6&&(y<.45||y>4.7)||k===5&&(y<-.71||y>1.16)||k===4&&(y<.11||y>3.1))return;
        const safeResort=resort(px,pz);
        if(safeResort&&large||wetland(px,pz)&&large)return;
        const a=angle+twist,ca=cos(a),sa=sin(a);
        // Long, low props hug their own piece of terrain. Reject steep unstable
        // ledges where a fan of pebbles would visibly hang in the air.
        const dx=(height(px+.42,pz)-height(px-.42,pz))/.84,dz=(height(px,pz+.42)-height(px,pz-.42))/.84;
        const slope=hypot(dx,dz);if(!Number.isFinite(slope)||slope>(rock?1.72:k===4?.42:.7))return;
        const sx=s*stretch,sy=s*lift,sz=s;
        const rx=-Math.atan((dx*sa+dz*ca)*(rock?.22:1)),rz=Math.atan((dx*ca-dz*sa)*(rock?.22:1));
        const py=y-(rock?.14*s+min(.46,.22*s*slope):.013);
        const it={k,x:px,y:py,z:pz,a,sx,sy,sz,rx,rz,r};
        rows.push(it);counts[k]++;
        const t=tile(px,pz);let group=tiles.get(t);if(!group){group=[];tiles.set(t,group)}group.push(it);
        if(large){
          const c={x:px,z:pz,a:ca,b:sa,u:.88*sx,v:(shelf?.57:.65)*sz,
            lo:py-.22,hi:py+(k===1?.71:k===2?1.04:.99)*sy};
          const rr=max(c.u,c.v)+.4;
          for(let j=floor((pz-rr)/8);j<=floor((pz+rr)/8);j++)for(let i=floor((px-rr)/8);i<=floor((px+rr)/8);i++){
            const l=key(i,j);if(!solids.has(l))solids.set(l,[]);solids.get(l).push(c)
          }
        }
        const uX=px-centre[0],uZ=pz-centre[1];
        const sector=abs(uX)>abs(uZ)*.82?(uX>0?'E':'W'):(uZ>0?'S':'N');
        directions[sector]++;
        if(!samples[sector]||s>samples[sector].scale)samples[sector]={x:px,z:pz,k,scale:s}
      }
      if(hard){
        if(rand()<.74)emit(family,(rand()-.5)*3,(rand()-.5)*6.8,.73+rand()**1.5*1.72,1.03+.54*rand(),.73+rand()*.63,(rand()-.5)*.8);
        for(let i=0;i<2+floor(3*patch);i++){
          const a=(rand()-.5)*9,b=rand()*6.7-2;
          emit(rand()<.68?family:2,a,b,.22+rand()*.66,.86+rand()*.39,.61+rand()*.47,(rand()-.5)*1.13)
        }
      }else if(!marsh&&!sand&&rand()<.34){
        emit(2,(rand()-.5)*4,rand()*3.8-.6,.49+.62*rand(),.9+.36*rand(),.64+.39*rand(),tau*rand())
      }
      // Boulder toes give way to a sorted shingle arc, wrack below the
      // high-water line, and salt grass only above it.
      for(let j=0;j<2+(hard?1:2);j++){
        const u=(rand()-.5)*9,v=rand()*4.55-3.1;
        emit(hard||stone>.56?7:3,u,v,.43+rand()*.7,.92+rand()*.47,.69+.26*rand(),(rand()-.5)*.97)
      }
      if(rand()<.52)emit(5,(rand()-.5)*7,rand()*3.8-1.6,.47+.51*rand(),.78+.67*rand(),.81,(rand()-.5)*.8);
      if(!hard&&rand()<.29)emit(4,(rand()-.5)*4,-.78-rand()*3,.54+.41*rand(),.87+.39*rand(),.82,(rand()-.5)*.89);
      if(!hard&&patch>.36)for(let i=0;i<(marsh?1:3);i++)
        emit(6,(rand()-.5)*8,-2.5-rand()*5.4,.51+rand()*.7,.75+.27*rand(),.76+.31*rand(),(rand()-.5)*1.35)
    }
    function contact(p){
      const list=solids.get(key(floor(p.x/8),floor(p.z/8)));if(!list)return;
      for(const q of list){
        if(p.y>q.hi-.12||p.y+1.1<q.lo)continue;
        const dx=p.x-q.x,dz=p.z-q.z;
        let u=dx*q.a-dz*q.b,v=dx*q.b+dz*q.a;const U=q.u+.22,V=q.v+.22;
        const d=hypot(u/U,v/V);if(d>=1)continue;
        if(d>1e-5){u/=d;v/=d}else{u=0;v=V}
        p.x=q.x+u*q.a+v*q.b;p.z=q.z-u*q.b+v*q.a
      }
    }
    return {tiles,counts,contact,stats:{total:rows.length,contour:contour.length,directions,families:counts,samples}}
  }
  function sculpt(k,{tri}){
    const rand=random(30191+k*6187);
    function stone(x,y,z,rx,ry,rz,a,palette,profile,facets=8){
      // Independent shoulders and split caps. Shared ring vertices are intentional:
      // each face stays a plane after the native pixel render quantises lighting.
      const contour=Array.from({length:facets},()=>.76+.3*rand()),turn=.21+rand()*.6;
      const rings=profile.map(([h,r,shift],j)=>contour.map((shape,i)=>{
        const t=tau*i/facets+turn,l=rx*r*shape*cos(t)+shift*rx,m=rz*r*(.88+.12*shape)*sin(t);
        return [x+l*cos(a)+m*sin(a),y+ry*(h+.13*cos(t+.43)*r+.065*sin(2*t+j*.19)*r),z-l*sin(a)+m*cos(a)]
      }));
      for(let j=1;j<rings.length;j++)for(let i=0;i<facets;i++){
        const n=(i+1)%facets,A=rings[j-1],B=rings[j],pal=palette[min(j-1,palette.length-1)];
        const c=pal[floor(rand()*pal.length)];
        tri(c,A[i],B[i],B[n]);tri(c,A[i],B[n],A[n])
      }
      const top=rings.at(-1),center=top.reduce((p,v)=>p.map((c,i)=>c+v[i]/facets),[0,0,0]);
      const pc=palette.at(-1);for(let i=0;i<facets;i++)tri(pc[i%pc.length],top[i],center,top[(i+1)%facets])
    }
    const peb=[[0x514f53,0x60585a],[0x9c9488,0x8e8d86,0xaa9e8e]],bas=[[0x31343b,0x3f454a],[0x585561,0x4e5056],[0x777579,0x6a6771],[0x918a7f,0x807d77]];
    const pale=[[0x5c5956,0x706554],[0x9e8d7a,0x8a8275],[0xb9ac94,0xb7ab97],[0xcfc2a9,0xc0b599]];
    if(k===0||k===1){
      const pal=k===0?bas:pale;
      stone(0,0,0,1.19,k===0?1.12:.79,.74,0,pal,[[-.38,.88,0],[.15,1,0],[.47,.94,.04],[.55,.97,.07],[.89,.74,.12]],7);
      stone(-.52,-.04,.46,.74,.46,.41,.095,[pal[0],pal[1],pal[2]],[[-.25,1,0],[.14,.94,.03],[.72,.81,.06]],6);
    }else if(k===2){
      stone(0,0,0,1.06,1.07,.83,0,[[0x4b5155,0x55585a],[0x767778,0x7d7a78],[0x98958b,0xa6a090],[0xb3ada0,0xaaa79c]],
        [[-.27,.68,0],[.11,1,0],[.45,.96,.04],[.8,.72,.03],[.97,.36,.06]],9);
    }else if(k===3||k===7){
      for(let j=0;j<9;j++){
        const u=(rand()-.5)*2.1,v=(rand()-.5)*1.03,r=.045+.17*(1-abs(u)*.46)*rand();
        const c=k===3?peb:bas;
        stone(u,.003,v,r*(1.06+rand()*.87),r*(k===3?.74:.46),r,rand()*tau,[c[j%2],c[1]],[[-.19,.78,0],[.23,1,0],[.82,.54,.04]],k===3?6:5)
      }
    }else if(k===4){
      const wood=[[0x746656,0x675f56],[0xb3a38b,0xb5aa96],[0xc5b6a1,0xcabd9d]];
      function branch(p,q,r){
        const dx=q[0]-p[0],dz=q[2]-p[2],l=hypot(dx,dz)||1;
        const face=(v,i,s)=>[v[0]+s*r*dz/l*cos(i*tau/5),v[1]+s*r*(1+sin(i*tau/5)),v[2]-s*r*dx/l*cos(i*tau/5)];
        for(let i=0;i<5;i++){const c=wood[i%3][i%2];tri(c,face(p,i,1),face(q,i,.63),face(q,i+1,.63));tri(c,face(p,i,1),face(q,i+1,.63),face(p,i+1,1))}
        for(let i=1;i<4;i++)tri(0xbfab8e,face(q,0,.63),face(q,i,.63),face(q,i+1,.63))
      }
      branch([-1.09,-.03,.12],[-.3,0,0],.097);branch([-.3,0,0],[.58,.025,-.13],.074);branch([.58,.025,-.13],[1.23,.079,-.04],.045);
      branch([-.18,.039,-.021],[.2,.12,.43],.043);branch([.38,.049,-.115],[.69,.097,-.42],.031)
    }else{
      const leaf=k===5?[0x534c37,0x61583d,0x777043,0x888052]:[0x656448,0x89885b,0xa49e66,0xbbaf76];
      const n=k===5?9:17;
      for(let j=0;j<n;j++){
        const a=rand()*tau,x=(rand()-.5)*.66,z=(rand()-.5)*.42,r=(k===5?.77:.29)*(.44+.78*rand()),h=k===5?.057:.36+.43*rand(),w=k===5?.04+.033*rand():.018+.016*rand();
        function pt(t,s){const bend=.08*sin(t*5.2+j)*t,l=t*r;
          return [x+l*cos(a)+(s*w+bend)*sin(a),-.025+h*(k===5?sin(PI*t):sin(t*2.08)),z+l*sin(a)-(s*w+bend)*cos(a)]}
        for(let e=0;e<2;e++){const t=e*.44,u=t+.44;const c=leaf[(j+e)%leaf.length];tri(c,pt(t,-1),pt(t,1),pt(u,.64));tri(c,pt(t,-1),pt(u,.64),pt(u,-.64))}
        tri(leaf[j%4],pt(.88,-.64),pt(.88,.64),pt(1,0))
      }
    }
  }
  function display(T,scene,model,survey,visible){
    // One draw per visible material family, not per rock or beach. Cache
    // immutable matrices at boot; near-first traversal drops distant tiny
    // stones rather than clipping the foreground if the pool is saturated.
    const objs=[],tmp=new T.Object3D(),ball=new T.Sphere(),offset=[];
    // One mineral program for every stone type. Incoming sun/sky/shadow/fog
    // still come from the game, while the damp tide mark follows world height.
    // A footprint gate suppresses sub-pixel mineral bands before they shimmer.
    const mineral=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
    mineral.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 strandWorld;\n'+s.vertexShader.replace('#include <project_vertex>',`
        strandWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
      s.fragmentShader='varying vec3 strandWorld;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 q=strandWorld;
        float detail=1.-smoothstep(.085,.42,length(fwidth(q)));
        float seam=q.y+.19*q.x-.124*q.z+.15*sin(.71*q.x+.46*q.z);
        float vein=(1.-smoothstep(.013,.05,abs(fract(seam*1.72)-.5)))*detail;
        float tide=.49+.063*sin(q.x*1.46+.38*q.z)+.037*sin(q.z*2.7+.51*q.x);
        float film=(1.-smoothstep(tide-.29,tide+.038,q.y))*.84;
        outgoingLight*=vec3(1.+.085*vein)*(1.-.33*film);
        vec3 N=normalize(cross(dFdx(q),dFdy(q))+vec3(.000001));
        float grazing=pow(1.-clamp(abs(dot(N,normalize(cameraPosition-q))),.0,1.),3.);
        outgoingLight+=film*(.025+.29*grazing)*vec3(.125,.176,.198);
        #include <opaque_fragment>`);
    };
    for(let j=-7;j<=7;j++)for(let i=-7;i<=7;i++)offset.push([i,j,i*i+j*j]);
    offset.sort((a,b)=>a[2]-b[2]);
    for(const batch of survey.tiles.values())for(const p of batch){
      tmp.position.set(p.x,p.y,p.z);tmp.rotation.set(p.rx,p.a,p.rz,'YXZ');tmp.scale.set(p.sx,p.sy,p.sz);
      tmp.updateMatrix();p.m=Float32Array.from(tmp.matrix.elements)
    }
    function use(k){
      if(objs[k])return objs[k];
      const original=model(api=>sculpt(k,api),names[k]),capacity=k<3?240:k===3||k===7?176:96;
      const inst=new T.InstancedMesh(original.geometry,k<4||k===7?mineral:original.material,capacity);
      inst.name='Литораль · '+names[k];inst.frustumCulled=false;inst.receiveShadow=true;inst.castShadow=k<=2;
      inst.count=0;inst.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(inst);return objs[k]=inst
    }
    return (p,fr,hidden=null)=>{
      for(const m of objs)if(m){m.count=0;m.visible=false}
      if(p.y>280)return;
      const ix=floor(p.x/32),iz=floor(p.z/32);
      for(const [a,b] of offset){
        const cell=survey.tiles.get(ix+a+(iz+b)*65536);if(!cell)continue;
        ball.center.set((ix+a+.5)*32,3,(iz+b+.5)*32);ball.radius=29;
        if(!visible(fr,ball))continue;
        for(const row of cell){
          if(hidden?.(row.x,row.y,row.z,2.1*row.sy,Math.max(row.sx,row.sz)))continue;
          const k=row.k,reach=k<3?min(208,79+67*row.sx):k===4?68:k===6?57:47;
          if((row.x-p.x)**2+(row.z-p.z)**2+(row.y-p.y)**2>reach*reach)continue;
          const m=use(k);if(m.count===m.instanceMatrix.count)continue;
          m.instanceMatrix.array.set(row.m,16*m.count++)
        }
      }
      for(const m of objs)if(m?.count){
        m.visible=true;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,16*m.count);m.instanceMatrix.needsUpdate=true
      }
    }
  }
  return {outline,bed,plan,sculpt,display,names}
})();
