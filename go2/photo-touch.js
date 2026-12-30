// PHOTO-only touch controller. No movement, attacks, or free-flight bindings.
// Pointer IDs are owned from down to up/cancel, including after leaving PHOTO.
const PhotoTouch=(()=>{
  const HOLD=650, TAP=270, DOUBLE=370, SLOP=10, DOUBLE_SLOP=36, PINCH_SLOP=12;
  function bind(canvas,actions){
    const contacts=new Map(), blocked=new Set(), listeners=[];
    let timer=null, mode="idle", previousTap=null, pinchStart=0, pinchMoved=false;
    let ghostUntil=0, ghostPoint=null, outsideTouch=null;
    const touch=e=>e.pointerType==="touch"||e.pointerType==="pen";
    const canvasHit=e=>e.target===canvas||!!(e.target?.parentNode&&canvas.contains(e.target));
    const now=()=>performance.now();
    const eventTime=e=>Number.isFinite(e.timeStamp)?e.timeStamp:now();
    const enabled=()=>!!actions.enabled();
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const point=e=>({x:e.clientX,y:e.clientY});
    const absorb=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation()};
    function listen(target,name,fn,options=true){
      target.addEventListener(name,fn,options);
      listeners.push(()=>target.removeEventListener(name,fn,options));
    }
    function clearTimer(){if(timer!==null){clearTimeout(timer);timer=null}}
    function note(e){
      ghostUntil=now()+550;
      ghostPoint={...point(e),id:e.pointerId,at:now()};
    }
    function release(id){
      try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)}catch{}
    }
    function clearMode(){
      clearTimer(); mode="idle"; pinchStart=0; pinchMoved=false;
    }
    function reset(){
      clearMode();previousTap=null;
      // Preserve pointer ownership until their real terminal event. In
      // particular a rotation/mode exit must not let a still-held thumb fire.
      const ids=[...contacts.keys()];
      for(const id of ids)blocked.add(id);
      contacts.clear();
      for(const id of ids)release(id);
    }
    function pinchDistance(){
      const [a,b]=contacts.values();
      return a&&b?distance(a,b):0;
    }
    function armHold(id){
      clearTimer();
      timer=setTimeout(()=>{
        timer=null;
        if(!enabled()||mode!=="single"||contacts.size!==1||!contacts.has(id))return;
        mode="held"; previousTap=null;
        actions.capture();
      },HOLD);
    }
    function down(e){
      if(!touch(e))return;
      // Pointer IDs may be reused after a browser cancellation.
      blocked.delete(e.pointerId);
      if(!enabled()||!canvasHit(e)||e.button!==0){
        if(contacts.size)reset();
        outsideTouch={id:e.pointerId,target:e.target,at:now()};
        return;
      }
      outsideTouch=null;
      absorb(e);note(e);
      if(contacts.has(e.pointerId))return;
      const p=point(e);
      contacts.set(e.pointerId,{...p,start:p,at:eventTime(e)});
      try{canvas.setPointerCapture?.(e.pointerId)}catch{}
      if(contacts.size===1){
        mode="single";
        armHold(e.pointerId);
      }else{
        clearTimer();previousTap=null;
        if(contacts.size===2&&mode!=="blocked"){
          // After a completed long press, don't trigger another action
          // from this same contact sequence.
          if(mode==="held"){mode="blocked";return}
          mode="pinch";pinchStart=pinchDistance();pinchMoved=false;
        }else mode="blocked";
      }
    }
    function move(e){
      if(blocked.has(e.pointerId)){absorb(e);note(e);return}
      const p=contacts.get(e.pointerId);
      if(!p)return;
      absorb(e);note(e);
      if(!enabled()){reset();return}
      const next=point(e),dx=next.x-p.x,dy=next.y-p.y;
      p.x=next.x;p.y=next.y;
      if(mode==="single"&&distance(p,p.start)>=SLOP){
        clearTimer();previousTap=null;mode="drag";
        (actions.orbit||actions.pan)(p.x-p.start.x,p.y-p.start.y);
      }else if(mode==="drag"){
        if(dx||dy)(actions.orbit||actions.pan)(dx,dy);
      }else if(mode==="pinch"&&contacts.size===2){
        const d=pinchDistance();
        if(d<20){pinchStart=d;pinchMoved=false;return}
        if(pinchStart<20){pinchStart=d;return}
        if(pinchMoved||Math.abs(d-pinchStart)>=PINCH_SLOP){
          if(d!==pinchStart)actions.zoom?.(pinchStart,d);
          pinchStart=d;pinchMoved=true;
        }
      }
    }
    function end(e,canceled=false){
      const id=e.pointerId;
      if(blocked.delete(id)){absorb(e);note(e);release(id);return}
      const p=contacts.get(id);
      if(!p)return;
      absorb(e);note(e);
      const oldMode=mode, only=contacts.size===1;
      contacts.delete(id);clearTimer();release(id);
      if(canceled||!enabled()){
        reset();return;
      }
      if(!only){
        // No one-finger drag/tap/hold when a finger remains after pinch.
        mode="blocked";previousTap=null;
        return;
      }
      clearMode();
      // A late pointerup can carry movement not previously delivered.
      const endPoint=point(e), duration=eventTime(e)-p.at;
      if(oldMode==="single"&&duration>=HOLD&&distance(endPoint,p.start)<SLOP){
        previousTap=null;actions.capture();return;
      }
      if(oldMode!=="single"||duration<0||duration>TAP||distance(endPoint,p.start)>=SLOP){
        previousTap=null;return;
      }
      const at=eventTime(e);
      if(previousTap&&at>=previousTap.at&&at-previousTap.at<=DOUBLE&&distance(endPoint,previousTap)<=DOUBLE_SLOP){
        previousTap=null;
        actions.exit();
      }else previousTap={...endPoint,at};
    }
    function lost(e){
      // Our release after pointerup happens after deletion, not a cancel.
      if(contacts.has(e.pointerId)){note(e);reset()}
    }
    function ghost(e){
      const pointNear=ghostPoint&&distance(point(e),ghostPoint)<DOUBLE_SLOP;
      const syntheticTouch=touch(e)||e.sourceCapabilities?.firesTouchEvents;
      // A genuine new touch on a shutter/back/gallery button is not a ghost
      // from the previous canvas gesture, even if the positions overlap.
      if(outsideTouch&&(!ghostPoint||outsideTouch.at>=ghostPoint.at)&&now()-outsideTouch.at<=1000&&
         (e.pointerId===outsideTouch.id||e.target===outsideTouch.target||outsideTouch.target?.contains?.(e.target)))return;
      // Safari may dispatch an ordinary MouseEvent click after touch up.
      if((canvasHit(e)&&enabled()&&(syntheticTouch||pointNear))||
         (now()<ghostUntil&&pointNear&&(syntheticTouch||!e.pointerType)&&e.detail!==0))absorb(e);
    }
    function legacyTouch(e){
      const recentOwner=ghostPoint&&now()<ghostUntil&&(!outsideTouch||outsideTouch.at<ghostPoint.at);
      const terminal=e.type==="touchend"||e.type==="touchcancel";
      // Legacy touchend is delivered after pointerup in some engines. A
      // double-tap may already have exited PHOTO, but it is still our event.
      if(canvasHit(e)&&(contacts.size||enabled()||(recentOwner&&(terminal||blocked.size))))absorb(e);
    }
    // Window capture runs ahead of existing canvas handlers and protects
    // ownership even when pointer capture was denied or lost.
    listen(window,"pointerdown",down);
    listen(window,"pointermove",move);
    listen(window,"pointerup",e=>end(e));
    listen(window,"pointercancel",e=>end(e,true));
    listen(canvas,"lostpointercapture",lost);
    for(const ev of ["click","dblclick","contextmenu"])listen(window,ev,ghost);
    for(const ev of ["touchstart","touchmove","touchend","touchcancel","gesturestart"])
      listen(window,ev,legacyTouch,{capture:true,passive:false});
    for(const ev of ["blur","pagehide","go2orientation","orientationchange","resize"])
      listen(window,ev,reset);
    listen(document,"visibilitychange",reset);
    return {reset,destroy(){reset();blocked.clear();for(const dispose of listeners)dispose()}};
  }
  return {bind};
})();

// Explicit export for independently loaded world/input bundles.
globalThis.PhotoTouch=PhotoTouch;
