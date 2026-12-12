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
  const returnToLauncher = (keepInvite = false) => {
    window.BLUE_AURA?.close();
    document.documentElement.style.display = 'none';
    const target = new URL(home);
    target.searchParams.set('game', id);
    // Hand off only an actual GO invitation, never arbitrary destination parameters.
    const code = keepInvite && id === 'knopik-go' && new URL(location.href).searchParams.get('coop');
    if (code && /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)) target.searchParams.set('coop', code);
    location.replace(target.href);
  };
  if (!userId || navigator.serviceWorker?.controller?.scriptURL !== expectedWorker ||
      !installRelease) {
    returnToLauncher(true);
    return;
  }
  window.BLUE_PLATFORM_ACCOUNT = userId;
  window.BLUE_PLATFORM_HOME = home.href;
  if(window.BlueAura){
    const client=window.supabase?.createClient(blueGameConfig.authUrl,blueGameConfig.authKey,{
      global:{fetch:async (input,init)=>{
        const controller=new AbortController();
        const abort=()=>controller.abort();
        if(init?.signal?.aborted)abort();
        else init?.signal?.addEventListener('abort',abort,{once:true});
        const timer=setTimeout(abort,8000);
        try{return await fetch(input,{...init,signal:controller.signal});}
        finally{clearTimeout(timer);init?.signal?.removeEventListener('abort',abort);}
      }},
      auth:{storageKey:authStorageKey,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
    });
    window.BLUE_SUPABASE=client;
    window.BLUE_AURA=window.BlueAura.create(userId,client,id);
  }
  // Track foreground game time independently of game builds and save files.
  (() => {
    const key = 'blue:playtime:' + userId + ':' + id + ':ms';
    let running = false, started = 0;
    // The persistent fullscreen Ottisk menu already counts its child level.
    const embeddedSheet = id === 'ottisk' && window.frameElement?.id === 'ottisk-stage';
    const activeAccount = () => {
      try { return sessionUser(localStorage.getItem(authStorageKey)) === userId; }
      catch { return false; }
    };
    const eligible = () => !embeddedSheet && document.visibilityState === 'visible' && document.hasFocus() && activeAccount();
    const clock = !embeddedSheet && window.BluePlaytime?.create({
      client:window.BLUE_SUPABASE,account:userId,storage:localStorage,isCurrent:activeAccount
    });
    function flush() {
      if (!running) return;
      const now = performance.now();
      // A sleeping computer or suspended browser must not count as hours played.
      const delta = Math.max(0, Math.min(15000, Math.round(now - started)));
      started = now;
      if (!delta) return;
      try {
        const prior = Number(localStorage.getItem(key));
        localStorage.setItem(key, String((Number.isFinite(prior) && prior > 0 ? prior : 0) + delta));
      } catch { /* Storage restrictions should never break a game. */ }
    }
    function stop() {
      if (!running) return;
      flush(); running = false;
      if (clock) void clock.flush();
    }
    function start() {
      if (!eligible()) return;
      if (!running) { started = performance.now(); running = true; }
    }
    function sync() { if (eligible()) start(); else stop(); }
    setInterval(() => { if (!eligible()) stop(); else { start(); flush(); } }, 5000);
    addEventListener('focus', sync);
    addEventListener('blur', stop);
    document.addEventListener('visibilitychange', sync);
    addEventListener('pagehide', stop);
    addEventListener('pageshow', sync);
    document.addEventListener('freeze', stop);
    document.addEventListener('resume', sync);
    addEventListener('storage', event => {
      if (event.key === authStorageKey && sessionUser(event.newValue) !== userId) stop();
    });
    start();
  })();
  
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
    setItem(key, value) {
      localStorage.setItem(prefix + key, value);
      if (typeof key === 'string' && (key.startsWith('irbis.base.level.v1.') || key.startsWith('blue.one.award.v1.') ||
          key === 'blue-game-progress' || key === 'ottisk-campaign-v3')) achievements?.schedule();
    },
  };
  const sameAccount = () => {
    try { return sessionUser(localStorage.getItem(authStorageKey)) === userId; }
    catch { return false; }
  };
  const achievements = window.BlueOneCloud?.create({
    account:userId, storage:localStorage, client:window.BLUE_SUPABASE, game:id, isCurrent:sameAccount
  });
  if (achievements) {
    window.BLUE_ONE_PROGRESS = (account, snapshot) => {
      if (account === userId) achievements.schedule(snapshot);
    };
    achievements.schedule();
    addEventListener('online', () => achievements.schedule());
    addEventListener('pageshow', () => achievements.schedule());
    addEventListener('pagehide', () => { void achievements.flush(); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') achievements.schedule();
    });
  }
  addEventListener('storage', event => {
    if ((event.key === authStorageKey && sessionUser(event.newValue) !== userId) ||
        event.key === null || (event.key === installKey && !event.newValue)) returnToLauncher();
  });
  addEventListener('pageshow', event => {
    if (event.persisted && (sessionUser(localStorage.getItem(authStorageKey)) !== userId ||
        localStorage.getItem(installKey) !== installRelease)) returnToLauncher();
  });
})();
