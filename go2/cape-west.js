// West Cape • subterranean tide passage within the actual island relief.
// Upper terrain, lower walk surface, portal mask and internal geological skin
// are independent layers.
const CapeWest=(()=>{
  const {min,max,abs,hypot,sin,cos,floor,ceil,PI}=Math,tau=2*PI;
  const clamp=x=>min(1,max(0,x)),ease=x=>(x=clamp(x))*x*(3-2*x),lerp=(a,b,t)=>a+(b-a)*t;
  const bounds=[906,976,2653,2695],entry=[962.33,2669.33];
  // World X,Z, lower walk level and clear half-width. Same atlas/discovery
  // coordinates as the original optional cape exploration route.
  const path=[
    [962.5,2667.7,9.3,2.25],[958,2672,8.2,2.35],[952,2677,6.65,2.1],
    [947.5,2680,4.7,2.55],[941,2681.5,3.8,3.97],[935,2680,3.4,5.25],
    [929,2677,2.7,3.74],[923,2675,2.1,2.41],[917,2673,1.9,2.75]
  ];
  const grotto=[[935,2680,3.4,4.55],[937.2,2675.2,3.45,3.4],[940,2669.5,3.7,4.6],[940,2666.9,3.72,4.7]];
  const routes=[path.slice(0,2)],landmarks=[
    {id:'west-grotto',x:940,z:2667.8,label:'Светящийся грот',loot:'Янтарь',count:2,radius:1.55},
    {id:'west-tide',x:918.7,z:2671.8,label:'Приливный карман',loot:'Дублон',count:3,radius:1.55}
  ];
  const crystalAnchors=[
    [935.9,2666.8,1.13],[943.6,2667.4,1.21],[942.9,2671,1.03],[936.4,2670.9,.83],
    [933.3,2674.8,.72],[937.5,2683.85,.88],[928.5,2679.75,.57],[942.5,2678.3,.58]
  ];
  const seeps=[[940.5,2683.05,1.45,.69],[934.3,2676.2,1.37,.82],[939,2665.3,1.32,.68],
    [942.2,2668.55,.72,1.4],[932.7,2680.75,.9,1.25],[937.7,2672.42,.51,1.18]];
  const insideBox=(x,z,r=0)=>x>=bounds[0]-r&&x<=bounds[1]+r&&z>=bounds[2]-r&&z<=bounds[3]+r;
  let upperHeight=null;
  function setTerrain(height){upperHeight=typeof height==='function'?height:null}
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
    const f=.5*ease((1.3-(r.q-q.q))/1.3);
    return {...q,y:lerp(q.y,r.y,f),branch:q===b,a,b};
  }
  // The actual apertures are narrow strips of the original terrain face.
  // Covered roof continues over the lower void at all other positions.
  const eastStart=2.67,eastRim=3.18,westRim=6.82,westEnd=7.36;
  function signed(s){
    const a=s.a,b=s.b;
    const qa=max(a.q,(eastStart-a.along)*5.35,(a.along-westEnd)*6.15);
    // The branch begins in the main chamber, merging rather than closing
    // a second arch across the common floor.
    const qb=b.q;
    return {q:min(qa,qb),qa,qb};
  }
  function profile(s,x,z){
    return s.y+.045*sin(x*1.17+z*.87)+.028*cos(x*2.35-z*1.42);
  }
  function cavity(x,z){
    const s=section(x,z);if(!s)return null;
    let {q,qa,qb}=signed(s);const a=s.a,b=s.b;
    if(q>1.3)return null;
    const mouth=qa<=qb&&a.q<1.3&&a.along>=eastStart-.1&&a.along<=westEnd+.1&&
      (a.along<eastRim||a.along>westRim);
    const buried=!mouth&&(qa<=qb?a.along>=eastRim&&a.along<=westRim:b.q<1.3);
    const y=profile(s,x,z),vault=1-ease(s.d/s.w),
      desired=y+2.43+vault*(1.12+1.85*ease((s.w-2.9)/1.7))+.13*cos(.92*x+.71*z)+.08*sin(x*2.35-z);
    // When the real upper sampler is available, all roof/side vertices are
    // capped underneath the existing heightfield (never on top of it).
    const surveyed=upperHeight?upperHeight(x,z):Infinity,cover=surveyed-y;
    if(buried&&Number.isFinite(surveyed))q=max(q,(1.93-cover)*1.25);
    const skin=.29+.43*ease((cover-2.70)/1.5),ceiling=min(desired,surveyed-skin);
    return {covered:buried&&q<=.4,portal:mouth&&q<=.4,buried,mouth,floor:y,ceiling,q};
  }
  function tunnelFloor(x,z){
    const o=cavity(x,z);return o&&(o.covered||o.portal)&&o.q<=.7?o.floor:null;
  }
  function tunnelCeiling(x,z){
    const o=cavity(x,z);return o?.covered&&o.q<=.7?o.ceiling:null;
  }
  function entrance(x,z){const o=cavity(x,z);return !!o?.portal&&o.q<=.18}
  const portal=entrance;
  function layer(p,base,previous){
    if(!p||!Number.isFinite(p.x+p.y+p.z))return 'upper';
    const o=cavity(p.x,p.z);if(!o||o.q>.7||(!o.covered&&!o.portal))return 'upper';
    if(previous==='lower'||previous===true)return 'lower';
    if(o.portal&&o.q<=.18&&p.y<o.floor+2.10)return 'lower';
    if(o.covered&&Number.isFinite(base)&&p.y<base-.77&&p.y<o.ceiling+.14)return 'lower';
    return 'upper';
  }
  function inside(x,z,y){
    const o=cavity(x,z);
    return !!o?.covered&&o.q<=.36&&(!Number.isFinite(y)||y<o.ceiling+.14);
  }
  function floorAt(x,z,base,actor){
    const o=cavity(x,z);if(!o||o.q>.7||(!o.covered&&!o.portal))return null;
    if(o.portal&&o.q<=.18)return o.floor;
    if(!actor)return null;
    const prior=actor.capeLayer??actor.caveLayer??actor.layer??actor.westLayer;
    if(prior==='lower'||prior===true)return o.floor;
    if(prior==='upper'||prior===false)return null;
    const s=cavity(actor.x,actor.z);
    const actorUpper=upperHeight?upperHeight(actor.x,actor.z):s?.ceiling;
    return s&&s.q<=.7&&layer(actor,actorUpper)==='lower'?o.floor:null;
  }
  // Only sculpt the exposed approach and the lips of the apertures. The
  // headland over the entire covered passage is returned BIT-UNCHANGED.
  function sculpt(x,z,y){
    const s=section(x,z);if(!s)return y;
    const a=s.a,b=s.b,{q,qa,qb}=signed(s);
    // Deliberately independent of the bound native sampler, because this
    // function is also used while that terrain is being calculated.
    const cover=qa<=qb?a.along>=eastRim&&a.along<=westRim:b.q<1.3;
    if(cover&&q<=1.05)return y;
    if(a.along>eastRim&&a.along<westRim)return y;
    if(a.q>5.3)return y;
    const d=ease((3.75-a.q)/3.32),end= a.along<eastRim?ease((eastRim-a.along)/.28):ease((a.along-westRim)/.31);
    // At the last cells the native cliff rises to its real top. The portal
    // cuts the face; the lower floor mesh continues exactly from the ramp.
    return lerp(y,a.y+.04*sin(x*1.17+z*.87),d*end);
  }
  function reserved(x,z,pad=0){
    if(!insideBox(x,z,pad))return false;
    const s=section(x,z);if(!s)return false;
    const o=cavity(x,z);
    // No floaty legacy trees on a cutaway, but retain the natural headland's
    // vegetation outside the small projected void instead of the old broad trench.
    if(o?.covered&&o.q<.35+pad)return true;
    if(o?.portal&&o.q<1.4+pad)return true;
    if(s.a.along<=eastRim||s.a.along>=westRim)return s.a.q<1.9+pad;
    return false;
  }
  function cutaway(x,z){
    const s=section(x,z);return !!s&&signed(s).q<6.45;
  }
  function title(x,z,y){
    const s=section(x,z);if(!s||s.q>1.3)return '';
    if(inside(x,z,y))return s.b.q<.3&&s.b.along>1.35?'Светящийся грот':'Пещера морского эха';
    if(s.a.along>7.1)return 'Приливный карман';
    return '';
  }
  function paint(pixels,surface,cn,X,Z,step,w,h){
    const i0=max(1,floor((bounds[0]-X)/step)),i1=min(w-1,ceil((bounds[1]-X)/step));
    const j0=max(1,floor((bounds[2]-Z)/step)),j1=min(h-1,ceil((bounds[3]-Z)/step));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=X+i*step,z=Z+j*step,s=section(x,z);if(!s)continue;
      const a=s.a,o=cavity(x,z);
      // Cave pigment belongs to lower terrain ONLY. Native hill surface
      // continues to use the original soil/noise and tree shadows.
      if(o?.covered&&o.q<=1.3||a.along>eastRim&&a.along<westRim||a.q>2.4)continue;
      const k=i+j*w,y=cn[k],core=ease((1.7-a.q)/2.3);if(y<.3)continue;
      const t=.52+.28*sin(.63*x-.81*z)+.14*sin(1.86*x+2.3*z),rgb=[157+31*t,132+26*t,95+21*t];
      for(let b=0;b<3;b++)pixels[4*k+b]=lerp(pixels[4*k+b],rgb[b],core*.52);
      surface[4*k+3]=max(surface[4*k+3],floor(205*ease((1.9-a.d)/1.45)));
    }
  }
  const colliders=[];
  function contact(p,mode){
    if(!p||!insideBox(p.x,p.z,.8))return;
    const s=section(p.x,p.z),o=cavity(p.x,p.z),given=mode??p.capeLayer??p.caveLayer??p.layer;
    const below=given==='lower'||given===true||(!(given==='upper'||given===false)&&o?.covered&&p.y<o.ceiling-.34);
    if(below&&o?.covered&&o.q>-.27&&o.q<1.2&&s.d>.001){
      // Interior side constraint only, never blocks a surface visitor.
      const {qa,qb}=signed(s),r=qa<=qb?s.a:s.b,f=(r.w-.29)/r.d;
      if(Number.isFinite(f)&&f>=0){p.x=r.x+(p.x-r.x)*f;p.z=r.z+(p.z-r.z)*f}
    }
    // At the two curved mouth rims the shoulders narrow above walking
    // height. Constrain the same side of the actual arched opening.
    if(s&&o&&(below||p.y<o.floor+1.6)&&
      (abs(s.a.along-3.23)<.20||abs(s.a.along-6.77)<.20)&&s.a.d>s.a.w*.72&&s.a.q<.4){
      const r=s.a,f=(r.w*.72-.20)/max(.001,r.d);
      p.x=r.x+(p.x-r.x)*f;p.z=r.z+(p.z-r.z)*f;
    }
    for(const o of colliders){
      if(p.y<o.y-.35||p.y>o.y+o.h)continue;
      const dx=p.x-o.x,dz=p.z-o.z,r=hypot(dx,dz),R=o.r+.23;
      if(r>=R)continue;
      const t=r>1e-6?R/r:0;p.x=r>1e-6?o.x+dx*t:o.x+R;p.z=r>1e-6?o.z+dz*t:o.z;
    }
  }
  // Signed contour of the actual subterranean footprint. Triangles are
  // clipped to the opening, sharing the same field as the terrain bridge.
  function contourField(x,z){
    const s=section(x,z),o=cavity(x,z);
    // Small skirt overlap into the retained native terrain; the triangle
    // mask's q=.4 precision cannot expose the blue horizon through a seam.
    return s?(o?.q??signed(s).q)-.54:10;
  }
  function build(T,scene,art,height){
    setTerrain(height);colliders.length=0;
    const root=new T.Group();root.name='Западный мыс • нижний пласт';scene.add(root);
    const rand=(seed=54537)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),rng=rand();
    const rock=[0x4b4d51,0x53545a,0x5d5a5a,0x636166,0x55595b,0x4b5557],
          dark=[0x333e43,0x3e484a,0x4a4b4a,0x515352,0x41494b],
          vein=[0x6e6862,0x65706b,0x74716a,0x5c6360];
    const color=(p,x,z,k=0)=>p[abs(floor(x*11.37+z*13.53+k*4.82))%p.length];
    const ground=(x,z)=>tunnelFloor(x,z)??height(x,z);
    const register=(x,z,r,h)=>{colliders.push({x,z,r,h,y:ground(x,z)})};
    function quad(tri,c,a,b,d,e){tri(c,a,b,d);tri(c,d,b,e)}
    function shard(tri,x,y,z,h,r,lean,a,palette,N=5){
      const ring=(j,t)=>[x+r*(1-.38*t)*cos(a+j*tau/N)+lean*t*cos(a),y+h*t,z+r*(1-.38*t)*sin(a+j*tau/N)+lean*t*sin(a)];
      const tip=[x+lean*cos(a)*1.21,y+h,z+lean*sin(a)*1.21];
      for(let j=0;j<N;j++){
        const q=ring(j,0),b=ring(j+1,0),c=ring(j,.76),d=ring(j+1,.76);
        tri(palette[j%palette.length],q,b,c);tri(palette[j%palette.length],c,b,d);
        tri(palette[(j+1)%palette.length],c,d,tip);
      }
    }
    const contour=[],triangles=[],step=.77;
    function cut(a,b){
      const t=a[2]/(a[2]-b[2]);return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),0];
    }
    function clip(A,B,C){
      const poly=[],edge=[],src=[A,B,C];
      for(let i=0;i<3;i++){
        const a=src[i],b=src[(i+1)%3],ia=a[2]<0,ib=b[2]<0;
        if(ia)poly.push(a);
        if(ia!==ib){const p=cut(a,b);poly.push(p);edge.push(p)}
      }
      if(edge.length===2&&hypot(edge[0][0]-edge[1][0],edge[0][1]-edge[1][1])>.015)contour.push(edge);
      for(let i=1;i+1<poly.length;i++)triangles.push([poly[0],poly[i],poly[i+1]]);
    }
    for(let z=bounds[2];z<bounds[3];z+=step)for(let x=bounds[0];x<bounds[1];x+=step){
      const pt=(X,Z)=>[X,Z,contourField(X,Z)];
      const A=pt(x,z),B=pt(x+step,z),C=pt(x,z+step),D=pt(x+step,z+step);
      if(min(A[2],B[2],C[2],D[2])>0)continue;
      clip(A,C,B);clip(C,D,B);
    }
    // Sidewall only where the actual lower void has native cover. At both
    // mouths no end cap is made: the player can physically cross the aperture.
    function walls({tri},upper){
      for(const [a,b] of contour){
        const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5,o=cavity(x,z),s=section(x,z);
        if(!o||!s||(!o.buried&&!o.mouth))continue;
        // Complete the lateral rock skirts along the portal. The
        // longitudinal caps must stay empty so either aperture is walkable.
        if(o.mouth&&s.a.q<.20&&(s.a.along<eastStart+.14||s.a.along>westEnd-.14))continue;
        const A=side(a),B=side(b);
        if(A.top-A.y<.14||B.top-B.y<.14)continue;
        function side(p){
          const x=p[0],z=p[1],o=cavity(x,z),y=o?.floor??ground(x,z);
          return {x,z,y,top:max(y+.02,height(x,z)-.025)};
        }
        // Split the rock face into lower fractured bedding and its higher
        // natural overburden. The latter is hidden only in gameplay cutaway.
        const lower=a=>min(a.top,a.y+1.72+.16*sin(a.x*1.7+a.z*.5));
        const loA=upper?lower(A):A.y-.025,hiA=upper?A.top:lower(A),
          loB=upper?lower(B):B.y-.025,hiB=upper?B.top:lower(B);
        if(hiA-loA<.03||hiB-loB<.03)continue;
        const row=(v,lo,hi,t)=>{
          const y=lerp(lo,hi,t),f=.18*sin(v.x*1.4+v.z*.61+y*2.7);
          return [v.x+f,y,v.z+.18*cos(v.x+.77*v.z-y*2.5)];
        };
        for(let i=0;i<3;i++){
          const t=i/3,u=(i+1)/3,
            c=i===1&&abs(sin(x*.56-z*.71+hiA*.82))>.7?color(vein,x,z,1):color(i===0&&!upper?dark:rock,x,z,i+Number(upper)*3);
          quad(tri,c,row(A,loA,hiA,t),row(B,loB,hiB,t),row(A,loA,hiA,u),row(B,loB,hiB,u));
        }
      }
    }
    const low=art(A=>walls(A,false),'Грот · нижние подземные слои');
    const high=art(A=>walls(A,true),'Грот · подземный боковой пласт');
    low.castShadow=high.castShadow=true;low.receiveShadow=high.receiveShadow=true;root.add(low,high);
    // The eroded shelves intersect the perimeter of each real cut. Keep the
    // middle open at foot level and drape only the exposed seaward edges.
    const mouths=art(api=>{
      const {ledge,vine,tuft}=CapeWilds;
      for(const [index,t,dir] of [[3,.18,1],[6,.82,-1]]){
        const A=path[index],B=path[index+1],dx=B[0]-A[0],dz=B[1]-A[1],l=hypot(dx,dz),
          ax=dx*dir/l,az=dz*dir/l,X=lerp(A[0],B[0],t),Z=lerp(A[1],B[1],t),
          Y=lerp(A[2],B[2],t),angle=Math.atan2(az,ax);
        const point=(u,d)=>[X-az*u+ax*d,Z+ax*u+az*d];
        const beds=[
          [-5,.3,2.4,3.8,-1.9,8.2],[-3.8,-1.7,2.3,1.96,-1,5.4],
          [4.5,-.4,3.1,2.5,-1.7,7.3],[6.8,-2.8,2.4,3,-1,4.7],
          [-2.7,.3,2.2,1.54,1.78,4.4],[2.5,.1,2.5,1.42,2.1,3.8],
          [.22,.25,2.16,3.33,3.02,2.46],[-1.45,.75,2.58,3.63,4.69,2.36],
          [2.91,1,1.9,3.08,4.78,2.31]
        ];
        for(const [u,d,r,w,b,h] of beds){
          const [x,z]=point(u,d);
          ledge(api,x,Y+b,z,r,w,h,angle+.19*sin(u),floor(x*23),true);
          if(b<0)CapeWilds.register(x,z,r*.96,w*.98,angle,Y+b+h);
          const top=Y+b+h;
          for(let i=0;i<9;i++){
            const du=(rng()-.5)*w*1.35;
            const [a,c]=point(u+du,d-r*.63);
            tuft(api,a,top-.24,c,.6+.65*rng(),i+floor(x),i%4===0);
            const [m,n]=point(u+du,d-r*.89);
            vine(api,m,top-.29,n,(abs(u+du)<1.36?.82:2.2)*(.6+rng()),i*479);
          }
        }
      }
      // A dogleg and two outriders conceal the slit from the bay trail.
      for(const [x,z,r,s,h,a] of [[953,2673,3.1,2.26,4.42,-.57],[953,2681.8,3.5,2.42,4.96,-.3],
        [957,2679,3.1,1.45,3.2,-.63],[949.5,2675,2.74,1.45,3.26,-.69],[962,2674.1,2,1.25,2.1,.05]]){
        const y=height(x,z);
        ledge(api,x,y-2,z,r,s,h+2,a,floor(x*11),true);
        CapeWilds.register(x,z,r,s,a,y+h);
        for(let i=0;i<6;i++)tuft(api,x+.52*r*cos(i),y+h-.14,z+.38*s*sin(i),.87,i,i%2);
      }
    },'Грот · сланец над входами');
    mouths.castShadow=mouths.receiveShadow=true;root.add(mouths);
    const roof=art(({tri})=>{
      for(const row of triangles){
        const x=(row[0][0]+row[1][0]+row[2][0])/3,z=(row[0][1]+row[1][1]+row[2][1])/3,o=cavity(x,z);
        if(!o?.buried)continue;
        const v=row.map(p=>{
          const x=p[0],z=p[1],s=cavity(x,z),Y=min(height(x,z)-.09,s?.ceiling??height(x,z)-.18);
          return [x,Y,z]
        });
        if(v.some((p,i)=>p[1]<(cavity(p[0],p[2])?.floor??ground(p[0],p[2]))+.55))continue;
        tri(color(dark,x,z,2),v[2],v[1],v[0]);
      }
      // Fissure-fed deposits taper in irregular groups on the high vault.
      for(let j=0;j<90;j++){
        const a=j*2.4,x=(j%2?939.9:935)+3.6*cos(a)*rng(),z=(j%2?2668:2680)+3.8*sin(a)*rng();
        const o=cavity(x,z);
        if(!o?.covered||o.q>-.42)continue;
        const h=min(o.ceiling-o.floor-2.06,.27+rng()*.95);
        if(h>.2)shard(tri,x,o.ceiling+.21,z,-h-.21,.06+h*.16,.07,a,vein,6);
      }
      for(const [x,z,r,h] of [[944,2681.8,.18,.62],[939,2679.8,.26,.88],[933.9,2681.4,.21,.76],
        [937.5,2675.8,.17,.56],[939.1,2668.6,.24,.87],[942,2668.5,.19,.68]]){
        const s=cavity(x,z),Y=s?.ceiling;
        if(!s?.covered||!Number.isFinite(Y)||Y-s.floor<h+1.8)continue;
        shard(tri,x,Y+.13,z,-h,r,.08,rng()*tau,dark,5);
      }
    },'Грот · настоящий нижний свод под рельефом');
    roof.castShadow=roof.receiveShadow=true;root.add(roof);
    CapeWilds.weather(T,low,high,mouths,roof);
    CapeWilds.cameraRock(T,mouths);
    // Neither upper wall nor ceiling is ever above Mn. During gameplay
    // cutaway they still cast actual shadows so the lower chamber remains dark.
    // Orthographic section through the rock mass. Out beyond the chamber
    // walls the cut runs back up into the original hillside. Render only
    // while below the roof. Never change the survey or the walk surface.
    const cutBed=art(({tri})=>{
      const sample=(x,z)=>{
        const s=section(x,z),d=signed(s).q,y=profile(s,x,z);
        const outside=s.a.along<eastStart+.05||s.a.along>westEnd-.05;
        const ramp=outside?ease((s.a.d-1.42)/1.32):1;
        const rock=ease((d-.05)/.67)*ramp,outer=ease((d-3.6)/3.3);
        const h=height(x,z),f=.116*cos(x*2+z)+.12*sin(z*1.78-x);
        const surface=lerp(y,y+.88+f,rock);
        const ledge=lerp(surface,h-.06,outer);
        const lip=abs(s.a.along-3.1)<.45||abs(s.a.along-6.9)<.45;
        return {p:[x,lip&&d>0?min(ledge,h):ledge,z],d,ramp};
      };
      let prev;
      const palette=[0x456166,0x393c48,0x5c5350,0x48434a,0x666051,0x927c5d].map(v=>new T.Color(v)),ink=new T.Color();
      for(let j=0;j<=116;j++){
        const row=[];
        for(let i=0;i<=193;i++){
          const x=906+i*.36,z=2653+j*.36,q=sample(x,z);
          row.push(q);if(!i||!j)continue;
          const d=q.d;
          if(d>10.2&&row[i-1].d>10.2&&prev[i].d>10.2&&prev[i-1].d>10.2)continue;
          // The top-down cut is one continuous weathered cross-section.
          // Let irregular sediment seams flow through the section rather than
          // assigning a different random colour to every .36m square.
          const c=ink.copy(palette[0]).lerp(palette[1],ease((d+.55)/1.22));
          c.lerp(palette[2],ease((d-.48)/1.56));
          c.lerp(palette[3],ease((d-2.0)/2.9));
          const rim=ease((d-4.1)/5.7);
          c.lerp(palette[4],rim*.70);
          c.lerp(palette[5],1-ease(q.ramp/.78));
          const stratum=.5+.5*sin(q.p[1]*9.2+sin(x*.54+z*.31)*1.8);
          c.multiplyScalar(.94+.09*stratum+.05*sin(x*.72-z*.39));
          rng(); // preserve the existing deterministic decor sequence
          quad(tri,c.getHex(),prev[i-1].p,prev[i].p,row[i-1].p,row[i].p);
        }
        prev=row;
      }
    },'Грот · сечение породы');
    CapeWilds.weather(T,cutBed);cutBed.visible=false;root.add(cutBed);
    const hide=[roof,high,mouths].map(m=>{const mat=m.material,black=mat.clone();black.colorWrite=false;black.depthWrite=false;black.transparent=false;return {m,mat,black}});
    const decoration=art(({tri,bud,rod,box})=>{
      // Recesses with staggered mineral shelves along the cave wall.
      for(const [a,b] of contour){
        const x=a[0],z=a[1],s=cavity(x,z);
        if(!s?.buried||rng()>.44)continue;
        const angle=Math.atan2(b[1]-z,b[0]-x),r=.54+rng()*.74;
        CapeWilds.ledge({tri},x,s.floor-.28,z,r,.57,.53+rng()*1.23,angle,floor(x*413),true);
      }
      for(let i=0;i<120;i++){
        const j=3+floor(rng()*4),a=path[j],b=path[j+1],t=rng(),dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz);
        const offset=(i%2?1:-1)*lerp(a[3],b[3],t)*(.69+.19*rng()),x=lerp(a[0],b[0],t)-offset*dz/l,z=lerp(a[1],b[1],t)+offset*dx/l,o=cavity(x,z);
        if(!o?.covered||o.q>-.3||o.ceiling-o.floor<1.3)continue;
        const r=.055+.20*rng(),y=o.floor;
        shard(tri,x,y-.03,z,r*(.5+.47*rng()),r,.045,rng()*tau,rock,5)
      }
      for(const [x,z,r,s] of seeps){
        const n=17,pt=(a,k)=>{
          const X=x+cos(a)*r*k*(.94+.08*sin(a*5)),Z=z+sin(a)*s*k*(.95+.09*cos(a*3));
          return [X,ground(X,Z)+.056,Z]
        };
        for(let i=0;i<n;i++){
          const a=i*tau/n,b=(i+1)*tau/n;
          quad(tri,i%3?0x1b6772:0x34877e,pt(a,.19),pt(a,.76),pt(b,.19),pt(b,.76));
          quad(tri,i%2?0x42565a:0x394b4f,pt(a,.76),pt(a,1),pt(b,.76),pt(b,1));
          tri(0x16465b,pt(a,0),pt(a,.19),pt(b,.19));
        }
      }
      // Tidal shelf drift and shells are embedded in the EXISTING terrain,
      // not tall decor piled to disguise a cave.
      for(let i=0;i<22;i++){
        const a=i*2.4,x=917.2+2.2*cos(a)*rng(),z=2672.6+1.5*sin(a)*rng(),y=height(x,z),r=.045+.08*rng();
        if(y<.4||nearest(x,z,path).d<.65)continue;
        bud([0xd1c2a8,0xbca18c,0xa38278][i%3],x,y+.045,z,r,.038+r*.13,.67*r,0,a,.13);
      }
    },'Грот · минеральная крошка и просачивающаяся вода');
    decoration.castShadow=decoration.receiveShadow=true;root.add(decoration);
    const crystal=art(({tri,bud})=>{
      for(const [x,z,H] of crystalAnchors){
        const o=cavity(x,z);if(!o?.covered||o.q>-.26||o.ceiling-o.floor<H+.25)continue;
        const y=o.floor;register(x,z,.44,H);
        bud(0x495b5c,x,y+.05,z,.46,.18,.44);
        for(let i=0;i<4;i++){
          const a=i*2.4+.68,X=x+.32*cos(a),Z=z+.29*sin(a),Y=ground(X,Z);
          shard(tri,X,Y+.07,Z,H*(.28+.47*rng()),.072+.063*rng(),.09,a,[0x53898e,0x78b6b1,0x4a8395,0xa4c5ba],5)
        }
        shard(tri,x,y+.06,z,H,.105,.15,.45,[0x62acb1,0x91c8ba,0x4b858e,0x66b2b9,0xc0daca],5);
      }
    },'Грот · естественные минеральные друзы');
    crystal.castShadow=crystal.receiveShadow=true;root.add(crystal);
    const core=art(({bud})=>{
      for(const [x,z,H] of crystalAnchors){
        const o=cavity(x,z);if(!o?.covered||o.q>-.26||o.ceiling-o.floor<H+.25)continue;
        bud(0x91c6c0,x+.02,o.floor+.77*H,z+.02,.046,.09,.043);
      }
    },'Грот · тихое минеральное свечение');
    core.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    root.add(core);
    // One small batch of emissive mineral specks. No scene-wide change
    // to the number of lights (and thus no shader swap on entry).
    const drops=art(({tri})=>{
      for(let j=0;j<138;j++){
        const [u,v]=crystalAnchors[j%crystalAnchors.length],x=u+2*rng()-1,z=v+2*rng()-1;
        const s=cavity(x,z);if(!s?.covered||s.q>-.22)continue;
        const y=s.floor+.19+rng()*1.75,r=.009+rng()*.024;
        tri(j%4?0x68e4d7:0xffe6a1,[x-r,y,z],[x+r,y,z],[x,y+2*r,z+r]);
      }
    },'Грот · блики капель');
    drops.material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    root.add(drops);
    crystal.material=crystal.material.clone();
    crystal.material.emissive.setHex(0x186c70);
    // Bake indirect light onto the uneven floor, so the turquoise bloom
    // tracks the mineral pockets in both camera modes.
    const halo=art(({tri})=>{
      for(const [x,z,h] of [...crystalAnchors,[940,2667.8,1.3],[935,2680,.83]]){
        const o=cavity(x,z);if(!o?.covered)continue;
        const pt=(i,r)=>{
          const a=tau*i/16,X=x+r*cos(a),Z=z+r*sin(a),q=cavity(X,Z);
          // Stop bounced light at the natural walls; no unattached decal
          // hovering outside a pocket or through the terrain.
          if(!q?.covered||q.q>-.10)return null;
          return [X,q.floor+.026,Z];
        };
        const N=13,step=h*2.08/N;
        for(let j=0;j<N;j++){
          const u=(j+.5)/N,tone=Math.exp(-4.4*u*u)*(1-ease((u-.59)/.41)),
            c=new T.Color(0x377f77).multiplyScalar(tone).getHex();
          for(let i=0;i<16;i++){
            const a=pt(i,j*step),b=pt(i+1,j*step),u=pt(i,(j+1)*step),v=pt(i+1,(j+1)*step);
            if(a&&b&&u&&v){
              if(j===0)tri(c,u,a,v);
              else quad(tri,c,a,b,u,v);
            }
          }
        }
      }
    },'Грот · отражённый свет минералов');
    halo.material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,
      blending:T.AdditiveBlending,opacity:.58,depthWrite:false});
    root.add(halo);
    const cache=[];
    for(const marker of landmarks){
      const shell=marker.id==='west-grotto',x=marker.x,z=marker.z,y=shell?ground(x,z):height(x,z);
      const m=art(({tri,bud,box})=>{
        if(shell){
          const R=.42;
          for(let j=0;j<19;j++){
            const t=j/18,a=t*tau*2.1,r=R*(1-t*.86),b=a+.73;
            tri(j%3===0?0xc6decc:j%3===1?0x75b9bc:0x9acaac,[x+r*cos(a),y+.21+t*.12,z+r*sin(a)],[x+r*cos(b),y+.28+t*.1,z+r*sin(b)],[x,y+.12,z]);
          }
          bud(0x526265,x,y+.079,z,.64,.14,.53);
        }else{
          box(0x705543,x,y+.14,z,.51,.28,.41,0,.37);
          box(0xc9a16a,x,y+.31,z,.56,.14,.46,0,.37);
          box(0xffcc6b,x,y+.28,z+.21,.13,.11,.08,0,.37);
        }
      },'Западный мыс · '+marker.label);
      m.castShadow=true;m.receiveShadow=true;root.add(m);cache.push({m,id:marker.id});
    }
    return (p,cam,t,walking,claimed)=>{
      if(!p||!cam){root.visible=false;return}
      root.visible=hypot(p.x-944,p.z-2675)<310||hypot(cam.position.x-944,cam.position.z-2675)<340;
      if(!root.visible)return;
      const cut=walking&&cam.isOrthographicCamera&&CapeExplore.underground(p);
      cutBed.visible=cut;
      for(const N of hide)N.m.material=cut?N.black:N.mat;
      halo.material.opacity=.44+.045*sin(t*1.6);
      drops.position.y=.12*sin(t*1.24);
      crystal.material.emissiveIntensity=.69+.055*sin(t*1.6);
      for(const item of cache)item.m.visible=!(typeof claimed==='function'?claimed(item.id):claimed?.has?.(item.id));
    };
  }
  return {bounds,entry,path,cutaway,grotto,routes,landmarks,section,cavity,setTerrain,sculpt,floor:floorAt,tunnelFloor,tunnelCeiling,entrance,portal,layer,reserved,paint,build,contact,inside,title};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CapeWest;
