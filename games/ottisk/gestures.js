'use strict';
// A drag anywhere steers. The second finger is independent of the steering
// finger, so pouring can continue while rounding a bend.
function paperGesture(surface,{blocked,start,tap,hold,swipe}){
  let anchor,second,vector;
  function steer(e){
    if(e.pointerId!==anchor?.id)return;
    const dx=e.clientX-anchor.x,dy=e.clientY-anchor.y;
    const len=Math.hypot(dx,dy),radius=Math.max(32,Math.min(innerWidth,innerHeight)*.085);
    if(len>radius){
      anchor.x=e.clientX-dx*radius/len;
      anchor.y=e.clientY-dy*radius/len;
    }
    vector=len<4?null:{x:dx/Math.max(radius,len),y:dy/Math.max(radius,len)};
  }
  function release(){anchor=second=vector=null;}
  surface.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||blocked())return;
    e.preventDefault();start();
    surface.setPointerCapture(e.pointerId);
    const finger={id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now()};
    if(!anchor)anchor=finger;
    else if(!second)second=finger;
  });
  surface.addEventListener('pointermove',steer);
  function lift(e){
    if(e.pointerId===anchor?.id)anchor=vector=null;
    if(e.pointerId!==second?.id)return;
    const prev=second;second=null;
    if(e.type!=='pointerup'||blocked())return;
    if(swipe&&Math.hypot(e.clientX-prev.x,e.clientY-prev.y)>26)swipe();
    else if(performance.now()-prev.time<190)tap();
    else hold?.();
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,lift);
  return {release,read:()=>({active:!!anchor,vector,pouring:!!second&&performance.now()-second.time>=190})};
}
