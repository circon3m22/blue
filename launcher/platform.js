'use strict';

(() => {
  const { url, key, storageKey } = window.BLUE_AUTH;
  const client = window.supabase.createClient(url, key, {
    auth: { storageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  const {auth}=client;
  const home = new URL('./', location.href);
  const markerKey = id => `blue:installed:${home.pathname}:${id}`;
  let registration;
  let controller = navigator.serviceWorker?.controller;
  navigator.serviceWorker?.addEventListener('controllerchange', () => {
    if (controller && navigator.serviceWorker.controller !== controller) {
      // Preserve the open card before swapping the shell underneath it.
      window.dispatchEvent(new Event('blue:before-shell-reload'));
      location.reload();
    }
    controller = navigator.serviceWorker.controller;
  });

  async function connectInstaller() {
    if (!navigator.serviceWorker || !window.caches) throw new Error('В этом браузере недоступна установка игр.');
    const workers = await navigator.serviceWorker.getRegistrations();
    const oldScopes = ['games/knopik-go/', 'games/knopik-tap/'].map(path => new URL(path, home).href);
    await Promise.all(workers.filter(worker => oldScopes.includes(worker.scope)).map(worker => worker.unregister()));
    return navigator.serviceWorker.register(new URL('sw.js', home), { updateViaCache: 'none' });
  }

  let lastCheck = 0;
  let checking;
  function checkForUpdates(force = false) {
    if (!navigator.onLine) return Promise.resolve(false);
    if (!force && Date.now() - lastCheck < 30000) return Promise.resolve(true);
    if (checking) return checking;
    lastCheck = Date.now();
    registration ??= connectInstaller().catch(error => {
      registration = undefined;
      throw error;
    });
    checking = registration.then(found => found.update()).then(() => true, () => false).finally(() => { checking = undefined; });
    return checking;
  }

  async function worker() {
    // STATUS/launch must not require fetching sw.js when the site is offline.
    if (!navigator.onLine && navigator.serviceWorker) {
      const current = await navigator.serviceWorker.getRegistration(home.href);
      if (current?.active) return current.active;
      throw new Error('Для подготовки установки нужен интернет.');
    }
    registration ??= connectInstaller().catch(error => {
      registration = undefined;
      throw error;
    });
    const found = await registration;
    if (found.active) return found.active;
    let cancel;
    try {
      return (await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => {
          cancel = setTimeout(() => reject(new Error('Не удалось подготовить загрузку. Проверьте соединение и обновите страницу.')), 25000);
        }),
      ])).active;
    } finally {
      clearTimeout(cancel);
    }
  }

  async function request(action, id, callback) {
    if (id === 'go2') {
      // Finish the launcher's own shell install first, just like ordinary
      // games. GO2 uses a different, more specific service-worker scope.
      if (action === 'install') await worker();
      const status = await window.BlueGo2Installer.request(action, callback);
      // The marker is only a UI hint; every play still verifies the actual
      // dedicated registration and cache.
      try {
        if (status.installed) localStorage.setItem(markerKey(id), status.release);
        else localStorage.removeItem(markerKey(id));
      } catch { /* Do not misreport a verified package when a hint cannot be saved. */ }
      return status;
    }
    const active = await worker();
    const release = window.BLUE_GAME_BUILDS[id].release;
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      let timeout;
      const fail = message => {
        clearTimeout(timeout);
        channel.port1.close();
        reject(new Error(message));
      };
      const timeoutUnlessProgress = () => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fail('Скачивание прервалось. Проверьте соединение и повторите.'), 90000);
      };
      channel.port1.onmessage = ({ data }) => {
        if (data.type === 'progress') {
          timeoutUnlessProgress();
          callback?.(data.bytes, data.phase);
        } else if (data.type === 'error') {
          fail(data.message);
        } else if (data.type === 'status') {
          clearTimeout(timeout);
          channel.port1.close();
          try {
            if (data.installed) localStorage.setItem(markerKey(id), data.release || release);
            else localStorage.removeItem(markerKey(id));
            resolve({ installed: data.installed, release: data.release ?? (data.installed ? release : null),
              updateAvailable: Boolean(data.updateAvailable), auraUpgradeRequired:Boolean(data.auraUpgradeRequired),
              damaged:Boolean(data.damaged), partial:Boolean(data.partial), removable:Boolean(data.removable) });
          } catch {
            reject(new Error('Разрешите браузеру сохранять данные сайта.'));
          }
        }
      };
      timeoutUnlessProgress();
      active.postMessage({ action, id, release }, [channel.port2]);
    });
  }

  function signIn(login, password) {
    const name = login.trim().toLowerCase();
    if (!/^[a-z0-9_-]{3,32}$/.test(name)) throw new Error('Проверьте логин.');
    return auth.signInWithPassword({ email: `${name}@knopik.local`, password });
  }

  window.BluePlatform = { auth, client, request, signIn, checkForUpdates };
  void checkForUpdates(true);
  setInterval(() => { if (!document.hidden) void checkForUpdates(); }, 60000);
})();
