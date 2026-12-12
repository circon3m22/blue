const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const home = 'https://example.test/blue/';
const go = 'knopik-go', other = 'blue-game', code = 'ABC234';
const share = home + '?game=knopik-go&coop=' + code;
const source = path => readFileSync(join(__dirname, path), 'utf8');
const gameGate = source('game-gate.js');
const launcherWorker = source('../launcher/sw.js');
const launcher = source('../launcher/index.html');

function fromGameGate(id, query) {
  let target;
  vm.runInNewContext(gameGate, {
    window:{},
    blueGameConfig: { id, launcher: '../../', authStorageKey: 'auth' },
    location: { href: home + 'games/' + id + '/' + query, replace: value => { target = value; } },
    localStorage: { getItem: () => null }, document: { documentElement: { style: {} } }, URL,
  });
  return target;
}

async function fromWorker(id, query, installed = false) {
  const events = new Map();
  const marker = home + 'blue-install-complete';
  const pack = game => ({release:'r',entries:[['games/'+game+'/index.html']]});
  const sw = {
    registration: { scope: home },
    BLUE_MANIFEST: { shell: [], packs: { [go]: pack(go), [other]: pack(other) } },
    addEventListener: (event, fn) => events.set(event, fn),
  };
  vm.runInNewContext(launcherWorker, {
    self: sw, URL, Response, Headers, importScripts() {},
    caches: {
      has: async () => installed, keys: async () => installed?['blue:/blue/:game:'+id+':r']:[],
      open: async () => ({
        put: async () => {},
        keys: async () => [marker,home+'games/'+id+'/index.html'],
        match: async path => path === marker ? new Response('ready') :
          path === home + 'games/' + id + '/index.html' ? new Response('game html') : undefined,
      }),
    },
  });
  let response;
  events.get('fetch')({
    request: { url: home + 'games/' + id + '/' + query, method: 'GET', mode: 'navigate', headers: new Headers() },
    resultingClientId: 'invited-guest',
    respondWith: value => { response = value; },
  });
  return response;
}

function fromLauncher(url, id = go) {
  const get = (start, end) => {
    const from = launcher.indexOf(start), to = launcher.indexOf(end, from);
    assert.ok(from>=0&&to>=0);
    return launcher.slice(from,to);
  };
  const nav = [], actions = [], play = {};
  let installed = false;
  const sandbox = vm.createContext({
    G: [{ id }], i: 0, builds: { [id]: {} }, installing: new Map(), launching: new Map(), installErrors: new Map(),
    installed: new Set(), authReady: true, user: null, detailPlayEpoch: 0, navigator: { onLine: true },
    hasAccess: () => true, openDrawer: key => actions.push(key), refreshLibrary() {},
    applyStatus: (_id, status) => { if (status.installed) sandbox.installed.add(id); },
    BluePlatform: {
      checkForUpdates: async () => {},
      request: async () => ({ installed, updateAvailable: false }),
    },
    downloadGame: async () => { installed = true; sandbox.installed.add(id); actions.push('installed'); },
    location: { search: new URL(url).search, assign: value => nav.push(new URL(value, home).href) },
    URLSearchParams, localStorage: { setItem() {} }, q: () => ({}), play,
  });
  vm.runInContext(get('async function launch(id,action,fromContinue=false,effectTarget=null){',"q('#back').onclick=closeDetail;"), sandbox);
  return { nav, actions, clickPlay: () => play.onclick(), continueGame: () => vm.runInContext('launch(G[i].id, "play", true)', sandbox), signIn: () => { sandbox.user = { id: 'guest' }; } };
}

test('direct GO invitation reaches BLUE whether the worker or the game gate redirects the guest', async () => {
  const query = '?coop=' + code + '&redirect=https%3A%2F%2Fexample.org%2F';
  assert.equal(fromGameGate(go, query), share);
  const fallback = await fromWorker(go, query);
  assert.equal(fallback.status,302);
  assert.equal(fallback.headers.get('Location'), share);
});

test('launcher-first invite survives login and install until explicit play', async () => {
  const f = fromLauncher(share + '&unrelated=secret');
  await f.clickPlay();
  assert.deepEqual(f.actions, ['acc']);
  assert.deepEqual(f.nav, []);
  f.signIn();
  await f.clickPlay();
  assert.deepEqual(f.actions, ['acc','installed']);
  assert.deepEqual(f.nav, []);
  await f.clickPlay();
  assert.deepEqual(f.nav, [home + 'games/knopik-go/?coop=' + code]);
  const playable = await fromWorker(go, '?coop=' + code, true);
  assert.equal(await playable.text(),'game html');
});

test('only a valid Knopik GO code survives routing', async () => {
  for (const [id, query] of [[go, '?coop=ABC0O4'], [go, '?coop=%2Fother'], [other, '?coop=' + code]]) {
    assert.equal(fromGameGate(id,query),home + '?game=' + id);
    assert.equal((await fromWorker(id,query)).headers.get('Location'),home + '?game=' + id);
    const f=fromLauncher(home + '?game=' + id + '&' + query.slice(1),id);
    f.signIn();
    await f.clickPlay();
    await f.clickPlay();
    assert.deepEqual(f.nav,[home + 'games/' + id + '/']);
  }
  const f=fromLauncher(home + '?game=blue-game&coop=' + code);
  f.signIn();
  await f.clickPlay();
  await f.clickPlay();
  assert.deepEqual(f.nav,[home + 'games/knopik-go/']);
});

test('home Continue opens normal GO even after dismissing an invitation', async () => {
  const f = fromLauncher(share);
  f.signIn();
  await f.clickPlay(); // install without consuming the invitation
  await f.continueGame(); // home shortcut, after closing the invited game's card
  assert.deepEqual(f.nav,[home + 'games/knopik-go/']);
});
