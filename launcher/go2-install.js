'use strict';

// GO2 is outside the games/ directory and has a dedicated worker. Register it
// directly from the launcher, never by opening a game page or its intro.
(() => {
  const home = new URL('./', location.href);
  const scope = new URL('go2/', home);
  const script = new URL('offline-sw.js', scope).href;
  const marker = new URL('.go2-offline-complete', scope).href;
  const prefix = 'go2-offline-v2-';
  const sw = navigator.serviceWorker;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const ownWorker = worker => worker?.scriptURL === script;
  const own = registration => registration?.scope === scope.href &&
    [registration.active, registration.waiting, registration.installing].some(ownWorker);
  const catalogue = () => window.BLUE_GAME_BUILDS?.go2;
  const stallMs = 240000;
  let operation;

  async function registration() {
    const found = await sw?.getRegistration(scope.href);
    return own(found) ? found : null;
  }

  function inspect(worker, type='GO2_OFFLINE_STATUS', timeout=5000, deadline) {
    return new Promise(resolve => {
      if (!ownWorker(worker)) return resolve(null);
      const channel = new MessageChannel();
      let timer;
      const finish = value => {
        clearTimeout(timer);
        channel.port1.close();
        resolve(value);
      };
      const timedOut = () => {
        const remaining = deadline ? deadline() - Date.now() : 0;
        if (remaining > 0) timer = setTimeout(timedOut, remaining);
        else finish(null);
      };
      timer = setTimeout(timedOut, timeout);
      channel.port1.onmessage = ({ data }) => finish(data);
      try { worker.postMessage({ type }, [channel.port2]); }
      catch { finish(null); }
    });
  }

  // Old standalone releases predate the launcher message protocol. Their
  // caches still contain committed markers, so retain a single verified
  // legacy pack when the old registration is active. Never infer a release
  // from localStorage or from a partial/new waiting cache.
  async function stored() {
    const build = catalogue(), valid = [], names = [];
    let damaged = false, partial = false;
    for (const name of await caches.keys()) {
      if (!name.startsWith(prefix)) continue;
      const cache = await caches.open(name);
      const proof = await cache.match(marker);
      const keys = new Set((await cache.keys()).map(key => key.url));
      const ownPath = [...keys].some(url => url.startsWith(scope.href) ||
        url.startsWith(new URL('games/snow/audio/', home).href));
      if (!proof) {
        if (ownPath) { partial = true; names.push(name); }
        continue;
      }
      names.push(name);
      try {
        const record = await proof.json();
        const release = record.release;
        const paths = release === build?.release && build.paths?.length
          ? build.paths : record.paths;
        const hasPaths = paths?.length === record.entries &&
          paths.every(path => keys.has(new URL(path, scope).href));
        const count = keys.size === record.entries + 1;
        if (!/^[a-f0-9]{20}$/.test(release) || !Number.isSafeInteger(record.entries) ||
            !count || (paths ? !hasPaths : !['index.html','winter.html','landscape.html'].every(path =>
              keys.has(new URL(path, scope).href)))) throw Error('invalid pack');
        valid.push({release, name});
      } catch { damaged = true; }
    }
    return { valid, names, partial, damaged };
  }

  async function status() {
    const build = catalogue();
    if (!sw || !window.caches || !build) throw Error('В этом браузере недоступна установка игры.');
    const found = await registration();
    const cache = await stored();
    let release = null;
    if (found?.active) {
      const current = await inspect(found.active);
      if (current?.state === 'ready' && cache.valid.some(pack => pack.release === current.release)) {
        release = current.release;
      } else if (!current) {
        // A legacy active worker cannot answer the launcher. Only an
        // unambiguous single release can be treated as installed.
        let candidates = cache.valid;
        if (found.waiting) {
          const pending = await inspect(found.waiting);
          if (!pending?.release) candidates = [];
          else candidates = candidates.filter(pack => pack.release !== pending.release);
        } else if (found.installing && cache.valid.some(pack => pack.release !== build.release)) {
          candidates = candidates.filter(pack => pack.release !== build.release);
        }
        const releases = [...new Set(candidates.map(pack => pack.release))];
        if (releases.length === 1) release = releases[0];
      }
    }
    return {
      installed: Boolean(release), release,
      updateAvailable: Boolean(release && release !== build.release),
      damaged: !release && Boolean(cache.damaged || cache.valid.length || found?.active),
      partial: cache.partial || Boolean(found?.installing),
      removable: Boolean(found || cache.names.length),
    };
  }

  async function checkActive(found, build, failure) {
    let repaired = false, waitingAt = 0;
    while (Date.now() < failure.expires) {
      if (failure.message) throw Error(failure.message);
      if (found.installing) { waitingAt = 0; await wait(250); continue; }
      if (found.waiting) {
        // A worker waiting for old game documents to close cannot serve the
        // new release yet. Do not skipWaiting and mix assets across versions.
        waitingAt ||= Date.now();
        if (Date.now() - waitingAt > 6000)
          throw Error('Обновление скачано. Закройте GO2 в других вкладках и повторите.');
        await wait(250); continue;
      }
      waitingAt = 0;
      if (found.active) {
        if (found.active.state !== 'activated') { await wait(250); continue; }
        const state = await inspect(found.active);
        if (state?.release === build.release && state.state === 'ready') {
          const pack = await status();
          if (pack.installed && !pack.updateAvailable) return pack;
          throw Error('Не удалось подтвердить скачанные файлы GO2.');
        }
        if (state?.release === build.release && !repaired) {
          repaired = true;
          const result = await inspect(found.active, 'GO2_OFFLINE_REPAIR', stallMs, () => failure.expires);
          if (result?.state === 'ready') continue;
          throw Error(result?.message || 'Не удалось восстановить файлы GO2.');
        }
        // An update may finish with the previous active release unchanged.
        // Never lie about having installed the target release.
        if (state?.release !== build.release)
          throw Error('Не удалось скачать текущую версию. Обновите страницу лаунчера и повторите.');
      }
      if (!found.active && !found.installing && !found.waiting)
        throw Error('Не удалось подготовить загрузку GO2. Проверьте соединение.');
      await wait(250);
    }
    throw Error('Загрузка заняла слишком много времени. Проверьте соединение.');
  }

  async function install(callback) {
    if (!navigator.onLine) throw Error('Для скачивания файлов нужен интернет.');
    const build = catalogue();
    if (!sw || !window.caches || !build) throw Error('В этом браузере недоступна установка игры.');
    const current = await status();
    if (current.installed && !current.updateAvailable) return current;
    const failure = { message: '', expires: Date.now() + stallMs };
    let lastPhase = 'download', lastDone = 0, lastBytes = 0;
    const progress = event => {
      const data = event.data;
      if (!ownWorker(event.source) || data?.type !== 'GO2_OFFLINE_PROGRESS' || data.release !== build.release) return;
      if (data.state === 'error') failure.message = data.message || 'Не удалось загрузить GO2.';
      if (data.state === 'downloading' || data.state === 'ready') {
        // A 44 MB pack can legitimately take more than four minutes on mobile.
        // Time out idle work, not the age of an otherwise healthy transfer.
        const phase = data.phase || 'download', done = data.done || 0, bytes = data.loadedBytes || 0;
        if ((lastPhase === 'download' && phase === 'verify') ||
            (phase === lastPhase && (done > lastDone || bytes > lastBytes))) {
          lastPhase = phase; lastDone = done; lastBytes = bytes;
          failure.expires = Date.now() + stallMs;
        }
        callback?.(bytes, phase);
      }
    };
    sw.addEventListener('message', progress);
    try {
      // Only this explicit installation action registers the child worker.
      // Status checks and selecting the card never eagerly fetch the pack.
      callback?.(0, 'download');
      const found = await sw.register(script, { scope: scope.href, updateViaCache:'none' });
      if (!own(found)) throw Error('Не удалось подготовить отдельный пакет GO2.');
      if (found.active && !found.installing && !found.waiting) {
        await found.update();
      }
      return await checkActive(found, build, failure);
    } finally { sw.removeEventListener('message', progress); }
  }

  async function remove() {
    const found = await registration();
    if (found?.installing || found?.waiting) throw Error('Дождитесь окончания обновления GO2.');
    if (found?.active) {
      const result = await inspect(found.active, 'GO2_OFFLINE_REMOVE', 15000);
      if (result?.state !== 'removed')
        throw Error(result?.message || 'Закройте GO2 и обновите игру, чтобы удалить файлы.');
      await found.unregister();
    } else {
      // A registration can be evicted while Cache Storage survives. These
      // validated same-scope caches cannot be serving a worker now.
      const cache = await stored();
      for (const name of cache.names) await caches.delete(name);
    }
    return status();
  }

  async function request(action, callback) {
    if (action === 'status') return status();
    if (operation) throw Error('Дождитесь окончания операции с GO2.');
    operation = (action === 'install' ? install(callback) : action === 'remove' ? remove() :
      Promise.reject(Error('Неизвестная операция с GO2.')));
    try { return await operation; }
    finally { operation = null; }
  }

  window.BlueGo2Installer = { request };
})();
