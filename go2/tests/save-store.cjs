const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs');
const S=require('../save-store.js');
const originalCampaign=fs.readFileSync(__dirname+'/../campaign.js','utf8');
const validSlot={p:[1080,1.2846409654,2549.239524],state:['0','{"done":false,"med":0}','{"tiles":[1],"loot":{}}'],kit:{hp:3,slot:0,reload:0},place:'Южный пляж',yaw:0,arsenal:{bag:{berry:3},clips:[0,0,0,0]},date:100};
const bag=n=>JSON.stringify({bag:{berry:n},clips:[0,0,0,0]});
const version=(branches,mode='campaign',revision=5)=>({format:S.FORMAT,version:S.VERSION,revision,mode,branches,savedAt:100,writer:'old'});
const copy=x=>JSON.parse(JSON.stringify(x));
function memory(initial={}){
 const data=new Map(Object.entries(initial)),writes=[],removals=[];
 return {data,writes,removals,keys:()=>[...data.keys()],getItem:k=>data.get(k)??null,setItem(k,v){writes.push(k);data.set(k,String(v));},removeItem(k){removals.push(k);data.delete(k)}};
}
function server(){
 const rows=new Map();
 return {rows,load:id=>copy(rows.get(id)||{revision:0,envelope:null}),save(id,expected,e){
   const old=this.load(id);if(expected!==old.revision)return {conflict:true,...old};
   const row={revision:old.revision+1,envelope:copy(e)};rows.set(id,row);return copy(row);
 }};
}
// A synthetic transport implements the public Go2Cloud contract with real
// account-scoped CAS semantics; no contact with a live account or Supabase.
function transport(db,userId){
 let revision=0,committed=null,queued=null,offline=false,conflict=false,signedout=false,failLoad=false;
 let status={state:'loading',userId,revision,canWrite:false,message:'Загрузка'};
 const listeners=new Set();
 const emit=(state,message)=>{status={state,userId,revision,canWrite:state==='ok'||state==='saving',message};for(const fn of listeners)fn(status);};
 return {subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},get status(){return status},
  get pending(){return queued&&copy(queued)},setOffline(on){offline=on;emit(on?'offline':queued?'saving':'ok',on?'Сети нет':'Готово')},
  failLoad(on){failLoad=on},
  signOut(newId){signedout=true;queued=null;userId=newId||null;emit('signedout','Аккаунт изменился')},
  async ready(){if(failLoad){emit('offline','Сети нет');throw new Error('Сети нет')};if(signedout)throw Error('Выйдите');const r=db.load(userId);revision=r.revision;committed=r.envelope;emit('ok','Готово');return {userId,revision,envelope:copy(committed)}},
  enqueue(e){if(signedout||conflict)throw Error('Запрещено');queued=copy(e);emit(offline?'offline':'saving',offline?'Сети нет':'Сохраняем')},
  async flush(){
   if(signedout||conflict||offline)return {ok:false,status:status.state,userId,message:status.message};
   if(queued){const r=db.save(userId,revision,queued);if(r.conflict){conflict=true;emit('readonly','Версия изменена');return {ok:false,status:'readonly',message:'Версия изменена',userId}}
     revision=r.revision;committed=r.envelope;queued=null;}
   emit('ok','Сохранено');return {ok:true,status:'ok',userId,revision,envelope:copy(committed),message:status.message};
  }};
}
async function create(raw,db=server(),uid='blue-A'){
 const c=transport(db,uid),a=S.makeCore(raw,c,{owner:uid,now:()=>1000}),r=await a.ready();return {a,c,r,db};
}
const get=(db,uid='blue-A',mode='campaign')=>db.load(uid).envelope?.branches[mode]||{};
test('unscoped legacy held until explicit choice and confirmed CAS, preserves unrelated account/preference data',async()=>{
 const raw=memory({'go2.save.auto':JSON.stringify(validSlot),'go2.armory.1':bag(3),'go2.ident.v5.seen':'1','go2.pref.challenge':'story','blue:save:blue-B:go2:go2.armory.1':bag(99),'other':'secret'});
 const {a,c,r,db}=await create(raw);
 assert.equal(r.legacy.needsChoice,true);assert.equal(r.legacy.owned,false);assert.equal(r.legacy.canImport,true);
 assert.equal(db.load('blue-A').revision,0);assert.throws(()=>a.get('campaign','go2.armory.1'));
 c.setOffline(true);const failed=await a.resolveLegacy('import');assert.equal(failed.ok,false);
 assert.equal(raw.getItem('go2.armory.1'),bag(3));assert.equal(raw.getItem('go2.save.auto'),JSON.stringify(validSlot));assert.equal(raw.removals.length,0);
 c.setOffline(false);assert.equal((await a.resolveLegacy('import')).ok,true);
 assert.equal(get(db)['go2.armory.1'],bag(3));assert.equal(get(db)['go2.ident.v5.seen'],'1');assert.equal(raw.getItem('go2.armory.1'),null);
 assert.equal(raw.getItem('go2.pref.challenge'),'story');assert.equal(raw.getItem('blue:save:blue-B:go2:go2.armory.1'),bag(99));assert.equal(raw.getItem('other'),'secret');
 assert.equal(a.get('campaign','go2.armory.1'),bag(3));assert.equal(await a.resolveLegacy('import').then(r=>r.ok),true);assert.equal(db.load('blue-A').revision,1);
});
test('existing cloud authoritative, unknown keys and original branch survive; no stale overwrite or deletion',async()=>{
 const raw=memory({[S.KEY]:JSON.stringify(version({campaign:{'go2.armory.1':bag(7)},replay:{'go2.armory.1':bag(11)}},'replay'))});
 const db=server();db.save('blue-A',0,version({campaign:{'go2.armory.1':bag(2),'go2.future.42':'unstructured value'}}));
 const {a,r}=await create(raw,db);assert.equal(r.legacy.kind,'existing');assert.equal(r.legacy.canImport,false);
 assert.equal((await a.resolveLegacy('import')).ok,false);assert.equal(raw.removals.length,0);
 assert.equal((await a.resolveLegacy('skip')).ok,true);assert.equal(a.get('campaign','go2.armory.1'),bag(2));assert.equal(a.get('campaign','go2.future.42'),'unstructured value');
 assert.equal(raw.getItem(S.KEY)!==null,true);assert.equal(raw.getItem(S.OWNER),null);
});
test('a different account cannot claim, inspect or delete an identified legacy',async()=>{
 const raw=memory({[S.OWNER]:'blue-B','go2.armory.1':bag(99),'blue:save:blue-B:go2:go2.rescue.1':'8'});
 const {a,r,db}=await create(raw);assert.equal(r.legacy.kind,'blocked');assert.equal(a.get('campaign','go2.armory.1'),null);
 a.set('campaign','go2.armory.1',bag(1),a.epoch);assert.equal((await a.flush()).ok,true);
 assert.equal(get(db)['go2.armory.1'],bag(1));assert.equal(raw.getItem('go2.armory.1'),bag(99));assert.equal(raw.removals.length,0);
 assert.equal(raw.getItem('blue:save:blue-B:go2:go2.rescue.1'),'8');
});
test('legacy v2 mode/replay/creative and previous unmanaged opening marker migrate together',async()=>{
 const current=version({campaign:{'go2.armory.1':bag(5),'go2.save.auto':JSON.stringify(validSlot)},replay:{'go2.armory.1':bag(20)},creative:{'go2.armory.1':bag(30)}},'creative');
 const raw=memory({[S.KEY]:JSON.stringify(current),[S.BACKUP]:JSON.stringify(current),'go2.ident.v5.seen':'1','go2.future.native':'hello'});
 const {a,db}=await create(raw);assert.equal((await a.resolveLegacy('import')).ok,true);
 assert.equal(a.activeMode,'creative');assert.equal(get(db,'blue-A','creative')['go2.armory.1'],bag(30));assert.equal(get(db,'blue-A','replay')['go2.armory.1'],bag(20));
 assert.equal(get(db)['go2.ident.v5.seen'],'1');assert.equal(get(db)['go2.future.native'],'hello');assert.equal(raw.getItem(S.KEY),null);
});
test('migration conflict and changed source do not delete any source bytes',async()=>{
 const raw=memory({'go2.armory.1':bag(3)}),db=server(),{a}=await create(raw,db);
 db.save('blue-A',0,version({campaign:{'go2.armory.1':bag(10)}}));
 assert.equal((await a.resolveLegacy('import')).ok,false);assert.equal(raw.getItem('go2.armory.1'),bag(3));assert.equal(get(db)['go2.armory.1'],bag(10));assert.equal(raw.removals.length,0);
 const braw=memory({'go2.armory.1':bag(4)}),b=await create(braw,server());braw.data.set('go2.armory.1',bag(5));
 assert.equal((await b.a.resolveLegacy('import')).ok,false);assert.equal(braw.removals.length,0);assert.equal(braw.getItem('go2.armory.1'),bag(5));
});
test('two devices write against loaded revisions; second stale write cannot replace first; no local queue',async()=>{
 const db=server(),r1=memory(),r2=memory(),{a,c}=await create(r1,db),b=(await create(r2,db)).a;
 a.set('campaign','go2.armory.1',bag(3),a.epoch);await a.flush();
 b.set('campaign','go2.armory.1',bag(7),b.epoch);assert.equal((await b.flush()).ok,false);
 assert.equal(b.status.state,'readonly');assert.equal(get(db)['go2.armory.1'],bag(3));assert.equal(JSON.parse(b.exportSave()).branches.campaign['go2.armory.1'],bag(7));
 assert.throws(()=>b.set('campaign','go2.rescue.1','2',b.epoch));assert.equal(r1.writes.length+r2.writes.length,0);
 c.setOffline(true);a.transaction(()=>{a.set('campaign','go2.rescue.1','4',a.epoch);a.set('campaign','go2.journal.1','{"tiles":[4],"loot":{}}',a.epoch)});
 assert.equal(get(db)['go2.rescue.1'],undefined);assert.equal((await a.flush()).ok,false);assert.equal(r1.writes.length,0);
 c.setOffline(false);await a.flush();assert.equal(get(db)['go2.rescue.1'],'4');
 c.signOut('blue-B');assert.throws(()=>a.exportSave());assert.throws(()=>a.get('campaign','go2.armory.1'));assert.throws(()=>a.set('campaign','go2.rescue.1','9',a.epoch));assert.equal(db.load('blue-B').revision,0);
});
test('strict validation of legacy, backups and server save; corrupt bytes never discarded',async()=>{
 const bad=JSON.stringify({...validSlot,state:'abc'}),manual=JSON.stringify(validSlot),raw=memory({'go2.save.auto':bad,'go2.save.manual':manual});
 const {a}=await create(raw);assert.equal(a.legacy.canImport,true);await a.resolveLegacy('import');
 assert.equal(a.get('campaign','go2.save.auto'),null);assert.equal(raw.getItem('go2.save.auto'),bad);assert.equal(a.get('campaign','go2.save.manual'),manual);
 for(const v of [{...validSlot,p:[1,Infinity,3]},{...validSlot,state:['0','bad','{}']},{...validSlot,keepData:{flags:null}},{...validSlot,state:['0','{"outposts":"bad"}','{}']}, {...validSlot,kit:{hp:0}}, {...validSlot,state:[null,null,'{"tiles":"abc"}']}])assert.equal(S.validateSlot(v),false);
 assert.equal(S.validateSlot({winter:'chapter:journal',date:114,arsenal:{bag:{tea:3}}}),true);
 const brokenDb=server();brokenDb.save('blue-A',0,{bad:'format'});const c=transport(brokenDb,'blue-A'),core=S.makeCore(memory(),c);
 await assert.rejects(()=>core.ready());assert.throws(()=>core.set('campaign','go2.rescue.1','1',core.epoch));assert.equal(brokenDb.load('blue-A').revision,1);
});
test('transaction and distinct branches: failed callback rolls back; export and import require acknowledged cloud write',async()=>{
 const {a,c,db}=await create(memory());a.set('campaign','go2.armory.1',bag(3),a.epoch);
 assert.throws(()=>a.transaction(()=>{a.set('campaign','go2.armory.1',bag(50),a.epoch);throw Error('cancel')}));
 assert.equal(a.get('campaign','go2.armory.1'),bag(3));
 a.select('replay');a.set('replay','go2.armory.1',bag(12),a.epoch);a.select('creative');a.set('creative','go2.armory.1',bag(15),a.epoch);a.select('campaign');
 await a.flush();assert.equal(get(db)['go2.armory.1'],bag(3));assert.equal(get(db,'blue-A','replay')['go2.armory.1'],bag(12));assert.equal(get(db,'blue-A','creative')['go2.armory.1'],bag(15));
 const token=a.epoch;assert.equal((await a.importSave('{"evil":true}')).ok,false);
 assert.equal((await a.importSave(a.exportSave())).ok,true);assert.throws(()=>a.set('campaign','go2.rescue.1','3',token));
});
test('native facade is installed before reads: one shared shell, no progression keys leak to local native storage',async()=>{
 const raw=memory({'go2.armory.1':bag(9),'other-game':'unrelated'}),db=server();
 const storage={getItem:raw.getItem,setItem:raw.setItem,removeItem:raw.removeItem,key:i=>raw.keys()[i]??null,get length(){return raw.keys().length}};
 function win(top){const w={localStorage:storage,location:{origin:'https://blue.test'},navigator:{},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},addEventListener(){},dispatchEvent(){}};w.top=top||w;return w}
 const shell=win();shell.Go2Cloud=transport(db,'blue-A');const api=S.install(shell);await api.ready();assert.equal(shell.localStorage.getItem('other-game'),'unrelated');
 assert.throws(()=>shell.localStorage.getItem('go2.armory.1'));await api.resolveLegacy('skip');
 const child=win(shell);const cp=S.install(child);assert.equal(cp.mode,'campaign');
 child.localStorage['go2.future.key']='value';child.localStorage.setItem('go2.rescue.1','3');shell.localStorage.setItem('go2.pref.resolution','50');
 assert.equal(raw.getItem('go2.future.key'),null);assert.equal(raw.getItem('go2.rescue.1'),null);assert.equal(raw.getItem('go2.pref.resolution'),'50');
 assert.equal(shell.localStorage.getItem('go2.rescue.1'),'3');assert.equal(shell.localStorage.getItem(S.KEY),null);
 await cp.flush();assert.equal(get(db)['go2.future.key'],'value');assert.equal(raw.getItem('go2.armory.1'),bag(9));
 shell.Go2Cloud.signOut('blue-B');assert.throws(()=>child.localStorage.getItem('go2.future.key'));
});
function campaign(core,hash,search='',pathname='/blue/go2/',session=memory()){
 let mode=core.activeMode;const epoch=core.epoch;
 const ls={getItem:k=>core.get(mode,k),setItem:(k,v)=>core.set(mode,k,v,epoch),removeItem:k=>core.remove(mode,k,epoch)};
 const facade={validateSlot:S.validateSlot,get mode(){return mode;},get canWrite(){return core.status.canWrite;},transaction(fn,o){const before=mode;try{return core.transaction(fn,o)}catch(e){mode=before;throw e;}},enterMode(next,{activate=false}={}){core.select(next);if(activate)mode=next;return {ok:true};}};
 const location=new URL(pathname+search+hash,'https://blue.test/');const nav=url=>location.href=new URL(url,location.href).href;location.replace=nav;
 const api=vm.runInNewContext(originalCampaign+';Campaign',{location,localStorage:ls,sessionStorage:session,history:{replaceState:(_s,_t,url)=>nav(url)},URL,URLSearchParams,document:{documentElement:{classList:{add(){},remove(){}}}},window:{addEventListener(){}},console,Go2Storage:facade,Arsenal:{state:{bag:{}}}});
 return {location,api};
}
test('actual Campaign direct stage selection uses isolated replay, canonical save untouched',async()=>{
 const db=server();db.save('blue-A',0,version({campaign:{'go2.campaign.1':'island','go2.save.auto':JSON.stringify(validSlot),'go2.armory.1':bag(3),'go2.delivery.2':'{"done":true,"next":7}'}}));
 const {a}=await create(memory(),db);const before=JSON.stringify(get(db));
 const locked=campaign(a,'#beacon');assert.equal(locked.location.hash,'#load-auto');assert.equal(JSON.stringify(get(db)),before);
 const stage=campaign(a,'#beacon','?chapterStart=select');assert.equal(stage.location.hash,'#beacon');assert.equal(a.activeMode,'replay');await a.flush();
 assert.equal(JSON.stringify(get(db)),before);assert.equal(JSON.parse(get(db,'blue-A','replay')['go2.keep.1']).eyrie.line.complete,true);a.select('campaign');
 assert.equal(a.get('campaign','go2.save.auto'),JSON.stringify(validSlot));
});
test('direct new-game URL cannot reset cloud canonical campaign, explicit one-use intent can',async()=>{
 const db=server();db.save('blue-A',0,version({campaign:{'go2.campaign.1':'island','go2.save.auto':JSON.stringify(validSlot),'go2.save.manual':JSON.stringify(validSlot),'go2.delivery.2':'{"done":true,"next":5}'}}));
 const {a}=await create(memory(),db);const session=memory(),before=JSON.stringify(get(db));
 const direct=campaign(a,'#intro:approach','?chapterStart=new','/blue/go2/winter.html',session);assert.equal(direct.location.pathname,'/blue/go2/');assert.equal(direct.location.hash,'#load-auto');assert.equal(JSON.stringify(get(db)),before);
 const issued=campaign(a,'','','/blue/go2/',session).api.newGameRoute();const url=new URL(issued,'https://blue.test');assert.ok(url.searchParams.get('go2.newToken'));
 const launch=campaign(a,url.hash,url.search,'/blue/go2/winter.html',session);assert.equal(launch.location.hash,'#intro:approach');assert.equal(a.get('campaign','go2.save.auto'),null);assert.equal(a.get('campaign','go2.campaign.1'),'winter');assert.equal(a.get('campaign','go2.save.manual'),JSON.stringify(validSlot));
 a.set('campaign','go2.winter.1','chapter:journal',a.epoch);const repeat=campaign(a,url.hash,url.search,'/blue/go2/winter.html',session);assert.equal(repeat.location.hash,'#chapter:journal');assert.equal(a.get('campaign','go2.winter.1'),'chapter:journal');
});
test('oversized/malformed future names are rejected and never fall through to native storage',async()=>{
 const raw=memory(),db=server(),native={getItem:raw.getItem,setItem:raw.setItem,removeItem:raw.removeItem,key:i=>raw.keys()[i]??null,get length(){return raw.keys().length}};
 const w={localStorage:native,location:{origin:'https://blue.test'},navigator:{},CustomEvent:class{},dispatchEvent(){},addEventListener(){}};w.top=w;w.Go2Cloud=transport(db,'blue-A');
 const store=S.install(w);await store.ready();
 for(const k of ['go2.'+'X'.repeat(130),'go2.невалидный','go2.'])assert.throws(()=>w.localStorage.setItem(k,'data'));
 assert.equal(raw.writes.length,0);
});
test('cold reconnect after confirmed transfer but before cleanup recognizes identical server content only',async()=>{
 const db=server(),old=version({campaign:{'go2.armory.1':bag(7)}});
 db.save('blue-A',0,old);
 const raw=memory({[S.OWNER]:'blue-A',[S.KEY]:JSON.stringify(old)}),{r,a}=await create(raw,db);
 assert.equal(r.legacy.needsChoice,false);assert.equal(raw.getItem(S.KEY),null);assert.equal(a.get('campaign','go2.armory.1'),bag(7));
 const other=memory({[S.OWNER]:'blue-B',[S.KEY]:JSON.stringify(old)});const b=await create(other,db);assert.equal(b.r.legacy.kind,'blocked');assert.equal(other.getItem(S.KEY),JSON.stringify(old));
});
test('source modified while the network ACK is in flight stays byte-identical to the newer local save',async()=>{
 const raw=memory({'go2.armory.1':bag(3)}),{a,c,db}=await create(raw);
 const flush=c.flush.bind(c);c.flush=async()=>{const r=await flush();raw.data.set('go2.armory.1',bag(88));return r};
 assert.equal((await a.resolveLegacy('import')).ok,true);assert.equal(get(db)['go2.armory.1'],bag(3));
 assert.equal(raw.getItem('go2.armory.1'),bag(88));assert.equal(raw.removals.length,0);
});

