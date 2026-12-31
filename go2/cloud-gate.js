// Persistent account gate. No world is created until the server snapshot and
// any explicit legacy choice are known. Network/auth/conflict freezes gameplay
// while the previous account's unsynced draft remains solely in memory.
(()=>{
  const $=s=>document.querySelector(s),gate=$('#cloudGate'),head=$('#cloudGateTitle'),desc=$('#cloudGateText'),retry=$('#cloudGateRetry'),login=$('#cloudGateLogin'),importOld=$('#cloudGateImport'),skip=$('#cloudGateSkip');
  const entry=new URL('../',location.href);entry.searchParams.set('game','go2');login.href=entry;
  let opened=false,working=false,choice=null,pause=true,conflict=false,onResume=null,routing=false,checkReleaseAgain=false;
  window.go2CloudFrameReady=false;window.go2CloudPaused=true;
  function quiesce(value){
    window.go2CloudPaused=value;
    for(const frame of document.querySelectorAll('iframe'))try{const child=frame.contentWindow;child.go2CloudPaused=value;
      if(value){try{child.document.exitPointerLock?.()}catch{}child.dispatchEvent(new child.Event('blur'))}
      child.dispatchEvent(new child.Event('go2cloudpause'))
    }catch{}
  }
  function freeze(value){
    if(pause===value&&window.go2CloudPaused===value)return;
    pause=value;quiesce(value);window.dispatchEvent(new Event('go2cloudgate'));
  }
  function show(title,message,{action='Повторить подключение',legacy=null,showLogin=true,loginText='Войти в BLUE'}={}){
    gate.hidden=false;freeze(true);head.textContent=title;desc.textContent=message;
    retry.textContent=action;retry.hidden=!!legacy;login.hidden=!showLogin;login.textContent=loginText;
    importOld.hidden=!legacy?.canImport;skip.hidden=!legacy;choice=legacy;
    retry.disabled=false;importOld.disabled=false;skip.disabled=false;
  }
  function pass(){opened=true;choice=null;conflict=false;window.go2CloudFrameReady=true;gate.hidden=true;freeze(false);window.dispatchEvent(new Event('go2cloudgate'));const next=onResume;onResume=null;next?.()}
  function status(s=window.Go2Storage?.status){
    if(!opened||working||resetRequested||!s)return;
    if(s.state==='exchanging'){quiesce(true);return}
    if(s.canWrite===true){if(!conflict&&pause)pass();else if(!routing&&window.go2CloudPaused&&!pause)quiesce(false);return}
    conflict=s.state==='conflict'||s.state==='readonly'||s.state==='signedout'||s.state==='changed'||s.state==='account-changed';
    if(s.state==='signedout'){try{sessionStorage.removeItem('go2.newgame.intent');delete window.__go2NewGameIntent}catch{}}
    show(s.state==='signedout'?'Нужен аккаунт BLUE':conflict?'Сохранение на другом устройстве':'Игра приостановлена',s.message||'Нет подключения к облачному сохранению BLUE. Прогресс хранится только до закрытия страницы.',{action:conflict?'Загрузить с сервера заново':'Восстановить соединение'});
  }
  async function connect(){
    if(working)return;working=true;
    show('Загружаем сохранение','Подключаемся к BLUE…',{showLogin:false});retry.hidden=true;
    try{
      if(!window.Go2Storage?.ready)throw Error('Не удалось загрузить клиент облачного сохранения. Проверьте сеть и обновите страницу.');
      const result=await Go2Storage.ready();
      if(result?.legacy?.needsChoice){const legacy=result.legacy;show('Найден старый прогресс',legacy.message||'Перенос возможен только в ваш аккаунт BLUE. Не переносите сейв другого игрока.',{legacy});return}
      if(!result?.userId)throw Error('Войдите в аккаунт BLUE в лаунчере.');
      if(!Go2Storage.status?.canWrite){const r=await Go2Storage.retry();if(!r?.ok||!Go2Storage.status.canWrite)throw Error(r?.message||'Сервер BLUE недоступен.')}
      pass();
    }catch(e){
      const s=window.Go2Storage?.status;
      checkReleaseAgain=e?.code==='prelaunch'||e?.code==='policy';
      if(e?.code==='prelaunch')show('Игра ещё не вышла',e.message,{action:'Проверить доступ',loginText:'Вернуться в лаунчер'});
      else show('KNOPIK GO 2',s?.message||String(e?.message||e)||'Не удалось загрузить облачное сохранение.',checkReleaseAgain?{action:'Проверить доступ',loginText:'Вернуться в лаунчер'}:{});
    }
    finally{working=false;retry.disabled=false}
  }
  async function legacy(action){
    if(working||!choice)return;working=true;importOld.disabled=skip.disabled=true;
    try{const response=await Go2Storage.resolveLegacy(action);if(!response?.ok||!Go2Storage.status?.canWrite)throw Error(response?.message||'Перенос не подтверждён сервером.');pass()}
    catch(e){desc.textContent=String(e?.message||e);}
    finally{working=false;importOld.disabled=skip.disabled=false}
  }
  let resetRequested=false;
  async function resetAndExit(){
    if(!opened||working||routing||conflict)return;
    working=resetRequested=true;onResume=null;
    show('Сбрасываем прогресс','Ждём подтверждения BLUE…',{showLogin:false});
    retry.hidden=true;
    try{
      const result=await Go2Storage.resetProgress();
      if(!result.ok)throw Error(result.message);
      window.go2CloudExitConfirmed=true;
      try{sessionStorage.removeItem('go2.newgame.intent');delete window.__go2NewGameIntent}catch{}
      location.replace(entry.href);
    }catch(e){
      conflict=['readonly','signedout'].includes(Go2Storage.status.state);
      show('Сброс не подтверждён',String(e.message||e),{action:conflict?'Загрузить данные BLUE':'Повторить сброс',loginText:'В лаунчер'});
    }finally{working=false}
  }
  retry.onclick=async()=>{
    if(resetRequested&&!conflict)return resetAndExit();
    if(working)return;
    if(!opened){
      // A cold offline launch can fail before awaiting its independent
      // policy download; the old promise then remains null after reconnect.
      // Reload the empty shell on the FIRST retry, just as after sign-in.
      // No game was opened and there is no gameplay draft to discard here.
      if(navigator.onLine!==false){
        const access=await window.BlueGo2AccessReady;
        if(checkReleaseAgain||typeof access?.canPlay!=='function'||!window.BLUE_AUTH||!window.supabase?.createClient||window.Go2Storage?.status?.state==='signedout'){location.reload();return}
      }
      await connect();return
    }
    if(conflict){if(confirm('Загрузить последнюю подтверждённую копию BLUE? Изменения, которые сервер ещё не принял, будут потеряны.'))location.reload();return}
    working=true;retry.disabled=true;desc.textContent='Восстанавливаем соединение и проверяем сохранение…';
    try{const r=await Go2Storage.retry();if(r?.ok&&Go2Storage.status?.canWrite){pass();return}throw Error(r?.message||'Не удалось подтвердить сохранение.')}
    catch(e){desc.textContent=String(e?.message||e)}finally{working=false;retry.disabled=false}
  };
  importOld.onclick=()=>legacy('import');skip.onclick=()=>legacy('skip');
  // Explicit exit uses the acknowledged route path. A browser close or
  // address-bar navigation cannot promise the last frame; attempt a final
  // in-memory checkpoint and trigger the native warning if it isn't durable.
  addEventListener('beforeunload',event=>{
    if(!opened||window.go2CloudExitConfirmed)return;
    try{if(!pause)document.querySelector('iframe:not([data-standby])')?.contentWindow?.go2CheckpointForCloud?.()}catch{}
    if(['saving','exchanging','offline','error','readonly'].includes(Go2Storage.status?.state)){event.preventDefault();event.returnValue=''}
  });
  if(window.Go2Storage?.subscribe)Go2Storage.subscribe(status);
  addEventListener('go2storagehealth',()=>status());addEventListener('go2storagechange',()=>status());
  addEventListener('offline',()=>{if(opened&&!resetRequested){show('Нет соединения','Подключитесь к интернету, чтобы продолжить. Новых локальных сохранений игра не создаёт.')}});
  addEventListener('online',()=>{if(opened&&!resetRequested&&!conflict&&!working&&!choice&&pause)retry.click()});
  window.Go2CloudGate={resetAndExit,get ready(){return opened&&!pause},get paused(){return pause},async beforeRoute(run){
    if(!opened||pause){onResume=run;return false}
    if(routing)return false;routing=true;
    try{const frame=document.querySelector('iframe:not([data-standby])');frame?.contentWindow?.go2CheckpointForCloud?.();quiesce(true);const r=await Go2Storage.flush();if(r?.ok&&Go2Storage.status.canWrite){quiesce(false);run();return true}throw Error(r?.message||'Сервер пока не подтвердил прогресс.')}
    catch(e){onResume=run;show('Сохраняем прогресс',String(e?.message||e));return false}
    finally{routing=false}
  }};
  void connect();
})();
