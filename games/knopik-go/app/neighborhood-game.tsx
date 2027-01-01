"use client";
import {startVisibleFrameLoop} from "./visible-frame-loop";
import {refreshControlBackdrops} from "./game-control-backdrop";
import {useGraphicsQuality} from "./use-graphics-quality";
import type { KnopikEquipment } from "./knopik-equipment";
import { useCallback, useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent } from "react";
import {GameControlSurface} from "./game-control-surface";
import {WorldMapCard} from "./world-map-card";
import { GamePlayHud, pauseGestureClickWasHandled, secondaryPauseGesture } from "./game-play-hud";
import { GameMovementStick } from "./game-movement-stick";
import {HeldGamePointer,observeControlOrientation,observeGameInterruption,observeJoystickRelease} from "./joystick-release";
import { GameUiIcon } from "./game-ui-icon";
import { AdventureDodgeButton } from "./adventure-dodge-button";
import { GameModal } from "./game-modal";
import { ExitGameButton, PauseSettingsButton, useGameSettingsAccess } from "./game-settings-access";
import { NeighborhoodEngine, type NeighborhoodView } from "./neighborhood-engine";
import { NeighborhoodScene, NeighborhoodRenderer } from "./neighborhood-artwork";
import { DistrictAtlas, DistrictIngredientLegend } from "./neighborhood-map-art";
import {UnavailableSourceNotice} from "./laboratory-source-status";
import type {LaboratoryProgress} from "./laboratory-engine";
import { NeighborhoodJournal } from "./neighborhood-journal";
import type { NeighborhoodProgress } from "./neighborhood-progress";
import type { ThemeId } from "./cosmetic-engine";
import { runnerFramePainted, runnerFrameRateActive } from "./frame-rate";
import {FramePaintLimiter,type FpsLimit,type WorldGraphicsMode} from "./render-preferences";
type Props={laboratory:LaboratoryProgress;worldGraphics?:WorldGraphicsMode;fpsLimit?:FpsLimit;onGather?:(id:import("./laboratory-engine").LabSourceId)=>boolean;canHarvest?:(id:import("./laboratory-engine").LabSourceId)=>boolean;equipment:KnopikEquipment;balance:number;onDodgeSound:()=>void;theme:ThemeId;progress:NeighborhoodProgress;suspended:boolean;onProgress:(value:NeighborhoodProgress)=>void;onHome:()=>void;onRun:(engine:NeighborhoodEngine)=>void;resumeEngine?:NeighborhoodEngine;onSound:()=>void};
import {useDesktopMode,DesktopControlGuide} from "./desktop-experience";
const silent={change(){},progress(){},home(){},run(){},sound(){}};
export function NeighborhoodGame(props:Props){
 const graphicsQuality=useGraphicsQuality();
 const {desktop,ultra}=useDesktopMode();
 const viewportRef=useRef<HTMLDivElement>(null);
  const preferences=useGameSettingsAccess(),preferencesRef=useRef(preferences.active);
  useEffect(()=>{preferencesRef.current=preferences.active;},[preferences.active]);
  const prefix=`neighborhood-${useId().replaceAll(":","")}`,night=props.theme==="night";
  const propsRef=useRef(props),engineRef=useRef<NeighborhoodEngine|null>(null),svgRef=useRef<SVGSVGElement>(null),nubRef=useRef<SVGSVGElement>(null),stickRef=useRef<HTMLButtonElement>(null),mapPlayerRef=useRef<SVGGElement>(null),stickLastActivity=useRef(0),keys=useRef(new Set<string>());
  const [pointer]=useState(()=>new HeldGamePointer());
  const [pausePointer]=useState(()=>new HeldGamePointer());
  const pauseClickPointer=useRef<number|null>(null);
  const [view,setView]=useState<NeighborhoodView>(()=>new NeighborhoodEngine(props.progress,silent).view());
  const [mapOpen,setMapOpen]=useState(false);
  const [mapOrigin,setMapOrigin]=useState({x:410,y:655});
  const [journalOpen,setJournalOpen]=useState(false);
  useEffect(()=>{propsRef.current=props;},[props]);
  useEffect(()=>{engineRef.current?.setEquipment(props.equipment);},[props.equipment]);
  useEffect(()=>{
    const events={gather:(id:import("./laboratory-engine").LabSourceId)=>propsRef.current.onGather?.(id)??false,canHarvest:(id:import("./laboratory-engine").LabSourceId)=>propsRef.current.canHarvest?.(id)??false,change:setView,progress:(p:NeighborhoodProgress)=>propsRef.current.onProgress(p),home:()=>propsRef.current.onHome(),run:()=>propsRef.current.onRun(engine),sound:()=>propsRef.current.onSound(),dodgeSound:()=>propsRef.current.onDodgeSound()};
    const engine=propsRef.current.resumeEngine??new NeighborhoodEngine(propsRef.current.progress,events);engine.setEvents(events);engineRef.current=engine;engine.setEquipment(propsRef.current.equipment);if(propsRef.current.resumeEngine)engine.resume();else engine.beginVisit();setView(engine.view());return()=>{engine.clearInput();engineRef.current=null;};
  },[]);
  const updateKeyboard=useCallback(()=>{
    if(pointer.id!==null)return;
    const k=keys.current;
    engineRef.current?.setInput(Number(k.has("KeyD")||k.has("ArrowRight"))-Number(k.has("KeyA")||k.has("ArrowLeft")),Number(k.has("KeyS")||k.has("ArrowDown"))-Number(k.has("KeyW")||k.has("ArrowUp")));
  },[pointer]);
  const stopStick=useCallback((id?:number)=>{
    if(!pointer.release(id))return;
    if(nubRef.current)nubRef.current.style.transform="translate(0,0)";
    updateKeyboard();
  },[pointer,updateKeyboard]);
  const clear=useCallback(()=>{
    keys.current.clear();pointer.release();pausePointer.release();engineRef.current?.clearInput();
    if(nubRef.current)nubRef.current.style.transform="translate(0,0)";
  },[pointer,pausePointer]);
  useEffect(()=>{
    const unwatch=observeJoystickRelease(window,()=>pointer.id,stopStick,()=>pointer.touch);
    const timer=window.setInterval(()=>{if(pointer.id!==null&&!pointer.captured&&Date.now()-stickLastActivity.current>12000)stopStick();},500);
    return ()=>{unwatch();window.clearInterval(timer);};
  },[pointer,stopStick]);
  const pause=useCallback(()=>{clear();engineRef.current?.pause();},[clear]);
  const resume=useCallback(()=>{clear();engineRef.current?.resume();},[clear]);
  useEffect(()=>{clear();if(props.suspended)engineRef.current?.pause();else engineRef.current?.resume();},[props.suspended,clear]);
  useEffect(()=>{
    const engine=engineRef.current,svg=svgRef.current;if(!engine||!svg||props.suspended)return;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");let renderer=new NeighborhoodRenderer(svg,night,motion.matches||graphicsQuality==="low",desktop);
    const resize=()=>{const r=svg.getBoundingClientRect();renderer.resize(r.width,r.height);renderer.paint(engine,true);refreshControlBackdrops(svg);clear();};
    const change=()=>{renderer=new NeighborhoodRenderer(svg,night,motion.matches||graphicsQuality==="low",desktop);resize();};
    const observer=new ResizeObserver(resize);observer.observe(svg);motion.addEventListener("change",change);resize();
    const frameRateOwner=Symbol('neighborhood');
    let previous=0,lastPaused=false,lastPaint=-Infinity;const paintLimiter=new FramePaintLimiter();runnerFrameRateActive(true,frameRateOwner);
    const tick=(now:number)=>{const before=performance.now();if(!document.hidden&&!preferencesRef.current){engine.advance(previous?(now-previous)/1000:0);if((!engine.paused||!lastPaused||now-lastPaint>=1000)&&paintLimiter.due(now,propsRef.current.fpsLimit??60)){renderer.paint(engine);refreshControlBackdrops(svg);lastPaint=now;lastPaused=engine.paused;if(mapPlayerRef.current){mapPlayerRef.current.setAttribute("transform",`translate(${engine.player.x.toFixed(1)} ${engine.player.y.toFixed(1)})`);}runnerFramePainted(now,performance.now()-before);}}previous=now;};
    const stopFrames=startVisibleFrameLoop(tick,()=>{previous=0;lastPaint=-Infinity;paintLimiter.reset();});return()=>{stopFrames();observer.disconnect();motion.removeEventListener("change",change);runnerFrameRateActive(false,frameRateOwner);};
  },[night,props.suspended,clear,graphicsQuality,desktop]);
  useEffect(()=>{
    const movements=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);
    const down=(e:KeyboardEvent)=>{if(preferencesRef.current||propsRef.current.suspended||e.ctrlKey||e.metaKey||e.altKey||(e.target as HTMLElement)?.matches("input,textarea,select"))return;const engine=engineRef.current;if(!engine)return;
      if(e.code==="Escape")return;
      if(e.code==="KeyM"&&!e.repeat&&!engine.view().dialogue){e.preventDefault();clear();if(mapOpen){setMapOpen(false);resume();}else{pause();const player=engine.player;setMapOrigin({x:player.x,y:player.y});setJournalOpen(false);setMapOpen(true);}return;}
      if(engine.paused||engine.view().dialogue)return;
      if(movements.has(e.code)){e.preventDefault();viewportRef.current?.focus({preventScroll:true});keys.current.add(e.code);updateKeyboard();}
      if(["Space","ShiftLeft","ShiftRight","KeyK"].includes(e.code)&&!e.repeat){e.preventDefault();engine.dodge();}
      if(e.code==="KeyE"&&!e.repeat){e.preventDefault();clear();engine.interact();}
    };
    const up=(e:KeyboardEvent)=>{if(keys.current.delete(e.code)){e.preventDefault();updateKeyboard();}};
    const unwatchOrientation=observeControlOrientation(window.matchMedia("(orientation: landscape)"),clear);
    const unwatch=observeGameInterruption(window,document,()=>{if(!propsRef.current.suspended)pause();else clear();});
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);
    return()=>{unwatchOrientation();unwatch();window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);clear();};
  },[clear,pause,resume,mapOpen,updateKeyboard]);
  const disabled=props.suspended||view.paused||!!view.dialogue||mapOpen||journalOpen||preferences.active;
  const pauseFromHud=(event?:ReactMouseEvent<HTMLButtonElement>)=>{if(!pauseGestureClickWasHandled(pauseClickPointer.current,event?.nativeEvent))pause();};
  const secondaryPauseTouch=secondaryPauseGesture(pausePointer,pauseClickPointer,id=>!disabled&&pointer.touch&&id!==pointer.id,pause);
  const move=(e:PointerEvent<HTMLButtonElement>)=>{
    if(pointer.id!==e.pointerId||disabled)return;
    stickLastActivity.current=Date.now();
    if(e.type==="pointermove"&&e.pointerType==="mouse"&&e.buttons===0){stopStick();return;}
    const r=e.currentTarget.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,n=Math.hypot(x,y),radius=Math.max(10,Math.min(r.width*.3,(r.width-46)/2-4)),f=Math.max(1,n/radius);
    engineRef.current?.setInput(n<5?0:x/f/radius,n<5?0:y/f/radius);
    if(nubRef.current)nubRef.current.style.transform=`translate(${x/f}px,${y/f}px)`;
  };
  useEffect(()=>{if(disabled)clear();},[disabled,clear]);
  const openMap=()=>{pause();const player=engineRef.current?.player;if(player)setMapOrigin({x:player.x,y:player.y});setJournalOpen(false);setMapOpen(true);};const closeMap=()=>{setMapOpen(false);resume();};
  const openJournal=()=>{pause();setMapOpen(false);setJournalOpen(true);};const closeJournal=()=>{setJournalOpen(false);resume();};
  return <GameModal className={`adventure-game neighborhood-game pixel-game theme-${props.theme} ${desktop?"is-desktop":""} ${ultra&&graphicsQuality==="ultra"?"is-pc-ultra":""} ${night?"is-night":""} ${props.suspended?"is-suspended":""}`} label="Прогулка по району Кнопика" hideFrameRate={disabled} onDismiss={()=>{if(propsRef.current.suspended)return;if(journalOpen)closeJournal();else if(mapOpen)closeMap();else if(view.dialogue){clear();engineRef.current?.closeDialogue();}else if(view.paused)resume();else pause();}}>
    <div data-world-chrome-hidden={disabled?"true":"false"} data-world-graphics={props.worldGraphics??"soft"} className={`neighborhood-layout adventure-layout ${mapOpen?"is-map-open":""}`} data-paused={view.paused?"true":"false"}>
      <GamePlayHud place={view.zone} eyebrow="РАЙОН КНОПИКА" hp={3} balance={props.balance} concealed={disabled} onMap={openMap} onPause={pauseFromHud} secondaryPauseTouch={secondaryPauseTouch} mapDisabled={props.suspended} pauseDisabled={props.suspended} mapLabel="Карта района"/>

      <div className="neighborhood-viewport" ref={viewportRef} tabIndex={0} aria-label="Район Кнопика. WASD — движение, пробел — кувырок, E — действие">
        <NeighborhoodScene key={night?"night":"day"} ref={svgRef} prefix={prefix} night={night}/>
        {view.dialogue&&<section className="neighborhood-dialogue" aria-label={view.speaker}><small>{view.speaker}</small><p>{view.dialogue}</p><button type="button" className="neighborhood-primary" autoFocus onClick={()=>{clear();engineRef.current?.closeDialogue();}}>Хорошо</button></section>}
        {mapOpen&&<div className="neighborhood-overlay" data-world-map-overlay=""><WorldMapCard title="Район Кнопика" subtitle={night?"КАРТА РАЙОНА · НОЧЬ":"КАРТА РАЙОНА · ДЕНЬ"} objective={view.objective} detail={view.zone} onClose={closeMap} secondaryAction={<button type="button" onClick={openJournal}>Все задания</button>} legend={<><span><i className="atlas-you"/>Вы</span><span><i className="atlas-goal"/>Цель</span><span><i className="atlas-home"/>Дом</span><DistrictIngredientLegend progress={props.laboratory}/></>}><DistrictAtlas night={night} player={mapOrigin} playerRef={mapPlayerRef} goal={view.goal}/></WorldMapCard></div>}

        {journalOpen&&<div className="neighborhood-overlay"><NeighborhoodJournal missions={view.missions} badgeQuest={view.badgeQuest} onBadge={()=>{clear();engineRef.current?.trackBadge();engineRef.current?.closeDialogue();closeJournal();}} onClose={closeJournal} onTrack={id=>{clear();engineRef.current?.trackMission(id);engineRef.current?.closeDialogue();closeJournal();}}/></div>}
        {view.harvestNotice&&<div className="neighborhood-harvest-notice" role="status">{view.harvestNotice}</div>}{!disabled&&!view.harvestNotice&&view.unavailableSource&&<UnavailableSourceNotice progress={props.laboratory} id={view.unavailableSource}/>}
        {view.photoSerial>0&&<div key={view.photoSerial} className="neighborhood-photo-flash" aria-hidden="true"/>}
        {view.paused&&!mapOpen&&!journalOpen&&!props.suspended&&<div className="neighborhood-overlay" data-world-menu-overlay=""><section className="neighborhood-card neighborhood-pause-card"><small>{night?"ГОРОД СПИТ":"МОЖНО НЕ СПЕШИТЬ"}</small><h2>Переведи дух</h2><button type="button" className="neighborhood-primary" autoFocus onClick={resume}>Продолжить прогулку</button><PauseSettingsButton/><button type="button" onClick={openMap}>Карта района</button><button type="button" onClick={openJournal}>Задания квартала</button><button type="button" onClick={()=>{clear();props.onHome();}}>Вернуться в квартиру</button><ExitGameButton/></section></div>}
      </div>
      {desktop&&<DesktopControlGuide aim={false}/>}
      <footer aria-hidden={disabled||undefined} inert={disabled} className="adventure-controls neighborhood-controls" aria-label="Управление Кнопиком">
        <div className="adventure-controller-row">
          <GameMovementStick stickRef={stickRef} nubRef={nubRef} disabled={disabled}
            onDown={e=>{if(!disabled&&pointer.press(e)){e.preventDefault();move(e);}}} onMove={move} onRelease={e=>stopStick(e.pointerId)}/>
          <div className="adventure-actions">
            <button data-game-control="interact" type="button" className="street-interaction" disabled={disabled||!view.interaction||view.working} aria-label={view.interaction||"Действие · E"} onClick={()=>{clear();engineRef.current?.interact();}}><GameControlSurface/><span className="street-context" role="status">{view.working ? view.workLabel : view.interaction || "Действие · E"}</span>
            {view.working&&<progress className="neighborhood-work-progress" aria-label={view.workLabel} max="100" value={view.workProgress}/>}</button>
            <div className="adventure-combat-buttons">
              <AdventureDodgeButton disabled={disabled||!view.dodgeReady} ready={view.dodgeReady} onDodge={()=>engineRef.current?.dodge()}/>
              <button data-game-control="attack" className="adventure-attack street-action" type="button" disabled={disabled||!view.interaction||view.working} aria-label={view.interaction||"Действие · E"} onPointerDown={e=>{if(disabled||!view.interaction||view.working||e.button!==0)return;e.preventDefault();clear();engineRef.current?.interact();}} onClick={e=>{if(e.detail===0){clear();engineRef.current?.interact();}}}><GameControlSurface/><GameUiIcon kind="interact" skin={props.equipment.skin}/><small>Действие</small></button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  </GameModal>;
}
