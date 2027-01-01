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
const stageMarker = urlFor('blue-install-stage');
const packPrefix = id => `${scopeKey}game:${id}:`;
const packName = id => packPrefix(id) + packs[id].release;
// Objects are immutable by (game, path, SHA256). A release marker owns only
// references, so unchanged payloads are not copied on every update.
// Rollback must keep the referenced-pack reader: changing this writer switch
// back to false preserves installed v2 packages, pins and recovery. The legacy
// writer can serve future updates without teaching an old worker about v2.
const WRITE_REFERENCED_PACKS = true;
const assetCache = id => scopeKey + 'assets:' + id;
const assetKey = (id,path,hash) => urlFor('blue-asset/' + id + '/' + hash + '/' + path.slice(('games/' + id + '/').length));
const releasePattern = /^[A-Za-z0-9._-]{1,128}$/;
const recordMemo = new Map();
const storageLocks = new Map();
function withStorageLock(id, task) {
  const prior = storageLocks.get(id) ?? Promise.resolve();
  const next = prior.catch(() => {}).then(task);
  const tail = next.catch(() => {});
  storageLocks.set(id, tail);
  return next.finally(() => { if (storageLocks.get(id) === tail) storageLocks.delete(id); });
}
function pathInGame(id,path) {
  if(typeof path !== 'string'||!path.startsWith('games/' + id + '/')||path.split('/').some(part=>part==='.'||part==='..'))return false;
  const u=new URL(path,home);
  return u.origin===home.origin&&u.pathname.startsWith(home.pathname+'games/'+id+'/')&&!u.search&&!u.hash;
}
function refFor(id, entry) {
  const [path,,hash,legacy] = entry;
  return legacy===null ? { name:assetCache(id), key:assetKey(id,path,hash) } :
    { name:packPrefix(id)+legacy,key:urlFor(path) };
}

const jobs = new Map();
const removals = new Set();
const sessionCache = scopeKey + 'game-sessions';
const sessionMemo = new Map();
const sessionKey = (id, clientId) => urlFor('blue-session/' + id + '/' + encodeURIComponent(clientId));
const navigationReservations = new Map();
const navigationGraceMs = 10000;
function reserveNavigation(name) {
  navigationReservations.set(name, (navigationReservations.get(name) ?? 0) + 1);
  return () => {
    const count = navigationReservations.get(name);
    if (count > 1) navigationReservations.set(name, count - 1);
    else navigationReservations.delete(name);
  };
}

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

