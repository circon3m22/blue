// One nearby encounter at a time; all pickups are authored native primitives.
// Stable cell/event IDs prevent revisiting or reloading a location from farming
// the same reward. Never writes the mission, heightfield or collision arrays.
globalThis.WorldEvents=(()=>{
  const kinds=[
    {id:'courier',label:'Заблудившийся посыльный',hint:'Посыльный зовёт с тропы',end:'Посыльный · Спасибо, теперь знаю, куда идти.',loot:{berry:2},coins:2},
    {id:'washed',label:'Выброшенная морем почта',hint:'У берега что-то поблёскивает',end:'В промокшем почтовом ящике сохранились припасы.',loot:{ammo:8},coins:1},
    {id:'satchel',label:'Потерянная сумка травника',hint:'На земле виднеется маленькая сумка',end:'Травник оставил узелок со съедобными ягодами.',loot:{berry:3,hemp:1},coins:1},
    {id:'cart',label:'Сломанная тележка снабжения',hint:'На обочине лежит разбитая тележка',end:'В уцелевшем ящике нашлись крепкие припасы.',loot:{ammo:12},coins:1},
    {id:'survey',label:'Тайник картографа',hint:'Камни сложены кем-то в необычный знак',end:'Среди камней сохранилась записка картографа.',loot:{hemp:2},coins:2}
  ];
  const labels=Object.fromEntries(kinds.map(q=>['event-type:'+q.id,q.label]));
  function hash(x,z){return (Math.imul(x^1618,73856093)^Math.imul(z^421,19349663))>>>0}
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function choose(p,ground,free,seen){
    const ox=Math.floor(p.x/28),oz=Math.floor(p.z/28),poss=[];
    for(let i=ox-1;i<=ox+1;i++)for(let j=oz-1;j<=oz+1;j++){
      const id='field:'+i+':'+j;if(seen(id))continue;
      let seed=hash(i,j);const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const base=rnd();
      for(let k=0;k<8;k++){
        const x=(i+.09+.82*rnd())*28,z=(j+.09+.82*rnd())*28,d=dist(p,{x,z});
        if(d<9||d>19)continue;
        const g=ground(x,z);
        if(!g||!Number.isFinite(g.floor)||g.floor<.72||g.floor>104||g.waterDepth>.1||g.id==='board'||Math.abs(g.floor-p.y)>7)continue;
        let y=p.y,valid=true;
        const n=Math.ceil(d/1.6);
        for(let l=1;l<=n;l++){
          const a=p.x+(x-p.x)*l/n,b=p.z+(z-p.z)*l/n,q=ground(a,b);
          if(!q||!Number.isFinite(q.floor)||q.waterDepth>.25||Math.abs(q.floor-y)>.96||!free(a,b,l===n?1:.32)){valid=false;break}
          y=q.floor;
        }
        if(!valid)continue;
        // Coastal washup and alpine survey markers are geographically
        // meaningful; common encounters fill the inland forest/grassland.
        const kind=g.floor<3.8?kinds[base<.65?1:2]:g.floor>41?kinds[base<.61?4:3]:kinds[[0,2,3,4][Math.floor(base*4)]];
        poss.push({id,x,z,y:g.floor,kind,seed:hash(i,j),rank:Math.abs(d-13)+rnd()});
      }
    }
    poss.sort((a,b)=>a.rank-b.rank);return poss[0]??null;
  }
  function model(art,q){
    const oak=0x9b6849,dark=0x4c3738,brass=0xc89b51,paper=0xddc995,ink=0x34807c,rope=0xb99460;
    return art(({box,pole,bud,cone,rod})=>{
      const crate=(x,y,z,s=1)=>{box(oak,x,y+.34*s,z,.77*s,.68*s,.58*s);for(const t of [-1,1])box(dark,x+t*.25*s,y+.35*s,z,.1*s,.72*s,.62*s);box(brass,x,y+.41*s,z+.31*s,.15*s,.14*s,.035*s)};
      if(q.kind.id==='courier'){
        for(const t of [-1,1]){
          box(dark,t*.13,.13,.06,.2,.24,.31);pole(0x687263,t*.13,.34,0,.13,.27,.12);
          bud(ink,t*.24,.62,0,.12,.23,.12,0,0,t*.32);bud(0xdfb287,t*.3,.47,.02,.1,.115,.1);
        }
        bud(ink,0,.56,0,.29,.32,.22);box(dark,0,.48,.18,.43,.075,.09);
        bud(0xe9bd94,0,.95,0,.27,.27,.24);bud(0xf1dfc6,0,.79,.15,.22,.21,.17);
        for(const t of [-1,1])bud(dark,t*.105,1.015,.216,.038,.045,.02);
        bud(0xd99f75,0,.89,.24,.075,.078,.065);cone(0xa05538,0,1.34,0,.32,.63,.31,.14);
        box(oak,.27,.47,-.17,.23,.37,.31,0,0,.14);box(paper,.27,.58,-.34,.19,.16,.03);
      }else if(q.kind.id==='washed'){
        crate(0,.01,0,1.14);box(paper,-.17,.8,.025,.27,.05,.22,0,-.39,.14);
        box(0x9c7e55,.32,.15,.39,.39,.07,.87,.13,.67,-.11);
        for(let i=0;i<5;i++){const a=i*1.25;rod(rope,[.58+.18*Math.cos(a),.045,.23+.18*Math.sin(a)],[.58+.18*Math.cos(a+1.25),.045,.23+.18*Math.sin(a+1.25)],.042)}
      }else if(q.kind.id==='satchel'){
        bud(0x87674e,0,.27,0,.44,.28,.29);box(dark,0,.39,.21,.52,.11,.08);box(brass,.035,.42,.27,.1,.11,.035);
        for(let i=0;i<6;i++)rod(rope,[.33*Math.sin(i*Math.PI/6),.33+.25*Math.cos(i*Math.PI/12),-.09],[.33*Math.sin((i+1)*Math.PI/6),.33+.25*Math.cos((i+1)*Math.PI/12),-.09],.037);
        for(let i=0;i<4;i++){bud(0x913841,.29+i*.11,.07,.12+i*.07,.062,.059,.059);rod(0x527b48,[.23,.035,.02],[.3+i*.12,.063,.17+i*.07],.012)}
      }else if(q.kind.id==='cart'){
        box(oak,0,.33,0,1.06,.15,1.3,0,.29,.16);for(const t of [-1,1]){box(dark,t*.51,.42,0,.11,.19,1.25,0,.28,.16);pole(dark,t*.62,.22,0,.62,.079,.62,Math.PI/2,0,Math.PI/2)}
        rod(oak,[-.42,.22,.54],[-.81,.06,1.04],.085);rod(oak,[.41,.4,.54],[.56,.2,1.19],.085);crate(.52,.01,-.63,.65);
      }else{
        for(let i=0;i<5;i++)bud([0x77786a,0x939581,0x656e61][i%3],.09*Math.sin(i*2),.12+i*.16,.07*Math.cos(i*2),.35-i*.045,.17,.28-i*.03,0,i*.7,.19);
        box(paper,.22,.19,.17,.41,.045,.26,0,.64,-.16);box(0xb78a58,.19,.22,.19,.18,.022,.035,0,.64);
        pole(oak,-.38,.29,-.16,.058,.51,.058,.1,.3);box(0xb44e45,-.27,.49,-.16,.24,.16,.035,0,.2,.21);
      }
    },q.kind.label)
  }
  function create(T,scene,art,ground,free,api){
    const root=new T.Group();scene.add(root);root.visible=false;
    let active=null,visual=null,clock=0,age=0,next=35,sequence=0,previous=null,travel=0;
    function close(){
      if(visual){visual.removeFromParent();visual.geometry?.dispose?.()}visual=null;active=null;root.visible=false;age=0;
      next=42+(++sequence*19)%45;clock=0;travel=0;
    }
    function update(p,dt,eligible){
      if(!p||!eligible){root.visible=false;previous=null;return}
      const step=Math.max(0,Math.min(.08,dt));clock+=step;
      if(previous)travel+=Math.min(1,dist(previous,p));
      previous={x:p.x,z:p.z};
      if(active){
        age+=step;root.visible=true;
        if(dist(active,p)>46||age>120){close();return}
        if(active.kind.id==='courier'){root.rotation.y=Math.atan2(p.x-active.x,p.z-active.z);visual.rotation.z=.045*Math.sin(age*3);visual.position.y=.024*Math.sin(age*4)}
        if(dist(active,p)<1.50&&Math.abs(active.y-p.y)<.8){
          const q=active;close();
          if(api.claim(q.id,q.kind)){api.reward(q.kind);api.notify(q.kind.end)}
        }
        return;
      }
      if(clock<next||travel<12)return;
      const q=choose(p,ground,free,api.seen);
      if(!q){next=clock+7;return}
      active=q;visual=model(art,q);root.add(visual);root.position.set(q.x,q.y,q.z);
      root.rotation.y=(q.seed%360)*Math.PI/180;root.visible=true;age=0;api.notify(q.kind.hint);
    }
    function hints(out,p){if(active&&root.visible&&dist(active,p)<34)out.push(root.position)}
    return {root,update,hints,get active(){return active}};
  }
  return {create,choose,model,kinds,labels};
})();
