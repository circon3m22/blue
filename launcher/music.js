'use strict';
(() => {
  const audio = new Audio();
  audio.loop = true;
  audio.preload = 'none';
  let enabled=false;
  const ready=Boolean(window.BLUE_LAUNCHER_MUSIC);
  const volume=document.getElementById('music-volume');
  const feedback=document.getElementById('music-feedback');
  const tell=message=>{feedback.textContent=message};
  if(ready)audio.src=window.BLUE_LAUNCHER_MUSIC;
  else tell('Фоновая музыка недоступна.');
  let attempt=0;
  function pause() {
    attempt++;
    audio.pause();
  }
  async function play() {
    if(!enabled||!ready||document.hidden){pause();return;}
    const current=++attempt;
    try {
      await audio.play();
      if(current===attempt)tell('');
    } catch (error) {
      if(current!==attempt||!enabled||document.hidden||error?.name==='AbortError')return;
      tell(error?.name==='NotAllowedError'
        ?'Нажмите на экран, чтобы включить музыку.'
        :'Не удалось воспроизвести фоновую музыку.');
    }
  }
  let savedVolume=18;
  try { const raw=localStorage.getItem('blue:music-volume');if(raw!==null)savedVolume=Math.max(0,Math.min(100,Number(raw)||0)); } catch {}
  volume.value=String(savedVolume);
  audio.volume=savedVolume/100;
  volume.addEventListener('input',()=>{
    audio.volume=Number(volume.value)/100;
    try{localStorage.setItem('blue:music-volume',volume.value)}catch{}
  });
  audio.addEventListener('playing',()=>{if(enabled)tell('');});
  audio.addEventListener('error',()=>{if(enabled)tell('Не удалось воспроизвести фоновую музыку.');});
  window.BlueMusic={setEnabled(value){enabled=value;if(!enabled&&ready)tell('');void play();}};
  for(const event of ['pointerdown','keydown','pageshow','focus'])addEventListener(event,()=>{if(audio.paused)void play();});
  addEventListener('pagehide',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else void play();});
})();