const coinsJournal=(n,extras={})=>JSON.stringify({tiles:[1,3],loot:{'Дублон':n,berry:4},...extras});
function coinEnvelope(n){
 const campaign={'go2.journal.1':coinsJournal(n),'go2.armory.1':bag(7)};
 for(const [slot,amount] of [['auto',73],['manual',112],['previous',51]])campaign['go2.save.'+slot]=JSON.stringify({...validSlot,state:['0','{"done":false,"med":0}',coinsJournal(amount)]});
 return version({campaign,replay:{'go2.journal.1':coinsJournal(777)},creative:{'go2.journal.1':coinsJournal(999)}});
}
function syntheticWallet(c,db,uid){
 let pending=null,lost=false,gate=null,applied=0,aura=4;
 Object.defineProperty(c,'pendingExchange',{get:()=>pending?.units??null});
 c.holdExchange=promise=>gate=promise;c.dropExchangeAck=()=>lost=true;
 c.exchange=async(units,adopt)=>{
  if(!pending){const ack=await c.flush();if(!ack.ok)return ack;
   if(gate){await gate;gate=null;}const prior=db.load(uid);const env=copy(prior.envelope);const n=S.journalDoubloons(env.branches.campaign['go2.journal.1']);
   if(n<units*10)return {ok:true,status:'insufficient',userId:uid,revision:prior.revision,envelope:env,doubloons:n,aura,rate:10};
   S.preserveWallet(env.branches.campaign,n-units*10);env.revision++;const row=db.save(uid,prior.revision,env);if(row.conflict)return {ok:false,status:'conflict'};
   aura+=units;applied++;pending={units,result:{ok:true,status:'applied',userId:uid,revision:row.revision,envelope:row.envelope,doubloons:n-units*10,aura,rate:10,delta:units,spent:units*10}};
  }
  if(lost){lost=false;throw Error('ACK unavailable');}
  const result=pending.result;await c.ready();adopt(result);pending=null;return result;
 };
 return {get aura(){return aura},get applied(){return applied}};
}
test('canonical wallet is adopted before live balance; old slots and imported exports cannot resurrect spent D',async()=>{
 const raw=memory(),db=server();db.save('blue-A',0,coinEnvelope(73));const {a,c}=await create(raw,db),wallet=syntheticWallet(c,db,'blue-A');const oldExport=a.exportSave();let live=73;
 let unlock;const wait=new Promise(r=>unlock=r);c.holdExchange(wait);const result=a.exchange(2,r=>{assert.equal(a.coins(),r.doubloons);live=r.doubloons;return true});
 assert.equal(a.status.state,'exchanging');assert.throws(()=>a.set('campaign','go2.journal.1',coinsJournal(91),a.epoch));assert.equal((await a.flush()).ok,false);
 unlock();assert.equal((await result).status,'applied');assert.equal(live,53);assert.equal(wallet.aura,6);assert.equal(wallet.applied,1);
 for(const name of ['auto','manual','previous'])assert.equal(S.journalDoubloons(JSON.parse(a.get('campaign','go2.save.'+name)).state[2]),53);
 assert.equal(a.coins('replay'),777);assert.equal(a.coins('creative'),999);
 a.set('campaign','go2.journal.1',coinsJournal(50),a.epoch);await a.flush();assert.equal(S.journalDoubloons(a.restoreJournal(coinsJournal(112),'campaign')),50);
 assert.equal(S.journalDoubloons(a.restoreJournal(null,'campaign')),50);
 assert.equal((await a.importSave(oldExport)).ok,true);assert.equal(a.coins(),50);assert.equal(S.journalDoubloons(JSON.parse(a.get('campaign','go2.save.manual')).state[2]),50);
 assert.equal(raw.writes.length,0);
});
test('lost exchange ACK keeps the mirror and stale writers locked; retry adopts exactly once',async()=>{
 const db=server();db.save('blue-A',0,coinEnvelope(73));const {a,c}=await create(memory(),db),wallet=syntheticWallet(c,db,'blue-A');let live=73;
 c.dropExchangeAck();const first=await a.exchange(2,r=>{live=r.doubloons;return true});assert.equal(first.ok,false);assert.equal(a.coins(),73);assert.equal(live,73);assert.equal(wallet.applied,1);
 assert.throws(()=>a.set('campaign','go2.journal.1',coinsJournal(73),a.epoch));assert.throws(()=>a.select('replay'));assert.equal((await a.exchange(1,()=>true)).ok,false);
 assert.equal((await a.retry()).status,'applied');assert.equal(a.coins(),53);assert.equal(live,53);assert.equal(wallet.applied,1);assert.equal(wallet.aura,6);
 a.select('creative');assert.equal((await a.exchange(1,()=>true)).ok,false);assert.equal(wallet.applied,1);
});