async function pinPack(id, clientId, pack, opening = false) {
  if (!clientId || !pack) return;
  const key = sessionKey(id, clientId);
  // Keep the existing plain-text marker format for existing tabs and rollback.
  const headers = opening ? { 'x-blue-navigation-until': String(Date.now() + navigationGraceMs) } : {};
  await (await caches.open(sessionCache)).put(key, new Response(pack.release, { headers }));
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

async function parsePackRecord(id, pack, proof, fresh=false) {
  if(!proof){recordMemo.delete(pack.name);return null;}
  if(!fresh&&recordMemo.has(pack.name))return recordMemo.get(pack.name);
  let result=null;
  try {
    const body=await proof.text();
    // Plain markers predate manifests. A truncated/malformed JSON record is
    // different: never reinterpret it as permission for a path-based pack.
    if(/^[\s]*[\[{]/.test(body))result={schema:0};
    const record=JSON.parse(body);
    if(record&&typeof record==='object')result={schema:0};
    const prefix = 'games/' + id + '/';
    if(record.release===pack.release&&Array.isArray(record.paths)&&
       record.paths.includes(prefix+'index.html')&&new Set(record.paths).size===record.paths.length&&
       record.paths.every(path=>pathInGame(id,path))&&new Set(record.paths.map(urlFor)).size===record.paths.length){
      if(record.schema===2){
        if(Array.isArray(record.entries)&&record.entries.length===record.paths.length&&record.entries.every((e,i)=>
          Array.isArray(e)&&e.length===4&&e[0]===record.paths[i]&&Number.isSafeInteger(e[1])&&e[1]>=0&&
          typeof e[2]==='string'&&/^[a-f0-9]{64}$/.test(e[2])&&
          (e[3]===null||typeof e[3]==='string'&&releasePattern.test(e[3])))){
          result={schema:2,paths:record.paths,entries:record.entries,byPath:new Map(record.entries.map(e=>[urlFor(e[0]),e])),auraProtocol:record.auraProtocol??0};
        }
      } else if(record.schema===undefined) {
        result={schema:1,paths:record.paths,auraProtocol:record.auraProtocol??0};
      }
    }
  } catch { /* Legacy current releases may use a plain marker. */ }
  recordMemo.set(pack.name,result);
  return result;
}
async function refResponse(ref, opened) {
  if(!ref||!await caches.has(ref.name))return undefined;
  let cache=opened?.get(ref.name);
  if(!cache){cache=await caches.open(ref.name);opened?.set(ref.name,cache);}
  return cache.match(ref.key);
}
async function packComplete(id,pack,cache,proof,expected=null) {
  if(!proof)return false;
  const record=await parsePackRecord(id,pack,proof,true);
  if(record?.schema===0)return false;
  if(record?.schema===2){
    // For the current catalog do not allow an incomplete or mismatched index
    // to masquerade as the verified release. Older indexes were hash-verified
    // before publication and remain immutable while pinned.
    if(expected&&(record.entries.length!==expected.length||record.entries.some((e,i)=>
       e[0]!==expected[i][0]||e[1]!==expected[i][1]||e[2]!==expected[i][2])))return false;
    const groups=new Map();
    for(const entry of record.entries){const ref=refFor(id,entry);const keys=groups.get(ref.name)??[];keys.push(ref.key);groups.set(ref.name,keys);}
    for(const [name,keys] of groups){
      if(!await caches.has(name))return false;
      const actual=new Set((await (await caches.open(name)).keys()).map(k=>typeof k==='string'?k:k.url));
      if(keys.some(key=>!actual.has(key)))return false;
    }
    return true;
  }
  return expected ? hasPackEntries(cache,expected.map(([path])=>path)) :
    Boolean(record&&await hasPackEntries(cache,record.paths));
}
async function installed(id, verify = true) {
  const name = packName(id),release=packs[id].release;
  if (!await caches.has(name)) return false;
  const cache = await caches.open(name),proof=await cache.match(marker);
  if (!proof) return false;
  return !verify||packComplete(id,{name,release},cache,proof,packs[id].entries);
}
async function previousStillComplete(id, pack) {
  if (!await caches.has(pack.name)) return false;
  const cache = await caches.open(pack.name), proof = await cache.match(marker);
  return packComplete(id,pack,cache,proof);
}
async function responseFor(id,pack,cache,path) {
  const record=await parsePackRecord(id,pack,await cache.match(marker));
  if(record?.schema===0)return undefined;
  if(record?.schema!==2)return cache.match(urlFor(path));
  const entry=record.byPath.get(urlFor(path));
  return entry ? refResponse(refFor(id,entry)) : undefined;
}

// A verified old release remains playable until its replacement is complete.
async function availablePack(id, verify = true, state = {}) {
  const name = packName(id), release = packs[id].release;
  const names = await caches.keys();
  if (names.includes(name)) {
    const cache = await caches.open(name), proof = await cache.match(marker);
    if (proof) {
      if (!verify || await packComplete(id,{name,release},cache,proof,packs[id].entries)) return { name, release };
      state.damaged = true;
    } else if (verify && (await cache.keys()).length) state.partial = true;
  }
  for (const oldName of names.reverse()) {
    if (!oldName.startsWith(packPrefix(id)) || oldName === name) continue;
    const cache = await caches.open(oldName), proof = await cache.match(marker);
    if (!proof) {
      if (verify && (await cache.keys()).length) {
        state.hasOldPartial = true;
        state.reusableName ??= oldName;
      }
      continue;
    }
    const oldRelease = oldName.slice(packPrefix(id).length);
    // Previous releases are checked even on navigation. Pinned resources use
    // pinnedPack instead and do not rescan the cache on each request.
    if (await packComplete(id,{name:oldName,release:oldRelease},cache,proof)) return { name: oldName, release: oldRelease };
    state.damaged = true;
    state.reusableName ??= oldName;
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
// Service workers do not receive a tab-close event. A later launcher status
// check reaps the old version once no game tab or in-flight navigation uses it.
async function reapPreviousPacks(id) {
  return withStorageLock(id,async()=>{
    if(jobs.has(id)||removals.has(id)||
       self.serviceWorker?.state&&self.serviceWorker.state!=='activated')return;
    const current=packName(id);
    const oldNames=(await caches.keys()).filter(key=>key.startsWith(packPrefix(id))&&key!==current);
    const clients=new Set((await gameClients(id)).map(client=>client.id));
    const records=await caches.open(sessionCache),keyPrefix=sessionKey(id,'');
    const keep=new Set([current]),stale=[],pinnedClients=new Set();
    for(const request of await records.keys()){
      const key=typeof request==='string'?request:request.url;
      if(!key.startsWith(keyPrefix))continue;
      const clientId=decodeURIComponent(key.slice(keyPrefix.length)),record=await records.match(key);
      if(!record)continue;
      if(clients.has(clientId)||Number(record.headers.get('x-blue-navigation-until'))>Date.now()||
        await self.clients.get?.(clientId)){
        keep.add(packPrefix(id)+await record.text());pinnedClients.add(clientId);
      }else stale.push(key);
    }
    // Never collect during unresolved navigation or from a client whose pin
    // is not yet known. This is intentionally conservative.
    if([...clients].some(c=>!pinnedClients.has(c))||[...navigationReservations.keys()].some(n=>n.startsWith(packPrefix(id))))return;
    const refs=new Map();
    const protect=ref=>{const keys=refs.get(ref.name)??new Set();keys.add(ref.key);refs.set(ref.name,keys);};
    for(const name of keep){
      if(!await caches.has(name))return;
      const cache=await caches.open(name),proof=await cache.match(marker);
      const record=await parsePackRecord(id,{name,release:name.slice(packPrefix(id).length)},proof,true);
      if(record?.schema===2)for(const e of record.entries)protect(refFor(id,e));
      // A retained legacy release stays whole. If its marker is missing or
      // malformed, do not infer that any shared object is safe to collect.
      else if(record?.schema!==1)return;
    }
    const blocked=()=>jobs.has(id)||removals.has(id)||[...navigationReservations.keys()].some(n=>n.startsWith(packPrefix(id)));
    for(const name of oldNames){
      if(blocked())return;
      if(keep.has(name))continue;
      const keys=refs.get(name)??new Set();
      // Old path-addressed packages may back new releases. Retire only their
      // install marker and unreferenced responses; the new index owns the
      // still-live bytes. Never copy them merely to rename their cache.
      // Delete unreachable records before dropping even an entire cache:
      // persistent CacheStorage can defer quota reclamation for a deleted
      // cache until its old handles are released or the browser restarts.
      const backing=await caches.open(name);
      await backing.delete(marker);await backing.delete(stageMarker);recordMemo.delete(name);
      for(const request of await backing.keys()){
        if(blocked())return;
        const key=typeof request==='string'?request:request.url;
        if(!keys.has(key))await backing.delete(key);
      }
      if(!keys.size&&!blocked())await caches.delete(name);
    }
    const name=assetCache(id);
    if(await caches.has(name)){
      const cache=await caches.open(name),keys=refs.get(name)??new Set();
      for(const request of await cache.keys()){
        if(blocked())return;
        const key=typeof request==='string'?request:request.url;
        if(!keys.has(key))await cache.delete(key);
      }
    }
    for(const key of stale){
      if(blocked())return;
      const record=await records.match(key);
      if(record&&Number(record.headers.get('x-blue-navigation-until'))>Date.now())continue;
      await records.delete(key);sessionMemo.delete(key);
    }
  });
}
async function status(id) {
  const state = {};
  const pack = await availablePack(id, true, state);
  if (pack?.release === packs[id].release) {
    // Housekeeping failures must not mark verified current files unavailable.
    try { await reapPreviousPacks(id); } catch { /* retry on the next status */ }
  }
  return { type: 'status', installed: Boolean(pack), release: pack?.release ?? null,
    updateAvailable: Boolean(pack && pack.release !== packs[id].release),
    auraUpgradeRequired: await needsAuraUpgrade(id,pack),
    damaged: !pack && Boolean(state.damaged),
    partial: Boolean(state.partial || (!pack && state.hasOldPartial)),
    removable: Boolean(pack || state.damaged || state.partial || state.hasOldPartial) };
}

// The in-game view must describe the exact release serving this tab.
async function offlineStatus(id, clientId) {
  const pinned = await pinnedRelease(id, clientId);
  const pack = pinned ? { name: packPrefix(id) + pinned, release: pinned } : await availablePack(id);
  if (!pack || !await caches.has(pack.name)) return { type: 'offline-status', ready: false };
  const cache = await caches.open(pack.name), proof = await cache.match(marker);
  if (!proof) return { type: 'offline-status', ready: false };
  return { type:'offline-status',ready:await packComplete(id,pack,cache,proof,pack.release===packs[id].release?packs[id].entries:null) };
}

async function matches(response, size, hash) {
  if (!response?.ok) return false;
  const buffer = await response.clone().arrayBuffer();
  if (buffer.byteLength !== size) return false;
  const actual = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buffer)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  return actual === hash;
}

async function verifyPack(id, entries, notify) {
  let checked = 0;
  let next = 0;
  notify({ type: 'progress', bytes: 0, phase: 'verify' });
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < entries.length) {
      const entry=entries[next++], [path,size,hash]=entry;
      if (!await matches(await refResponse(refFor(id,entry)), size, hash)) {
        throw new Error('Проверка файлов не пройдена: ' + decodeURIComponent(path.split('/').at(-1)));
      }
      checked += size;
      notify({ type: 'progress', bytes: checked, phase: 'verify' });
    }
  }));
}

