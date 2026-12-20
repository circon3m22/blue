import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import test from 'node:test';

const file = rel => readFile(new URL('../games/irbis-game/' + rel, import.meta.url), 'utf8');
const [profileSource, shellSource, gameSource] = await Promise.all(['profile.js','shell.js','game.js'].map(file));
const key = 'irbis.settings.v1';
const accountKey = 'blue:save:fictional:irbis-game:' + key;
const baseline = { music:100, effects:100, transitions:true, refraction:true, proclick:true };
const plain = data => JSON.parse(JSON.stringify(data));
function fixture() {
  const values = new Map(), writes = [];
  let readBlocked = false, writeBlocked = false;
  function profile(account) {
    const prefix = account ? 'blue:save:' + account + ':irbis-game:' : '';
    const storage = {
      getItem(name) {
        if (readBlocked) throw Error('Storage disabled');
        return values.get(prefix + name) ?? null;
      },
      setItem(name, value) {
        if (writeBlocked) throw Error('Storage disabled');
        writes.push(prefix+name);
        values.set(prefix+name, value);
      },
    };
    const window = account
      ? { BLUE_PLATFORM_ACCOUNT:account, BLUE_GAME_STORAGE:storage }
      : { localStorage:storage };
    runInNewContext(profileSource, { window, URLSearchParams });
    return window.createIrbisProfile();
  }
  return { values, writes, profile, blockRead(v) { readBlocked=v; }, blockWrite(v) { writeBlocked=v; } };
}
test('a change merges newer settings even before the other tab receives a storage event', () => {
  const f = fixture(), a = f.profile('fictional'), b = f.profile('fictional');
  assert.equal(a.update('transitions',false).transitions,false);
  assert.equal(b.settings().transitions,true);
  assert.equal(b.update('effects',95).transitions,false);
  assert.deepEqual(plain(f.profile('fictional').settings()),{...baseline,effects:95,transitions:false});
  assert.deepEqual(f.writes,[accountKey,accountKey]);
});
test('only the current account game preferences refresh; round trips do not write again', () => {
  const f = fixture(), a = f.profile('fictional'), b = f.profile('fictional'), other = f.profile('different');
  a.update('music',20);
  a.update('refraction',false);
  a.update('proclick',false);
  assert.equal(b.refreshSettings('blue:save:different:irbis-game:'+key),false);
  assert.equal(b.refreshSettings('blue:playtime:fictional:irbis-game:ms'),false);
  assert.deepEqual(plain(b.settings()),baseline);
  assert.equal(b.refreshSettings(accountKey),true);
  assert.equal(b.refreshSettings(accountKey),false);
  assert.equal(other.refreshSettings(accountKey),false);
  assert.deepEqual(plain(b.settings()),{...baseline,music:20,refraction:false,proclick:false});
  assert.deepEqual(f.writes,[accountKey,accountKey,accountKey]);
});
test('standalone storage, damaged settings, and cleared settings recover safely', () => {
  const f = fixture(), a = f.profile(), b = f.profile();
  f.values.set(key,'{"music":-4,"effects":190,"transitions":"false","proclick":false}');
  assert.equal(a.refreshSettings(key),true);
  assert.deepEqual(plain(a.settings()),{...baseline,music:0,proclick:false});
  f.values.set(key,'{broken');
  assert.equal(a.refreshSettings(key),true);
  assert.deepEqual(plain(a.settings()),baseline);
  assert.equal(b.update('music',40).music,40);
  f.values.delete(key);
  assert.equal(b.refreshSettings(null),true);
  assert.deepEqual(plain(b.settings()),baseline);
});
test('unavailable storage retains in-memory preferences without changing progress or credits', () => {
  const f = fixture(), a = f.profile();
  f.blockRead(true);
  f.blockWrite(true);
  a.update('music',30);
  a.update('effects',65);
  f.blockRead(false);
  assert.equal(a.refreshSettings(key),false);
  a.update('transitions',false);
  assert.deepEqual(plain(a.settings()),{...baseline,music:30,effects:65,transitions:false});
  assert.deepEqual(f.writes,[]);
  f.blockWrite(false);
  a.update('proclick',false);
  assert.deepEqual(plain(f.profile().settings()),{...baseline,music:30,effects:65,transitions:false,proclick:false});
  assert.deepEqual(f.writes,[key]);
});
test('passive sync paints every setting without firing input or change handlers', () => {
  const f=fixture(), source=f.profile(), target=f.profile();
  const nodes=new Map();
  const element=()=>({dataset:{},append(){},focus(){},setAttribute(){},addEventListener(){},querySelectorAll(){return [];}});
  const getElementById=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  const document={getElementById,createElement:element,querySelectorAll:()=>[],addEventListener(){}};
  const window={};
  runInNewContext(shellSource,{window,document});
  let changes=0;
  const ui=window.createIrbisShell(target,{settingsChanged(){changes++;}});
  source.update('music',15); source.update('effects',70); source.update('transitions',false);
  source.update('refraction',false); source.update('proclick',false);
  assert.equal(target.refreshSettings(key),true);
  ui.syncSettings();
  assert.equal(getElementById('music-value').textContent,'15%');
  assert.equal(getElementById('effects-volume').value,'70');
  assert.equal(getElementById('effects-value').textContent,'70%');
  for(const id of ['transitions-setting','refraction-setting','proclick-setting'])assert.equal(getElementById(id).checked,false);
  assert.equal(getElementById('game').dataset.transitions,'false');
  assert.equal(changes,0);
  assert.equal(f.writes.length,5);
  assert.match(gameSource,/if\(!profile\.refreshSettings\(key\)\)return;\s*shell\.syncSettings\(\);\s*refreshSettings\(\);/);
  assert.match(gameSource,/addEventListener\("storage",event=>\{\s*syncSavedSettings\(event\.key\)/);
});
