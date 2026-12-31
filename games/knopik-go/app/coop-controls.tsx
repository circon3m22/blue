"use client";
import {DESKTOP_QUERY} from "./desktop-experience";
import type {KnopikSkin} from "./knopik-skins";
import {GameControlSurface} from "./game-control-surface";
import {ignoreGameKey} from "./game-input-guard";
import {useEffect,useRef,useState,type KeyboardEvent as ReactKeyboardEvent,type PointerEvent} from "react";
import {GameMovementStick} from "./game-movement-stick";
import {AdventureDodgeButton} from "./adventure-dodge-button";
import {AdventureWeaponArt} from "./adventure-level-art";
import {HeldGamePointer,observeControlOrientation,observeGameInterruption,observeJoystickRelease} from "./joystick-release";
import {WEAPON_ORDER,type AdventureWeapon} from "./adventure-levels";
import type {CoopControls} from "./coop-protocol";

export function CoopGameControls({controls,disabled,dodgeReady,onPause,onInterrupt,weapon,interaction,cape,energyReady,concealed=false,skin,heldTouchIds}:{heldTouchIds?:Set<number>;skin?:KnopikSkin;concealed?:boolean;interaction:string;cape:boolean;energyReady:boolean;controls:{set:(patch:Partial<CoopControls>)=>void;dodge:()=>void;energy:()=>void};disabled:boolean;dodgeReady:boolean;onPause:()=>void;onInterrupt:()=>void;weapon:AdventureWeapon}){
 const stick=useRef<HTMLButtonElement>(null),nub=useRef<SVGSVGElement>(null);
 const [movement]=useState(()=>new HeldGamePointer());
 const [attack]=useState(()=>new HeldGamePointer());
 const [interact]=useState(()=>new HeldGamePointer());
 const held=useRef(new Set<string>()),mouseHeld=useRef(false),stickVector=useRef({x:0,y:0}),lastMove=useRef(0);
 const buttonKeys=useRef({attack:false,interact:false});
 const blocked=disabled||concealed;
 const blockedRef=useRef(blocked);
 const actions=useRef({onPause,onInterrupt});
 useEffect(()=>{actions.current={onPause,onInterrupt};},[onPause,onInterrupt]);

 const sync=()=>{
  // The HUD may receive a second finger while any held touch still owns a
  // control. Expose actual pointer ownership, not a guessed touch count.
  if(heldTouchIds){heldTouchIds.clear();for(const pointer of [movement,attack,interact])if(pointer.touch&&pointer.id!==null)heldTouchIds.add(pointer.id);}
  const keys=held.current;
  const vector=movement.id!==null?stickVector.current:{
   x:Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft")),
   y:Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp")),
  };
  controls.set({...vector,attack:attack.id!==null||mouseHeld.current||buttonKeys.current.attack||keys.has("KeyJ"),interact:interact.id!==null||buttonKeys.current.interact||keys.has("KeyE")});
 };
 const releaseStick=(id?:number)=>{
  if(!movement.release(id))return;
  stickVector.current={x:0,y:0};
  if(nub.current)nub.current.style.transform="translate(0,0)";
  sync();
 };
 const releaseAction=(pointer:HeldGamePointer,id?:number)=>{if(pointer.release(id))sync();};
 const clear=()=>{
  // Clear all sources before publishing so held-help never sees a false edge.
  movement.release();attack.release();interact.release();held.current.clear();mouseHeld.current=false;
  stickVector.current={x:0,y:0};buttonKeys.current={attack:false,interact:false};
  if(nub.current)nub.current.style.transform="translate(0,0)";
  sync();
 };
 useEffect(()=>{blockedRef.current=blocked;if(blocked)clear();},[blocked]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  const watchers=[
   observeJoystickRelease(window,()=>movement.id,releaseStick,()=>movement.touch),
   observeJoystickRelease(window,()=>attack.id,()=>releaseAction(attack),()=>attack.touch),
   observeJoystickRelease(window,()=>interact.id,()=>releaseAction(interact),()=>interact.touch),
   observeControlOrientation(window.matchMedia("(orientation: landscape)"),clear),
   observeGameInterruption(window,document,()=>{clear();actions.current.onInterrupt();}),
  ];
  const keys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyJ","KeyE"]);
  const down=(e:KeyboardEvent)=>{
   if(ignoreGameKey(e))return;
   if(e.code==="Escape"){e.preventDefault();if(!e.repeat){clear();actions.current.onPause();}return;}
   if(blockedRef.current)return;
   if(e.code==="Space"&&(e.target as HTMLElement)?.closest("button"))return;
   if(keys.has(e.code)){e.preventDefault();stick.current?.closest(".adventure-layout")?.querySelector<HTMLElement>(".adventure-viewport")?.focus({preventScroll:true});held.current.add(e.code);sync();}
   if(!e.repeat&&["Space","ShiftLeft","ShiftRight","KeyK"].includes(e.code)){e.preventDefault();controls.dodge();}
   if(!e.repeat&&e.code==="KeyQ"){e.preventDefault();controls.energy();}
   if(!e.repeat&&/^(?:Digit|Numpad)[1-8]$/.test(e.code)){e.preventDefault();controls.set({weapon:WEAPON_ORDER[Number(e.code.at(-1))-1]});}
  };
  const up=(e:KeyboardEvent)=>{if(held.current.delete(e.code)){e.preventDefault();sync();}};
  const mouseDown=(e:globalThis.PointerEvent)=>{
   if(!blockedRef.current&&e.pointerType==="mouse"&&e.button===0&&window.matchMedia(DESKTOP_QUERY).matches&&(e.target as Element)?.closest(".coop-game .adventure-viewport")&&!(e.target as Element)?.closest("button,.adventure-overlay")){
    e.preventDefault();((e.target as Element).closest(".adventure-viewport") as HTMLElement)?.focus({preventScroll:true});mouseHeld.current=true;sync();
   }
  };
  const releaseMouse=(e:globalThis.PointerEvent)=>{if(mouseHeld.current&&e.pointerType==="mouse"&&(e.button===0||e.type==="pointercancel")){mouseHeld.current=false;sync();}};
  const timer=window.setInterval(()=>{if(movement.id!==null&&!movement.captured&&Date.now()-lastMove.current>12000)releaseStick();},500);
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);
  window.addEventListener("pointerdown",mouseDown);window.addEventListener("pointerup",releaseMouse);window.addEventListener("pointercancel",releaseMouse);
  return()=>{
   for(const stop of watchers)stop();
   window.clearInterval(timer);
   window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);
   window.removeEventListener("pointerdown",mouseDown);window.removeEventListener("pointerup",releaseMouse);window.removeEventListener("pointercancel",releaseMouse);
   clear();
  };
 },[]); // eslint-disable-line react-hooks/exhaustive-deps
 const move=(e:PointerEvent<HTMLButtonElement>)=>{
  if(movement.id!==e.pointerId||blockedRef.current)return;
  if(e.pointerType==="mouse"&&e.type==="pointermove"&&e.buttons===0){releaseStick();return;}
  lastMove.current=Date.now();const r=e.currentTarget.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,radius=Math.max(10,Math.min(r.width*.3,(r.width-46)/2-4)),n=Math.max(1,Math.hypot(dx,dy)/radius);
  stickVector.current={x:Math.hypot(dx,dy)<5?0:dx/n/radius,y:Math.hypot(dx,dy)<5?0:dy/n/radius};
  if(nub.current)nub.current.style.transform=`translate(${dx/n}px,${dy/n}px)`;
  sync();
 };
 const pressAction=(pointer:HeldGamePointer,event:PointerEvent<HTMLButtonElement>)=>{
  if(!blocked&&pointer.press(event)){event.preventDefault();sync();}
 };
 const releaseButtonKey=(kind:"attack"|"interact")=>{
  if(buttonKeys.current[kind]){buttonKeys.current[kind]=false;sync();}
 };
 const keyAction=(kind:"attack"|"interact",event:ReactKeyboardEvent<HTMLButtonElement>)=>{
  if(event.key!==" "&&event.key!=="Enter")return;
  event.preventDefault();
  if(event.type==="keyup"){releaseButtonKey(kind);return;}
  if(!blocked&&!event.repeat){buttonKeys.current[kind]=true;sync();}
 };
 return <footer aria-hidden={concealed||undefined} inert={concealed} className="adventure-controls has-combat coop-controls" aria-label="Управление в совместной игре"><div className="adventure-controller-row">
  <GameMovementStick stickRef={stick} nubRef={nub} disabled={blocked}
   onDown={e=>{if(!blocked&&movement.press(e)){e.preventDefault();move(e);}}} onMove={move} onRelease={e=>releaseStick(e.pointerId)}/>
  <div className="adventure-actions">
   <div className={`coop-utility-actions${cape?" has-cape":""}`}>
    <button data-game-control="interact" type="button" className="adventure-interact" disabled={blocked}
    onPointerDown={e=>pressAction(interact,e)}
    onPointerUp={e=>releaseAction(interact,e.pointerId)}
    onPointerCancel={e=>releaseAction(interact,e.pointerId)}
    onLostPointerCapture={e=>releaseAction(interact,e.pointerId)}
    onKeyDown={e=>keyAction("interact",e)} onKeyUp={e=>keyAction("interact",e)} onBlur={()=>releaseButtonKey("interact")}><GameControlSurface/><span className="game-control-label">{interaction}</span></button>
    {cape&&<button data-game-control="coop-energy" className="coop-energy" type="button" aria-label="Энергетическая волна плаща · Q" title="Энергетическая волна плаща · Q" disabled={blocked||!energyReady} onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();controls.energy();}} onClick={e=>{if(e.detail===0)controls.energy();}}><GameControlSurface/><span className="game-control-label">Волна{energyReady?"":" · зарядка"}</span></button>}
   </div>
   <div className="adventure-combat-buttons"><AdventureDodgeButton disabled={blocked||!dodgeReady} ready={dodgeReady} onDodge={()=>{controls.dodge();}}/>
    <button data-game-control="attack" className="adventure-attack" type="button" disabled={blocked} aria-label="Атаковать · ЛКМ или J"
    onPointerDown={e=>pressAction(attack,e)}
    onPointerUp={e=>releaseAction(attack,e.pointerId)}
    onPointerCancel={e=>releaseAction(attack,e.pointerId)}
    onLostPointerCapture={e=>releaseAction(attack,e.pointerId)}
    onKeyDown={e=>keyAction("attack",e)} onKeyUp={e=>keyAction("attack",e)} onBlur={()=>releaseButtonKey("attack")}><GameControlSurface/><AdventureWeaponArt weapon={weapon} icon skin={skin}/><small>{weapon==="fist"?"Удар":weapon==="sabre"?"Взмах":"Выстрел"}</small></button>
   </div>
  </div>
 </div></footer>;
}
