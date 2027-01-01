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
const assets = 'blue:/blue/:assets:blue-game';
const objectKey = (path, body) => home+'blue-asset/'+id+'/'+entry(path,body)[2]+'/'+path.slice(('games/'+id+'/').length);
async function storedRef(f,path,release='new'){
  const cache=await f.caches.open(prefix+release),proof=await cache.match(marker),record=await proof.json();
  if(record.schema!==2)return {cache,key:home+path};
  const item=record.entries.find(e=>e[0]===path);assert.ok(item,path);
  const [p,,hash,legacy]=item;
  return legacy===null?{cache:await f.caches.open(assets),key:home+'blue-asset/'+id+'/'+hash+'/'+p.slice(('games/'+id+'/').length)}:{cache:await f.caches.open(prefix+legacy),key:home+p};
}
async function removeStored(f,path,release='new'){
  const ref=await storedRef(f,path,release);await ref.cache.delete(ref.key);
}
async function assertRetiredBacking(f){
  const old=await f.caches.open(prefix+'old');assert.equal(await old.match(marker),undefined);
  assert.equal(await (await old.match(home+'games/blue-game/stable.js')).text(),'same');
  assert.equal(await old.match(home+f.changed),undefined,'unreferenced changed old file reclaimed');
}

const entry = (path, body) => [path, Buffer.byteLength(body), createHash('sha256').update(body).digest('hex')];

async function fixture({auraProtocol,oldAuraProtocol,stableName='stable.js'}={}) {
  const stable = 'games/blue-game/'+stableName, changed = 'games/blue-game/index.html';
  const network = new Map([[new URL(stable,home).href, 'same'], [home + changed, 'new']]);
  const stores = new Map(), events = new Map(), fetched = [], clients = [], dropped=[];
  let enumerations = 0;
  let corruptWrites = false;
  let clock = Date.now(), delayedMatch=null;
  const progress = [];
  const caches = {
    has: async name => stores.has(name),
    keys: async () => [...stores.keys()],
    delete: async name => {dropped.push({name,entries:stores.get(name)?.size??0});return stores.delete(name);},
    open: async name => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        match: async key => {
          if(delayedMatch?.name===name&&delayedMatch.key===String(key)){
            const hold=delayedMatch;delayedMatch=null;hold.entered();await hold.wait;
          }
          return store.get(String(key))?.clone();
        },
        put: async (key, response) => { store.set(String(key), corruptWrites && name === assets && String(key) === objectKey(changed,'new') ? new Response('bad') : response.clone()); },
        keys: async () => { enumerations++; return [...store.keys()]; },
        delete: async key => store.delete(String(key))
      };
    }
  };
  const old = await caches.open(prefix + 'old');
  await old.put(new URL(stable,home).href, new Response('same'));
  await old.put(home + changed, new Response('old'));
  await old.put(marker, new Response(JSON.stringify({release:'old',paths:[stable,changed],auraProtocol:oldAuraProtocol??0})));
  const self = {
    BLUE_MANIFEST: { shell: [], shellVersion: 'new', packs: { [id]: { release: 'new', auraProtocol, entries: [entry(stable,'same'), entry(changed,'new')] } } },
    registration: { scope: home },
    clients: { matchAll: async () => clients, claim: async () => {} },
    addEventListener: (name, handler) => events.set(name, handler)
  };
  function restart({referenced=true,release=self.BLUE_MANIFEST.packs[id].release,body}={}){
    if(body!==undefined){
      network.set(home+changed,body);
      self.BLUE_MANIFEST.packs[id]={release,auraProtocol,entries:[entry(stable,'same'),entry(changed,body)]};
    }
    events.clear();
    vm.runInNewContext(referenced?source:source.replace('const WRITE_REFERENCED_PACKS = true;','const WRITE_REFERENCED_PACKS = false;'), {
      self, caches, URL, Response, Request, Headers, Uint8Array, Date: {now: () => clock},
      crypto: webcrypto, importScripts: () => {},
      fetch: async url => {
        fetched.push(url);
        if (!network.has(url)) throw new Error('offline');
        return new Response(await network.get(url));
      }
    });
  }
  restart();
  async function request(action, source = {url:home}) {
    let pending, answer;
    events.get('message')({ data: { action, id, release:self.BLUE_MANIFEST.packs[id].release },
      source, ports: [{ postMessage: value => { if(value.type!=='progress')answer=value;else progress.push(value); } }],
      waitUntil: promise => { pending=promise; }
    });
    await pending;
    return answer;
  }
  async function page(clientId='', resultingClientId='', mode='navigate') {
    let pending;
    events.get('fetch')({ clientId, resultingClientId, request: { method:'GET', url:home+'games/blue-game/'+(mode==='navigate'?'':'index.html'), mode, headers:new Headers() },
      respondWith: promise=>{pending=promise;} });
    const response=await pending;
    return response.status===302?response.headers.get('Location'):response.text();
  }
  async function resource(path,clientId='playing'){
    let pending;
    events.get('fetch')({clientId,request:{method:'GET',url:new URL(path,home).href,mode:'same-origin',headers:new Headers()},respondWith:p=>{pending=p;}});
    const response=await pending;return {status:response.status,body:await response.text()};
  }
  function holdMatch(name,key){
    let release,entered;
    const wait=new Promise(resolve=>{release=resolve}),ready=new Promise(resolve=>{entered=resolve});
    delayedMatch={name,key,wait,entered};return {ready,release};
  }
  return {request, page, resource, caches, fetched, network, clients, stable, changed, progress, restart,holdMatch,dropped, corrupt:()=>{corruptWrites=true},
    advance:ms=>{clock+=ms;}, enumerations:()=>enumerations};
}

