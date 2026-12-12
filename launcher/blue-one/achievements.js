'use strict';

((root) => {
  const games = Object.freeze({
    'irbis-game': Object.freeze({
      name: 'Irbis Game',
      awards: Object.freeze([
        { id: 'base-1', title: 'Первый след', description: 'Пройти первый уровень в BASE', mode: 'BASE', level: 1 },
        { id: 'base-10', title: 'На высоте', description: 'Пройти 10 уровней в BASE', mode: 'BASE', level: 10 },
        { id: 'base-20', title: 'Выше облаков', description: 'Пройти 20 уровней в BASE', mode: 'BASE', level: 20 },
        { id: 'base-complete', title: 'Вершина Ирбиса', description: 'Пройти BASE до конца', mode: 'BASE', level: 25 },
        { id: 'lite-complete', title: 'Лёгкий след', description: 'Пройти все 25 уровней в LITE', mode: 'LITE' },
        { id: 'hard-complete', title: 'Ирбис без права на ошибку', description: 'Завершить забег в HARD', mode: 'HARD' },
      ].map(Object.freeze)),
    }),
    'blue-game': Object.freeze({
      name: 'Blue Game',
      awards: Object.freeze([
        { id: 'first-arena', title: 'Первый этаж', description: 'Пройти первую арену', through: 1 },
        { id: 'stealth-arenas', title: 'Тихий вход', description: 'Пройти первые три арены', through: 3 },
        { id: 'all-arenas', title: 'Последний этаж', description: 'Пройти все десять арен', through: 10 },
      ].map(Object.freeze)),
    }),
  });
  const baseKey = 'irbis.base.level.v1.';
  const awardKey = id => 'blue.one.award.v1.' + id;
  function accountStorage(storage, account, game) {
    if (typeof account !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(account) || !Object.hasOwn(games, game)) return null;
    const prefix = 'blue:save:' + account + ':' + game + ':';
    return { getItem: key => storage.getItem(prefix + key) };
  }
  function earned(game, storage) {
    if (!Object.hasOwn(games, game) || !storage) return [];
    function read(key) { try { return storage.getItem(key); } catch { return null; } }
    if (game === 'blue-game') {
      let times;
      try { times = JSON.parse(read('blue-game-progress')); } catch { /* Missing or corrupt save. */ }
      return games[game].awards.map(award => ({
        ...award, at: null,
        earned: Boolean(times && !Array.isArray(times) && Array.from({length:award.through}, (_, i) =>
          Object.hasOwn(times, i) && Number.isFinite(times[i]) && times[i] >= 0).every(Boolean)),
      }));
    }
    let base = 0;
    for (let level = 25; level >= 2; level--) {
      if (read(baseKey + level) === '1') { base = level - 1; break; }
    }
    if (read(baseKey + 'complete') === '1') base = 25;
    return games[game].awards.map(award => {
      const raw = read(awardKey(award.id));
      const timestamp = Number(raw);
      const at = Number.isSafeInteger(timestamp) && timestamp > 0 && timestamp <= 8640000000000000 ? timestamp : null;
      return { ...award, at, earned: Boolean(at || (award.level && base >= award.level)) };
    });
  }
  function unlock(game, storage, id, now = Date.now()) {
    if (game !== 'irbis-game' || !storage || !games[game].awards.some(award => award.id === id) ||
        !Number.isSafeInteger(now) || now < 1 || now > 8640000000000000) return false;
    try {
      if (storage.getItem(awardKey(id)) !== null) return false;
      storage.setItem(awardKey(id), String(now));
      return true;
    } catch { return false; }
  }
  const api = Object.freeze({ games, accountStorage, earned, unlock });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BlueOne = api;
})(globalThis);
