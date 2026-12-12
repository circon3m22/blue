const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const source = readFileSync(join(__dirname, '../launcher/sw.js'), 'utf8');
const base = 'https://example.test/blue/';
const core = ['index.html', 'platform.js'];
const art = 'assets/library/irbis-game.webp';
const track = 'assets/library/launcher-music.mp3';
const fetched = [];
const banks = new Map();

function worker(catalogVersion) {
  const handlers = new Map();
  const fetch = async input => {
    const url = typeof input === 'string' ? input : input.url;
    fetched.push(url);
    return new Response(url + (url.endsWith('game-builds.js') ? ':' + catalogVersion : ''));
  };
  const self = {
    registration: { scope: base },
    BLUE_MANIFEST: {
      shell: core, shellVersion: 'same-shell', catalogPath: 'game-builds.js',
      catalogVersion, optional: [art], mediaVersion: 'same-art', packs: {},
    },
    addEventListener: (type, cb) => handlers.set(type, cb),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  const caches = {
    open: async name => {
      if (!banks.has(name)) banks.set(name, new Map());
      const files = banks.get(name);
      return {
        match: async path => files.get(path)?.clone(),
        put: async (path, response) => files.set(path, response.clone()),
        addAll: async requests => {
          for (const request of requests) files.set(request.url, await fetch(request));
        },
      };
    },
    keys: async () => [...banks.keys()],
    delete: async name => banks.delete(name),
  };
  vm.runInNewContext(source, { self, caches, URL, Request, Response, Headers, fetch, importScripts() {} });
  async function lifecycle(type) {
    let promise;
    handlers.get(type)({ waitUntil: p => { promise = p; } });
    await promise;
  }
  async function response(path) {
    let promise;
    handlers.get('fetch')({
      request: new Request(base + path),
      respondWith: p => { promise = p; },
    });
    return promise;
  }
  return { lifecycle, response };
}

test('first install caches only the shell and catalog; artwork is cached when viewed and music is not prefetched', async () => {
  const first = worker('one');
  await first.lifecycle('install');
  assert.deepEqual(fetched, [...core, 'game-builds.js'].map(x => base + x));
  assert.equal(await first.response(track), undefined);
  assert.equal(await (await first.response(art)).text(), base + art);
  assert.equal(await (await first.response(art)).text(), base + art);
  assert.equal(fetched.filter(x => x === base + art).length, 1);
});

test('catalog-only update does not refetch the shell, album art or music', async () => {
  banks.clear();
  fetched.length = 0;
  const first = worker('one');
  await first.lifecycle('install');
  await first.response(art);
  fetched.length = 0;
  const second = worker('two');
  await second.lifecycle('install');
  await second.lifecycle('activate');
  assert.deepEqual(fetched, [base + 'game-builds.js']);
  assert.equal(await (await second.response('game-builds.js')).text(), base + 'game-builds.js:two');
  assert.equal(await (await second.response('')).text(), base + 'index.html');
  assert.equal(await (await second.response(art)).text(), base + art);
  assert.deepEqual(fetched, [base + 'game-builds.js']);
});
