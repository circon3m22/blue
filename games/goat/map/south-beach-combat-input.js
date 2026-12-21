import {Vector2} from 'three'
import {selector} from '../weapons.js'

// The south beach borrows GOAT's exact selector and control semantics. The
// window/canvas remains owned by the map, so callbacks run only in this zone.
export function mountSouthBeachCombatInput({root,actions,enabled}){
 const $=id=>root.querySelector('#'+id)
 const fire=$('fire'),toss=$('toss'),roll=$('roll'),ammo=$('ammo'),weapon=$('weapon')
 const wheelElement=$('wheel'),header=root.querySelector('header'),touchFooter=$('southTouch')
 const cursor=new Vector2();cursor.manual=false
 let touch=matchMedia('(pointer:coarse)').matches,selected=1,ready=false
 let mouseContact=null,mouseButton=null,grenade=null,busy=false,rollBlocked=false
 const attacks=new Set(),releases=[]
 const usable=()=>enabled()&&!busy
 function aim(e){
  if(!enabled()||e.pointerType!=='mouse'||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return false
  cursor.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);cursor.manual=true
  return true
 }
 addEventListener('pointerdown',e=>{
  if(!enabled())return
  touch=e.pointerType==='touch'
  if(touch)cursor.manual=false
 },true)
 function pressAttack(owner){
  if(!usable()||attacks.has(owner))return
  attacks.add(owner);actions.attack?.(true,false)
 }
 function releaseAttack(owner,cancelled){
  if(attacks.delete(owner)&&!attacks.size)actions.attack?.(false,cancelled)
 }
 function beginGrenade(owner){
  if(!usable()||grenade!==null)return
  grenade=owner;actions.grenadeStart?.()
 }
 function endGrenade(owner,cancelled){
  if(grenade!==owner)return
  grenade=null
  if(cancelled)actions.grenadeCancel?.();else actions.grenadeEnd?.()
 }
 function fitWheel(){
  // The actual selector reads this DOM rectangle when resolving its sectors,
  // so keep the visible outer icons and the active sectors centered together.
  const b=wheelElement.getBoundingClientRect(),h=header.getBoundingClientRect(),f=touchFooter.getBoundingClientRect()
  function center(value,a,z,half){return z-a<2*half?(a+z)*.5:Math.max(a+half,Math.min(z-half,value))}
  wheelElement.style.left=center(b.x+b.width*.5,h.left,h.right,b.width*.5+4)+'px'
  wheelElement.style.top=center(b.y+b.height*.5,h.top,f.bottom,b.height*.5+4)+'px'
 }
 function drag(el,down,move,up,cancel=up,allow=enabled){
  let id=null
  function clear(e,stopped=true){
   const captured=id
   if(captured===null)return
   id=null
   if(el.hasPointerCapture(captured))el.releasePointerCapture(captured)
   if(stopped)cancel(e);else up(e)
  }
  el.onpointerdown=e=>{
   if(!allow()||id!==null||e.button!==0)return
   e.preventDefault();id=e.pointerId;el.setPointerCapture(id);down(e)
   if(el===weapon)fitWheel()
  }
  el.onpointermove=e=>{if(id===e.pointerId)move(e)}
  el.onpointerup=e=>{if(id===e.pointerId)clear(e,false)}
  el.onpointercancel=el.onlostpointercapture=e=>{if(id===e.pointerId)clear(e)}
  el.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
  releases.push(clear)
  return clear
 }
 const wheel=selector(drag,index=>{
  selected=index
  if(ready)actions.equip?.(index)
 })
 ready=true
 drag(fire,()=>{
  cursor.manual=false;pressAttack('touch')
 },()=>{},()=>releaseAttack('touch',false),()=>releaseAttack('touch',true),usable)
 let gx=0,gz=0
 function tossDrag(e){
  const x=e.clientX-gx,z=e.clientY-gz
  if(grenade==='touch'&&Math.hypot(x,z)>12)actions.grenadeDrag?.(x,z)
 }
 drag(toss,e=>{
  gx=e.clientX;gz=e.clientY;cursor.manual=false;beginGrenade('touch')
 },tossDrag,e=>{tossDrag(e);endGrenade('touch',false)},()=>endGrenade('touch',true),usable)
 const requestRoll=()=>{if(usable()&&!rollBlocked)actions.roll?.()}
 drag(roll,requestRoll,()=>{},()=>{},()=>{},()=>usable()&&!rollBlocked)
 ammo.onclick=()=>{if(usable())actions.reload?.()}
 // Buttons remain operable from keyboard/screen-reader activation without
 // asking for a second synthetic click after an ordinary touch/contact.
 fire.onclick=e=>{if(e.detail===0&&usable()){cursor.manual=false;pressAttack('button');releaseAttack('button',false)}}
 toss.onclick=e=>{if(e.detail===0&&usable()){cursor.manual=false;beginGrenade('button');endGrenade('button',false)}}
 roll.onclick=e=>{if(e.detail===0)requestRoll()}
 weapon.onclick=e=>{if(e.detail===0&&enabled())wheel.pick((selected+1)%4)}
 function beginCanvasAttack(e){
  if(!enabled()||e.pointerType!=='mouse'||e.button!==0&&e.button!==1)return false
  e.preventDefault()
  mouseContact=e.pointerId;mouseButton=e.button
  aim(e)
  if(mouseButton===0)pressAttack('mouse')
  else beginGrenade('mouse')
  return true
 }
 function moveCanvasAttack(e){
  if(mouseContact!==e.pointerId)return false
  aim(e);return true
 }
 function endCanvasAttack(e,cancelled=!e){
  if(mouseContact===null||e&&mouseContact!==e.pointerId)return false
  if(e&&!cancelled)aim(e)
  const button=mouseButton;mouseContact=mouseButton=null
  if(button===0)releaseAttack('mouse',cancelled)
  else endGrenade('mouse',cancelled)
  return true
 }
 function selectorKey(i){
  if(!enabled()||!Number.isInteger(i)||i<0||i>3)return false
  wheel.pick(i);return true
 }
 function selectorWheel(delta){
  if(!enabled()||!delta||!Number.isFinite(delta))return false
  wheel.scroll(delta);return true
 }
 function keyDown(e){
  if(!enabled())return false
  if(/^Digit[1-4]$/.test(e.code)){if(!e.repeat)selectorKey(Number(e.code.at(-1))-1);return true}
  if(!['KeyJ','KeyG','KeyR','KeyQ'].includes(e.code))return false
  if(e.repeat)return true
  if(e.code==='KeyJ')pressAttack('keyboard')
  if(e.code==='KeyG')beginGrenade('keyboard')
  if(e.code==='KeyR'&&usable())actions.reload?.()
  if(e.code==='KeyQ')requestRoll()
  return true
 }
 function keyUp(e){
  if(e.code==='KeyJ'&&attacks.has('keyboard')){releaseAttack('keyboard',false);return true}
  if(e.code==='KeyG'&&grenade==='keyboard'){endGrenade('keyboard',false);return true}
  return false
 }
 function setBusy({rolling=false,swimming=false,rollCooldown=0}={}){
  const next=rolling||swimming,blocked=Boolean(next||rollCooldown>0)
  if(next!==busy){
   busy=next
   if(busy){
    endCanvasAttack(undefined,true)
    attacks.clear();actions.attack?.(false,true)
    grenade=null;actions.grenadeCancel?.()
   }
   for(const el of [fire,toss])el.setAttribute('aria-disabled',String(busy))
  }
  if(blocked!==rollBlocked){
   rollBlocked=blocked
   roll.classList.toggle('cool',blocked)
   roll.setAttribute('aria-disabled',String(blocked))
  }
 }
 function stop(){
  for(const clear of releases)clear()
  endCanvasAttack(undefined,true)
  attacks.clear();grenade=null;cursor.manual=false
  actions.attack?.(false,true);actions.grenadeCancel?.()
  wheel.cancel()
 }
 function sync(){actions.equip?.(selected)}
 return {cursor,aim,beginCanvasAttack,moveCanvasAttack,endCanvasAttack,keyDown,keyUp,selectorKey,selectorWheel,
  setBusy,stop,sync,get enabled(){return enabled()},get touch(){return touch},get wheelOpen(){return wheel.open}}
}
