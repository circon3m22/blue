'use strict';

function createPlayUI({onWake, onSuspend, onReplay, onSound, isReady}) {
  const chapter = chapters[levelNumber - 1];
  const landscape = matchMedia('(orientation: landscape)');
  const main = document.querySelector('main');
  const room = document.querySelector('#room');
  const picker = document.querySelector('#chapter');
  const finish = document.querySelector('#completion');
  const objective = document.querySelector('#objective');
  const soundButton = document.querySelector('#sound');
  const progress = campaignProgress();
  let stickId = null;
  let pourId = null;
  let vector = null;
  let activePanel = '';
  let restoreFinish = false;

  saveChapter(chapter.number);
  document.body.classList.add('play-page');
  room.setAttribute('aria-label', chapter.title + '. Стрелки или курсор для движения, пробел для сброса чернил. На сенсорном экране используйте экранные кнопки.');
  main.style.setProperty('--chapter-accent', chapter.color);
  for (const entry of chapters) {
    const prefix = progress.completed.includes(entry.number) ? '✓ ' : '';
    picker.add(new Option(prefix + entry.number + '. ' + entry.title, entry.url, false, entry === chapter));
  }
  picker.addEventListener('change', () => location.assign(picker.value));

  document.querySelector('.controls').insertAdjacentHTML('beforeend',
    '<button id="pause" type="button" aria-label="Пауза" title="Пауза (Esc)"></button>');
  const pause = document.querySelector('#pause');
  picker.insertAdjacentHTML('afterend', '<div id="ink-meter"><meter min="0" max="1" value="0" aria-label="Запас чернил"></meter><output aria-hidden="true">0%</output></div>');
  const inkMeter = document.querySelector('#ink-meter meter');
  const inkOutput = document.querySelector('#ink-meter output');
  const status = document.createElement('span');
  status.id = 'mechanism-status';
  status.hidden = true;
  objective.after(status);
  let lastInk = -1;
  main.insertAdjacentHTML('beforeend', `
    <div id="touch-controls" aria-label="Сенсорное управление">
      <div id="stick" aria-hidden="true"><span></span></div>
      <button id="pour" type="button" aria-label="Удерживайте для сброса чернил">
        <span class="ink-glyph" aria-hidden="true"></span><span>Чернила</span>
      </button>
    </div>
    <dialog id="chapter-panel" class="paper-dialog" aria-labelledby="panel-title">
      <div class="ottisk-motion chapter-motion" hidden></div>
      <div class="paper-heading" id="panel-overline"></div>
      <h2 id="panel-title"></h2>
      <p id="panel-copy"></p>
      <div class="paper-controls">
        <button id="panel-play" class="primary-action" type="button" autofocus></button>
        <button id="panel-replay" type="button">Заново</button>
        <a href="index.html" class="secondary-action">Главное меню</a>
        <a href="../../" class="secondary-action">В лаунчер ↗</a>
      </div>
    </dialog>
  `);
  document.body.insertAdjacentHTML('beforeend', `
    <section class="orientation-gate" aria-label="Требуется горизонтальный экран">
      <div class="turn-symbol" aria-hidden="true"></div>
      <h2>Поверните экран</h2>
      <p>«Оттиск» играется горизонтально.</p>
    </section>
  `);
  const [stick, knob, pour, panel, play, replay] = ['#stick', '#stick span', '#pour', '#chapter-panel', '#panel-play', '#panel-replay']
    .map(selector => document.querySelector(selector));
  const introArt = panel.querySelector('.chapter-motion');
  const finishArt = document.createElement('div');
  finishArt.className = 'ottisk-motion chapter-motion';
  finish.prepend(finishArt);
  const introMotion = createDecorativeMotion(introArt, 'act-' + (chapter.act + 1));
  const finishMotion = createDecorativeMotion(finishArt, 'seal');
  const chapterMotionObserver = new MutationObserver(() => {
    introMotion.show(panel.open && !introArt.hidden);
    finishMotion.show(finish.open);
  });
  for (const dialog of [panel, finish]) {
    chapterMotionObserver.observe(dialog, {attributes: true, attributeFilter: ['open']});
  }
  finish.classList.add('paper-dialog');
  const finishStory = document.createElement('p');
  finishStory.className = 'chapter-closing';
  finishStory.textContent = chapter.closing;
  finish.querySelector('h2').after(finishStory);
  const chapterOverline = document.createElement('div');
  chapterOverline.className = 'paper-heading';
  chapterOverline.textContent = 'ОТТИСК ' + String(chapter.number).padStart(2, '0') + ' / 16';
  finishArt.after(chapterOverline);
  if (chapter.number < chapters.length) {
    const menu = document.createElement('a');
    menu.href = 'index.html';
    menu.textContent = 'Главное меню';
    finish.querySelector('.completion-actions').append(menu);
  }

  function syncOrientation() {
    document.body.classList.toggle('portrait', !landscape.matches);
    main.inert = !landscape.matches;
    if (!landscape.matches) {
      restoreFinish = finish.open;
      if (restoreFinish) finish.close();
      if (panel.open) panel.close();
      release();
      onSuspend();
    } else {
      if (restoreFinish) {
        finish.showModal();
        restoreFinish = false;
      } else if (activePanel && !panel.open) panel.showModal();
      onWake();
    }
  }

  function blocked() {
    return !isReady() || !landscape.matches || Boolean(activePanel) || finish.open || document.hidden;
  }

  function releaseStick() {
    const id = stickId;
    stickId = null;
    vector = null;
    knob.style.removeProperty('transform');
    if (id !== null && stick.hasPointerCapture(id)) stick.releasePointerCapture(id);
  }

  function releasePour() {
    const id = pourId;
    pourId = null;
    pour.classList.remove('held');
    if (id !== null && pour.hasPointerCapture(id)) pour.releasePointerCapture(id);
  }

  function release() {
    releaseStick();
    releasePour();
  }

  function steer(event) {
    const bounds = stick.getBoundingClientRect();
    const radius = bounds.width * .36;
    const x = (event.clientX - bounds.left - bounds.width / 2) / radius;
    const y = (event.clientY - bounds.top - bounds.height / 2) / radius;
    const length = Math.hypot(x, y);
    const scale = 1 / Math.max(1, length);
    const strength = Math.min(1, Math.max(0, (length - .15) / .85));
    vector = strength ? {x: x / length * strength, y: y / length * strength} : null;
    knob.style.transform = `translate(${x * scale * radius}px,${y * scale * radius}px)`;
  }

  stick.addEventListener('pointerdown', event => {
    if (blocked() || stickId !== null || event.button !== 0) return;
    event.preventDefault();
    stickId = event.pointerId;
    stick.setPointerCapture(stickId);
    steer(event);
    room.focus({preventScroll: true});
    onSound();
  });
  stick.addEventListener('pointermove', event => {if (event.pointerId === stickId) steer(event);});
  pour.addEventListener('pointerdown', event => {
    if (blocked() || pourId !== null || event.button !== 0) return;
    event.preventDefault();
    pourId = event.pointerId;
    pour.setPointerCapture(pourId);
    pour.classList.add('held');
    room.focus({preventScroll: true});
    onSound();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stick.addEventListener(type, event => {if (event.pointerId === stickId) releaseStick();});
    pour.addEventListener(type, event => {if (event.pointerId === pourId) releasePour();});
  }

  function openPanel(kind) {
    if (finish.open) return;
    release();
    activePanel = kind;
    onSuspend();
    const intro = kind === 'intro';
    introArt.hidden = !intro;
    document.querySelector('#panel-overline').textContent = intro
      ? acts[chapter.act] + ' · ' + String(chapter.number).padStart(2, '0') + ' / 16'
      : chapter.title;
    document.querySelector('#panel-title').textContent = intro ? chapter.title : 'Пауза';
    document.querySelector('#panel-copy').textContent = intro ? chapter.opening : objective.textContent;
    const mechanic = document.querySelector('#panel-mechanic') || document.createElement('p');
    mechanic.id = 'panel-mechanic';
    mechanic.textContent = intro ? chapter.mechanic : '';
    mechanic.hidden = !intro;
    document.querySelector('#panel-copy').after(mechanic);
    play.textContent = intro ? 'Начать главу' : 'Продолжить';
    replay.hidden = intro;
    if (landscape.matches && !panel.open) panel.showModal();
  }

  function closePanel() {
    if (!landscape.matches) return;
    activePanel = '';
    if (panel.open) panel.close();
    room.focus({preventScroll: true});
    onSound();
    onWake();
  }

  play.onclick = closePanel;
  replay.onclick = () => {onReplay(); closePanel();};
  pause.onclick = () => {if (!blocked()) openPanel('pause');};
  panel.addEventListener('cancel', event => {event.preventDefault(); closePanel();});
  landscape.addEventListener('change', syncOrientation);
  soundButton.addEventListener('click', () => room.focus({preventScroll: true}));

  syncOrientation();
  if (chapter.number !== 1) openPanel('intro');
  return {
    blocked,
    canRender: () => landscape.matches && !document.hidden,
    showStatus(text) {
      if (status.textContent !== text) status.textContent = text;
      status.hidden = !text;
    },
    showInk(value) {
      const percent = Math.round(value * 100);
      if (lastInk === percent) return;
      lastInk = percent;
      inkMeter.value = percent / 100;
      inkOutput.value = percent + '%';
    },
    release,
    pause: () => {if (!blocked()) openPanel('pause');},
    touch: () => {
      return {active: stickId !== null, vector, pouring: pourId !== null};
    },
    complete: () => saveChapter(chapter.number, true),
    cue: chapter.cue,
  };
}