test('first campaign entry never erases confirmed legacy progress when only the campaign marker is absent',async()=>{
 const arms=JSON.stringify({bag:{berry:17},clips:[0,0],thermalHearts:6});
 const journal=JSON.stringify({tiles:[15],loot:{'Дублон':27}});
 const raw=memory({'go2.armory.1':arms,'go2.journal.1':journal,'go2.rescue.1':'8','go2.started':'1'});
 const {a,db}=await create(raw);assert.equal((await a.resolveLegacy('import')).ok,true);
 assert.equal(raw.getItem('go2.armory.1'),null); // the acknowledged cloud copy is now the sole source
 const run=campaign(a,'');await a.flush();
 assert.equal(get(db)['go2.armory.1'],arms);assert.equal(get(db)['go2.journal.1'],journal);
 assert.equal(get(db)['go2.rescue.1'],'8');assert.equal(get(db)['go2.campaign.1'],'island');
 assert.equal(run.api.destination(),'#arrival');
});

test('markerless winter and ambiguous inventory-only saves retain items; blank account starts winter',async()=>{
 for(const [keys,phase] of [
  [{'go2.armory.1':bag(5),'go2.winter.1':'chapter:journal'},'winter'],
  [{'go2.armory.1':bag(8)},'winter'],
  [{},'winter']
 ]){
  const db=server();db.save('blue-A',0,version({campaign:keys}));
  const {a}=await create(memory(),db);campaign(a,'');await a.flush();
  assert.equal(get(db)['go2.campaign.1'],phase);
  for(const [key,value] of Object.entries(keys))assert.equal(get(db)[key],value);
 }
});

