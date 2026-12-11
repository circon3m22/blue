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
  async function play() {
    if(!enabled||!ready||document.hidden){audio.pause();return;}
    try { await audio.play(); }
    catch { if(enabled&&!document.hidden)tell('Нажмите на экран, чтобы включить музыку.'); }
  }
  let savedVolume=18;
  try { const raw=localStorage.getItem('blue:music-volume');if(raw!==null)savedVolume=Math.max(0,Math.min(100,Number(raw)||0)); } catch {}
  volume.value=String(savedVolume);
  audio.volume=savedVolume/100;
  volume.addEventListener('input',()=>{
    audio.volume=Number(volume.value)/100;
    try{localStorage.setItem('blue:music-volume',volume.value)}catch{}
  });
  audio.addEventListener('error',()=>tell('Не удалось воспроизвести фоновую музыку.'));
  window.BlueMusic={setEnabled(value){enabled=value;void play();}};
  for(const event of ['pointerdown','keydown','pageshow','focus'])addEventListener(event,()=>{if(audio.paused)void play();});
  addEventListener('pagehide',()=>audio.pause());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else void play();});
})();
