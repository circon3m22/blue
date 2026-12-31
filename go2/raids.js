// Pick a different clearing in each district. Store actual positions so changes
// in the terrain generator never move a partially captured settlement.
const SahurRaids=(()=>{
  // Dry, walkable plots surveyed on the 3 m terrain grid. Every plot has
  // room for the same courtyard regardless of the random orientation.
  // The original five surveyed clearings preserve their save indices. The
  // new districts are selected from the finished native heightfield, before
  // any tree/rock placement. No painted land, flattened mountains or portals.
  const districts=[
    ['Ольховый брод',[[1100,2172],[1092,2184],[1120,2180],[1104,2184],[1112,2168],[1088,2172]],['scout','spear','gun'],{ammo:28,smoke:2}],
    ['Медный яр',[[1148,2372],[1144,2388],[1136,2404],[1144,2416],[1152,2428],[1164,2444],[1136,2432],[1184,2440]],['hammer','scout','grenadier'],{fire:3,coat:1}],
    ['Сухой лог',[[1204,2172],[1220,2204],[1208,2184],[1172,2220],[1208,2208]],['spear','gun','scout','scout'],{ammo:36,flash:2}],
    ['Волчья падь',[[1272,2248],[1272,2260],[1284,2240]],['grenadier','hammer','spear','scout'],{helm:1,frag:3}],
    ['Дальний дозор',[[1284,2172],[1328,2144],[1280,2160],[1340,2144],[1284,2148]],['gun','captain','scout','grenadier'],{c4:2,steel:1,ammo:30}]
  ];
  const additions=[
    {id:'fern-watch',name:'Папоротниковая застава',variant:'jungle',size:'small',box:[880,1000,2440,2510],preferred:[[905,2482],[921,2474],[913,2490]],roles:['scout','spear','gun'],loot:{ammo:18,berry:3}},
    {id:'salt-camp',name:'Солёный заслон',variant:'mangrove',size:'small',box:[755,994,2010,2300],preferred:[[793,2090],[985,2122],[993,2122]],roles:['scout','spear','grenadier'],loot:{boots:1,smoke:1}},
    {id:'west-bastion',name:'Бастион корней',variant:'jungle',size:'large',box:[900,990,2498,2570],preferred:[[937,2538],[945,2522],[953,2530],[929,2514]],roles:['scout','gun','hammer','spear','grenadier','captain'],loot:{ammo:34,hide:1,frag:2}},
    {id:'ridge-watch',name:'Пост Седого камня',variant:'mountain',size:'small',box:[790,1060,1870,2140],preferred:[[985,2122],[993,2122]],roles:['spear','gun','hammer'],loot:{ammo:22,snow:1}},
    {id:'north-garrison',name:'Гарнизон Медного перевала',variant:'grass',size:'large',box:[1280,1330,2302,2395],preferred:[[1305,2338],[1313,2362],[1305,2394]],roles:['scout','gun','spear','hammer','grenadier','captain'],loot:{ammo:40,flash:2,helm:1}},
    {id:'sands-hold',name:'Янтарный караван',variant:'dune',size:'small',box:[1100,1300,2290,2470],preferred:[[1193,2290],[1217,2314],[1233,2458]],roles:['scout','gun','hammer'],loot:{ammo:20,fire:1}},
    {id:'ocean-fort',name:'Форт разбитых вёсел',variant:'coast',size:'large',box:[1220,1290,2474,2530],preferred:[[1257,2506],[1265,2514],[1249,2506]],roles:['scout','spear','gun','hammer','grenadier','captain'],loot:{ammo:36,c4:1,coat:1}},
    {id:'east-watch',name:'Смотровая у восточной кромки',variant:'grass',size:'small',box:[1290,1420,2000,2120],preferred:[[1329,2074],[1337,2066],[1337,2074]],roles:['spear','scout','gun'],loot:{ammo:18,flash:1}},
    {id:'west-ridge',name:'Сторожка над долиной',variant:'mountain',size:'small',box:[800,1180,1760,2000],roles:['spear','gun','scout'],loot:{ammo:18,berry:2}},
    {id:'lost-flags',name:'Урочище потерянных знамён',variant:'grass',size:'small',box:[1015,1180,2100,2230],preferred:[[1025,2162],[1057,2186],[1137,2170]],roles:['hammer','scout','spear'],loot:{ammo:20,tea:1}},
    // Second survey: previously empty spokes of the island. Their fixed first
    // plots were walked on the native terrain; a bounded local fallback keeps
    // them on the same shore/ridge after any later terrain edits.
    {id:'root-crossing',name:'Крепость Охристого брода',variant:'mangrove',size:'large',later:1,bearing:0,box:[880,906,2064,2086],preferred:[[892,2076]],roles:['scout','spear','gun','hammer','grenadier','captain'],loot:{ammo:32,smoke:1,frag:2}},
    {id:'high-saddle',name:'Стан под облаками',variant:'mountain',size:'small',later:1,bearing:7*Math.PI/4,box:[1384,1408,1836,1860],preferred:[[1396,1848]],roles:['scout','gun','spear'],loot:{ammo:20,tea:1}},
    {id:'tide-watch',name:'Дозор отлива',variant:'coast',size:'small',later:1,bearing:0,box:[1504,1528,2172,2196],preferred:[[1516,2184]],roles:['spear','hammer','gun'],loot:{ammo:20,smoke:1}},
    {id:'southern-shoal',name:'Бивуак ракушечного мыса',variant:'coast',size:'small',later:1,bearing:0,box:[1348,1372,2592,2616],preferred:[[1360,2604]],roles:['scout','spear','grenadier'],loot:{ammo:18,berry:3}}
  ];
  const sizeOf=d=>d?.size==='large'?22:10.5;
  const legacy=districts.map(([name,plots,roles,loot],i)=>({id:'legacy-'+i,name,plots,roles,loot,variant:['mangrove','grass','jungle','grass','mountain'][i],size:'small'}));
  const specById=id=>[...legacy,...additions].find(d=>d.id===id);
  let environment,layout;
  function configure(env){environment=env;layout=null;return locations()}
  function randFor(s){let k=[...s].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261);return ()=>((k=Math.imul(k,1664525)+1013904223>>>0)/4294967296)}
  function dryPlot(x,z,r,env){
    if(!env.safe(x,z,r))return false;
    const c=env.height(x,z);
    if(!(c>.9&&c<96))return false;
    // A native footprint needs a gently sloped solid area. Sample the disk
    // including the outer approaches, not merely one point under the flag.
    let low=c,high=c,maxSlope=0;
    for(const f of [.4,.74,1])for(let i=0;i<16;i++){
      const a=i*Math.PI/8,x0=x+r*f*Math.sin(a),z0=z+r*f*Math.cos(a);
      const h=env.height(x0,z0);
      if(!Number.isFinite(h)||h<.62||h>104)return false;
      low=Math.min(low,h);high=Math.max(high,h);
      maxSlope=Math.max(maxSlope,Math.hypot(env.height(x0+1,z0)-env.height(x0-1,z0),env.height(x0,z0+1)-env.height(x0,z0-1))*.5);
    }
    return high-low<Math.max(3,r*.48)&&maxSlope<.74;
  }
  function fitLayout(x,z,d,env,turn){
    const r=sizeOf(d);if(!env.safe(x,z,r)||!Number.isFinite(turn))return false;
    const c=env.height(x,z);
    if(!(c>.82&&c<137))return false;
    const plan=templates[d.size]||templates.small;
    function usable(X,Z,rad){
      const h=env.height(X,Z);if(!Number.isFinite(h)||h<.62||h>140)return false;
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,H=env.height(X+rad*Math.sin(a),Z+rad*Math.cos(a));
        if(!Number.isFinite(H)||H<.45||Math.abs(H-h)>Math.max(.7,rad*.66))return false;
      }
      return true;
    }
    function approach(X,Z){
      const dx=X-x,dz=Z-z,n=Math.ceil(Math.hypot(dx,dz)/1.4);
      let h=c;
      for(let j=1;j<=n;j++){
        const y=env.height(x+dx*j/n,z+dz*j/n);
        if(!Number.isFinite(y)||y<.56||Math.abs(y-h)>1.07)return false;
        h=y;
      }
      return true;
    }
    if(!usable(x,z,1.3))return false;
    const sites=[...plan.map(([kind,a,dist,rad])=>[a,dist,rad+.32]),
      ...(d.size==='large'?[[-2.85,6.6,1.3],[.04,6.6,1.3],[2.86,6.6,1.3]]:[[2.58,3.9,1.3]]),[0,1.84,.85]];
    for(const [a,dist,rad] of sites){
      const X=x+Math.sin(a+turn)*dist,Z=z+Math.cos(a+turn)*dist;
      if(!usable(X,Z,rad)||!approach(X,Z))return false;
    }
    return true;
  }
  function survey(saved,rng=Math.random,env=environment){
    const rows=districts.map(([,plots],i)=>{
      const old=saved?.[i];
      if(old&&Number.isFinite(old.turn)&&plots.some(([x,z])=>old.x===x&&old.z===z))return old;
      const [x,z]=plots[Math.floor(rng()*plots.length)];
      return {id:legacy[i].id,x,z,turn:rng()*Math.PI*2,dead:0,taken:false};
    });
    if(!env)return rows; // isolated legacy fixtures keep the five original plots
    const used=new Set(rows.map(q=>q.id)),separated=(x,z,r)=>rows.every(q=>Math.hypot(x-q.x,z-q.z)>Math.max(60,r+sizeOf(specById(q.id))+24));
    for(const d of [...additions].sort((a,b)=>(a.later||0)-(b.later||0)||sizeOf(b)-sizeOf(a))){
      const old=saved?.find(q=>q.id===d.id);const r=sizeOf(d);
      // Version-stable seeds give repeatable sites in new profiles; original
      // save coordinates survive a reload unless they have become impossible.
      if(old&&Number.isFinite(old.turn)&&separated(old.x,old.z,r)&&fitLayout(old.x,old.z,d,env,old.turn)){
        rows.push(old);used.add(d.id);continue;
      }
      const rnd=randFor(d.id),[x0,x1,z0,z1]=d.box,choices=[];
      for(const [x,z] of d.preferred||[])if(separated(x,z,r))choices.push([x,z,-100+choices.length]);
      for(let x=x0;x<=x1;x+=8)for(let z=z0;z<=z1;z+=8){
        const X=x+rnd()*3,Z=z+rnd()*3;
        if(!separated(X,Z,r))continue;
        // Prefer the region centre, then actual sampled terrain. A seeded
        // orientation fits the individual buildings on existing terraces.
        choices.push([X,Z,Math.hypot(X-(x0+x1)/2,Z-(z0+z1)/2)+rnd()*55]);
      }
      choices.sort((a,b)=>a[2]-b[2]);
      let site=null;
      for(const [x,z] of choices){
        const base=d.bearing??rnd()*Math.PI*2;
        for(let i=0;i<8;i++){
          const turn=base+i*Math.PI/4;
          if(fitLayout(x,z,d,env,turn)){site={id:d.id,x,z,turn,dead:0,taken:false};break}
        }
        if(site)break;
      }
      if(site){rows.push(site);used.add(d.id)}
    }
    return rows;
  }
  function locations(){
    if(!layout){
      let prior;
      try{prior=JSON.parse(localStorage.getItem('go2.delivery.2'))?.outposts}catch{}
      layout=survey(prior,Math.random,environment)
    }
    return layout
  }
  function reserved(x,z,pad=0){
    for(const c of locations()){
      const r=sizeOf(specById(c.id))+pad;
      if((x-c.x)**2+(z-c.z)**2<r*r)return true;
    }
    return false;
  }
  function paint(pixels,heights,w,h,x0,z0,step){
    for(const c of locations()){
      const spec=specById(c.id),r=sizeOf(spec),variant=spec?.variant;
      const stone=variant==='mountain'?[147,131,116]:variant==='dune'?[184,142,94]:variant==='coast'?[163,143,113]:[143,115,79];
      for(let j=Math.max(1,Math.floor((c.z-r-z0)/step));j<Math.min(h-1,Math.ceil((c.z+r-z0)/step));j++)
        for(let i=Math.max(1,Math.floor((c.x-r-x0)/step));i<Math.min(w-1,Math.ceil((c.x+r-x0)/step));i++){
          const k=i+j*w,x=x0+i*step,z=z0+j*step;
          if(heights[k]<.6)continue;
          const d=Math.hypot(x-c.x,z-c.z),edge=Math.max(0,Math.min(1,(r-d)/3.3));
          if(!edge)continue;
          const tread=.37+.13*Math.cos(x*.6-z*.73)+.08*Math.sin(z*1.2+x*.42);
          for(let t=0;t<3;t++)pixels[4*k+t]+=(stone[t]-pixels[4*k+t])*edge*tread;
        }
    }
  }
  const hues=[0x398a85,0xbd5030,0xd18c2d,0x59689e,0x8e3551]
  function lodge(art,color,n){
    return art(({box,pole,rod,cone,bud})=>{
      const dark=0x482838,wood=0x895139,reed=0xc18a46
      // Raised roundhouses with shaved logs and layered reed roofs.
      pole(dark,0,.1,0,1.58,.62,1.58)
      for(let i=0;i<17;i++){
        const a=i*Math.PI*2/17,x=Math.sin(a),z=Math.cos(a)
        if(z<.88)pole(i%2?wood:0xa16441,x*1.41,.7,z*1.41,.285,3.21,.285)
        rod(wood,[0,3.63,0],[2.12*x,2.1,2.12*z],.073)
      }
      pole(dark,0,2.17,0,1.79,.19,1.79)
      for(let k=0;k<4;k++){
        const r=2.28-k*.48
        cone([0x79503c,reed,0xdaa662,0xf2bc68][k],0,2.92+k*.221,0,r,1.75-k*.34,r)
      }
      pole(dark,0,3.93,0,.072,1.07,.072)
      box(color,.49,4.2,0,1,.48,.055);box(0xffda73,.47,4.2,.04,.22,.22,.04,0,0,.785)
      box(dark,0,1.22,1.26,1.25,1.87,.13)
      for(const s of [-1,1]){
        pole(wood,s*.61,.91,1.47,.12,2.61,.12)
        box(color,s*.38,1.27,1.48,.41,1.68,.083,0,0,s*.14)
        box(0xe4b55e,s*.38,.7,1.55,.38,.09,.04,0,0,s*.14)
      }
      for(let i=0;i<3;i++)box(wood,0,.26-.14*i,1.68+.26*i,1.48,.32,.43)
      if(n%2)for(let i=0;i<3;i++)bud(0xb27b51,-1.47+i*.32,.23,1.36,.41,.42,.33)
    },'Дом сахуров')
  }
  const mask=n=>(1<<n)-1;
  const inc=(x,n=1)=>(Number(x)||0)+n;
  const fullHp=(kind,large)=>kind==='tower'?9:large&&kind==='barracks'?13:kind==='tent'?5:kind==='store'?8:7;
  const templates={
    small:[['lodge',-1.32,6.1,1.96],['tent',1.32,6.1,1.96],['store',Math.PI,6.4,1.96]],
    large:[['barracks',-.48,12.7,3.55],['house',-1.49,13.2,2.4],['tent',-2.52,10.8,2.65],['store',2.93,13.5,2.6],
      ['tent',1.94,12.2,2.65],['tower',.67,17.1,1.8],['tower',-.84,17.3,1.8]]
  };
  function build(T,world,api){
    const {art}=world,{state,save,root,floor}=api;
    const now=api.now||(()=>Date.now()),delay=180000;
    state.outposts=world.layout??survey(state.outposts);
    const camps=state.outposts.map((data,i)=>{
      const spec=specById(data.id)||legacy[i];
      if(!spec)return null;
      data.id??=spec.id;data.dead=Number(data.dead)||0;data.taken=!!data.taken;
      data.buildings??={};data.rescued=Number(data.rescued)||0;data.everRescued=Number(data.everRescued)||0;
      data.cycle=Number(data.cycle)||0;data.alarm=!!data.alarm;data.waves=Number(data.waves)||0;
      data.airRaid=!!data.airRaid;data.respawnAt=Number(data.respawnAt)||0;data.cleared=!!data.cleared;
      // Older versions started this timer on liberation, even with Knopik
      // still in the courtyard. Begin measuring an actual absence instead.
      if (!Number.isInteger(data.occupationVersion)) {
        data.temporary=!!data.respawnAt&&!data.cleared;data.respawnAt=0;
        data.occupationVersion=1;
      }
      data.rescued|=data.everRescued;
      data.waveArrived=Number(data.waveArrived)||0;if(data.waves&&!Array.isArray(data.arrivalRoutes))data.waveArrived=mask(spec.roles.length+(spec.size==="large"?3:2));
      const {x,z,turn}=data,center=new T.Vector3(x,floor(x,z),z);
      const group=new T.Group(),troops=new T.Group();group.name=spec.name;group.visible=false;group.add(troops);root.add(group);
      const pos=(a,r)=>{
        const u=x+r*Math.sin(a+turn),v=z+r*Math.cos(a+turn);
        return new T.Vector3(u,floor(u,v),v);
      };
      const large=spec.size==='large',plans=templates[spec.size]||templates.small;
      const structures=plans.map(([kind,a,r,rad],j)=>{
        const id='building-'+j,p=pos(a,r),max=fullHp(kind,large);
        const d=data.buildings[id]??={hp:max,burnUntil:0,burnAt:0};
        d.hp=Math.max(0,Math.min(max,Number.isFinite(d.hp)?d.hp:max));
        if(!d.hp)d.burnUntil=0;
        return {id,kind,p,r:rad,h:kind==='tower'?7:large&&kind==='barracks'?4.9:3.9,max,data:d,angle:Math.atan2(x-p.x,z-p.z)};
      });
      const chest=pos(0,1.84),prisoners=Array.from({length:large?3:1},(_,j)=>({
        p:pos(large?[-2.85,.04,2.86][j]:2.58,large?6.6:3.9),i:j,id:'prisoner-'+j
      }));
      return {id:spec.id,data,name:spec.name,spec,roles:spec.roles,loot:spec.loot,center,group,troops,pos,
        structures,huts:structures.map(s=>s.p),chest,prisoners,prisonMask:mask(prisoners.length),full:mask(spec.roles.length),i,units:[],
        radius:sizeOf(spec),alert:data.alarm,dtAlert:0,seenTime:0};
    }).filter(Boolean);
    save();
    let effects,activePlayer;
    const enemies=[];
    function effect(kind,s){
      if(!effects&&typeof globalThis.createRaidEffects==='function')effects=globalThis.createRaidEffects(T,root,art);
      effects?.[kind]?.(s.p,s.r);
    }
    const standing=c=>c.structures.filter(s=>s.data.hp>0);
    const waveRoles=c=>c.spec.size==='large'?['spear','gun','hammer']:['scout','spear'];
    const expected=c=>mask(c.roles.length+(c.data.waves?waveRoles(c).length:0));
    const remaining=c=>Array.from({length:c.roles.length+(c.data.waves?waveRoles(c).length:0)},(_,i)=>i).filter(i=>!(c.data.dead&(1<<i))).length;
    const safeGroup=c=>c.group.visible&&!c.data.cleared;
    function buildCage(c,q){
      const cage=art(({box,pole,rod})=>{
        box(0x56352f,0,.12,0,1.85,.22,1.68);
        for(const x of [-.86,.86])for(const z of [-.78,.78])pole(0x684433,x,.96,z,.105,1.91,.105);
        for(let i=0;i<7;i++){
          const x=-.8+i*1.6/6;
          pole(0x574652,x,.94,-.77,.035,1.72,.035);
          for(const s of [-1,1])pole(0x574652,s*.86,.94,-.77+i*1.54/6,.035,1.72,.035);
        }
        for(const y of [.23,1.72])box(0x814f36,0,y,0,1.91,.135,1.73);
      },'Клетка пленника');
      const door=art(({box,pole})=>{
        for(let j=0;j<7;j++)pole(0x5c4c4a,j*.25,.94,0,.04,1.68,.04);
        for(const y of [.18,1.7])box(0x955a39,.75,y,0,1.62,.105,.1);
        box(0xe0b05a,1.36,.94,.06,.22,.27,.15);
      },'Решётка клетки');
      door.position.set(-.78,0,.78);cage.add(door);q.door=door;
      cage.position.copy(q.p);cage.rotation.y=c.data.turn;c.group.add(cage);q.cage=cage;
      const colors=[0xa54435,0x35876c,0x60669f];
      const prisoner=art(({box,pole,bud,cone})=>{
        for(const d of [-1,1]){
          box(0x53332d,d*.125,.14,.08,.19,.24,.31);
          pole(0x655240,d*.12,.32,0,.12,.26,.12);
          bud(colors[q.i%3],d*.24,.62,0,.12,.22,.12);
          bud(0xe2af80,d*.26,.48,.06,.095,.1,.11);
        }
        bud(colors[q.i%3],0,.56,0,.28,.32,.21);
        box(0x52372b,0,.5,.18,.45,.075,.09);
        bud(0xe5bc91,0,.95,0,.28,.27,.245);
        bud(0xf1dfc6,0,.81,.14,.22,.21,.17);
        for(const d of [-1,1])bud(0x322438,d*.11,1.01,.22,.033,.045,.02);
        bud(0xe5a46f,0,.9,.243,.07,.07,.07);
        cone(colors[q.i%3],0,1.35,0,.31,.64,.31,.13);
      },'Пленный гном');
      prisoner.position.copy(q.p);prisoner.rotation.y=c.data.turn;c.group.add(prisoner);q.actor=prisoner;
    }
    function furnish(c){
      const {group,i,chest}=c;
      for(const [j,s] of c.structures.entries()){
        const m=globalThis.FieldCampArt?.buildStructure?.(T,art,s.kind,c.spec.variant,i*31+j,s.r)
          ||lodge(art,hues[i%hues.length],j);
        if(!globalThis.FieldCampArt&&c.spec.size==='large')m.scale.setScalar(s.r/1.96);
        m.position.copy(s.p);m.rotation.y=s.angle;m.castShadow=true;group.add(m);s.mesh=m;
      }
      const hearth=art(({box,bud,pole,rod})=>{
        for(let j=0;j<9;j++){const a=j*6.28/9;bud(j%2?0x766453:0x574650,.87*Math.sin(a),.11,.87*Math.cos(a),.36,.24,.31)}
        for(const s of [-1,1]){
          pole(0x57302b,s*.88,.86,0,.058,2.13,.061);
          rod(0x633333,[-.6,.24,s*.41],[.6,.24,-s*.41],.14);
        }
        box(0x553532,0,1.82,0,2.28,.13,.14);
        pole(0x26202e,0,1.53,0,.027,.68,.027);
        bud(0x403544,0,1,0,.49,.35,.49);
        pole(0x79635e,0,1.16,0,.49,.093,.49);
        for(let j=-2;j<3;j++)bud(0xff682a,j*.21,.33,0,.15,.25,.24);
      },'Кострище');hearth.position.copy(c.center);hearth.rotation.y=c.data.turn;group.add(hearth);
      const box=art(({box})=>{
        box(0x5d352d,0,.36,0,1.52,.72,.92);
        for(const x of [-.57,.57])box(0xe3a450,x,.37,0,.11,.73,.96);
        box(0x2d2335,0,.58,.47,.3,.28,.05);
        box(0xffcf61,0,.59,.51,.1,.14,.05);
      },'Склад');
      c.lid=art(({box})=>{
        box(0xae5a31,0,.12,.46,1.55,.25,.97);
        for(const x of [-.57,.57])box(0xffcf56,x,.13,.46,.12,.27,1);
      },'Крышка');c.lid.position.set(0,.72,-.46);box.add(c.lid);box.position.copy(chest);box.rotation.y=c.data.turn;group.add(box);
      c.flag=art(({pole,box,cone})=>{
        pole(0x53332d,0,2,0,.095,5.15,.095);
        cone(0xf6be58,0,4.7,0,.14,.39,.14);
        box(0xca3325,.88,3.97,0,1.83,.91,.075);
        box(0xffdba0,.84,3.96,.06,.45,.45,.09,0,0,.79);
      },'Знамя дозора');c.flag.position.copy(c.pos(-.56,4.6));group.add(c.flag);
      c.alarmFlag=art(({pole,cone,bud})=>{
        pole(0x4c3538,0,2.4,0,.15,4.8,.15);
        cone(0xedca78,0,4.5,0,.35,.76,.35);
        bud(0xf65533,0,4.85,0,.22,.22,.22);
      },'Сигнальная вышка');c.alarmFlag.position.copy(c.pos(.4,c.spec.size==='large'?8.1:5));group.add(c.alarmFlag);
      c.freeFlag=art(({pole,box,cone,tri})=>{
        pole(0x704433,0,2,0,.082,4.6,.082)
        cone(0xf9d775,0,4.49,0,.15,.37,.15)
        for(let j=0;j<9;j++){
          const z=.13*Math.sin(j*.81),x=.11+j*.19
          box(j===0?0xffde81:0x218b95,x,3.54,z,.21,1-j*.02,.079)
          box(0xffdb88,x,3.13+j*.01,z,.21,.066,.087)
          if(j>=2&&j<=6)box(0xfff0b3,x,3.6,z,.21,.61-Math.abs(j-4)*.208,.103)
        }
      },'Знамя свободной Корды')
      c.freeFlag.position.copy(c.flag.position);c.freeFlag.visible=false;group.add(c.freeFlag)
      for(const q of c.prisoners)buildCage(c,q);
      c.built=true;
    }
    function touchDisc(p,q,r,h){
      const x=p.x-q.x,z=p.z-q.z,d=Math.hypot(x,z);
      if(d<r&&p.y<q.y+h&&p.y>q.y-1.8){
        p.x=q.x+r*(d?x/d:1);p.z=q.z+r*(d?z/d:0);
      }
    }
    function contact(p){
      for(const c of camps){
        if(Math.hypot(p.x-c.center.x,p.z-c.center.z)>c.radius+3)continue;
        for(const s of standing(c))touchDisc(p,s.p,s.r+.22,s.h);
        for(const q of c.prisoners)if(!(c.data.rescued&1<<q.i))touchDisc(p,q.p,.98,1.9);
      }
    }
    function trace(a,b){
      let best=1;const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y,den=dx*dx+dz*dz;
      if(!den&&!dy)return 1;
      // Most field rays never enter any camp. Exclude distant courtyards
      // before inspecting individual buildings or allocating filtered arrays.
      const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x),minZ=Math.min(a.z,b.z),maxZ=Math.max(a.z,b.z);
      for(const c of camps){
        const {x,z}=c.center,r=c.radius+3;
        if(x+r<minX||x-r>maxX||z+r<minZ||z-r>maxZ)continue;
        for(const s of c.structures){
          if(s.data.hp<=0)continue;
          const ux=a.x-s.p.x,uz=a.z-s.p.z,radial=ux*ux+uz*uz-s.r*s.r;
          let enter=0,exit=best;
          if(den){
            const q=ux*dx+uz*dz,d=q*q-den*radial;
            if(d<=0)continue;
            const span=Math.sqrt(d);enter=Math.max(enter,(-q-span)/den);exit=Math.min(exit,(-q+span)/den);
            if(enter>=exit)continue;
          }else if(radial>=0)continue;
          // Clip to the actual roof and footing, not just the footprint.
          // Looking into a courtyard from above must not see through a roof.
          const floorY=s.p.y-.25,roofY=s.p.y+s.h;
          if(dy){
            const aY=(floorY-a.y)/dy,bY=(roofY-a.y)/dy;
            enter=Math.max(enter,Math.min(aY,bY));exit=Math.min(exit,Math.max(aY,bY));
          }else if(a.y<floorY||a.y>roofY)continue;
          if(enter<exit)best=enter;
        }
      }
      return best;
    }
    function steer(g,p,dir){
      if(!g.camp)return;
      const a=g.p,blocks=standing(g.camp).filter(s=>Math.hypot(a.x-s.p.x,a.z-s.p.z)<s.r+2);
      for(const s of blocks){
        const ux=a.x-s.p.x,uz=a.z-s.p.z,d=Math.hypot(ux,uz)||1,dot=(ux*dir.x+uz*dir.z)/d;
        if(dot>=-.08)continue;
        const side=dir.x*(-uz)+dir.z*ux<0?-1:1;
        dir.set((-.85*uz*side+.25*ux)/d,0,(.85*ux*side+.25*uz)/d).normalize();
        return;
      }
    }
    function alarm(c,reason){
      if(!c||c.data.cleared||c.data.alarm||!remaining(c))return false;
      c.data.alarm=c.alert=true;c.data.alarmAt=now();c.dtAlert=0;
      api.say(c.name+' · Тревога! '+reason,2.4);api.alarm?.(c);
      if(typeof KordaScore!=='undefined')KordaScore.combat();save();return true;
    }
    function signalNoise(p,radius=12,kind='noise'){
      let count=0;if(!p||/step|sprint|walk|drag|crouch|body/i.test(kind))return count;
      for(const c of camps){
        if(c.data.cleared||c.data.alarm||!c.group.visible)continue;
        if(Math.hypot(p.x-c.center.x,p.z-c.center.z)>c.radius+radius)continue;
        const hears=c.units.some(g=>g.hp&&Math.abs((p.y??g.p.y)-g.p.y)<4&&Math.hypot(p.x-g.p.x,p.z-g.p.z)<radius);
        if(hears&&alarm(c,'Дозор услышал шум.'))count++;
      }
      return count;
    }
    function reportCorpse(body,p=body?.position){
      const id=body?.campId??body?.camp?.id;
      if(id){const c=camps.find(s=>s.id===id);return alarm(c,'Дозор заметил тело.')}
      if(!p)return false;
      const c=camps.find(s=>safeGroup(s)&&Math.hypot(s.center.x-p.x,s.center.z-p.z)<s.radius+7);
      return alarm(c,'Дозор заметил тело.');
    }
    function visible(a,b){
      // A sentry looks from eye height, not through the foundation stones.
      const A=a.clone?a.clone():new T.Vector3(a.x,a.y,a.z),B=b.clone?b.clone():new T.Vector3(b.x,b.y,b.z);
      A.y+=.87;B.y+=.8;
      return trace(A,B)===1&&(!api.visible||api.visible(A,B));
    }
    function observeIntruder(g,p,flags={}){
      const c=g?.camp;if(!c||c.data.cleared||!g.hp)return false;
      if(flags.detected===true||flags.visible===true)return alarm(c,'Кнопик замечен.');
      return false;
    }
    // Approach is surveyed against the same physical floor rather than
    // appearing in the courtyard. Prefer the side furthest from the player,
    // find a dry lane avoiding actual camp objects and native obstacles.
    function arrival(c,j,hero){
      const offset=(c.spec.size==='large'?8:6)+j*1.6,choices=[];
      for(const extra of [offset,Math.max(3,offset*.58),offset+5])for(let i=0;i<32;i++){
        const a=i*Math.PI/16+.032*j;
        const start=c.pos(a,c.radius+extra),end=c.pos(a,c.radius*.49);
        if(hero&&Math.hypot(start.x-hero.x,start.z-hero.z)<10)continue;
        choices.push({a,start,end,score:(hero?Math.hypot(start.x-hero.x,start.z-hero.z)*.04:0)-extra*.06+i*.0001});
      }
      choices.sort((a,b)=>b.score-a.score);
      function check(start,end){
        const len=Math.hypot(end.x-start.x,end.z-start.z),n=Math.ceil(len/1.1),path=[start.toArray()];
        let from=start;
        for(let i=0;i<=n;i++){
          const p=start.clone().lerp(end,i/n);p.y=floor(p.x,p.z);
          if(!Number.isFinite(p.y)||p.y<.46||Math.abs(p.y-from.y)>.94||api.approach?.(p,from)===false)return null;
          if(standing(c).some(s=>Math.hypot(p.x-s.p.x,p.z-s.p.z)<s.r+.62)||c.prisoners.some(q=>!(c.data.rescued&1<<q.i)&&Math.hypot(p.x-q.p.x,p.z-q.p.z)<1.36))return null;
          if(i)path.push(p.toArray());from=p;
        }
        return path;
      }
      for(const {start,end} of choices){const path=check(start,end);if(path)return path}
      return null;
    }
    function arrivalGroup(c,hero){
      const routes=[];
      for(let j=0;j<waveRoles(c).length;j++){
        const path=arrival(c,j,hero);if(!path)return null;routes.push(path);
      }
      return routes;
    }
    function arrivalStep(g,p,dt){
      const path=g.arrival;if(!path)return false;
      if(Math.hypot(g.p.x-p.x,g.p.z-p.z)<3.5)g.arrival=null;
      let budget=2.8*dt;
      while(g.arrival&&budget>0){
        const target=path[0];
        if(!target){g.arrival=null;break}
        const dx=target[0]-g.p.x,dz=target[2]-g.p.z,d=Math.hypot(dx,dz);
        if(d>1e-5){
          g.root.rotation.y=Math.atan2(dx,dz);
          const stride=Math.min(d,budget);g.p.x+=dx*stride/d;g.p.z+=dz*stride/d;budget-=stride;
          if(stride>=d-1e-5)path.shift();
        }else path.shift();
      }
      if(!g.arrival){
        g.camp.data.waveArrived|=g.bit;save();return false;
      }
      g.wind=g.ray.visible=g.ring.visible=false;g.pose(api.clock()*9,1,0,false);return true;
    }
    function spawn(c,wave=false){
      const roles=wave?waveRoles(c):c.roles,base=wave?c.roles.length:0;
      for(const [j,role] of roles.entries()){
        const k=base+j,bit=1<<k;if(c.data.dead&bit||c.units.some(g=>g.bit===bit))continue;
        const g=api.fighter(role,c.troops);g.camp=c;g.campId=c.id;g.bit=bit;g.hp=api.hp(role);g.maxHp=g.combatMaxHP=g.hp;g.silentKill=false;g.wind=false;g.hit=0;g.timer=.38+j*.43;
        g.bearing=k*2.4+.22;g.radiusHome=wave?c.radius*.49:j===0?c.radius*.68:(c.spec.size==='large'?7.3:3.34);
        g.home=c.pos(g.bearing,g.radiusHome);
        if(wave&&!(c.data.waveArrived&bit)){
          const path=c.data.arrivalRoutes?.[j]??arrival(c,j,activePlayer);
          if(!path?.length){g.root.removeFromParent?.();g.ring.removeFromParent?.();g.ray.removeFromParent?.();continue}
          g.arrival=path.map(q=>q.slice());g.arrivalOrigin=new T.Vector3().fromArray(path[0]);g.p.copy(g.arrivalOrigin);
        }else g.p.copy(g.home);
        contact(g.p);g.root.rotation.y=g.bearing+c.data.turn;g.root.visible=true;c.units.push(g);
      }
    }
    function clearUnits(c){
      for(const g of c.units){g.root.removeFromParent?.();g.ring.removeFromParent?.();g.ray.removeFromParent?.()}
      c.units.length=0;
    }
    function reset(c){
      globalThis.FieldStealth?.clearCamp?.(c.id);
      clearUnits(c);
      c.data.temporary=false;c.data.dead=0;c.data.rescued|=c.data.everRescued;c.data.alarm=false;c.data.alarmAt=0;c.data.waves=0;c.data.airRaid=false;c.data.respawnAt=0;c.data.waveArrived=0;delete c.data.arrivalRoutes;
      c.data.cycle=inc(c.data.cycle);c.alert=false;c.dtAlert=0;
      // Surviving buildings enable rebuilding. Cleared bases never call reset.
      for(const s of c.structures){s.data.hp=s.max;s.data.burnUntil=0;s.data.burnAt=0}
      for(const q of c.prisoners)q.flee=0;
      save();
    }
    function settle(c){
      if(c.data.cleared)return;
      if((c.data.dead&expected(c))!==expected(c)||c.data.rescued!==c.prisonMask)return;
      // A triggered alarm can summon one ground wave if the defenders are
      // gone but a standing signal network remains.
      if(c.data.alarm&&!c.data.waves&&standing(c).length)return;
      if(c.data.airRaid&&api.airborne?.(c))return;
      if(!standing(c).length){
        c.data.temporary=false;c.data.cleared=true;c.data.filmPending=true;c.data.alarm=false;c.alert=false;c.data.respawnAt=0;
        api.say(c.name+' · База освобождена навсегда!',3);api.cleared?.(c);save();
      }else if(!c.data.temporary){
        c.data.temporary=true;c.data.respawnAt=0;c.alert=false;c.data.alarm=false;
        api.say(c.name+' · Освобождено. Разрушь постройки, чтобы враги не вернулись.',3);save();
      }
    }
    function destroyed(c,s){
      s.data.hp=0;s.data.burnUntil=0;s.data.burnAt=0
      if(s.mesh?.userData?.updateVisual)s.mesh.userData.updateVisual(0,{damage:1,destroyed:true})
      else if(s.mesh)s.mesh.visible=false
      if(c.group.visible)effect('destroy',s);
      api.say(c.name+' · Постройки '+(c.structures.length-standing(c).length)+'/'+c.structures.length,1.8);
      settle(c);save();
    }
    function fireTick(c,s,t){
      if(!s.data.burnUntil||s.data.hp<=0)return;
      let end=Math.min(t,s.data.burnUntil),elapsed=Math.max(0,(end-(s.data.burnAt??end))/1000);
      // Persist actual burn damage in small quanta, including time away.
      if(elapsed<.5&&end<s.data.burnUntil)return;
      s.data.hp=Math.max(0,s.data.hp-elapsed*1.3);s.data.burnAt=end;
      if(!s.data.hp)destroyed(c,s);
      else if(t>=s.data.burnUntil){s.data.burnUntil=0;save()}
      else if(Math.floor(s.data.hp)!==Math.floor(s.data.hp+elapsed*1.3))save();
    }
    function hitStructures(p,kind,amount=1,radius=3.0,receives=null){
      if(!p||radius<0||amount<=0||![p.x,p.y,p.z,radius,amount].every(Number.isFinite))return 0;
      const fire=/fire|molotov|flame|burn/i.test(kind),blast=/blast|explos|frag|grenade|c4/i.test(kind);
      if(!fire&&!blast)return 0;
      let hits=0;const t=now();
      for(const c of camps){
        if(c.data.cleared||Math.hypot(p.x-c.center.x,p.z-c.center.z)>c.radius+radius)continue;
        const before=hits;
        for(const s of standing(c)){
          if(Math.hypot(p.x-s.p.x,p.z-s.p.z)>s.r+Math.max(.5,radius)||p.y>s.p.y+s.h+radius||p.y<s.p.y-radius-1)continue;
          // A dry spill must actually touch the building at ground level.
          // A blast probes the nearest cylindrical face (not its hidden centre);
          // direct wall/roof contacts belong to the receiving structure.
          if(receives){
            const dx=p.x-s.p.x,dz=p.z-s.p.z,len=Math.hypot(dx,dz),u=len?dx/len:1,v=len?dz/len:0;
            const y=Math.min(s.p.y+s.h,Math.max(s.p.y,p.y));
            if(fire){
              const near=Math.min(s.r,len),q=s.p.clone();
              const test=(x,z)=>{q.x=x;q.z=z;q.y=floor(x,z)+.08;return receives(p,q)};
              if(!test(s.p.x+u*near,s.p.z+v*near)&&!test(s.p.x,s.p.z)){
                let touched=false;
                for(let i=0;i<12&&!touched;i++){const a=i*Math.PI/6;touched=test(s.p.x+Math.cos(a)*s.r,s.p.z+Math.sin(a)*s.r)}
                if(!touched)continue;
              }
            }else if(len>s.r+.06||Math.abs(p.y-y)>.1){
              const near=Math.min(s.r+.08,len),q=s.p.clone();
              q.x+=u*near;q.z+=v*near;q.y=y+Math.sign(p.y-y)*.06;
              if(!receives(p,q))continue;
            }
          }
          fireTick(c,s,t)
          if(!s.data.hp)continue
          hits++;if(blast)s.data.hp=Math.max(0,s.data.hp-Math.max(2,Math.min(16,amount*3)));
          if(fire&&s.data.hp>0){
            if(!s.data.burnUntil){s.data.burnAt=t;effect('ignite',s)}
            s.data.burnUntil=Math.max(s.data.burnUntil||0,t+8000);
          }
          if(s.data.hp<=0)destroyed(c,s);
        }
        if(hits>before&&!c.data.alarm&&remaining(c))alarm(c,'Постройка под ударом.');
      }
      if(hits)save();return hits;
    }
    function releaseCaptive(c,i){
      const q=c?.prisoners?.[i];if(!q||c.data.cleared||c.data.rescued&1<<i)return false;
      c.data.rescued|=1<<i;q.flee=3;
      if(!(c.data.everRescued&1<<i)){
        c.data.everRescued|=1<<i;api.rescued?.(c,i);
      }
      api.say(c.name+' · Гном свободен! '+c.prisoners.filter(s=>c.data.rescued&1<<s.i).length+'/'+c.prisoners.length,2.2);
      settle(c);save();return true;
    }
    function status(p){
      if(!p)return null;
      const c=camps.map(c=>[c,Math.hypot(p.x-c.center.x,p.z-c.center.z)]).filter(([c,d])=>d<c.radius+14).sort((a,b)=>a[1]-b[1])[0]?.[0];
      if(!c)return null;
      const buildingsRemaining=standing(c).length,guardsRemaining=remaining(c),prisonersFreed=c.prisoners.filter(q=>c.data.rescued&1<<q.i).length;
      return {id:c.id,name:c.name,alarm:c.data.alarm,stage:c.data.cleared?'cleared':c.data.temporary?'abandoned':c.data.alarm?'alarm':'idle',
        guardsRemaining,buildingsRemaining,buildingsTotal:c.structures.length,prisonersFreed,prisonersTotal:c.prisoners.length,
        reinforcements:c.data.waves,airRaid:c.data.airRaid,cleared:c.data.cleared,rewarded:c.data.taken};
    }
    let previousStatus='';
    function update(p,dt,enabled,peace){
      activePlayer=p;enemies.length=0;let action=null;
      effects?.tick?.(dt);
      const t=now();
      for(const c of camps){
        const {data,center,roles}=c,d=Math.hypot(p.x-center.x,p.z-center.z);
        for(const s of c.structures)fireTick(c,s,t);
        // Wait until the player has left the occupied district; a respawn
        // cannot occur behind the player inside a captured courtyard.
        if(data.temporary&&!data.cleared&&enabled&&!peace&&dt>0){
          // After a suspended frame or cold load the deadline can be overdue
          // while the first observed position is already inside the safe ring.
          if(data.respawnAt&&d<c.radius+35){data.respawnAt=0;save()}
          else if(data.respawnAt&&t>=data.respawnAt)reset(c);
          else if(!data.respawnAt&&d>c.radius+45){data.respawnAt=t+delay;save()}
        }
        c.group.visible=enabled&&d<136;
        if(!c.group.visible)continue;
        if(!c.built)furnish(c);
        c.lid.rotation.x=data.taken?-1.98:0;
        c.flag.visible=!data.cleared&&standing(c).length>0;
        c.freeFlag.visible=data.cleared
        c.freeFlag.rotation.y=data.turn+.08*Math.sin(api.clock()*2)
        if(data.cleared&&data.filmPending&&dt>0&&d<c.radius+12&&api.liberate?.(c)){
          data.filmPending=false;save()
        }
        c.alarmFlag.visible=data.alarm&&!peace&&!data.cleared;
        c.troops.visible=!peace&&!data.cleared;
        for(const s of c.structures){
          if(s.mesh.userData?.updateVisual)s.mesh.userData.updateVisual(dt,{damage:1-s.data.hp/s.max,burning:!!s.data.burnUntil,destroyed:s.data.hp===0,rebuilding:0});
          else s.mesh.visible=s.data.hp>0;
        }
        for(const q of c.prisoners){
          const freed=!!(data.rescued&1<<q.i);q.door.rotation.y=freed?1.38:0;
          q.cage.visible=!data.cleared;
          if(freed&&q.flee>0){
            q.flee=Math.max(0,q.flee-dt);const k=(3-q.flee)/3;
            const a=Math.atan2(q.p.x-center.x,q.p.z-center.z);
            q.actor.position.set(q.p.x+Math.sin(a)*k*8,q.p.y,q.p.z+Math.cos(a)*k*8);
            q.actor.position.y=floor(q.actor.position.x,q.actor.position.z)+.09*Math.abs(Math.sin(k*30));
            q.actor.rotation.y=a;
          }else if(!freed)q.actor.position.copy(q.p);
          q.actor.visible=!freed||q.flee>0;
          if(!freed&&p.distanceTo(q.p)<2.64)action={kind:'rescueCaptive',name:'Освободить гнома',pos:q.p,camp:c,prisoner:q.i};
        }
        if(data.cleared){
          if(!data.taken&&p.distanceTo(c.chest)<2.64)action={kind:'raid',name:'Забрать припасы',pos:c.chest,camp:c};
          continue;
        }
        if(!c.troops.visible)continue;
        spawn(c);
        if(data.waves)spawn(c,true);
        const live=c.units.filter(g=>g.hp);
        if(data.alarm&&dt>0){
          c.dtAlert+=dt;
          if(!data.waves&&standing(c).length&&(t-(data.alarmAt??t)>9000||c.dtAlert>9)&&d<c.radius+25){
            if(!c.retryArrivalAt||t>=c.retryArrivalAt){
              const paths=arrivalGroup(c,p);
              if(paths){data.arrivalRoutes=paths;data.waves=1;spawn(c,true);api.say(c.name+' · Подкрепление приближается!',2.5);save()}
              else c.retryArrivalAt=t+3000;
            }
          }
          if(!data.airRaid&&standing(c).length&&(t-(data.alarmAt??t)>17000||c.dtAlert>17)&&d<c.radius+25){
            data.airRaid=true;api.airRaid?.(c);api.say(c.name+' · Скебобы идут на помощь!',2.5);save();
          }
          if(d>c.radius+48&&remaining(c)){
            data.alarm=false;c.alert=false
            for(const g of c.units){g.suspicion=0;g.alert=false;g.wind=0;g.ring.visible=g.ray.visible=false}
            save()
          }
        }
        for(const g of live){
          g.root.visible=true;
          if(d>c.radius+38)continue;
          enemies.push(g);if(!dt)continue;
          if(g.arrival&&arrivalStep(g,p,dt)){g.p.y=floor(g.p.x,g.p.z);continue}
          const fog=globalThis.FieldStealth;
          const sees=fog?.perceive?.(g,p,{visible,night:api.night?.()})||
            {detected:Math.hypot(g.p.x-p.x,g.p.z-p.z)<(c.spec.size==='large'?11:10)&&visible(g.p,p)};
          const corpse=fog?.corpseSight?.(g,{visible,night:api.night?.(),campId:c.id});
          // Brief glimpses turn a patrol toward the noise before the whole post mobilises.
          const range=Math.hypot(g.p.x-p.x,g.p.z-p.z)
          const exposure=sees.visible?(range<1.6?12:2.5):sees.audible?1.85:-1.35
          g.suspicion=Math.max(0,Math.min(1,(g.suspicion||0)+dt*exposure))
          if(!data.alarm&&(corpse||g.suspicion>=1||!fog&&sees.detected))alarm(c,corpse?'Дозор обнаружил тело.':sees.visible?'Кнопик замечен.':'Дозор услышал движение.')

          if(data.alarm){
            api.fight(g,live,p,dt,center);
          }else if(g.suspicion>.18){
            const focus=sees.visible?p:sees.point;
            if(focus)g.root.rotation.y=Math.atan2(focus.x-g.p.x,focus.z-g.p.z)
            g.pose(api.clock()*7,0,0,false)
          }else{
            g.wind=g.ray.visible=g.ring.visible=false;
            const angle=data.turn+g.bearing+.32*Math.sin(api.clock()*.49+g.bit);
            const dir=g.home.set(center.x+Math.sin(angle)*g.radiusHome,g.p.y,center.z+Math.cos(angle)*g.radiusHome).clone().sub(g.p);
            const len=dir.length();
            if(len>.1){g.root.rotation.y=Math.atan2(dir.x,dir.z);g.p.addScaledVector(dir,Math.min(1,dt*2.3/len))}
            g.pose(api.clock()*7,len>.1?1:0,0,false);
          }
          contact(g.p);g.p.y=floor(g.p.x,g.p.z);
        }
        // Keep the original loot interaction available after the guards
        // are defeated, independently of the prisoner escape action.
        if(!remaining(c)&&!data.taken&&p.distanceTo(c.chest)<2.64)action={kind:'raid',name:'Забрать припасы',pos:c.chest,camp:c};
        settle(c);
      }
      const info=enabled?status(p):null,sig=JSON.stringify(info);
      if(sig!==previousStatus){previousStatus=sig;const document=globalThis.document;if(document&&globalThis.CustomEvent)document.dispatchEvent(new CustomEvent('go2:campstatus',{detail:info,bubbles:true}))}
      return action;
    }
    function struck(g){
      const c=g.camp;if(!c)return;
      if(!g.silentKill)alarm(c,'На дозор напали.');
      if(g.hp)return;
      g.root.visible=g.ring.visible=g.ray.visible=false;c.data.dead|=g.bit;
      if(!remaining(c)){api.say(c.name+' · Двор свободен. Освободи пленников и уничтожь постройки.',3);settle(c)}
      save();
    }
    function celebrate(c,time,dt){
      // The regular combat tick is suspended during the flag raising.
      c.troops.visible=c.flag.visible=c.alarmFlag.visible=false
      c.freeFlag.visible=true
      effects?.tick(dt)
      for(const s of c.structures)s.mesh.userData?.updateVisual?.(dt,{destroyed:true,damage:1})
      for(const q of c.prisoners){
        q.cage.visible=false;q.actor.visible=true
        const a=c.data.turn+.4+q.i*.68
        const walk=Math.min(1,time/3.3),p=q.actor.position
        p.copy(q.p).lerp(c.pos(a,2.7),walk*walk*(3-2*walk))
        p.y=floor(p.x,p.z)+Math.abs(Math.sin(time*(walk<1?10:5)+q.i))*(walk<1?.095:.29)
        q.actor.rotation.y=Math.atan2(c.freeFlag.position.x-p.x,c.freeFlag.position.z-p.z)
        q.actor.rotation.z=.09*Math.sin(time*5+q.i)
      }
    }
    function claim(c){
      if(!c||c.data.taken||remaining(c))return false;
      c.data.taken=true;api.reward(c.loot);save();return true;
    }
    function hints(out){
      for(const c of camps)if(c.group.visible){
        if(!remaining(c)&&!c.data.taken)out.push(c.chest);
        for(const q of c.prisoners)if(!(c.data.rescued&1<<q.i))out.push(q.p);
      }
    }
    function structureTargets(){return camps.flatMap(c=>safeGroup(c)?standing(c):[])}
    return {camps,contact,update,celebrate,struck,claim,enemies,hints,signalNoise,reportCorpse,observeIntruder,hitStructures,
      structureTargets,releaseCaptive,status,trace,steer,remaining}
  }
  return {build,survey,configure,locations,reserved,paint,additions,legacy,dryPlot,fitLayout};
})()
