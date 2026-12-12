'use strict';

importScripts('blue-manifest.js');

const { shell, shellVersion, catalogPath, catalogVersion, optional = [], mediaVersion, packs } = self.BLUE_MANIFEST;
const home = new URL(self.registration.scope);
const scopeKey = `blue:${home.pathname}:`;
const shellCache = `${scopeKey}shell:${shellVersion}`;
const catalogCache = `${scopeKey}catalog:${catalogVersion}`;
const mediaCache = `${scopeKey}media:${mediaVersion}`;
const optionalPaths = new Set(optional);
const urlFor = path => new URL(path, home).href;
const marker = urlFor('blue-install-complete');
const packPrefix = id => `${scopeKey}game:${id}:`;
const packName = id => packPrefix(id) + packs[id].release;
const jobs = new Map();
const sessionCache = scopeKey + 'game-sessions';
const sessionMemo = new Map();
const sessionKey = (id, clientId) => urlFor('blue-session/' + id + '/' + encodeURIComponent(clientId));

async function pinnedRelease(id, clientId) {
  if (!clientId) return null;
  const key = sessionKey(id, clientId);
  if (!sessionMemo.has(key)) {
    const cache = await caches.open(sessionCache);
    const response = await cache.match(key);
    sessionMemo.set(key, response ? await response.text() : null);
  }
  return sessionMemo.get(key);
}

async function pinnedPack(id, clientId) {
  const release = await pinnedRelease(id, clientId);
  if (!release) return null;
  const name = packPrefix(id) + release;
  if (!await caches.has(name) || !await (await caches.open(name)).match(marker)) return null;
  return { name, release };
}

async function pinPack(id, clientId, pack) {
  if (!clientId || !pack) return;
  const key = sessionKey(id, clientId);
  await (await caches.open(sessionCache)).put(key, new Response(pack.release));
  sessionMemo.set(key, pack.release);
}

