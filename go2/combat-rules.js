// Shared game-space combat and simulation, independent of graphics quality.
const CombatRules=(()=>{
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  // Retain the fraction of a 60Hz tick. Catch up bounded hitches; background
  // suspension is excluded by the caller rather than simulating minutes at once.
  function clock(hz=60,maxCatchup=.25){
    const step=1/hz;let debt=0;
    return {step,reset(){debt=0},plan(elapsed){
      const dt=Math.max(0,Number.isFinite(elapsed)?elapsed:0),accepted=Math.min(dt,maxCatchup);
      debt+=accepted;
      const steps=Math.floor((debt+1e-10)/step);debt=Math.max(0,debt-steps*step);
      return {steps,step,dropped:dt-accepted,remainder:debt};
    }};
  }
  // An automatic weapon retains the fractional tick after its fire timer
  // crosses zero. Idle/reloading never banks a burst of overdue shots.
  const decay=(value,dt,idle=false)=>Math.max(idle?0:-dt,value-dt);
  const nextCooldown=(value,interval)=>Math.max(0,interval+Math.min(0,value));
  const special=g=>g.wild||g.worm||g.rook||g.air||g.rabbit||g.crab;
  const scale=g=>clamp(Math.abs(g.root?.scale?.y??1),.6,3);
  function radius(g){return special(g)?g.wild||g.worm||g.rook?(g.radius??.65):g.air?.57:g.rabbit?.31:.42:.55*scale(g)}
  function center(g){
    const v=g.p.clone();
    v.y+=g.kind==='barrel'?.53:g.wild||g.sahur?0:g.worm?(g.centerOffset??.48):g.air?.06:g.rabbit?.25:g.crab?.26:scale(g);
    return v;
  }
  // Real humanoids are about 1.65 metres tall before scale. Use a union of
  // spheres along the upright rig (legs, torso, head). Imported mounted guards
  // already keep p at torso height. Existing wildlife volumes stay unchanged.
  function volumes(g){
    if(special(g))return [{p:center(g),r:radius(g)}];
    const s=scale(g),base=g.p.clone();if(g.sahur)base.y-=1;
    return [[.34,.37],[.79,.46],[1.28,.45]].map(([h,r])=>{
      const p=base.clone();p.y+=h*s;return {p,r:r*s};
    });
  }
  function hitDistance(g,origin,dir){
    let nearest=Infinity;
    for(const {p,r} of volumes(g)){
      const off=p.sub(origin),along=off.dot(dir),norm=off.lengthSq(),chord=r*r-norm+along*along;
      if(chord<0||along<0&&norm>r*r)continue;
      nearest=Math.min(nearest,Math.max(0,along-Math.sqrt(chord)));
    }
    return nearest;
  }
  function meleePoint(g,from){
    if(special(g))return center(g);
    const p=g.p.clone(),s=scale(g);if(g.sahur)p.y-=1;
    p.y=clamp(from.y,p.y+.25*s,p.y+1.5*s);return p;
  }
  function meleeTargets(actors,from,dir,range,cone,trace){
    const hits=[];
    for(const actor of actors){
      const p=meleePoint(actor,from),offset=p.clone().sub(from),distance=offset.length();
      if(distance>range||trace(from,p,actor)<1)continue;
      offset.y=0;const bearing=offset.lengthSq()?offset.normalize().dot(dir):1;
      if(bearing<cone)continue;hits.push({actor,distance,bearing,p});
    }
    hits.sort((a,b)=>a.distance-b.distance||b.bearing-a.bearing);return hits;
  }
  // Elite and final boss stagger preserves the usefulness of a fictional
  // item without permitting a permanent chain-stun. Immune time is measured
  // by the same simulation clock, never wall time while menus are open.
  function stunKind(g){return g.king||g.role==='K'?'boss':g.big||'JCWG'.includes(g.role||'~')||g.role==='captain'||g.role==='chief'?'elite':'normal'}
  function stunRules(g){const kind=stunKind(g);return kind==='boss'?{duration:1.35,resist:8}:kind==='elite'?{duration:2.5,resist:5}:{duration:10,resist:0}}
  // The camp observer supplies absolute eye-height ray endpoints. Check
  // relief separately from walls without adding another eye-height offset.
  function terrainVisible(a,b,floor){
    if(!a||!b||typeof floor!=='function')return true;
    const steps=Math.min(32,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.7));
    for(let i=1;i<steps;i++){
      const t=i/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t,h=floor(x,z);
      if(Number.isFinite(h)&&h>y+.06)return false;
    }
    return true;
  }
  function phaseRetryHP(hp,max,phases=1,phase=1){
    if(hp<=0||!Number.isFinite(max)||max<=0)return hp;
    const n=Math.max(1,Math.floor(phases)),i=clamp(Math.floor(phase)||1,1,n);
    // Never lower progress below a living phase's start. A defeated boss is
    // immutable and Story never calls this function.
    return Math.max(hp,Math.ceil(max*(n-i+1)/n));
  }
  return {clock,decay,nextCooldown,phaseRetryHP,terrainVisible,radius,center,volumes,hitDistance,meleePoint,meleeTargets,stunKind,stunRules};
})();

