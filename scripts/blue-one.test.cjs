const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const One=require('../launcher/blue-one/achievements.js');
function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))};
}
const opened=(db,user,id='irbis-game')=>One.earned(id,One.accountStorage(db,user,id)).filter(x=>x.earned);
test('BLUE ONE reads only the active account and restores BASE milestones without inventing timestamps',()=>{
  const db=storage();
  db.setItem('irbis.base.level.v1.complete','1');
  db.setItem('blue:save:alice:irbis-game:irbis.base.level.v1.21','1');
  assert.deepEqual(opened(db,'alice').map(x=>[x.id,x.at]),[['base-1',null],['base-10',null],['base-20',null]]);
  assert.deepEqual(opened(db,'bob'),[]);
  assert.deepEqual(opened(db,null),[]);
  assert.equal(One.accountStorage(db,'alice:irbis-game','irbis-game'),null);
});
test('Blue Game requires actual cleared stages for each cumulative achievement',()=>{
  const db=storage();
  const key='blue:save:alice:blue-game:blue-game-progress';
  db.setItem(key,JSON.stringify({0:1,2:2,9:1}));
  assert.deepEqual(opened(db,'alice','blue-game').map(x=>x.id),['first-arena']);
  db.setItem(key,JSON.stringify({0:0,1:2,2:3}));
  assert.deepEqual(opened(db,'alice','blue-game').map(x=>x.id),['first-arena','stealth-arenas']);
  db.setItem(key,'broken');
  assert.deepEqual(opened(db,'alice','blue-game'),[]);
});
test('Irbis completion stamps are idempotent and all 25 LITE levels are required',()=>{
  const db=storage();
  const prefix='blue:save:alice:irbis-game:';
  const window={BlueOne:One,BLUE_PLATFORM_ACCOUNT:'alice',BLUE_GAME_STORAGE:{
    getItem:key=>db.getItem(prefix+key),setItem:(key,value)=>db.setItem(prefix+key,value),
  }};
  vm.runInNewContext(fs.readFileSync(require.resolve('../games/irbis-game/profile.js'),'utf8'),{window,URLSearchParams});
  const profile=window.createIrbisProfile();
  profile.recordBaseWin(1);
  const first=opened(db,'alice')[0].at;
  profile.recordBaseWin(1);
  assert.equal(opened(db,'alice')[0].at,first);
  for(let n=2;n<=25;n++)profile.recordLiteWin(n);
  assert.deepEqual(opened(db,'alice').map(x=>x.id),['base-1']);
  profile.recordLiteWin(1);
  profile.recordHardWin();
  assert.deepEqual(opened(db,'alice').map(x=>x.id),['base-1','lite-complete','hard-complete']);
  assert.ok(opened(db,'alice').every(x=>Number.isSafeInteger(x.at)));
  assert.deepEqual(opened(db,'bob'),[]);
});
test('unavailable storage does not prevent game progress',()=>{
  const denied={getItem(){throw Error()},setItem(){throw Error()}};
  assert.equal(One.unlock('irbis-game',denied,'base-1'),false);
  assert.deepEqual(opened(denied,'alice'),[]);
});
