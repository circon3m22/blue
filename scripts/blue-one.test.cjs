const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const One=require('../launcher/blue-one/achievements.js');
function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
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

test('every game has achievements; only versioned saves from the active account count',()=>{
  const db=storage();
  assert.equal(Object.keys(One.games).length,5);
  assert.equal(Object.values(One.games).reduce((n,g)=>n+g.awards.length,0),21);
  db.setItem('knopik-tap:save', JSON.stringify({version:15,totalTaps:1000}));
  db.setItem('knopik-tap:save:alice', JSON.stringify({version:15,totalTaps:1000,bestStreak:25,level:9,hatLevel:3}));
  db.setItem('knopik-go:save:pending:alice', JSON.stringify({save:{version:38,totalTaps:1000,storyCompletedLevel:1,runnerBest:999,endless:{bestFloor:5}}}));
  db.setItem('knopik-go:save:alice', JSON.stringify({version:99,runnerBest:1000}));
  db.setItem('blue:save:alice:ottisk:ottisk-campaign-v2', JSON.stringify({last:16,completed:[1,2,3,7,9,10,'11',3],started:true}));
  assert.deepEqual(opened(db,'alice','knopik-tap').map(x=>x.id),['thousand-taps','streak-25','upgrade-3']);
  assert.deepEqual(opened(db,'alice','knopik-go').map(x=>x.id),['thousand-taps','first-dungeon','abyss-5']);
  assert.deepEqual(opened(db,'alice','ottisk').map(x=>x.id),['first-chapter','first-act']);
  for(const id of Object.keys(One.games)) assert.deepEqual(opened(db,'bob',id),[]);
});

const Cloud=require('../launcher/blue-one/cloud.js');
const ALICE='a0a00000-0000-4000-8000-000000000001', BOB='b0b00000-0000-4000-8000-000000000002';
function fakeServer(){
  const data=new Map(), stats={writes:0,reads:0,blocked:false};
  const clientFor=owner=>({from(table){
    assert.equal(table,'blue_one_achievements');
    return {
      select(){return {eq:async (column,user)=>{
        stats.reads++;
        if(stats.blocked || owner!==user)return {error:'not available'};
        assert.equal(column,'user_id');
        return {data:[...data.values()].filter(row=>row.user_id===owner)};
      }}},
      upsert:async (batch,options)=>{
        stats.writes++;
        if(stats.blocked || batch.some(row=>row.user_id!==owner))return {error:'not available'};
        assert.deepEqual(options,{onConflict:'user_id,game_id,achievement_id',ignoreDuplicates:true});
        for (const row of batch) {
          const key=[row.user_id,row.game_id,row.achievement_id].join('/');
          if(!data.has(key))data.set(key,row);
        }
        return {error:null};
      },
    };
  }});
  return {clientFor,stats,data};
}
function syncFor(server,db,account=ALICE,options={}){
  return Cloud.create({account,storage:db,client:server.clientFor(account),one:One,...options});
}
test('an achievement earned in one game appears on a second device under the same BLUE account',async()=>{
  const server=fakeServer(), one=storage(), two=storage();
  one.setItem('blue:save:'+ALICE+':ottisk:ottisk-campaign-v2',JSON.stringify({completed:[1,2,3]}));
  const game=syncFor(server,one,ALICE,{game:'ottisk'});
  assert.equal((await game.flush()).ok,true);
  assert.equal(server.stats.writes,1);
  await game.flush();
  assert.equal(server.stats.writes,1);
  const remote=await syncFor(server,two).flush({pull:true});
  assert.deepEqual(Object.keys(remote.records).sort(),['ottisk/first-act','ottisk/first-chapter']);
  const other=await syncFor(server,two,BOB).flush({pull:true});
  assert.deepEqual(other.records,{});
  assert.deepEqual(Object.keys(Cloud.rows(two,ALICE,One)).sort(),Object.keys(remote.records).sort());
});
test('failed writes retain pending milestones and retry even if local game progress changes',async()=>{
  const server=fakeServer(), device=storage();
  const tap=syncFor(server,device,ALICE,{game:'knopik-tap'});
  tap.schedule({version:15,level:10});
  server.stats.blocked=true;
  const unavailable=await tap.flush();
  assert.equal(unavailable.ok,false);
  assert.ok(Object.hasOwn(unavailable.records,'knopik-tap/level-10'));
  tap.stop();
  server.stats.blocked=false;
  const afterRestart=await syncFor(server,device).flush({pull:true});
  assert.equal(afterRestart.ok,true);
  assert.ok(Object.hasOwn(afterRestart.records,'knopik-tap/level-10'));
  assert.equal(server.data.size,1);
});
test('an account change prevents an old in-flight read from queuing writes',async()=>{
  const db=storage();db.setItem('blue:save:'+ALICE+':irbis-game:irbis.base.level.v1.2','1');
  let active=true,release,writeCount=0;
  const client={from:()=>({
    select:()=>({eq:()=>new Promise(resolve=>{release=resolve})}),
    upsert:async ()=>{writeCount++},
  })};
  const sync=Cloud.create({account:ALICE,storage:db,client,one:One,isCurrent:()=>active});
  const result=sync.flush({pull:true});
  active=false;release({data:[{game_id:'ottisk',achievement_id:'first-chapter'}]});
  assert.equal((await result).ok,false);
  assert.equal(writeCount,0);
  assert.deepEqual(Cloud.rows(db,ALICE,One),{});
});
