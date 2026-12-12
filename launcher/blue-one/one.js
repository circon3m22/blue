'use strict';

(() => {
  if (window.parent === window || !new URLSearchParams(location.search).has('embedded')) {
    location.replace('../?game=blue-one');
    return;
  }
  const notify = (type,extra={}) => window.parent.postMessage({type,...extra},location.origin);
  const $ = id => document.getElementById(id);
  const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' });
  const icons = {
    locked: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></svg>',
    earned: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3h10v4a5 5 0 0 1-10 0zm0 2H4v2a4 4 0 0 0 4 4m9-6h3v2a4 4 0 0 1-4 4m-4 1v6m-5 3h10m-9 0v-3h8v3"/></svg>',
  };
  const config = window.BLUE_AUTH;
  const filter = $('game-filter');
  const sections = Object.entries(BlueOne.games);
  let client, store, sync, account, debounce, sequence = 0;
  try {
    store = window.localStorage;
    if (config && window.supabase) {
      client = window.supabase.createClient(config.url, config.key, {
        auth:{storageKey:config.storageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false},
        global:{fetch:async (input, init) => {
          const controller = new AbortController();
          const abort = () => controller.abort();
          if (init?.signal?.aborted) abort();
          else init?.signal?.addEventListener('abort', abort, {once:true});
          const timer = setTimeout(abort, 8000);
          try { return await fetch(input, {...init,signal:controller.signal}); }
          finally { clearTimeout(timer); init?.signal?.removeEventListener('abort', abort); }
        }},
      });
    }
  } catch { /* The same account can still see locally cached achievements. */ }
  for (const [id, game] of sections) filter.add(new Option(game.name, id));
  function owner() {
    try { return JSON.parse(store.getItem(config.storageKey))?.user?.id ?? null; }
    catch { return null; }
  }
  function note(message = '') {
    $('sync-status').textContent = message;
    $('sync-status').hidden = !message;
  }
  function draw(records = {}) {
    $('guest').hidden = Boolean(account);
    $('filters').hidden = $('collection').hidden = $('total').hidden = !account;
    if (!account) {
      $('state').textContent = config ? 'Войдите в профиль BLUE, чтобы посмотреть свои достижения.' :
        'Не удалось прочитать профиль. Обновите страницу или вернитесь в лаунчер.';
      $('total').textContent = '';
      $('collection').replaceChildren();
      return;
    }
    let totalOpen = 0, totalAwards = 0;
    const visible = [];
    for (const [id, game] of sections) {
      const awards = BlueOne.earned(id, BlueOne.accountStorage(store, account, id)).map(award => {
        const key = id + '/' + award.id;
        return Object.hasOwn(records, key) ? {...award, earned:true, at:records[key] ?? award.at} : award;
      });
      const count = awards.filter(award => award.earned).length;
      totalOpen += count;
      totalAwards += awards.length;
      if (filter.value && filter.value !== id) continue;
      const section = $('game-section').content.firstElementChild.cloneNode(true);
      const heading = section.querySelector('h2');
      heading.id = id + '-title';
      heading.textContent = game.name;
      section.setAttribute('aria-labelledby', heading.id);
      section.querySelector('img').src = '../assets/library/' + id + '.webp';
      const link = section.querySelector('a');
      link.href = '../?game=' + id;
      link.setAttribute('aria-label', 'Открыть ' + game.name);
      link.addEventListener('click', event => {event.preventDefault();notify('blue-one-game',{game:id});});
      section.querySelector('p').textContent = 'Открыто ' + count + ' из ' + awards.length;
      section.querySelector('ul').replaceChildren(...awards.map(awardItem));
      visible.push(section);
    }
    $('total').textContent = totalOpen + ' / ' + totalAwards;
    $('collection').replaceChildren(...visible);
  }
  async function refresh() {
    const next = owner();
    const epoch = ++sequence;
    if (next !== account) {
      sync?.stop();
      account = next;
      sync = BlueOneCloud.create({account,storage:store,client,isCurrent:()=>owner()===next});
    }
    draw(sync?.snapshot());
    if (!account) { note(); return; }
    if (!navigator.onLine) { note('Без сети. Показаны ачивки, доступные на этом устройстве.'); return; }
    const result = await sync?.flush({pull:true});
    if (epoch !== sequence || owner() !== next) return;
    note(result?.ok ? '' : 'Не удалось синхронизировать ачивки. Повторим при открытии или восстановлении связи.');
    draw(result?.records);
  }
  function schedule() {
    clearTimeout(debounce);
    debounce = setTimeout(refresh, 150);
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
      state.textContent = award.earned ? (award.at ? 'Открыто · ' + date.format(award.at) : 'Открыто') : 'Не открыто';
      body.append(name, description, state);
      item.append(mark, body);
      return item;
  }
  $('login').addEventListener('click', () => notify('blue-one-sign-in'));
  addEventListener('keydown', event => {
    if (event.key === 'Escape') {event.preventDefault();notify('blue-one-close');}
  });
  filter.addEventListener('change', () => draw(sync?.snapshot()));
  addEventListener('storage', event => {
    if (!event.key || event.key === config?.storageKey) { void refresh(); return; }
    if (event.key.startsWith('blue:save:') || event.key.startsWith(BlueOneCloud.prefix) ||
        /^knopik-(?:go|tap):save:/.test(event.key)) schedule();
  });
  addEventListener('online', schedule);
  addEventListener('offline', schedule);
  addEventListener('pageshow', event => { if (event.persisted) void refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); });
  void refresh();
})();
