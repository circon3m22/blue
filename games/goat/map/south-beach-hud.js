import {hud,icon} from '../hud.js'
import {mountSouthBeachCombatInput} from './south-beach-combat-input.js'

// Walking shares the map HUD, but combat controls belong only to the south beach.
export function mountSouthBeachHud(actions){
 const root=document.querySelector('#southBeachHud')
 const $=id=>root.querySelector('#'+id)
 const header=root.querySelector('header'),touch=$('southTouch'),keys=$('southKeys').firstElementChild
 const menu=$('southMenu'),pad=$('southPad'),stick=$('southPadStick')
 const zoom=$('southZoom'),zoomToggle=$('southZoomToggle'),zoomDrawer=$('southZoomDrawer')
 const zoomRange=$('southZoomRange'),zoomValue=$('southZoomValue')
 const zoomNumber=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2})
 const view=$('southView'),camera=$('southCam'),graphics=$('southGraphics')
 const audio=$('southAudio'),run=$('southRun'),jump=$('southJump'),state=$('southState')
 const peaceButton=$('southPeace'),helpText=$('southSettingsHelp'),battleHud=$('southBattleHud')
 let active=false,paused=false,photoMode=false,combatZone=false,fixedView=true,peaceful=false,peaceKey='korda-south-peaceful'
 function loadPeace(){try{return localStorage.getItem(peaceKey)==='1'}catch{return false}}
 peaceful=loadPeace()
 function setCombatRegion(id){
  const key=id==='mangrove'||id==='marsh'?'korda-swamp-peaceful:'+id:'korda-south-peaceful'
  if(peaceKey!==key){peaceKey=key;peaceful=loadPeace();showPeace()}
 }
 const modes=['3D','Пиксели','Крупные пиксели']
 const walkingKeys='WASD · Shift бег · Пробел прыжок · C камера · F фото · P графика'
 const combatKeys='WASD · Shift бег · Пробел прыжок · Q кувырок · ЛКМ атака · 1–4 оружие · G граната · R магазин · C камера'
 const zoomHelp='Для масштаба зажми Shift и крути колесо. На телефоне сведи или разведи два пальца.'
 const combatZoomHelp='В виде сверху отдаление настраивается ползунком, Shift + колесом или двумя пальцами.'
 const combatHelp='Солнца лечат. Оружие выбирай колесом мыши или веди палец от кнопки оружия. '
 hud()
 const combat=mountSouthBeachCombatInput({root,actions,enabled:()=>active&&combatZone&&!paused&&!photoMode})
 audio.hidden=!actions.mute
 view.hidden=!actions.view
 camera.hidden=!actions.photo
 graphics.hidden=!actions.graphics
 peaceButton.hidden=!actions.peace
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
  const travel=r.width*35/108,k=Math.max(travel,Math.hypot(x,z)),dx=x/k,dz=z/k
  stick.style.transform='translate('+travel*dx+'px,'+travel*dz+'px)'
  actions.move(dx,dz)
 }
 const releasePad=drag(pad,steer,steer,()=>{stick.style.transform='';actions.move(0,0)})
 const releaseRun=drag(run,()=>actions.run(true),()=>{},()=>actions.run(false))
 const releaseJump=drag(jump,actions.jump,()=>{},()=>{})
 jump.onclick=e=>{if(e.detail===0&&active&&!paused&&!photoMode)actions.jump()}
 function resetInput(){
  releasePad();releaseRun();releaseJump()
  actions.move(0,0);actions.run(false)
  combat.stop()
 }
 function showKeys(){
  const help=(combatZone?combatKeys:walkingKeys)+(fixedView?'':combatZone?' · ПКМ обзор':' · Мышь обзор')
  if(keys.textContent!==help)keys.textContent=help
 }
 function zoomAvailable(){return active&&combatZone&&fixedView&&!photoMode&&!paused&&Boolean(actions.zoom)}
 function toggleZoom(open){
  zoomDrawer.hidden=!open
  zoomToggle.classList.toggle('on',open)
  zoomToggle.setAttribute('aria-expanded',String(open))
 }
 function syncZoomVisibility(){
  zoom.hidden=!zoomAvailable()
  if(zoom.hidden&&!zoomDrawer.hidden)toggleZoom(false)
 }
 function setZoomState({value,min,max}){
  zoomRange.min=String(min);zoomRange.max=String(max)
  const v=value.toFixed(2),label=zoomNumber.format(Number(v))+' м'
  if(zoomRange.value!==v)zoomRange.value=v
  if(zoomValue.textContent!==label)zoomValue.textContent=label
  zoomRange.setAttribute('aria-valuetext',label)
 }
 zoomToggle.onclick=()=>{if(zoomAvailable()&&!combat.wheelOpen)toggleZoom(zoomDrawer.hidden)}
 zoomRange.oninput=()=>{if(zoomAvailable()&&!combat.wheelOpen)actions.zoom(Number(zoomRange.value))}
 function setViewState({fixed,graphics:mode,photo=photoMode}={}){
  if(typeof fixed==='boolean'){
   view.classList.toggle('on',fixed&&!photo)
   view.setAttribute('aria-pressed',String(fixed&&!photo))
   fixedView=fixed;showKeys()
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
  syncZoomVisibility()
 }
 setViewState({fixed:true,graphics:1})
 camera.setAttribute('aria-pressed','false')
 function showPause(on,focus=true){
  if(!active||paused===on)return
  paused=on
  resetInput()
  header.inert=touch.inert=battleHud.inert=zoom.inert=on
  syncZoomVisibility()
  menu.hidden=!on
  actions.pause(on)
  if(focus)(on?$('southResume'):document.querySelector('canvas')).focus({preventScroll:true})
 }
 function setActive(value){
  if(active===value)return
  if(!value){showPause(false,false);setViewState({photo:false});setCombatActive(false)}
  resetInput()
  active=value;root.hidden=!value;syncZoomVisibility()
 }
 function setCombatActive(on){
  on=Boolean(on)
  if(combatZone===on)return
  combat.stop();combatZone=on
  root.classList.toggle('combat',on)
  helpText.textContent=on?combatHelp+combatZoomHelp:zoomHelp
  syncZoomVisibility()
  showKeys()
  if(on){combat.sync();combat.setBusy()}
 }
 function update({village,region,swimming,indoors,run:running,rolling=false,rollCooldown=0}){
  if(!active)return
  const label=swimming?'В воде':indoors?'В домике':village?'Ракушки':region||'Южный пляж'
  if(state.textContent!==label)state.textContent=label
  run.classList.toggle('on',running)
  if(combatZone)combat.setBusy({swimming,rolling,rollCooldown})
 }
 function showPeace(){
  peaceButton.textContent=peaceful?'Без врагов · вкл':'Без врагов · выкл'
  peaceButton.classList.toggle('on',peaceful);peaceButton.setAttribute('aria-pressed',String(peaceful))
 }
 showPeace()
 peaceButton.onclick=()=>{
  if(!paused||!combatZone||!actions.peace)return
  peaceful=!peaceful;showPeace()
  try{localStorage.setItem(peaceKey,peaceful?'1':'0')}catch{}
  actions.peace(peaceful)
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
 return {setActive,setCombatActive,setCombatRegion,combat,update,setViewState,setZoomState,togglePause:()=>showPause(!paused),pause:()=>showPause(true),resetInput,setMuted,get paused(){return paused},get peaceful(){return peaceful}}
}
