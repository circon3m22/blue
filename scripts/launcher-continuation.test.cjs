const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const html = readFileSync(require.resolve('../launcher/index.html'), 'utf8');
const source = html.slice(html.indexOf('function renderCont(){'), html.indexOf('function primaryDetailAction()'));

function fixture() {
  const store = new Map([['bluelauncher.lastGame.first', 'blue-game'], ['bluelauncher.lastGame.second', 'ottisk']]);
  const localStorage = { getItem: key => store.get(key) ?? null };
  const controls = new Map();
  const q = key => {
    if (!controls.has(key)) controls.set(key, {
      style: { setProperty() {} }, setAttribute() {}, querySelector: () => q('#caption'),
    });
    return controls.get(key);
  };
  const ctx = vm.createContext({ q, localStorage, G: [{ id: 'blue-game', n: 'Blue Game' }, { id: 'ottisk', n: 'Оттиск' }],
    user: { id: 'first' }, last: undefined, installed: new Set(['blue-game', 'ottisk']),
    hasAccess: () => true, setArtwork() {}, installing: new Map(), launching: new Map(),
    checkingFiles: new Set(), auraUpgradeRequired: new Set(),
  });
  vm.runInContext(source, ctx);
  const sync = () => vm.runInContext('syncLastGame()', ctx);
  const fire = (key, storageArea = localStorage) => {
    ctx.event = { key, storageArea };
    vm.runInContext('onLastGameStorage(event)', ctx);
  };
  return { ctx, store, sync, fire, visible: () => q('#cont').hidden === false, caption: () => q('#cName').textContent };
}

test('Continue follows the latest installed game from another launcher tab without reopening the shell', () => {
  const f = fixture();
  f.sync();
  assert.equal(f.caption(), 'Blue Game');
  f.store.set('bluelauncher.lastGame.first', 'ottisk');
  f.fire('bluelauncher.lastGame.first');
  assert.equal(f.caption(), 'Оттиск');
  assert.equal(f.visible(), true);
});

test('Continue ignores other profiles and session storage, and rechecks on foreground return', () => {
  const f = fixture();
  f.sync();
  f.store.set('bluelauncher.lastGame.first', 'ottisk');
  f.fire('bluelauncher.lastGame.second');
  f.fire('bluelauncher.lastGame.first', {});
  assert.equal(f.caption(), 'Blue Game');
  f.sync();
  assert.equal(f.caption(), 'Оттиск');
  f.store.clear();
  f.fire(null);
  assert.equal(f.visible(), false);
});
