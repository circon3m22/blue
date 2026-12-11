'use strict';

const start = document.querySelector('#start');
const summary = document.querySelector('#menu-progress');
const groups = document.querySelector('#chapter-groups');
const menuMotion = createDecorativeMotion(document.querySelector('#menu-motion'), 'menu', {loop: true, priority: true});
const menuDialogs = document.querySelectorAll('main dialog');
function syncMenuMotion() {
  menuMotion.show(![...menuDialogs].some(dialog => dialog.open));
}
const dialogObserver = new MutationObserver(syncMenuMotion);
for (const dialog of menuDialogs) dialogObserver.observe(dialog, {attributes: true, attributeFilter: ['open']});

function refreshMenu() {
  const progress = campaignProgress();
  const chapter = chapters[progress.unlocked];
  const finished = progress.completed.includes(chapters.at(-1).number);
  start.href = finished ? chapters[0].url : chapter.url;
  start.textContent = finished ? 'Начать снова' : progress.started ? 'Продолжить' : 'Играть';
  summary.textContent = finished ? 'Кампания завершена'
    : progress.started ? `Глава ${chapter.index + 1} из ${chapters.length} · ${chapter.title}` : '';
  groups.replaceChildren(...acts.map((name, act) => {
    const section = document.createElement('section');
    const title = document.createElement('h3');
    title.textContent = name;
    const list = document.createElement('ul');
    section.append(title, list);
    for (const entry of chapters.filter(chapter => chapter.act === act)) {
      const li = document.createElement('li');
      const available = entry.index <= progress.unlocked;
      const link = document.createElement(available ? 'a' : 'span');
      if (!available) link.className = 'chapter-locked';
      const index = document.createElement('span');
      const cover = document.createElement('img');
      cover.className = 'chapter-cover';
      cover.src = 'media/chapters/' + entry.number + '.webp';
      cover.alt = '';
      cover.loading = 'lazy';
      cover.width = 76;
      cover.height = 43;
      const label = document.createElement('span');
      const completed = progress.completed.includes(entry.number);
      index.className = 'chapter-index';
      index.textContent = completed ? '✓' : String(entry.index + 1).padStart(2, '0');
      label.textContent = entry.title;
      if (available) link.href = entry.url;
      else label.setAttribute('aria-label', entry.title + ' · закрыта');
      link.append(cover, index, label);
      link.style.setProperty('--chapter-accent', entry.color);
      if (completed) link.setAttribute('aria-label', (entry.index + 1) + '. ' + entry.title + ' — пройдено');
      li.append(link);
      list.append(li);
    }
    return section;
  }));
}

for (const [trigger, dialog] of [['show-chapters', 'chapter-list'], ['show-settings', 'settings']]) {
  const panel = document.getElementById(dialog);
  document.getElementById(trigger).onclick = () => {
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

const prologue = document.querySelector('#prologue');
start.addEventListener('click', event => {
  const progress = campaignProgress();
  if (progress.started && !progress.completed.includes(chapters.at(-1).number)) return;
  event.preventDefault();
  prologue.showModal();
});
prologue.querySelector('.close-dialog').onclick = () => prologue.close();

window.addEventListener('pageshow', refreshMenu);
refreshMenu();
syncMenuMotion();
