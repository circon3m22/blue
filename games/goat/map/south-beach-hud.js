import {hud,icon} from '../hud.js'

// Only the playable beach uses the prototype HUD. Combat and collectible
// components are intentionally not exposed where the map lacks those systems.
export function mountSouthBeachHud(actions){
 const root=document.querySelector('#southBeachHud')
 const $=id=>root.querySelector('#'+id)
 const header=root.querySelector('header'),touch=$('southTouch'),keys=$('southKeys').firstElementChild
 const menu=$('southMenu'),pad=$('southPad'),stick=$('southPadStick')
 const view=$('southView'),camera=$('southCam'),graphics=$('southGraphics')
 const audio=$('southAudio'),run=$('southRun'),jump=$('southJump'),state=$('southState')
 let active=false,paused=false,photoMode=false
 const modes=['3D','Пиксели','Крупные пиксели']
 const walkingKeys='WASD · Shift бег · Пробел прыжок · C камера · F фото · P графика'
 hud()
 audio.hidden=!actions.mute
 view.hidden=!actions.view
 camera.hidden=!actions.photo
 graphics.hidden=!actions.graphics
 function setMuted(muted){
  audio.innerHTML=icon(muted?'mute':'sound')
  audio.setAttribute('aria-pressed',String(muted))
 }
 setMuted(false)

 // A contact can start a new action only inside the live HUD. Cancel capture
 // before hiding it; old fingers must not resume a direction on a reopened HUD.
 function drag(el,down,move,end){
  let id=null
  function clear(){
   const captured=id
   id=null
   if(captured===null)return
   if(el.hasPointerCapture(captured))el.releasePointerCapture(captured)
   end()
  }
  el.onpointerdown=e=>{
   if(!active||paused||photoMode||id!==null||e.button!==0)return
   e.preventDefault();id=e.pointerId
   el.setPointerCapture(id);down(e)
  }
  el.onpointermove=e=>{if(id===e.pointerId)move(e)}
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(id===e.pointerId)clear()}
  return clear
 }
 function steer(e){
  const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2
  // The original 35 px stick travel is in layout pixels. Convert from the
  // visually scaled footer so short mobile landscape has the same response.
  const scale=r.width/pad.offsetWidth||1,k=Math.max(35*scale,Math.hypot(x,z)),dx=x/k,dz=z/k
  stick.style.transform='translate('+35*dx+'px,'+35*dz+'px)'
  actions.move(dx,dz)
 }
 const releasePad=drag(pad,steer,steer,()=>{stick.style.transform='';actions.move(0,0)})
 const releaseRun=drag(run,()=>actions.run(true),()=>{},()=>actions.run(false))
 const releaseJump=drag(jump,actions.jump,()=>{},()=>{})
 jump.onclick=e=>{if(e.detail===0&&active&&!paused&&!photoMode)actions.jump()}
 function resetInput(){
  releasePad();releaseRun();releaseJump()
  actions.move(0,0);actions.run(false)
 }
 function setViewState({fixed,graphics:mode,photo=photoMode}={}){
  if(typeof fixed==='boolean'){
   view.classList.toggle('on',fixed&&!photo)
   view.setAttribute('aria-pressed',String(fixed&&!photo))
   const help=walkingKeys+(fixed?'':' · Мышь обзор')
   if(keys.textContent!==help)keys.textContent=help
  }
  if(modes[mode]){
   const label='Графика · '+modes[mode]
   if(graphics.textContent!==label)graphics.textContent=label
  }
  if(photoMode!==photo){
   resetInput()
   photoMode=photo
   root.classList.toggle('photo',photo)
   camera.setAttribute('aria-pressed',String(photo))
  }
 }
 setViewState({fixed:true,graphics:1})
 camera.setAttribute('aria-pressed','false')
 function showPause(on,focus=true){
  if(!active||paused===on)return
  paused=on
  resetInput()
  header.inert=touch.inert=on
  menu.hidden=!on
  actions.pause(on)
  if(focus)(on?$('southResume'):document.querySelector('canvas')).focus({preventScroll:true})
 }
 function setActive(value){
  if(active===value)return
  if(!value){showPause(false,false);setViewState({photo:false})}
  resetInput()
  active=value;root.hidden=!value
 }
 function update({village,swimming,indoors,run:running}){
  if(!active)return
  const label=swimming?'В воде':indoors?'В домике':village?'Ракушки':'Южный пляж'
  if(state.textContent!==label)state.textContent=label
  run.classList.toggle('on',running)
 }
 $('southPause').onclick=()=>showPause(true)
 $('southResume').onclick=()=>showPause(false)
 $('southRestart').onclick=()=>{actions.restart();showPause(false)}
 $('southExit').onclick=$('southFlight').onclick=()=>actions.exit()
 view.onclick=()=>{if(active&&!paused&&!photoMode)actions.view?.()}
 camera.onclick=()=>{if(active&&!paused)actions.photo?.()}
 graphics.onclick=()=>{if(active&&paused)actions.graphics?.()}
 audio.onclick=()=>{if(active&&!paused&&!photoMode&&actions.mute)setMuted(actions.mute())}
 menu.onkeydown=e=>{
  if(e.code!=='Tab')return
  const first=$('southResume'),last=$('southExit')
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 }
 return {setActive,update,setViewState,togglePause:()=>showPause(!paused),pause:()=>showPause(true),resetInput,setMuted,get paused(){return paused}}
}
