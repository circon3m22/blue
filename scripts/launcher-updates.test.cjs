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
  let corruptWrites = false;
  const progress = [];
  const caches = {
    has: async name => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        match: async key => store.get(String(key))?.clone(),
        put: async (key, response) => { store.set(String(key), corruptWrites && name === prefix+'new' && String(key) === home+changed ? new Response('bad') : response.clone()); },
        keys: async () => { enumerations++; return [...store.keys()]; },
        delete: async key => store.delete(String(key))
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
      source: { url: home }, ports: [{ postMessage: value => { if(value.type!=='progress')answer=value;else progress.push(value); } }],
      waitUntil: promise => { pending=promise; }
    });
    await pending;
    return answer;
  }
  async function page(clientId='', resultingClientId='', mode='navigate') {
    let pending;
    events.get('fetch')({ clientId, resultingClientId, request: { method:'GET', url:home+'games/blue-game/'+(mode==='navigate'?'':'index.html'), mode, headers:new Headers() },
      respondWith: promise=>{pending=promise;} });
    return (await pending).text();
  }
  return {request, page, caches, fetched, network, clients, changed, progress, corrupt:()=>{corruptWrites=true}, enumerations:()=>enumerations};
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
test('an existing game client never blocks updates and keeps its own release', async () => {
  const f=await fixture();
  f.clients.push({id:'old-tab',url:home+'games/blue-game/'});
  assert.equal((await f.request('install')).release,'new');
  assert.deepEqual(f.fetched,[home+f.changed]);
  assert.equal(await f.page('old-tab','','same-origin'),'old');
  assert.equal(await f.page('','new-tab'),'new');
  assert.equal(await f.page('new-tab','','same-origin'),'new');
  assert.equal(await f.caches.has(prefix+'old'),true);
});
test('a stale client from browser history cannot prevent installation', async () => {
  const f=await fixture();
  f.clients.push({id:'history-tab',url:home+'games/blue-game/',visibilityState:'hidden',focused:false});
  assert.equal((await f.request('install')).updateAvailable,false);
  assert.equal(await f.page(),'new');
});

test('serving game resources does not enumerate every cached file', async () => {
  const f=await fixture();
  await f.request('install');
  const before=f.enumerations();
  assert.equal(await f.page(),'new');
  assert.equal(await f.page(),'new');
  assert.equal(f.enumerations(),before);
});

test('status only detects a newer build; it never downloads it', async () => {
  const f=await fixture();
  for(let i=0;i<3;i++)assert.equal((await f.request('status')).updateAvailable,true);
  assert.equal(f.fetched.length,0);
  assert.equal(await f.caches.has(prefix+'new'),false);
});
test('verification reads the saved bytes and rejects corrupted cache writes', async () => {
  const f=await fixture();
  f.corrupt();
  const result=await f.request('install');
  assert.equal(result.type,'error');
  assert.match(result.message,/Проверка файлов не пройдена/);
  assert.equal(await f.caches.has(prefix+'new'),false);
  assert.equal((await f.request('status')).release,'old');
  assert.equal(await f.page(),'old');
});
test('the verified release reports a separate full verification phase', async () => {
  const f=await fixture();
  assert.equal((await f.request('install')).release,'new');
  const verification=f.progress.filter(p=>p.phase==='verify');
  assert.ok(verification.length>=3);
  assert.equal(verification[0].bytes,0);
  assert.equal(verification.at(-1).bytes,Buffer.byteLength('same')+Buffer.byteLength('new'));
});
test('a different cache key cannot stand in for a missing required file', async () => {
  const f=await fixture();
  await f.request('install');
  const cache=await f.caches.open(prefix+'new');
  await cache.delete(home+f.changed);
  await cache.put(home+'unrelated.js',new Response('new'));
  assert.equal((await f.request('status')).installed,false);
});
test('launcher exposes a manual update action and does not auto-download or auto-launch',()=>{
  const path = require('node:path');
  const library=readFileSync(path.join(__dirname,'launcher-glass/library.ts'),'utf8');
  const view=readFileSync(path.join(__dirname,'launcher-glass/entry.tsx'),'utf8');
  const sync=library.slice(library.indexOf('async function syncInstalled()'),library.indexOf('function refreshLocal()'));
  const launch=library.slice(library.indexOf('export async function launchGame(id: GameId)'));
  assert.match(sync,/platform.request\('status', id\)/);
  assert.doesNotMatch(sync,/request\('install'|location.assign/);
  assert.match(view,/status\?\.updateAvailable\) \{ label = 'Обновить'/);
  assert.match(launch,/request\('install'[\s\S]*?return;\s*}\s*update\(\{ last: id }\)/);
  assert.match(view,/Проверяем файлы/);
});

test('playtime tracks only focused visible gameplay, survives exit and uses per-account keys',()=>{
  const gate=readFileSync(require('node:path').join(__dirname,'game-gate.js'),'utf8');
  const listeners=new Map(), docListeners=new Map(), timers=[];
  let now=0,focused=true;
  const key='blue:playtime:user-a:blue-game:ms';
  const storage=new Map([['auth',JSON.stringify({user:{id:'user-a'}})],['blue:installed:/blue/:blue-game','release']]);
  const document={visibilityState:'visible',hasFocus:()=>focused,documentElement:{style:{}},addEventListener:(name,fn)=>docListeners.set(name,fn)};
  const context={blueGameConfig:{id:'blue-game',launcher:'../../',authStorageKey:'auth'},location:{href:home+'games/blue-game/',replace(){}},navigator:{serviceWorker:{controller:{scriptURL:home+'sw.js'}}},window:{},document,URL,performance:{now:()=>now},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},setInterval:fn=>timers.push(fn),addEventListener:(name,fn)=>{const a=listeners.get(name)||[];a.push(fn);listeners.set(name,a)}};
  vm.runInNewContext(gate,context);
  now=5000;timers[0]();assert.equal(storage.get(key),'5000');
  now=7000;focused=false;for(const f of listeners.get('blur'))f();assert.equal(storage.get(key),'7000');
  now=67000;timers[0]();assert.equal(storage.get(key),'7000');
  focused=true;for(const f of listeners.get('focus'))f();
  now=69000;for(const f of listeners.get('pagehide'))f();assert.equal(storage.get(key),'9000');
  assert.equal(storage.has('blue:playtime:user-b:blue-game:ms'),false);
});
test('all catalog games have declared versions',()=>{
  const source=readFileSync(require('node:path').join(__dirname,'assemble-pages.mjs'),'utf8');
  assert.match(source,/ottisk: \{ version: '0\.1\.0' \}/);
  assert.match(source,/'blue-game': \{ version: '0\.1\.0' \}/);
  assert.match(source,/Missing version for/);
});


