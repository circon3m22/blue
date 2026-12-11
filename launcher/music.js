'use strict';
(() => {
  const audio = new Audio();
  audio.loop = true;
  audio.preload = 'none';
  let enabled = false, objectUrl, ready = false, revision = 0;
  const input = document.getElementById('music-file');
  const volume = document.getElementById('music-volume');
  const feedback = document.getElementById('music-feedback');
  const tell = message => { feedback.textContent = message; };
  const db = () => new Promise((resolve,reject) => {
    const req = indexedDB.open('blue-launcher-music',1);
    req.onupgradeneeded = () => req.result.createObjectStore('tracks');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function stored(file) {
    const database = await db();
    try {
      return await new Promise((resolve,reject) => {
        const tx=database.transaction('tracks',file?'readwrite':'readonly');
        const store=tx.objectStore('tracks');
        const req=file?store.put(file,'background'):store.get('background');
        tx.oncomplete=()=>resolve(req.result);
        tx.onerror=()=>reject(tx.error);
        tx.onabort=()=>reject(tx.error);
      });
    } finally { database.close(); }
  }
  function source(file) {
    if(objectUrl)URL.revokeObjectURL(objectUrl);
    objectUrl=file?URL.createObjectURL(file):undefined;
    audio.src=objectUrl||window.BLUE_LAUNCHER_MUSIC||'';
    ready=Boolean(objectUrl||window.BLUE_LAUNCHER_MUSIC);
    if(!ready){audio.removeAttribute('src');tell('Выберите MP3, чтобы включить музыку.');}
    else tell(file?file.name:'Digital Rain — Masquerade');
  }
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
  input.addEventListener('change',async()=>{
    const file=input.files?.[0];
    if(!file)return;
    ++revision;
    source(file);
    await play();
    try { await stored(file); }
    catch { tell('Музыка добавлена до закрытия страницы. Браузер не разрешил постоянное сохранение.'); }
    input.value='';
  });
  audio.addEventListener('error',()=>{if(ready)tell('Не удалось воспроизвести файл. Выберите MP3 ещё раз.');});
  source();
  const initialRevision=revision;
  stored().then(file=>{if(file&&revision===initialRevision){source(file);void play();}}).catch(()=>{});
  window.BlueMusic={setEnabled(value){enabled=value;void play();}};
  for(const event of ['pointerdown','keydown','pageshow','focus'])addEventListener(event,()=>{if(audio.paused)void play();});
  addEventListener('pagehide',()=>audio.pause());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else void play();});
})();
