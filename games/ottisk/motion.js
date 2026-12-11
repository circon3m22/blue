'use strict';

function createDecorativeMotion(container, asset, {loop = false, priority = false} = {}) {
  const poster = document.createElement('img');
  poster.alt = '';
  poster.fetchPriority = priority ? 'high' : 'low';
  poster.src = 'media/motion/' + asset + '.webp';
  container.append(poster);

  const video = document.createElement('video');
  video.preload = 'none';
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.loop = loop;
  video.disablePictureInPicture = true;
  container.append(video);
  container.setAttribute('aria-hidden', 'true');

  const landscape = matchMedia('(orientation: landscape)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  let enabled = false;

  function canPlay() {
    return enabled && landscape.matches && !document.hidden && !reducedMotion.matches
      && readPreference('less-motion', '0') !== '1' && !connection?.saveData;
  }

  function refresh() {
    if (!canPlay()) {
      video.pause();
      if (!enabled && !loop && video.readyState > 0) video.currentTime = 0;
      if (!enabled || reducedMotion.matches || readPreference('less-motion', '0') === '1' || connection?.saveData) {
        container.classList.remove('is-playing');
      }
      return;
    }
    if (video.ended && !loop) return;
    if (!video.hasAttribute('src')) video.src = 'media/motion/' + asset + '.mp4';
    video.play().catch(() => {});
  }

  video.addEventListener('playing', () => {
    if (canPlay()) container.classList.add('is-playing');
  });
  video.addEventListener('error', () => container.classList.remove('is-playing'));
  reducedMotion.addEventListener('change', refresh);
  landscape.addEventListener('change', refresh);
  connection?.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);

  return {
    refresh,
    show(value) {
      enabled = value;
      refresh();
    },
  };
}
