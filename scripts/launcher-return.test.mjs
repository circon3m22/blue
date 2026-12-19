import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');
const shell = await read('../launcher/index.html');
const blue = await read('../games/blue-game/game.js');
const ottisk = await read('../games/ottisk/menu.js');
const runRoutes = shell.slice(shell.indexOf('const requestedParams='), shell.indexOf('syncWelcome();\nvoid startAuthStartup()'));
function route(query) {
  const location = new URL('https://example.test/blue/'+query), damagedPacks = new Set(), calls = [];
  const ctx = { URL,URLSearchParams,location,
    i:2,G:['knopik-tap','knopik-go','irbis-game','ottisk','blue-game','blue-one'].map(id=>({id,app:id==='blue-one'})),
    damagedPacks,installErrors:new Map(),history:{state:{existing:1},replaceState(state,_title,url){assert.deepEqual(state,{existing:1});location.href=url.href;}},
    apply(){},layout(){},show(){},refreshLibrary(){},openDetail(){calls.push('detail');},
  };
  runInNewContext(runRoutes, ctx);
  return {tile:ctx.G[ctx.i].id,detail:calls.length===1,repair:[...damagedPacks],query:location.search};
}

test('only an unambiguous supported game exit centers the carousel without opening its card', () => {
  for(const name of ['ottisk','blue-game'])assert.deepEqual(route('?return='+name),{tile:name,detail:false,repair:[],query:''});
  for(const query of ['', '?return=irbis-game', '?return=ottisk&return=ottisk', '?return=ottisk&repair=1', '?game=unknown&return=blue-game']) {
    assert.deepEqual(route(query),{tile:'irbis-game',detail:false,repair:[],query});
  }
});

test('the existing repair and invitation routes remain independent of return hints', () => {
  assert.deepEqual(route('?game=ottisk&repair=1&return=blue-game'),{tile:'ottisk',detail:true,repair:['ottisk'],query:'?game=ottisk&return=blue-game'});
  assert.deepEqual(route('?game=knopik-go&coop=ABCDEF&return=ottisk'),{tile:'knopik-go',detail:true,repair:[],query:'?game=knopik-go&coop=ABCDEF&return=ottisk'});
});

test('both Blue Game exits and the Ottisk menu use a hint only under the launcher', async () => {
  const src = await read('../games/blue-game/index.html');
  assert.equal((src.match(/class="[^"\n]*launcher-exit" href="\.\.\/\.\.\/"/g)??[]).length,2);
  const start = blue.indexOf('function setup(){');
  const bind = blue.slice(start,blue.indexOf('  titleArt();',start))+'}\nsetup();';
  const links=[{href:'../../'},{href:'../../'}], field = new Map();
  const menu = ottisk.slice(ottisk.indexOf('function refresh(){'),ottisk.indexOf('function list(){'))+'\nrefresh();';
  const common={URL,window:{},document:{querySelectorAll:s=>{assert.equal(s,'a.launcher-exit');return links;}},campaignProgress:()=>({unlocked:0,completed:[]}),chapters:[{url:'level1.html'}],$:id=>{if(!field.has(id))field.set(id,{});return field.get(id);}};
  runInNewContext(bind,common);runInNewContext(menu,common);
  assert.deepEqual(links.map(x=>x.href),['../../','../../']);assert.equal(field.get('exit').href,'../../');
  common.window.BLUE_PLATFORM_HOME='https://example.test/blue/';
  runInNewContext(bind,common);runInNewContext(menu,common);
  assert.deepEqual(links.map(x=>x.href),['https://example.test/blue/?return=blue-game','https://example.test/blue/?return=blue-game']);assert.equal(field.get('exit').href,'https://example.test/blue/?return=ottisk');
});
