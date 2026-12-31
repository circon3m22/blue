// The field owns no camp flags. It reports game-space sound, sight and bodies
// to the actual encounter controller, and leaves ordinary combat available.
const FieldStealth=(()=>{
  let hooks={},clock=0,room=false,live=false,crouch=false,carried=null,previous=null,speed=0,stepAt=-1;
  const bodies=[],sounds=[];let serial=0,nextScan=0,lastScan=null,scanRoom=null;
  const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),finite=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
  const face=g=>g.root?.rotation?.y??g.yaw??g.bearing??0;
  function configure(api={}){hooks={...hooks,...api}}
  const request=()=>!!hooks.interact?.();
  function noise(p,radius,kind='step'){
    if(!finite(p)||!Number.isFinite(radius)||radius<=0)return;
    sounds.push({p:p.clone(),radius,kind,time:clock,room});if(sounds.length>24)sounds.shift();
    hooks.noise?.(p,radius,kind);
  }
  function los(ctx,from,to){return typeof ctx.visible==='function'?!!ctx.visible(from,to):ctx.visible===false?false:typeof ctx.trace==='function'?ctx.trace(from,to)>=.998:hooks.trace?hooks.trace(from,to)>=.998:true}
  function sees(g,p,ctx={},range=12){
    if(!finite(g.p)||!finite(p)||Math.abs(g.p.y-p.y)>3.4)return false;
    const d=flat(g.p,p);if(d>range)return false;
    const angle=Math.atan2(p.x-g.p.x,p.z-g.p.z)-face(g),inCone=Math.cos(angle)>=.35;
    const from=g.p.clone(),to=p.clone();
    // Camp's `visible` takes ground coordinates and applies the sentry eye
    // offsets itself. The generic terrain trace takes absolute ray endpoints.
    if(typeof ctx.visible!=="function"){from.y+=g.sahur?.4:1.17;to.y+=.65}
    return (d<(ctx.near??1.4)||inCone)&&los(ctx,from,to);
  }
  function perceive(g,hero,ctx={}){
    if(!g?.hp||g.gearStun)return {visible:false,audible:false,detected:false,reason:'none'};
    const sneaking=ctx.crouch??crouch,range=(sneaking?(ctx.night?5.2:8.45):(ctx.night?9:21))*(ctx.cover ? .6:1);
    const visible=sees(g,hero,{...ctx,near:sneaking?.45:1.5},range);
    let heard=null;
    for(let i=sounds.length-1;i>=0;i--){const s=sounds[i];
      if(s.room!==room||clock-s.time>1.25||Math.abs(g.p.y-s.p.y)>=4)continue;
      const d=flat(g.p,s.p);if(d>s.radius)continue;
      if(/^(step|sprint|drag|body)$/.test(s.kind)&&d>s.radius*.28){
        const a=g.p.clone(),b=s.p.clone();
        if(typeof ctx.visible!=='function'){a.y+=.7;b.y+=.5}
        if(!los(ctx,a,b))continue;
      }
      heard=s;break;
    }
    const audible=!!heard;
    return {visible,audible,detected:visible||audible,reason:visible?'visible':audible?'noise':'none',point:visible?hero:heard?.p||null};
  }
  function corpseSight(g,ctx={}){
    if(!g?.hp||g.gearStun)return null;
    for(const b of bodies){
      if(!b.body.parent||b.room!==room||b.age<.42&&!b.carried)continue;
      if(sees(g,b.body.position,{...ctx,near:.8},ctx.night?6:9))return b;
    }
    return null;
  }
  function silentStrike(g,hero,weapon){
    if(!g?.hp||!g.camp||g.alert||g.camp.alert||g.gearStun||g.king||g.big||g.air||g.role==='chief'||![0,2].includes(weapon))return false;
    if(!finite(g.p)||!finite(hero))return false;
    // Camp captains are ordinary elite guards, not story bosses. Their rear
    // opening is narrower and requires quiet movement, but a full silent clear is possible.
    if(g.role==='captain'&&(!crouch||(g.suspicion||0)>.18||flat(g.p,hero)>1.24))return false;
    if(flat(g.p,hero)>(weapon===2?2.08:1.38)||Math.abs(g.p.y-hero.y)>1.4)return false;
    const toHero=Math.atan2(hero.x-g.p.x,hero.z-g.p.z);
    if(Math.cos(toHero-face(g))>(g.role==='captain'?-.8:-.45))return false;
    const a=hero.clone(),b=g.p.clone();a.y+=.8;b.y+=.8
    if((hooks.trace?.(a,b)??1)<.998)return false
    return !perceive(g,hero,{crouch:true,visible:true}).audible;
  }
  function saveBody(b,falling=false){
    if(b.campId==null||!b.role)return;
    const p=b.body.position.toArray();if(falling)p[1]=b.bed+.42;
    hooks.saveBody?.({id:b.id,campId:b.campId,role:b.role,p,yaw:b.body.rotation.y,room:b.room||false});b.savedAt=clock;
  }
  function onDeath(enemy,bodyRecord,restored=null){
    if(!bodyRecord?.body||enemy.air||enemy.wild||enemy.worm||enemy.rabbit||enemy.crab||enemy.civilian)return;
    const b=bodyRecord;b.campId=restored?.campId??enemy.campId??enemy.camp?.id??enemy.camp?.i??null;b.role=restored?.role??enemy.role;
    b.id=restored?.id??(b.campId==null?`body:${++serial}`:`camp:${b.campId}:${enemy.camp?.data?.cycle||0}:${enemy.bit??++serial}`);
    b.position=b.body.position;b.carried=false;b.savedAt=clock;
    if(bodies.some(x=>x.id===b.id))return; bodies.push(b);
    if(!restored)saveBody(b,true);
    // Merely falling does not notify the whole camp. A live guard needs sight
    // (or sound from a non-silent blow); corpseSight is checked by observers.
    return b;
  }
  function forget(b){if(carried===b)carried=null;const i=bodies.indexOf(b);if(i>=0)bodies.splice(i,1)}
  function clearCamp(campId){
    for(const b of [...bodies])if(String(b.campId)===String(campId)){b.retired=true;forget(b);b.body.removeFromParent();for(const mat of b.materials?.values?.()||[])mat.dispose()}
    hooks.clearBodies?.(campId);
  }
  const isCarrying=()=>!!carried;
  function canCarry(b,p){
    if(!(b.room===room&&b.body.visible&&b.body.parent&&b.age>=.46&&!b.flight&&flat(b.body.position,p)<2&&Math.abs(b.body.position.y-p.y)<1.5))return false;
    const a=p.clone(),q=b.body.position.clone();a.y+=.62;q.y+=.26;
    return (hooks.trace?.(a,q)??1)>=.998;
  }
  function available(p){return carried||bodies.filter(b=>canCarry(b,p)).sort((a,b)=>flat(a.body.position,p)-flat(b.body.position,p))[0]||null}
  function interact(p,yaw=0){
    if(!live||!finite(p))return false;
    if(carried){
      const b=carried;carried=null;b.carried=false;b.flight={t:0,x:b.body.position.x,y:b.body.position.y,z:b.body.position.z,yaw};saveBody(b);
      noise(p,4,'body');return true;
    }
    const b=available(p);if(!b)return false;carried=b;b.carried=true;b.age=Math.max(3.1,b.age);b.flight=null;return true;
  }
  function release(){if(carried){carried.carried=false;carried.age=3.1;saveBody(carried);carried=null}}
  function setCrouch(value){crouch=!!value;return crouch}
  function bed(p,b,api){return b.room?p.y:api.floor?.(p.x,p.z)??hooks.floor?.(p.x,p.z)??b.bed}
  function moveBody(b,x,y,z,api){
    const q=b.body.position.clone().set(x,y,z),from=b.body.position.clone();
    // A body never crosses a real wall: shorten the move to first obstruction.
    from.y+=.38;q.y+=.38;const f=api.trace?.(from,q)??hooks.trace?.(from,q)??1;
    if(f<1){q.lerp(from,1-Math.max(0,f-.06));}
    q.y-=.38;b.body.position.copy(q);return f>=.999;
  }
  function update(p,dt,api={}){
    // Pausing, the atlas and photo mode freeze interaction; they must not
    // silently detach a body or manufacture footsteps on returning.
    if(api.paused){live=false;previous=null;return}
    if(!finite(p))return;
    dt=Math.max(0,Math.min(.12,dt||0));clock+=dt;live=!!api.active;
    const nextRoom=api.room||false;
    if(nextRoom!==room||!live)sounds.length=0
    if(nextRoom!==room||!live||api.swimming){release();if(nextRoom!==room||api.swimming)crouch=false;room=nextRoom;previous=null}
    speed=previous&&dt>0?Math.min(20,flat(previous,p)/dt):0;
    if(!previous)previous=p.clone();else previous.copy(p);
    if(live&&!api.swimming&&speed>.8&&clock>=stepAt){
      const radius=carried?3.5:api.running?8:crouch?.65:2.6;
      noise(p,radius,api.running?'sprint':'step');stepAt=clock+(api.running?.22:.42);
    }
    if(live&&hooks.readBodies&&hooks.restoreBody&&(clock>=nextScan||room!==scanRoom||!lastScan||flat(lastScan,p)>15)){
      // The visible world needs only nearby saved bodies. Don't scan/allocate
      // an entire late-game save every frame or exceed the locker's 96-rig pool.
      nextScan=clock+.55;scanRoom=room;lastScan??=p.clone();lastScan.copy(p);
      const known=new Set(bodies.map(b=>b.id));
      const rows=Object.values(hooks.readBodies()||{}).filter(row=>row?.room===room&&typeof row.id==='string'&&Array.isArray(row.p)&&row.p.length===3&&row.p.every(Number.isFinite)&&typeof row.role==='string');
      const distance2=r=>(r.p[0]-p.x)**2+(r.p[2]-p.z)**2;
      const close=rows.filter(r=>distance2(r)<10000).sort((a,b)=>distance2(a)-distance2(b)).slice(0,64);
      let spawned=0;
      for(const row of close)if(!known.has(row.id)){hooks.restoreBody(row);if(++spawned>=4){nextScan=clock+.12;break}}
    }
    if(carried){
      const q=carried.body.position,back=-.98,yaw=api.yaw||0;
      const dest=p.clone().addScaledVector(p.clone().set(Math.sin(yaw),0,Math.cos(yaw)),back);
      dest.y=carried.room?p.y+.42:bed(dest,carried,api)+.42;
      const max=dt*7,dist=q.distanceTo(dest);if(dist>max&&dist>0)dest.lerp(q,1-max/dist);
      moveBody(carried,dest.x,dest.y,dest.z,api);carried.body.rotation.x=-Math.PI/2;carried.body.rotation.y=yaw;
      if(clock-carried.savedAt>.7)saveBody(carried);
      if(flat(q,p)>3.2)release();
    }
    for(const b of bodies)if(b.flight&&b.room===room&&live){
      const f=b.flight;f.t+=dt;
      const x=f.x+Math.sin(f.yaw)*f.t*4.4,z=f.z+Math.cos(f.yaw)*f.t*4.4;
      const at=b.body.position.clone().set(x,p.y,z),ground=bed(at,b,api)+.42;
      const y=f.y+3*f.t-5.8*f.t*f.t;
      const clear=moveBody(b,x,Math.max(ground,y),z,api);
      b.body.rotation.x=-Math.PI/2+Math.min(f.t,1)*.52;b.body.rotation.y=f.yaw;
      if(!clear||y<=ground||f.t>.85){b.flight=null;b.age=3.1;b.body.rotation.x=-Math.PI/2;b.body.position.y=(b.room?p.y:bed(b.body.position,b,api))+.42;saveBody(b);noise(b.body.position,5,'body')}
    }
    while(sounds.length&&clock-sounds[0].time>1.3)sounds.shift();
  }
  const movementScale=()=>carried?.55:crouch?.54:1;
  return {configure,request,noise,perceive,corpseSight,silentStrike,onDeath,forget,clearCamp,interact,available,release,update,setCrouch,movementScale,isCarrying,get crouching(){return crouch},get bodies(){return bodies},get speed(){return speed}};
})();

// Native camp controllers are loaded as independent classic scripts and discover this API dynamically.
globalThis.FieldStealth=FieldStealth;