test('GO-style in-game status checks actual offline files and cannot install', async () => {
  const f = await fixture();
  const client = {id:'game-tab',url:home+'games/blue-game/'};
  assert.equal(await f.request('install',client),undefined);
  assert.equal(await f.request('offline-status',{id:'other',url:home+'games/other/'}),undefined);
  assert.equal(await f.request('offline-status',{id:'other',url:home}),undefined);
  await f.request('install');
  await f.page('',client.id);
  f.fetched.length=0;
  assert.equal((await f.request('offline-status',client)).ready,true);
  await removeStored(f,f.changed);
  assert.equal((await f.request('offline-status',client)).ready,false);
  assert.deepEqual(f.fetched,[]);
});

test('in-game status verifies a pinned prior release instead of claiming the new install', async () => {
  const f = await fixture();
  const client={id:'old-tab',url:home+'games/blue-game/'};
  f.clients.push(client);
  const old=await f.caches.open(prefix+'old');
  await f.page('',client.id);
  await old.put(marker, new Response('ready'));
  assert.equal((await f.request('offline-status',client)).ready,false,'legacy marker is not a full manifest');
  await old.put(marker, new Response(JSON.stringify({release:'old',paths:['games/blue-game/stable.js',f.changed]})));
  assert.equal((await f.request('offline-status',client)).ready,true);
  await f.request('install');
  assert.equal((await f.request('offline-status',client)).ready,true,'old tab still has an intact install');
  await f.caches.delete(prefix+'old');
  assert.equal((await f.request('offline-status',client)).ready,false,'another install does not stand in for the missing pinned build');
});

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
  await assertRetiredBacking(f);
});
test('failed download does not delete previous game', async () => {
  const f=await fixture();
  f.network.clear();
  assert.equal((await f.request('install')).type,'error');
  assert.equal((await f.request('status')).release,'old');
  assert.equal(await f.page(),'old');
  assert.equal((await f.request('status')).partial,true);
  assert.equal(await (await f.caches.open(prefix+'new')).match(marker),undefined);
});
function holdChangedFile(f) {
  let complete;
  f.network.set(home+f.changed, new Promise(resolve => { complete = resolve; }));
  return () => complete('new');
}

test('reopening and playing a complete previous release does not wait on a stalled update', async () => {
  const f = await fixture();
  const finish = holdChangedFile(f);
  const update = f.request('install');
  let timer;
  try {
    assert.equal((await f.request('status')).release, 'old');
    assert.equal(await Promise.race([
      f.page('', 'opening-old'),
      new Promise(resolve => { timer = setTimeout(() => resolve('timed out'), 250); })
    ]), 'old');
    assert.equal(await (await f.caches.open(prefix+'new')).match(marker), undefined);
  } finally { clearTimeout(timer); finish(); await update; }
  // The navigation's client may not have appeared in matchAll when the update
  // completed. Its old lazy chunks must still come from the same package.
  assert.equal(await f.page('opening-old', '', 'same-origin'), 'old');
  assert.equal(await f.page('', 'opening-new'), 'new');
  f.advance(11000);
  f.clients.push({id:'opening-old',url:home+'games/blue-game/'});
  assert.equal((await f.request('status')).release, 'new');
  assert.equal(await f.caches.has(prefix+'old'), true);
  f.clients.pop();
  assert.equal((await f.request('status')).release, 'new');
  await assertRetiredBacking(f);
  assert.equal(await (await f.caches.open('blue:/blue/:game-sessions')).match(home+'blue-session/blue-game/opening-old'), undefined);
});

