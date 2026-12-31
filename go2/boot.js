
(()=>{
 const winter=location.pathname.endsWith("/winter.html")
 const build='R5'
 const byId=id=>document.getElementById(id)
 const panel=byId('goatBoot'),title=byId('goatBootTitle'),hint=byId('goatBootHint'),detail=byId('goatBootDetail'),retry=byId('goatBootReload')
 let canvas
 const messages={
  script:['Не удалось запустить карту','Браузер остановил код до запуска 3D.'],
  webgl:['Не удалось запустить WebGL 2','Включите аппаратное ускорение и перезапустите браузер. Если не помогло, обновите браузер или драйвер видеокарты.'],
  scene:['Не удалось подготовить карту','Ошибка возникла после запуска 3D, до первого кадра.'],
  frame:['Не удалось показать карту','Ошибка возникла при отрисовке первого кадра.'],
  render:['Не удалось показать карту','Кадр не был выведен на экран.'],
  shader:['Не удалось нарисовать карту','Не удалось собрать графическую программу.'],
  restore:['Не удалось восстановить 3D','Попробуйте перезагрузить карту.'],
  runtime:['Игра остановилась','Последнее подтверждённое сохранение осталось на месте. Повторите запуск или вернитесь в меню.']
 }
 const codes={script:'GOAT-BOOT',webgl:'GOAT-WEBGL2',scene:'GOAT-SCENE',frame:'GOAT-FIRST-FRAME',render:'GOAT-DRAW',shader:'GOAT-SHADER',restore:'GOAT-RESTORE',runtime:'GOAT-RUNTIME'}
 let stage='script',ready=false,failed=false,lost=false,timer=null,lastBeat=Date.now(),frameExpected=null,frameWatch=null
 function beat(){lastBeat=Date.now()}
 function guardFrame(run){try{const result=run();beat();return result}catch(error){fail(ready?'runtime':stage,error,ready);}}
 function expectFrames(active){
  frameExpected=active;beat();
  if(frameWatch!==null)return;
  frameWatch=setInterval(()=>{
   if(!ready||failed||lost||document.hidden||window.go2Portrait){beat();return;}
   let expected=false;try{expected=!!frameExpected?.()}catch(error){fail('runtime',error,true);return}
   if(!expected){beat();return;}
   if(Date.now()-lastBeat>12000)fail('runtime',Error('frame loop did not advance'),true);
  },2000)
 }
 function show(state,line,help='',reason=''){
  // The winter opening draws a blackout above the entire body stacking context.
  // Suspend that artwork while recovery controls must be reachable (including restore).
  if(winter&&state!=='loading')document.documentElement.classList.add('boot-interrupted')
  // A top-layer modal would hide the boot controls and intercept taps.
  if(state==='error'||state==='lost')for(const dialog of document.querySelectorAll('dialog[open]'))try{dialog.close()}catch{}
  panel.dataset.state=state;panel.hidden=false
  title.textContent=line;hint.textContent=help;hint.hidden=!help
  detail.textContent=reason;detail.hidden=!reason
  byId('bootExit').hidden=retry.hidden=state==='loading'
 }
 const needsFrame=()=>!ready&&!failed&&!lost
 function cancelWait(){
  if(timer===null)return
  clearTimeout(timer);timer=null
 }
 function watch(){
  cancelWait()
  if((!winter&&typeof KordaTitle!=='undefined'&&KordaTitle.active)||document.hidden||!needsFrame()||panel.dataset.state==='timeout')return
  // A mandatory cinematic begins on a clean black frame; its cold GPU
  // preparation is not a progress overlay. Keep bounded real recovery.
  const cinematic=['north-film','blue-entry'].some(name=>document.documentElement.classList.contains?.(name))
  timer=setTimeout(()=>{
   timer=null
   if(!document.hidden&&needsFrame())show('timeout','Карта пока не нарисовалась','Можно подождать ещё или перезагрузить карту.','GOAT-FIRST-FRAME-TIMEOUT')
  },cinematic?45000:15000)
 }
 function fail(code,error,afterReady=false){
  if(!needsFrame()&&!(afterReady&&(code==='shader'||code==='render'||code==='runtime')&&ready&&!failed&&!lost))return
  const [line,help]=messages[code]||messages.script
  const short=String(error&&error.message||error||'').trim().split(/\r?\n/,1)[0].slice(0,120)
  failed=true;cancelWait()
  show('error',line,help,[codes[code]||codes.script,build,short].filter(Boolean).join(' · '))
 }
 retry.addEventListener('click',()=>{
  // Reloading the exact same document can re-use a cached iframe response.
  // Refresh only in response to a gesture; preserve the hash and all save data.
  const next=new URL(location.href)
  next.searchParams.set('go2.r',build)
  next.searchParams.set('go2.retry',Date.now().toString(36))
  location.replace(next.href)
 })
 window.addEventListener('unhandledrejection',e=>fail(ready?'runtime':stage,e.reason,ready))
 window.addEventListener('error',e=>{if(e.message)fail(ready?'runtime':stage,e.error||e.message,ready);else if(e.target?.tagName==='SCRIPT')fail('script','Script could not load: '+(e.target.getAttribute('src')||''))},true)
 const early=window.__go2EarlyError
 if(early){window.removeEventListener('error',early.listener,true);if(early.first)fail('script',early.first);delete window.__go2EarlyError;}
 function onLost(e){
  e.preventDefault();lost=true;ready=false;cancelWait()
  show('lost','3D временно недоступна','Графический контекст потерян. Карта попробует восстановиться.','GOAT-CONTEXT-LOST')
 }
 function onRestored(){
  stage='restore';lost=false;failed=false;ready=false;beat()
  show('loading','Восстанавливаем карту Корды…');watch()
 }
 function watchCanvas(next){
  if(next===canvas)return
  canvas?.removeEventListener('webglcontextlost',onLost)
  canvas?.removeEventListener('webglcontextrestored',onRestored)
  canvas=next
  canvas?.addEventListener('webglcontextlost',onLost)
  canvas?.addEventListener('webglcontextrestored',onRestored)
 }
 // Bind only after renderer construction: rejected canvases cannot change status.
 document.addEventListener('visibilitychange',watch)
 window.goatBoot={
  watch,guardFrame,expectFrames,stage:code=>{if(stage!=='restore')stage=code},fail,watchCanvas,
  failAfterFrame:(error,code='shader')=>fail(code,error,true),
  get needsFrame(){return needsFrame()},
  get contextLost(){return lost||failed},
  frame(calls,contextLost){
   if(!needsFrame()||!(calls>0)||contextLost)return
   ready=true;beat();cancelWait();panel.dataset.state='ready';panel.hidden=true;
   if(winter)document.documentElement.classList.remove('boot-interrupted')
   if(!winter){
     const commit=()=>{KordaTitle.ready();Campaign.ready()}
     if(window.go2Standby){
       window.addEventListener('go2land',()=>{window.go2Standby=false;commit()},{once:true})
       window.go2Journey.rendered(window)
     }else commit()
   }
  }
 }
 watch()
})()