test('shared AURA imports GO only once, accumulates all games, prevents duplicate claims and negative spending',()=>{
 const source=readFileSync(require('node:path').join(__dirname,'../launcher/aura.js'),'utf8');
 const values=new Map();
 const window={dispatchEvent(){}};
 vm.runInNewContext(source,{window,URL,location:{href:home,origin:new URL(home).origin},localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},CustomEvent:class{},addEventListener(){},setTimeout(){return 1},clearTimeout(){}});
 const go=window.BlueAura.create('user',home,'knopik-go'),tap=window.BlueAura.create('user',home,'knopik-tap'),irbis=window.BlueAura.create('user',home,'irbis-game');
 assert.equal(go.importGo(12),12);assert.equal(go.importGo(12),12);
 assert.equal(tap.change(1),13);assert.equal(irbis.claim('base:1',4),4);assert.equal(irbis.claim('base:1',4),0);
 assert.equal(go.balance(),17);assert.equal(go.change(-18),null);assert.equal(go.change(-10),7);assert.equal(tap.balance(),7);
 assert.equal(window.BlueAura.create('other',home).balance(),0);
});

test('AURA rewards use a fixed two-second bottom-edge effect, regardless of award size',()=>{
  const source=readFileSync(require('node:path').join(__dirname,'../launcher/aura.js'),'utf8');
  const pending=[],values=new Map();
  const window={dispatchEvent(){}};
  vm.runInNewContext(source,{window,URL,location:{href:home,origin:new URL(home).origin},localStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},CustomEvent:class{},setTimeout(fn,ms){pending.push({fn,ms});return 1},clearTimeout(){}});
  const wallet=window.BlueAura.create('user',home,'knopik-tap');
  assert.equal(wallet.change(1),1);
  assert.equal(wallet.change(15),16);
  assert.equal(pending.length,1);
  assert.equal(wallet.change(-1),15);
  assert.equal(pending.length,1);
  assert.match(source,/REWARD_DURATION=2000/);
  assert.match(source,/inset:auto 0 0 0/);
  assert.match(source,/@keyframes blue-aura-rise/);
  assert.match(source,/radial-gradient/);
  assert.doesNotMatch(source,/createElement\('canvas'\)|getContext\('webgl/);
  const effect=source.slice(source.indexOf('const REWARD_DURATION'));
  assert.doesNotMatch(effect,/createElement\('iframe'\)|createElement\('img'\)|textContent='\+'/);
});
