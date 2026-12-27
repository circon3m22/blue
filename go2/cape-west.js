// Western cape • a real tidal through-cave, with a luminous side grotto.
// The same surveyed profile drives the terrain, walking, roof cutaway and art.
const CapeWest=(()=>{
  const {min,max,abs,hypot,sin,cos,floor,ceil,atan2,PI}=Math,tau=2*PI;
  const clamp=x=>min(1,max(0,x)),ease=x=>(x=clamp(x))*x*(3-2*x),lerp=(a,b,t)=>a+(b-a)*t;
  const bounds=[906,976,2653,2695],entry=[962.33,2669.33];
  // Each knot is world X, world Z, floor height, clear half-width.
  const path=[
    [962.5,2667.7,9.3,2.25],[958,2672,8.2,2.35],[952,2677,6.65,2.75],
    [947.5,2680,4.7,3.8],[941,2681.5,3.8,4.45],[935,2680,3.4,5.25],
    [929,2677,2.7,4.05],[923,2675,2.1,3.45],[917,2673,1.9,2.75]
  ];
  const grotto=[[935,2680,3.4,4.55],[937.2,2675.2,3.45,3.4],[940,2669.5,3.70,4.6],[940,2666.9,3.72,4.7]];
  const routes=[path,grotto],landmarks=[
    {id:'west-grotto',x:940,z:2667.8,label:'Светящийся грот',loot:'Янтарь',count:2,radius:1.55},
    {id:'west-tide',x:918.7,z:2671.8,label:'Приливный карман',loot:'Дублон',count:3,radius:1.55}
  ];
  const crystalAnchors=[
    [935.9,2666.8,1.4],[943.6,2667.4,1.6],[942.9,2671.0,1.6],[936.4,2670.9,1.45],
    [933.3,2674.8,1.15],[937.5,2683.85,1.22],[928.5,2679.75,.75],[942.5,2678.3,.84]
  ];
  // Shallow residual tide and seepage in little, otherwise unused niches.
  const wetPatches=[[942.1,2683.9,1.52,.83],[934.3,2676.2,1.28,.97],[939.0,2665.3,.86,.54]];
  const insideBox=(x,z,r=0)=>x>=bounds[0]-r&&x<=bounds[1]+r&&z>=bounds[2]-r&&z<=bounds[3]+r;
  // Capsule-like, blended corridor; at a junction both tunnels share the
  // same walkable floor instead of one branch building a wall across the other.
  function nearest(x,z,line){
    let out=null;
    for(let i=1;i<line.length;i++){
      const A=line[i-1],B=line[i],dx=B[0]-A[0],dz=B[1]-A[1],L=dx*dx+dz*dz;
      const t=clamp(((x-A[0])*dx+(z-A[1])*dz)/L),X=A[0]+t*dx,Z=A[1]+t*dz;
      const w=lerp(A[3],B[3],t),d=hypot(x-X,z-Z),q=d-w;
      if(!out||q<out.q)out={x:X,z:Z,y:lerp(A[2],B[2],t),w,d,q,i,t,along:i-1+t,dx:dx/Math.sqrt(L),dz:dz/Math.sqrt(L)};
    }
    return out;
  }
  function section(x,z){
    if(!insideBox(x,z))return null;
    const a=nearest(x,z,path),b=nearest(x,z,grotto),q=a.q<b.q?a:b,r=q===a?b:a;
    // blend the corridor/branch floors only in their shared opening
    const f=.5*ease((1.3-(r.q-q.q))/1.3);
    return {...q,y:lerp(q.y,r.y,f),branch:q===b,a,b};
  }
  function roofZone(x,z){
    if(!insideBox(x,z))return false;
    const a=nearest(x,z,path),b=nearest(x,z,grotto);
    return a.along>2.65&&a.along<7.55&&a.q<.4||b.along> .35&&b.q<.4;
  }
  function inside(x,z,y){
    const s=section(x,z);
    return !!s&&s.q<.4&&roofZone(x,z)&&(!Number.isFinite(y)||y<s.y+3.0);
  }
  // Protected part is wide enough for a rolling Knopik, a cave arch's legs,
  // and a continuous trail. All legacy props and intertidal blockers defer.
  function reserved(x,z,pad=0){
    if(!insideBox(x,z,pad))return false;
    const a=nearest(x,z,path),b=nearest(x,z,grotto);
    return min(a.q,b.q)<2.9+pad;
  }
  function sculpt(x,z,y){
    const s=section(x,z);if(!s||s.q>6.6)return y;
    const rough=.055*sin(x*1.17+z*.87)+.037*cos(x*2.35-z*1.42);
    // Dry interior follows a single-valued collision surface. In the
    // shoulders keep the ramp gradual enough that the real top camera sees
    // the walker even below the original contour, with jagged cliff shoulders.
    const cave=(s.branch?s.along>.3:s.along>2.4&&s.along<7.65);
    const y0=s.y+rough;
    const wall= max(0,y-y0);
    const shoulder=cave?min(wall,3.6+1.5*ease((s.q-1.6)/3)):wall;
    const rim=y0+shoulder*ease((s.q+.05)/(cave?3.9:4.7));
    return lerp(min(max(y0,rim),max(y0,y)),y,ease((s.q-2.2)/4.3));
  }
  function floorAt(x,z,base,actor){
    // Mn already reads the revised real heightfield. Don't override
    // heights with a second analytic floor or swallow existing map routes.
    return null;
  }
  function title(x,z){
    const s=section(x,z);if(!s||s.q>1.3)return '';
    if(s.b.q<.3&&s.b.along>1.35)return 'Светящийся грот';
    if(roofZone(x,z))return 'Пещера морского эха';
    if(s.a.along>7.1)return 'Приливный карман';
    return '';
  }
  function paint(pixels,surface,cn,X,Z,step,w,h){
    const i0=max(1,floor((bounds[0]-X)/step)),i1=min(w-1,ceil((bounds[1]-X)/step));
    const j0=max(1,floor((bounds[2]-Z)/step)),j1=min(h-1,ceil((bounds[3]-Z)/step));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=X+i*step,z=Z+j*step,s=section(x,z);if(!s||s.q>2.8)continue;
      const k=i+j*w,y=cn[k],core=ease((1.8-s.q)/2.4),cave=roofZone(x,z);
      if(y<.3)continue;
      const mottled=.52+.28*sin(.63*x-.81*z)+.14*sin(1.86*x+2.3*z);
      const strata=sin(x*.63-z*.34+1.9*sin(z*.43))*.5+.5;
      let rgb=cave?[48+23*mottled+12*strata,57+22*mottled+16*strata,63+24*mottled+17*strata]:
           s.a.along>7?[165+26*mottled,153+22*mottled,119+18*mottled]:[158+35*mottled,133+26*mottled,91+20*mottled];
      if(cave&&s.b.along>1.45&&s.b.q<.75){
        const shade=ease((.75-s.b.q)/2.1);rgb=rgb.map((v,b)=>lerp(v,[48,85,96][b],shade*.57))
      }
      if(cave){
        // The terrain's original Lambert/print shader receives these soft
        // geological hues; real crystal point lights still illuminate props.
        let reflected=0,damp=0;
        for(const [X,Z] of crystalAnchors)reflected=max(reflected,ease((3.3-hypot(x-X,z-Z))/3.3));
        for(const [X,Z,R,S] of wetPatches)damp=max(damp,ease((1.7-hypot((x-X)/R,(z-Z)/S))/.8));
        rgb=rgb.map((v,b)=>lerp(v,[43,68,77][b],damp*.65)+reflected*[1,25,32][b]);
      }
      for(let b=0;b<3;b++)pixels[4*k+b]=lerp(pixels[4*k+b],rgb[b],core*.94);
      // The dry trail uses the native print's road pigment. Inside the cave
      // retain the fractured damp stone instead of a bright painted stripe.
      if(!cave)surface[4*k+3]=max(surface[4*k+3],floor(205*ease((1.9-s.d)/1.45)));
    }
  }
  const colliders=[];
  function contact(p){
    if(!p||!insideBox(p.x,p.z,.8))return;
    const s=section(p.x,p.z);
    // Actual lower cave sides constrain the walker, but not a flyer or a
    // player approaching on the higher surrounding headland. Entrance ends
    // remain open all the way across their full width.
    if(s&&roofZone(p.x,p.z)&&s.d>.001&&p.y<s.y+2.4&&s.q>-.24&&s.q<.9){
      const R=s.w-.26,f=R/s.d;
      p.x=s.x+(p.x-s.x)*f;p.z=s.z+(p.z-s.z)*f;
    }
    for(const o of colliders){
      if(p.y<o.y-.35||p.y>o.y+o.h)continue;
      const dx=p.x-o.x,dz=p.z-o.z,r=hypot(dx,dz),R=o.r+.23;
      if(r>=R)continue;
      const t=r>1e-6?R/r:0;p.x=r>1e-6?o.x+dx*t:o.x+R;p.z=r>1e-6?o.z+dz*t:o.z;
    }
  }
  const rand=(seed=54537)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const slab=[0x41444e,0x535360,0x68626a,0x817475,0x8d8078,0x969184];
  const inner=[0x343b47,0x3e4955,0x4c535d,0x5c5966,0x66646f];
  const wet=[0x253b41,0x3e5052,0x536060,0x657271];
  function build(T,scene,art,height){
    const rng=rand(),root=new T.Group();root.name='Западный мыс — Пещера морского эха';scene.add(root);
    colliders.length=0;
    let roof,crystals,cache=[];const glowLights=[];
    const rockColor=(arr,i)=>arr[(i%arr.length+arr.length)%arr.length];
    const register=(x,z,r,h)=>{colliders.push({x,z,r,h,y:height(x,z)})};
    // A series of rough geological ribs. The measured corridor bends
    // naturally; no repeated cylinders or uniform straight tubes.
    const axes=[];
    function axis(line,first,last,isBranch){
      const segments=[];
      for(let n=first;n<last;n++){
        const a=line[n],b=line[n+1],L=hypot(b[0]-a[0],b[1]-a[1]),m=ceil(L/1.82);
        for(let i=0;i<m;i++){
          const t=i/m;
          segments.push({x:lerp(a[0],b[0],t),z:lerp(a[1],b[1],t),w:lerp(a[3],b[3],t),y:lerp(a[2],b[2],t)});
        }
      }
      const c=line[last];segments.push({x:c[0],z:c[1],w:c[3],y:c[2]});
      for(let i=0;i<segments.length;i++){
        const a=segments[max(0,i-1)],b=segments[min(segments.length-1,i+1)],l=hypot(b.x-a.x,b.z-a.z)||1;
        const s=segments[i];s.nx=-(b.z-a.z)/l;s.nz=(b.x-a.x)/l;
        s.w*=.96+.067*sin(i*1.47+Number(isBranch));
        s.y=height(s.x,s.z);s.h=3.10+.47*s.w+.35*sin(i*.57+Number(isBranch));
        s.j=i;s.branch=isBranch;
      }
      axes.push(segments);
    }
    axis(path,3,7,false);
    axis(grotto,1,3,true);
    const N=12;
    function pt(s,j,outer=false){
      const a=j*PI/N,ring=1+.075*sin(s.j*2.18+j*4.12+(s.branch?2.54:0))+.031*cos(j*2.9+s.x);
      const q=cos(a)*(s.w+(outer?1.26:0))*ring;
      const y=s.y+.12+sin(a)*(s.h+(outer?1.15:0))*ring+(outer?.14:.0);
      return [s.x+s.nx*q,y,s.z+s.nz*q];
    }
    function quad(tri,c,a,b,d,e){tri(c,a,b,d);tri(c,d,b,e)}
    function inOther(v,branch){
      const s=nearest(v[0],v[2],branch?path:grotto);return s.q<-.45;
    }
    function shell(api,top){
      const {tri}=api;
      for(const rows of axes)for(let k=1;k<rows.length;k++){
        const A=rows[k-1],B=rows[k];
        for(let j=0;j<N;j++){
          const lid=j>=2&&j<N-2;if(lid!==top)continue;
          const a=pt(A,j),b=pt(A,j+1),d=pt(B,j),e=pt(B,j+1);
          // Open the junction between the two caverns, never build a
          // blocking curtain of polygons where the side tunnel crosses.
          if(!lid&&[a,b,d,e].filter(v=>inOther(v,A.branch)).length>=2)continue;
          const aa=pt(A,j,true),bb=pt(A,j+1,true),dd=pt(B,j,true),ee=pt(B,j+1,true);
          const seam=(k*7+j*3+(A.branch?9:0)),c=rockColor(slab,seam+(j===0||j===N-1?1:0));
          quad(tri,rockColor(j===0||j===N-1?wet:inner,seam),a,b,d,e);
          quad(tri,c,aa,dd,bb,ee);
          if(k===1||k===rows.length-1){
            const l=k===1?[a,b,aa,bb]:[d,e,dd,ee];
            quad(tri,rockColor(slab,seam+3),l[0],l[1],l[2],l[3]);
          }
          // Mineral fault strips on a few exposed outer strata.
          if(j%3===0&&k%2===0){
            const mix=(p,q,t)=>p.map((v,i)=>lerp(v,q[i],t));
            const z=[mix(aa,bb,.19),mix(aa,bb,.28),mix(dd,ee,.19),mix(dd,ee,.29)];
            for(const p of z)p[1]+=.019;
            tri(rockColor(slab,seam+3),z[0],z[1],z[2]);tri(rockColor(slab,seam+2),z[2],z[1],z[3]);
          }
        }
      }
    }
    function shard(tri,x,y,z,h,r,lean,a,palette,N=5){
      const ring=(j,t)=>[x+r*(1-.38*t)*cos(a+j*tau/N)+lean*t*cos(a),y+h*t,z+r*(1-.38*t)*sin(a+j*tau/N)+lean*t*sin(a)];
      const tip=[x+lean*cos(a)*1.21,y+h,z+lean*sin(a)*1.21];
      for(let j=0;j<N;j++){
        const q=ring(j,0),b=ring(j+1,0),c=ring(j,.76),d=ring(j+1,.76);
        tri(palette[j%palette.length],q,b,c);tri(palette[j%palette.length],c,b,d);
        tri(palette[(j+1)%palette.length],c,d,tip);
      }
    }
    const base=art(api=>shell(api,false),'Западный мыс · боковые пласты морского грота');
    base.castShadow=base.receiveShadow=true;root.add(base);
    roof=art(api=>{
      shell(api,true);
      // Inward stalactites with split tips stay anchored to the roof.
      for(const rows of axes)for(let n=2;n<rows.length-2;n+=2){
        const s=rows[n];
        for(const j of [3,5,7,9]){
          if(rng()<.24)continue;
          const [x,y,z]=pt(s,j),r=.13+.33*rng(),h=.31+1.28*rng();
          shard(api.tri,x,y-.02,z,-h,r,.12*rng(),rng()*tau,[0x46525b,0x677076,0x393e4a],5);
        }
      }
    },'Западный мыс · своды и сталактиты');
    roof.castShadow=roof.receiveShadow=true;root.add(roof);
    // The top-down cutaway retains a real shadow-casting roof without
    // covering the walker, including the native shadow map and pixel pass.
    const visibleRoof=roof.material,shadowRoof=visibleRoof.clone();
    shadowRoof.colorWrite=false;shadowRoof.depthWrite=false;shadowRoof.transparent=false;
    const stone=art(({tri,bud,rod,box,pole})=>{
      const pick=a=>a[floor(rng()*a.length)];
      for(let i=0;i<122;i++){
        const line=i%5===0?grotto:path,j=floor(rng()*(line.length-1)),a=line[j],b=line[j+1],t=rng();
        const dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)||1,s=i%2?1:-1;
        const w=lerp(a[3],b[3],t),offset=s*(.76+rng()*.3)*w;
        const x=lerp(a[0],b[0],t)-offset*dz/l,z=lerp(a[1],b[1],t)+offset*dx/l,y=height(x,z),r=.15+.41*rng()**1.5;
        const q=section(x,z);if(!q||q.q< -1.04||!Number.isFinite(y))continue;
        const cave=roofZone(x,z);
        shard(tri,x,y-.13,z,r*(.42+.84*rng()),r*(1.1+.31*rng()),.23*rng(),rng()*tau,cave?wet:slab,5);
        if(cave&&i%7===0&&r>.39)register(x,z,r*.77,r*1.9);
      }
      // Sculpted entrance buttresses, eroded columns and the same naturally
      // bedded stone shelves as the cape. Clear central cross-section.
      for(const [x,z,r,h,a] of [[949.4,2684.4,1.6,3.5,.4],[946.1,2675.9,1.2,3.3,.7],
        [924,2679,1.2,2.85,1.5],[923,2671.05,1.1,2.35,1.2],[919.6,2676.1,.82,1.48,.5],
        [932.1,2683.8,1.02,1.9,.7],[939.4,2674.5,.64,1.22,1.7],[941.9,2670.8,.82,2.3,1.35]]){
        const y=height(x,z);
        for(let j=0;j<4;j++)shard(tri,x+.21*j*cos(a),y+h*j*.20-.11,z+.15*j*sin(a),h*.44,r*(1-j*.16),.14*j,a+j*.24,slab,6)
        const q=section(x,z);if(q&&q.q>-.85)register(x,z,.8*r,h);
      }
      // Natural shell drifts and aborted driftwood branch on the sea shelf.
      for(let i=0;i<34;i++){
        const a=i*2.4,x=917.2+3.4*cos(a)*rng(),z=2672.6+2.1*sin(a)*rng(),y=height(x,z),r=.045+.11*rng();
        if(y<.4||nearest(x,z,path).d<.65)continue;
        bud(pick([0xe5cfb5,0xbca18c,0xa38278]),x,y+.065,z,r,.07+r*.13,.67*r,0,a,.13);
      }
      for(let j=0;j<7;j++){
        const x=914.8+j*.25,z=2674.5+.32*sin(j*.69),y=height(x,z);
        if(j)rod(0x7d695b,[x-.26,height(x-.26,z)+.07,z-.06],[x,y+.09,z],.085);
      }
    },'Западный мыс · осыпь, корни и приливные раковины');
    stone.receiveShadow=true;stone.castShadow=true;root.add(stone);
    // Crystal clusters occupy the chamber edges; footsteps stay clear all
    // the way to the survey relic. A warm mineral glint near the tide end
    // contrasts with the colder subterranean chamber.
    const seep=art(({tri,bud})=>{
      for(const [x,z,r,s] of wetPatches){
        const n=19,pt=(a,k)=>{
          const X=x+cos(a)*r*k*(.94+.08*sin(a*5)),Z=z+sin(a)*s*k*(.95+.09*cos(a*3));
          return [X,height(X,Z)+.039,Z]
        };
        for(let i=0;i<n;i++){
          const a=i*tau/n,b=(i+1)*tau/n;
          quad(tri,i%3?0x344c55:0x42636c,pt(a,.19),pt(a,.76),pt(b,.19),pt(b,.76));
          quad(tri,i%2?0x48646b:0x384f57,pt(a,.76),pt(a,1),pt(b,.76),pt(b,1));
          tri(0x293f4c,pt(a,0),pt(a,.19),pt(b,.19));
        }
        for(let i=0;i<5;i++){
          const a=.1+i*.36,rr=.26+.12*i;
          const A=pt(a,rr),B=pt(a+.17,rr),C=pt(a,rr+.034);
          A[1]+=.008;B[1]+=.008;C[1]+=.008;
          tri(i%2?0x6a9698:0x77aba8,A,B,C);
        }
        for(let i=0;i<8;i++){
          const a=i*2.39,X=x+cos(a)*r*1.03,Z=z+sin(a)*s*1.05;
          bud(i%3?0x49575a:0x778481,X,height(X,Z)+.033,Z,.087+.06*rng(),.066,.071);
        }
      }
      // Low stone flakes along the inner walk, not full-sized obstacles.
      for(let i=0;i<63;i++){
        const a=path[3+floor(rng()*4)],x=a[0]+(rng()-.5)*5,z=a[1]+(rng()-.5)*5;
        const q=section(x,z);if(!q||q.q>-.8||!roofZone(x,z))continue;
        const r=.035+.11*rng(),y=height(x,z);
        shard(tri,x,y-.02,z,.045+.055*rng(),r,.016,rng()*tau,inner,5);
      }
    },'Западный мыс · мокрые каменные лужицы и минеральная крошка');
    seep.receiveShadow=true;root.add(seep);
    const darkCrystal=art(({tri,bud})=>{
      for(const [x,z,H] of crystalAnchors){
        const y=height(x,z);
        register(x,z,.49,H);
        bud(0x3d4d57,x,y+.08,z,.67,.34,.7);
        for(let i=0;i<6;i++)shard(tri,x+.49*cos(i*2.4),y-.09,z+.47*sin(i*2.4),H*(.23+.72*rng()),.09+.16*rng(),.09+.29*rng(),i*2.36,
          [0x345c67,0x4a8292,0x66b2b4,0x6190ae,0x387082],5);
      }
    },'Западный мыс · друзы морского стекла');
    darkCrystal.castShadow=darkCrystal.receiveShadow=true;root.add(darkCrystal);
    crystals=art(({tri,bud})=>{
      for(const [x,z,H] of crystalAnchors){
        const y=height(x,z);
        shard(tri,x,y+.04,z,H,.14,.29,.45,[0x65b9c9,0x85e2d3,0x348b9d,0x50c5d5,0xa7e5df],5);
        for(let i=0;i<4;i++){
          const a=i*2.4+.68,dx=x+.33*cos(a),dz=z+.29*sin(a),Y=height(dx,dz);
          shard(tri,dx,Y+.12,dz,.37+.37*rng(),.071+.05*rng(),.16,a,[0x63b5cf,0x92d6ce,0x5c89c6],4);
        }
      }
      // Scattered fungal lights along the lower damp bedding, tiny enough
      // not to impede the walker.
      for(let i=0;i<37;i++){
        const j=i%crystalAnchors.length,[cx,cz]=crystalAnchors[j],a=i*2.4,x=cx+.61*cos(a),z=cz+.61*sin(a),y=height(x,z);
        bud(i%3?0x7bd8c8:0xb6ebe0,x,y+.065,z,.056,.076,.056);
      }
    },'Западный мыс · биолюминесценция');
    crystals.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    root.add(crystals);
    for(const [x,z,color,power] of [[940,2668,0x65c5dc,8.2],[936,2680,0x58a8bf,6.2]]){
      const light=new T.PointLight(color,power,9,.9);light.position.set(x,height(x,z)+1.4,z);light.visible=false;root.add(light);
      glowLights.push({light,power,x,z});
    }
    // Readable treasure forms without a fake menu or additional campaign.
    for(const marker of landmarks){
      const isShell=marker.id==='west-grotto',x=marker.x,z=marker.z,y=height(x,z);
      const m=art(({tri,bud,rod,box})=>{
        if(isShell){
          const R=.42;
          // Five spiralling planes leave a small iridescent lunar shell on
          // a flat low crystal plinth. The actual pickup belongs to CapeExplore.
          for(let j=0;j<19;j++){
            const t=j/18,a=t*tau*2.1,r=R*(1-t*.86),b=a+.73;
            tri(j%3===0?0xc6f5da:j%3===1?0x64becd:0x9eddcd,[x+r*cos(a),y+.21+t*.12,z+r*sin(a)],[x+r*cos(b),y+.28+t*.1,z+r*sin(b)],[x,y+.12,z]);
          }
          bud(0x4e6970,x,y+.079,z,.64,.14,.53);
        }else{
          box(0x705543,x,y+.14,z,.51,.28,.41,0,.37);
          box(0xc9a16a,x,y+.31,z,.56,.14,.46,0,.37);
          box(0xffcc6b,x,y+.28,z+.21,.13,.11,.08,0,.37);
        }
      },'Западный мыс · '+marker.label);
      m.castShadow=true;m.receiveShadow=true;root.add(m);cache.push({m,id:marker.id});
    }
    function update(p,cam,t,walking,claimed){
      if(!p||!cam){root.visible=false;return}
      const near=hypot(p.x-944,p.z-2675);
      root.visible=near<310||hypot(cam.position.x-944,cam.position.z-2675)<340;
      if(!root.visible)return;
      const entered=walking&&inside(p.x,p.z,p.y),cutaway=entered&&(cam.isOrthographicCamera||cam.position.y>p.y+2.9);
      roof.material=cutaway?shadowRoof:visibleRoof;
      // The real shadows still persist under the cutaway; luminous details
      // only light nearby interiors, no expensive shadow-casting point lamps.
      for(const L of glowLights){
        L.light.visible=entered&&hypot(p.x-L.x,p.z-L.z)<19;
        L.light.intensity=L.power*(.97+.026*sin(t*.71+L.x));
      }
      for(const item of cache)item.m.visible=!(typeof claimed==='function'?claimed(item.id):claimed?.has?.(item.id));
    }
    return update;
  }
  return {bounds,entry,path,grotto,routes,landmarks,section,sculpt,floor:floorAt,reserved,paint,build,contact,inside,title};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CapeWest;
