import type { ComponentProps, PointerEvent } from "react";
import type { HeldGamePointer } from "./joystick-release";
import {AdventureHeart} from './adventure-artwork';
import {ActiveBalance} from './active-balance';
import {GameUiIcon} from './game-ui-icon';

type SecondaryPauseTouch = Pick<ComponentProps<"button">,"onPointerDown"|"onPointerMove"|"onPointerUp"|"onPointerCancel"|"onLostPointerCapture">;

/** A second finger can reach the game controls without producing a click.
 * Only release inside this button pauses; primary touch and other input keep
 * their native click. The adventure owns the gesture across interruptions. */
export function secondaryPauseGesture(held:HeldGamePointer,lastTouch:{current:number|null},canStart:(id:number)=>boolean,pause:()=>void):SecondaryPauseTouch{
 const stop=(event:PointerEvent<HTMLButtonElement>)=>{held.release(event.pointerId);};
 const inside=(event:PointerEvent<HTMLButtonElement>)=>{
  const r=event.currentTarget.getBoundingClientRect();
  return event.clientX>=r.left&&event.clientX<r.right&&event.clientY>=r.top&&event.clientY<r.bottom;
 };
 return {
  onPointerDown:event=>{
   if(event.pointerType==="touch"&&held.id===null&&canStart(event.pointerId)&&held.press(event)){
    lastTouch.current=event.pointerId;event.preventDefault();
   }else if(event.pointerType!=="touch"||event.isPrimary)lastTouch.current=null;
  },
  onPointerMove:event=>{if(held.id===event.pointerId&&!inside(event))stop(event);},
  onPointerUp:event=>{if(held.release(event.pointerId)&&inside(event))pause();},
  onPointerCancel:stop,onLostPointerCapture:stop,
 };
}
export function pauseGestureClickWasHandled(id:number|null,event?:globalThis.MouseEvent){
 // Some engines report isPrimary=false even for a normal touch click.
 const pointer=event as globalThis.PointerEvent|undefined;
 return pointer?.pointerType==="touch"&&pointer.pointerId===id;
}

/** Bare vitals on the left, exactly two actions on the right. Keep the reserved
 * row mounted when an overlay opens, so pausing never reframes the camera. */
export function GamePlayHud({place,eyebrow,hp,balance,atRisk=false,partner,concealed=false,onMap,onPause,mapDisabled=false,pauseDisabled=false,secondaryPauseTouch,mapLabel='Карта · M'}:{
 place:string;eyebrow:string;hp:number;balance:number;atRisk?:boolean;
 partner?:{name:string;hp:number};concealed?:boolean;onMap:()=>void;onPause:()=>void;
 mapDisabled?:boolean;pauseDisabled?:boolean;secondaryPauseTouch?:SecondaryPauseTouch;mapLabel?:string;
}){
 return <header className="adventure-hud" aria-label={`${eyebrow} · ${place}`} aria-hidden={concealed||undefined} inert={concealed}>
  <div className="adventure-hud-primary">
   <div className="adventure-hud-stats">
    <div className="adventure-health" role="img" aria-label={`Здоровье: ${hp} из 3${partner?`. ${partner.name}: ${partner.hp} из 3`:''}`}>
     <AdventureHeart filled={hp>0}/><AdventureHeart filled={hp>1}/><AdventureHeart filled={hp>2}/>
     {partner&&<span className="adventure-partner-health" role="img" aria-label={`${partner.name}: ${partner.hp} из 3`} title={`${partner.name}: ${partner.hp} из 3`}><AdventureHeart filled={partner.hp>0}/><small>{partner.hp}</small></span>}
    </div>
    <ActiveBalance amount={balance} atRisk={atRisk} compact/>
   </div>
   <div className="adventure-header-actions">
    <button className="adventure-pause" type="button" aria-label="Пауза · Escape" title="Пауза" disabled={pauseDisabled} {...secondaryPauseTouch} onClick={onPause}><GameUiIcon kind="pause"/></button>
    <button className="adventure-pause dungeon-map-button" type="button" aria-label={mapLabel} title={mapLabel} disabled={mapDisabled} onClick={onMap}><GameUiIcon kind="map"/></button>
   </div>
  </div>
 </header>;
}
