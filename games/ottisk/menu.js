'use strict';

const start = document.querySelector('#start');
const summary = document.querySelector('#menu-progress');
const landscape = matchMedia('(orientation: landscape)');
const groups = document.querySelector('#chapter-groups');
const menu = document.querySelector('.menu');
const startup = document.querySelector('#startup');
const startupVideo = document.querySelector('#startup-video');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let startupActive = false;
let splashRemaining = 2000;
let splashSince = 0;
let splashTimer;
let rotatedDialog = null;
const menuMotion = createDecorativeMotion(document.querySelector('#menu-motion'), 'menu', {loop: true, priority: true});
const menuDialogs = document.querySelectorAll('main dialog');
function syncMenuMotion() {
  menuMotion.show(!startupActive && ![...menuDialogs].some(dialog => dialog.open));
}
const dialogObserver = new MutationObserver(syncMenuMotion);
for (const dialog of menuDialogs) dialogObserver.observe(dialog, {attributes: true, attributeFilter: ['open']});

function refreshMenu() {
  const progress = campaignProgress();
  const chapter = chapters[progress.last - 1];
  const finished = progress.completed.length === chapters.length;
  start.href = finished ? chapters[0].url : chapter.url;
  start.textContent = finished ? 'Начать снова' : progress.started ? 'Продолжить' : 'Играть';
  summary.textContent = finished ? 'Все 16 глав пройдены'
    : progress.started ? chapter.title + ' · пройдено ' + progress.completed.length + ' из 16'
    : '16 глав';
  groups.replaceChildren(...acts.map((name, act) => {
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = name;
    const list = document.createElement('ul');
    section.append(title, list);
    for (const entry of chapters.filter(chapter => chapter.act === act)) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      const index = document.createElement('span');
      const cover = document.createElement('img');
      cover.className = 'chapter-cover';
      cover.src = 'media/chapters/' + entry.number + '.webp';
      cover.alt = '';
      cover.loading = 'lazy';
      cover.width = 76;
      cover.height = 43;
      const label = document.createElement('span');
      const sub = document.createElement('small');
      const completed = progress.completed.includes(entry.number);
      index.className = 'chapter-index';
      index.textContent = completed ? '✓' : String(entry.number).padStart(2, '0');
      label.textContent = entry.title;
      sub.textContent = entry.mechanic;
      label.append(sub);
      link.href = entry.url;
      link.append(cover, index, label);
      link.style.setProperty('--chapter-accent', entry.color);
      if (completed) link.setAttribute('aria-label', entry.number + '. ' + entry.title + ' — пройдено');
      li.append(link);
      list.append(li);
    }
    return section;
  }));
}

for (const [trigger, dialog] of [['show-chapters', 'chapter-list'], ['show-settings', 'settings']]) {
  const panel = document.getElementById(dialog);
  document.getElementById(trigger).onclick = () => {
    if (!landscape.matches) return;
    panel.showModal();

  };
  panel.querySelector('.close-dialog').onclick = () => panel.close();
}

for (const [id, key, defaultEnabled, enabledValue] of [
  ['audio-pref', 'muted', true, '0'],
  ['music-pref', 'music', true, '1'],
  ['motion-pref', 'less-motion', false, '1'],
]) {
  const input = document.getElementById(id);
  const disabledValue = enabledValue === '1' ? '0' : '1';
  input.checked = readPreference(key, defaultEnabled ? enabledValue : disabledValue) === enabledValue;
  input.onchange = () => {
    writePreference(key, input.checked ? enabledValue : disabledValue);
    if (key === 'less-motion') menuMotion.refresh();
  };
}

function finishStartup() {
  if (!startupActive) return;
  startupActive = false;
  clearTimeout(splashTimer);
  startupVideo.pause();
  startup.hidden = true;
  try {sessionStorage.setItem('ottisk-started', '1');} catch {}
  syncMenuOrientation();
}

function syncStartup() {
  if (!startupActive) return;
  if (!landscape.matches || document.hidden) {
    if (splashTimer !== undefined) {
      splashRemaining -= performance.now() - splashSince;
      clearTimeout(splashTimer);
      splashTimer = undefined;
    }
    startupVideo.pause();
    return;
  }
  if (splashTimer !== undefined) return;
  if (!reducedMotion.matches && readPreference('less-motion', '0') !== '1' && !navigator.connection?.saveData) {
    if (!startupVideo.hasAttribute('src')) startupVideo.src = 'media/motion/start.mp4';
    startupVideo.play().catch(() => {});
  }
  splashSince = performance.now();
  splashTimer = setTimeout(finishStartup, Math.max(0, splashRemaining));
}

function syncMenuOrientation() {
  menu.inert = !landscape.matches || startupActive;
  if (!landscape.matches) {
    rotatedDialog = document.querySelector('dialog[open]');
    rotatedDialog?.close();
  } else if (rotatedDialog) {
    rotatedDialog.showModal();
    rotatedDialog = null;
  }
  syncStartup();
  syncMenuMotion();
}

startupVideo.addEventListener('playing', () => startup.classList.add('has-video'));
startupVideo.addEventListener('error', () => startup.classList.remove('has-video'));
landscape.addEventListener('change', syncMenuOrientation);
document.addEventListener('visibilitychange', syncStartup);
window.addEventListener('pageshow', event => {
  refreshMenu();
  if (event.persisted) finishStartup();
  syncMenuOrientation();
});

let seenStartup = false;
try {seenStartup = sessionStorage.getItem('ottisk-started') === '1';} catch {}
if (!seenStartup) {
  startupActive = true;
  startup.hidden = false;
  if (reducedMotion.matches || readPreference('less-motion', '0') === '1') splashRemaining = 800;
}
refreshMenu();
syncMenuOrientation();