test('first install and a mandatory AURA update still cannot launch an incomplete or incompatible pack', async () => {
  for (const mandatory of [false, true]) {
    const f = await fixture(mandatory ? {auraProtocol:2,oldAuraProtocol:1} : {});
    if (!mandatory) await f.caches.delete(prefix+'old');
    const finish = holdChangedFile(f);
    const update = f.request('install');
    let ready = false;
    const play = f.page('', 'opening').then(value => {ready = true; return value;});
    try {
      await f.request('status');
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(ready, false);
    } finally { finish(); await update; }
    assert.equal(await play, 'new');
  }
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
  await f.page('','playing');
  const before=f.enumerations();
  assert.equal(await f.page('playing','','same-origin'),'new');
  assert.equal(await f.page('playing','','same-origin'),'new');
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
  assert.equal(await (await f.caches.open(prefix+'new')).match(marker),undefined);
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
  const ref=await storedRef(f,f.changed);
  await ref.cache.delete(ref.key);
  await ref.cache.put(home+'unrelated.js',new Response('new'));
  assert.equal((await f.request('status')).installed,false);
});
test('launcher exposes a manual update action and does not auto-download or auto-launch',()=>{
  const html=readFileSync(require('node:path').join(__dirname,'../launcher/index.html'),'utf8');
  const sync=html.slice(html.indexOf('function syncInstalled()'),html.indexOf('async function checkUpdates()'));
  assert.doesNotMatch(sync,/downloadGame\(/);
  assert.match(html,/<button\b[^>]*\bid="update-game"[^>]*>\s*<span id="update-label">Обновить<\/span>/);
  assert.match(html,/Проверяем файлы/);
  assert.match(html,/<button\b[^>]*\bid="play"[^>]*>(?:(?!<\/button>)[\s\S])*<progress\b[^>]*\bid="install-progress"/);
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
  assert.match(source,/ottisk: \{ version: '\d+\.\d+\.\d+' \}/);
  assert.match(source,/'blue-game': \{ version: '\d+\.\d+\.\d+' \}/);
  assert.match(source,/Missing version for/);
});


const auraSource=readFileSync(require('node:path').join(__dirname,'../launcher/aura.js'),'utf8');
function auraBrowser({values=new Map(), id='account', game, client, online=true}={}){
  const events=[], timers=[];
  const nav={onLine:online};
  const window={dispatchEvent:e=>events.push(e.detail)};
  const document={addEventListener(){},removeEventListener(){}};
  const context={window,document,navigator:nav,crypto:webcrypto,
    localStorage:{get length(){return values.size},key:i=>[...values.keys()][i]??null,
      removeItem:k=>values.delete(k),getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)},
    CustomEvent:class{constructor(_,init){this.detail=init.detail}},
    addEventListener(){},removeEventListener(){},setInterval(){},clearInterval(){},
    setTimeout(fn,ms){timers.push({fn,ms});return 1},clearTimeout(){}};
  vm.runInNewContext(auraSource,context);
  return {wallet:window.BlueAura.create(id,client,game), nav, events,timers,values};
}

function auraService(){
  const balances=new Map(), ids=new Set();
  let loseNext=false;
  return {loseReply(){loseNext=true}, async rpc(method,args){
    const id=args.p_account,balance=balances.get(id)??0;
    if(method==='blue_aura_wallet')return {data:balance};
    const fresh=!ids.has(args.p_id);
    const delta=args.p_units;
    if(fresh){balances.set(id,balance+delta);ids.add(args.p_id)}
    if(loseNext){loseNext=false;return {error:Error('connection lost')}}
    return {data:{balance:balances.get(id),delta,fresh,status:'applied'}};
  }};
}
test('legacy wallets are removed but saved game data and new cloud balance remain independent',async()=>{
  const client=auraService(), values=new Map([['blue:aura:v1:account','{"balance":83}'],['blue:aura:v1:other','{"balance":22}'],
    ['blue:save:account:knopik-go:progress','keep']]);
  const game=auraBrowser({values,client,game:'knopik-go'});
  const phone=auraBrowser({client});
  assert.equal(game.wallet.balance(),null);
  await phone.wallet.refresh();
  assert.equal(phone.wallet.balance(),0);
  assert.equal(game.wallet.earn('go_adventure',1),true);
  assert.equal(game.wallet.balance(),null);
  await game.wallet.refresh();
  assert.equal(game.wallet.balance(),1);
  await phone.wallet.refresh();
  assert.equal(phone.wallet.balance(),1);
  const other=auraBrowser({id:'other',client});
  await other.wallet.refresh();assert.equal(other.wallet.balance(),0);
  assert.deepEqual([...values],[['blue:save:account:knopik-go:progress','keep']]);
});
test('offline reward survives reopening and a lost acknowledgment without counting twice',async()=>{
  const client=auraService(), offline=auraBrowser({client,online:false,game:'knopik-tap'});
  assert.equal(offline.wallet.earn('tap_exchange',1),true);
  assert.equal(offline.wallet.balance(),null);
  assert.equal(await offline.wallet.buySkin('hunter'),null);
  offline.wallet.close();
  const resumed=auraBrowser({client,values:offline.values});
  client.loseReply();
  await resumed.wallet.refresh();
  assert.equal(resumed.wallet.balance(),1);
  assert.equal(resumed.values.size,1);
  await resumed.wallet.refresh();
  assert.equal(resumed.wallet.balance(),1);
  assert.equal(resumed.values.size,0);
});
test('each level reward is submitted to the matching game rule and only server confirmation lights it up',async()=>{
  const client=auraService();
  for(const [game,key,delta] of [['irbis-game','hard:1',15],['blue-game','level:0',1],['ottisk','chapter:16',1]]){
    const browser=auraBrowser({client,game});
    assert.equal(await browser.wallet.claim(key,delta),delta);
    assert.deepEqual(browser.timers.map(x=>x.ms),[0,60]);
  }
  assert.match(auraSource,/REWARD_DURATION=2000/);
  const effect=auraSource.slice(auraSource.indexOf('const REWARD_DURATION'));
  assert.doesNotMatch(effect,/createElement\('iframe'\)|createElement\('img'\)|textContent='\+'/);
});

