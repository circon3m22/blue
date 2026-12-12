'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });
  const icons = {
    locked: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>',
    earned: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3h10v4a5 5 0 0 1-10 0zm0 2H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4m-4 1v6m-5 3h10m-9 0v-3h8v3"/></svg>',
  };
  function render() {
    let account = null, storage;
    const key = window.BLUE_AUTH?.storageKey;
    try {
      if (!key) throw Error();
      storage = window.localStorage;
      account = JSON.parse(storage.getItem(key))?.user?.id ?? null;
    } catch {
      $('state').textContent = 'Не удалось прочитать профиль. Обновите страницу или вернитесь в лаунчер.';
      $('state').hidden = false;
      $('collection').hidden = $('total').hidden = true;
      $('collection').replaceChildren();
      return;
    }
    if (!BlueOne.accountStorage(storage, account, 'irbis-game')) {
      $('state').textContent = 'Войдите в профиль BLUE, чтобы посмотреть свои достижения.';
      $('state').hidden = false;
      $('collection').hidden = $('total').hidden = true;
      $('collection').replaceChildren();
      return;
    }
    let totalOpen = 0, totalAwards = 0;
    const sections = Object.entries(BlueOne.games).map(([id, game]) => {
      const awards = BlueOne.earned(id, BlueOne.accountStorage(storage, account, id));
      const count = awards.filter(award => award.earned).length;
      totalOpen += count;
      totalAwards += awards.length;
      const section = $('game-section').content.firstElementChild.cloneNode(true);
      const heading = section.querySelector('h2');
      heading.id = id + '-title';
      heading.textContent = game.name;
      section.setAttribute('aria-labelledby', heading.id);
      section.querySelector('img').src = '../assets/library/' + id + '.webp';
      const link = section.querySelector('a');
      link.href = '../?game=' + id;
      link.setAttribute('aria-label', 'Открыть ' + game.name);
      section.querySelector('p').textContent = 'Открыто ' + count + ' из ' + awards.length;
      section.querySelector('ul').replaceChildren(...awards.map(awardItem));
      return section;
    });
    $('state').hidden = true;
    $('collection').hidden = $('total').hidden = false;
    $('total').textContent = totalOpen + ' / ' + totalAwards;
    $('collection').replaceChildren(...sections);
  }
  function awardItem(award) {
      const item = document.createElement('li');
      item.className = 'award';
      item.toggleAttribute('data-earned', award.earned);
      const mark = document.createElement('span');
      mark.className = 'mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = award.earned ? icons.earned : icons.locked;
      const body = document.createElement('div');
      const name = document.createElement('h3');
      name.textContent = award.title;
      const description = document.createElement('p');
      description.textContent = award.description;
      const state = document.createElement('small');
      state.textContent = award.earned ? (award.at ? 'Открыто · ' + date.format(award.at) : 'Открыто по сохранённому прогрессу') : 'Не открыто';
      body.append(name, description, state);
      item.append(mark, body);
      return item;
  }
  addEventListener('storage', event => {
    if (!event.key || event.key === window.BLUE_AUTH?.storageKey || event.key.startsWith('blue:save:')) render();
  });
  addEventListener('pageshow', render);
  render();
})();
