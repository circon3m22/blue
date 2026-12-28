// The eastern headland is a small self-contained exploration district.
// Terrain is sampled on the original island survey; no teleporting collision
// floors or private physics. Raised ridges lead to an eroded stone window and
// then down through shallow sea-connected rock pools.
globalThis.CapeEast=(()=>{
  const {min,max,abs,hypot,sin,cos,PI}=Math,tau=2*PI;
  const clamp=x=>max(0,min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const mix=(a,b,t)=>a+(b-a)*t;
  function noise(x,z,seed=1){const f=sin(x*15.719+z*38.481+seed*3.13)*43758.5453;return f-Math.floor(f)}
  const bounds=[1250,1382,2562,2670];
  const approachEntry=[1270,2578],entry=[1302,2639];
  // Height is intentionally monotone on the uphill stretch and never jumps
  // on the downhill terraces. Intermediate survey cells use the same path.
  const route=[
    [1270,2578,3.8],[1280,2598,7.2],[1286,2616,12.0],[1292,2630,13.3],
    [1302,2639,12.9],[1311,2637,12.9],[1318,2627,14.2],[1323,2621,13.8],
    [1332,2620,11.0],[1340,2628,7.4],[1348,2637,4.0],[1355,2643,1.9],
    [1360,2645,1.15]
  ];
  const landmarks=[
    {id:'east-arch',x:1322,z:2622,label:'Арка ветров',loot:'Дублон',count:1,radius:1.55},
    {id:'east-tide',x:1355,z:2643,label:'Сад приливов',loot:'Янтарь',count:2,radius:1.55}
  ];
  const arch={x:1306.1,z:2638.1,y:12.9,u:2/hypot(2,9),v:9/hypot(2,9)};
  const pools=[
    [1360.2,2638.2,4.8,3.6,-.46],
    [1364.1,2629.1,3.6,4.4,-.54],
    [1359.4,2651.6,3.1,4.4,-.40]
  ];
  const channels=[
    [ [1360.2,2638.2],[1364.8,2640.6],[1370.6,2639.7],[1376,2638] ],
    [ [1364.1,2629.1],[1368.2,2629.7],[1375.8,2628.2],[1378.2,2628] ],
    [ [1359.4,2651.6],[1363.9,2654.0],[1368.8,2653.3],[1374,2651.7] ]
  ];
  const local=(x,z,pad=0)=>x>=bounds[0]-pad&&x<=bounds[1]+pad&&z>=bounds[2]-pad&&z<=bounds[3]+pad;
  function segment(x,z,a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz));
    return {d:hypot(x-a[0]-t*dx,z-a[1]-t*dz),t};
  }
  function trail(x,z){
    let best={d:1e9,y:0};
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],r=segment(x,z,a,b);
      if(r.d<best.d)best={d:r.d,y:mix(a[2],b[2],r.t),segment:i,t:r.t}
    }
    return best;
  }
  function reef(x,z){
    let influence=0,target=0,core=0;
    for(const [a,b,r,s,depth] of pools){
      const theta=Math.atan2(z-b,x-a),jag=.12*sin(theta*5+.42)+.07*cos(theta*3-1.6);
      const n=hypot((x-a)/r,(z-b)/s)+jag;
      const weight=1-ease((n-1.04)/.52);
      const bowl=mix(depth,.86+.13*sin(.65*x+.31*z),ease((n-.51)/.51));
      if(weight>influence){influence=weight;target=bowl}
      core=max(core,1-ease((n-.80)/.42));
    }
    for(const c of channels)for(let i=1;i<c.length;i++){
      const r=segment(x,z,c[i-1],c[i]),weight=1-ease((r.d-.52)/1.44);
      // The outlet, not a fictional elevated water plane, supplies each pool.
      if(weight>0){
        target=mix(target,-.42+.04*sin(.8*x+.67*z),weight/max(weight,influence,.000001));
        influence=max(influence,weight);
      }
    }
    return {weight:influence,y:target,core};
  }
  function sculpt(x,z,y){
    if(!local(x,z))return y;
    const r=trail(x,z),g=reef(x,z);
    if(g.weight)y=mix(y,g.y,g.weight);
    // Flatten only the walkable strip. Existing ocean/land remains untouched
    // except the small headland path, footings and three tide basins.
    let road=(1-ease((r.d-2.25)/5.7))*(1-.91*g.core*ease((r.d-2.45)/1.9));
    if(r.segment===1&&r.t<.15)road*=mix(.45,1,ease(r.t/.15));
    y=mix(y,r.y+.045*sin(x*.35+z*.51),road);
    // Stone window stands on actual high ground, with concealed footings.
    const d=hypot((x-arch.x)*.69,z-arch.z);
    const platform=1-ease((d-4.8)/6.7);
    y=mix(y,arch.y+.07*sin((x-arch.x)*.3),platform*.97);
    // A broad dry overlook on the way down; the claim is walkable.
    const overlook=1-ease((hypot(x-1322,z-2622)-2.5)/3.3);
    return mix(y,14.4,overlook*.68);
  }
  function reserved(x,z,pad=0){
    if(!local(x,z,12+pad))return false;
    if(trail(x,z).d<2.65+pad||hypot(x-arch.x,z-arch.z)<7.8+pad)return true;
    if(landmarks.some(p=>hypot(x-p.x,z-p.z)<2.1+pad))return true;
    if(pools.some(([a,b,r,s])=>hypot((x-a)/(r+1.4+pad),(z-b)/(s+1.4+pad))<1.10))return true;
    return channels.some(c=>c.slice(1).some((b,i)=>segment(x,z,c[i],b).d<1.65+pad));
  }
  function paint(pixels,surface,cn,x0,z0,step,width,height){
    const xMin=max(1,Math.floor((bounds[0]-x0)/step)),xMax=min(width-2,Math.ceil((bounds[1]-x0)/step));
    const zMin=max(1,Math.floor((bounds[2]-z0)/step)),zMax=min(height-2,Math.ceil((bounds[3]-z0)/step));
    for(let j=zMin;j<=zMax;j++)for(let i=xMin;i<=xMax;i++){
      const k=i+j*width,at=4*k,x=x0+i*step,z=z0+j*step,y=cn[k];
      const r=trail(x,z),g=reef(x,z),archWeight=1-ease((hypot(x-arch.x,z-arch.z)-5.8)/6.7);
      const p=1-ease((r.d-1.45)/2.75);
      const jag=.5*sin(.55*x+.4*z)+.27*cos(1.71*x-.26*z);
      const incline=hypot(cn[k+1]-cn[k-1],cn[k+width]-cn[k-width])/(2*step);
      const stone=[133+16*jag,123+15*jag,105+13*jag];
      const pathInk=[177+16*jag,153+12*jag,118+10*jag];
      const shore=y<-.08?[43+8*jag,97+8*jag,99+7*jag]:y<.85?[115+12*jag,117+10*jag,102+8*jag]:[143+12*jag,135+10*jag,112+8*jag];
      const exposed=archWeight*(.52+.46*ease((incline-.12)/.68));
      for(let c=0;c<3;c++){
        let col=mix(pixels[at+c],stone[c],exposed);
        col=mix(col,shore[c],g.weight*.94);
        col=mix(col,pathInk[c],p*.81*(1-ease((.22-y)/.28)));
        pixels[at+c]=max(0,min(255,Math.round(col)));
      }
      if(p>.01&&y>.52)surface[at+3]=max(surface[at+3],Math.round(198*p));
    }
  }
  const salt=[0xadb2a1,0xc0c1a8,0x989d94,0x748783];
  const colliders=[];
  function column(api,x,z,y,r,h,seed,wet){
    CapeWilds.ledge(api,x,y,z,r,.79*r,h,-.51+sin(seed)*.43,seed,wet);
  }
  // Survey across the ridge: station, underside, crest, half-depth and
  // offset down the fault. The tunnel flares out on the seaward face.
  const stations=[
    [-19,9,18,1.8,1.5],[-16,9,22.3,3.8,.72],[-13.8,9,23.2,4.2,.9],
    [-12.4,8,26.8,4.8,.42],[-10,8,28.2,4.6,-.4],[-8,8,27.5,4.8,-.52],
    [-6.4,9,27.8,4.1,-.28],[-5.8,14.4,26.5,3.7,-.44],[-5.6,17.4,26.3,3.3,-.24],
    [-4.3,19.5,25.9,3.5,.1],[-3,20,25.2,3,.17],[-2,21.5,25.4,2.9,.35],
    [.3,21.8,25.8,3.2,.4],[2.5,21.4,24.7,3.3,.32],[3.6,20.6,24.4,3.48,.06],
    [5.2,19.6,25.1,3.8,-.12],[6.1,17.2,25,4,-.23],[6.7,14,24.9,4.3,-.12],
    [7.6,8,24.1,4.6,-.36],[9.8,7,23.8,4,.27],[11.3,6,21.5,4.2,.95],
    [13.7,6,20.4,3.4,1.08],[15,5,17.7,3,1.34],[18.2,4,14,1.4,2.04]
  ];
  const world=(u,y,v)=>[arch.x+arch.u*u+arch.v*v,y,arch.z+arch.v*u-arch.u*v];
  function windowMesh(api,span){
    const {tri}=api,{band,tuft,vine,ledge,register}=CapeWilds;
    const rings=[];
    for(const [i,[u,lo,hi,r,d]] of stations.entries()){
      // Correlated bedding along the span with chisel-like vertical breaks.
      const ring=[],add=(t,m,k)=>{
        const y=mix(lo,hi,t),f=sin(1.3*u+.2*y),q=cos(.8*u-.35*y);
        ring.push(world(u+.16*f+.15*m,y+.27*q+.14*f,d+r*m+.31*q+.12*sin(2.4*u+k)));
      };
      for(const s of [-1,1]){
        const rows=[[0,.56],[.1,.85],[.29,.99],[.42,.97],[.46,.91],[.48,1.04],[.7,1],[.78,.91],[.815,.96],[.91,.85],[1,.58]];
        if(s===1)rows.reverse();
        rows.forEach(([t,m],k)=>add(t,m*s,k));
      }
      rings.push(ring);
      if(!span&&(i<=7||i>=17)){
        const [x,,z]=world(u,0,d);
        register(x,z,r*.95,1.68,-Math.atan2(arch.u,arch.v),hi);
      }
    }
    const ink=[0x544646,0x907260,0xb08d72,0xc19973,0x705349,0xa68165,0xd1ae85,0x92745f,0xb09272,0xd6bd91,0x99a354];
    for(let i=0;i<rings.length-1;i++){
      if((i>=7&&i<17)!==span)continue;
      const a=rings[i],b=rings[i+1];
      for(let k=0;k<a.length;k++){
        const j=(k+1)%a.length,l=min(k,20-k);
        const c=(l<0?0x493d40:ink[l])-(i%4===0?0x110e0a:i%3===0?0x090807:0);
        // Split the heavier beds into uneven facets. The perimeter stays
        // shared with the neighbouring beds and the separate keystone mesh.
        if(l===4||l===7){
          band(tri,c,a[k],b[k],a[j],b[j]);
          continue;
        }
        const t=.28+.44*noise(i,k,29),h=.32+.36*noise(i,k,61);
        const mid=a[k].map((v,n)=>mix(mix(v,b[k][n],t),mix(a[j][n],b[j][n],t),h));
        const side=k<10?-1:1,chip=(noise(i,k,38)-.42)*(l===-1?.46:.34);
        if(l===10){
          // Broken turf along the crest, with bare wind-scoured patches.
          mid[1]+=.31*noise(i,5,16);
          tri(c,a[k],b[k],mid);
          tri(i%3?0xb7aa71:0xb39c7c,b[k],b[j],mid);
          tri(0x89914d,b[j],a[j],mid);
          tri(i%4?0x989d57:0xc2ad86,a[j],a[k],mid);
          continue;
        }
        if(l<0)mid[1]-=chip;
        else {mid[0]+=arch.v*chip*side;mid[2]-=arch.u*chip*side}
        tri(c,a[k],b[k],mid);
        tri(c-0x0b0907,b[k],b[j],mid);
        tri(c+0x080704,b[j],a[j],mid);
        tri(c-0x060505,a[j],a[k],mid);
      }
      const [u,lo,hi,r,d]=stations[i];
      for(let j=0;j<5;j++){
        const [x,y,z]=world(u+.38*sin(j*4),hi-.24,d+cos(j*5)*r*.38);
        tuft(api,x,y,z,.64+.49*noise(j,i,12),i+j,i%4===0);
      }
      // Undercut ledges carry pockets of hanging vegetation.
      if(i%4===1)for(const s of [-1,1]){
        const [x,y,z]=a[s<0?7:14];
        ledge(api,x,y-.5,z,.86,1.38,.83,-.24,i+481);
        for(let l=0;l<7;l++)vine(api,x+s*.68,y+.16,z+.19*l-.6,1+1.6*noise(i,l),i*40+l);
      }
    }
    if(!span){
      for(const i of [0,rings.length-1]){
        const row=rings[i];
        for(let j=2;j<row.length;j++)tri(0x9b816c,row[0],row[j-1],row[j]);
      }
      for(const [u,v,r,h] of [[-11,-4,3.5,10],[-8,-4,2.5,7],[-13,4,3,8],[-9,4,2.5,6],[9,4,2.7,5],[12,-3,3.2,6],[8.7,-4,2.3,4],[15,3,3,5]]){
        const [x,,z]=world(u,0,v),y=arch.y-1;
        ledge(api,x,y,z,r,r*.79,h+.98,-.25,313+u*10+v);
        register(x,z,r*.91,r*.76,-.25,y+h);
      }
    }
  }
  function build(T,scene,art,ground){
    colliders.length=0;
    const root=new T.Group();root.name='Восточный мыс • Арка ветров и Сад приливов';scene.add(root);
    function make(name,fn,shadow=true){
      const m=art(fn,name);m.name=name;m.castShadow=shadow;m.receiveShadow=true;
      m.layers.enable(2);root.add(m);return m;
    }
    const span=make('Арка ветров — камень свода',api=>windowMesh(api,true));
    const crags=make('Арка ветров — камень отрогов',api=>windowMesh(api,false));
    CapeWilds.weather(T,span,crags);
    CapeWilds.cameraRock(T,span,crags);
    make('Сад приливов — выветренные берега и соляные корки',api=>{
      for(const [j,[x,z,r,s]] of pools.entries())for(let i=0;i<20;i++){
        const a=i*tau/20+.15*noise(i,j,82),u=x+(r+.51)*cos(a),v=z+(s+.44)*sin(a);
        // Keep outlets and the low beach foot path passable.
        if(trail(u,v).d<2.65||channels.some(c=>c.slice(1).some((b,k)=>segment(u,v,c[k],b).d<1.46)))continue;
        const y=ground(u,v),scale=.29+.58*noise(i,j,73),high=.27+.49*noise(j,i,9);
        if(y<-.22||y>2.65)continue;
        column(api,u,v,y-.12,scale,high,i+j*23,true,[.15*cos(a),.15*sin(a)]);
        if(high>.60&&scale>.66)colliders.push({x:u,z:v,r:scale*.69,top:y+high});
        // Broken shell dust and flat salt-worn chips are part of the geology.
        for(let k=0;k<3;k++){
          const b=a+k*2.3,px=u+.52*cos(b),pz=v+.52*sin(b),h=ground(px,pz);
          if(h<.02)continue;
          api.bud(salt[(i+k)%salt.length],px,h+.025,pz,.08+.08*noise(i,k,j),.029,.10);
        }
      }
    });
    const treasure=[];
    landmarks.forEach((p,j)=>{
      const x=p.x+(j?.95:1.12),z=p.z+(j?.55:.75),y=ground(x,z);
      make(j?'Сад приливов — янтарная галька':'Арка ветров — камень пути',api=>{
        column(api,x,z,y-.14,.54,.56,j+143,j===1);
        // low cairn with a familiar triangular spiral carved into its crown
        const {tri,bud}=api;
        for(let i=0;i<11;i++){
          const a=i*.82,r=.033+.014*i,b=a+.82,s=r+.014;
          const h=y+.48,dx=.017*sin(a);
          tri(j?0xcdc0a3:0xaca993,[x+r*cos(a),h+dx,z+r*sin(a)],
            [x+s*cos(b),h+.019,z+s*sin(b)],[x+(s+.026)*cos(b),h+.014,z+(s+.026)*sin(b)]);
        }
        if(j)for(let i=0;i<5;i++){
          const a=i*1.886;bud(0xbcbab1,x+.7*cos(a),ground(x+.7*cos(a),z+.7*sin(a))+.04,z+.7*sin(a),.10,.038,.13);
        }
      });
      const reward=make(j?'Янтарь Восточного мыса':'Дублон Восточного мыса',api=>{
        const {pole,bud}=api;
        if(j){bud(0xc98929,x-.19,y+.61,z,.145,.16,.12);bud(0xf1ba4e,x+.14,y+.58,z+.04,.10,.12,.11)}
        else{pole(0xf0cc58,x,y+.61,z,.145,.055,.145);pole(0xffdf8d,x,y+.645,z,.105,.025,.105)}
      },false);
      treasure.push({id:p.id,reward});
    });
    return (p,cam,t,walking,claimed)=>{
      const v=p||cam?.position;
      root.visible=!!v&&hypot(v.x-1318,v.z-2625)<240;
      if(!root.visible)return;
      if(typeof claimed==='function')for(const q of treasure)q.reward.visible=!claimed(q.id);
    };
  }
  function contact(p){
    if(!local(p.x,p.z,2))return;
    for(const q of colliders){
      if(p.y>q.top+.1)continue;
      const x=p.x-q.x,z=p.z-q.z,r=q.r+.25,d=hypot(x,z);
      if(d<r){p.x+=d?x*(r-d)/d:r;p.z+=d?z*(r-d)/d:0}
    }
  }
  function title(x,z){
    if(hypot(x-1358,z-2640)<20)return 'Сад приливов';
    if(hypot(x-1307,z-2635)<23)return 'Арка ветров';
    return '';
  }
  return {bounds,entry,approachEntry,route:route.slice(4),fullRoute:route,routes:[route.map(([x,z])=>[x,z])],landmarks,pools,arch,sculpt,reserved,paint,build,contact,title,floor:()=>null,debug:()=>colliders.map(o=>({...o}))};
})();