test('a bare opening-viewed marker never gates a new or returning account as a legacy campaign',async()=>{
 for(const returning of [false,true]){
  const raw=memory({'go2.ident.v5.seen':'1','go2.music':'off',[S.LEASE]:'old tab'});
  const db=server();if(returning)db.save('blue-A',0,version({campaign:{'go2.campaign.1':'island','go2.armory.1':bag(7)}}));
  const {a,r}=await create(raw,db);
  assert.equal(r.legacy.needsChoice,false);assert.equal(r.legacy.kind,'none');
  assert.equal(a.get('campaign','go2.ident.v5.seen'),null);
  assert.equal(raw.getItem('go2.ident.v5.seen'),'1');assert.equal(raw.getItem('go2.music'),'off');
  assert.equal(raw.getItem(S.OWNER),null);assert.equal(raw.removals.length,0);
  assert.equal(db.load('blue-A').revision,returning?1:0);
 }
});

test('full reset replaces all branches, fences departing checkpoints and boots into winter',async()=>{
 const raw=memory({'go2.pref.motion':'0','go2.music':'off'}),db=server();
 db.save('blue-A',0,version({campaign:{'go2.campaign.1':'island','go2.save.manual':JSON.stringify(validSlot),
   'go2.journal.1':JSON.stringify({loot:{'Дублон':45}}),'go2.ident.v5.seen':'1'},creative:{'go2.started':'1'},replay:{}},'creative'));
 const {a}=await create(raw,db),before=a.epoch;
 const result=await a.resetProgress();
 assert.equal(result.ok,true);
 assert.throws(()=>a.set('creative','go2.started','1',before));
 assert.throws(()=>a.select('replay'));
 const {a:next}=await create(raw,db);
 assert.equal(next.activeMode,'campaign');
 assert.deepEqual(JSON.parse(next.exportSave()).branches,{campaign:{'go2.campaign.1':'winter','go2.freshStart':'1'}});
 assert.equal(next.coins(),0);
 assert.equal(raw.getItem('go2.pref.motion'),'0');
 assert.equal(raw.getItem('go2.music'),'off');
 assert.equal(db.load('blue-B').revision,0);
});
test('failed reset cannot overwrite a newer BLUE save',async()=>{
 const db=server(),{a,c}=await create(memory(),db);
 c.setOffline(true);
 assert.equal((await a.resetProgress()).ok,false);
 assert.equal(c.pending,null);
 c.setOffline(false);
 db.save('blue-A',0,version({campaign:{'go2.started':'1'}}));
 assert.equal((await a.resetProgress()).ok,false);
 assert.deepEqual(get(db),{'go2.started':'1'});
});
test('a dropped reset acknowledgement retries without restoring the previous world',async()=>{
 const {a,c,db}=await create(memory());
 a.set('campaign','go2.started','1',a.epoch);
 await a.flush();
 const send=c.flush;
 let lost=true;
 c.flush=async()=>{
   const reset=c.pending?.branches.campaign['go2.freshStart'];
   const result=await send();
   if(reset&&lost){lost=false;return {ok:false,message:'Connection lost'}}
   return result;
 };
 const token=a.epoch;
 assert.equal((await a.resetProgress()).ok,false);
 assert.throws(()=>a.set('campaign','go2.started','1',token));
 assert.equal((await a.resetProgress()).ok,true);
 assert.equal(get(db)['go2.started'],undefined);
 assert.equal(db.load('blue-A').revision,2);
});
