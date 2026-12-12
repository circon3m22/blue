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
    'knopik-tap': Object.freeze({
      name: 'Knopik Tap',
      awards: Object.freeze([
        { id:'thousand-taps', title:'Не сбавляя темп', description:'Сделать 1 000 тапов', path:'totalTaps', min:1000 },
        { id:'streak-25', title:'На одном дыхании', description:'Набрать серию из 25 тапов', path:'bestStreak', min:25 },
        { id:'level-10', title:'Десятый уровень', description:'Достичь 10-го уровня', path:'level', min:10 },
        { id:'upgrade-3', title:'Кнопик с характером', description:'Улучшить кепку или ирокез до 3-го уровня', paths:['hatLevel', 'mohawkLevel'], min:3 },
      ].map(Object.freeze)),
    }),
    'knopik-go': Object.freeze({
      name: 'Knopik GO',
      awards: Object.freeze([
        { id:'thousand-taps', title:'Знакомый Кнопик', description:'Сделать 1 000 тапов в Knopik GO', path:'totalTaps', min:1000 },
        { id:'first-dungeon', title:'Аварийная насосная', description:'Пройти первый уровень кампании', path:'storyCompletedLevel', min:1 },
        { id:'runner-1000', title:'Первый километр', description:'Пробежать 1 000 метров за один забег', path:'runnerBest', min:1000 },
        { id:'abyss-5', title:'Глубже в Бездну', description:'Пройти пятый этаж Бездны', path:'endless.bestFloor', min:5 },
      ].map(Object.freeze)),
    }),
    ottisk: Object.freeze({
      name: 'Оттиск',
      awards: Object.freeze([
        { id:'first-chapter', title:'Первая капля', description:'Пройти любую главу', chapters:[1,2,3,7,9,10,11,12,13,15,16], any:true },
        { id:'first-act', title:'Внутри станка', description:'Пройти три главы первого акта', chapters:[1,2,3] },
        { id:'second-act', title:'Живой след', description:'Пройти четыре главы второго акта', chapters:[7,9,10,11] },
        { id:'all-chapters', title:'За краем листа', description:'Пройти все одиннадцать глав', chapters:[1,2,3,7,9,10,11,12,13,15,16] },
      ].map(Object.freeze)),
    }),
  });
  const baseKey = 'irbis.base.level.v1.';
  const awardKey = id => 'blue.one.award.v1.' + id;
  function accountStorage(storage, account, game) {
    if (typeof account !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(account) || !Object.hasOwn(games, game)) return null;
    const prefix = 'blue:save:' + account + ':' + game + ':';
    return { getItem(key) {
      if ((game === 'knopik-tap' || game === 'knopik-go') && key === 'save') return storage.getItem(game + ':save:' + account);
      if ((game === 'knopik-tap' || game === 'knopik-go') && key === 'pending') return storage.getItem(game + ':save:pending:' + account);
      return storage.getItem(prefix + key);
    } };
  }
  function earned(game, storage, snapshot) {
    if (!Object.hasOwn(games, game) || !storage) return [];
    function read(key) { try { return storage.getItem(key); } catch { return null; } }
    function record(key) {
      try { return JSON.parse(read(key)); } catch { return null; }
    }
    const test = (award, hit) => ({...award, at:null, earned:Boolean(hit)});
    if (game === 'knopik-tap' || game === 'knopik-go') {
      const currentVersion = game === 'knopik-tap' ? 15 : 38;
      const isSave = value => value && typeof value === 'object' && Number.isInteger(value.version) && value.version > 0 && value.version <= currentVersion;
      const saves = snapshot ? [snapshot] : [record('save'), record('pending')?.save];
      const at = (data, path) => path.split('.').reduce((value, field) => value?.[field], data);
      return games[game].awards.map(award => test(award, saves.filter(isSave).some(save =>
        (award.paths ?? [award.path]).some(path => {
          const value = at(save, path);
          return Number.isSafeInteger(value) && value >= award.min;
        })
      )));
    }
    if (game === 'ottisk') {
      const complete = ['ottisk-campaign-v2','ottisk-campaign-v3'].flatMap(key => {
        const list = record(key)?.completed;
        return Array.isArray(list) ? list : [];
      });
      const proved = new Set(complete);
      return games[game].awards.map(award => test(award, award.any ?
        award.chapters.some(n => proved.has(n)) : award.chapters.every(n => proved.has(n))));
    }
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
