"use client";
import {ignoreGameKey} from "./game-input-guard";
import {DamagePulse,useDamagePulse} from "./damage-pulse";
import {DamageHealthTracker} from "./damage-pulse-state";
import {encounteredSahurs,type SahurKind} from "./sahur-journal";
import {refreshControlBackdrops} from "./game-control-backdrop";
import {getGraphicsQuality,graphicsModes} from "./graphics-quality";
import {useGraphicsQuality} from "./use-graphics-quality";
import {useEffect,useMemo,useRef,useState,type MouseEvent as ReactMouseEvent} from "react";
import {AdventureRenderer,AdventureScene} from "./adventure-artwork";
import {AdventureWeaponArt} from "./adventure-level-art";
import {DungeonMap} from "./dungeon-menu";
import {GameModal} from "./game-modal";
import {GameControlSurface} from "./game-control-surface";
import {GamePlayHud,pauseGestureClickWasHandled,secondaryPauseGesture} from "./game-play-hud";
import {HeldGamePointer,observeControlOrientation} from "./joystick-release";
import {CoopGameControls} from "./coop-controls";
import {CoopEngine,type CoopSnapshot} from "./coop-engine";
import {CoopInputInbox,COOP_INPUT_MS,COOP_STATE_MS,COOP_STALE_MS,idleCoopControls,type CoopRoom} from "./coop-protocol";
import {packCoopSnapshot,unpackCoopSnapshot} from "./coop-wire";
import {CoopAutoAdvance,nextCoopRoute} from "./coop-progression";
import {CoopHostMotion,CoopLocalMotion,CoopSnapshotBuffer,CoopRemotePose} from "./coop-motion";
import {coopWorldKey,type CoopSession} from "./coop-session";
import {prepareHostWorld,type HostWorldWriter,type WorldWriteStatus} from "./coop-world-storage";
import {GuestRestoreGate,HostRestoreGate,readRestoreMark} from "./coop-restore-gate";
import type {ThemeId} from "./cosmetic-engine";
import {ADVENTURE_WEAPONS,type AdventureWeapon} from "./adventure-levels";
import type {AdventureSound} from "./adventure-engine";
import {runnerFramePainted,runnerFrameRateActive} from "./frame-rate";
import {FramePaintLimiter,type FpsLimit,type WorldGraphicsMode} from "./render-preferences";

import {useDesktopMode,DesktopControlGuide} from "./desktop-experience";

