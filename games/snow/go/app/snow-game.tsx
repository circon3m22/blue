"use client";
import {startVisibleFrameLoop} from "./visible-frame-loop";
import {useGraphicsQuality} from "./use-graphics-quality";
import {EMPTY_EQUIPMENT} from "./knopik-equipment-state";
import { useCallback, useEffect, useId, useRef, useState, type PointerEvent } from "react";
import {GameControlSurface} from "./game-control-surface";
import {GameUiIcon} from "./game-ui-icon";
import { GameMovementStick } from "./game-movement-stick";
import {observeJoystickRelease} from "./joystick-release";
import { GameModal } from "./game-modal";
import { PauseSettingsButton, useGameSettingsAccess } from "./game-settings-access";
import { SnowEngine, type SnowAction } from "../../src/snow-engine";
import { defaultNeighborhoodProgress } from "./neighborhood-progress";
import {ForestSound} from "../../lab/forest";
import {WinterJourney} from "../../lab/journey";
import {HUD} from "../../lab/hud";
import {SnowScene, SnowRenderer} from "../../src/snow-scene";
import {loadSnowCheckpoint,saveSnowCheckpoint,type SnowTestStage} from "../../src/snow-story";
import type {SnowWeather} from "../../src/snow-atmosphere";
import {SnowWeatherSwitches} from "../../src/snow-weather-switches";
import {windAt} from "../../src/snow-wind.js";
import {creekCenter,riverEdge,riverFarBank,SKI_START} from "../../src/snow-ski-course";
import {ease} from "../../src/snow-route";
import { runnerFramePainted, runnerFrameRateActive } from "./frame-rate";
import {FramePaintLimiter,type FpsLimit} from "./render-preferences";
type Props = SnowWeather & {fpsLimit: FpsLimit; soundEnabled: boolean; intro:boolean; testStage:SnowTestStage|null; onIntroComplete:()=>void; onReplayIntro:()=>void; onWeatherChange:(weather:SnowWeather)=>void};
import {useDesktopMode} from "./desktop-experience";
const silent={change(){},progress(){},home(){},run(){},sound(){}};
function SnowHearts({hp}:{hp:number}){
  return <div className="snow-hearts" role="meter" aria-label="Здоровье" aria-valuemin={0} aria-valuemax={3} aria-valuenow={hp}>
    {[0,1,2].map(i=><svg key={i} viewBox="0 0 16 15" aria-hidden="true" shapeRendering="crispEdges" data-filled={i<hp}>
      <path fill="#352b38" d="M1 2h2V1h4v2h2V1h4v1h2v7h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1Z"/>
      <path className="snow-heart-fill" d="M3 3h4v2h2V3h4v5h-2v2H9v2H7v-2H5V8H3Z"/>
      <path className="snow-heart-glint" d="M4 4h2v2H4Z"/>
    </svg>)}
  </div>;
}
function SnowActionButton({engine,action,poles,swimming,disabled}:{engine:SnowEngine;action:SnowAction;poles?:boolean;swimming?:boolean;disabled:boolean}){
  const pointer=useRef<number|null>(null),keyboard=useRef(false);
  const jump=action==="jump";
  const label=jump?(swimming?"Залезть":"Прыжок"):(swimming?"Плыть быстрее":poles?"Толчок":"Бег");
  const title=jump?(swimming?"Залезть на льдину · Пробел":"Прыжок · Пробел"):
    swimming?"Плыть быстрее · Удерживай Shift":poles?"Оттолкнуться палками · Shift":"Бег · Удерживай Shift";
  const release=(event:PointerEvent<HTMLButtonElement>,cancel:boolean)=>{
    if(pointer.current!==event.pointerId)return;
    pointer.current=null;
    if(cancel)engine.cancelAction(action);
    else engine.endAction(action);
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return <button data-game-control={jump?"jump":"run"} data-swim-control={swimming||undefined} className="adventure-dodge" type="button" aria-disabled={disabled}
    aria-label={title} title={title}
    onPointerDown={event=>{
      if(disabled||event.button!==0||pointer.current!==null||!engine.beginAction(action))return;
      event.preventDefault();
      pointer.current=event.pointerId;
      try{event.currentTarget.setPointerCapture(event.pointerId);}catch{pointer.current=null;engine.cancelAction(action);}
    }}
    onPointerUp={event=>release(event,false)} onPointerCancel={event=>release(event,true)}
    onLostPointerCapture={event=>release(event,true)}
    onKeyDown={event=>{
      if(event.code!=="Space")return;
      event.preventDefault();
      if(!disabled&&!event.repeat)keyboard.current=engine.beginAction(action);
    }}
    onKeyUp={event=>{
      if(event.code!=="Space")return;
      event.preventDefault();
      if(keyboard.current){keyboard.current=false;engine.endAction(action);}
    }}
    onBlur={()=>{if(keyboard.current){keyboard.current=false;engine.cancelAction(action);}}}
    onClick={event=>{if(!disabled&&event.detail===0&&engine.beginAction(action))engine.endAction(action);}}>
    <GameControlSurface/>
    <svg viewBox="0 0 32 24" aria-hidden="true" shapeRendering="crispEdges">
      <path d={jump?"M14 1h4v4h4v4h4v4h-5v-3h-3v9h-4v-9h-3v3H6V9h4V5h4ZM5 20h22v3H5Z":
        poles?"M11 1h5v5h-2v5h-2v5h-2v5H6v-3h2v-5h2V8h2ZM24 1h5v5h-2v5h-2v5h-2v5h-4v-3h2v-5h2V8h2Z":
        "M19 1h6v5h-6ZM13 7h8v4h9v3H18v3h4v7h-5v-5H9v-4h4v-3H5V9h8ZM5 19h8v3H5V24H1v-5Z"} fill="currentColor"/>
    </svg>
    <small>{label}</small>
  </button>;
}
export function SnowGame(props:Props){
 const graphicsQuality=useGraphicsQuality();
 const {desktop,ultra}=useDesktopMode();
 const viewportRef=useRef<HTMLDivElement>(null);
  const preferences=useGameSettingsAccess(),preferencesRef=useRef(preferences.active);

  const prefix=`snow-${useId().replaceAll(":","")}`;
  const [engine] = useState(() => props.testStage?SnowEngine.forTest(defaultNeighborhoodProgress(),silent,props.testStage):new SnowEngine(defaultNeighborhoodProgress(),silent,props.intro,undefined,loadSnowCheckpoint()));
  const engineRef = useRef(engine);
  const winterWorld=useRef<WinterJourney["world"]|undefined>(undefined);
  const propsRef = useRef<Props & {manualWeather?:boolean}>(props);
  const [manualWeather,setManualWeather]=useState(false);
  const [sound] = useState(() => new ForestSound({enabled:props.soundEnabled}));
  useEffect(()=>{
    preferencesRef.current=preferences.active;
    if(preferences.active)sound.snowAmbience(0,false,false);
  },[preferences.active,sound]);
  const svgRef = useRef<SVGSVGElement>(null), nubRef = useRef<SVGSVGElement>(null);
  const stickRef = useRef<HTMLButtonElement>(null);
  const stickBounds=useRef<DOMRect|null>(null);
  const pointer = useRef<number|null>(null), stickLastActivity = useRef(0), keys = useRef(new Set<string>());
  const [view,setView] = useState(() => engine.view());
  const intro=view.stage!=="free";
  const cinematic=view.cinematic;
  const downhill=view.chapter==="descent";
  useEffect(()=>{if(!intro&&!props.testStage)saveSnowCheckpoint(view.chapter);},[intro,view.chapter,props.testStage]);
  useEffect(()=>{
    if(!props.testStage&&props.intro&&!intro)props.onIntroComplete();
  },[intro,props]);
  useEffect(() => {
    propsRef.current={...props,manualWeather:manualWeather&&!intro&&view.chapter==="river"};
    sound.setEnabled(props.soundEnabled);
  }, [props,sound,manualWeather,intro,view.chapter]);
  useEffect(() => {
    engine.setEvents({...silent, change:setView});
    engine.setEquipment(EMPTY_EQUIPMENT);
    engine.beginVisit();
    setView(engine.view());
    return () => { engine.clearInput(); sound.close(); };
  }, [engine,sound]);
  const actionKeys=useRef<Partial<Record<SnowAction,string>>>({});
  const clearStick=useCallback(()=>{
    const id=pointer.current;
    pointer.current=null;
    stickBounds.current=null;
    engineRef.current?.releaseMovement();
    if(nubRef.current)nubRef.current.style.transform="translate(0,0)";
    if(id!==null&&stickRef.current?.hasPointerCapture(id))stickRef.current.releasePointerCapture(id);
  },[]);
  const clear=useCallback(()=>{engineRef.current?.journey?.clear();clearStick();engineRef.current?.clearInput();keys.current.clear();actionKeys.current={};},[clearStick]);
  useEffect(()=>{if(preferences.active)clear();},[preferences.active,clear]);
  useEffect(()=>{
    const stick=stickRef.current;
    // Cancel Safari's native pan at the starting control, including drags that leave the button.
    const preventStickPan=(event:TouchEvent)=>{
      if(event.cancelable)event.preventDefault();
    };
    stick?.addEventListener("touchstart",preventStickPan,{passive:false});
    stick?.addEventListener("touchmove",preventStickPan,{passive:false});
    const unwatch=observeJoystickRelease(window,()=>pointer.current,clearStick);
    const timer=window.setInterval(()=>{if(pointer.current!==null&&Date.now()-stickLastActivity.current>12000)clearStick();},500);
    return ()=>{
      stick?.removeEventListener("touchstart",preventStickPan);
      stick?.removeEventListener("touchmove",preventStickPan);
      unwatch();
      window.clearInterval(timer);
    };
  },[clearStick]);
  const pause=useCallback(()=>{clear();engineRef.current?.pause();sound.snowAmbience(0,false,false);},[clear,sound]);
  const resume=useCallback(()=>{clear();engineRef.current?.resume();},[clear]);
  useEffect(()=>{
    const engine=engineRef.current,svg=svgRef.current;if(!engine||!svg)return;
    const journey=engine.journey=new WinterJourney(engine,svg.parentElement!.querySelector<HTMLElement>('#world')!,
      ()=>sound.unlock(),sound.layer.play,()=>preferencesRef.current,winterWorld.current);
    winterWorld.current=journey.world;
    const motion=window.matchMedia("(prefers-reduced-motion: reduce)");
    const makeRenderer=()=>new SnowRenderer(svg,motion.matches||graphicsQuality==="low",desktop,motion.matches);
    let renderer=makeRenderer();
    const resize=()=>{
      const r=svg.getBoundingClientRect();
      if(renderer.resize(r.width,r.height)){
        renderer.paint(engine,propsRef.current,true);
        clear();
      }
    };
    const change=()=>{renderer=makeRenderer();resize();};
    const observer=new ResizeObserver(resize);observer.observe(svg);motion.addEventListener("change",change);resize();
    let activeRiver=engine.riverRun,riverCue=activeRiver?.cueSerial??0;
    const frameRateOwner=Symbol('snow-pass');
    let previous=0,lastPaused=false,lastPaint=-Infinity,lastMix=-Infinity;
    let footfall=engine.footfall,cue=engine.wildlife.cue,spill=engine.skiRun?.spill,pole=-Infinity;
    let roller=-Infinity,skiLanding=-Infinity,previousSplash=-Infinity;
    const paintLimiter=new FramePaintLimiter();
    runnerFrameRateActive(true,frameRateOwner);
    const tick=(now:number)=>{
      const before=performance.now();
      if(!document.hidden&&!preferencesRef.current){
        journey.advance(previous?(now-previous)/1000:0);
        const settings=propsRef.current;
        const crossing=engine.riverRun;
        if(crossing!==activeRiver){activeRiver=crossing;riverCue=0;}
        if(settings.soundEnabled){
          const {x,y}=engine.player,underwater=crossing?.underwater??0;
          if(now-lastMix>=95){
            const weather=settings.manualWeather?{storm:Number(settings.blizzard),whiteout:0}:engine.storyWeather;
            const run=engine.skiRun;
            const wind=windAt(engine.time,x,y,weather.storm);
            const outdoors=!engine.inside&&x>SKI_START.x-820;
            const creek=crossing?.broken ? .16+.84*crossing.waterPresence(x,y) : outdoors?1-ease(12,245,Math.abs(y-creekCenter(x))):0;
            const ice=outdoors&&!crossing?.crackOrigin?1-ease(50,340,riverEdge(x)-y):0;
            sound.snowAmbience(Math.min(1,wind.strength+engine.windSurge*.27+(engine.slopeWind?.strength??0)*.62),
              engine.inside,!engine.paused,weather.whiteout,engine.forestCover,creek,ice,underwater);
            sound.snowSkiGlide(run?.onSkis&&!run.lift&&!engine.paused?run.speed:0,run?.edge??0,run?.brake??0,
              run?.ice??0,run?.crust??0,run?.wetness??0,run?.roughness??0);
            lastMix=now;
          }
          const onRiver=!!crossing&&y>=riverEdge(x)&&y<riverFarBank(x);
          if(footfall!==engine.footfall&&!engine.paused&&!onRiver)sound.snowFootfall(engine.snowDepth,engine.inside,engine.footfallType);
          if(cue!==engine.wildlife.cue&&!engine.paused)sound.snowWildlife(engine.wildlife.cueKind);
          if(crossing&&!engine.paused&&crossing.cueSerial!==riverCue){
            for(const event of crossing.sounds){
              if(event.serial<=riverCue||crossing.seconds-event.at>.21)continue;
              const dx=event.x-x,dy=(event.y-y)*.82;
              const distance=Math.hypot(dx,dy);
              if(distance>790)continue;
              sound.snowRiverCue(event.kind,event.power,dx/250,distance,underwater,event.seed,event.span);
            }
          }
          const slide=engine.avalancheAudio;
          if(!engine.paused&&slide)sound.snowAvalanche(slide.age,slide.volume);
          const run=engine.skiRun;
          if(run&&!engine.paused){
            if(run.spill&&run.spill!==spill)sound.snowFootfall(14,false,"land");
            else if(run.landedAt!==skiLanding&&Number.isFinite(run.landedAt))sound.snowFootfall(9,false,"land");
            if(run.poleContactAt!==pole&&Number.isFinite(run.poleContactAt))sound.snowFootfall(7,false,"step");
            if(run.rollerAt!==roller&&Number.isFinite(run.rollerAt))sound.snowFootfall(5,false,"step");
            if(run.splashAt!==previousSplash&&Number.isFinite(run.splashAt))sound.snowSkiSplash(run.speed);
          }
          spill=run?.spill;
          pole=run?.poleContactAt??-Infinity;
          skiLanding=run?.landedAt??-Infinity;
          roller=run?.rollerAt??-Infinity;
          previousSplash=run?.splashAt??-Infinity;
        }
        riverCue=crossing?.cueSerial??0;
        footfall=engine.footfall;
        cue=engine.wildlife.cue;
        if((!engine.paused||!lastPaused||now-lastPaint>=1000)&&paintLimiter.due(now,settings.fpsLimit??60)){
          renderer.paint(engine,settings,false,now);
          lastPaint=now;
          lastPaused=engine.paused;
          runnerFramePainted(now,performance.now()-before);
        }
      }
      previous=now;
    };
    const stopFrames=startVisibleFrameLoop(tick,()=>{previous=0;lastPaint=-Infinity;lastMix=-Infinity;paintLimiter.reset();});
    return()=>{
      journey.destroy();engine.journey=undefined;
      stopFrames();
      observer.disconnect();
      motion.removeEventListener("change",change);
      runnerFrameRateActive(false,frameRateOwner);
    };
  },[clear,graphicsQuality,desktop,sound]);
  useEffect(()=>{
    const movements=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);
    const update=()=>{const k=keys.current;engineRef.current?.setInput(Number(k.has("KeyD")||k.has("ArrowRight"))-Number(k.has("KeyA")||k.has("ArrowLeft")),Number(k.has("KeyS")||k.has("ArrowDown"))-Number(k.has("KeyW")||k.has("ArrowUp")));};
    const actionFor=(code:string):SnowAction|undefined=>code==="Space"?"jump":
      ["ShiftLeft","ShiftRight"].includes(code)?"run":undefined;
    const down=(e:KeyboardEvent)=>{if(preferencesRef.current||e.ctrlKey||e.metaKey||e.altKey||(e.target as HTMLElement)?.matches("input,textarea,select"))return;const engine=engineRef.current;if(!engine)return;
      if(e.code==="Digit1"){location.hash="beach";return;}
      if(e.code==="Escape")return;
      if(engine.journey?.active&&e.code!=="KeyE")return;
      if(e.code==="Space"&&(e.target as Element)?.closest?.('[data-snow-toggle],[data-game-control="jump"],[data-game-control="run"]'))return;
      if(engine.paused||engine.cinematic||engine.talking)return;
      if(movements.has(e.code)){e.preventDefault();if(!e.repeat)sound.unlock();viewportRef.current?.focus({preventScroll:true});keys.current.add(e.code);update();}
      if(e.code==="KeyQ"&&!e.repeat&&engine.dodge()){e.preventDefault();sound.unlock();return;}
      const action=actionFor(e.code);
      if(action){
        e.preventDefault();
        if(!e.repeat&&!actionKeys.current[action]&&engine.beginAction(action)){
          actionKeys.current[action]=e.code;
          sound.unlock();
        }
        return;
      }
      if(engine.stage==="free"&&e.code==="KeyE"&&!e.repeat&&engine.interact()){e.preventDefault();clear();sound.uiPress();}
    };
    const up=(e:KeyboardEvent)=>{
      if(keys.current.delete(e.code)){e.preventDefault();update();}
      const action=actionFor(e.code);
      if(action&&actionKeys.current[action]===e.code){
        e.preventDefault();
        delete actionKeys.current[action];
        engineRef.current?.endAction(action);
      }
    };
    const blur=()=>{if(!preferencesRef.current)pause();else clear();};const hidden=()=>{if(document.hidden)blur();};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);document.addEventListener("visibilitychange",hidden);
    return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur);document.removeEventListener("visibilitychange",hidden);clear();};
  },[clear,pause,sound]);
  const disabled=view.paused||!!view.dialogue;
  const controlsDisabled=disabled||cinematic;
  const move=(e:PointerEvent<HTMLButtonElement>)=>{if(pointer.current!==e.pointerId||controlsDisabled)return;stickLastActivity.current=Date.now();if(e.type==="pointermove"&&e.pointerType==="mouse"&&e.buttons===0){clearStick();return;}const r=stickBounds.current;if(!r)return;const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,n=Math.hypot(x,y),radius=Math.min(r.width*.3,(r.width-46)/2-4),f=Math.max(1,n/radius);engineRef.current?.setInput(n<5?0:x/f/radius,n<5?0:y/f/radius);if(nubRef.current)nubRef.current.style.transform=`translate(${x/f}px,${y/f}px)`;};
  const release=(e:PointerEvent<HTMLButtonElement>)=>{if(pointer.current!==e.pointerId)return;clearStick();};
  return <GameModal className={`adventure-game neighborhood-game pixel-game theme-classic snow-session ${desktop?"is-desktop":""} ${ultra&&graphicsQuality==="ultra"?"is-pc-ultra":""}`} label="Knopik SNOW — Северный перевал" hideFrameRate={disabled||intro} onDismiss={()=>{
    if(preferencesRef.current)return;
    if(view.dialogue){clear();engine.closeDialogue();}
    else if(view.paused)resume();
    else pause();
  }}>
    <div onPointerDownCapture={e=>{if(e.pointerType==="mouse")sound.unlock();}}
      onPointerUpCapture={e=>{if(e.pointerType!=="mouse")sound.unlock();}} data-world-chrome-hidden={disabled?"true":"false"} data-world-graphics={graphicsQuality==="ultra"?"extreme":graphicsQuality==="low"?"fast":"soft"} className="neighborhood-layout adventure-layout" data-paused={view.paused?"true":"false"} data-snow-stage={view.stage}>
      <HUD winter/>
      <div className="snow-journey-menu">

        {!intro&&!disabled&&!cinematic&&<button type="button" aria-label="Пауза" onClick={pause}><GameUiIcon kind="pause"/></button>}
        <PauseSettingsButton className="snow-quick-settings"/>
      </div>
      {!disabled&&!cinematic&&<SnowHearts hp={view.hp}/>}
      {!intro&&view.task&&!disabled&&!cinematic&&<div key={view.task} className="snow-task" data-snow-done={view.chapter==="crossed"}>
        <span className="snow-task-mark" aria-hidden="true"/>
        <strong role="status">{view.task}</strong>
        {view.meters>3&&<small>{view.meters} м</small>}
      </div>}
      <div className="neighborhood-viewport" ref={viewportRef} tabIndex={0} aria-label={downhill?"Лыжный спуск. Влево и вправо — поворот, вверх — торможение, пробел — прыжок":"Северный перевал. WASD — движение, пробел — прыжок, Shift — бег, Q — кувырок, E — действие"}>
        <SnowScene ref={svgRef} prefix={prefix} night={props.night} blizzard={props.blizzard}/>
        <div className="snow-sleep" data-snow-sleep={view.chapter} aria-hidden="true">{view.chapter==="sleeping"?"Ночь":view.chapter==="waking"?"Утро":""}</div>
        {view.dialogue&&<section className="neighborhood-dialogue" aria-label={view.speaker}><small>{view.speaker}</small><p>{view.dialogue}</p><button type="button" className="neighborhood-primary" autoFocus onClick={()=>{clear();engineRef.current?.closeDialogue();}}>Хорошо</button></section>}
        {view.paused&&<div className="neighborhood-overlay" data-world-menu-overlay="">
          <section className="neighborhood-card neighborhood-pause-card">
            <small>KNOPIK SNOW · СЕВЕРНЫЙ ПЕРЕВАЛ</small><h2>Переведи дух</h2>
            <button type="button" className="neighborhood-primary" autoFocus onClick={resume}>Продолжить прогулку</button>
            <PauseSettingsButton/>
            {view.chapter==="river"&&<div className="snow-final-weather" aria-label="Погода">
              <SnowWeatherSwitches night={manualWeather&&props.night} blizzard={manualWeather&&props.blizzard}
                onToggleNight={()=>{props.onWeatherChange({night:!manualWeather||!props.night,blizzard:manualWeather&&props.blizzard});setManualWeather(true);}}
                onToggleBlizzard={()=>{props.onWeatherChange({night:manualWeather&&props.night,blizzard:!manualWeather||!props.blizzard});setManualWeather(true);}}/>
            </div>}
            {!intro&&!props.testStage&&<button type="button" onClick={props.onReplayIntro}>Начать историю заново</button>}
          </section>
        </div>}
      </div>
      <footer aria-hidden={controlsDisabled||undefined} inert={controlsDisabled} data-snow-cinematic={controlsDisabled} className="adventure-controls neighborhood-controls" aria-label="Управление Кнопиком">
        {view.hint&&!controlsDisabled&&<p className="snow-control-lesson" role="status">
          {view.hint==="jump"?(desktop?"Пробел — прыжок.":"Нажми «Прыжок», чтобы подпрыгнуть."):
            view.hint==="run"?(desktop?"Удерживай Shift во время движения, чтобы бежать.":"Удерживай «Бег» и двигай джойстик."):
            view.hint==="ice"?"Перепрыгивай трещины. В воде удерживай «Плыть быстрее», а у кромки нажми «Залезть».":
            view.hint==="crest"?(desktop?"Справа снежные гребни. Нажми пробел у вершины для длинного прыжка.":"Справа снежные гребни. Нажми «Прыжок» у вершины, чтобы пролететь дальше."):
            view.hint==="ski"?(downhill?(desktop?"A / D — поворот, W — тормози плугом, S — пригнись. Пробел — прыжок, Shift — толчок палками.":"Влево и вправо — поворот. Вверх — тормози плугом, вниз — пригнись. Прыгай через препятствия и отталкивайся палками."):
              (desktop?"Держись правее и нажимай Shift, чтобы отталкиваться палками. У флажков поверни вниз.":"Направляй лыжи вправо и нажимай «Толчок». У флажков поверни вниз и оттолкнись палками.")):
              (desktop?"У ствола нажми пробел, чтобы перепрыгнуть.":"У ствола нажми «Прыжок», чтобы перепрыгнуть.")}
        </p>}
        <div className="adventure-controller-row">
          <GameMovementStick stickRef={stickRef} nubRef={nubRef} disabled={controlsDisabled} onDown={e=>{if(controlsDisabled||e.button!==0)return;if(pointer.current!==null&&pointer.current!==e.pointerId)clearStick();if(pointer.current!==null)return;e.preventDefault();pointer.current=e.pointerId;stickBounds.current=e.currentTarget.getBoundingClientRect();stickLastActivity.current=Date.now();try{e.currentTarget.setPointerCapture(e.pointerId);}catch{/* Window release guard remains active. */}move(e);}} onMove={move} onRelease={release}/>
          {view.jumpVisible&&<div className="snow-action-column">
            {(view.interaction||view.working)&&<button data-game-control="interact" type="button" className="snow-interact"
              aria-label={view.working?view.workLabel:`Действие · ${view.interaction}`} disabled={view.working}
              onClick={()=>{if(engine.interact()){clear();sound.uiPress();}}}>
              <GameControlSurface/>
              <span>{view.working?view.workLabel:view.interaction}</span>
              {desktop&&!view.working&&<kbd>E</kbd>}
              {view.working&&<progress max={100} value={view.workProgress} aria-label={view.workLabel}/>}
            </button>}
            <div className="snow-jump-slot">
              {engine.canRoll&&<button type="button" className="adventure-dodge snow-roll" aria-label="Кувырок · Q" title="Кувырок · Q"
                aria-disabled={!view.dodgeReady} onClick={()=>engine.dodge()}>
                <GameControlSurface/>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M21 13a9 9 0 1 1-3-7l3 3m0-7v7h-7 M15 14a3 3 0 1 1-3-4"/>
                </svg><small>Кувырок</small>
              </button>}
              <SnowActionButton engine={engine} action="jump" swimming={view.swimming} disabled={!view.jumpReady}/>
              {view.runVisible&&<SnowActionButton engine={engine} action="run" poles={view.onSkis} swimming={view.swimming} disabled={!view.runReady}/>}
            </div>
          </div>}
        </div>
      </footer>
    </div>
  </GameModal>;
}
