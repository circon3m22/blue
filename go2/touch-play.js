// Each thumb owns a distinct pointer. Never reset the movement stick when a
// secondary touch ends, even if the primary contact is still being held.
const TouchPlay=(()=>{
  // Keep the stick recoverable when Android / WebKit interrupts capture.
  function stick(node,enabled,move,neutral){
    let id=null,touch=false
    function reset(){
      const old=id
      id=null
      neutral()
      if(old!==null&&node.hasPointerCapture?.(old))node.releasePointerCapture(old)
    }
    function finish(e){if(id===e.pointerId)reset()}
    node.onpointerdown=e=>{
      if(!enabled()||e.button!==0)return
      e.preventDefault()
      if(id!==null)reset()
      id=e.pointerId
      touch=e.pointerType==='touch'
      try{node.setPointerCapture(id)}catch{reset();return}
      move(e)
    }
    node.onpointermove=e=>{
      if(id!==e.pointerId)return
      if(!enabled()||e.buttons===0)reset()
      else move(e)
    }
    node.onlostpointercapture=finish
    for(const event of ['pointerup','pointercancel'])addEventListener(event,finish,true)
    for(const event of ['blur','pagehide','go2orientation'])addEventListener(event,reset)
    document.addEventListener('visibilitychange',reset)
    for(const event of ['touchend','touchcancel'])addEventListener(event,e=>{
      if(id!==null&&touch&&![...e.touches].some(t=>node.contains(t.target)))reset()
    },true)
    return reset
  }
  function bind(canvas,actions){
    let press=null
    function end(e){
      if(!press||e&&e.pointerId!==press.id)return
      if(press.timer!=null)clearTimeout(press.timer)
      const running=press.running
      press=null
      if(running)actions.run(false)
    }
    function down(e){
      if(e.pointerType!=='touch'||!actions.enabled()||e.clientX<innerWidth*.5)return
      if(press){end();return} // leave two-finger pinch to the camera
      press={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,swiped:false}
      canvas.setPointerCapture(e.pointerId)
      e.stopImmediatePropagation()
      const finger=press
      function sprint(){
        if(press!==finger||finger.swiped||!actions.enabled())return
        finger.running=true
        actions.run(true)
      }
      if(actions.holdMs)finger.timer=setTimeout(sprint,actions.holdMs)
      else sprint()
    }
    function move(e){
      if(!press||e.pointerId!==press.id)return
      e.stopImmediatePropagation()
      if(!actions.enabled()){end(e);return}
      const dy=e.clientY-press.y,dx=e.clientX-press.x
      // A slow swipe can start moving before it reaches the action threshold.
      // Reserve that contact for the gesture, without delaying the action.
      if(press.timer!=null&&!press.running&&Math.hypot(dx,dy)>9){
        clearTimeout(press.timer)
        press.timer=null
      }
      if(!press.swiped&&Math.abs(dy)>Math.max(21,Math.min(38,innerHeight*.062))*(actions.swipe?.()??1)&&Math.abs(dy)>Math.abs(dx)*1.23){
        press.swiped=true
        if(dy<0)actions.jump()
        else actions.roll()
      }
      if(!press.swiped&&Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy))actions.pan(e.clientX-press.last)
      press.last=e.clientX
    }
    canvas.addEventListener('pointerdown',down,true)
    canvas.addEventListener('pointermove',move,true)
    for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,end,true)
    addEventListener('blur',()=>end())
    document.addEventListener('visibilitychange',()=>end())
    return ()=>end()
  }
  // Browsers need not dispatch click for the second or third finger.
  function button(node,fn){
    let direct=false
    node.addEventListener('pointerdown',e=>{
      direct=e.pointerType==='touch'||e.pointerType==='pen'
      if(!direct)return
      e.preventDefault();e.stopPropagation()
      fn()
    })
    node.onclick=e=>{
      // The primary finger can also emit a delayed compatibility click.
      // Keyboard and assistive activation have no pointing device.
      if(e?.pointerType==='touch'||e?.pointerType==='pen')return
      if(!direct||!e||(!e.pointerType&&e.detail===0))fn()
    }
  }
  const mobile=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
  function coach(){
    const done=new Set()
    const touch={
      run:'Удерживай справа и двигай джойстик слева — Кнопик побежит',
      jump:'Проведи вверх справа, чтобы перепрыгнуть ручей',
      log:'Свайп вверх справа — перепрыгни бревно',
      roll:'Проведи вниз справа — кувырок под веткой',
      tracks:'Веди левый джойстик по следам. Справа удерживай для бега',
      bend:'Глаз показывает путь. Нажми ещё раз, чтобы сберечь заряд',
      tracksAgain:'Шприц лечит при ранении. Его и глаз можно нажать на бегу',
      door:'Подойди к двери и нажми кнопку действия',
      ski:'Удерживай справа, чтобы отталкиваться палками',
      crest:'На гребне проведи вверх справа'
    }
    const keys={run:'Shift + движение — бег',jump:'Пробел — прыжок через ручей',roll:'Q — кувырок под веткой',
      tracks:'WASD — иди по следам',bend:'F — включить или выключить зрение',
      tracksAgain:'H — применить шприц при ранении',door:'У двери нажми E'}
    return (game,view,fallback)=>{
      if(view.cinematic||view.dialogue||view.interaction||view.working)return fallback
      if(game.running)done.add('run')
      if(game.activeJump)done.add('jump')
      if(game.dodgeTime)done.add('roll')
      const hint=view.hint
      if(hint&&done.has(hint))return {run:'Бег освоен · держись следов',jump:'Прыжок освоен',roll:'Кувырок освоен'}[hint]
      if(hint)return (mobile?touch:keys)[hint]||fallback
      if(view.stage==='drift'&&!done.has('run'))return (mobile?touch:keys).run
      if(view.stage==='shelter')return (mobile?touch:keys).door
      return fallback
    }
  }
  function winterAid(game,controls){
    const aid=document.createElement('button')
    aid.id='useMed'
    aid.ariaLabel='Вылечиться (H)'
    aid.innerHTML='<svg viewBox="0 0 24 24" width="27" shape-rendering="crispEdges" aria-hidden="true"><path fill="#ffe4dc" d="M14 3h3v2h2V3h2v2h-2v2h2v3h-3V8h-2v2h2v3h-2v2h-2v2h-2v2H7v-2H5v-5h2v-2h2V8h2V6h3v2h2V6h-2zM3 19h3v2H3v2H1v-2h2z"/><path fill="#ff354c" d="M7 13h3v-2h2V9h2v3h-2v3h-2v2H7z"/></svg><b></b>'
    document.getElementById('fieldTools').append(aid)
    const stock=()=>Arsenal.state.winterDoses??2
    const refresh=()=>{
      aid.querySelector('b').textContent=stock()
      aid.hidden=!stock()
    }
    function use(){
      if(!stock()||controls.paused||controls.photo||!game.actionReady||game.player.hp<=0||game.player.hp>=3)return
      game.player.hp=3
      Arsenal.state.winterDoses=stock()-1
      Arsenal.persist();refresh()
    }
    refresh()
    button(aid,use)
    addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat)use()})
  }
  const eye=document.querySelector('#eagle button')
  if(eye)button(eye,eye.onclick)
  return {stick,bind,button,coach,mobile,winterAid}
})()
