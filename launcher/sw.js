'use strict';

importScripts('blue-manifest.js');

const { shell, shellVersion, packs } = self.BLUE_MANIFEST;
const home = new URL(self.registration.scope);
const scopeKey = `blue:${home.pathname}:`;
const shellCache = `${scopeKey}shell:${shellVersion}`;
const urlFor = path => new URL(path, home).href;
const marker = urlFor('blue-install-complete');
const packPrefix = id => `${scopeKey}game:${id}:`;
const packName = id => packPrefix(id) + packs[id].release;
const jobs = new Map();

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellCache);
    await cache.addAll(shell.map(path => new Request(urlFor(path), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(scopeKey + 'shell:') && name !== shellCache) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

async function installed(id) {
  const name = packName(id);
  if (!await caches.has(name)) return false;
  const cache = await caches.open(name);
  return Boolean(await cache.match(marker)) && (await cache.keys()).length === packs[id].entries.length + 1;
}

async function download(id, notify) {
  if (await installed(id)) return;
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
        const response = await fetch(url, { cache: 'reload' });
        if (!response.ok) {
          throw new Error(`Не удалось скачать ${decodeURIComponent(path.split('/').at(-1))} (HTTP ${response.status}).`);
        }
        const buffer = await response.clone().arrayBuffer();
        const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)),
          byte => byte.toString(16).padStart(2, '0')).join('');
        if (buffer.byteLength !== size || actual !== hash) throw new Error('Вышла новая сборка. Обновите лаунчер и повторите установку.');
        await cache.put(url, response);
        bytes += size;
        notify({ type: 'progress', bytes });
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
  await cache.put(marker, new Response('ready'));
  for (const key of await caches.keys()) {
    if (key.startsWith(packPrefix(id)) && key !== name) await caches.delete(key);
  }
}

self.addEventListener('message', event => {
  const { action, id, release } = event.data ?? {};
  const port = event.ports[0];
  if (!port || !Object.hasOwn(packs, id) || !event.source?.url) return;
  const source = new URL(event.source.url);
  if (source.origin !== home.origin ||
      ![home.pathname, home.pathname + 'index.html'].includes(source.pathname)) return;
  const reply = data => port.postMessage(data);
  event.waitUntil((async () => {
    if (release !== packs[id].release) {
      reply({ type: 'error', message: 'Обновите страницу лаунчера.' });
      return;
    }
    try {
      if (action === 'status') {
        reply({ type: 'status', installed: await installed(id) });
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
          reply({ type: 'status', installed: true });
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
    event.respondWith((async () => {
      const name = packName(id);
      if (await caches.has(name)) {
        const cache = await caches.open(name);
        if (await cache.match(marker)) {
          let cached = await cache.match(urlFor(path.endsWith('/') ? path + 'index.html' : path));
          if (!cached && !path.endsWith('/') && request.mode === 'navigate') {
            cached = await cache.match(urlFor(path + '/index.html'));
            if (cached) {
              url.pathname += '/';
              return Response.redirect(url.href, 302);
            }
          }
          if (cached) return rangeResponse(request, cached);
        }
      }
      return request.mode === 'navigate' ? Response.redirect(fallback.href, 302) :
        new Response('Game resource missing from installation', { status: 404 });
    })());
  } else {
    const file = path || 'index.html';
    if (shell.includes(file)) event.respondWith((async () =>
      await (await caches.open(shellCache)).match(urlFor(file)) ?? fetch(request))());
  }
});