function launcherView({online=true, old=true, requiresUpdate=true, mandatory=false, effect, reduced=false}={}) {
  const html=readFileSync(require('node:path').join(__dirname, '../launcher/index.html'),'utf8');
  const get=(start,end)=>{
    const from=html.indexOf(start), to=html.indexOf(end,from);
    assert.ok(from>=0&&to>=0);
    return html.slice(from,to);
  };
  const id='blue-game', controls=new Map(), actions=[], navigations=[];
  const q=selector=>{
    if(!controls.has(selector))controls.set(selector,{style:{setProperty(){}},toggleAttribute(){},
      querySelector:()=>q('#continue-caption'),setAttribute(){}});
    return controls.get(selector);
  };
  const navigator={onLine:online};
  let status={installed:old,updateAvailable:old&&requiresUpdate,auraUpgradeRequired:mandatory}, failInstall=false, beforeStatus;
  const progressViews=[];
  const sandbox={G:[{id,n:'Blue Game'}],i:0,builds:{[id]:{bytes:1000}},q,play:q('#play'),lbl:q('#lbl'),
    installed:new Set(old?[id]:[]), updates:new Set(old&&requiresUpdate?[id]:[]),
    damagedPacks:new Set(),partialPacks:new Set(),removablePacks:new Set(),confirm:()=>true,
    profileChecked:new Set(),auraUpgradeRequired:new Set(mandatory?[id]:[]),installing:new Map(),checkingFiles:new Set(),installErrors:new Map(),launching:new Map(),
    authReady:true, user:{id:'guest-test'},last:id,navigator,detailPlayEpoch:0,
    root:{classList:{contains:()=>true}}, setArtwork(){}, localStorage:{setItem(){}},
    calm:false, matchMedia:()=>({matches:reduced}), BluePlayFX:effect&&{pulse:effect}, setTimeout,clearTimeout,
    refreshLibrary(){vm.runInContext('resetPlay();renderCont()', sandbox)},
    location:{assign:target=>navigations.push(target)},
    BluePlatform:{checkForUpdates:async()=>{actions.push('check')},request:async (action,id,progress)=>{
      actions.push(action);
      if(action==='status') beforeStatus?.();
      if(action==='remove')status={installed:false};
      if(action==='install'){
        progress?.(250);
        progressViews.push({
          update:q('#update-label').textContent,
          updateBar:q('#update-progress').hidden,
          play:q('#lbl').textContent,
          playBar:q('#install-progress').hidden
        });
        if(failInstall)throw Error('Сеть недоступна.');
        status={installed:true,updateAvailable:false};
      }
      return status;
    }}};
  vm.createContext(sandbox);
  vm.runInContext(get('function resetPlay(){','function badges(){')+
    get('function renderCont(){','function openDetail(')+
    get('function applyStatus(id,status){','let syncing;')+
    get('function revealContinueError(id,fromContinue){',"q('#back').onclick=closeDetail;")+
    get("q('#cont').onclick=","/* геймпад */"),sandbox);
  sandbox.refreshLibrary();
  return {q,actions,navigations,progressViews,fail:()=>{failInstall=true},setStatus:value=>{status=value},
    refreshStatus:()=>{sandbox.applyStatus(id,status);sandbox.refreshLibrary();},
    leaveDetail:()=>{sandbox.detailPlayEpoch++;},
    switchAccountOnStatus:()=>{beforeStatus=()=>{sandbox.user={id:'someone-else'}}}};
}

