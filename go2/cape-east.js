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
    [1270,2578,3.8],[1280,2598,7.2],[1286,2616,12.0],[1292,2630,15.5],
    [1302,2639,17.0],[1311,2637,17.1],[1318,2627,16.0],[1323,2621,13.8],
    [1332,2620,11.0],[1340,2628,7.4],[1348,2637,4.0],[1355,2643,1.9],
    [1360,2645,1.15]
  ];
  const landmarks=[
    {id:'east-arch',x:1322,z:2622,label:'Арка ветров',loot:'Дублон',count:1,radius:1.55},
    {id:'east-tide',x:1355,z:2643,label:'Сад приливов',loot:'Янтарь',count:2,radius:1.55}
  ];
  const arch={x:1306.1,z:2638.1,y:17.1,u:2/hypot(2,9),v:9/hypot(2,9)};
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
    const d=hypot(x-arch.x,z-arch.z);
    const platform=1-ease((d-5.0)/4.0);
    y=mix(y,arch.y+.07*sin((x-arch.x)*.3),platform*.88);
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
  const rocks=[
    0x7d7772,0xa59985,0xb6a892,0x92877a,0x6a7074,0x8e8477,0xbcb19c
  ];
  const dark=[0x4c555b,0x65706b,0x717668,0x7a7764];
  const moss=[0x66764a,0x586952,0x8c9258,0x708052];
  const salt=[0xadb2a1,0xc0c1a8,0x989d94,0x748783];
  const colliders=[];
  function column(api,x,z,yBase,scale,high,seed,wet=false,lean=[0,0]){
    const {tri}=api;
    const rings=[];
    for(let j=0;j<4;j++){
      const y=yBase+high*[0,.38,.76,1][j];
      const r=scale*[.97,1,.77,.44][j];
      rings[j]=[];
      for(let i=0;i<7;i++){
        const a=i*tau/7+.13*sin(seed+j),sp=r*(.84+.27*noise(i,j,seed));
        rings[j].push([x+lean[0]*j/3+sp*cos(a),y+scale*.12*(noise(i,seed,j)-.5),z+lean[1]*j/3+sp*.84*sin(a)]);
      }
    }
    for(let j=0;j<3;j++)for(let i=0;i<7;i++){
      const a=rings[j][i],b=rings[j][(i+1)%7],c=rings[j+1][i],d=rings[j+1][(i+1)%7];
      const pal=wet&&j===0?dark:j===2&&noise(i,j,seed)>.75?moss:rocks;
      const ink=pal[Math.floor(noise(i,j,seed+7)*pal.length)];
      tri(ink,a,b,c);tri(ink,c,b,d);
    }
    const center=[x+lean[0],yBase+high+.04,z+lean[1]];
    for(let i=0;i<7;i++)tri((wet?salt:rocks)[i%(wet?salt:rocks).length],rings[3][i],rings[3][(i+1)%7],center);
  }
  function windowMesh(api,ground,part){
    const {tri}=api,center=[arch.x,arch.z],lat=[arch.u,arch.v],dir=[arch.v,-arch.u];
    const toWorld=(u,y,v)=>[center[0]+lat[0]*u+dir[0]*v,y,center[1]+lat[1]*u+dir[1]*v];
    const arcY=arch.y+1.75,n=17,rings=[];
    // Irregular facets, two deep faces and an intentionally open central
    // span. No roof or floor collision is added inside the arch opening.
    for(let i=0;i<=n;i++){
      const a=i*PI/n,side=cos(a),lift=sin(a),rough=.22*sin(i*3.2)+.13*cos(i*1.77);
      const outer=5.28+.24*sin(i*1.3)+rough,inner=3.48+.15*cos(i*1.6);
      const yu=arcY+(5.08+.22*sin(i*1.2))*lift+.09*rough;
      const yl=arcY+(3.27+.21*cos(i*1.4))*lift-.10*rough;
      const front=-1.52+.20*sin(i*2.7),back=1.27+.18*cos(i*1.2);
      rings.push([toWorld(outer*side,yu,front),toWorld(outer*side,yu,back),
        toWorld(inner*side,yl,front+.16),toWorld(inner*side,yl,back-.08)]);
    }
    if(part==="span")for(let i=0;i<n;i++){
      const a=rings[i],b=rings[i+1];
      for(const [u,v,pal] of [[0,2,rocks],[1,3,rocks],[0,1,i%4===1||i%4===2?moss:rocks],[2,3,dark]]){
        const shade=pal[Math.floor(noise(i,u,88)*pal.length)];
        tri(shade,a[u],b[u],a[v]);tri(shade,a[v],b[u],b[v]);
      }
    }
    if(part==="feet")for(const side of [-1,1]){
      const x=arch.x+side*arch.u*4.44,z=arch.z+side*arch.v*4.44,y=ground(x,z);
      column(api,x,z,y-.47,1.60,arcY-y+1.04,side+20,false,[0.05*side,-.17*side]);
      colliders.push({x,z,r:1.52,top:arcY+.36});
      // Slope talus at the base instead of conspicuous circular columns.
      for(let i=0;i<4;i++){
        const angle=i*1.8+side*.4,s=.36+.23*noise(i,side,19),px=x+1.55*cos(angle),pz=z+1.55*sin(angle);
        column(api,px,pz,ground(px,pz)-.13,s,.66+s,i+55);
      }
    }
  }
  function build(T,scene,art,ground){
    colliders.length=0;
    const root=new T.Group();root.name='Восточный мыс • Арка ветров и Сад приливов';scene.add(root);
    function make(name,fn,shadow=true){
      const m=art(fn,name);m.name=name;m.castShadow=shadow;m.receiveShadow=true;
      m.layers.enable(1);m.layers.enable(2);root.add(m);return m;
    }
    const span=make('Арка ветров — каменный свод',api=>windowMesh(api,ground,"span"));
    make('Арка ветров — каменное окно',api=>windowMesh(api,ground,"feet"));
    make('Восточный мыс — осыпи и пласты камня',api=>{
      for(let i=0;i<53;i++){
        const t=i*.217,x=1287+noise(i,2,91)*42,z=2614+noise(i,3,19)*41;
        if(reserved(x,z,.85)||trail(x,z).d>17||ground(x,z)<4)continue;
        const s=.45+1.01*noise(i,5,21),h=.44+1.44*noise(i,8,7),y=ground(x,z);
        column(api,x,z,y-.18,s,h,i+51,false,[.33*sin(t),.27*cos(t)]);
        if(s>.84&&h>.8)colliders.push({x,z,r:s*.60,top:y+h*.80});
        // Small detached wedges, not piles of identical rounded cubes.
        for(let j=0;j<2;j++){
          const a=t+j*2.6,px=x+cos(a)*(s+.4),pz=z+sin(a)*(s+.4);
          if(!reserved(px,pz,.08))column(api,px,pz,ground(px,pz)-.08,.24+.26*noise(i,j,4),.18+.28*noise(i,j,3),i*3+j);
        }
      }
    });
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
      // The original fixed camera can project a tall object over Knopik;
      // like the cabin roofs, remove only its overhead part while crossing.
      // Both physical pillars remain visible and collidable.
      span.visible=true;
      if(walking&&p&&cam?.position&&cam.isOrthographicCamera&&p.y<arch.y+2.5&&hypot(p.x-arch.x,p.z-arch.z)<9){
        const c=cam.position,t=(arch.y+4.4-p.y-1)/max(.001,c.y-p.y-1);
        const x=mix(p.x,c.x,t)-arch.x,z=mix(p.z,c.z,t)-arch.z;
        if(t>=0&&t<1&&abs(x*arch.u+z*arch.v)<4.4&&abs(x*arch.v-z*arch.u)<1.75)span.visible=false;
      }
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