async function precache(name, paths) {
  const cache = await caches.open(name);
  // A new game catalogue must not cause another download of the same app shell.
  const missing = (await Promise.all(paths.map(async path =>
    await cache.match(urlFor(path)) ? null : path))).filter(Boolean);
  if (missing.length) {
    await cache.addAll(missing.map(path => new Request(urlFor(path), { cache: 'reload' })));
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await precache(shellCache, shell);
    if (catalogPath) await precache(catalogCache, [catalogPath]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const current = new Set([shellCache, catalogCache, mediaCache]);
    for (const name of await caches.keys()) {
      if (['shell:', 'catalog:', 'media:'].some(kind => name.startsWith(scopeKey + kind)) &&
          !current.has(name)) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function fetchOptional(request, cacheKey) {
  let cache;
  try {
    cache = await caches.open(mediaCache);
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  } catch { /* Optional artwork must still work when browser storage is unavailable. */ }
  const response = await fetch(request);
  if (response.ok && response.status !== 206 && cache) {
    try { await cache.put(cacheKey, response.clone()); }
    catch { /* A full cache must not prevent artwork from displaying. */ }
  }
  return response;
}

async function hasPackEntries(cache, paths) {
  const keys = new Set((await cache.keys()).map(key => typeof key === 'string' ? key : key.url));
  return keys.has(marker) && paths.every(path => keys.has(urlFor(path)));
}

async function installed(id, verify = true) {
  const name = packName(id);
  if (!await caches.has(name)) return false;
  const cache = await caches.open(name);
  if (!await cache.match(marker)) return false;
  if (!verify) return true;
  return hasPackEntries(cache, packs[id].entries.map(([path]) => path));
}

// A complete old release remains playable offline until its replacement is verified.
async function availablePack(id, verify = true) {
  if (await installed(id, verify)) return { name: packName(id), release: packs[id].release };
  for (const name of (await caches.keys()).reverse()) {
    if (!name.startsWith(packPrefix(id)) || name === packName(id)) continue;
    if (await (await caches.open(name)).match(marker)) {
      return { name, release: name.slice(packPrefix(id).length) };
    }
  }
  return null;
}

async function gameClients(id) {
  const prefix = home.pathname + 'games/' + id;
  return (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(client => {
    const url = new URL(client.url);
    return url.origin === home.origin && (url.pathname === prefix || url.pathname.startsWith(prefix + '/'));
  });
}

// Existing documents retain their own release. Frozen/back-forward-cache clients
// are not a reason to reject a download; retain their previous resources instead.
async function preserveSessions(id, previous) {
  const keep = new Set();
  for (const client of await gameClients(id)) {
    const pack = await pinnedPack(id, client.id) || previous;
    if (pack) {
      await pinPack(id, client.id, pack);
      keep.add(pack.name);
    }
  }
  return keep;
}

async function needsAuraUpgrade(id, pack){
  const min=packs[id].auraProtocol;
  if(!min||!pack||pack.release===packs[id].release)return false;
  try{
    const proof=await (await caches.open(pack.name)).match(marker);
    return ((await proof?.json())?.auraProtocol??0)<min;
  }catch{return true;}
}
async function status(id) {
  const pack = await availablePack(id);
  return { type: 'status', installed: Boolean(pack), release: pack?.release ?? null,
    updateAvailable: Boolean(pack && pack.release !== packs[id].release),
    auraUpgradeRequired: await needsAuraUpgrade(id,pack) };
}

// The in-game view must describe the exact release serving this tab, not a
// different complete build or an optimistic localStorage installation marker.
async function offlineStatus(id, clientId) {
  const pinned = await pinnedRelease(id, clientId);
  const pack = pinned ? { name: packPrefix(id) + pinned, release: pinned } : await availablePack(id);
  if (!pack || !await caches.has(pack.name)) return { type: 'offline-status', ready: false };
  const cache = await caches.open(pack.name);
  const done = await cache.match(marker);
  if (!done) return { type: 'offline-status', ready: false };
  let paths;
  if (pack.release === packs[id].release) {
    paths = packs[id].entries.map(([path]) => path);
  } else {
    try {
      const record = await done.json();
      const gamePrefix = 'games/' + id + '/';
      if (record.release === pack.release && Array.isArray(record.paths) &&
          record.paths.includes(gamePrefix + 'index.html') &&
          record.paths.every(path => typeof path === 'string' && path.startsWith(gamePrefix))) {
        paths = record.paths;
      }
    } catch { /* Older releases have only a plain-text marker. Do not promise offline readiness. */ }
  }
  return { type: 'offline-status', ready: Boolean(paths && await hasPackEntries(cache, paths)) };
}

async function matches(response, size, hash) {
  if (!response?.ok) return false;
  const buffer = await response.clone().arrayBuffer();
  if (buffer.byteLength !== size) return false;
  const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  return actual === hash;
}

async function verifyPack(cache, entries, notify) {
  let checked = 0;
  let next = 0;
  notify({ type: 'progress', bytes: 0, phase: 'verify' });
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < entries.length) {
      const [path, size, hash] = entries[next++];
      if (!await matches(await cache.match(urlFor(path)), size, hash)) {
        throw new Error('Проверка файлов не пройдена: ' + decodeURIComponent(path.split('/').at(-1)));
      }
      checked += size;
      notify({ type: 'progress', bytes: checked, phase: 'verify' });
    }
  }));
}

async function download(id, notify) {
  if (await installed(id)) return;
  const previous = await availablePack(id);
  if (previous) await preserveSessions(id, previous);
  const previousCache = previous ? await caches.open(previous.name) : null;
  const name = packName(id);
  await caches.delete(name);
  const cache = await caches.open(name);
  const entries = packs[id].entries;
  let next = 0;
  let bytes = 0;
  let error;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (!error && next < entries.length) {
      const [path, size, hash] = entries[next++];
      try {
        const url = urlFor(path);
        let response = previousCache ? await previousCache.match(url) : null;
        // Reuse unchanged resources, including large audio and image files.
        if (!await matches(response, size, hash)) {
          response = await fetch(url, { cache: 'no-store' });
          if (!response.ok) {
            throw new Error(`Не удалось скачать ${decodeURIComponent(path.split('/').at(-1))} (HTTP ${response.status}).`);
          }
          if (!await matches(response, size, hash)) throw new Error('Вышла новая сборка. Повторите обновление позже.');
        }
        await cache.put(url, response);
        bytes += size;
        notify({ type: 'progress', bytes, phase: 'download' });
      } catch (failure) {
        error = failure;
      }
    }
  }));
  if (error) {
    await caches.delete(name);
    if (error.name === 'QuotaExceededError') throw new Error('В браузере не хватает места для игры.');
    throw error;
  }
  // Read every file back from storage before committing the new release.
  let keep = new Set();
  try {
    await verifyPack(cache, entries, notify);
    if (previous) keep = await preserveSessions(id, previous);
    await cache.put(marker, new Response(JSON.stringify({
      release: packs[id].release,
      paths: entries.map(([path]) => path), auraProtocol:packs[id].auraProtocol??0,
    })));
    if (!await installed(id)) throw new Error('Не все файлы игры сохранены.');
  } catch (failure) {
    await caches.delete(name);
    throw failure;
  }
  for (const key of await caches.keys()) {
    if (key.startsWith(packPrefix(id)) && key !== name && !keep.has(key)) await caches.delete(key);
  }
}

