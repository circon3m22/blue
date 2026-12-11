(() => {
  const { id, launcher, authStorageKey } = blueGameConfig;
  const home = new URL(launcher, location.href);
  const expectedWorker = new URL('sw.js', home).href;
  const installKey = `blue:installed:${home.pathname}:${id}`;
  const sessionUser = raw => {
    try { return JSON.parse(raw)?.user?.id ?? null; }
    catch { return null; }
  };
  let userId;
  let installRelease;
  try {
    userId = sessionUser(localStorage.getItem(authStorageKey));
    installRelease = localStorage.getItem(installKey);
  }
  catch { /* The launcher can report that storage is unavailable. */ }
  const returnToLauncher = () => {
    document.documentElement.style.display = 'none';
    home.searchParams.set('game', id);
    location.replace(home.href);
  };
  if (!userId || navigator.serviceWorker?.controller?.scriptURL !== expectedWorker ||
      !installRelease) {
    returnToLauncher();
    return;
  }
  window.BLUE_PLATFORM_ACCOUNT = userId;
  window.BLUE_PLATFORM_HOME = home.href;
  const prefix = `blue:save:${userId}:${id}:`;
  const legacyOwnerKey = `blue:legacy-save-owner:${id}`;
  window.BLUE_GAME_STORAGE = {
    getItem(key) {
      const saved = localStorage.getItem(prefix + key);
      if (saved !== null) return saved;
      const legacy = localStorage.getItem(key);
      if (legacy === null) return null;
      if (!localStorage.getItem(legacyOwnerKey)) localStorage.setItem(legacyOwnerKey, userId);
      if (localStorage.getItem(legacyOwnerKey) !== userId) return null;
      localStorage.setItem(prefix + key, legacy);
      return legacy;
    },
    setItem(key, value) { localStorage.setItem(prefix + key, value); },
  };
  addEventListener('storage', event => {
    if ((event.key === authStorageKey && sessionUser(event.newValue) !== userId) ||
        event.key === null || (event.key === installKey && !event.newValue)) returnToLauncher();
  });
  addEventListener('pageshow', event => {
    if (event.persisted && (sessionUser(localStorage.getItem(authStorageKey)) !== userId ||
        localStorage.getItem(installKey) !== installRelease)) returnToLauncher();
  });
})();