async function download(id, notify, job) {
  // A queued storage transaction must not delay an ordinary launch of the
  // complete previous release. Recheck it under the mutation lock.
  const navigationPrevious=await availablePack(id);
  job.setPrevious(navigationPrevious);
  return withStorageLock(id,async()=>{
    if (await installed(id)) return;
    const state = {};
    const previous = await availablePack(id, true, state);
    if (previous) await preserveSessions(id, previous);
    const previousName=previous?.name??state.reusableName;
    const previousCache=previousName?await caches.open(previousName):null;
    const previousRelease=previousName?.slice(packPrefix(id).length);
    const previousRecord=previousCache?await parsePackRecord(id,{name:previousName,release:previousRelease},await previousCache.match(marker),true):null;
    const name=packName(id), release=packs[id].release, cache=await caches.open(name);
    // If repair begins from a damaged v2 marker, retain its verified
    // descriptors in the staging record before retiring that marker. A crash
    // during repair can still reuse every intact referenced object.
    const currentPack={name,release};
    const proof=await cache.match(marker),staged=await cache.match(stageMarker);
    const currentRecord=await parsePackRecord(id,currentPack,proof??staged,true);
    const stage=currentRecord?.schema===2?JSON.stringify({schema:2,release,paths:currentRecord.paths,entries:currentRecord.entries,auraProtocol:currentRecord.auraProtocol}):release;
    try{await cache.put(stageMarker,new Response(stage));}
    catch(failure){if(failure.name==='QuotaExceededError')throw new Error('В браузере не хватает места для игры.');throw failure;}
    await cache.delete(marker);recordMemo.delete(name);
    // A stage is never a complete release, even if every object downloaded.
    const entries=packs[id].entries,refs=new Array(entries.length),objects=await caches.open(assetCache(id));
    const opened=new Map([[name,cache],[assetCache(id),objects]]);
    if(previousCache&&previousName)opened.set(previousName,previousCache);
    let next=0,bytes=0,error;
    await Promise.all(Array.from({length:3},async()=>{
      while(!error&&next<entries.length){
        const index=next++, [path,size,hash]=entries[index];
        try{
          const object=[path,size,hash,null], local=[path,size,hash,release];
          const key=assetKey(id,path,hash);
          const prior=previousRecord?.schema===2?previousRecord.byPath.get(urlFor(path)):
            previousCache?[path,size,hash,previousRelease]:undefined;
          const repair=currentRecord?.schema===2?currentRecord.byPath.get(urlFor(path)):undefined;
          // Prefer existing path bytes for the rollback writer, and immutable
          // objects for the referenced writer. Every reused response must
          // pass its original size/hash check, independent of stored metadata.
          let chosen,response;
          for(const candidate of WRITE_REFERENCED_PACKS?[object,local,repair,prior]:[local,object,repair,prior]){
            if(!candidate||candidate[1]!==size||candidate[2]!==hash)continue;
            const cached=await refResponse(refFor(id,candidate),opened);
            if(await matches(cached,size,hash)){chosen=candidate;response=cached;break;}
          }
          if(!chosen){
            response=await fetch(urlFor(path),{cache:'no-store'});
            if(!response.ok)throw new Error(`Не удалось скачать ${decodeURIComponent(path.split('/').at(-1))} (HTTP ${response.status}).`);
            if(!await matches(response,size,hash))throw new Error('Вышла новая сборка. Повторите обновление позже.');
          }
          if(WRITE_REFERENCED_PACKS){
            if(chosen)refs[index]=chosen;
            else{await objects.put(key,response);refs[index]=object;}
          }else{
            // A reader-aware fallback writes the old self-contained layout.
            // It does not rewrite a healthy v2 release or delete old pins.
            if(chosen!==local&&!(chosen?.[3]===release))await cache.put(urlFor(path),response);
            refs[index]=local;
          }
          bytes+=size;notify({type:'progress',bytes,phase:'download'});
        }catch(failure){error=failure;}
      }
    }));
    if(error){
      if(error.name==='QuotaExceededError')throw new Error('В браузере не хватает места для игры.');
      throw error;
    }
    try{
      // This is a separate readback of all actual referenced bytes. Keep the
      // old integrity check, including reused objects, before atomic commit.
      await verifyPack(id,refs,notify);
      if(previous)await preserveSessions(id,previous);
      await cache.put(marker,new Response(JSON.stringify({
        ...(WRITE_REFERENCED_PACKS?{schema:2,entries:refs}:{}),
        release,paths:entries.map(([path])=>path),auraProtocol:packs[id].auraProtocol??0,
      })));
      recordMemo.delete(name);
      if(!await installed(id))throw new Error('Не все файлы игры сохранены.');
      // The verified completion marker is already committed. Failure to
      // remove expendable staging metadata must not undo a valid package.
      try{await cache.delete(stageMarker);}catch{/* housekeeping can retry */}
    }catch(failure){
      await cache.delete(marker);recordMemo.delete(name);
      if(failure.name==='QuotaExceededError')throw new Error('В браузере не хватает места для игры.');
      throw failure;
    }
    // A later status pass collects only unreferenced data after the job and
    // the navigation pin have settled. No early destructive cache deletion.
  });
}
async function removeGame(id) {
  if (jobs.has(id) || removals.has(id)) throw new Error('Дождитесь окончания операции с игрой.');
  removals.add(id);
  try {
    if ((await gameClients(id)).length || [...navigationReservations.keys()].some(n=>n.startsWith(packPrefix(id)))) throw new Error('Закройте игру в других вкладках и повторите.');
    await withStorageLock(id,async()=>{
      for(const name of await caches.keys()){
        if(name.startsWith(packPrefix(id))||name===assetCache(id)){
          const cache=await caches.open(name);
          // Retire completion before deleting data. Explicit uninstall
          // owns only this game's caches and releases their quota promptly.
          await cache.delete(marker);await cache.delete(stageMarker);
          for(const key of await cache.keys())await cache.delete(key);
          await caches.delete(name);recordMemo.delete(name);
        }
      }
    });
    return await status(id);
  } finally { removals.delete(id); }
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
      } else if (action === 'remove') {
        reply(await removeGame(id));
      } else if (action === 'install') {
        if (removals.has(id)) throw new Error('Дождитесь удаления игры.');
        let job = jobs.get(id);
        if (!job) {
          let setPrevious;
          const previous = new Promise(resolve => { setPrevious = resolve; });
          job = { previous, setPrevious, retainDuringNavigation: new Set(), listeners: new Set() };
          const current = job;
          current.promise = download(id, data => current.listeners.forEach(listener => listener(data)), current)
            .finally(() => { setPrevious(null); jobs.delete(id); });
          jobs.set(id, current);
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
    // Protect the selection/check itself, before asynchronous pack lookup.
    const releaseReservation=request.mode==='navigate'?reserveNavigation(packPrefix(id)+'@navigation'):null;
    event.respondWith((async () => {
      const job = request.mode === 'navigate' ? jobs.get(id) : null;
      let previous = null;
      if (job) {
        const pack = await job.previous;
        if (pack) {
          // Reserve before awaiting storage: the client is not yet visible to
          // clients.matchAll(), and the update may commit during navigation.
          job.retainDuringNavigation.add(pack.name);
        }
        if (pack && !await needsAuraUpgrade(id, pack) && await previousStillComplete(id, pack)) {
          previous = pack;
        } else {
          // Do not allow first installs, damaged or mandatory old packages
          // to bypass their normal complete/compatibility checks.
          try { await job.promise; } catch { /* normal fallback/repair below */ }
        }
      }
      if (request.mode === 'navigate' && removals.has(id)) return Response.redirect(fallback.href,302);
      const state = {};
      // Fresh navigations check all current files. Subresources from the
      // already-pinned release keep the fast path.
      let pinned = await pinnedPack(id, event.clientId);
      if (pinned && request.mode === 'navigate' && !(await offlineStatus(id, event.clientId)).ready) {
        state.damaged = true;
        pinned = null;
      }
      const pack = pinned || previous || await availablePack(id, request.mode === 'navigate', state);
      if (request.mode === 'navigate' && await needsAuraUpgrade(id,pack)) return Response.redirect(fallback.href,302);
      if (pack) {
        const cache = await caches.open(pack.name);
        if (await cache.match(marker)) {
          let cached = await responseFor(id,pack,cache,path.endsWith('/') ? path+'index.html' : path);
          if (!cached && !path.endsWith('/') && request.mode === 'navigate') {
            cached = await responseFor(id,pack,cache,path+'/index.html');
            if (cached) {
              url.pathname += '/';
              return Response.redirect(url.href, 302);
            }
          }
          if (cached) {
            if (request.mode === 'navigate') {
              await pinPack(id, event.resultingClientId, pack, pack.release !== packs[id].release);
            }
            return rangeResponse(request, cached);
          }
        }
      }
      if (request.mode === 'navigate' && (state.damaged || pack)) fallback.searchParams.set('repair','1');
      return request.mode === 'navigate' ? Response.redirect(fallback.href, 302) :
        new Response('Game resource missing from installation', { status: 404 });
    })().finally(() => releaseReservation?.()));
  } else {
    const file = !path || path.endsWith('/') ? path + 'index.html' : path;
    if (file === 'go2-access.js') {
      // A pinned resource pack must not pin the release decision. The direct
      // entry explicitly requests a fresh policy and never gets a stale grant.
      // The offline launcher may still display its own prior library UI.
      event.respondWith((async () => {
        try { return await fetch(request, { cache: 'no-store' }); }
        catch (error) {
          if (url.searchParams.has('fresh')) throw error;
          const prior = await (await caches.open(shellCache)).match(urlFor(file));
          // Only a restrictive cached policy is safe to show offline. Never
          // restore a cached public-play grant after a release rollback.
          if (prior && /\bconst audience='(?:preview|preload)';/.test(await prior.clone().text())) return prior;
          return new Response('', { status: 503 });
        }
      })());
    } else if (shell.includes(file) || file === catalogPath) {
      const name = file === catalogPath ? catalogCache : shellCache;
      event.respondWith((async () =>
        await (await caches.open(name)).match(urlFor(file)) ?? fetch(request))());
    } else if (optionalPaths.has(file) && !request.headers.has('range') &&
        (!url.search || (file === 'frog-orb.html' && ['?mode=icon', '?mode=wallet', '?mode=wallet&motion=off'].includes(url.search)))) {
      event.respondWith(fetchOptional(request, urlFor(file) + url.search));
    }
  }
});