self.addEventListener('message', event => {
  const { action, id, release } = event.data ?? {};
  const port = event.ports[0];
  if (!port || !Object.hasOwn(packs, id) || !event.source?.url) return;
  const source = new URL(event.source.url);
  if (source.origin !== home.origin) return;
  const reply = data => port.postMessage(data);
  if (action === 'offline-status') {
    const prefix = home.pathname + 'games/' + id;
    if (source.pathname !== prefix && !source.pathname.startsWith(prefix + '/')) return;
    event.waitUntil(offlineStatus(id, event.source.id)
      .then(reply, () => reply({ type: 'offline-status', ready: false })));
    return;
  }
  if (![home.pathname, home.pathname + 'index.html'].includes(source.pathname)) return;
  event.waitUntil((async () => {
    if (release !== packs[id].release) {
      reply({ type: 'error', message: 'Обновите страницу лаунчера.' });
      return;
    }
    try {
      if (action === 'status') {
        reply(await status(id));
      } else if (action === 'install') {
        let job = jobs.get(id);
        if (!job) {
          const listeners = new Set();
          const promise = download(id, data => listeners.forEach(listener => listener(data)))
            .finally(() => jobs.delete(id));
          job = { promise, listeners };
          jobs.set(id, job);
        }
        job.listeners.add(reply);
        try {
          await job.promise;
          reply(await status(id));
        } finally {
          job.listeners.delete(reply);
        }
      }
    } catch (error) {
      reply({ type: 'error', message: error.message });
    }
  })());
});

async function rangeResponse(request, response) {
  const range = request.headers.get('range');
  if (!range) return response;
  const blob = await response.blob();
  const parts = /^bytes=(\d*)-(\d*)$/.exec(range);
  const start = parts?.[1] ? Number(parts[1]) : Math.max(0, blob.size - Number(parts?.[2]));
  const end = parts?.[1] && parts[2] ? Math.min(blob.size - 1, Number(parts[2])) : blob.size - 1;
  const headers = new Headers(response.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  headers.set('accept-ranges', 'bytes');
  if (!parts || (!parts[1] && !parts[2]) || start > end || start >= blob.size) {
    headers.set('content-range', `bytes */${blob.size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('content-range', `bytes ${start}-${end}/${blob.size}`);
  headers.set('content-length', String(end - start + 1));
  return new Response(blob.slice(start, end + 1), { status: 206, headers });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== home.origin ||
      !url.pathname.startsWith(home.pathname)) return;
  const path = url.pathname.slice(home.pathname.length);
  const id = /^games\/([^/]+)(?:\/|$)/.exec(path)?.[1];
  if (id && Object.hasOwn(packs, id)) {
    const fallback = new URL(home);
    fallback.searchParams.set('game', id);
    // When the game isn't installed yet, the worker redirects before its gate runs.
    const code = id === 'knopik-go' && url.searchParams.get('coop');
    if (code && /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(code)) fallback.searchParams.set('coop', code);
    event.respondWith((async () => {
      // A new navigation waits for any atomic replacement. Existing game
      // resources continue to come from the complete installed version.
      if (request.mode === 'navigate' && jobs.has(id)) {
        try { await jobs.get(id).promise; } catch { /* use the old release */ }
      }
      const pack = await pinnedPack(id, event.clientId) || await availablePack(id, false);
      if (request.mode === 'navigate' && await needsAuraUpgrade(id,pack)) return Response.redirect(fallback.href,302);
      if (pack) {
        const cache = await caches.open(pack.name);
        if (await cache.match(marker)) {
          let cached = await cache.match(urlFor(path.endsWith('/') ? path + 'index.html' : path));
          if (!cached && !path.endsWith('/') && request.mode === 'navigate') {
            cached = await cache.match(urlFor(path + '/index.html'));
            if (cached) {
              url.pathname += '/';
              return Response.redirect(url.href, 302);
            }
          }
          if (cached) {
            if (request.mode === 'navigate') await pinPack(id, event.resultingClientId, pack);
            return rangeResponse(request, cached);
          }
        }
      }
      return request.mode === 'navigate' ? Response.redirect(fallback.href, 302) :
        new Response('Game resource missing from installation', { status: 404 });
    })());
  } else {
    const file = path || 'index.html';
    if (shell.includes(file) || file === catalogPath) {
      const name = file === catalogPath ? catalogCache : shellCache;
      event.respondWith((async () =>
        await (await caches.open(name)).match(urlFor(file)) ?? fetch(request))());
    } else if (optionalPaths.has(file) && !request.headers.has('range') &&
        (!url.search || (file === 'frog-orb.html' && ['?mode=icon', '?mode=wallet', '?mode=wallet&motion=off'].includes(url.search)))) {
      event.respondWith(fetchOptional(request, urlFor(file) + url.search));
    }
  }
});
