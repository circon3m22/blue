const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createHash, webcrypto } = require('node:crypto');
const vm = require('node:vm');
const source = readFileSync(require('node:path').join(__dirname, '../launcher/sw.js'), 'utf8');
const home = 'https://example.test/blue/';
const id = 'blue-game';
const prefix = 'blue:/blue/:game:blue-game:';
const marker = home + 'blue-install-complete';
const entry = (path, body) => [path, Buffer.byteLength(body), createHash('sha256').update(body).digest('hex')];

async function fixture() {
  const stable = 'games/blue-game/stable.js', changed = 'games/blue-game/index.html';
  const network = new Map([[home + stable, 'same'], [home + changed, 'new']]);
  const stores = new Map(), events = new Map(), fetched = [], clients = [];
  let enumerations = 0;
  const caches = {
    has: async name => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        match: async key => store.get(String(key))?.clone(),
        put: async (key, response) => { store.set(String(key), response.clone()); },
        keys: async () => { enumerations++; return [...store.keys()]; }
      };
    }
  };
  const old = await caches.open(prefix + 'old');
  await old.put(home + stable, new Response('same'));
  await old.put(home + changed, new Response('old'));
  await old.put(marker, new Response('ready'));
  const self = {
    BLUE_MANIFEST: { shell: [], shellVersion: 'new', packs: { [id]: { release: 'new', entries: [entry(stable,'same'), entry(changed,'new')] } } },
    registration: { scope: home },
    clients: { matchAll: async () => clients, claim: async () => {} },
    addEventListener: (name, handler) => events.set(name, handler)
  };
  vm.runInNewContext(source, {
    self, caches, URL, Response, Request, Headers, Uint8Array,
    crypto: webcrypto, importScripts: () => {},
    fetch: async url => {
      fetched.push(url);
      if (!network.has(url)) throw new Error('offline');
      return new Response(network.get(url));
    }
  });
  async function request(action) {
    let pending, answer;
    events.get('message')({ data: { action, id, release:'new' },
      source: { url: home }, ports: [{ postMessage: value => { if(value.type!=='progress')answer=value; } }],
      waitUntil: promise => { pending=promise; }
    });
    await pending;
    return answer;
  }
  async function page() {
    let pending;
    events.get('fetch')({ request: { method:'GET', url:home+'games/blue-game/', mode:'navigate', headers:new Headers() },
      respondWith: promise=>{pending=promise;} });
    return (await pending).text();
  }
  return {request, page, caches, fetched, network, clients, changed, enumerations:()=>enumerations};
}

test('old installed release plays offline and only changed file downloads', async () => {
  const f = await fixture();
  const status = await f.request('status');
  assert.equal(status.installed,true);
  assert.equal(status.updateAvailable,true);
  assert.equal(status.release,'old');
  assert.equal(await f.page(),'old');
  const result = await f.request('install');
  assert.equal(result.release,'new');
  assert.equal(result.updateAvailable,false);
  assert.deepEqual(f.fetched,[home+f.changed]);
  assert.equal(await f.page(),'new');
  assert.equal(await f.caches.has(prefix+'old'),false);
});
test('failed download does not delete previous game', async () => {
  const f=await fixture();
  f.network.clear();
  assert.equal((await f.request('install')).type,'error');
  assert.equal((await f.request('status')).release,'old');
  assert.equal(await f.page(),'old');
  assert.equal(await f.caches.has(prefix+'new'),false);
});
test('open game prevents replacing active release', async () => {
  const f=await fixture();
  f.clients.push({url:home+'games/blue-game/'});
  assert.equal((await f.request('install')).release,'old');
  assert.equal(f.fetched.length,0);
  f.clients.length=0;
  assert.equal((await f.request('install')).release,'new');
});

test('serving game resources does not enumerate every cached file', async () => {
  const f=await fixture();
  await f.request('install');
  const before=f.enumerations();
  assert.equal(await f.page(),'new');
  assert.equal(await f.page(),'new');
  assert.equal(f.enumerations(),before);
});
