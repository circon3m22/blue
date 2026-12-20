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
  const HARD_ENTRANCE=5,HARD_LEVEL_11=26;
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
  let scene, seq=0, serial=0, cursor=null, armed=false, lastHover=null, blockedUntil=0, framePending=false;
  let refractionFramePending=false;
  const musicAudio=new Audio();
  musicAudio.preload="auto";
  let music, musicRequest=0, musicBlocked=false, muted=false;
  const sfx=new Map();
  const heldControlKeys=new Set();
  let protectedCursor=false,controlDown=false,attempt;
  let hardRun=false;
  let hardWon=false,hardElevenTouchRelease=null;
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
    if(current.data.hasHover && armed && cursor && now>=blockedUntil)checkHover(cursor.x,cursor.y);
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
    hardElevenTouchRelease=null;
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
    recordTransition(next);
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
    svg("image",{href:type?.bg??data.bg,width,height,class:"visual"},artwork);
    for(const item of data.shapes)mount(item,artwork,current);
    schedule(data.effects,current,0);
    for(const frame of current.dynamic)render(frame,0);
    armed=false;
    lastHover=null;
    blockedUntil=performance.now()+transitions(old,current);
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
  function noteControl(){
    controlDown=true;
    if(attempt)attempt.usedCtrl=true;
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
    schedule(group,scene,now,id);
    return true;
  }
  function matching(x,y,kind) {
    if(!scene)return null;
    for(const target of document.elementsFromPoint(x,y)) {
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
  function checkHover(x,y) {
    const item=matching(x,y,"hover");
    if(!item){lastHover=null;return false;}
    const destination=item.hover.dest;
    if(protectedCursor && (destination==="previous" || typeof destination==="number" && destination<=seq))return false;
    if(lastHover===item.id)return false;
    lastHover=item.id;
    return act(item.hover,item,true);
  }
  function sweepHover(start,end,box) {
    const dx=end.x-start.x,dy=end.y-start.y;
    let from=0,to=1;
    for(const [origin,delta,min,max] of [[start.x,dx,box.left,box.right],[start.y,dy,box.top,box.bottom]]){
      if(!delta){
        if(origin<min || origin>max)return;
        continue;
      }
      const enter=(min-origin)/delta,leave=(max-origin)/delta;
      from=Math.max(from,Math.min(enter,leave));
      to=Math.min(to,Math.max(enter,leave));
    }
    if(from>to)return;
    const stepSize=Math.min(1,box.width/width);
    if(stepSize<=0)return;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)*(to-from)/stepSize));
    for(let i=from>0?0:1;i<=steps;i++){
      const t=from+(to-from)*i/steps;
      if(checkHover(start.x+dx*t,start.y+dy*t))break;
    }
  }
  function move(event) {
    if(secondaryTouch(event) || event.pointerType==="touch" && !event.buttons)return;
    if(event.ctrlKey)noteControl();
    else if(event.pointerType==="mouse")controlDown=heldControlKeys.size>0;
    const point={x:event.clientX,y:event.clientY};
    if(!scene) {cursor=point;return;}
    const box=viewport.getBoundingClientRect();
    const last=reprojectCursor(cursor,box);
    cursor={...point,box};
    if(event.pointerType==="mouse" && event.ctrlKey!==protectedCursor)protect(event.ctrlKey);
    queueRefraction();
    if(last&&last.x===point.x&&last.y===point.y)return;
    if(!scene.data.hasHover)return;
    armed=true;
    if(performance.now()<blockedUntil){
      queueFrame();
      return;
    }
    trackMovement(last,point,box.width/width);
    if(last && (mode==="hard" || !profile.settings().proclick))sweepHover(last,point,box);
    else checkHover(point.x,point.y);
  }
  function secondaryTouch(event) {
    // One finger owns the maze cursor. Never sweep a line between two fingers.
    return event.pointerType==="touch" && !event.isPrimary;
  }
  function reprojectCursor(point,box) {
    const from=point?.box;
    if(!from || !from.width || !from.height || !box.width || !box.height ||
       from.left===box.left && from.top===box.top && from.width===box.width && from.height===box.height)return point;
    // Keep the last board-relative position when orientation changes. HARD
    // must still sweep from it, even on the first move in the new viewport.
    return {x:box.left+(point.x-from.left)*box.width/from.width,
      y:box.top+(point.y-from.top)*box.height/from.height,box};
  }
  window.addEventListener("pointermove",move,{passive:true});
  window.addEventListener("pointerout",event=>{if(!secondaryTouch(event) && !event.relatedTarget)clearPointer();});
  window.addEventListener("pointerup",event=>{
    if(event.pointerType!=="touch" || !event.isPrimary)return;
    hardElevenTouchRelease=scene && mode==="hard" && hardRun && seq===HARD_LEVEL_11
      ?{scene,x:event.clientX,y:event.clientY,time:performance.now()}:null;
    clearPointer();
  });
  window.addEventListener("pointercancel",event=>{
    if(secondaryTouch(event))return;
    hardElevenTouchRelease=null;
    clearPointer();
  });
  window.addEventListener("resize",()=>{
    if(!scene || !cursor)return;
    cursor=reprojectCursor(cursor,viewport.getBoundingClientRect());
    drawRefraction();
  });
  window.addEventListener("blur",resetControl);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)resetControl();});
  viewport.addEventListener("pointerdown",event=>{
    if(secondaryTouch(event))return;
    hardElevenTouchRelease=null;
    if(event.ctrlKey)noteControl();
    cursor={x:event.clientX,y:event.clientY,box:viewport.getBoundingClientRect()};
    if(event.pointerType==="touch" && scene?.data.hasHover){
      armed=true;
      queueFrame();
    }
    drawRefraction();
  });
  viewport.addEventListener("click",event=>{
    const release=hardElevenTouchRelease;
    hardElevenTouchRelease=null;
    if(!scene)return;
    if(event.ctrlKey)noteControl();
    cursor={x:event.clientX,y:event.clientY,box:viewport.getBoundingClientRect()};
    if(musicBlocked && !muted)playMusic();
    const item=matching(event.clientX,event.clientY,"click");
    if(item){
      // A short touch gesture may emit a click on the legacy full-board
      // restart layer. WebKit can label that click as mouse, so also match
      // the immediately preceding primary touch release on this same board.
      if(mode==="hard" && hardRun && seq===HARD_LEVEL_11 && item.id==="4" && item.click?.dest===1 &&
         (event.pointerType==="touch" || event.sourceCapabilities?.firesTouchEvents ||
          release && release.scene===scene && performance.now()-release.time<=350 &&
          Math.hypot(event.clientX-release.x,event.clientY-release.y)<=4))return;
      const anim=trigger(item.id);
      if(!act(item.click,item) && !anim && scene?.data.advance)show(seq+1);
    }else if(!trigger("stage") && scene?.data.advance)show(seq+1);
  });
  document.addEventListener("keydown",event=>{
    if(event.key==="Control" || event.ctrlKey)noteControl();
    if(event.key==="Control"){
      heldControlKeys.add(event.code);
      protect(true);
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
        act(node.click,node);
      }
    }
  });
  document.addEventListener("keyup",event=>{
    if(event.key!=="Control")return;
    heldControlKeys.delete(event.code);
    controlDown=heldControlKeys.size>0 || event.ctrlKey;
    protect(controlDown);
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
  shell.setMode(mode);
  if(Object.hasOwn(editionSources,legacyMode))switchMode(legacyMode);
  else openHome(false);
})();
