// KNOPIK GO2 — the real last chapter. A sealed city inside the northern headland.
// A single authored navigation grid drives the floor, walls, actors, trace and map.
// The only exterior construction is a flush access plate on the existing path.
const BeaconFinale=(()=>{
  const {min,max,abs,hypot,sin,cos,PI}=Math,n=97,half=48;
  const rooms=[
    [0,-10,4.4,'Площадка подъёмника'],[0,0,5,'Архив смотрителя'],
    [-15,7,7,'Импульсная сеть'],[15,8,7,'Затворный канал'],
    [0,17,6,'Дозорный двор'],[-16,26,6,'Рифовая арка'],
    [16,26,6,'Приёмная станция'],[0,27,5,'Пункт связи'],
    [0,38,9.5,'Сердце маяка'],[-29,19,6,'Соляные доки'],[29,19,6,'Звонница'],
    [-32,2,6,'Квартал литейщиков'],[32,3,6,'Гавань'],[-17,39,6,'Западная арка'],[17,39,6,'Восточная арка']
  ];
  const links=[[0,1],[1,2],[1,3],[2,4],[3,4],[4,5],[4,6],[4,7],[5,7],[6,7],[7,8],[2,11],[11,9],[9,5],[3,12],[12,10],[10,6],[5,13],[13,8],[6,14],[14,8]];
  const sites={entry:[0,-10],archive:[0,0],switches:[[-20,7],[-15,3],[-11,10]],sluice:[17,9],guard:[0,17],records:[[-29,19],[29,19],[0,27]],pylons:[[-5,37],[5,37],[0,43]],core:[0,38]};
  const sealZ=32;
  const key=(x,z)=>{x=Math.round(x);z=Math.round(z);return abs(x)>half||abs(z)>half?-1:x+half+n*(z+half)};
  const point=k=>[k%n-half,Math.floor(k/n)-half];
  function layout(){
    const grid=new Uint8Array(n*n);
    function disk(x,z,r){
      for(let u=Math.floor(x-r);u<=Math.ceil(x+r);u++)for(let v=Math.floor(z-r);v<=Math.ceil(z+r);v++){
        const k=key(u,v);if(k>=0&&hypot(u-x,v-z)<=r)grid[k]=1;
      }
    }
    for(const [x,z,r] of rooms)disk(x,z,r);
    for(const [a,b] of links){
      const [x,z]=rooms[a],[u,v]=rooms[b],steps=Math.ceil(hypot(u-x,v-z)*2);
      for(let j=0;j<=steps;j++)disk(x+(u-x)*j/steps,z+(v-z)*j/steps,2.1);
    }
    return grid;
  }
  function isFloor(grid,x,z,locked=false){return !!grid[key(x,z)]&&!(locked&&z>=sealZ)}
  function path(grid,start,locked=false){
    const next=new Int32Array(n*n).fill(-1),q=[start];if(start<0||!grid[start])return next;next[start]=start;
    for(let i=0;i<q.length;i++){
      const [x,z]=point(q[i]);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const u=x+dx,v=z+dz,k=key(u,v);
        if(k<0||next[k]>=0||!isFloor(grid,u,v,locked))continue;
        next[k]=q[i];q.push(k);
      }
    }return next;
  }
  const rotate=(gears,i)=>gears.map((v,j)=>j===i?(v+1)%3:j===(i+1)%3?(v+2)%3:v);
  function solution(gears){
    const seen=new Set(),queue=[[gears,[]]];
    for(let i=0;i<queue.length;i++){
      const [g,moves]=queue[i];if(g.every(v=>v===0))return moves;
      const hash=g.join('');if(seen.has(hash))continue;seen.add(hash);
      for(let j=0;j<3;j++)queue.push([rotate(g,j),moves.concat(j)]);
    }return [];
  }
  function normalize(value){
    const s=value&&typeof value==='object'?value:{};
    s.step=Number.isInteger(s.step)&&s.step>=0&&s.step<=8?s.step:0;
    s.gears=Array.isArray(s.gears)&&s.gears.length===3&&s.gears.every(k=>Number.isInteger(k)&&k>=0&&k<3)?s.gears:[1,2,0];
    // Every legal turn preserves the sum modulo 3. Recover malformed old saves.
    if(s.gears.reduce((a,b)=>a+b,0)%3)s.gears=[1,2,0];
    for(const field of ['records','pylons','dead'])s[field]=Number(s[field])&7;
    s.siege=Number(s.siege)&127;
    s.anchor=Array.isArray(s.anchor)&&s.anchor.length===2&&s.anchor.every(Number.isFinite)?s.anchor:null;
    if(s.complete){s.step=8;s.records=s.pylons=7;s.gears=[0,0,0]}
    else{if(s.step>=3)s.gears=[0,0,0];if(s.step>=6)s.records=7;if(s.step>=7)s.pylons=7}
    return s;
  }
  return {rooms,links,sites,sealZ,n,half,key,point,layout,isFloor,path,rotate,solution,normalize};
})();
function createBeaconFinale(T,scene,art,castle,api){
  const {min,max,abs,hypot,sin,cos,PI}=Math,plan=BeaconFinale,grid=plan.layout(),sites=plan.sites;
  // The headland is at y≈26 on the original map. Survey every room and corridor
  // before laying its floor; its highest arch stays at least 3m under the
  // *actual* existing rock even if the native terrain changes in a future build.
  const bx=api.beacon.x,bz=api.beacon.z,baseZ=bz+20;
  let roof=Infinity;
  for(let k=0;k<grid.length;k++)if(grid[k]){
    const [x,z]=plan.point(k);for(const dx of [-.6,.6])for(const dz of [-.6,.6])roof=min(roof,api.floor(bx+x+dx,baseZ+z+dz));
  }
  const baseY=Number.isFinite(roof)?roof-10:api.floor(bx,bz)-12;
  const pos=(x,z,h=0)=>new T.Vector3(bx+x,baseY+h,baseZ+z);
  const floor=()=>baseY,dist=(a,b)=>hypot(a.x-b.x,a.z-b.z),cell=p=>plan.key(p.x-bx,p.z-baseZ);
  const mouth=new T.Vector3(bx,api.floor(bx,bz+10),bz+10);
  const stage=new T.Group(),outside=new T.Group();stage.name='Город под маяком · подземный объём';outside.name='Люк смотрителя маяка';stage.visible=outside.visible=false;scene.add(stage,outside);
  const data=()=>castle.data.ending;
  const enabled=()=>!!castle.data.end&&!!castle.data.eyrie?.done&&!!castle.data.eyrie.line?.complete;
  function state(){return castle.data.ending=plan.normalize(data())}
  let inside=false,built=false,exteriorBuilt=false,clock=0,hero,oldTop=true,pending=null,route=null,last=-2,routeLocked=false,goal=null,notice='',until=0,pulse=0,pulseHit=false,previousPulse=0,wave=0,waveHit=false,previousWave=0,fighting=0,dialog=null;
  const ui=document.createElement('div');ui.id='beaconFinale';ui.hidden=true;
  ui.innerHTML='<section><b></b><small></small><div class="beaconActions"><button class="hint" hidden>Подсказка</button></div></section><button class="act" hidden></button><canvas width="388" height="388" aria-label="Карта города под маяком" hidden></canvas>';
  document.getElementById('southBeachHud').append(ui);
  const $=s=>ui.querySelector(s),label=$('b'),task=$('small'),act=$('.act'),hint=$('.hint'),chart=$('canvas');
  const amber=0xffbc50,copper=0xa77846,iron=0x354253,teal=0x55cecf,slate=0x4b5260,rock=0x373c4c;
  const lights=[],gears=[],pylons=[],recordModels=[],units=[];let gate,water,surge,coreRing,coreLens,operator,friend,outerHatch,hatchBars;
  function mesh(parent,name,draw,x=0,z=0,y=0){const m=art(draw,name);m.position.set(x,y,z);parent.add(m);return m}
  function make(name,x,z,draw,h=0){const m=art(draw,name);m.position.copy(pos(x,z,h));stage.add(m);return m}
  function lamp(x,z,color=amber,intensity=15,h=2.65){
    const l=new T.PointLight(color,intensity,17,1.4);l.position.copy(pos(x,z,h));stage.add(l);lights.push(l);return l;
  }
  function exterior(){
    if(exteriorBuilt)return;exteriorBuilt=true;
    outside.position.copy(mouth);outerHatch=mesh(outside,'Служебный люк в мощении маяка',({box,rod,pole})=>{
      box(0x747472,0,.065,0,2.73,.14,2.82);box(0x293d44,0,.121,0,2.45,.09,2.54);
      for(let i=-5;i<=5;i++)box(0x4e6267,i*.212,.18,0,.15,.035,2.31);
      for(const x of [-1.12,1.12]){box(copper,x,.19,0,.081,.05,2.38);for(const z of [-1.11,1.11])pole(iron,x,.205,z,.1,.041,.1)}
      rod(amber,[-.39,.23,.62],[.39,.23,.62],.043);rod(iron,[-.39,.16,.62],[-.39,.23,.62],.041);rod(iron,[.39,.16,.62],[.39,.23,.62],.041);
    });
    if(typeof globalThis.createCheremsha==='function'){
      friend=globalThis.createCheremsha(T);friend.position.set(2.8,api.floor(mouth.x+2.8,mouth.z+.7)-mouth.y,.7);friend.rotation.y=-.63;outside.add(friend);
    }
  }
  let halo,embers,blade,warning,fall,alarmTime=0,impact=false,spin=0,prevSweep=0
  const cables=[]
  function cityscape(){
    // Masonry is batched. The inhabited terraces stand outside walkable cells.
    make('Семь ярусов · дома солеваров',0,0,({box,rod,pole,cone})=>{
      for(const side of [-1,1])for(let row=0;row<2;row++)for(let j=0;j<14;j++){
        const z=-10+j*4.4,x=side*(row?39:9+((j*7)%23))
        let clear=true
        for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)
          if(grid[plan.key(x+dx,z+dz)])clear=false
        if(!clear)continue
        const h=2+(j*13%5)*.8+row
        box(0x282e48,x,h/2-3,z,3.8,h+6,3.8)
        for(let k=0;k<3;k++){
          box(k===1?copper:slate,x,h-.26*k,z,4.2-k*.14,.16,4.2-k*.14)
          for(const d of [-1,1])for(const a of [-1,1]){
            const y=h-1.23-k*1.35,c=(j+k)%3?0xffbe64:teal
            box(c,x+1.91*d,y,z+a*.74,.08,.71,.37)
            box(c,x+a*.74,y,z+1.91*d,.37,.71,.08)
          }
        }
        cone(0x30717c,x,h+.95,z,2.52,2.06,2.52)
        pole(copper,x,h+2.18,z,.09,1,.09)
        if(j%2)rod(amber,[x-.41,h+2.35,z],[x+.41,h+2.35,z],.05)
      }
      for(const [x,z] of [[-29,19],[29,19],[-17,39],[17,39]]){
        for(const d of [-1,1]){
          pole(iron,x+d*2.7,2,z,.49,4,.49)
          pole(copper,x+d*2.7,3.8,z,.64,.34,.64)
          rod(teal,[x+d*2.7,3.7,z],[x,5.1,z],.16)
        }
        for(let j=0;j<8;j++)box(j%2?teal:amber,x-2.45+j*.7,.03,z,.36,.045,.36)
      }
    })
    halo=make('Гироскоп короны',0,38,({rod,bud})=>{
      for(let j=0;j<48;j++){
        const at=i=>[1.82*sin(i*PI/24),0,1.82*cos(i*PI/24)]
        rod(j%3?copper:teal,at(j),at(j+1),.072)
        if(j%4===0)bud(amber,...at(j),.13,.14,.13)
      }
    },4.65)
    const points=[]
    for(let i=0;i<620;i++)points.push(37*sin(i*15.3),i%67*.09,17+29*cos(i*5.31))
    const dust=new T.BufferGeometry()
    dust.setAttribute('position',new T.Float32BufferAttribute(points,3))
    embers=new T.Points(dust,new T.PointsMaterial({color:0xffd484,size:.075,transparent:true,opacity:.76,depthWrite:false,blending:T.AdditiveBlending}))
    embers.position.copy(pos(0,0));stage.add(embers)
    for(const [x,z] of sites.pylons){
      const a=pos(x,z,1.34),b=pos(0,38,4.63)
      const ray=new T.Mesh(new T.BoxGeometry(.095,.095,a.distanceTo(b)),new T.MeshBasicMaterial({color:0x65faff,transparent:true,opacity:.68,depthWrite:false,blending:T.AdditiveBlending}))
      ray.position.copy(a).lerp(b,.5);ray.lookAt(b);stage.add(ray);cables.push(ray)
    }
    blade=new T.Mesh(new T.BoxGeometry(.31,.18,18),new T.MeshBasicMaterial({color:0xff5029,transparent:true,opacity:.85}))
    blade.position.copy(pos(0,38,.22))
    warning=new T.Mesh(new T.RingGeometry(1.76,2,48),new T.MeshBasicMaterial({color:0xff483a,side:T.DoubleSide}))
    warning.rotation.x=-PI/2
    fall=make('Обвал · осколки свода',0,0,({bud})=>{
      for(let j=0;j<13;j++)bud(j%3?slate:copper,sin(j*11)*1.12,j%4*.27,cos(j*3),.28,.45,.32,j*.21,j)
    })
    blade.visible=fall.visible=warning.visible=false
    stage.add(warning,blade)
  }
  function machinery(s,time){
    halo.rotation.set(.53*sin(time),time*1.2,.7)
    coreLens.position.y=baseY+4.65+.19*sin(time*2.2)
    embers.position.y=baseY+.44*sin(time*.8)
    for(const [i,ray] of cables.entries()){
      ray.visible=!(s.pylons&1<<i)
      ray.material.opacity=.52+.31*sin(time*6+i)
    }
  }
  function build(){
    if(built)return;built=true;
    let seed=217;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const solid=art(({box,rod,cone,bud,tri,pole})=>{
      const tiles=[0x58596b,0x606574,0x696771,0x5b5967,0x505766];
      for(let k=0;k<grid.length;k++)if(grid[k]){
        const [x,z]=plan.point(k),c=tiles[Math.floor(rand()*tiles.length)];
        const a=[x-.5,0,z-.5],b=[x+.5,0,z-.5],d=[x-.5,0,z+.5],e=[x+.5,0,z+.5];
        tri(c,a,e,b);tri(c,a,d,e);
        if((x+z)%3===0){const u=.16+rand()*.21;tri(0x777481,[x-.44,.013,z+.4],[x-.4,.013,z-.44],[x-.44+u,.013,z-.44]);}
        if(abs(x)<1.9&&z>-10&&z<32&&z%2===0)box(0xb09b70,x,.022,z,.31,.045,.15);
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          if(grid[plan.key(x+dx,z+dz)])continue;
          const X=x+dx*.5,Z=z+dz*.5;
          // The boundary's inner face is the collision grid. Rough rock tapers
          // away from it; a cutaway reveals only the active subterranean space.
          box(rock,X+dx*.34,.57,Z+dz*.34,dx?.71:1.04,1.72,dz?.71:1.04);
          box(c-0x0b0b0b,X,.14,Z,dx?.13:1.04,.28,dz?.13:1.04);
          if((x+z)%2===0){
            bud(0x3d4558,X+dx*.81,1.05,Z+dz*.81,1.04+rand()*.6,2.45+rand(),1.04+rand()*.6,.22,rand());
            box(0x787272,X+dx*.15,.66,Z+dz*.15,dx?.28:.67,.49,dz?.28:.67,0,dx?PI/2:0);
          }
          if((x+z)%5===0){
            pole(iron,X+dx*.13,1.48,Z+dz*.13,.09,2.86,.09);
            bud(copper,X+dx*.04,1.76,Z+dz*.04,.17,.27,.15);
          }
          if((x*13+z)%19===0){
            const y=1.1+rand()*.4;rod(0x849a91,[X,y,Z],[X+dx*.6,y+.69,Z+dz*.6],.1);
            cone(0x64bec2,X+dx*.27,y+.53,Z+dz*.27,.21,.9,.22,.35,0,dx*.32);
          }
        }
      }
      // Actual streets, pipework and a service gallery — no panorama plane.
      for(const [x,z,r] of plan.rooms){
        for(let j=0;j<12;j++){
          const a=j*PI/6,R=r-.76,X=x+R*sin(a),Z=z+R*cos(a);
          if(!plan.isFloor(grid,X,Z)||!plan.isFloor(grid,X+.4,Z+.4))continue;
          pole(0x6a655b,X,.24,Z,.28,.48,.28);
          if(j%3===0){pole(iron,X,1.22,Z,.14,2.1,.14);box(copper,X,2.22,Z,.31,.19,.31);box(amber,X,2.41,Z,.19,.24,.19);cone(iron,X,2.68,Z,.38,.31,.38)}
        }
      }
      // Arch silhouettes, recessed doors, identifying masonry of the abandoned dwellings.
      for(const [x,z,side] of [[-2,-4,-1],[2,4,1],[-8,4,-1],[8,5,1],[-8,22,-1],[8,22,1],[-16,23,-1],[16,23,1]]){
        for(const q of [-1,1]){
          const X=x+q*1.41;pole(slate,X,1.16,z,.31,2.34,.31);pole(copper,X,2.26,z,.43,.24,.43);
          for(let j=0;j<6;j++){const a=j*PI/12;const p=[x+q*1.42*cos(a),2.18+1.42*sin(a),z],v=[x+q*1.42*cos(a+PI/12),2.18+1.42*sin(a+PI/12),z];rod(0x9b8a72,p,v,.19)}
        }
        box(amber,x,1.88,z+side*.12,.31,.38,.09);box(iron,x,2.09,z+side*.14,.4,.06,.12);
      }
      for(const side of [-1,1])for(let i=0;i<7;i++){
        const z=8+i*3.1,x=side*(2.5+.22*sin(i));rod(copper,[x,.28,z],[x,.28,z+2.9],.19);
        if(i%2===0)pole(iron,x,.21,z,.28,.43,.28);
      }
      // Living-sized evidence desks, crates, benches, safely off the central trail.
      for(const [x,z] of [[-3,-1],[3,0],[-17,24],[18,26],[-18,9],[18,7]]){
        box(0x735445,x,.46,z,.95,.92,.6);for(const dx of [-.48,.48])box(iron,x+dx,.45,z,.075,.94,.65);box(0xc79c67,x,.96,z,1.03,.12,.65);
      }
      for(const s of [-1,1])for(let j=0;j<3;j++){
        box(0x39535d,15+s*4, .11,3.8+j*4.2,2.35,.20,1.38);rod(iron,[15+s*4, .23,3+j*4.2],[15+s*4,.23,4.5+j*4.2],.062);
      }
    },'Коренная порода и городские галереи');solid.position.set(bx,baseY,baseZ);stage.add(solid);
    // Floor aperture/hoist is the same coordinate as the real surface hatch.
    make('Клеть подъёмника',...sites.entry,({box,rod,pole})=>{
      box(0x394857,0,.03,0,2.6,.07,2.6);for(const q of [-1,1]){
        for(const z of [-1.25,1.25])pole(iron,q*1.25,1.52,z,.15,3.05,.15);
        for(const h of [.65,2.5])rod(copper,[q*1.25,h,-1.25],[q*1.25,h,1.25],.055);
      }
      for(let j=-4;j<=4;j++)box(j%2?iron:copper,j*.28,2.72,-1.25,.25,.17,.19);
      rod(copper,[0,3.02,0],[0,6.6,0],.105);
    });
    function station(name,x,z,i){
      const body=make(name,x,z,({box,rod,pole,bud})=>{
        box(iron,0,.43,0,.91,.86,.92);box(copper,0,.87,0,1.12,.15,1.05);box(0x302a3d,0,1.02,0,.83,.15,.78);
        for(const q of [-.31,.31])bud(0x93d4d7,q,1.13,0,.07,.07,.07);
        for(let j=0;j<=i;j++)box(amber,(j-i*.5)*.16,.65,.49,.11,.08,.05);
      });
      const knob=make(name+' · привод',x,z,({rod,bud,pole})=>{
        pole(0x737681,0,.88,0,.15,.34,.15);rod(copper,[0,1.2,0],[0,1.37,.46],.061);bud(amber,0,1.37,.46,.115,.115,.115);
      });
      const indicator=new T.Mesh(new T.BoxGeometry(.37,.08,.32),new T.MeshBasicMaterial({color:amber}));indicator.position.copy(pos(x,z,1.16));stage.add(indicator);
      return {body,knob,indicator};
    }
    for(const [i,[x,z]] of sites.switches.entries())gears.push(station('Рукоять сети '+(i+1),x,z,i));
    for(const [i,[x,z]] of sites.records.entries())recordModels.push(station('Регистратор '+(i+1),x,z,i));
    for(const [i,[x,z]] of sites.pylons.entries())pylons.push(station('Изолятор '+(i+1),x,z,i));
    station('Затвор',...sites.sluice,0);station('Сервисный щит',...sites.guard,0);
    water=new T.Mesh(new T.BoxGeometry(9,.08,6),new T.MeshStandardMaterial({color:0x237980,transparent:true,opacity:.67,roughness:.27,metalness:.25}));water.position.copy(pos(15,8,.13));stage.add(water);
    surge=new T.Mesh(new T.BoxGeometry(9,.045,.24),new T.MeshBasicMaterial({color:0xff7840,transparent:true,opacity:.83}));surge.visible=false;stage.add(surge);
    gate=make('Гермодверь главной машины',0,plan.sealZ,({box,pole})=>{
      box(iron,0,2,0,4,.35,.8);for(const x of [-1.93,1.93])pole(copper,x,.99,0,.23,2.2,.23);
      for(let j=-5;j<=5;j++)box(j%2?0x697b7d:iron,j*.333,1,0,.32,1.97,.24);
      box(amber,0,1.3,.16,.28,.32,.13);
    });
    make('Городской резонатор',...sites.core,({box,pole,bud,rod,cone,tri})=>{
      for(let j=0;j<48;j++){
        const a=j*2*PI/48,b=(j+1)*2*PI/48;
        const p=(r,h,t)=>[r*sin(t),h,r*cos(t)];
        for(const r of [2.2,2.85,3.45])rod(j%4?copper:amber,p(r,.15,a),p(r,.15,b),.046);
        if(j%6===0){pole(iron,...p(3.35,.72,a),.19,1.32,.19);bud(amber,...p(3.35,1.44,a),.18,.19,.18);rod(copper,p(3.35,1.2,a),p(1.09,2.7,a),.074)}
        tri(0x455b67,p(1.02,.42,a),p(1.02,.42,b),p(.81,3.62,a));
        tri(slate,p(.81,3.62,a),p(1.02,.42,b),p(.81,3.62,b));
      }
      pole(iron,0,.22,0,1.65,.44,1.65);pole(0x71a1a0,0,3.55,0,.96,.19,.96);cone(copper,0,4.09,0,1.2,.96,1.2);
    });
    coreLens=new T.Mesh(new T.OctahedronGeometry(.86,0),new T.MeshStandardMaterial({color:amber,emissive:amber,emissiveIntensity:.32,roughness:.36,metalness:.22,flatShading:true}));coreLens.position.copy(pos(0,38,4.65));stage.add(coreLens);
    cityscape()
    coreRing=new T.Mesh(new T.RingGeometry(.91,1,64),new T.MeshBasicMaterial({color:0xff7147,transparent:true,opacity:.83,side:T.DoubleSide}));coreRing.rotation.x=-PI/2;coreRing.visible=false;stage.add(coreRing);
    // Keep seven real lights, no per-station or per-enemy GPU lights. Each
    // is placed at the playable part of a hall, leaving the rock shoulders dark.
    for(const [x,z,c,p,h] of [[0,-2,0xffd49b,16],[-15,7,0x9ce3d6,19],[15,8,0x9cc8ff,19],[0,19,0xffd5a5,21],[-29,19,0xb6cffc,19],[29,19,0xffd3a0,19],[0,38,0xffd095,30,4.35]])lamp(x,z,c,p,h);
    stage.userData.hazeSources=lights.filter((_,i)=>[1,3,6].includes(i));
    if(typeof islandCharacter==='function'){
      operator=islandCharacter(art,'keeper');operator.name='Смотритель Северного маяка';operator.position.copy(pos(1.8,-.9));operator.scale.setScalar(1.02);stage.add(operator);
    }
    for(const [i,[x,z]] of [[-3,18],[3,18],[0,22],[-4,35],[4,35],[-4,41],[4,41],[-2,36],[2,36],[0,42]].entries()){
      const g=api.guard(),home=pos(x,z);g.root.position.copy(home);g.root.visible=false;
      const ring=new T.Mesh(new T.RingGeometry(.92,1,32),new T.MeshBasicMaterial({color:0xff6550,side:T.DoubleSide}));ring.rotation.x=-PI/2;ring.visible=false;
      if(i===9){
        g.root.scale.setScalar(1.48)
        mesh(g.root,'Начальник караула',({box,cone})=>{
          for(const d of [-1,1]){box(iron,d*.41,1.08,0,.39,.27,.54);cone(copper,d*.48,1.36,0,.12,.34,.12)}
          box(amber,0,.92,.35,.34,.32,.08,0,0,.79)
        })
      }
      stage.add(g.root,ring);Object.assign(g,{rook:true,beacon:true,tag:'beacon-'+i,id:i,home,p:g.root.position,hp:i===9?16:i>=3?4:5+i,ring,wind:0,timer:.5+.25*i,hit:0,radius:.62});units.push(g);
    }
  }
  const titles=['Встреча у северного маяка','01 · Архив смотрителя','02 · Восстановление сети','03 · Обратная волна','04 · Дозор короны','05 · Три улики','06 · Резонатор','07 · Последний сигнал','08 · Возвращение'];
  const directions=[
    'Покажи Черемше пластину у люка северного маяка.',
    'Найди смотрителя в архиве и узнай, как восстановить питание.',
    'Поверни сцепленные рукояти так, чтобы все три метки стали бирюзовыми.',
    'Дойди до восточного затвора. Замкни его, когда поплавок опустится.',
    'Подключи щит регистраторов. Победи дозор или укрой щит дымом.',
    'Найди три записи в подземных залах. Их можно читать в любом порядке.',
    'Доберись до резонатора, пройди охрану и отключи три отвода.',
    'Верни маяк на обычный контур у центральной линзы.',
    'Вернись к подъёмнику и поднимись к Черемше.'
  ];
  let guidanceKey='',guidanceLever;
  function suggestedLever(gears){
    const key=gears[0]+3*gears[1]+9*gears[2];
    if(key!==guidanceKey){guidanceKey=key;guidanceLever=plan.solution(gears)[0]}
    return guidanceLever;
  }
  const logs=[
    ['Промер Пасти','04:08 — девять метров под килем. 04:10 — первый толчок. Изолирующая заслонка подняла риф после перегрузки. Судовой курс был верен.'],
    ['Контур короны','Медные камертоны короны подключили к старой береговой системе. Каждый резонанс усиливал волнение. Король вызывал штормы, а аварийная защита поднимала риф.'],
    ['Ответ на сигнал','Смотритель повторял принятый с «Ласточки» сигнал бедствия. Жёлтая материя — видимые утечки энергии из повреждённого контура. Три коротких, три длинных — зов на помощь из-под маяка.']
  ];
  const journal=(id,title,text,type='event')=>globalThis.StoryJournal?.record({id:'beacon-'+id,title,text,type});
  const objective=(id,title,text)=>globalThis.StoryJournal?.task({id:'beacon-'+id,title,text});
  function note(text,seconds=6){const quoted=globalThis.FieldRadio?.quote(text,seconds);notice=quoted?'':text;until=clock+(quoted?0:seconds)}
  function persist(){castle.persist();api.save?.()}
  function advance(step,anchor,text){const s=state();globalThis.StoryJournal?.complete('beacon-step'+s.step);s.step=step;s.anchor=anchor;route=null;last=-2;api.checkpoint(pos(...anchor));objective('step'+step,titles[step],directions[step]);persist();if(text)note(text);}
  function showDialogue(title,lines,done){
    if(dialog)return;api.stop();dialog=document.createElement('dialog');dialog.id='beaconDialogue';
    const h=document.createElement('h2'),p=document.createElement('p'),b=document.createElement('button');h.textContent=title;b.textContent='Дальше';dialog.append(h,p,b);document.body.append(dialog);
    let i=0;const paint=()=>{p.textContent=lines[i];b.textContent=i===lines.length-1?'Продолжить':'Дальше'};paint();
    b.onclick=()=>{if(++i<lines.length)paint();else dialog.close()};dialog.oncancel=e=>e.preventDefault();
    dialog.onclose=()=>{dialog.remove();dialog=null;done?.()};dialog.showModal();b.focus();
  }
  function locked(){return !data()?.complete&&(data()?.step||0)<6}
  function free(x,z){return plan.isFloor(grid,x,z,locked())}
  function trace(a,b){const len=dist(a,b),steps=max(1,Math.ceil(len*5));
    for(let i=1;i<=steps;i++){const t=i/steps;if(!free(a.x-bx+(b.x-a.x)*t,a.z-baseZ+(b.z-a.z)*t))return (i-1)/steps;}return 1;
  }
  function collide(p){
    let x=p.x-bx,z=p.z-baseZ;
    // Project on the union of floor cells inset by the player's radius.
    const safe=(u,v)=>free(u,v)&&[[-.29,0],[.29,0],[0,-.29],[0,.29]].every(([dx,dz])=>free(u+dx,v+dz));
    if(safe(x,z))return;
    let best=Infinity,at;
    for(let u=Math.round(x)-2;u<=Math.round(x)+2;u++)for(let v=Math.round(z)-2;v<=Math.round(z)+2;v++){
      if(!free(u,v))continue;const X=max(u-.2,min(u+.2,x)),Z=max(v-.2,min(v+.2,z)),d=hypot(X-x,Z-z);
      if(d<best&&safe(X,Z)){best=d;at=[X,Z]}
    }
    if(!at)at=state().anchor||sites.entry;p.x=bx+at[0];p.z=baseZ+at[1];
  }
  function enter(restore=false,where){
    if(!enabled())return false;exterior();build();const s=state(),firstVisit=s.step===0;
    alarmTime=prevSweep=0;blade.visible=warning.visible=fall.visible=false;
    if(!inside)oldTop=api.fixed();inside=stage.visible=true;outside.visible=false;chart.hidden=true;route=null;last=-2;pending=null;api.change(true);
    if(s.step===0){globalThis.StoryJournal?.complete('beacon-step0');s.step=1;s.anchor=sites.entry.slice();journal('meet','Встреча у маяка','Черемша открыл люк по пластине из обсерватории. Источник сигнала найден под существующим маяком.');}
    let p=pos(...(!s.complete&&s.anchor&&free(...s.anchor)?s.anchor:sites.entry));
    if(restore&&where&&free(where.x-bx,where.z-baseZ))p.set(where.x,baseY,where.z);
    api.travel(p,true);api.checkpoint(p);updateObjects(s);if(!s.complete)objective('step'+s.step,titles[s.step],directions[s.step]);persist();
    if(!restore&&!s.complete&&firstVisit&&api.film){
      ui.hidden=true
      api.film('ГОРОД ПОД МАЯКОМ',[[.5,'Черемша · Под нами целый город. Смотри, окна загораются одно за другим.'],[3.5,'Смотритель · Не подходите к свету. Корона снова тянет воду из бухты!']],(cam,t,ease)=>{
        const u=ease(0,6.6)
        cam.position.copy(pos(-13+15*u,23-32*u,8-4*u))
        cam.lookAt(pos(0,38-38*u,3-u));machinery(s,t)
      },()=>{ui.hidden=false})
    }else if(!restore&&!s.complete)note(firstVisit?'Черемша · Ищи смотрителя. Я останусь у люка, здесь ещё ловит рация.':'Черемша · '+directions[s.step]);
    return true;
  }
  function close(){inside=stage.visible=false;ui.hidden=true;chart.hidden=true;pending=null;api.change(false)}
  function exit(finish=false){const s=state();
    if(finish&&!s.complete){s.complete=true;s.step=8;s.rewarded??=false;
      globalThis.StoryJournal?.complete('beacon-step8');journal('finished','История завершена','Корона больше не соединена с аварийным контуром. Маяк восстановлен, опасный аварийный сигнал прекращён. Черемша ждёт на поверхности.');
      castle.persist();if(!s.rewarded){s.rewarded=true;castle.persist();for(let i=0;i<12;i++)api.coin();api.heal();api.supply?.({tea:1,ammo:15});}
    }
    close()
    const bank=mouth.clone().add(new T.Vector3(0,0,1.4))
    bank.y=api.floor(bank.x,bank.z)
    api.travel(bank,oldTop);api.checkpoint(bank);persist()
    if(!finish)return
    if(api.curtain){
      outside.visible=true
      if(friend)friend.visible=true
      api.curtain(mouth,()=>{persist();api.stop()})
      return
    }
    const farewell=()=>showDialogue('КОРДА · ПОСЛЕДНИЙ СВЕТ',[
      'Черемша · Ракушки подтвердили сигнал маяка. Порт открывает фарватер.',
      'Кнопик · А что с грузом? Из аптеки выходили на связь?',
      'Черемша · Да. Лекарства уже развозят по острову. Доктор просила зайти, когда вернёшься.',
      'ИСТОРИЯ ЗАВЕРШЕНА · Награда: 12 дублонов, припасы и полное здоровье. Можно продолжать свободное исследование Корды.'
    ],()=>{persist()});
    if(!api.film)return farewell()
    api.film('КОРДА  ·  СВОБОДНЫЙ ФАРВАТЕР',[
      [.36,'Черемша · Видишь огни за мысом? Первое судно уже прошло над рифом.'],
      [3.51,'Кнопик · «Ласточка» вызывает порт. Ракушки, встречайте!']
    ],(cam,t,ease)=>{
      const u=ease(0,6.6),a=.22+u*1.15,r=8+u*24
      cam.position.set(bx+r*sin(a),mouth.y+3+u*15,bz+8+r*cos(a))
      cam.lookAt(bx,mouth.y+1+u*7,bz+10-12*u)
    },farewell)
  }
  function updateObjects(s){
    if(!built)return;
    machinery(s,clock)
    const colors=[teal,amber,0xed7763];for(const [i,g] of gears.entries()){
      g.knob.rotation.y=s.gears[i]*2*PI/3;g.indicator.material.color.setHex(colors[s.gears[i]]);
    }
    for(const [i,g] of recordModels.entries())g.indicator.material.color.setHex(s.records&1<<i?teal:amber);
    for(const [i,g] of pylons.entries()){
      g.knob.rotation.y=s.pylons&1<<i?PI/2:0;g.indicator.material.color.setHex(s.pylons&1<<i?teal:0xf27e40);
    }
    gate.visible=locked();const coreColor=s.step>=8||s.complete?teal:amber;coreLens.material.color.setHex(coreColor);coreLens.material.emissive.setHex(coreColor);coreLens.rotation.y=clock*.53;
    if(lights.length)lights.at(-1).color.setHex(s.step>=8||s.complete?0x9ee5d5:0xffd095);
    for(const g of units){if(g.id<3?s.dead&1<<g.id:s.siege&1<<(g.id-3)){g.hp=0;g.root.visible=false;g.ring.visible=false}}
    operator?.pose?.(clock,0);if(operator)operator.rotation.y=hero?Math.atan2(hero.x-operator.position.x,hero.z-operator.position.z):0;
  }
  function offered(text,fn){pending=fn;act.hidden=false;act.textContent=text}
  function action(){if(!pending||api.paused()||dialog||!chart.hidden)return;const fn=pending;pending=null;act.hidden=true;fn()}
  act.onclick=action;
  function hintText(){const s=state();if(s.step===2){const next=suggestedLever(s.gears);return next===undefined?'Сеть уже восстановлена.':'Следующая полезная рукоять: '+(next+1)+'. Бирюзовый — верно.'}if(s.step===3)return 'Дождись нижней отметки поплавка; используй прыжок или перекат, когда приближается оранжевая дуга.';if(s.step===4)return 'Дым у щита позволяет открыть его, даже если дозор не побеждён.';if(s.step===5)return 'Пункты записи можно посетить в любом порядке.';if(s.step===6)return 'После каждой волны караула отключай один из трёх отводов. Уходи перекатом или прыгай через бегущую волну.';return 'Следуй к жёлтой отметке на карте.'}
  hint.onclick=()=>{api.stop();note(hintText(),7)};
  const isolated=s=>[1,2,4].filter(bit=>s.pylons&bit).length
  function combat(dt,s){
    dt*=(typeof Campaign==='undefined'?1:Campaign.sahurPace??1)
    for(const g of units){
      const live=(g.id<3?s.step===4:s.step===6&&g.id<[5,7,10][isolated(s)])&&!api.peace()&&g.hp>0;g.root.visible=live;g.ring.visible=false;if(!live||g.gearStun){g.wind=0;g.p.y=baseY;continue}
      if(api.cover?.(g.p,hero)){g.wind=0;g.p.y=baseY;continue}
      const captain=g.id===9,charged=captain&&g.hp<=8
      const reach=captain?(charged?3.15:2.75):1.6,windup=captain?(charged?.52:.64):.31
      const d=dist(g.p,hero),v=hero.clone().sub(g.p);v.y=0;v.normalize();if(d>.18)g.root.rotation.y=Math.atan2(v.x,v.z);
      g.timer-=dt;g.hit=max(0,g.hit-dt);let swing=0,walk=0;
      if(g.wind){g.wind=max(0,g.wind-dt);g.ring.visible=true;g.ring.position.copy(g.aim);g.ring.position.y+=.09;g.ring.scale.setScalar(reach);swing=1-g.wind/windup;
        if(captain&&g.wind<.28&&trace(g.p,g.aim)>.98){
          const u=1-g.wind/.28
          g.p.copy(g.launch).lerp(g.aim,u*u*(3-2*u));collide(g.p)
          g.root.position.y=baseY+1.4*sin(u*PI)
        }
        if(g.wind===0){
          if(captain)api.play('boom',g.p,.56,.71)
          if(dist(g.aim,hero)<reach&&!api.dodge()&&trace(g.aim,hero)>.98)api.hurt();api.play('choppy',g.p,.47);g.timer=.46;}
      }else if(d<23&&trace(g.p,hero)>.98){
        const order=captain?null:squadOrder(g,units,hero,d,reach,dt)
        const reposition=order&&(order.pace===0||order.x||order.z)
        if(d<(captain?7:reach)&&g.timer<=0&&(!order||order.attack)){
          g.wind=windup;if(captain)g.launch=g.p.clone()
          g.aim=hero.clone();g.aim.y=baseY;fighting=clock+4;api.music()
        }else if(reposition?order.pace>0:d>1.18){
          if(reposition)v.set(order.x,0,order.z).normalize()
          g.p.addScaledVector(v,dt*(reposition?order.pace:1)*(g.hit?1.6:captain?4.7:4.1))
          collide(g.p);walk=1
        }
      }
      if(!(captain&&g.wind>0&&g.wind<.28))g.p.y=baseY;g.pose(clock*9,walk,1.55*sin(swing*PI),false);
    }
  }
  function struck(g){if(!g?.beacon)return false;if(!g.hp){const s=state();if(g.id<3)s.dead|=1<<g.id;else s.siege|=1<<(g.id-3);persist()}return true}
  function hazards(dt,s){
    const phase=isolated(s),inArena=dist(hero,pos(...sites.core))<9.5
    // A rotating low beam and a delayed impact have distinct dodge windows.
    blade.visible=s.step===6&&phase>0&&inArena&&!api.peace()
    if(blade.visible){
      spin+=dt*(phase===1?.83:1.12)
      blade.rotation.y=spin
      const x=hero.x-bx,z=hero.z-baseZ-38
      const side=x*cos(spin)-z*sin(spin)
      if(prevSweep*side<0&&hypot(x,z)>1.3&&hypot(x,z)<9&&!api.dodge())api.hurt()
      prevSweep=side
    }else prevSweep=0
    const collapse=!s.complete&&!api.peace()&&(s.step===8||s.step===6&&phase===2&&inArena)
    warning.visible=fall.visible=false
    if(collapse){
      if(alarmTime<=0){
        alarmTime=s.step===8?2.45:3.85;impact=false
        warning.position.copy(hero);warning.position.y=baseY+.075
        api.play('choppy',hero,.38,.55)
      }
      const age=(s.step===8?2.45:3.85)-alarmTime
      alarmTime-=dt
      warning.visible=age<1.46
      warning.material.color.setHex(age<1?0xffac37:0xff3227)
      fall.visible=age>.82&&age<1.95
      fall.position.copy(warning.position);fall.position.y+=max(0,5-12*(age-.82)**2)
      fall.scale.setScalar(min(1,max(.01,(1.95-age)*2)))
      if(!impact&&age>=1.46){
        impact=true;api.play('boom',warning.position,.6,.81)
        if(dist(hero,warning.position)<2&&!api.dodge())api.hurt()
      }
    }else alarmTime=0
    surge.visible=s.step===3;coreRing.visible=s.step===6&&inArena&&!s.complete&&!api.peace();
    if(s.step===3){
      pulse+=dt;const low=.5+.5*sin(pulse*1.16),z=5+(pulse%3.8)*1.6;
      water.position.y=baseY+.065+low*.14;water.material.opacity=.32+low*.45;
      surge.position.copy(pos(15,z,.075));if(z<previousPulse)pulseHit=false;previousPulse=z;
      const u=hero.x-bx,v=hero.z-baseZ;if(!pulseHit&&!api.peace()&&abs(u-15)<4.4&&abs(v-z)<.49){pulseHit=true;if(!api.dodge())api.hurt()}
    }
    if(s.step===6&&inArena){
      wave+=dt;const r=(wave%4.6)*(2.1+.48*isolated(s));coreRing.position.copy(pos(...sites.core,.085));coreRing.scale.setScalar(max(.01,r));
      if(r<previousWave)waveHit=false;previousWave=r;const d=dist(hero,pos(...sites.core));
      if(!waveHit&&!api.peace()&&d>1&&abs(d-r)<.49){waveHit=true;if(!api.dodge())api.hurt()}
    }
  }
  function tick(p,dt,walking){
    hero=p;dt=min(.08,max(0,dt||0));clock+=dt;
    if(!enabled()||!walking){outside.visible=false;if(inside)close();ui.hidden=true;return false}
    const s=state();exterior();outside.visible=!inside&&dist(p,mouth)<65;
    if(!inside){
      if(friend){friend.visible=outside.visible;friend.rotation.y=Math.atan2(p.x-mouth.x-2.8,p.z-mouth.z-.7);}
      const near=dist(p,mouth)<7.2&&abs(p.y-mouth.y)<4;ui.hidden=!near;act.hidden=true;hint.hidden=true;pending=null;
      if(!near)return false;if(api.paused()||dialog)return true;
      label.textContent=s.complete?'Северный маяк · Свет вернулся':titles[0];task.textContent=s.complete?'Город открыт для свободного исследования.':'Черемша ждёт на старом служебном люке.';
      if(dist(p,mouth)<3.05){
        if(s.step===0)offered('Показать пластину Черемше',()=>showDialogue('СЕВЕРНЫЙ МАЯК',[
          'Черемша · Координаты совпали. Под башней служебный лифт. Смотрителя ищи у архива.',
          'Кнопик · На записи из Пасти тот же гул. Проверю, что там под башней.',
          'Черемша · Открою люк. Спускайся первым, проверим связь внизу.'
        ],()=>enter()));else offered(s.complete?'Спуститься в тихий город':'Вернуться к подземному городу',()=>enter());
      }
      return true;
    }
    ui.hidden=false;if(api.paused()||dialog||!chart.hidden)return true;pending=null;act.hidden=true;hint.hidden=!!s.complete;
    updateObjects(s);combat(dt,s);hazards(dt,s);
    const k=cell(p);if(last!==k||routeLocked!==locked()){last=k;routeLocked=locked();route=plan.path(grid,k,routeLocked)}
    const near=(q,r=2.15)=>dist(p,pos(...q))<r;
    const options=(xs,mask)=>xs.map((q,i)=>({q,i})).filter(({i})=>!(mask&1<<i)).sort((a,b)=>dist(p,pos(...a.q))-dist(p,pos(...b.q)));
    label.textContent=s.complete?'Город под маяком · история завершена':titles[s.step];let text='';let target=sites.entry;
    if(s.complete){text='Свободное исследование. Подъёмник ведёт к маяку.';if(near(sites.entry))offered('Вернуться на Корду',()=>exit());}
    else if(s.step===1){target=sites.archive;text='Найди смотрителя и отключи аварийное питание сети.';if(near(target))offered('Поговорить со смотрителем',()=>showDialogue('АРХИВ',[
      'Смотритель · Это я ответил на ваш вызов. После толчка пришлось перекрыть нижний контур. С тех пор мы здесь одни.',
      'Смотритель · Корону подключили к машине прилива. Короля уже нет, а защита всё ещё сбрасывает перегрузку в риф.',
      'Кнопик · Сначала восстановлю связь с регистраторами. Потом отключу резонатор.'
    ],()=>{journal('keeper','Архив смотрителя','Старая сеть маяка и машина прилива сохранили аварийный контур после поражения короля. Ответ на сигнал передал живой смотритель.','clue');advance(2,sites.archive,'Смотритель · Три сцепленные рукояти. Восстанови бирюзовые метки на каждой.')}));}
    else if(s.step===2){
      const order=sites.switches.map((q,i)=>({q,i})).sort((a,b)=>dist(p,pos(...a.q))-dist(p,pos(...b.q)));target=sites.switches[suggestedLever(s.gears)]||order[0].q;
      text='Соедини сеть · '+s.gears.map(v=>['◆','▲','●'][v]).join('  ')+' · повернёшь рукоять — соседняя идёт обратно.';
      const a=order[0];if(near(a.q))offered('Повернуть рукоять '+(a.i+1),()=>{s.gears=plan.rotate(s.gears,a.i);api.play('signal',p,.5,1+.12*a.i);if(s.gears.every(v=>v===0))advance(3,a.q,'Смотритель · Есть питание. Восточный затвор открывается только в отлив.');else persist();});
    }else if(s.step===3){target=sites.sluice;const low=.5+.5*sin(pulse*1.16);text=low<.38?'Поплавок внизу · замкни затвор':'Пересечь канал · дождаться отлива ('+Math.round(low*100)+'%)';if(near(target)&&low<.38)offered('Замкнуть затвор в отлив',()=>{journal('sluice','Обратная волна','Подмаячная насосная защищает древние шлюзы от обратной волны.');advance(4,sites.sluice,'Черемша · Путь открыт. У щита остался дозор сахуров. Дым сработает, если подойдёшь к самому щиту.');});}
    else if(s.step===4){target=sites.guard;const live=units.filter(g=>g.id<3&&g.hp),concealed=!!api.cover?.(p,p);text=api.peace()||!live.length?'Щит свободен · подключи регистраторы':'Дозор · '+live.length+' · победи его или укрой щит дымом';if(near(target)&&(!live.length||concealed||api.peace()))offered('Подключить регистраторы',()=>{for(const g of units)g.root.visible=g.ring.visible=false;advance(5,sites.guard,'Смотритель · Записи из трёх комнат. Прочти их в любом порядке.');});}
    else if(s.step===5){const left=options(sites.records,s.records),a=left[0];target=a?.q||sites.guard;text='Собери доказательства · '+[0,1,2].filter(i=>s.records&1<<i).length+'/3';if(a&&near(a.q))offered('Исследовать '+logs[a.i][0].toLowerCase(),()=>{
      s.records|=1<<a.i;journal('record'+a.i,logs[a.i][0],logs[a.i][1],'clue');api.play('signal',p,.6,1.12);note('Кнопик · '+logs[a.i][1],9);
      if(s.records===7){advance(6,a.q,'Смотритель · Теперь ясно, что произошло. Главная дверь открыта. Изолируй три питающих отвода, не подходи к бегущему кольцу.')
        api.supply?.({ammo:21,tea:1})
        if(api.film){
          gate.visible=false;globalThis.FieldRadio?.hide();ui.hidden=true
          api.film('СЕРДЦЕ МАЯКА',[[.5,'Смотритель · Мы опоздали. Корона уже наводит луч на «Ласточку».'],[3.6,'Кнопик · Прикройте порт. Я отключу все три отвода.']],(cam,t,ease)=>{
            const u=ease(0,6.6)
            cam.position.copy(pos(5*sin(t*.71),27+9*u,4+2*u))
            cam.lookAt(pos(0,38,2+2*u));machinery(s,t)
          },()=>{ui.hidden=false})
        }
      }else persist();
    });}
    else if(s.step===6){
      const guards=units.filter(g=>g.id>=3&&g.hp&&g.root.visible)
      const a=options(sites.pylons,s.pylons)[0]
      target=a?.q||sites.core
      const phase=isolated(s)
      text='Резонатор · '+phase+'/3 · перепрыгни кольцо'
      if(guards.length){
        text=(phase===2?'Последний караул':'Защита резонатора')+' · осталось '+guards.length
        if(near(sites.core,10)){
          const enemy=guards[0].p
          target=[enemy.x-bx,enemy.z-baseZ]
        }
      }else text='Отключи отвод · '+phase+'/3'
      if(phase===1)text+=' · перепрыгни луч'
      if(phase===2)text+=guards.some(g=>g.id===9)?' · командир '+units[9].hp+' ОЗ · уклонись':' · уйди из круга'
      if(!guards.length&&a&&near(a.q))offered('Отсоединить отвод '+(a.i+1),()=>{
        s.pylons|=1<<a.i;api.play('signal',p,.75,.73)
        if(s.pylons===7){
          coreRing.visible=false
          advance(7,a.q,'Кнопик · Все отводы отключены. Остался безопасный перевод на обычный свет.')
        }else{
          api.supply?.({ammo:9});s.anchor=a.q.slice();api.checkpoint(pos(...a.q));persist()
          note(phase?'Черемша · Начальник караула у линзы! Уходи из широкого круга.':'Смотритель · Разряд ускоряется! Ещё один отряд у северных опор.',3)
        }
      })
    }
    else if(s.step===7){target=sites.core;text='Перевести маяк на обычный, независимый контур';if(near(target,2.65))offered('Восстановить маяк',()=>{
      journal('answer','Причина шторма','Король использовал резонаторы короны, чтобы усилить шторм, пытаясь вернуть сына. Машину прилива перегрузило: её защитный механизм поднял риф. Повреждённая сеть выпускала жёлтую энергию. Смотритель повторил SOS «Ласточки». Опасный контур изолирован.','clue');
      const restored='Черемша · Вижу огонь с причала. Сигнал ровный. Поднимайся к люку.';
      advance(8,sites.core,restored);updateObjects(s);
      if(api.film){
        blade.visible=fall.visible=warning.visible=false
        // The film has authored subtitles; only resume radio once the camera returns.
        globalThis.FieldRadio?.hide();notice='';until=clock;
        api.film('ПОСЛЕДНИЙ СВЕТ',[[.58,'Кнопик · Стрелка на нуле. Как у вас наверху?'],[3.33,'Смотритель · Линза вращается. Вибрации больше нет.']],(cam,t,ease)=>{const a=-.8+1.6*ease(0,6.6),r=8+4*ease(0,6.6);cam.position.copy(pos(r*sin(a),38+r*cos(a),9));cam.lookAt(pos(0,38,1.9));machinery(s,t);coreLens.rotation.y=t*.45;halo.scale.setScalar(1+ease(2,5)*1.35);},()=>note(restored));
      }
    });}
    else if(s.step===8){target=sites.entry;text=api.peace()?'Вернись к подъёмнику':'Обвал! Беги к лифту · уходи из круга';if(near(target))offered('Подняться к Черемше',()=>exit(true));}
    if(!pending&&s.step!==8&&!s.complete&&near(sites.entry))offered('На поверхность · сохранить путь',()=>exit());
    goal=pos(...target);task.textContent=(clock<until?notice:text)+' · '+Math.round(dist(p,goal))+' м';
    return true;
  }
  function signal(){const pts=[],target=goal||pos(...sites.entry);let k=cell(target);
    while(k>=0&&route?.[k]>=0&&route[k]!==k&&pts.length<250){pts.push(pos(...plan.point(k)));k=route[k]}
    pts.reverse();return {target,hints:[target,pos(...sites.entry)],heading:pts.find(p=>dist(p,hero)>2.25)||target,route:pts,enemies:units.filter(g=>g.hp&&g.root.visible).map(g=>g.p)};
  }
  function map(){if(!inside)return;chart.hidden=!chart.hidden;api.stop();if(chart.hidden)return;
    const c=chart.getContext('2d');c.fillStyle='#141329';c.fillRect(0,0,388,388);c.fillStyle='#6b777d';for(let k=0;k<grid.length;k++)if(grid[k]&&(!locked()||plan.point(k)[1]<plan.sealZ))c.fillRect(k%plan.n*4,Math.floor(k/plan.n)*4,4,4);
    const mark=(p,col,size)=>{const x=p.x-bx+48,z=p.z-baseZ+48;c.fillStyle=col;c.fillRect(x*4-size*.5,z*4-size*.5,size,size)};
    mark(pos(...sites.entry),'#75e7dc',6);mark(goal||pos(...sites.entry),'#ffce54',9);mark(hero,'#fff4cd',6);
    c.font='13px Tiny,monospace';c.fillStyle='#fff4cd';c.fillText('ГОРОД ПОД МАЯКОМ',12,18);c.fillText('Вход: бирюзовый · цель: жёлтый',12,375);
  }
  chart.onclick=map;
  function keys(e){if(ui.hidden||dialog||api.paused()||e.repeat)return false;if(inside&&(e.code==='KeyM'||!chart.hidden&&e.code==='Escape')){map();return true}if(e.code==='KeyE'&&pending){action();return true}return false}
  function revive(){const s=state();for(const g of units){g.p.copy(g.home);g.tactic=null;g.wind=0;g.timer=1.3}wave=pulse=alarmTime=prevSweep=0;pulseHit=waveHit=false;api.travel(pos(...(s.anchor&&free(...s.anchor)?s.anchor:sites.entry)),true);note('Ты вернулся к безопасной точке. Прогресс сохранён.');}
  return {stage,floor,trace,collide,signal,map,keys,enter,exit,close,tick,struck,revive,get inside(){return inside},get frozen(){return !!dialog||!chart.hidden},get fighting(){return clock<fighting},get targets(){return units.filter(g=>g.hp&&g.root.visible)},get destination(){return enabled()&&!data()?.complete?mouth:null},get followup(){return enabled()&&!data()?.complete?'Финал · Город под маяком':null},get roomId(){return 'beacon'+(data()?.step||1)},get name(){return 'Город под маяком'},get roof(){return roof},get geometryFloor(){return baseY}};
}