type Hud={hp:number;otherHp:number;room:number;otherRoom:number;cleared:number;phase:string;dodgeReady:boolean;revive:number;down:boolean;waiting:boolean;weapon:AdventureWeapon;objective:string;interaction:string;energyReady:boolean;cape:boolean;notice:string};
export function CoopGame({seenSahurs=[],onDiscoverSahur,session,room,theme,fpsLimit,worldGraphics,onLeave,onSound,busyLeaving=false,balance=0,onDetach}:{seenSahurs?:readonly SahurKind[];onDiscoverSahur?:(kind:SahurKind)=>void;balance?:number;busyLeaving?:boolean;session:CoopSession;room:CoopRoom;theme:ThemeId;fpsLimit:FpsLimit;worldGraphics:WorldGraphicsMode;onLeave:()=>void;onSound:(sound:AdventureSound)=>void;onDetach:()=>void}){
 const {desktop,ultra}=useDesktopMode();
 const graphicsQuality=useGraphicsQuality();
 const mousePosition=useRef<{x:number;y:number}|null>(null);
 const {ref:damageRef,pulse:pulseDamage}=useDamagePulse();
 const discovered=useRef(new Set(seenSahurs)),discoverRef=useRef(onDiscoverSahur);
 useEffect(()=>{discoverRef.current=onDiscoverSahur;for(const kind of seenSahurs)discovered.current.add(kind);},[onDiscoverSahur,seenSahurs]);
 const slot=session.slot,other=slot===0?1:0,round=room.round,worldKey=coopWorldKey(room);
 const controls=useRef(idleCoopControls()),remote=useRef(new CoopInputInbox());
 const [heldTouchIds]=useState(()=>new Set<number>());
 const [pausePointer]=useState(()=>new HeldGamePointer());
 const pauseClickPointer=useRef<number|null>(null);
 const soundRef=useRef(onSound);useEffect(()=>{soundRef.current=onSound;},[onSound]);
 const sceneCoop=useMemo(()=>({slot,self:slot===0?room.host_name:room.guest_name??"Напарник",partner:slot===0?room.guest_name??"Напарник":room.host_name}),[slot,room.host_name,room.guest_name]);
 const [engine]=useState(()=>new CoopEngine(room.seed,room.round,onSound,room));
 const mustRestore=slot===0&&session.requiresHostCheckpoint(room);
 const [restoreGate]=useState(()=>mustRestore?new HostRestoreGate(round,room.seed):null);
 const writerRef=useRef<HostWorldWriter|null>(null);
 const [checkpoint,setCheckpoint]=useState<"loading"|"ready"|"missing"|"conflict"|"superseded">(slot===0?"loading":"ready");
 const [storageStatus,setStorageStatus]=useState<WorldWriteStatus>("unavailable");
 const [retrySnapshot,setRetrySnapshot]=useState(0);
 const [restoreWaiting,setRestoreWaiting]=useState(mustRestore);
 const [restoreTimeout,setRestoreTimeout]=useState(false);
 const [guestRestore]=useState(()=>new GuestRestoreGate());
 const [guestRecovery,setGuestRecovery]=useState<"waiting"|"missing"|null>(null);
 const hostReady=checkpoint==="ready";
 useEffect(()=>{
  if(slot!==0)return;
  let active=true;
  const stillCurrent=()=>{const current=session.snapshot().room;return active&&current?.status==="playing"&&current.id===room.id&&current.round===round&&current.seed===room.seed;};
  void prepareHostWorld({owner:session.userId,room,engine,mustRestore,stillCurrent}).then(result=>{
   if(!stillCurrent()){if(result.kind==="ready")result.writer.dispose();return;}
   if(result.kind!=="ready"){setCheckpoint(result.kind);return;}
   engine.applySnapshot(result.state);writerRef.current=result.writer;setStorageStatus(result.status);setCheckpoint("ready");
  });
  return()=>{active=false;writerRef.current?.dispose();writerRef.current=null;};
 },[engine,session,worldKey,round,slot,mustRestore,retrySnapshot]); // eslint-disable-line react-hooks/exhaustive-deps -- worldKey identifies the exact server-confirmed room/round
 useEffect(()=>{
  if(slot!==0||(checkpoint!=="missing"&&checkpoint!=="conflict")||!restoreGate)return;
  const report=()=>session.send({type:"restore-missing",seed:room.seed,nonce:restoreGate.nonce});
  report();const timer=setInterval(report,500);return()=>clearInterval(timer);
 },[slot,checkpoint,session,restoreGate,room.seed]);
 const svg=useRef<SVGSVGElement>(null);
 const [paused,setPaused]=useState(false),[map,setMap]=useState(false),[leaving,setLeaving]=useState(false);
 const localPaused=useRef(false),mapRef=useRef(false),leavingRef=useRef(false),latestSnapshot=useRef(-Infinity);
 const fpsRef=useRef(fpsLimit);useEffect(()=>{fpsRef.current=fpsLimit;},[fpsLimit]);
 const inputApi=useMemo(()=>({set:(patch:Partial<ReturnType<typeof idleCoopControls>>)=>{if(patch.attack===true&&!controls.current.attack)controls.current.attackPress=(controls.current.attackPress??0)+1;if(patch.interact===true&&!controls.current.interact)controls.current.action++;Object.assign(controls.current,patch);},dodge:()=>{controls.current.dodge++;},energy:()=>{controls.current.energy++;}}),[]);
 const [hud,setHud]=useState<Hud>({hp:3,otherHp:3,room:0,otherRoom:0,cleared:0,phase:"paused",dodgeReady:true,revive:0,down:false,waiting:true,weapon:engine.weapon,objective:engine.coopObjective,interaction:"Действие / помощь · E",energyReady:true,cape:false,notice:""});
 const pause=()=>{pausePointer.release();if(engine.phase==="won"||engine.phase==="dead")return;controls.current.paused=true;localPaused.current=true;setPaused(true);};
 const resume=()=>{pausePointer.release();controls.current.paused=false;localPaused.current=false;setPaused(false);setMap(false);mapRef.current=false;};
 useEffect(()=>{
  if(!hostReady)return;
  let active=true;
  engine.syncAttackPress(slot,controls.current);
  controls.current.weapon=engine.actors[slot].weapon;controls.current.energy=engine.actors[slot].energySerial;controls.current.action=engine.actors[slot].actionSerial;
  let sequence=0,stateAt=0,inputAt=0,hudAt=0,saveAt=0,previous=0,frame=0,lastSeq=0;
  let current:CoopSnapshot|null=null;
  const progression=new CoopAutoAdvance();
  let localMotion=new CoopLocalMotion(),buffer=new CoopSnapshotBuffer();
  const remotePose=new CoopRemotePose();
  const clearGuestPrediction=()=>{localMotion=new CoopLocalMotion();buffer=new CoopSnapshotBuffer();correction={x:0,y:0};};
  const releaseGuestInput=()=>{Object.assign(controls.current,{x:0,y:0,attack:false,interact:false});delete controls.current.aim;mousePosition.current=null;};
  let hostMotion=new CoopHostMotion();
  let correction={x:0,y:0},peerEpoch="";
  const retiredPeerEpochs=new Set<string>();
  const clientId=crypto.randomUUID();
  const damageHealth=new DamageHealthTracker();if(slot===0)damageHealth.sample(engine.actors[slot].player.hp);
 const receive=session.onPacket(packet=>{
   if(packet.round!==round)return;
   if(slot===0&&remote.current.fresh(performance.now())&&remote.current.controls.paused&&restoreGate?.accept(packet,peerEpoch)){
    hostMotion=new CoopHostMotion();engine.guestOwnsMovement=false;
    setRestoreWaiting(false);setRestoreTimeout(false);
   }
   if(slot===0&&packet.type==="input"&&typeof packet.clientId==="string"&&/^[0-9a-f-]{36}$/i.test(packet.clientId)&&!retiredPeerEpochs.has(packet.clientId)){const freshClient=peerEpoch!==packet.clientId;if(freshClient){if(peerEpoch){retiredPeerEpochs.add(peerEpoch);if(retiredPeerEpochs.size>64)retiredPeerEpochs.delete(retiredPeerEpochs.values().next().value!);}peerEpoch=packet.clientId;remote.current=new CoopInputInbox();hostMotion=new CoopHostMotion();engine.guestOwnsMovement=false;}if(remote.current.accept(packet.seq,packet.controls,performance.now())){if(freshClient){engine.syncAttackPress(1,remote.current.controls);remote.current.lastDodge=remote.current.controls.dodge;engine.actors[1].energySerial=remote.current.controls.energy;engine.actors[1].actionSerial=remote.current.controls.action;}if((!restoreGate||restoreGate.acknowledged)&&!localPaused.current&&!remote.current.controls.paused&&engine.actors[1].player.hp>0&&engine.phase==="playing")hostMotion.accept(engine,packet.motion,performance.now());}}
   if(slot===1&&packet.type==="restore-missing"){
    const mark=readRestoreMark({nonce:packet.nonce,seed:packet.seed,phase:"waiting"},room.seed);
    if(mark&&guestRestore.missing(mark,performance.now()-latestSnapshot.current>=COOP_STALE_MS)){setGuestRecovery("missing");clearGuestPrediction();releaseGuestInput();}
   }
   if(slot===1&&packet.type==="state"){
    const state=unpackCoopSnapshot(packet.world,engine);if(!state||state.seq<=lastSeq)return;
    const mark=readRestoreMark(packet.restore,room.seed);
    if(packet.restore!==undefined&&!mark)return;
    if(mark?.phase==="waiting"&&state.phase!=="paused"&&state.phase!=="won"&&state.phase!=="dead")return;
    const wasPending=guestRestore.pending,acceptance=guestRestore.accept(mark);
    if(acceptance==="reject")return;
    const waitingMark=acceptance==="waiting"&&!!mark;
    if(waitingMark){setGuestRecovery("waiting");clearGuestPrediction();releaseGuestInput();}
    if(acceptance==="ready"&&wasPending){setGuestRecovery(null);clearGuestPrediction();releaseGuestInput();}
    if(damageHealth.sample(state.actors[slot].player.hp))pulseDamage();
    lastSeq=state.seq;const before={...engine.actors[1].player},first=current===null;
    current=state;latestSnapshot.current=performance.now();buffer.push(state,latestSnapshot.current);
    const revision=packet.motionVersion===1?(packet.motionClientId===clientId&&Number.isSafeInteger(packet.motionRevision)&&Number(packet.motionRevision)>=0?Number(packet.motionRevision):0):null;
    if(waitingMark){
     engine.applySnapshot(state);
     // Acknowledge only a valid, newly accepted authoritative snapshot, not
     // a prediction or any guest-generated world data.
     session.send({type:"restore-ack",nonce:mark.nonce,seed:mark.seed,seq:state.seq,clientId});
    }else localMotion.reconcile(engine,state,revision);
    if(!waitingMark&&Array.isArray(packet.sounds))for(const sound of packet.sounds.slice(0,8))if(["knock","punch","hit","dodge","shot","defeat","door","win","coin","heal","revive","blast","arc","shotgun"].includes(sound))soundRef.current(sound);
    const authoritative=engine.actors[1].player;
    const age=Math.min(.15,session.snapshot().latency/2000);
    const n=Math.max(1,Math.hypot(controls.current.x,controls.current.y)),actor=state.actors[1],vx=actor.dodgeTime>0?actor.dodgeX*440:controls.current.x/n*154,vy=actor.dodgeTime>0?actor.dodgeY*440:controls.current.y/n*154;
    const target={x:authoritative.x+vx*age,y:authoritative.y+vy*age};
    if(waitingMark||revision!==null)correction={x:0,y:0};
    else if(!first&&state.phase==="playing"&&authoritative.hp>0&&Math.hypot(before.x-target.x,before.y-target.y)<100&&engine.canStand(before.x,before.y)){
      correction={x:target.x-before.x,y:target.y-before.y};authoritative.x=before.x;authoritative.y=before.y;
    }else correction={x:0,y:0};
   }
  });
  const element=svg.current;if(!element)return receive;
  const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
  let renderQuality=element.getAttribute("data-render-quality")??getGraphicsQuality();
  let renderer=new AdventureRenderer(element,motion.matches||renderQuality==="low",desktop);
  const limiter=new FramePaintLimiter();
  const resize=()=>{const r=element.getBoundingClientRect();renderer.resize(r.width,r.height);};
  const changeMotion=()=>{renderer.dispose();renderer=new AdventureRenderer(element,motion.matches||renderQuality==='low',desktop);resize();};
  motion.addEventListener('change',changeMotion);
    const frameRateOwner=Symbol('coop');
  const observer=new ResizeObserver(resize);observer.observe(element);resize();runnerFrameRateActive(true,frameRateOwner);
  const tick=(now:number)=>{
   const visibleQuality=element.getAttribute("data-render-quality");
   if(visibleQuality&&visibleQuality!==renderQuality){renderQuality=visibleQuality;renderer.dispose();renderer=new AdventureRenderer(element,motion.matches||renderQuality==="low",desktop);resize();}
   const before=performance.now(),dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;
   const connection=session.snapshot();
   const linked=connection.connected&&connection.peerOnline&&connection.peerVisible&&connection.error==="";
   const pointer=mousePosition.current;if(pointer){const p=renderer.worldPoint(pointer.x,pointer.y),a=engine.actors[slot],target=engine.enemies.filter(e=>e.hp>0&&e.awake!==false&&e.room===a.room&&Math.abs(e.x-p.x)<32&&p.y>e.y-108&&p.y<e.y+8).sort((a,b)=>b.y-a.y)[0];controls.current.aim=Math.atan2((target?.y??p.y)-a.player.y,(target?.x??p.x)-a.player.x);}
   const c=controls.current;c.paused=localPaused.current||document.hidden||leavingRef.current||Boolean(guestRestore.pending);
   const recovering=slot===0&&Boolean(restoreGate&&!restoreGate.acknowledged);
   if(now-inputAt>=COOP_INPUT_MS){
    inputAt=now;
    if(slot===1)session.send({type:"input",seq:++sequence,controls:{...c},clientId,...(current?{motion:localMotion.packet(engine.actors[1])}:{})});
   }
   let waiting=!linked;
   if(slot===0){
    // Guest input has its own deadline, independent of the socket heartbeat.
    const peer=remote.current;
    waiting=waiting||!peer.fresh(now);
    if(waiting||c.paused||peer.controls.paused||recovering){engine.syncAttackPress(0,c);engine.syncAttackPress(1,peer.controls);engine.pause();engine.clearControls();}
    else if(!["dead","won"].includes(engine.phase)){
      engine.resume();engine.setControls(0,c,c.dodge>hostDodge);hostDodge=c.dodge;
      engine.setControls(1,peer.controls,peer.takeDodge());engine.advance(dt);
    }
    if(damageHealth.sample(engine.actors[slot].player.hp))pulseDamage();
    hostMotion.syncLife(engine);
    if(restoreGate?.tick(now,linked&&!document.hidden))setRestoreTimeout(true);
    if(now-stateAt>=COOP_STATE_MS){stateAt=now;const world=engine.snapshot();
      if(restoreGate&&linked)restoreGate.sent(world.seq);
      session.send({type:"state",world:packCoopSnapshot(world),sounds:engine.drainSounds(),motionVersion:1,...(hostMotion.active?{motionClientId:peerEpoch,motionRevision:hostMotion.revision}:{}),...(restoreGate?{restore:restoreGate.mark()}:{})});
      if(now-saveAt>1000){saveAt=now;void writerRef.current?.save(world).then(status=>{
       if(!active)return;
       if(status==="superseded"){session.dispose();setCheckpoint("superseded");}
       else if(status)setStorageStatus(status);
      });}
    }
   }else{
    waiting=waiting||now-latestSnapshot.current>COOP_STALE_MS||Boolean(guestRestore.pending);
    if(!waiting&&!c.paused&&engine.phase==="playing"){
      engine.predict(1,c,dt);localMotion.record(engine.actors[1],now);
      const a=engine.actors[1].player,factor=Math.min(1,dt*12),dx=correction.x*factor,dy=correction.y*factor;
      if(engine.canStand(a.x+dx,a.y+dy)){a.x+=dx;a.y+=dy;}correction.x-=dx;correction.y-=dy;
      engine.time+=dt;engine.effects.step(dt);
    }
    const interpolation=buffer.sample(now);
    if(interpolation&&!guestRestore.pending){
      const {t,prev,next}=interpolation;
      const a=engine.actors[0],b=prev.actors[0],d=next.actors[0];a.player.x=b.player.x+(d.player.x-b.player.x)*t;a.player.y=b.player.y+(d.player.y-b.player.y)*t;a.walkDistance=b.walkDistance+(d.walkDistance-b.walkDistance)*t;a.player.angle=b.player.angle+Math.atan2(Math.sin(d.player.angle-b.player.angle),Math.cos(d.player.angle-b.player.angle))*t;
      engine.enemies.forEach((e,i)=>{const b=prev.enemies[i],d=next.enemies[i];e.x=b.x+(d.x-b.x)*t;e.y=b.y+(d.y-b.y)*t;e.walkDistance=b.walkDistance+(d.walkDistance-b.walkDistance)*t;e.angle=b.angle+Math.atan2(Math.sin(d.angle-b.angle),Math.cos(d.angle-b.angle))*t;});
      engine.bullets.forEach((b,i)=>{const p=prev.bullets[i],n=next.bullets[i];if(p.active&&n.active&&p.life>=n.life){b.x=p.x+(n.x-p.x)*t;b.y=p.y+(n.y-p.y)*t;}});
    }
   }
   if(!document.hidden&&limiter.due(now,fpsRef.current)){
    const companion=engine.companion(other);
    if(slot===0)companion.player=remotePose.sample(companion.player,dt);
    engine.forPlayer(slot,()=>renderer.paint(engine,false,companion));
    refreshControlBackdrops(element);
    runnerFramePainted(now,performance.now()-before);
   }
   if(!recovering&&engine.phase==="won"&&(localPaused.current||mapRef.current)){
    localPaused.current=false;mapRef.current=false;c.paused=document.hidden||leavingRef.current;setPaused(false);setMap(false);
   }
   if(progression.due(now,slot===0&&!recovering&&engine.phase==="won"&&nextCoopRoute(room.mode,room.level_id)!==null&&linked&&!c.paused&&!remote.current.controls.paused&&!leavingRef.current&&!connection.busy)){
    void session.advance(round).then(success=>progression.settle(success,performance.now()));
   }
   if(now-hudAt>=100){hudAt=now;const a=engine.actors[slot],b=engine.actors[other];
    if(!waiting&&!recovering&&engine.phase==="playing")for(const kind of encounteredSahurs(engine.enemies,a.room,a.player))if(!discovered.current.has(kind)){discovered.current.add(kind);discoverRef.current?.(kind);}
    const next:Hud={hp:a.player.hp,otherHp:b.player.hp,room:a.room,otherRoom:b.room,cleared:engine.cleared.filter(Boolean).length,phase:engine.phase,dodgeReady:a.dodgeCooldown<=0,revive:Math.max(a.reviveProgress,b.reviveProgress),down:a.player.hp<=0,waiting,weapon:a.weapon,objective:engine.coopObjective,interaction:engine.forPlayer(slot,()=>engine.coopInteraction),energyReady:a.energyCooldown<=0,cape:a.equipment.accessory==="cape",notice:(engine.dungeon?.noticeUntil??0)>engine.time?engine.dungeon!.notice:""};
    setHud(previous=>(Object.keys(next) as (keyof Hud)[]).every(key=>Object.is(previous[key],next[key]))?previous:next);
   }
   frame=requestAnimationFrame(tick);
  };
  let hostDodge=0;
  frame=requestAnimationFrame(tick);
  return()=>{active=false;cancelAnimationFrame(frame);renderer.dispose();observer.disconnect();motion.removeEventListener('change',changeMotion);receive();controls.current=idleCoopControls();engine.clearControls();runnerFrameRateActive(false,frameRateOwner);};
 },[engine,session,worldKey,round,slot,other,room.mode,room.level_id,pulseDamage,desktop,hostReady,restoreGate,guestRestore]);
 // Local view changes never advance the host simulation.
 const view=engine.forPlayer(slot,()=>engine.view());
 const recovering=restoreWaiting||guestRecovery!==null;
 const terminal=hud.phase==="dead"||hud.phase==="won",blocked=recovering||hud.waiting||paused||map||hud.phase==="paused"||terminal||hud.down;
 const connection=session.snapshot();
 const names=[room.host_name,room.guest_name??"Напарник"];
 const status=guestRecovery==="missing"?"На устройстве ведущего нет копии этой вылазки. Ждём его решения.":guestRecovery==="waiting"?"Ведущий восстанавливает сохранённое состояние. Ждём подтверждения…":restoreWaiting?(restoreTimeout?"Напарник не подтвердил восстановление. Проверьте версии игры или повторите вылазку через комнату.":"Восстанавливаем последнее сохранённое состояние. Ждём подтверждения напарника…"):connection.error||(!connection.connected?"Восстанавливаем соединение…":!connection.peerOnline?"Ждём подключения напарника…":!connection.peerVisible?"Напарник свернул игру. Ждём возвращения…":hud.waiting?"Синхронизируем игру…":!paused&&hud.phase==="paused"?"Напарник поставил игру на паузу":"");
 const chromeHidden=paused||map||leaving||hud.waiting||hud.phase!=="playing"||Boolean(status);
 const nextRoute=nextCoopRoute(room.mode,room.level_id);
 const pauseFromHud=(event?:ReactMouseEvent<HTMLButtonElement>)=>{if(!pauseGestureClickWasHandled(pauseClickPointer.current,event?.nativeEvent))pause();};
 const secondaryPauseTouch=secondaryPauseGesture(pausePointer,pauseClickPointer,id=>!chromeHidden&&Array.from(heldTouchIds).some(active=>active!==id),pause);
 useEffect(()=>{if(chromeHidden)pausePointer.release();},[chromeHidden,pausePointer]);
 useEffect(()=>{
  const stop=observeControlOrientation(window.matchMedia("(orientation: landscape)"),()=>pausePointer.release());
  return()=>{stop();pausePointer.release();};
 },[pausePointer]);
 useEffect(()=>{
  const key=(event:KeyboardEvent)=>{
   if(event.code!=="KeyM"||event.repeat||terminal||leaving||ignoreGameKey(event)||!(event.target as Element)?.closest?.(".coop-game"))return;
   event.preventDefault();const closing=mapRef.current;mapRef.current=!closing;localPaused.current=!closing;controls.current.paused=!closing;setMap(!closing);setPaused(!closing);
  };
  window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
 },[terminal,leaving]);
 const quit=()=>{leavingRef.current=true;setLeaving(true);pause();};
 if(slot===0&&!hostReady)return <GameModal className={`coop-modal pixel-game theme-${theme}`} label="Восстановление вылазки"><section className="coop-lobby-card" data-coop-recovery={checkpoint}>
  <h2>{checkpoint==="loading"?"Проверяем состояние вылазки…":checkpoint==="superseded"?"Вылазка открыта в другой вкладке":checkpoint==="conflict"?"Копии вылазки не совпадают":"Не найдена копия вылазки"}</h2>
  {checkpoint==="loading"?<p role="status">Бой остановлен до проверки сохранения.</p>:checkpoint==="superseded"?<><p>Эта вкладка больше не ведущая. Комната останется открытой на другом устройстве.</p><button className="adventure-primary" type="button" onClick={onDetach}>Вернуться в игру</button></>:<>
   <p role="alert">{checkpoint==="conflict"?"Найдено несколько несовпадающих состояний текущего раунда. Мы не выбираем одну копию за тебя и не начинаем заново. Напарник ждёт.":"На этом устройстве нет проверенного состояния текущего раунда. Мы не начинаем его с нуля без твоего решения. Напарник ждёт."}</p>
   <button className="adventure-primary" type="button" disabled={connection.busy} onClick={()=>{setCheckpoint("loading");setRetrySnapshot(n=>n+1);}}>Проверить копию снова</button>
   <button className="adventure-secondary" type="button" disabled={connection.busy} onClick={()=>void session.act("lobby")}>Вернуться в комнату для повтора</button>
   <p>Если решите повторить, оба игрока заново подтвердят готовность. Текущий раунд не продолжится с начала без этого.</p>
   {connection.error&&<p role="alert">{connection.error}</p>}
   <button className="adventure-secondary" type="button" disabled={connection.busy||busyLeaving} onClick={onLeave}>Выйти из комнаты для обоих</button>
  </>}
 </section></GameModal>;
 return <GameModal className={`adventure-game coop-game pixel-game theme-${theme} ${desktop?"is-desktop":""}`} label="Кооператив на двоих" hideFrameRate={chromeHidden} onDismiss={map||paused?resume:pause}>
  <DamagePulse surfaceRef={damageRef} concealed={paused||map||leaving||hud.waiting||Boolean(status)}/>
  <div className="adventure-layout coop-layout" data-world-chrome-hidden={chromeHidden?"true":"false"} data-world-graphics={graphicsQuality==="low"||graphicsQuality==="medium"?graphicsModes(graphicsQuality).world:worldGraphics} data-dungeon-mobile={!desktop?"true":undefined}>
   <GamePlayHud place={engine.levelData.name} eyebrow="ВЫЛАЗКА ВДВОЁМ" hp={hud.hp} balance={balance} partner={{name:names[other],hp:hud.otherHp}} concealed={chromeHidden} onMap={()=>{pause();setMap(true);mapRef.current=true;}} onPause={pauseFromHud} secondaryPauseTouch={secondaryPauseTouch} mapDisabled={terminal} pauseDisabled={terminal} mapLabel="Карта вылазки"/>

   <div className="adventure-viewport" tabIndex={0} onClickCapture={event=>{if(desktop&&event.detail>0&&(event.target as Element).closest("button")&&!(event.target as Element).closest(".adventure-overlay"))event.currentTarget.focus({preventScroll:true});}} aria-label="Кооператив. WASD — движение, мышь — прицел, ЛКМ или J — атака, пробел — кувырок" onPointerMove={event=>{if(!desktop||blocked||event.pointerType!=="mouse"||(event.target as Element).closest("button,.adventure-overlay"))return;const r=event.currentTarget.getBoundingClientRect();mousePosition.current={x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height};}} onPointerLeave={event=>{if(event.buttons===0){mousePosition.current=null;delete controls.current.aim;}}}>
    <AdventureScene pcUltra={desktop&&ultra&&getGraphicsQuality()==="ultra"} ref={svg} layout={engine.levelData} area="sewer" theme={theme} level={engine.level} coop={sceneCoop}/>
    {!blocked&&hud.notice&&<div className="dungeon-action-notice" role="status">{hud.notice}</div>}
    {hud.revive>0&&!terminal&&<div className="coop-revive" role="status">Поднимаем напарника… <progress value={hud.revive} max={2}/></div>}
    {hud.down&&!terminal&&!paused&&!hud.waiting&&<div className="coop-down" role="status">Ты ранен. Напарник может подойти и удерживать «Помочь» 2 секунды.</div>}
    {slot===0&&storageStatus!=="durable"&&!status&&!paused&&!terminal&&<p className="coop-checkpoint-warning" role="status">{storageStatus==="session-only"?"Состояние вылазки сохранено только в этой вкладке.":"Не удалось надёжно сохранить состояние вылазки на устройстве."}</p>}
    {status&&!leaving&&((!paused&&!terminal)||recovering)&&<div className="adventure-overlay coop-connection-overlay" data-coop-restore={recovering?"true":undefined}><section className="adventure-card"><h2>Игра на паузе</h2><p role="status">{status}</p><p>{recovering?"Бой продолжится только после безопасного восстановления.":"Бой продолжится после восстановления связи."}</p>
     {restoreWaiting&&restoreTimeout?<><button type="button" className="adventure-primary" onClick={()=>{restoreGate?.retry();setRestoreTimeout(false);}}>Повторить подтверждение</button><button type="button" className="adventure-secondary" disabled={connection.busy} onClick={()=>void session.act("lobby")}>Вернуться в комнату для повтора</button></>:!recovering&&<button type="button" className="adventure-primary" disabled={connection.busy} onClick={()=>void session.enter("join",room.code)}>Переподключиться</button>}
     <button type="button" className="adventure-secondary" onClick={quit}>Выйти из комнаты</button></section></div>}
    {map&&<div className="adventure-overlay dungeon-map-overlay" data-world-map-overlay=""><DungeonMap layout={engine.levelData} view={{...view,objective:hud.objective}} player={engine.actors[slot].player} partner={{...engine.actors[other].player,name:names[other]}} cleared={engine.cleared} gates={engine.levelData.gates.map((_,i)=>engine.gateOpen(i))} onClose={resume}/></div>}
    {paused&&!map&&!leaving&&!terminal&&!recovering&&<div className="adventure-overlay" data-world-menu-overlay=""><section className="adventure-card"><small>ВЫЛАЗКА ВДВОЁМ</small><h2>Пауза</h2><p>Зачищено {hud.cleared} из {engine.levelData.rooms.length} залов. {names[other]}: {hud.otherHp} из 3 сердец, зал {hud.otherRoom+1}.</p><p className="coop-session-detail">Комната {room.code}{connection.latency>0?` · ${connection.latency} мс`:""}</p><button className="adventure-primary" type="button" autoFocus onClick={resume}>Продолжить</button><button className="adventure-secondary" type="button" disabled={connection.busy} onClick={quit}>Выйти из комнаты</button></section></div>}
    {terminal&&!leaving&&!recovering&&<div className="adventure-overlay"><section className="adventure-card"><small>КОМАНДА · {names.join(" + ")}</small><h2>{hud.phase==="won"?"Вы выбрались вместе!":"Оба Кнопика ранены"}</h2><p>Зачищено {hud.cleared} из {engine.levelData.rooms.length} залов.</p>{hud.phase==="won"&&nextRoute&&<p role="status">{connection.error||(!connection.connected||!connection.peerOnline||!connection.peerVisible?"Ждём подключения напарника для общего перехода…":`Следующий ${nextRoute.mode==="abyss"?"этаж":"уровень"} ${nextRoute.level} загрузится автоматически…`)}</p>}{slot===0?<>{hud.phase==="won"&&nextRoute&&(connection.error||paused)&&<button className="adventure-primary" type="button" disabled={connection.busy} onClick={()=>void session.advance(round)}>Повторить переход</button>}<button className="adventure-secondary" type="button" disabled={connection.busy} onClick={()=>void session.act("lobby")}>{hud.phase==="won"?"Выбрать маршрут":"Повторить вылазку"}</button></>:<p>{hud.phase==="won"&&nextRoute?"Продолжаете вместе в той же комнате.":"Ведущий может открыть новую вылазку."}</p>}<button className="adventure-secondary" type="button" disabled={connection.busy} onClick={quit}>Выйти из комнаты</button></section></div>}
    {leaving&&<div className="adventure-overlay"><section className="adventure-card"><h2>Выйти из вылазки?</h2><p>Комната закроется для обоих игроков.</p><button type="button" className="adventure-primary" disabled={busyLeaving} onClick={onLeave}>{busyLeaving?"Выходим…":"Выйти"}</button><button type="button" className="adventure-secondary" disabled={busyLeaving} onClick={()=>{leavingRef.current=false;setLeaving(false);}}>{terminal?"Остаться в вылазке":"Остаться на паузе"}</button></section></div>}
    {!blocked&&<div className="coop-weapons" aria-label="Оружие">{engine.availableWeapons.map((weapon,i)=><button data-game-control="weapon" key={weapon} type="button" aria-label={`${ADVENTURE_WEAPONS[weapon].name} · ${i+1}`} aria-pressed={hud.weapon===weapon} onClick={()=>{controls.current.weapon=weapon;}}><GameControlSurface/><AdventureWeaponArt weapon={weapon} icon skin={engine.actors[slot].equipment.skin}/></button>)}</div>}
   </div>
   {desktop&&<DesktopControlGuide/>}
   <CoopGameControls skin={engine.actors[slot].equipment.skin} heldTouchIds={heldTouchIds} concealed={chromeHidden} controls={inputApi} interaction={hud.interaction} cape={hud.cape} energyReady={hud.energyReady} weapon={hud.weapon} disabled={blocked} dodgeReady={hud.dodgeReady} onPause={paused||map?resume:pause} onInterrupt={pause}/>
  </div>
 </GameModal>;
}