test('update is the left primary action and size appears after playtime, not underneath', async ()=>{
  const html=readFileSync(require('node:path').join(__dirname, '../launcher/index.html'),'utf8');
  assert.match(html, /class="play update-game" id="update-game"[\s\S]*class="play" id="play"/);
  assert.match(html, /id="mV"[\s\S]*id="mTime"[\s\S]*id="mSize"/);
  assert.doesNotMatch(html,/<p[^>]*id="install-feedback"|Установленная версия по-прежнему доступна/);
  assert.match(html,/\.install-status\{[^}]*clip-path:inset\(50%\)/);
  assert.match(html, /\.update-game:not\(\[hidden\]\),\.update-game:not\(\[hidden\]\) \+ \.play\{flex:1 1 0/);
  const old=launcherView();
  await old.q('#update-game').onclick();
  assert.deepEqual(old.progressViews,[{update:'Обновляем 25%',updateBar:false,play:'Играть без обновления',playBar:true}]);
  const fresh=launcherView({old:false});
  assert.match(fresh.q('#mSize').textContent,/МБ$/);
  assert.equal(fresh.q('#install-feedback').textContent,'');
  assert.equal(fresh.q('#update-game').hidden,true);
  await fresh.q('#play').onclick();
  assert.deepEqual(fresh.progressViews,[{update:'Обновить',updateBar:true,play:'Скачиваем 25%',playBar:false}]);
});

test('library and details play a verified old version offline without attempting update', async ()=>{
  const f=launcherView({online:false});
  assert.equal(f.q('#lbl').textContent,'Играть без обновления');
  assert.equal(f.q('#update-game').hidden,false);
  assert.equal(f.q('#update-game').disabled,true);
  assert.equal(f.q('#continue-caption').textContent,'Продолжить');
  await f.q('#cont').onclick();
  await f.q('#play').onclick();
  assert.deepEqual(f.actions,['status','status']);
  assert.deepEqual(f.navigations,['./games/blue-game/','./games/blue-game/']);
});

test('failed explicit update preserves Play; successful update never launches automatically', async ()=>{
  const f=launcherView();
  assert.equal(f.q('#update-game').disabled,false);
  await f.q('#update-game').onclick();
  assert.deepEqual(f.actions,['check','status','install']);
  assert.deepEqual(f.navigations,[]);
  assert.equal(f.q('#update-game').hidden,true);
  assert.equal(f.q('#lbl').textContent,'Играть');
  const broken=launcherView();
  broken.fail();
  await broken.q('#update-game').onclick();
  assert.match(broken.q('#install-feedback').textContent,/Сеть недоступна/);
  assert.equal(broken.q('#update-label').textContent,'Повторить обновление');
  assert.equal(broken.q('#lbl').textContent,'Играть без обновления');
  await broken.q('#play').onclick();
  assert.deepEqual(broken.actions,['check','status','install','status','status']);
  assert.deepEqual(broken.navigations,['./games/blue-game/']);
});

test('stale installation or account switch cannot trigger implicit install or launch', async ()=>{
  const missing=launcherView();
  missing.setStatus({installed:false,updateAvailable:false});
  await missing.q('#play').onclick();
  assert.deepEqual(missing.actions,['status']);
  assert.deepEqual(missing.navigations,[]);
  assert.equal(missing.q('#lbl').textContent,'Установить');
  const changed=launcherView();
  changed.switchAccountOnStatus();
  await changed.q('#cont').onclick();
  assert.deepEqual(changed.actions,['status']);
  assert.deepEqual(changed.navigations,[]);
});

test('platform requests status from the existing offline service worker without registering or downloading', async ()=>{
  const platform=readFileSync(require('node:path').join(__dirname,'../launcher/platform.js'),'utf8');
  const calls=[], markers=new Map();
  class LocalChannel {
    constructor(){
      this.port1={close(){}};
      this.port2={respond:value=>this.port1.onmessage({data:value})};
    }
  }
  const opts={window:{BLUE_AUTH:{},supabase:{createClient:()=>({auth:{}})},BLUE_GAME_BUILDS:{[id]:{release:'new'}}},
    navigator:{onLine:false,serviceWorker:{
      addEventListener(){},
      register(){assert.fail('offline launch must not register the worker')},
      async getRegistration(scope){
        assert.equal(scope,home);
        return {active:{postMessage(request,[port]){
          calls.push(request.action);
          port.respond({type:'status',installed:true,release:'old',updateAvailable:true});
        }}};
      },
    }},
    MessageChannel:LocalChannel, URL, location:{href:home},
    localStorage:{setItem:(key,value)=>markers.set(key,value)},setInterval(){},setTimeout,clearTimeout};
  vm.runInNewContext(platform,opts);
  const state=await opts.window.BluePlatform.request('status',id);
  assert.equal(state.release,'old');
  assert.equal(state.updateAvailable,true);
  assert.deepEqual(calls,['status']);
  assert.equal(markers.get('blue:installed:/blue/:blue-game'),'old');
});

test('only legacy AURA requires an update; an older compatible install is still playable',async()=>{
  const legacy=launcherView({mandatory:true});
  assert.equal(legacy.q('#play').hidden,true);
  assert.equal(legacy.q('#cont').hidden,true);
  assert.equal(legacy.q('#update-game').hidden,false);
  await legacy.q('#play').onclick();
  assert.deepEqual(legacy.navigations,[]);
  await legacy.q('#update-game').onclick();
  assert.equal(legacy.q('#play').hidden,false);
  await legacy.q('#play').onclick();
  assert.deepEqual(legacy.navigations,['./games/blue-game/']);
});

test('service worker redirects legacy AURA navigations and records the new compatibility marker',async()=>{
  const legacy=await fixture({auraProtocol:2});
  assert.equal((await legacy.request('status')).auraUpgradeRequired,true);
  assert.equal(await legacy.page(),home+'?game=blue-game');
  assert.equal((await legacy.request('install')).auraUpgradeRequired,false);
  const proof=await (await legacy.caches.open(prefix+'new')).match(marker);
  assert.equal((await proof.json()).auraProtocol,2);
  assert.equal(await legacy.page(),'new');

  const compatible=await fixture({auraProtocol:2,oldAuraProtocol:2});
  assert.equal((await compatible.request('status')).auraUpgradeRequired,false);
  assert.equal(await compatible.page(),'old');
});

test('Play waits for the launch animation, but skips it for reduced motion and unavailable games', async ()=>{
  let end, started=0;
  const f=launcherView({effect:()=>{started++;return new Promise(resolve=>{end=resolve})}});
  const launch=f.q('#play').onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(started,1);
  assert.deepEqual(f.navigations,[]);
  end();
  await launch;
  assert.deepEqual(f.navigations,['./games/blue-game/']);

  const reduced=launcherView({reduced:true,effect:()=>assert.fail('animation should be skipped')});
  await reduced.q('#play').onclick();
  assert.equal(reduced.navigations.length,1);

  const missing=launcherView({effect:()=>assert.fail('no shader before file verification')});
  missing.setStatus({installed:false});
  await missing.q('#play').onclick();
  assert.deepEqual(missing.navigations,[]);
});


test('Continue uses its own launch origin and cancelling the animation cancels navigation', async ()=>{
  const seen=[];
  const f=launcherView({effect:button=>{seen.push(button);return false}});
  await f.q('#cont').onclick();
  await f.q('#play').onclick();
  assert.deepEqual(seen,[f.q('#cont'),f.q('#play')]);
  assert.deepEqual(f.navigations,[]);
  assert.equal(f.q('#cont').disabled,false);
  assert.equal(f.q('#play').disabled,false);
});

test('a prior release with a missing file is not installed and opens the repair card', async ()=>{
  const f=await fixture({auraProtocol:2,oldAuraProtocol:2});
  const old=await f.caches.open(prefix+'old');
  await old.delete(home+f.changed);
  const state=await f.request('status');
  assert.equal(state.installed,false);
  assert.equal(state.damaged,true);
  assert.equal(state.removable,true);
  assert.equal(await f.page(),home+'?game=blue-game&repair=1');
  assert.equal((await f.request('install')).installed,true);
  assert.equal(await f.page(),'new');
});

test('retry resumes verified files after an interruption without marking a partial game installed', async ()=>{
  const f=await fixture();
  await f.caches.delete(prefix+'old');
  const stable=home+'games/blue-game/stable.js';
  f.network.delete(home+f.changed);
  assert.equal((await f.request('install')).type,'error');
  const state=await f.request('status');
  assert.equal(state.partial,true);
  assert.equal(state.installed,false);
  assert.equal(await f.page(),home+'?game=blue-game');
  f.network.set(home+f.changed,'new');
  assert.equal((await f.request('install')).installed,true);
  assert.equal(f.fetched.filter(url=>url===stable).length,1);
});

test('removing a game only deletes its packs and is refused while that game is open',async()=>{
  const f=await fixture();
  const another='blue:/blue/:game:knopik-go:other';
  const shell='blue:/blue/:shell:new';
  await f.caches.open(another);await f.caches.open(shell);
  await f.caches.open(prefix+'interrupted');
  f.clients.push({id:'playing',url:home+'games/blue-game/'});
  assert.equal((await f.request('remove')).type,'error');
  assert.equal((await f.request('status')).installed,true);
  f.clients.length=0;
  const state=await f.request('remove');
  assert.equal(state.installed,false);
  assert.equal(state.removable,false);
  assert.equal((await f.caches.keys()).some(name=>name.startsWith(prefix)),false);
  assert.equal(await f.caches.has(another),true);
  assert.equal(await f.caches.has(shell),true);
});

test('repair, partial and removal are distinct actions on the game card', async ()=>{
  const f=launcherView({old:false});
  f.setStatus({installed:false,damaged:true,removable:true});f.refreshStatus();
  assert.equal(f.q('#lbl').textContent,'Восстановить');
  assert.match(f.q('#install-feedback').textContent,/Не все файлы/);
  assert.equal(f.q('#remove-game').hidden,false);
  f.setStatus({installed:false,partial:true,removable:true});f.refreshStatus();
  assert.equal(f.q('#lbl').textContent,'Продолжить загрузку');
  assert.equal(f.q('#install-feedback').textContent,'');
  await f.q('#remove-game').onclick();
  assert.deepEqual(f.actions,['remove']);
  assert.equal(f.q('#remove-game').hidden,true);
  assert.equal(f.q('#lbl').textContent,'Установить');
});

test('repair reuses matching files without trusting a damaged previous package', async ()=>{
  const f=await fixture({auraProtocol:2,oldAuraProtocol:2});
  const old=await f.caches.open(prefix+'old');
  await old.delete(home+f.changed);
  assert.equal((await f.request('status')).damaged,true);
  assert.equal((await f.request('install')).installed,true);
  assert.deepEqual(f.fetched,[home+f.changed]);
});

test('reloading a pinned game with a missing file opens the repair card instead of half a game',async()=>{
  const f=await fixture({auraProtocol:2,oldAuraProtocol:2});
  await f.request('install');
  assert.equal(await f.page('','playing'),'new');
  await removeStored(f,'games/blue-game/stable.js');
  assert.equal(await f.page('playing','playing-reloaded'),home+'?game=blue-game&repair=1');
});


test('v2 install references verified legacy bytes and stores only the changed object, preserving the old tab before collection',async()=>{
 const f=await fixture();f.clients.push({id:'old-tab',url:home+'games/blue-game/'});
 await f.page('','old-tab');assert.equal((await f.request('install')).release,'new');
 const pack=await f.caches.open(prefix+'new'),record=await (await pack.match(marker)).json();
 assert.equal(record.schema,2);assert.equal(record.entries.length,2);
 assert.equal(record.entries.find(e=>e[0]===f.changed)[3],null);
 assert.equal(record.entries.find(e=>e[0].endsWith('stable.js'))[3],'old');
 assert.equal(await pack.match(home+'games/blue-game/stable.js'),undefined);
 assert.equal(await pack.match(home+f.changed),undefined);
 assert.deepEqual(await(await f.caches.open(assets)).keys(),[objectKey(f.changed,'new')]);
 assert.equal(await f.page('old-tab','','same-origin'),'old');
 assert.equal(await f.page('','new-tab'),'new');
 f.clients.length=0;f.advance(11000);assert.equal((await f.request('status')).release,'new');
 await assertRetiredBacking(f);assert.equal(await f.page('new-tab','','same-origin'),'new');
});
test('repair reuses the live v2 descriptor even when its old release marker has retired',async()=>{
 const f=await fixture();await f.request('install');await assertRetiredBacking(f);
 await removeStored(f,f.changed);f.fetched.length=0;assert.equal((await f.request('status')).damaged,true);
 // Interrupt repair after staging; next retry can still find intact references.
 f.network.delete(home+f.changed);assert.equal((await f.request('install')).type,'error');
 f.fetched.length=0;f.network.set(home+f.changed,'new');assert.equal((await f.request('install')).release,'new');
 assert.deepEqual(f.fetched,[home+f.changed]);assert.equal(await f.page(),'new');
});

test('referenced assets preserve URL encoding exactly, including spaces and Unicode in an original game path',async()=>{
 const f=await fixture({stableName:'data/картинка с пробелом.js'});
 assert.equal((await f.request('install')).release,'new');assert.equal(await f.page('','playing'),'new');
 assert.deepEqual(await f.resource(f.stable),{status:200,body:'same'});
 assert.deepEqual(f.fetched,[home+f.changed]);
});
test('a malformed new index is never accepted as a legacy current release, even when path keys also exist',async()=>{
 const f=await fixture();await f.request('install');
 const cache=await f.caches.open(prefix+'new'),record=await (await cache.match(marker)).json();
 await cache.put(home+f.changed,new Response('new'));await cache.put(home+f.stable,new Response('same'));
 record.entries[0][3]='../another-game';await cache.put(marker,new Response(JSON.stringify(record)));
 const status=await f.request('status');assert.equal(status.installed,false);assert.equal(status.damaged,true);
 assert.equal(await f.page(),home+'?game=blue-game&repair=1');
});

test('reader-aware software rollback keeps a healthy v2 release and old pins; future legacy writes and indexed writes interoperate',async()=>{
 const f=await fixture();f.clients.push({id:'old-tab',url:home+'games/blue-game/'});
 await f.page('','old-tab');assert.equal((await f.request('install')).release,'new');
 f.clients.push({id:'new-tab',url:home+'games/blue-game/'});await f.page('','new-tab');
 f.fetched.length=0;f.restart({referenced:false});
 assert.equal((await f.request('status')).release,'new');assert.equal(await f.page('new-tab','','same-origin'),'new');assert.equal(await f.page('old-tab','','same-origin'),'old');
 assert.equal((await f.request('install')).release,'new');assert.deepEqual(f.fetched,[]);
 f.restart({referenced:false,release:'legacy-next',body:'legacy replacement'});assert.equal((await f.request('install')).release,'legacy-next');
 const legacy=await f.caches.open(prefix+'legacy-next'),proof=await(await legacy.match(marker)).json();
 assert.equal(proof.schema,undefined);assert.equal(await(await legacy.match(home+f.changed)).text(),'legacy replacement');assert.deepEqual(f.fetched,[home+f.changed]);
 f.clients.push({id:'legacy-tab',url:home+'games/blue-game/'});await f.page('','legacy-tab');
 f.fetched.length=0;f.restart({referenced:true,release:'indexed-next',body:'indexed replacement'});assert.equal((await f.request('install')).release,'indexed-next');
 assert.equal((await(await(await f.caches.open(prefix+'indexed-next')).match(marker)).json()).schema,2);
 assert.deepEqual(f.fetched,[home+f.changed]);assert.equal(await f.page('new-tab','','same-origin'),'new');assert.equal(await f.page('legacy-tab','','same-origin'),'legacy replacement');
 assert.equal(await f.page(),'indexed replacement');
});
test('removal cannot race a navigation before pack selection has finished',async()=>{
 const f=await fixture();await f.request('install');
 const hold=f.holdMatch(prefix+'new',marker),navigation=f.page('','opening');
 await hold.ready;try{const result=await f.request('remove');assert.equal(result.type,'error');assert.match(result.message,/Закройте игру/);}
 finally{hold.release();}
 assert.equal(await navigation,'new');assert.equal((await f.request('status')).installed,true);
});
test('a truncated JSON index cannot be treated as a legacy current release even with path keys',async()=>{
 const f=await fixture();await f.request('install');const cache=await f.caches.open(prefix+'new');
 await cache.put(home+f.changed,new Response('new'));await cache.put(home+f.stable,new Response('same'));
 await cache.put(marker,new Response('{"schema":2,"entries":['));
 assert.equal((await f.request('status')).installed,false);assert.equal(await f.page(),home+'?game=blue-game&repair=1');
});

test('obsolete packages and explicit removal empty unreachable cache entries before abandoning the cache handle',async()=>{
 const f=await fixture();await f.request('install');f.clients.length=0;f.advance(11000);
 f.restart({referenced:false,release:'legacy-next',body:'legacy replacement'});await f.request('install');
 // The old v2 marker and any no-longer-referenced legacy backing must be
 // emptied before delete, so persistent CacheStorage can release quota now.
 const reaped=f.dropped.filter(x=>x.name.startsWith(prefix));assert.ok(reaped.length);assert.ok(reaped.every(x=>x.entries===0),JSON.stringify(reaped));
 const other='blue:/blue/:assets:knopik-go';await(await f.caches.open(other)).put(home+'other',new Response('untouched'));
 const before=f.dropped.length;await f.request('remove');
 const removed=f.dropped.slice(before);assert.ok(removed.length);assert.ok(removed.every(x=>x.entries===0),JSON.stringify(removed));
 assert.equal(await(await(await f.caches.open(other)).match(home+'other')).text(),'untouched');
});
test('leaving a game card cancels deferred Play even if the same card is reopened', async ()=>{
  let begin, finish;
  const started=new Promise(resolve=>{begin=resolve});
  const effect=new Promise(resolve=>{finish=resolve});
  const f=launcherView({effect:()=>{begin();return effect}});
  const first=f.q('#play').onclick();
  await started;
  f.leaveDetail(); // Close.
  f.leaveDetail(); // Reopen the same card.
  finish();
  await first;
  assert.deepEqual(f.navigations,[]);
  assert.equal(f.q('#play').disabled,false);
  await f.q('#play').onclick();
  assert.deepEqual(f.navigations,['./games/blue-game/']);
});
