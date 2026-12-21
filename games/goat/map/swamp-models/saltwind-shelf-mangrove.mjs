// Соляной веер / Saltwind shelf mangrove. All surfaces are native geometry.
export const spec = {
  id: 'saltwind-shelf-mangrove',
  name: 'Соляной веер',
  description: 'Низкий светлокорый мангр с ветровой кроной, парными кожистыми листьями и корнями, расходящимися по илу.',
  size: [5.9, 3.8, 4.7],
};

export function create(THREE, { lod = 0, seed = 1 } = {}) {
  const level = Math.max(0, Math.min(2, lod | 0));
  const result = new THREE.Group();
  result.name = spec.id;
  const bank = { bark: { p: [], c: [] }, foliage: { p: [], c: [] } };
  const B = bank.bark, F = bank.foliage;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const W = (x, y, z, r) => ({ p: V(x,y,z), r });
  let rng = (seed >>> 0) || 1;
  const rnd = () => ((rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296);
  const PI = Math.PI;
  const mix = (min,max,x) => min + (max-min)*x;
  const named = {
    peat: 0x613947, oxblood: 0x784353, umber: 0x83574b, wet: 0x9b6551,
    gray: 0xb18a6b, silver: 0xc9a784, cream: 0xe7c895, twig: 0x8c704a,
    deep: 0x173e3f, teal: 0x216052, emerald: 0x307a58, sea: 0x3c9564,
    leaf: 0x65a55c, newLeaf: 0x96bf64, edge: 0xcdd77e, backs: 0x71835c,
  };
  const rgb = Object.fromEntries(Object.entries(named).map(([k,v])=>[k,new THREE.Color(v)]));
  const blend = (a,b,t) => rgb[a].clone().lerp(rgb[b],Math.max(0,Math.min(1,t)));
  function point(o,v,c){o.p.push(v.x,Math.max(0,v.y),v.z);o.c.push(c.r,c.g,c.b);}
  function tri(o,a,b,c,A,C,D){point(o,a,A);point(o,b,C);point(o,c,D);}
  function quad(o,a,b,c,d,ca,cb,cc,cd) {
    tri(o,a,b,c,ca,cb,cc);tri(o,a,c,d,ca,cc,cd);
  }
  function tube(list, sides, phase=0, kind='stem') {
    const rings = [];
    for(let i=0;i<list.length;i++){
      const n=list[i], tangent=list[Math.min(i+1,list.length-1)].p.clone().sub(list[Math.max(0,i-1)].p).normalize();
      const axis= Math.abs(tangent.z)<.88 ? V(0,0,1) : V(1,0,0);
      const u=axis.clone().cross(tangent).normalize(),v=tangent.clone().cross(u);
      rings.push(Array.from({length:sides},(_,j)=>{
        const a=2*PI*j/sides+phase;
        const radius=n.r*(1+.11*Math.sin(2*a+.78*i)+.055*Math.cos(3*a-.43*i));
        const p=n.p.clone().addScaledVector(u,radius*Math.cos(a)).addScaledVector(v,radius*Math.sin(a));
        const high=Math.max(0,Math.min(1,n.p.y/1.65));
        const color=kind==='root' ? blend('peat','wet',.29+.18*Math.cos(a-1.6)+.23*high)
          : kind==='twig' ? blend('twig','silver',.37+.20*Math.cos(a-1.4))
          : blend('umber','cream',.28+.28*high+.16*Math.cos(a-1.2)+.07*Math.sin(2*a+1.15*i));
        return {p,color};
      }));
    }
    for(let i=0;i+1<rings.length;i++)for(let j=0;j<sides;j++){
      const k=(j+1)%sides,a=rings[i][j],b=rings[i][k],c=rings[i+1][k],d=rings[i+1][j];
      quad(B,a.p,b.p,c.p,d.p,a.color,b.color,c.color,d.color);
    }
    for(const i of [0,rings.length-1]){
      const ring=rings[i],center=list[i].p,base=kind==='root'?rgb.peat:rgb.gray;
      for(let j=0;j<sides;j++){
        const a=ring[j],b=ring[(j+1)%sides];
        if(i===0)tri(B,center,b.p,a.p,base,b.color,a.color);
        else tri(B,center,a.p,b.p,base,a.color,b.color);
      }
    }
  }
  function branch(rows,sides,phase,kind){
    tube(rows.map(e=>W(...e)),sides,phase,kind);
  }
  const main=[
    [0,.16,.03,.35],[.015,.57,.031,.32],[.125,1.02,.024,.285],
    [.28,1.53,-.01,.227],[.53,1.97,-.038,.169],[.83,2.42,-.01,.114],[1.08,2.91,.083,.061]
  ];
  branch(level===2?main.filter((_,i)=>[0,2,4,6].includes(i)):main,level===0?8:level===1?6:5,.3,'stem');
  const roots=[
    {a:.08, n:2.33, h:.63, b:-.31},{a:.99,n:1.88,h:.81,b:-.22},{a:1.96,n:1.63,h:.69,b:.33},
    {a:2.83,n:2.19,h:.77,b:-.19},{a:3.64,n:1.94,h:.84,b:.28},{a:4.63,n:1.74,h:.72,b:.31},
    {a:5.48,n:2.06,h:.67,b:-.31},
  ];
  for (let i=0;i<roots.length;i++){
    if(level===2&&[2,5].includes(i))continue;
    const {a,n,h,b}=roots[i],c=Math.cos(a),s=Math.sin(a);
    const path=[
      [.07+c*.13,h+.22,.026+s*.13,.141],
      [c*n*.27,h*.85,s*n*.27,.123],
      [c*n*.54-s*b,h*.41,s*n*.54+c*b,.085],
      [c*n*.76-s*b*.82,.130,s*n*.76+c*b*.82,.057],
      [c*n*.99-s*b*.24,.039,s*n*.99+c*b*.24,.025],
    ];
    branch(level===2?[path[0],path[2],path[4]]:path,level===0?6:level===1?5:3,i*.92,'root');
    if(level!==0||i===2||i===5)continue;
    const phi=a+(i%2?.46:-.49),from=path[2];
    branch([[from[0],from[1],from[2],.067],[Math.cos(phi)*n*.79,.133,Math.sin(phi)*n*.79,.047],
      [Math.cos(phi)*n*1.14,.033,Math.sin(phi)*n*1.14,.021]],4,.2,'root');
  }
  if(level===0)for(let i=0;i<10;i++){
    const a=2*PI*i/10+(rnd()-.5)*.11,r=mix(1.63,2.38,rnd());
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    branch([[x,.018,z,.041],[x+.013,.10,z+.014,.032],[x+.044,mix(.16,.27,rnd()),z+.015,.012]],4,i*.51,'root');
  }
  const arms=[
    [[.13,1.24,.04,.142],[-.35,1.60,.32,.115],[-.91,2.05,.60,.075],[-1.28,2.52,.68,.038]],
    [[.32,1.64,.01,.139],[-.18,2.17,-.38,.111],[-.70,2.57,-.77,.079],[-.83,2.95,-.91,.041]],
    [[.47,1.83,-.02,.147],[.91,1.98,.49,.108],[1.58,2.12,.96,.074],[2.12,2.43,1.04,.046]],
    [[.71,2.29,-.01,.122],[1.23,2.36,-.38,.092],[1.82,2.55,-.77,.060],[2.35,2.81,-.73,.038]],
    [[.81,2.51,.00,.102],[1.30,2.69,.46,.075],[1.71,3.00,.54,.049],[2.14,3.25,.47,.026]],
    [[.63,2.27,-.015,.109],[.72,2.58,-.59,.086],[.88,2.89,-1.12,.065],[1.29,3.17,-1.38,.036]],
  ];
  for(let i=0;i<arms.length;i++){
    const a=arms[i];
    if(level===2&&i%2===0)continue;
    branch(level===2?[a[0],a[2],a[3]]:a,level===0?6:level===1?4:3,i*.37,'stem');
  }
  if(level===0){
    // Rustic lengthwise scale scars follow the lit side; no texture map.
    branch([[.245,.32,.16,.017],[.276,.65,.18,.023],[.355,1.03,.185,.020],[.46,1.45,.134,.010]],4,.2,'twig');
    branch([[-.17,.23,.198,.020],[-.12,.55,.215,.022],[-.056,.88,.204,.017],[.13,1.30,.19,.012]],4,.8,'twig');
    branch([[.38,1.53,-.165,.025],[.57,1.90,-.16,.019],[.68,2.15,-.124,.011]],4,1.87,'twig');
  }
  const buds=[
    [-1.23,2.53,.61,.92,.79],[-.63,2.84,.49,.73,.60],[-.83,2.95,-.91,.85,.77],
    [-.14,3.13,-.65,.78,.62],[.54,3.24,-.07,.86,.68],[1.04,3.18,-1.28,.82,.59],
    [1.32,3.48,-.77,.82,.63],[1.89,3.28,.46,.86,.66],[2.31,3.21,-.44,1,.75],
    [2.41,2.78,1.00,.85,.70],[1.25,2.56,1.00,.91,.72],[.48,2.73,1.07,.71,.55],
  ];
  function blade(start,dir,depth,width,twist,variant){
    const tangent=dir.clone().normalize(),side=V(-tangent.z,0,tangent.x).normalize();
    const base=start.clone(),mid=base.clone().addScaledVector(tangent,depth*.53);
    const tip=base.clone().addScaledVector(tangent,depth).add(V(0,-depth*.10,0));
    const p=mid.clone().addScaledVector(side,width).add(V(0,-width*.30+twist,0));
    const q=mid.clone().addScaledVector(side,-width).add(V(0,-width*.27-twist,0));
    mid.y+=width*.46;
    const ca=blend('deep','emerald',variant*.65+.12);
    const cb=blend('emerald','newLeaf',variant*.67);
    const cc=blend('sea','edge',variant*.63+.15);
    const lens=blend('emerald','leaf',variant*.40+.34);
    if(level!==0){
      tri(F,base,p,tip,ca,cc,cb);
      tri(F,base,tip,q,ca,cb,lens);
      return;
    }
    const p2=p.clone().lerp(tip,.49).addScaledVector(side,width*.10);
    const q2=q.clone().lerp(tip,.45).addScaledVector(side,-width*.12);
    const rim=[base,p,p2,tip,q2,q];
    const colors=[ca,cc,cc,cb,lens,lens];
    for(let i=0;i<rim.length;i++)tri(F,mid,rim[i],rim[(i+1)%rim.length],cb,colors[i],colors[(i+1)%rim.length]);
    const back=mid.clone().add(V(0,-width*.74,0));
    const dull=blend('deep','backs',variant*.27+.60);
    tri(F,back,tip,p2,dull,cb,cc);
  }
  function lowCrown(x,y,z,rx,rz,k,depth=1){
    const N=6,center=V(x+.13,y+.10*depth,z),top=V(x+.16,y+.43*depth,z-.04),bottom=V(x-.06,y-.34*depth,z+.09);
    const rim=[],lower=[],col=[];
    for(let i=0;i<N;i++){
      const a=i*2*PI/N+k*.49,sc=mix(.82,1.19,rnd());
      const dx=Math.cos(a)*rx*sc,dz=Math.sin(a)*rz*sc;
      rim.push(V(center.x+dx,y+(.055+Math.sin(a*2.7)*.11)*depth,center.z+dz));
      lower.push(V(center.x+dx*.74-.07,y-.20*depth,center.z+dz*.70));
      col.push(blend('teal','leaf',mix(.2,.8,rnd())));
    }
    for(let j=0;j<N;j++){
      const k=(j+1)%N;
      tri(F,top,rim[k],rim[j],rgb.newLeaf,col[k],col[j]);
      quad(F,rim[j],rim[k],lower[k],lower[j],col[j],col[k],rgb.deep,rgb.deep);
      tri(F,bottom,lower[j],lower[k],rgb.deep,rgb.teal,rgb.teal);
    }
  }
  if(level===2){
    for(const i of [0,2,4,8,9])lowCrown(...buds[i],i);
  } else {
    for(let i=0;i<buds.length;i++){
      const [x,y,z,rx,rz]=buds[i],center=V(x,y,z);
      if(level===0)lowCrown(x+.032,y-.055,z,rx*.62,rz*.63,i,.72);
      else if(i%3!==1)lowCrown(x+.025,y-.07,z,rx*.66,rz*.68,i,.67);
      const sprays=level===0?5:3;
      for(let b=0;b<sprays;b++){
        const a=b*2*PI/sprays+1.13*i+(rnd()-.5)*.26;
        const direction=V(.36+Math.cos(a)*.95,(rnd()-.38)*.36,Math.sin(a)*.91);
        const length=mix(.55,1.0,rnd());
        const tip=center.clone().add(V(direction.x*rx*length,direction.y*length,direction.z*rz*length));
        const base=center.clone().add(V(-direction.x*.15,-.12,-direction.z*.13));
        if(level===0&&b<2){
          const m=base.clone().lerp(tip,.58);m.y+=.084;
          tube([{p:base,r:.025},{p:m,r:.016},{p:tip,r:.007}],3,i*.3+b*.28,'twig');
        }
        const pairs=2;
        for(let j=0;j<pairs;j++){
          const t=.28+.275*j,p=base.clone().lerp(tip,t);
          p.y+=.08*Math.sin(PI*t);
          const f=mix(.32,.54,rnd())*(1-.12*j),w=f*mix(.25,.33,rnd()),light=mix(.11,.99,rnd());
          const side=V(-direction.z,.21,direction.x).normalize();
          for(const k of [-1,1]){
            const d=direction.clone().multiplyScalar(.50).addScaledVector(side,k*.73).add(V(.20,.36-.16*j,0));
            blade(p,d,f,w,k*mix(.007,.032,rnd()),light+(k>0?.11:0));
          }
        }
        blade(tip.clone().lerp(base,.095),direction.clone().add(V(.27,.20,0)),.36,.091,.007,mix(.50,.96,rnd()));
      }
    }
  }
  for(const [name,mesh] of Object.entries(bank)){
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(mesh.p,3));
    geom.setAttribute('color',new THREE.Float32BufferAttribute(mesh.c,3));
    geom.computeVertexNormals();geom.computeBoundingSphere();geom.computeBoundingBox();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86,side:THREE.DoubleSide});
    const render=new THREE.Mesh(geom,mat);render.name=name;
    render.castShadow=level!==2;render.receiveShadow=true;result.add(render);
  }
  result.userData = { variant: spec.id, lod: level, units: 'meters', up: 'Y', ground: 0 };
  return result;
}

