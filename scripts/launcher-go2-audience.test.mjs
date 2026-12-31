import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
const html=await readFile(new URL('../launcher/index.html',import.meta.url),'utf8');
const policy=await readFile(new URL('../launcher/go2-access.js',import.meta.url),'utf8');
const source=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i);return html.slice(i,j);};
const audience=source('function canSeeGo2(', 'const q=s=>');
const access=source('function hasAccess(id)', 'function badges()');
const regular={id:'fixture-player',email:'player@test.invalid'},tester={id:'fixture-reviewer',email:'GAZAN@knopik.local'};
const config=scope=>policy.replace(/const audience='[^']+'/,'const audience='+JSON.stringify(scope));
function state(scope,user,builds={go2:{}}){
  const window={};if(scope!==null)vm.runInNewContext(config(scope),{window});
  return Array.from(vm.runInNewContext(audience+access+';[canSeeGo2(user),hasAccess("go2"),canPlayGo2(user)]',{window,user,builds}));
}
test('closed preview remains available only to its reviewer, missing policy fails closed',()=>{
  assert.deepEqual(state('preview',regular),[false,false,false]);
  assert.deepEqual(state('preview',tester),[true,true,true]);
  assert.deepEqual(state('unknown',regular),[false,false,false]);
  assert.deepEqual(state(null,tester),[false,false,false]);
});
test('preload permits signed-in installation without ordinary gameplay',()=>{
  assert.deepEqual(state('preload',regular),[true,true,false]);
  assert.deepEqual(state('preload',tester),[true,true,true]);
  for(const user of [null,{}, {email:'gazan@knopik.local'}])assert.deepEqual(state('preload',user),[false,false,false]);
  assert.deepEqual(state('preload',regular,{}),[true,false,false]);
});
test('the explicit release switch permits ordinary play, not guest play',()=>{
  assert.deepEqual(state('blue-accounts',regular),[true,true,true]);
  assert.deepEqual(state('blue-accounts',tester),[true,true,true]);
  assert.deepEqual(state('blue-accounts',null),[false,false,false]);
});
test('card discovery, continuation and all launch paths share release policy',()=>{
  assert.match(html,/function syncIslandCard\(\)\{\s*const visible=canSeeGo2\(user\)/);
  assert.match(html,/if\(id==='go2'\)return canSeeGo2\(user\)&&!!builds\.go2/);
  assert.match(html,/game.id===last&&installed.has\(game.id\)&&hasAccess\(game.id\)&&\(game.id!=='go2'\|\|canPlayGo2\(user\)\)/);
  assert.equal((source('async function launch(','play.onclick=').match(/action==='play'&&id==='go2'&&!canPlayGo2\(user\)/g)||[]).length,3);
  assert.match(html,/Для игры и облачных сохранений нужен интернет\./);
  assert.match(policy,/const audience='(?:preview|preload|blue-accounts|scheduled)'/);
});

test('root worker reads fresh policy even with a cached previous release, and fail-closes stale public grants',async()=>{
  const worker=await readFile(new URL('../launcher/sw.js',import.meta.url),'utf8');
  const listeners=new Map(),home='https://blue.test/blue/';let online=true,prior=config('preload'),live=config('blue-accounts');
  const self={registration:{scope:home},BLUE_MANIFEST:{shell:['go2-access.js'],shellVersion:'test',packs:{}},addEventListener:(name,fn)=>listeners.set(name,fn)};
  vm.runInNewContext(worker,{self,URL,Request,Response,Headers,importScripts(){},caches:{open:async()=>({match:async()=>new Response(prior)})},
    fetch:async(req,opts)=>{assert.equal(opts.cache,'no-store');if(!online)throw Error('offline');return new Response(live);}});
  function read(query=''){let result; listeners.get('fetch')({request:new Request(home+'go2-access.js'+query),respondWith:value=>result=value});assert.ok(result);return result;}
  assert.match(await (await read()).text(),/const audience="blue-accounts"/);
  assert.match(await (await read('?fresh=1')).text(),/const audience="blue-accounts"/);
  live=config('preload');assert.match(await (await read('?fresh=2')).text(),/const audience="preload"/);
  online=false;
  prior=policy.replace(/const audience='[^']+'/,'const audience=\'preload\'');
  assert.match(await (await read()).text(),/const audience='preload'/);
  await assert.rejects(read('?fresh=3'),/offline/);
  prior=policy.replace(/const audience='[^']+'/,'const audience=\'blue-accounts\'');
  assert.equal((await read()).status,503);
});