// Opt-in, local playtest accounting. No identifiers, coordinates, storage or
// network. The production hooks are dormant until an explicit start();
// choose the duration and export the in-memory results yourself.
const CombatLedger=(()=>{
  let reader=()=>null,active=false,label='',rows=[],current=null;
  const finite=n=>Number.isFinite(n)?n:0,rounds=a=>Object.values(a||{}).reduce((n,x)=>n+finite(x),0);
  const clone=x=>JSON.parse(JSON.stringify(x));
  function snap(raw){
    const clips=Array.from(raw.clips||[],finite),reserve=finite(raw.reserve);
    return {hp:finite(raw.hp),reserve,clips,ammo:reserve+rounds(clips),weapon:String(raw.weapon||'paw'),
      armor:String(raw.armor||'none'),protection:finite(raw.protection),coins:finite(raw.coins),meds:finite(raw.meds),
      camp:raw.camp?{alarm:!!raw.camp.alarm,reinforcements:finite(raw.camp.reinforcements),airRaid:!!raw.camp.airRaid,
        stage:String(raw.camp.stage||'idle'),guards:finite(raw.camp.guards),prisoners:finite(raw.camp.prisoners),buildings:finite(raw.camp.buildings)}:null};
  }
  function configure(fn){if(typeof fn==='function')reader=fn}
  function observe(dt=0){
    if(!active)return;
    let raw;try{raw=reader()}catch{return}
    if(!raw?.mission||!Number.isFinite(raw.hp))return;
    const context={mission:String(raw.mission),encounter:String(raw.encounter||'world'),
      difficulty:String(raw.difficulty||'story'),mode:String(raw.mode||'campaign')},id=JSON.stringify(context),state=snap(raw);
    if(!current||current.id!==id){
      current={id,...context,seconds:0,start:state,end:state,minHP:state.hp,minAmmo:state.ammo,hpLost:0,hpRestored:0,
        deaths:0,ammoSpent:0,weaponRounds:{},weaponTriggers:{},weaponSeconds:{},throwUses:{},meleeSwings:{}};
      rows.push(current);
    }else{
      const before=current.end;
      current.hpLost+=Math.max(0,before.hp-state.hp);
      current.hpRestored+=Math.max(0,state.hp-before.hp);
      current.end=state;current.minHP=Math.min(current.minHP,state.hp);current.minAmmo=Math.min(current.minAmmo,state.ammo);
    }
    const sec=Math.max(0,Math.min(.25,finite(dt)));
    current.seconds+=sec;
    current.weaponSeconds[state.weapon]=(current.weaponSeconds[state.weapon]||0)+sec;
    return current;
  }
  function event(kind,id,n=1){
    if(!active)return;const row=observe();if(!row)return;
    const add=(map,value=1)=>{const key=String(id);map[key]=(map[key]||0)+value};
    if(kind==='shoot'&&Number.isSafeInteger(n)&&n>0){row.ammoSpent+=n;add(row.weaponRounds,n);add(row.weaponTriggers)}
    else if(kind==='melee')add(row.meleeSwings);
    else if(kind==='throw')add(row.throwUses);
    else if(kind==='death')row.deaths++;
  }
  function report(){
    const segments=rows.map(({id,...r})=>({...r,seconds:Math.round(r.seconds*100)/100,
      weaponSeconds:Object.fromEntries(Object.entries(r.weaponSeconds).map(([k,v])=>[k,Math.round(v*100)/100])),
      ammoNet:r.end.ammo-r.start.ammo,ammoSupplyNet:r.end.ammo-r.start.ammo+r.ammoSpent,coinNet:r.end.coins-r.start.coins}));
    return clone({version:1,label,active,segments});
  }
  function start(name='playtest'){label=String(name).slice(0,100);rows=[];current=null;active=true;observe();return report()}
  function stop(){observe();active=false;return report()}
  return {configure,start,stop,report,event,observe,get active(){return active}};
})();
globalThis.CombatLedger=CombatLedger;
