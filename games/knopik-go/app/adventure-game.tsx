"use client";
import {startVisibleFrameLoop} from "./visible-frame-loop";
import {DamagePulse,useDamagePulse} from "./damage-pulse";
import type {SahurKind} from "./sahur-journal";
import {refreshControlBackdrops} from "./game-control-backdrop";
import {acceptAdventureHold,ignoreGameKey} from "./game-input-guard";
import {useGraphicsQuality} from "./use-graphics-quality";
import {graphicsModes} from "./graphics-quality";
import type { KnopikEquipment } from "./knopik-equipment";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { GameModal } from "./game-modal";
import { ExitGameButton, PauseSettingsButton, useGameSettingsAccess } from "./game-settings-access";
import {generateEndlessDungeon} from "./endless-dungeon";
import {generateArcadeDungeon} from "./arcade-dungeon";
import type {EndlessProgress} from "./endless-progress";
import {EndlessCamp} from "./endless-menu";
import { AdventureEngine, canPrepareAfterDefeat, type CampaignRetrySession, type AdventureSound, type AdventureView } from "./adventure-engine";
import { AdventureHeart, AdventureRenderer, AdventureScene } from "./adventure-artwork";
import { runnerFramePainted, runnerFrameRateActive } from "./frame-rate";
import type { ThemeId } from "./cosmetic-engine";
import { GamePlayHud, pauseGestureClickWasHandled, secondaryPauseGesture } from "./game-play-hud";
import {GameControlSurface} from "./game-control-surface";
import { AdventureOpeningCinema } from "./adventure-opening-cinema";
import {AdventureHomecomingCinema} from "./adventure-homecoming-cinema";
import { GameMovementStick } from "./game-movement-stick";
import {HeldGamePointer,observeControlOrientation,observeGameInterruption,observeJoystickRelease} from "./joystick-release";
import { AdventureSupplies } from "./adventure-supplies";

import { AdventureDodgeButton } from "./adventure-dodge-button";
import { AdventureEnergyButton } from "./adventure-energy-button";
import { AdventureCooldownPainter } from "./adventure-cooldown";
import { WEAPON_ORDER, adventureLevel } from "./adventure-levels";
import { AdventureWeaponPicker } from "./adventure-weapon-picker";
import { AdventureWeaponArt } from "./adventure-level-art";
import { DungeonCampaignMenu, DungeonMap } from "./dungeon-menu";
import {DefeatPreparationPanel} from "./campaign-preparation";
import {type LaboratoryProgress} from "./laboratory-engine";
import type { ApartmentDestination } from "./apartment-interactions";
import type { AdventureLootBuff } from "./adventure-loot";
import type { NeighborhoodProgress } from "./neighborhood-progress";
import { ApartmentMap } from "./apartment-map";
import { HOME_ROOMS } from "./apartment-world";
import { AdventureTrainingOverlay } from "./adventure-training-overlay";
import { FramePaintLimiter,type FpsLimit,type WorldGraphicsMode } from "./render-preferences";
import type { CombatTraining } from "./adventure-training";

type Props = { laboratory:LaboratoryProgress; campaignRetry?:CampaignRetrySession; seenSahurs?:readonly SahurKind[];onDiscoverSahur?:(kind:SahurKind)=>void; onCoop?:()=>void; worldGraphics?:WorldGraphicsMode;fpsLimit?:FpsLimit; endlessProgress?:EndlessProgress;onEndlessProgress?:(progress:EndlessProgress)=>void; combatTraining?:CombatTraining;onTrainingKit?:()=>void;onTrainingStep?:(step:number)=>void;suspended?:boolean;fromStreet?:boolean;fromComputer?:boolean;vaultBalance?:number;barDrinks?:readonly import("./pixel-artwork").PotionKind[];brewing?:boolean;onHomePanel?:(room:"wardrobe"|"vault"|"laboratory"|"aura"|"armory")=>void;onLaboratoryChest?:(level:number,room:number)=>void;onLaboratoryIngredient?:(level:number,room:number,material:import("./laboratory-engine").LabMaterial)=>boolean;claimedIngredients?:readonly string[];equipment:KnopikEquipment; keepsakes?: NeighborhoodProgress; checkpoint: number; completedLevel: number; weaponTier: number; onLevelComplete: (level: number) => void; onUnlockWeapon: (tier: number) => void; theme: ThemeId; immortal: boolean; balance: number; surgeCount:number; onConsumeSurge:()=>boolean; onDeath: () => number; healCount: number; shieldCount: number; shieldActive: boolean; onConsumeHeal: () => boolean; onActivateShield: () => boolean; onShieldUsed: () => void; onCheckpoint: (value: number) => void; onClose: () => void; onRun: () => void; onBar: () => void; onShop: () => void;onComputer:()=>void; onCollect: (amount: number) => void; onLootBuff: (kind: AdventureLootBuff) => boolean; onAura?: (amount:1)=>void; onSound: (kind: AdventureSound) => void };
import {useDesktopMode,DesktopControlGuide} from "./desktop-experience";

