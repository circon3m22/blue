// All game documents run in the persistent account shell. Do not initialize a
// second storage client (or start an unowned world) during direct navigation.
(()=>{
  let shell=null;
  try{if(window!==top&&parent.location.origin===location.origin&&parent.go2CloudFrameReady&&parent.Go2Cloud&&parent.Go2Storage)shell=parent}catch{}
  if(shell){try{
    window.Go2Cloud=shell.Go2Cloud;window.go2CloudPaused=!!shell.go2CloudPaused;
    if(!shell.Go2Storage.installFrame(window))throw Error('Cloud mirror unavailable');
    return;
  }catch{window.stop();document.open();document.write('<meta charset="utf-8"><p>Не удалось подключить облачное сохранение BLUE. Обновите игру через лаунчер.</p>');document.close();return}}
  const url=new URL('./landscape.html',location.href);
  url.searchParams.set('page',location.pathname.endsWith('/winter.html')?'winter':'island');
  url.searchParams.set('query',location.search);url.hash=location.hash;
  // In a real browser this aborts the remaining parser-created scripts. The
  // save-store independently refuses unmanaged progress if a redirect races.
  window.stop();location.replace(url);
})();
