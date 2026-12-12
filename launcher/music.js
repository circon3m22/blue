'use strict';
(() => {
  const audio = new Audio();
  audio.loop = true;
  audio.preload = 'none';
  let enabled = false;
  const ready = Boolean(window.BLUE_LAUNCHER_MUSIC);
  let message = ready ? '' : 'Фоновая музыка недоступна.';
  if (ready) audio.src = window.BLUE_LAUNCHER_MUSIC;
  function tell(value) {
    if (message === value) return;
    message = value;
    window.dispatchEvent(new Event('blue:music'));
  }
  async function play() {
    if (!enabled || !ready || document.hidden) { audio.pause(); return; }
    try { await audio.play(); tell(''); }
    catch { if (enabled && !document.hidden) tell('Нажмите на экран, чтобы включить музыку.'); }
  }
  let volume = 18;
  try {
    const raw = localStorage.getItem('blue:music-volume');
    if (raw !== null) volume = Math.max(0, Math.min(100, Number(raw) || 0));
  } catch { /* Use the default volume in private browsing. */ }
  audio.volume = volume / 100;
  audio.addEventListener('error', () => tell('Не удалось воспроизвести фоновую музыку.'));
  window.BlueMusic = {
    get volume() { return volume; },
    get message() { return message; },
    setVolume(value) {
      volume = Math.max(0, Math.min(100, Number(value) || 0));
      audio.volume = volume / 100;
      try { localStorage.setItem('blue:music-volume', String(volume)); } catch {}
    },
    setEnabled(value) { enabled = value; void play(); },
  };
  for (const event of ['pointerdown', 'keydown', 'pageshow', 'focus']) addEventListener(event, () => { if (audio.paused) void play(); });
  addEventListener('pagehide', () => audio.pause());
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.pause(); else void play(); });
})();
