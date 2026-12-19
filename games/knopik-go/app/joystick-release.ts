/**
 * iOS Safari can lose an element's pointer capture without delivering a local
 * pointerup/lostpointercapture. Watch the window in capture phase and provide
 * touchend/touchcancel as a fallback. Does not interfere with other fingers.
 */
export function observeJoystickRelease(
  target:Pick<Window,"addEventListener"|"removeEventListener">,
  activePointer:()=>number|null,
  release:()=>void,
  ownsTouch:()=>boolean=()=>true,
  cancel:()=>void=release
):()=>void{
  const pointerEnded=(event:Event)=>{
    const active=activePointer();
    if(active!==null&&(event as PointerEvent).pointerId===active)(event.type==="pointerup"?release:cancel)();
  };
  const lastTouchEnded=(event:Event)=>{
    const active=activePointer(),touches=(event as TouchEvent).touches;
    if(active!==null&&ownsTouch()&&touches?.length===0)(event.type==="touchend"?release:cancel)();
  };
  // Capturing at window level catches releases which miss the joystick button.
  // The controls also watch for interruptions and a fresh primary pointer.
  const interrupted=()=>{if(activePointer()!==null)cancel();};
  // Child controls also emit blur: only interruption of the window clears a held input.
  target.addEventListener("blur",interrupted);
  target.addEventListener("pagehide",interrupted,{capture:true});
  target.addEventListener("pointerup",pointerEnded,{capture:true});
  target.addEventListener("pointercancel",pointerEnded,{capture:true});
  target.addEventListener("lostpointercapture",pointerEnded,{capture:true});
  target.addEventListener("touchend",lastTouchEnded,{capture:true});
  target.addEventListener("touchcancel",lastTouchEnded,{capture:true});
  return ()=>{
    target.removeEventListener("blur",interrupted);
    target.removeEventListener("pagehide",interrupted,{capture:true});
    target.removeEventListener("pointerup",pointerEnded,{capture:true});
    target.removeEventListener("pointercancel",pointerEnded,{capture:true});
    target.removeEventListener("lostpointercapture",pointerEnded,{capture:true});
    target.removeEventListener("touchend",lastTouchEnded,{capture:true});
    target.removeEventListener("touchcancel",lastTouchEnded,{capture:true});
  };
}

/** A held control owns exactly one pointer. A new primary pointer of the same
 * type can reclaim a control if the browser dropped the old release entirely. */
export class HeldGamePointer {
  #active: {id:number;type:string;target:Element} | null = null;
  get id(){return this.#active?.id ?? null;}
  get captured(){const active=this.#active;return !!active?.target.hasPointerCapture(active.id);}
  get touch(){return this.#active?.type === "touch";}

  press(event:Pick<PointerEvent,"button"|"pointerId"|"pointerType"|"isPrimary"> & {currentTarget:Element}){
    if(event.button!==0)return false;
    const active=this.#active;
    if(active && (!event.isPrimary || active.type!==event.pointerType))return false;
    if(active)this.release();
    this.#active={id:event.pointerId,type:event.pointerType,target:event.currentTarget};
    try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* Window fallback still observes release. */}
    return true;
  }

  release(pointerId?:number){
    const active=this.#active;
    if(!active || (pointerId!==undefined && active.id!==pointerId))return false;
    this.#active=null;
    try{if(active.target.hasPointerCapture(active.id))active.target.releasePointerCapture(active.id);}catch{/* Detached or already inactive. */}
    return true;
  }
}

/** Focus changes inside the page do not count as a system interruption. */
export function observeGameInterruption(
  target:Pick<Window,"addEventListener"|"removeEventListener">,
  doc:Pick<Document,"addEventListener"|"removeEventListener"|"hidden">,
  pause:()=>void
):()=>void{
  const onVisibility=()=>{if(doc.hidden)pause();};
  target.addEventListener("blur",pause);
  target.addEventListener("pagehide",pause);
  doc.addEventListener("visibilitychange",onVisibility);
  return ()=>{
    target.removeEventListener("blur",pause);
    target.removeEventListener("pagehide",pause);
    doc.removeEventListener("visibilitychange",onVisibility);
  };
}

/** A rotation changes the stick's geometry under a held thumb. Normal browser
 * toolbar resizes do not change orientation and must not drop live input. */
export function observeControlOrientation(media:Pick<MediaQueryList,"addEventListener"|"removeEventListener">,clear:()=>void):()=>void{
  media.addEventListener("change",clear);
  return ()=>media.removeEventListener("change",clear);
}
