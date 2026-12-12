'use strict';

((root) => {
  const GAME_TABLE = 'blue_one_achievements';
  const prefix = 'blue:one:cloud:v1:';
  const validId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const time = (value) => {
    const n = typeof value === 'string' ? Date.parse(value) : value;
    return Number.isSafeInteger(n) && n >= 946684800000 && n < 4102444800000 ? n : null;
  };
  const id = (game, award) => game + '/' + award;
  const known = (one, game, award) => Object.hasOwn(one.games, game) && one.games[game].awards.some(x => x.id === award);
  function get(storage, key) { try { return storage.getItem(key); } catch { return null; } }
  function set(storage, key, value) { try { storage.setItem(key, value); } catch { /* Local fallback is optional. */ } }
  function rows(storage, account, one) {
    const result = {};
    for (const [game, entry] of Object.entries(one.games)) for (const award of entry.awards) {
      const identifier = id(game, award.id), stored = get(storage, prefix + account + ':synced:' + identifier);
      if (stored !== null) result[identifier] = stored ? time(Number(stored)) : null;
    }
    return result;
  }
  function create({account, storage, client, one = root.BlueOne, game = null, isCurrent = () => true}) {
    if (!one || !validId.test(account ?? '') || !storage || (game && !Object.hasOwn(one.games, game))) return null;
    let pending = null, timer = null, rerun = false, stopped = false;
    const queue = new Map(), confirmed = new Map(Object.entries(rows(storage, account, one)));
    const online = () => root.navigator?.onLine !== false;
    const current = () => !stopped && isCurrent();
    const acceptedKey = key => prefix + account + ':synced:' + key;
    const queueKey = key => prefix + account + ':pending:' + key;
    const supportedGames = game ? [game] : Object.keys(one.games);
    function accept(key, stamp) {
      confirmed.set(key, stamp);
      queue.delete(key);
      set(storage, acceptedKey(key), stamp ?? '');
      try { storage.removeItem(queueKey(key)); } catch {}
    }
    function collect(gameId, snapshot) {
      const scoped = one.accountStorage(storage, account, gameId);
      for (const a of one.earned(gameId, scoped, snapshot)) {
        const key = id(gameId, a.id);
        const accepted = get(storage, acceptedKey(key));
        if (accepted !== null && !confirmed.has(key)) accept(key, accepted ? time(Number(accepted)) : null);
        const durable = get(storage, queueKey(key));
        if (confirmed.has(key) || (!a.earned && durable === null && !queue.has(key))) continue;
        const stamp = time(a.at) ?? (durable ? time(Number(durable)) : null) ?? queue.get(key) ?? null;
        queue.set(key, stamp);
        set(storage, queueKey(key), stamp ?? '');
      }
    }
    function snapshot() {
      const out = Object.fromEntries(confirmed);
      for (const [key, value] of queue) if (!Object.hasOwn(out, key)) out[key] = value;
      return out;
    }
    async function flush({pull = false} = {}) {
      if (!current()) return {ok:false, records:snapshot()};
      for (const id of supportedGames) collect(id);
      if (!online() || typeof client?.from !== 'function') return {ok:false, records:snapshot()};
      if (pending) {
        const result = await pending;
        if (pull && current()) return flush({pull:true});
        return result;
      }
      pending = (async () => {
        let ok = true;
        try {
          if (pull) {
            const read = await client.from(GAME_TABLE).select('game_id,achievement_id,earned_at').eq('user_id', account);
            if (read.error) throw read.error;
            if (!current()) return {ok:false, records:snapshot()};
            for (const row of read.data ?? []) {
              if (known(one, row.game_id, row.achievement_id)) accept(id(row.game_id, row.achievement_id), time(row.earned_at));
            }
          }
          if (queue.size && current()) {
            const batch = [...queue];
            const payload = batch.map(([key, stamp]) => {
              const [game_id, achievement_id] = key.split('/');
              return {user_id:account, game_id, achievement_id, earned_at:stamp ? new Date(stamp).toISOString() : null};
            });
            const write = await client.from(GAME_TABLE).upsert(payload, {
              onConflict: 'user_id,game_id,achievement_id', ignoreDuplicates:true,
            });
            if (write.error) throw write.error;
            if (current()) for (const [key, stamp] of batch) accept(key, stamp);
          }
        } catch { ok = false; /* Durable pending entries are retried on next foreground/connection. */ }
        return {ok:ok && current(), records:snapshot()};
      })();
      try { return await pending; }
      finally {
        pending = null;
        if (rerun && current()) { rerun = false; schedule(); }
      }
    }
    function schedule(snapshot) {
      if (!current()) return;
      if (game && snapshot) collect(game, snapshot);
      if (pending) { rerun = true; return; }
      if (timer === null) timer = setTimeout(() => { timer = null; void flush(); }, 500);
    }
    function stop() { stopped = true; clearTimeout(timer); timer = null; }
    return {snapshot, flush, schedule, stop};
  }
  const api = Object.freeze({create, rows, prefix});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BlueOneCloud = api;
})(globalThis);