const silentEvents = { change() {}, checkpoint() {}, sound() {}, run() {}, bar() {} };
export function AdventureGame(props: Props) {
 const graphicsQuality=useGraphicsQuality();
 const {desktop,ultra}=useDesktopMode(),pcUltra=desktop&&ultra&&graphicsQuality==="ultra";
 const viewportRef=useRef<HTMLDivElement>(null),mouseHeld=useRef(false),mousePosition=useRef<{x:number;y:number}|null>(null);
 const {ref:damageRef,pulse:pulseDamage}=useDamagePulse();
  const preferences=useGameSettingsAccess(),preferencesRef=useRef(preferences.active);
  useEffect(()=>{preferencesRef.current=preferences.active;},[preferences.active]);
  const propsRef = useRef(props);
  const engineRef = useRef<AdventureEngine | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const stickRef = useRef<HTMLButtonElement>(null);
  const nubRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef({ x: 0, y: 0, attack: false });
  const [stickPointer] = useState(()=>new HeldGamePointer());
  const stickLastActivity=useRef(0);
  const [attackPointer] = useState(()=>new HeldGamePointer());
  const [pausePointer] = useState(()=>new HeldGamePointer());
  const pauseClickPointer=useRef<number|null>(null);
  const attackButton = useRef<HTMLButtonElement>(null), energyButton = useRef<HTMLButtonElement>(null);
  const keys = useRef(new Set<string>());
  const [mapSnapshot,setMapSnapshot]=useState<{player:{x:number;y:number;angle?:number};cleared:boolean[];gates:boolean[]}|null>(null),mapOpenRef=useRef(false);
  const mapOpen=mapSnapshot!==null;
  const [defeatPlanner,setDefeatPlanner]=useState(false),defeatPlannerRef=useRef(false);
  const showDefeatPlanner=(open:boolean)=>{defeatPlannerRef.current=open;setDefeatPlanner(open);};
  const [menuZone,setMenuZone]=useState(Math.max(1,Math.min(7,Math.floor(props.completedLevel/5)+1)));
  const weaponsRef=useRef<HTMLDivElement>(null);
  const [view, setView] = useState<AdventureView>(() => new AdventureEngine(props.checkpoint, silentEvents, { shield: props.shieldActive, immortal: props.immortal, completedLevel: props.completedLevel, weaponTier: props.weaponTier,endlessProgress:props.endlessProgress,claimedIngredients:props.claimedIngredients }).view());
  const layout=useMemo(()=>view.arcade?generateArcadeDungeon(view.arcadeSeed,view.arcadeSegment):view.endlessFloor?generateEndlessDungeon(view.endlessSeed,view.endlessFloor):adventureLevel(view.level),[view.arcade,view.arcadeSeed,view.arcadeSegment,view.endlessFloor,view.endlessSeed,view.level]);
  useEffect(() => { propsRef.current = props; }, [props]);
  useEffect(()=>{mapOpenRef.current=mapOpen;},[mapOpen]);

  useEffect(() => {
    const engine = new AdventureEngine(propsRef.current.checkpoint, {
      change: next=>{setView(next);if(next.phase==="levels")setMenuZone(Math.min(7,Math.floor(next.completedLevel/5)+1));}, checkpoint: value => propsRef.current.onCheckpoint(value), sound: kind => propsRef.current.onSound(kind),
      run: () => propsRef.current.onRun(), bar: () => propsRef.current.onBar(), computer:()=>propsRef.current.onComputer(), homePanel: room=>propsRef.current.onHomePanel?.(room),laboratoryChest:(level,room)=>propsRef.current.onLaboratoryChest?.(level,room),laboratoryIngredient:(level,room,material)=>propsRef.current.onLaboratoryIngredient?.(level,room,material)??false,
      collect: amount => propsRef.current.onCollect(amount),
      lootBuff: kind => propsRef.current.onLootBuff(kind), aura:amount=>propsRef.current.onAura?.(amount),
      consumeHeal: () => propsRef.current.onConsumeHeal(), activateShield: () => propsRef.current.onActivateShield(), shieldUsed: () => propsRef.current.onShieldUsed(),
      death: () => propsRef.current.onDeath(), consumeSurge:()=>propsRef.current.onConsumeSurge(),
      endlessProgress: progress=>propsRef.current.onEndlessProgress?.(progress),
      discoverSahur:kind=>propsRef.current.onDiscoverSahur?.(kind),
      damage:pulseDamage,
      levelComplete: level => propsRef.current.onLevelComplete(level), unlockWeapon: tier => propsRef.current.onUnlockWeapon(tier),
    }, { shield: propsRef.current.shieldActive, immortal: propsRef.current.immortal, completedLevel: propsRef.current.completedLevel, weaponTier: propsRef.current.weaponTier,endlessProgress:propsRef.current.endlessProgress,claimedIngredients:propsRef.current.claimedIngredients,campaignRetry:propsRef.current.campaignRetry });
    if(propsRef.current.fromStreet)engine.enterHomeFromStreet();
    if(propsRef.current.fromComputer)engine.enterHomeFromComputer();
    engineRef.current = engine; setView(engine.view());
    return () => { engineRef.current = null; };
  }, [pulseDamage]);
  useEffect(()=>{engineRef.current?.setEquipment(props.equipment);},[props.equipment]);
  const wasSuspended=useRef(false);
  useEffect(() => { engineRef.current?.setImmortal(props.immortal); }, [props.immortal]);
  const trainingStep=props.combatTraining?.step??6;
  useEffect(()=>{const e=engineRef.current;if(!e)return;if(view.area==="sewer"&&view.level===1&&view.completedLevel<1){if(!propsRef.current.combatTraining?.kit)propsRef.current.onTrainingKit?.();e.setPracticeStep(trainingStep);}else e.setPracticeStep(-1);},[view.area,view.level,view.completedLevel,trainingStep]);
  const syncInput = useCallback(() => engineRef.current?.setInput(inputRef.current.x, inputRef.current.y, inputRef.current.attack), []);
  const updateInput = useCallback(() => {
    const held=keys.current;
    if(stickPointer.id===null){
      inputRef.current.x=Number(held.has("KeyD")||held.has("ArrowRight"))-Number(held.has("KeyA")||held.has("ArrowLeft"));
      inputRef.current.y=Number(held.has("KeyS")||held.has("ArrowDown"))-Number(held.has("KeyW")||held.has("ArrowUp"));
    }
    inputRef.current.attack=attackPointer.id!==null||mouseHeld.current||held.has("KeyJ");
    syncInput();
  },[attackPointer,stickPointer,syncInput]);
  const clearInput = useCallback(() => {
    inputRef.current = { x: 0, y: 0, attack: false }; keys.current.clear();
    mouseHeld.current=false;mousePosition.current=null;engineRef.current?.setAim(null,null);
    stickPointer.release();attackPointer.release();pausePointer.release();engineRef.current?.cancelAttackRequest();
    if (nubRef.current) nubRef.current.style.transform = "translate(0, 0)";
    syncInput();
  }, [attackPointer,pausePointer,stickPointer,syncInput]);
  const stopStick=useCallback((id?:number)=>{
    if(!stickPointer.release(id))return;
    if(nubRef.current)nubRef.current.style.transform="translate(0, 0)";
    updateInput();
  },[stickPointer,updateInput]);
  const stopAttack=useCallback((id?:number,cancelled=false)=>{
    if(!attackPointer.release(id))return;
    if(cancelled)engineRef.current?.cancelAttackRequest();
    updateInput();
  },[attackPointer,updateInput]);
  useEffect(()=>{
    const unwatchStick=observeJoystickRelease(window,()=>stickPointer.id,stopStick,()=>stickPointer.touch);
    const unwatchAttack=observeJoystickRelease(window,()=>attackPointer.id,stopAttack,()=>attackPointer.touch,()=>stopAttack(undefined,true));
    // Never cut off a stationary, still-captured thumb during normal play.
    const timer=window.setInterval(()=>{if(stickPointer.id!==null&&!stickPointer.captured&&Date.now()-stickLastActivity.current>12000)stopStick();},500);
    return ()=>{unwatchStick();unwatchAttack();window.clearInterval(timer);};
  },[attackPointer,stickPointer,stopAttack,stopStick]);
  useEffect(()=>{if(props.suspended){clearInput();engineRef.current?.pause();}else if(wasSuspended.current)engineRef.current?.resume();wasSuspended.current=!!props.suspended;},[props.suspended,clearInput]);

  const chooseDestination = useCallback((destination: ApartmentDestination) => { clearInput(); engineRef.current?.interactDestination(destination); }, [clearInput]);
  const {area,level,arcadeSeed,arcadeSegment,endlessSeed}=view;
  const legacyHome=view.checkpoint<2;
  useEffect(() => {
    const engine = engineRef.current, svg = svgRef.current;
    if (!engine || !svg) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer = new AdventureRenderer(svg, motion.matches||graphicsQuality==="low",desktop);
    const cooldowns = new AdventureCooldownPainter();
    const scene={area,level,arcadeSeed,arcadeSegment,endlessSeed,legacyHome};
    const sceneIsCurrent=()=>svgRef.current===svg&&engine.matchesScene(scene);
    const resize = () => { if(!sceneIsCurrent())return;const rect = svg.getBoundingClientRect(); renderer.resize(rect.width, rect.height); renderer.paint(engine, true); refreshControlBackdrops(svg); };
    const changeMotion = () => { renderer.dispose();renderer = new AdventureRenderer(svg, motion.matches||graphicsQuality==="low",desktop); resize(); };
    const observer = new ResizeObserver(resize); observer.observe(svg); motion.addEventListener("change", changeMotion); resize();
    let previous:number|null = null;
    let lastPaintRevision=-1,lastPaintPhase=engine.phase,lastEquipment=engine.equipment;
    const paintLimiter=new FramePaintLimiter();
    const frameRateOwner=Symbol('adventure');
    let sampling=false;
    const sampleWorldFps=(active:boolean)=>{if(sampling===active)return;sampling=active;runnerFrameRateActive(active,frameRateOwner);};
    const tick = (now: number) => {
      const before = performance.now();
      if (!document.hidden && !preferencesRef.current && !propsRef.current.suspended) {
        const pointer=mousePosition.current;if(desktop&&pointer){const world=renderer.worldPoint(pointer.x,pointer.y);engine.aimAtCursor(world.x,world.y);}
        engine.advance(previous===null?0:(now-previous)/1000);
        const current=sceneIsCurrent();
        sampleWorldFps(current&&engine.phase==="playing");
        const needsPaint=engine.phase==="playing"||engine.phase!==lastPaintPhase||engine.viewRevision!==lastPaintRevision||engine.equipment!==lastEquipment;
        if(current&&needsPaint&&engine.phase!=="opening"&&engine.phase!=="homecoming"&&paintLimiter.due(now,propsRef.current.fpsLimit??60)){
          renderer.paint(engine);refreshControlBackdrops(svg);cooldowns.paint(engine,attackButton.current,energyButton.current);
          lastPaintPhase=engine.phase;lastPaintRevision=engine.viewRevision;lastEquipment=engine.equipment;
          if(sampling)runnerFramePainted(now,performance.now()-before);
        }
        previous=now;
      }else{
        previous=null;sampleWorldFps(false);
      }
    };
    const stopFrames=startVisibleFrameLoop(tick,()=>{previous=null;paintLimiter.reset();sampleWorldFps(false);});
    return () => { stopFrames(); renderer.dispose();observer.disconnect(); motion.removeEventListener("change", changeMotion); sampleWorldFps(false); };
  }, [area,level,endlessSeed,arcadeSeed,arcadeSegment,legacyHome,props.theme,graphicsQuality,desktop,pcUltra]);
  useEffect(() => { if (view.phase !== "playing") clearInput(); }, [view.phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const movement = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
    const down = (event: KeyboardEvent) => {
      if (preferencesRef.current || propsRef.current.suspended || ignoreGameKey(event)) return;
      const engine = engineRef.current;
      if (!engine) return;
      if (event.code === "Escape") { event.preventDefault(); if(event.repeat)return; clearInput(); if(defeatPlannerRef.current){defeatPlannerRef.current=false;setDefeatPlanner(false);}else if(mapOpenRef.current){mapOpenRef.current=false;setMapSnapshot(null);engine.resume();}else if (engine.phase === "paused") engine.resume(); else engine.pause(); return; }
      if(event.code==="KeyM"&&!event.repeat&&mapOpenRef.current){event.preventDefault();clearInput();mapOpenRef.current=false;setMapSnapshot(null);engine.resume();return;}
      if(event.code==="KeyM"&&!event.repeat&&(engine.area==="sewer"||engine.area==="apartment"&&engine.expandedHome)&&engine.phase==="playing"){event.preventDefault();clearInput();engine.pause();mapOpenRef.current=true;setMapSnapshot({player:{...engine.player},cleared:[...engine.cleared],gates:engine.levelData.gates.map((_,i)=>engine.gateOpen(i))});return;}
      if (engine.phase !== "playing") return;
      // Space on a focused button keeps its native click behavior.
      if (event.code === "Space" && (event.target as HTMLElement)?.closest("button")) return;
      if (movement.has(event.code) || event.code === "KeyJ") { event.preventDefault();if(!acceptAdventureHold(keys.current,event.code,event.repeat))return;if(movement.has(event.code))viewportRef.current?.focus({preventScroll:true});updateInput(); }
      if (!event.repeat && ["Space", "ShiftLeft", "ShiftRight", "KeyK"].includes(event.code)) { event.preventDefault(); engine.dodge(); }
      if (!event.repeat && event.code === "KeyE") { event.preventDefault(); engine.interact(); }
      if (!event.repeat && event.code === "KeyH") { event.preventDefault(); engine.heal(); }
      if (!event.repeat && event.code === "KeyF") { event.preventDefault(); engine.activateSurge(); }
      if (!event.repeat && event.code === "KeyQ") { event.preventDefault(); engine.activateEnergyWave(); }
      if (!event.repeat && event.code === "KeyL") { event.preventDefault(); engine.activateShield(); }
      if (!event.repeat && /^(?:Digit|Numpad)[1-8]$/.test(event.code)) { event.preventDefault(); engine.selectWeapon(WEAPON_ORDER[Number(event.code.at(-1))-1]); }
    };
    const up = (event: KeyboardEvent) => { if (keys.current.delete(event.code)) { event.preventDefault(); updateInput(); } };
    const releaseMouse=(event:globalThis.PointerEvent)=>{if(mouseHeld.current&&event.pointerType==="mouse"&&(event.button===0||event.type==="pointercancel")){mouseHeld.current=false;updateInput();}};
    window.addEventListener("pointerup",releaseMouse);window.addEventListener("pointercancel",releaseMouse);
    const unwatchOrientation=observeControlOrientation(window.matchMedia("(orientation: landscape)"),clearInput);
    const unwatchInterruption=observeGameInterruption(window,document,()=>{clearInput();engineRef.current?.pause();});
    window.addEventListener("keydown", down);window.addEventListener("keyup", up);
    return () => { unwatchOrientation();unwatchInterruption();window.removeEventListener("pointerup",releaseMouse);window.removeEventListener("pointercancel",releaseMouse);window.removeEventListener("keydown", down);window.removeEventListener("keyup", up);clearInput(); };
  }, [clearInput,updateInput]);
  const moveStick = (event: PointerEvent<HTMLButtonElement>) => {
    if (stickPointer.id !== event.pointerId || view.phase !== "playing") return;
    stickLastActivity.current=Date.now();
    if(event.type==="pointermove"&&event.pointerType==="mouse"&&event.buttons===0){stopStick();return;}
    const r = event.currentTarget.getBoundingClientRect(), dx = event.clientX - r.left - r.width / 2, dy = event.clientY - r.top - r.height / 2;
    const distance = Math.hypot(dx, dy), radius = Math.max(10,Math.min(r.width*.3,(r.width-46)/2-4)), ratio = Math.max(1, distance / radius);
    inputRef.current.x = distance < 5 ? 0 : dx / ratio / radius; inputRef.current.y = distance < 5 ? 0 : dy / ratio / radius;
    if (nubRef.current) nubRef.current.style.transform = `translate(${dx / ratio}px, ${dy / ratio}px)`;
    updateInput();
  };
  const releaseStick=(event:PointerEvent<HTMLButtonElement>)=>stopStick(event.pointerId);
  const releaseAttack=(event:PointerEvent<HTMLButtonElement>)=>stopAttack(event.pointerId,event.type!=="pointerup");
  const aimMouse=(event:PointerEvent<HTMLDivElement>)=>{
    if(!desktop||preferencesRef.current||propsRef.current.suspended||event.pointerType!=="mouse"||view.phase!=="playing"||(event.target as Element).closest("button,.adventure-card,.adventure-overlay"))return;
    const r=event.currentTarget.getBoundingClientRect();mousePosition.current={x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height};
  };
  useEffect(()=>{clearInput();},[desktop,clearInput]);
  useEffect(()=>{if(desktop&&view.phase==="playing")viewportRef.current?.focus({preventScroll:true});},[desktop,view.phase]);
  const pause = (event?:{nativeEvent:globalThis.MouseEvent}) => {
    if(pauseGestureClickWasHandled(pauseClickPointer.current,event?.nativeEvent))return;
    const engine=engineRef.current;
    if(!engine||!["playing","dialogue","opening"].includes(engine.phase))return;
    clearInput();engine.pause();
  };
  const secondaryPauseTouch=secondaryPauseGesture(pausePointer,pauseClickPointer,id=>view.phase==="playing"&&((stickPointer.touch&&id!==stickPointer.id)||(attackPointer.touch&&id!==attackPointer.id)),pause);
  const openMap=()=>{pause();const engine=engineRef.current;if(engine){setMapSnapshot({player:{...engine.player},cleared:[...engine.cleared],gates:engine.levelData.gates.map((_,i)=>engine.gateOpen(i))});mapOpenRef.current=true;}};
  const closeMap=()=>{clearInput();setMapSnapshot(null);mapOpenRef.current=false;engineRef.current?.resume();};
  const chromeHidden=view.phase!=="playing"||mapOpen||!!props.suspended||preferences.active;
  const combat = view.area === "sewer" || view.area === "apartment" && view.total > view.defeated;
  const actionWeapon = view.area === "sewer" ? view.weapon : "fist";
  const areaName = view.arcade?`Аркада · зал ${view.arcadeCleared+view.room+1}`:view.area === "apartment" ? HOME_ROOMS.find(r=>r.id===view.homeRoom)?.name??"Квартира Кнопика" : view.area === "basement" ? "Подвал" : layout.name;
  return <GameModal className={`adventure-game pixel-game theme-${props.theme} ${desktop?"is-desktop":""} ${pcUltra?"is-pc-ultra":""}${view.cinematic?" cinematic-active":""}`} label="Приключение Кнопика" hideFrameRate={chromeHidden} onDismiss={()=>{if(view.cinematic)return;if(defeatPlannerRef.current)showDefeatPlanner(false);else if(mapOpenRef.current)closeMap();else pause();}}>
    <DamagePulse surfaceRef={damageRef} concealed={preferences.active||!!props.suspended||mapOpen||view.phase==="paused"||view.phase==="levels"}/>
    <div data-world-chrome-hidden={chromeHidden?"true":"false"} data-world-graphics={view.area==="sewer"?graphicsModes(graphicsQuality).world:props.worldGraphics??"soft"} data-dungeon-mobile={view.area==="sewer"&&!desktop?"true":undefined} className={`adventure-layout ${view.area==="apartment"?"is-apartment":""} ${view.phase==="levels"?"is-level-menu":""} ${view.cinematic?"is-opening":""} ${mapOpen?"is-map-open":""}`}>
      <GamePlayHud balance={props.balance} place={areaName} eyebrow={view.area==="sewer"?"ПОДЗЕМЕЛЬЕ":"ДОМ КНОПИКА"} hp={view.hp} atRisk={combat&&!view.shieldReady} concealed={chromeHidden} onMap={openMap} onPause={pause} secondaryPauseTouch={view.area==="sewer"?secondaryPauseTouch:undefined} mapDisabled={view.phase!=="playing"||!(view.area==="sewer"||view.area==="apartment"&&view.checkpoint>=3)} pauseDisabled={!["playing","dialogue"].includes(view.phase)} mapLabel={view.area==="apartment"?"План квартиры · M":"Карта уровня · M"}/>

      <div className="adventure-viewport" ref={viewportRef} tabIndex={0} aria-label="Игровое поле. WASD — движение, мышь — прицел, J — атака, пробел — кувырок" onClickCapture={event=>{if(desktop&&event.detail>0&&(event.target as Element).closest("button")&&!(event.target as Element).closest(".adventure-card,.adventure-overlay"))viewportRef.current?.focus({preventScroll:true});}} onPointerMove={aimMouse} onPointerDown={event=>{
        if(!desktop||preferencesRef.current||propsRef.current.suspended||event.pointerType!=="mouse"||event.button!==0||view.phase!=="playing"||(event.target as Element).closest("button,.adventure-card,.adventure-overlay"))return;
        event.preventDefault();viewportRef.current?.focus({preventScroll:true});aimMouse(event);mouseHeld.current=true;updateInput();
      }} onPointerLeave={()=>{if(!mouseHeld.current){mousePosition.current=null;engineRef.current?.setAim(null,null);}}}>
        <AdventureScene desktop={desktop} pcUltra={pcUltra} dungeonCameraLayers weaponTier={props.weaponTier} weaponUpgrades={props.equipment.weaponUpgrades} key={`${area}-${level}-${endlessSeed}-${arcadeSeed}-${arcadeSegment}-${legacyHome}-${props.theme}-${desktop}-${pcUltra}`} layout={layout} ref={svgRef} area={view.area} theme={props.theme} level={view.level} keepsakes={props.keepsakes} legacyHome={view.checkpoint<2} homeRoom={view.homeRoom} vaultBalance={props.vaultBalance} barDrinks={props.barDrinks} brewing={props.brewing} destinationsDisabled={view.phase !== "playing" || view.area === "apartment" && view.total > view.defeated} onDestination={chooseDestination}/>

        {desktop&&view.phase==="playing"&&!mapOpen&&<div className="pc-combat-readout"><small>{view.dodgeReady?"ПРОБЕЛ · КУВЫРОК ГОТОВ":"КУВЫРОК · ПЕРЕЗАРЯДКА"}</small></div>}
        {view.area==="sewer"&&view.level===1&&view.completedLevel<1&&trainingStep<6&&view.phase==="playing"&&props.onTrainingStep&&<AdventureTrainingOverlay clock={engineRef} step={trainingStep} onStep={props.onTrainingStep}/>}
        {view.phase==="playing"&&view.notice&&<div className="dungeon-action-notice" role="status">{view.notice}</div>}
        {mapSnapshot&&<div className="adventure-overlay dungeon-map-overlay" data-world-map-overlay="">{view.area==="apartment"?<ApartmentMap player={mapSnapshot.player} objective={view.objective} onClose={closeMap}/>:<DungeonMap layout={layout} view={view} player={mapSnapshot.player} cleared={mapSnapshot.cleared} gates={mapSnapshot.gates} onClose={closeMap}/>}</div>}
        {view.phase === "dialogue" && <div className="adventure-dialogue adventure-card"><strong>{view.speaker}</strong><p>{view.dialogue}</p><button className="adventure-primary" type="button" onClick={() => engineRef.current?.nextDialogue()}>Дальше →</button></div>}
        {view.phase==="levels" && <div className="adventure-overlay"><DungeonCampaignMenu preparation={{healCount:props.healCount,shieldCount:props.shieldCount,shieldReady:view.shieldReady,surgeCount:props.surgeCount,laboratory:props.laboratory,walletCoins:props.balance}} seenSahurs={props.seenSahurs??[]} upgrades={props.equipment.weaponUpgrades} skin={props.equipment.skin} view={view} zone={menuZone} onZone={setMenuZone} onEndless={fresh=>{clearInput();engineRef.current?.startEndless(fresh);}} onArcade={()=>{clearInput();engineRef.current?.startArcade();}} onLevel={id=>{clearInput();engineRef.current?.selectLevel(id);}} onClose={()=>engineRef.current?.closeLevels()}/></div>}
        {view.phase === "paused" && !mapOpen && <div className="adventure-overlay" data-world-menu-overlay=""><section className="adventure-card adventure-pause-card"><small>{areaName}</small><h2>Пауза</h2>{view.area==="sewer"&&<p className="adventure-task-progress">{view.arcade?`Пройдено залов: ${view.arcadeCleared+view.clearedRooms}`:`Задания: ${view.tasksDone}/${view.tasksTotal}`}</p>}<button className="adventure-primary" type="button" autoFocus onClick={() => engineRef.current?.resume()}>Продолжить</button><PauseSettingsButton className="adventure-secondary"/>{view.area==="apartment"&&props.onCoop&&<button className="adventure-secondary" type="button" onClick={props.onCoop}>Играть вдвоём · онлайн</button>}<button className="adventure-secondary" type="button" onClick={() => { if(view.cinematic){engineRef.current?.resume();engineRef.current?.skipOpening();}else engineRef.current?.exitToApartment(); }}>{view.cinematic ? "Пропустить вступление" : "Выйти в квартиру"}</button><ExitGameButton className="adventure-secondary"/></section></div>}
        {view.phase === "dead" && defeatPlanner && canPrepareAfterDefeat(view) && <div className="adventure-overlay"><DefeatPreparationPanel stock={{healCount:props.healCount,shieldCount:props.shieldCount,shieldReady:view.shieldReady,surgeCount:props.surgeCount,laboratory:props.laboratory,walletCoins:props.balance}} level={view.level} onBack={()=>showDefeatPlanner(false)} onHome={()=>{clearInput();showDefeatPlanner(false);engineRef.current?.leaveDefeatedCampaign();}}/></div>}
        {view.phase === "dead" && !(defeatPlanner&&canPrepareAfterDefeat(view)) && <div className="adventure-overlay adventure-defeat-overlay"><section className="adventure-card adventure-defeat-card" aria-label="Поражение"><header className="adventure-defeat-heading"><AdventureHeart filled={false}/><h2>Кнопик, вставай!</h2></header><div className="adventure-defeat-summary"><p>{view.arcade?"Тренировка окончена":"Активный баланс сгорел."}</p><div className="adventure-death-loss">−{view.lostCoins.toLocaleString("ru-RU")} <small>KC</small></div></div><p className="adventure-death-tip">Деньги в сейфе и запас предметов сохранены.{canPrepareAfterDefeat(view)?<> Можно вернуться домой и подготовить припасы. В сводке — запас, рецепты и готовность источников.</>:<> Щит спасёт от следующей гибели.</>}</p><div className="adventure-defeat-actions" data-two-actions={canPrepareAfterDefeat(view)}><button className="adventure-primary" type="button" onClick={() => {clearInput();showDefeatPlanner(false);engineRef.current?.restart();}}>Начать уровень заново</button>{canPrepareAfterDefeat(view)&&<button className="adventure-secondary" type="button" onClick={()=>{clearInput();showDefeatPlanner(false);engineRef.current?.leaveDefeatedCampaign();}}>Подготовиться в квартире</button>}</div>{canPrepareAfterDefeat(view)&&<button className="adventure-secondary defeat-preparation-link" type="button" aria-label="Припасы после поражения" onClick={()=>{clearInput();showDefeatPlanner(true);}}>Припасы · посмотреть запас →</button>}</section></div>}
        {view.phase==="won"&&view.endlessFloor>0&&<div className="adventure-overlay"><EndlessCamp view={view} onContinue={choice=>{clearInput();engineRef.current?.continueEndless(choice);}} onHome={()=>engineRef.current?.returnHome()}/></div>}
        {combat && view.phase==="playing" && !mapOpen && <div className="adventure-toolbelt" aria-label="Оружие и предметы">
        {view.area === "sewer" && <AdventureWeaponPicker skin={props.equipment.skin} ref={weaponsRef} phase={view.phase} weapon={view.weapon} weaponTier={view.weaponTier} onSelect={weapon => engineRef.current?.selectWeapon(weapon)}/>}
        <div className="adventure-supplies-line"><AdventureSupplies surgeCount={props.surgeCount} surgeSeconds={view.surgeSeconds} onSurge={()=>engineRef.current?.activateSurge()} phase={view.phase} healCount={props.healCount} shieldCount={props.shieldCount} canHeal={view.canHeal} shieldReady={view.shieldReady} onHeal={() => engineRef.current?.heal()} onShield={() => engineRef.current?.activateShield()}/>
          {props.equipment.accessory==="cape"&&<AdventureEnergyButton ref={energyButton} disabled={view.phase!=="playing"||!view.energyReady} onActivate={()=>engineRef.current?.activateEnergyWave()}/>}</div>
        </div>}
      </div>
      {desktop&&<DesktopControlGuide/>}
      <footer aria-hidden={chromeHidden||undefined} inert={chromeHidden} data-training-step={view.area==="sewer"&&view.level===1&&view.completedLevel<1&&trainingStep<6?trainingStep:undefined} className={`adventure-controls ${combat ? "has-combat" : ""}`} aria-label="Управление Кнопиком">
        <div className="adventure-controller-row">
        <GameMovementStick stickRef={stickRef} nubRef={nubRef} disabled={chromeHidden} onDown={event => {
          if(chromeHidden||!stickPointer.press(event))return;
          event.preventDefault();moveStick(event);
        }} onMove={moveStick} onRelease={releaseStick}/>
        <div className="adventure-actions">
          {!view.canFinish&&<button data-game-control="interact" className="adventure-interact" type="button" disabled={view.phase !== "playing" || !view.interaction} onClick={() => engineRef.current?.interact()}><GameControlSurface/><span className="game-control-label">{view.interaction || "Действие · E"}</span></button>}
          {view.canFinish ? <button data-game-control="finish" className="adventure-primary adventure-finish" type="button" onClick={() => { clearInput(); engineRef.current?.finishLevel(); }}><GameControlSurface/><span className="game-control-label">Завершить ✓</span></button> : <div className="adventure-combat-buttons">
          <AdventureDodgeButton disabled={view.phase !== "playing" || !view.dodgeReady} ready={view.dodgeReady} onDodge={() => engineRef.current?.dodge()}/>
          <button ref={attackButton} data-game-control="attack" className="adventure-attack adventure-cooldown-button" type="button" disabled={chromeHidden} aria-label="Атака · ЛКМ или J" onPointerDown={event=>{if(chromeHidden||!attackPointer.press(event))return;event.preventDefault();engineRef.current?.requestAttack();updateInput();}} onPointerUp={releaseAttack} onPointerCancel={releaseAttack} onLostPointerCapture={releaseAttack} onClick={event => { if (event.detail === 0&&!chromeHidden) engineRef.current?.requestAttack(); }}><GameControlSurface><span className="adventure-cooldown-fill" data-cooldown-fill=""/></GameControlSurface><AdventureWeaponArt weapon={actionWeapon} icon skin={props.equipment.skin}/><small>{actionWeapon==="sabre"?"Взмах":actionWeapon==="fist"?"Удар":actionWeapon==="arc"?"Разряд":"Выстрел"}</small></button>
        </div>}</div>
        </div>
      </footer>

    </div>
    {!view.cinematic&&view.phase!=="homecoming"&&<div key={`${view.area}-${view.level}`} className="adventure-arrival" aria-hidden="true"/>}
    {view.phase==="homecoming"&&<AdventureHomecomingCinema clock={engineRef}/>}
    {view.cinematic && <AdventureOpeningCinema clock={engineRef} theme={props.theme}/>}
  </GameModal>;
}
