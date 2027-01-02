"use strict";

(() => {
  const editions={base:window.IRBIS_DATA,lite:window.IRBIS_LITE_DATA,hard:window.IRBIS_HARD_DATA};
  const editionSources={lite:["lite.js","IRBIS_LITE_DATA"],hard:["hard.js","IRBIS_HARD_DATA"]};
  const editionLoads=new Map();
  const {width,height}=editions.base;
  const legacyMode=window.location?.hash.slice(1);
  let mode="base", modeReady=true, modeRequest=0, pendingPlay=false;
  let {slides,graphics,models}=editions[mode];
  const layers=shapes=>shapes.flatMap(item=>[item,...layers(item.children??[])]);
  function levelEntries(edition) {
    return new Map(layers(edition.slides[0].shapes).filter(item=>
      /^(?:[1-9]|1\d|2[0-5])$/.test(item.title) && Number.isInteger(item.click?.dest))
      .map(item=>[Number(item.title),item.click.dest]));
  }
  const entries={base:levelEntries(editions.base)};
  if(editions.lite)entries.lite=levelEntries(editions.lite);
  const HARD_ENTRANCE=5;
  // The PowerPoint has alternate boards and a multi-screen level 25.
  const alternateBoards={base:[[63,1],[65,4]],lite:[[44,1],[46,4]]};
  function classicCourse(name){
    const entrances=new Map(),boards=new Map(alternateBoards[name]);
    for(const [level,intro] of entries[name]){
      entrances.set(intro,level);
      boards.set(intro+1,level);
    }
    return {entrances,boards};
  }
  const hardEntrances=new Map([[5,1],[18,8],[41,18],[44,19]]);
  const hardBoards=[4,7,9,11,13,15,17,20,22,24,26,28,30,32,34,36,38,40,43,46,54,56,58,60];
  const courses={base:classicCourse("base"),hard:{entrances:hardEntrances,
    boards:new Map([...hardBoards.map((screen,index)=>[screen,index+1]),[48,1],[50,4]])}};
  if(entries.lite)courses.lite=classicCourse("lite");
  const finales={base:{first:82,credits:91},lite:{first:58,credits:67},hard:{first:62,credits:71}};
  const profile=window.createIrbisProfile();
  const {evaluate,duration:effectDuration}=window.IrbisTimeline;
  const NS="http://www.w3.org/2000/svg";
  const viewport=document.getElementById("viewport");
  const soundButton=document.getElementById("sound");
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const touchDevice=Boolean(navigator.userAgentData?.mobile || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
    navigator.maxTouchPoints && matchMedia("(hover: none) and (pointer: coarse)").matches);
  const portrait=matchMedia("(orientation: portrait)");
  const turnPhone=document.getElementById("turn-phone");
  const gameSurface=document.getElementById("game");
  const trail=window.createIrbisTouchCourse();
  const anchorCache=new WeakMap();
  let rotatedAway=false,ctrlScope=null,suppressTouchClick=false,transferringTrail=false;
  let scene, seq=0, serial=0, cursor=null, armed=false, lastHover=null, blockedUntil=0, framePending=false;
  let refractionFramePending=false;
  const musicAudio=new Audio();
  musicAudio.preload="auto";
  let music, musicRequest=0, musicBlocked=false, muted=false;
  const sfx=new Map();
  const heldControlKeys=new Set();
  let protectedCursor=false,controlDown=false,attempt;
  let hardRun=false;
  let hardWon=false;
  const shell=window.createIrbisShell(profile,{
    choose:switchMode,play:playSelected,resume:()=>openLevel(profile.unlocked()),
    openLevel,achievements:()=>exitGame("?game=blue-one"),home:()=>openHome(),retry:startHard,settingsChanged:refreshSettings,
    exit:exitGame,settings:()=>{pendingPlay=false;shell.show("settings");playMenuMusic();}
  });

  function loadEdition(name) {
    if(!editionLoads.has(name)){
      const [path,key]=editionSources[name];
      const pending=new Promise((resolve,reject)=>{
        const script=document.createElement("script");
        script.src=path;
        const done=()=>{
          script.remove();
          const data=window[key];
          if(!data)return reject(new Error("Cannot load "+path));
          editions[name]=data;
          if(name==="lite"){
            entries.lite=levelEntries(data);
            courses.lite=classicCourse("lite");
          }
          resolve(data);
        };
        script.addEventListener("load",done,{once:true});
        script.addEventListener("error",done,{once:true});
        document.head.append(script);
      });
      editionLoads.set(name,pending);
      pending.catch(()=>editionLoads.delete(name));
    }
    return editionLoads.get(name);
  }

  function prepareMode() {
    const requested=mode;
    const request=++modeRequest;
    const ready=data=>{
      if(request!==modeRequest)return;
      ({slides,graphics,models}=data);
      modeReady=true;
      shell.setLoadState();
      if(pendingPlay && shell.page()==="home")playSelected();
      else if(shell.page()==="home" || shell.page()==="settings")playMenuMusic();
    };
    if(editions[requested])ready(editions[requested]);
    else {
      shell.setLoadState("loading");
      loadEdition(requested).then(ready,()=>{
        if(request!==modeRequest)return;
        pendingPlay=false;
        shell.setLoadState("failed");
      });
    }
  }

  function svg(tag,attrs={},parent) {
    const node=document.createElementNS(NS,tag);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    if(parent)parent.append(node);
    return node;
  }
  function playMusic() {
    if(muted || !music || !profile.settings().music)return;
    const request=++musicRequest;
    musicAudio.play().then(()=>{
      if(request!==musicRequest)return;
      musicBlocked=false;
      soundButton.hidden=true;
    },error=>{
      if(request!==musicRequest || error?.name==="AbortError")return;
      musicBlocked=true;
      soundButton.hidden=false;
    });
  }
  function clearEffects() {
    for(const current of sfx.keys())current.pause();
    sfx.clear();
  }
  function effectSound(path,volume=1) {
    if(!path || muted || !profile.settings().effects)return;
    const audio=new Audio(path);
    audio.volume=volume*profile.settings().effects/100;
    sfx.set(audio,volume);
    const done=()=>sfx.delete(audio);
    audio.addEventListener("ended",done,{once:true});
    audio.addEventListener("error",done,{once:true});
    audio.play().catch(done);
  }
  function startTrack(item,shellMusic=false) {
    if(!item.audio?.track)return;
    stopMusic();
    const source=new URL(item.audio.track,document.baseURI).href;
    if(musicAudio.src===source)musicAudio.currentTime=0;
    else musicAudio.src=source;
    musicAudio.loop=Boolean(item.audio.loop);
    const volume=item.audio.vol??1;
    musicAudio.volume=volume*profile.settings().music/100;
    music={id:item.id,screen:seq,carry:item.audio.slides||0,volume,shellMusic};
    playMusic();
  }
  function enableSound() {
    muted=false;
    soundButton.setAttribute("aria-pressed","false");
    soundButton.hidden=true;
    if(music)playMusic();
  }
  function stopMusic() {
    if(!music)return;
    musicRequest++;
    musicAudio.pause();
    music=undefined;
    musicBlocked=false;
    if(!muted)soundButton.hidden=true;
  }
  function refreshSettings() {
    const settings=profile.settings();
    const wasSilent=musicAudio.volume===0;
    musicAudio.volume=(music?.volume??1)*settings.music/100;
    if(!settings.music && !muted)soundButton.hidden=true;
    if(settings.music && music && (musicBlocked || wasSilent && musicAudio.paused))playMusic();
    for(const [audio,volume] of sfx)audio.volume=volume*settings.effects/100;
    drawRefraction();
  }
  soundButton.addEventListener("click",enableSound);

  function uniqueSvg(source,prefix) {
    const ids=new Map();
    return source.replace(/\bid="([^"]+)"/g,(_,id)=>{
      const unique=prefix+"-"+id;
      ids.set(id,unique);
      return 'id="'+unique+'"';
    }).replace(/url\(#([^)]+)\)/g,(_,id)=>"url(#"+(ids.get(id)??id)+")")
      .replace(/((?:xlink:)?href)="\#([^"]+)"/g,(_,key,id)=>key+'="#'+(ids.get(id)??id)+'"');
  }
  function modelView(parent,item) {
    const panel=svg("g",{class:"no-hit-area"},parent);
    const mesh=models[item.model];
    const size=item.geom;
    const midpoint=[size.cx,size.cy];
    const ys=mesh.vertices.map(p=>p[1]), xs=mesh.vertices.map(p=>p[0]);
    const ratio=Math.min(size.h*.95/Math.max(1,Math.max(...ys)-Math.min(...ys)),
      size.w*.9/Math.max(1,Math.max(...xs)-Math.min(...xs)));
    const base=item.model.includes("3.glb")?[234,38,35]:item.model.includes("2.glb")?[67,67,68]:[99,99,102];
    const polygons=mesh.faces.map(()=>svg("polygon",{"stroke-width":".35","stroke-linejoin":"round"},panel));
    let previous;
    return (angle,zoom)=>{
      const head=Math.round(angle*2)/2, scale=Math.round(zoom*100)/100;
      if(previous?.[0]===head && previous[1]===scale)return;
      previous=[head,scale];
      const turn=head*Math.PI/180+.22;
      const st=Math.sin(turn), ct=Math.cos(turn);
      const projected=mesh.vertices.map(([x,y,z])=>[x*ct+z*st,y,z*ct-x*st]);
      const faces=mesh.faces.map(([i,j,k])=>{
        const [p,q,r]=[projected[i],projected[j],projected[k]];
        const u=q.map((v,n)=>v-p[n]), v=r.map((v,n)=>v-p[n]);
        const normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const light=.59+.53*Math.max(0,(-.46*normal[0]+.72*normal[1]+.51*normal[2])/(Math.hypot(...normal)||1));
        return {depth:(p[2]+q[2]+r[2])/3,normal,light,shape:[p,q,r]};
      }).filter(f=>f.normal[2]>0).sort((a,b)=>a.depth-b.depth);
      const f=ratio*scale;
      polygons.forEach((polygon,i)=>{
        const face=faces[i];
        polygon.style.display=face?"":"none";
        if(!face)return;
        const points=face.shape.map(([x,y,z])=>{
          const perspective=32/(32-z);
          return (midpoint[0]+x*f*perspective).toFixed(2)+","+(midpoint[1]-y*f*perspective).toFixed(2);
        });
        const color="rgb("+base.map(x=>Math.min(255,Math.round(x*face.light))).join(",")+")";
        polygon.setAttribute("points",points.join(" "));
        polygon.setAttribute("fill",color);
        polygon.setAttribute("stroke",color);
      });
    };
  }
  function mount(item,parent,current) {
    const root=svg("g",{class:"shape","data-shape":item.id},parent);
    const frame={item,root,tracks:[],last:null,geom:item.geom};
    current.items.set(item.id,frame);
    if(item.hidden)root.style.visibility="hidden";
    const action=item.click || item.hover || item.trigger;
    const coversHover=current.data.hasHover && item.coversHover;
    const acceptsHit=action || coversHover;
    const lettering=current.type?.shapes[item.id];
    let body;
    if(lettering){
      body=lettering.width
        ?svg("svg",{x:lettering.x,y:lettering.y,width:lettering.width,height:lettering.height,
          overflow:"hidden",class:"visual slide-type"},root)
        :svg("g",{class:"visual slide-type"},root);
      const art=lettering.coinBalance?"":lettering.svg;
      body.innerHTML=uniqueSvg(art,"type"+current.serial+"-"+item.id);
    }else if(item.art && (!current.data.flat || item.hit==="art" && acceptsHit)){
      const art=graphics[item.art];
      body=svg("svg",{x:art.x,y:art.y,width:art.width,height:art.height,
        overflow:"hidden",class:"visual"},root);
      if(current.data.flat)body.setAttribute("opacity","0");
      if(art.raster){
        svg("image",{href:art.raster,width:art.width,height:art.height,preserveAspectRatio:"none"},body);
      }else {
        body.innerHTML=uniqueSvg(art.svg,"art"+current.serial+"-"+item.id);
      }
    }
    if(item.model && current.modelTargets.has(item.id)){
      frame.model=modelView(root,item);
      if(body)body.style.display="none";
    }
    if(acceptsHit){
      if(action)root.classList.add("action");
      if(item.click || item.trigger){
        root.classList.add("clickable");
        root.setAttribute("tabindex","0");
        root.setAttribute("role","button");
        root.setAttribute("aria-label",lettering?.label||item.title||"Действие");
      }
      if(body && item.hit==="art"){
        body.classList.replace("visual","hotspot");
        for(const node of body.querySelectorAll("image,use,text,foreignObject")) {
          node.classList.add("no-hit-area");
        }
      } else {
        const [w,h,...matrix]=item.geom.rect;
        if(w>0 && h>0){
          const attrs={transform:"matrix("+matrix.join(" ")+")",fill:"transparent",class:"hotspot"};
          if(item.hit==="ellipse"){
            svg("ellipse",{...attrs,cx:w/2,cy:h/2,rx:w/2,ry:h/2},root);
          }else{
            const radius=item.hit==="roundRect" ? Math.min(w,h)*item.roundness : 0;
            svg("rect",{...attrs,width:w,height:h,rx:radius},root);
          }
        }
      }
    }
    for(const child of item.children??[])mount(child,root,current);
    return root;
  }
  function schedule(group,current,at,triggerId) {
    for(const effect of group) {
      if(effect.type==="cmd" || effect.type==="sound"){
        const target=current.items.get(effect.id)?.item;
        const play=()=>{
          if(current!==scene)return;
          if(effect.type==="cmd" && target)startTrack(target);
          else if(effect.path && effect.meta?.loop){
            startTrack({id:"transition",audio:{track:effect.path,...effect.meta}});
          }else if(effect.path)effectSound(effect.path,effect.meta?.vol);
        };
        if(effect.start>0)current.timers.push(setTimeout(play,effect.start));
        else play();
        continue;
      }
      const frame=current.items.get(effect.id);
      if(frame){
        frame.tracks.push({effect,at,trigger:triggerId});
        frame.activeUntil=Math.max(frame.activeUntil??0,at+effect.start+effectDuration(effect));
        current.dynamic.add(frame);
      }
    }
    if(current.dynamic.size)queueFrame();
  }
  function render(frame,clock) {
    const state=evaluate(frame.item,frame.tracks,clock);
    const {root,geom}=frame;
    const x=+state.x.toFixed(3),y=+state.y.toFixed(3),angle=+state.angle.toFixed(3);
    const sx=state.sx.toFixed(4),sy=state.sy.toFixed(4);
    const transform=x||y||angle||sx!=="1.0000"||sy!=="1.0000" ?
      `translate(${x} ${y}) translate(${geom.cx} ${geom.cy}) rotate(${angle}) scale(${sx} ${sy}) translate(${-geom.cx} ${-geom.cy})` : "";
    if(transform!==frame.last?.transform)root.setAttribute("transform",transform);
    if(state.opacity!==frame.last?.opacity)root.style.opacity=state.opacity.toFixed(4);
    const visible=state.visible && state.opacity>0.01;
    if(visible!==frame.last?.visible)root.style.visibility=visible?"":"hidden";
    if(state.hue!==frame.last?.hue)root.style.filter=state.hue?`hue-rotate(${state.hue.toFixed(1)}deg)`:"";
    if(state.fill!==frame.last?.fill || state.stroke!==frame.last?.stroke){
      for(const path of root.querySelectorAll(".visual :is(path,rect,ellipse,circle,polygon), .hotspot :is(path,rect,ellipse,circle,polygon)")){
        if(path.closest("defs"))continue;
        path.style.fill=state.fill??"";
        path.style.stroke=state.stroke??"";
      }
    }
    frame.model?.(state.modelAngle,state.modelScale);
    frame.last={...state,transform,visible};
  }
  function queueFrame() {
    if(framePending)return;
    framePending=true;
    requestAnimationFrame(tick);
  }
  function tick(now) {
    framePending=false;
    const current=scene;
    if(!current)return;
    const elapsed=now-current.started;
    for(const frame of current.dynamic){
      render(frame,elapsed);
      if(elapsed>=frame.activeUntil)current.dynamic.delete(frame);
    }
    // A hidden authored finish can appear on top of the idle start.
    // Reconcile it once when that particular finish becomes visible.
    if(current.revealedStartTargets?.size)styleStart(current);
    if(!rotatedAway && current.data.hasHover && armed && cursor && now>=blockedUntil){
      if(routeBoard(current)){
        if(trail.current() || ctrlActive())routeProbe(cursor.x,cursor.y,false);
      }else checkHover(cursor.x,cursor.y);
    }
    if(scene===current && (current.dynamic.size || armed && cursor && now<blockedUntil))queueFrame();
  }
  function drawRefraction() {
    if(!scene)return;
    if(!protectedCursor || !cursor || !profile.settings().refraction){scene.refraction?.hide();return;}
    const matrix=scene.stage.getScreenCTM();
    if(!matrix)return;
    const {x,y}=new DOMPoint(cursor.x,cursor.y).matrixTransform(matrix.inverse());
    if(x<0 || y<0 || x>width || y>height){scene.refraction?.hide();return;}
    scene.refraction??=window.createIrbisRefraction(svg,scene.stage,scene.artwork,"cursor-"+scene.serial);
    scene.refraction?.show(x,y);
  }
  function queueRefraction() {
    if(refractionFramePending || !protectedCursor || !profile.settings().refraction)return;
    refractionFramePending=true;
    // Keep every pointer sample for collision, but only draw the latest lens position.
    requestAnimationFrame(()=>{
      refractionFramePending=false;
      drawRefraction();
    });
  }
  function protect(active) {
    active=active && mode!=="hard";
    if(active===protectedCursor)return;
    protectedCursor=active;
    lastHover=null;
    drawRefraction();
    if(!active && armed && cursor && scene?.data.hasHover)queueFrame();
  }
  function clearPointer() {
    cursor=null;
    armed=false;
    lastHover=null;
    drawRefraction();
  }
  function resetControl() {
    heldControlKeys.clear();
    controlDown=false;
    ctrlScope=null;
    suppressTouchClick=false;
    trail.reset();
    clearPointer();
    protect(false);
  }
  function transitions(old,current) {
    const {data,stage}=current;
    const duration=reduced.matches || !profile.settings().transitions?0:data.duration;
    if(!old || !duration || !data.kind){
      old?.stage.remove();
      return 0;
    }
    old.stage.classList.add("exiting");
    old.stage.setAttribute("inert","");
    old.stage.setAttribute("aria-hidden","true");
    const cleanup=()=>old.stage.remove();
    const finish=stage.animate([{opacity:0},{opacity:1}],{duration,easing:"ease-in-out"});
    finish.addEventListener("finish",cleanup,{once:true});
    finish.addEventListener("cancel",cleanup,{once:true});
    if(data.kind!=="morph")return duration;
    const match=new Map();
    for(const entry of old.items.values()){
      if(entry.item.tag)match.set(entry.item.tag,entry);
      if(entry.item.name)match.set("name-"+entry.item.name,entry);
    }
    for(const entry of current.items.values()){
      const {item,geom,root}=entry;
      const before=(item.tag&&match.get(item.tag))??match.get("name-"+item.name);
      if(!before || item.hidden || before.item.hidden || item.preset!==before.item.preset)continue;
      const dx=before.geom.cx-geom.cx,dy=before.geom.cy-geom.cy;
      const sx=(before.geom.w||1)/(geom.w||1),sy=(before.geom.h||1)/(geom.h||1);
      if(!dx&&!dy&&sx===1&&sy===1)continue;
      root.style.transformOrigin=`${geom.cx}px ${geom.cy}px`;
      root.animate([{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`},{transform:"none"}],
        {duration,easing:"ease-in-out"});
    }
    return duration;
  }
  function show(next) {
    if(!Number.isInteger(next)||next<1||next>slides.length)return end();
    const data=slides[next-1];
    if(data.modeMenu)return mode==="hard"?(hardRun?defeat():end()):openLevels();
    const previousLevel=boardLevel(seq), nextLevel=boardLevel(next);
    const continueTrail=Boolean(transferringTrail && trail.current() && previousLevel && previousLevel===nextLevel && data.hasHover);
    const previousAttempt=attempt;
    recordTransition(next);
    if(attempt!==previousAttempt || previousLevel!==nextLevel || !nextLevel){
      ctrlScope=null;
      controlDown=false;
      protect(false);
    }
    if(mode==="hard" && next===4)hardRun=true;
    if(mode==="hard" && hardRun && next===71){
      profile.recordHardWin();
      hardRun=false;
      hardWon=true;
    }
    const old=scene;
    for(const timer of old?.timers??[])clearTimeout(timer);
    for(const element of viewport.querySelectorAll(".exiting"))element.remove();
    if(music?.carry>1)music.carry--;
    else stopMusic();
    shell.show("game",{focus:false});
    seq=next;
    const stage=svg("svg",{"xmlns":NS,viewBox:`0 0 ${width} ${height}`,class:"scene","data-screen":next},viewport);
    const artwork=svg("g",{id:"screen-art-"+(++serial)},stage);
    const type=window.IRBIS_TYPOGRAPHY?.[mode]?.[next];
    const current={data,type,stage,artwork,serial,started:performance.now(),timers:[],items:new Map(),dynamic:new Set(),
      triggered:new Map(),modelTargets:new Set(data.effects.filter(e=>e.attr.startsWith("3d.")).map(e=>e.id))};
    scene=current;
    trail.nextScene(current,continueTrail);
    if(!continueTrail)clearPointer();
    svg("image",{href:type?.bg??data.bg,width,height,class:"visual"},artwork);
    for(const item of data.shapes)mount(item,artwork,current);
    if(mode==="lite" && next===entries.lite.get(11)+1){
      // The original moving crystal arrives behind a transparent click trap.
      // Keep that authored trap active outside the crystal, and the actual
      // visible goal above it, without changing route/finish validation.
      const exit=current.items.get("2")?.root, trap=current.items.get("33")?.root;
      if(exit && trap?.parentNode===exit.parentNode)exit.before(trap);
    }
    schedule(data.effects,current,0);
    for(const frame of current.dynamic)render(frame,0);
    armed=continueTrail;
    lastHover=null;
    blockedUntil=performance.now()+transitions(old,current);
    if(routeBoard(current))mountStart(current,continueTrail);
    if(attempt && boardLevel(next)){
      if(attempt.started===null)attempt.started=blockedUntil;
      attempt.motionPoint=attempt.ux=attempt.uy=undefined;
    }
    drawRefraction();
    if(data.after)current.timers.push(setTimeout(()=>show(next+1),data.after));
  }
  function clearScene() {
    attempt=undefined;
    resetControl();
    for(const timer of scene?.timers??[])clearTimeout(timer);
    for(const element of viewport.querySelectorAll(".scene"))element.remove();
    scene=undefined;
    seq=0;
  }
  function playMenuMusic() {
    if(!modeReady)return;
    if(music?.shellMusic){if(musicBlocked && !muted)playMusic();return;}
    const first=slides[0];
    const track=first.effects.find(effect=>effect.type==="cmd");
    const item=layers(first.shapes).find(shape=>shape.id===track?.id);
    if(item)startTrack(item,true);
    else stopMusic();
  }
  function openHome(focus=true) {
    pendingPlay=false;
    hardRun=false;
    hardWon=false;
    clearScene();
    clearEffects();
    shell.show("home",{focus});
    playMenuMusic();
  }
  function openLevels() {
    clearScene();
    shell.show("levels");
    playMenuMusic();
  }
  function openLevel(level) {
    const intro=entries[mode]?.get(level);
    if(!intro || mode==="base" && level>profile.unlocked())return;
    show(intro);
  }
  function startHard() {
    if(mode!=="hard")return;
    hardRun=false;
    hardWon=false;
    clearScene();
    clearEffects();
    show(HARD_ENTRANCE);
  }
  function playSelected() {
    if(!modeReady){
      pendingPlay=true;
      prepareMode();
      return;
    }
    pendingPlay=false;
    if(mode==="hard")startHard();
    else openLevels();
  }
  function exitGame(destination) {
    pendingPlay=false;
    hardRun=false;
    hardWon=false;
    clearScene();
    stopMusic();
    clearEffects();
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    const home=window.BLUE_PLATFORM_HOME || new URL("../../",location.href).href;
    location.replace(typeof destination==="string"?new URL(destination,home).href:home);
  }
  function defeat(sound) {
    hardRun=false;
    clearScene();
    stopMusic();
    clearEffects();
    effectSound(sound);
    shell.ending({title:"Забег окончен",note:"Следующая попытка начнётся с первого уровня.",restart:true});
  }
  function end() {
    if(mode==="hard" && hardWon){
      clearScene();
      stopMusic();
      clearEffects();
      shell.ending({title:"Hardcore пройден"});
    }else if(mode==="hard" && hardRun)defeat();
    else openHome();
  }
  function boardLevel(screen){
    const {first,credits}=finales[mode];
    return screen>=first && screen<credits?25:courses[mode].boards.get(screen);
  }
  function recordTransition(next){
    const entrance=courses[mode].entrances.get(next);
    const board=boardLevel(next);
    const current=boardLevel(seq);
    const wonFinal=current===25 && next===finales[mode].credits;
    if(current && ((entrance??board)===current+1 || wonFinal)){
      if(mode==="base"){
        profile.recordBaseWin(current);
        if(wonFinal)profile.complete();
        else profile.reach(current+1);
      }else if(mode==="lite"){
        profile.recordLiteWin(current);
      }
      if(attempt?.level===current && attempt.started!==null && !attempt.usedCtrl){
        profile.earnCoins(mode,current,coinAmount(attempt)).then(shell.rewardCoins);
      }
      attempt=undefined;
    }
    if(entrance || board && attempt?.level!==board){
      attempt={level:entrance??board,started:null,usedCtrl:controlDown,moves:0,turns:0,jumps:0,distance:0};
    }else if(!board)attempt=undefined;
  }
  function trackMovement(start,end,scale){
    if(!attempt || attempt.started===null || !start)return;
    if(scale<=0)return;
    const anchor=attempt.motionPoint??start;
    const dx=end.x-anchor.x,dy=end.y-anchor.y,length=Math.hypot(dx,dy),distance=length/scale;
    attempt.motionPoint=anchor;
    if(distance<3)return;
    attempt.motionPoint=end;
    attempt.moves++;
    attempt.distance+=Math.min(distance,90);
    if(distance>90)attempt.jumps++;
    const ux=dx/length,uy=dy/length;
    if(attempt.ux!==undefined && attempt.ux*ux+attempt.uy*uy<-.2)attempt.turns++;
    attempt.ux=ux;
    attempt.uy=uy;
  }
  function coinAmount(run){
    const seconds=Math.max(.35,(performance.now()-run.started)/1000);
    const smoothness=Math.max(0,1-(run.turns*2+run.jumps*3)/Math.max(10,run.moves));
    const speed=run.distance/seconds;
    const graceful=run.moves>=6 && smoothness>=.78;
    const typical=(seconds<=6?3:seconds<=13?2:1)+(graceful?1:0);
    const bonus=run.moves>=12 && run.distance>=180 && seconds<=10 && speed>=145 && smoothness>=.88 && !run.jumps
      ?Math.round(11*Math.min(1,(speed-145)/255)*smoothness)
      :0;
    if(mode==="lite")return Math.random()<.05?1:0;
    if(mode==="hard")return Math.min(15,Math.max(5,typical*2+bonus));
    return Math.max(1,Math.min(4,typical));
  }
  function act(link,item,fromHover=false) {
    if(!link)return false;
    const {dest,sound,stopSound}=link;
    const finale=finales[mode];
    const next=typeof dest==="number"?dest:dest==="previous"?Math.max(1,seq-1):dest==="next"?seq+1:
      dest==="end" && seq===finale.credits-1?finale.credits:null;
    if(mode==="hard" && hardRun && next!==null &&
       (slides[next-1]?.modeMenu || dest==="previous" && !hardEntrances.has(seq) || fromHover && next<seq)){
      defeat(sound);
      return true;
    }
    if(stopSound)clearEffects();
    if(sound)effectSound(sound);
    if(next!==null)show(next);
    else if(dest==="end")end();
    if(dest==="media" && item.audio){
      if(music?.id===item.id && music.screen===seq) {
        if(musicAudio.paused)playMusic();
        else musicAudio.pause();
      }else startTrack(item);
    }
    return Boolean(dest);
  }
  function trigger(id) {
    if(!scene)return false;
    const group=scene.data.interactive[id];
    if(!group)return false;
    const now=performance.now()-scene.started;
    if(now<(scene.triggered.get(id)??-Infinity))return true;
    scene.triggered.set(id,now+Math.max(...group.map(e=>e.start+e.duration)));
    for(const effect of group){
      const frame=scene.items.get(effect.id);
      if(frame)frame.tracks=frame.tracks.filter(entry=>entry.trigger!==id);
    }
    if(routeBoard(scene)&&scene.marker){
      for(const effect of group){
        const frame=scene.items.get(effect.id);
        const item=frame?.item;
        if(effect.type==="set"&&effect.attr==="style.visibility"&&effect.to==="visible"&&
          frame&&!frame.last?.visible&&(goalLink(item)||goalLink(item,"hover"))){
          (scene.revealedStartTargets??=new Set()).add(frame);
        }
      }
    }
    schedule(group,scene,now,id);
    return true;
  }
  function matching(x,y,kind,targets) {
    if(!scene)return null;
    for(const target of targets??document.elementsFromPoint(x,y)) {
      const hit=target.closest(".hotspot");
      if(!hit||!scene.stage.contains(hit))continue;
      if(target===hit && hit.localName==="svg")continue;
      let blocked=false;
      for(let node=hit.closest(".shape");node;node=node.parentElement?.closest(".shape")){
        const item=scene.items.get(node.dataset.shape)?.item;
        if(item && (item[kind] || (kind==="click"&&item.trigger)))return item;
        if(kind==="hover" && (item?.click || item?.trigger || item?.coversHover))blocked=true;
        if(kind==="click" && item?.hover)return null;
      }
      if(blocked)return null;
    }
    return null;
  }
  function checkHover(x,y,known) {
    const item=known===undefined?matching(x,y,"hover"):known;
    if(!item){lastHover=null;return false;}
    const destination=item.hover.dest;
    if(protectedCursor && (destination==="previous" || typeof destination==="number" && destination<=seq))return false;
    if(lastHover===item.id)return false;
    lastHover=item.id;
    return act(item.hover,item,true);
  }
  function sweepHover(start,end,box,visit=checkHover) {
    const dx=end.x-start.x,dy=end.y-start.y;
    let from=0,to=1;
    for(const [origin,delta,min,max] of [[start.x,dx,box.left,box.right],[start.y,dy,box.top,box.bottom]]){
      if(!delta){
        if(origin<min || origin>max)return false;
        continue;
      }
      const enter=(min-origin)/delta,leave=(max-origin)/delta;
      from=Math.max(from,Math.min(enter,leave));
      to=Math.min(to,Math.max(enter,leave));
    }
    if(from>to)return false;
    const stepSize=Math.min(1,box.width/width);
    if(stepSize<=0)return false;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*(to-from)/stepSize));
    for(let i=from>0?0:1;i<=steps;i++){
      const t=from+(to-from)*i/steps;
      if(visit(start.x+dx*t,start.y+dy*t))return true;
    }
    return false;
  }
  function routeBoard(current=scene){return Boolean(current?.data.hasHover && boardLevel(seq));}
  function ctrlActive(){return !touchDevice && !!attempt && ctrlScope===attempt && heldControlKeys.size>0;}
  function secondaryTouch(e){return e.pointerType==="touch" && !e.isPrimary;}
  function worldPoint(x,y,current=scene){
    const matrix=current?.stage.getScreenCTM();
    if(!matrix)return null;
    const p=new DOMPoint(x,y).matrixTransform(matrix.inverse());
    return Number.isFinite(p.x)&&Number.isFinite(p.y)?p:null;
  }
  function advanceLink(link) {
    if(!link)return false;
    const to=trail.destination(link,seq,finales[mode].credits), now=boardLevel(seq);
    if(to===null || to===seq || slides[to-1]?.modeMenu || !slides[to-1])return false;
    const later=boardLevel(to)??courses[mode].entrances.get(to);
    if(later>now)return true;
    if(later!==undefined)return later===now && to>seq && boardLevel(to)===now;
    return to>seq && (to===finales[mode].credits || to<finales[mode].first);
  }
  function goalLink(item,kind="click"){
    const g=item?.geom;
    if(!item||g&&g.w>=width*.84&&g.h>=height*.84 || !advanceLink(item[kind]))return false;
    const next=trail.destination(item[kind],seq,finales[mode].credits);
    const later=boardLevel(next)??courses[mode].entrances.get(next);
    // PPT export also contains old menu, retry and debug rectangles that
    // jump ahead. Only an actual crystal can complete a playable level.
    const finishes=next===finales[mode].credits || later>boardLevel(seq);
    return !finishes || Boolean(item.model||item.routeCrystal);
  }
  function safeWorld(p,current=scene,margin=9){
    const matrix=current?.stage.getScreenCTM();
    if(!matrix)return false;
    return [[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin]].every(([dx,dy])=>{
      const q=new DOMPoint(p.x+dx,p.y+dy).matrixTransform(matrix);
      const targets=document.elementsFromPoint(q.x,q.y);
      const h=matching(q.x,q.y,"hover",targets),c=matching(q.x,q.y,"click",targets);
      return !h && !goalLink(c);
    });
  }
  // Sample the full usable radius (26 world units), not just the painted
  // center. A newly revealed goal must not cover an attractor the player
  // is expected to press; the normal start and finish guards stay intact.
  function startDisk(p,current,visit){
    const matrix=current.stage.getScreenCTM();
    if(!matrix)return false;
    const sample=(dx,dy)=>{
      const q=new DOMPoint(p.x+dx,p.y+dy).matrixTransform(matrix);
      const targets=document.elementsFromPoint(q.x,q.y);
      return visit(matching(q.x,q.y,"hover",targets),matching(q.x,q.y,"click",targets));
    };
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;if(!sample(26*Math.cos(a),26*Math.sin(a)))return false;
    }
    for(let y=-24;y<=24;y+=3)for(let x=-24;x<=24;x+=3){
      if(x*x+y*y<=26*26&&!sample(x,y))return false;
    }
    return true;
  }
  function sameStartPocket(from,to,current){
    const matrix=current.stage.getScreenCTM();
    if(!matrix)return false;
    const length=Math.hypot(to.x-from.x,to.y-from.y),steps=Math.max(1,Math.ceil(length));
    for(let i=0;i<=steps;i++){
      const t=i/steps,q=new DOMPoint(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t).matrixTransform(matrix);
      if(matching(q.x,q.y,"hover"))return false;
    }
    return true;
  }
  function refreshRevealedStart(current){
    if(scene!==current||rotatedAway||!routeBoard(current)||!current.start||trail.current()||ctrlActive())return;
    const pending=current.revealedStartTargets;
    if(!pending?.size)return;
    const revealed=new Set();
    for(const frame of pending)if(frame.last?.visible){revealed.add(frame.item);pending.delete(frame);}
    if(!revealed.size)return;
    const previous=current.start;
    // Only a newly visible authored goal can move the idle start. Usual
    // hazards remain where they are, and no active trace is relocated.
    let overlap=false;
    startDisk(previous,current,(hover,click)=>{
      if(revealed.has(hover)||revealed.has(click)){overlap=true;return false;}
      return true;
    });
    if(!overlap)return;
    const available=p=>p.x>=26&&p.y>=26&&p.x<=width-26&&p.y<=height-26&&
      safeWorld(p,current,26)&&sameStartPocket(previous,p,current)&&startDisk(p,current,(hover,click)=>!hover&&!goalLink(click));
    // Stay near the original anchor, in its same reachable region. Never
    // choose a start across a wall or relax the existing route threshold.
    const next=trail.nearby([previous],{width,height},available);
    if(next)current.start=next;
  }
  function mountStart(current,continuing=false){
    let table=anchorCache.get(slides);
    if(!table){
      table=trail.sourceMap(slides,finales[mode].credits,boardLevel,courses[mode].entrances,{width,height});
      anchorCache.set(slides,table);
    }
    const previous=trail.current()?.point;
    const local=continuing && previous?worldPoint(previous.x,previous.y,current):null;
    // These boards have different original handoff art in each edition.
    // BASE 11's button was moved inside the maze in 3.1.7; the classic
    // LITE entrance's lower corner sits next to its moving exit at 27 s,
    // so use the established incoming route from LITE 10 instead.
    const authored=mode==="base"&&seq===34?{x:69,y:651}:mode==="lite"&&seq===24?{x:98,y:492}:null;
    const anchors=[...(local?[local]:[]),...(authored?[authored]:[]),...(table.get(seq)||[])];
    // Legal alternate rooms without their own intro may have an off-stage
    // entry. Use the same authored entry anchor as their parent level.
    if(!anchors.length)for(const [id,n] of courses[mode].boards)if(n===boardLevel(seq)&&table.get(id))anchors.push(...table.get(id));
    if(!anchors.length)anchors.push({x:53,y:666});
    current.anchors=anchors;
    current.start=trail.nearby(anchors,{width,height},p=>safeWorld(p,current,9)) ??
      trail.nearby(anchors,{width,height},p=>safeWorld(p,current,2));
    current.marker=svg("g",{class:"touch-start-crystal","aria-hidden":"true","data-start-marker":""},current.stage);
    svg("circle",{r:24,fill:"#061f19",stroke:"#b3ffdb","stroke-width":3},current.marker);
    svg("path",{d:"M0 -15 12 0 0 15 -12 0Z",fill:"#a0ffd4",stroke:"#e7fff3","stroke-width":1.5},current.marker);
    const label=svg("text",{y:-31},current.marker);label.textContent="СТАРТ";
    styleStart(current);
  }
  function styleStart(current=scene){
    if(!current?.marker)return;
    refreshRevealedStart(current);
    const p=current.start;
    const idle=!trail.current()&&!ctrlActive();
    current.marker.style.display=p&&idle?"":"none";
    if(!p)return;
    current.marker.setAttribute("transform",`translate(${p.x} ${p.y})`);
    current.marker.setAttribute("data-start-x",String(p.x));
    current.marker.setAttribute("data-start-y",String(p.y));
    current.marker.querySelector("text").setAttribute("y",p.y<53?"44":"-31");
  }
  function nearStart(x,y){
    if(!scene?.start && scene?.anchors){
      scene.start=trail.nearby(scene.anchors,{width,height},p=>safeWorld(p,scene,2));
      styleStart();
    }
    const at=worldPoint(x,y),p=scene?.start;
    if(!p||!at||Math.hypot(at.x-p.x,at.y-p.y)>26)return false;
    const targets=document.elementsFromPoint(x,y);
    return !matching(x,y,"hover",targets)&&!goalLink(matching(x,y,"click",targets));
  }
  function finish(item,fromHover=false){
    transferringTrail=true;
    try{return act(fromHover?item.hover:item.click,item,fromHover);}
    finally{transferringTrail=false;}
  }
  function routeProbe(x,y,moving){
    const run=trail.current();
    if(!run&&!ctrlActive())return false;
    // One browser hit-stack per unchanged trajectory sample. Hover and click
    // keep their separate blocking/precedence rules. No spatial samples are
    // skipped, even for coalesced or rapid movement and moving obstacles.
    const targets=document.elementsFromPoint(x,y);
    const item=matching(x,y,"hover",targets),click=matching(x,y,"click",targets);
    if(run&&moving&&!run.moved){
      const p=worldPoint(x,y),start=run.origin;
      if(p&&start&&Math.hypot(p.x-start.x,p.y-start.y)>28)run.moved=true;
    }
    // A few original crystals have a hover trap on the same shape. A real
    // swept approach may use that crystal, but a separate front-most wall wins.
    const goal=goalLink(click) && (!item || item===click);
    if(moving&&run?.moved&&goal&&run.id!=="mouse"){
      run.point={x,y};
      return finish(click);
    }
    if(item&&advanceLink(item.hover)){
      if(goalLink(item,"hover")&&moving&&(run?.moved||ctrlActive())){
        if(run)run.point={x,y};
        return finish(item,true);
      }
      return false;
    }
    if(goal&&item===click&&(run?.moved||ctrlActive()))return false;
    return checkHover(x,y,item);
  }
  function startRoute(id,x,y){
    if(!nearStart(x,y)||performance.now()<blockedUntil||!trail.start(id,scene,{x,y}))return false;
    Object.assign(trail.current(),{origin:worldPoint(x,y),firstScreen:seq});
    cursor={x,y};armed=true;
    lastHover=null;
    styleStart();queueFrame();
    return true;
  }
  function abandonRoute(lose=false){
    const board=routeBoard();
    const active=trail.current();
    if(active)trail.reset();
    clearPointer();
    if(lose && board && active?.id==="mouse" && !ctrlActive()){
      if(mode==="hard"&&hardRun){defeat();return;}
      const level=boardLevel(seq);
      for(const [entrance,n] of courses[mode].entrances)if(n===level){show(entrance);return;}
      openLevels();
      return;
    }
    if(board&&active?.firstScreen&&seq!==active.firstScreen&&boardLevel(seq)===boardLevel(active.firstScreen)){
      show(active.firstScreen);
      return;
    }
    styleStart();
  }
  function syncPhone(){
    const blocked=touchDevice&&portrait.matches;
    if(blocked!==rotatedAway){
      rotatedAway=blocked;
      if(blocked){
        abandonRoute(false);
        suppressTouchClick=true;
      }
    }
    turnPhone.hidden=!blocked;
    gameSurface.inert=blocked;
  }
  function move(event) {
    if(rotatedAway||secondaryTouch(event))return;
    if(!scene)return;
    const point={x:event.clientX,y:event.clientY};
    if(!routeBoard()){
      if(event.pointerType==="touch"&&!event.buttons)return;
      cursor=point;
      if(scene.data.hasHover&&performance.now()>=blockedUntil){
        armed=true;checkHover(point.x,point.y);
      }
      return;
    }
    if(touchDevice && event.pointerType!=="touch")return;
    const id=event.pointerType==="touch"?event.pointerId:"mouse";
    if(id!=="mouse" && (!event.buttons || !trail.owns(id)))return;
    if(id==="mouse"&&!trail.current()&&!ctrlActive()){
      startRoute(id,point.x,point.y);
      return;
    }
    if(performance.now()<blockedUntil)return;
    if(id==="mouse"&&ctrlActive()){
      cursor=point;armed=true;
      routeProbe(point.x,point.y,true);
      queueRefraction();
      return;
    }
    const run=trail.current();
    if(!run || run.id!==id)return;
    const current=scene,box=viewport.getBoundingClientRect();
    const points=event.getCoalescedEvents?.()||[];
    const samples=points.length?Array.from(points,e=>({x:e.clientX,y:e.clientY})):[];
    const last=samples.at(-1);
    if(!last||last.x!==point.x||last.y!==point.y)samples.push(point);
    for(const next of samples){
      const prev=run.point;
      if(prev.x===next.x&&prev.y===next.y)continue;
      cursor=next;
      armed=true;
      trackMovement(prev,next,box.width/width);
      sweepHover(prev,next,box,(x,y)=>routeProbe(x,y,true));
      if(scene!==current || trail.current()!==run)return;
      run.point=next;
      const world=worldPoint(next.x,next.y,scene);
      if(!world||world.x<0||world.y<0||world.x>width||world.y>height){
        abandonRoute(id==="mouse");
        return;
      }
    }
    queueRefraction();
  }
  window.addEventListener("pointermove",move,{passive:true});
  window.addEventListener("pointerout",event=>{
    if(!event.relatedTarget&&!secondaryTouch(event)&&event.pointerType!=="touch")abandonRoute(true);
  });
  window.addEventListener("pointerup",event=>{
    if(event.pointerType!=="touch"||!event.isPrimary)return;
    const owned=trail.owns(event.pointerId)||trail.locked()===event.pointerId;
    if(trail.owns(event.pointerId))abandonRoute(false);
    trail.end(event.pointerId);
    if(owned){
      suppressTouchClick=true;
      clearPointer();
      styleStart();
    }
  });
  window.addEventListener("pointercancel",event=>{
    if(secondaryTouch(event))return;
    if(event.pointerType==="touch"){
      if(trail.owns(event.pointerId))abandonRoute(false);
      trail.end(event.pointerId);
      suppressTouchClick=true;
    }else abandonRoute(true);
  });
  window.addEventListener("resize",()=>{
    if(touchDevice)abandonRoute(false);
    syncPhone();
    if(scene?.revealedStartTargets?.size)styleStart(scene);
    drawRefraction();
  });
  portrait.addEventListener("change",syncPhone);
  const lostFocus=()=>{abandonRoute(!touchDevice);resetControl();};
  window.addEventListener("blur",lostFocus);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)lostFocus();});
  viewport.addEventListener("pointerdown",event=>{
    if(rotatedAway||secondaryTouch(event))return;
    if(event.pointerType==="touch"){
      // A fresh primary contact after a physical release starts a new route;
      // the completion contact cannot flow into the following level.
      if(trail.locked()!==null)trail.releaseLock();
      suppressTouchClick=false;
    }else if(!touchDevice)suppressTouchClick=false;
    if(routeBoard()){
      if(touchDevice && event.pointerType!=="touch")return;
      if(event.pointerType==="touch"){
        if(startRoute(event.pointerId,event.clientX,event.clientY)){
          try{viewport.setPointerCapture(event.pointerId);}catch{}
        }
      }else startRoute("mouse",event.clientX,event.clientY);
      return;
    }
    cursor={x:event.clientX,y:event.clientY};
    drawRefraction();
  });
  viewport.addEventListener("click",event=>{
    if(rotatedAway||!scene)return;
    if(suppressTouchClick){
      suppressTouchClick=false;
      return;
    }
    if(musicBlocked && !muted)playMusic();
    const item=matching(event.clientX,event.clientY,"click");
    if(routeBoard()){
      if(!item)return;
      if(goalLink(item)){
        if(!touchDevice && (ctrlActive() || trail.current()?.id==="mouse" && trail.current().moved &&
           Math.hypot(event.clientX-trail.current().point.x,event.clientY-trail.current().point.y)<=3))finish(item);
        return;
      }
      // Preserve explicit animated puzzle controls, not the decorative
      // full-board compatibility click that used to end mobile runs.
      if(item.trigger)trigger(item.id);
      if(!touchDevice&&!item.trigger&&item.click && item.click.dest!=="media"&&!advanceLink(item.click))act(item.click,item);
      return;
    }
    cursor={x:event.clientX,y:event.clientY};
    if(item){
      const anim=trigger(item.id);
      if(!act(item.click,item) && !anim && scene?.data.advance)show(seq+1);
    }else if(!trigger("stage") && scene?.data.advance)show(seq+1);
  });
  document.addEventListener("keydown",event=>{
    if(rotatedAway)return;
    if(event.key==="Control"&&!touchDevice){
      const fresh=heldControlKeys.size===0&&!event.repeat;
      heldControlKeys.add(event.code);
      if(fresh&&routeBoard()&&attempt){
        ctrlScope=attempt;
        controlDown=true;
        attempt.usedCtrl=true;
        protect(true);
        styleStart();
      }
    }
    if(event.code==="KeyM" && !event.repeat){
      muted=!muted;
      if(muted){musicRequest++;musicAudio.pause();clearEffects();soundButton.hidden=false;}
      else enableSound();
      soundButton.setAttribute("aria-pressed",String(muted));
    }
    if(event.key==="Escape" && shell.page()!=="home"){openHome();return;}
    const item=event.target.closest?.(".action");
    if(item && (event.key==="Enter" || event.key===" ")){
      const node=scene?.items.get(item.dataset.shape)?.item;
      if(node){
        event.preventDefault();
        if(musicBlocked && !muted)playMusic();
        trigger(node.id);
        if(!routeBoard() || ctrlActive())act(node.click,node);
      }
    }
  });
  document.addEventListener("keyup",event=>{
    if(event.key!=="Control")return;
    heldControlKeys.delete(event.code);
    if(!heldControlKeys.size){
      const wasBypassed=ctrlScope!==null;
      ctrlScope=null;
      controlDown=false;
      protect(false);
      if(wasBypassed)abandonRoute(false);
      else styleStart();
    }
  });
  function switchMode(next){
    if(shell.page()!=="home" || next!=="base" && !Object.hasOwn(editionSources,next))return;
    if(next===mode){
      if(modeReady)playMenuMusic();
      else prepareMode();
      return;
    }
    stopMusic();
    clearEffects();
    resetControl();
    mode=next;
    modeReady=false;
    pendingPlay=false;
    shell.setMode(mode);
    prepareMode();
  }
  function syncSavedSettings(key=null){
    if(!profile.refreshSettings(key))return;
    shell.syncSettings();
    refreshSettings();
  }
  window.addEventListener("storage",event=>{
    syncSavedSettings(event.key);
    shell.update();
  });
  window.addEventListener("pageshow",()=>syncSavedSettings());
  syncPhone();
  shell.setMode(mode);
  if(Object.hasOwn(editionSources,legacyMode))switchMode(legacyMode);
  else openHome(false);
})();
