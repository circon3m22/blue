const {test}=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../cloud-store.js');
const A='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const config={url:'https://blue.example',key:'sb_publishable_test',storageKey:'fixture-auth'};
const save=n=>({format:'KNOPIK-GO2-SAVE',version:2,mode:'campaign',branches:{campaign:{'go2.journal.1':JSON.stringify({loot:{'Дублон':n}})}}});
const session=id=>({user:{id,email:'gazan@knopik.local'},access_token:'e30.'+Buffer.from(JSON.stringify({sub:id})).toString('base64url')+'.fixture'});
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
const fixture=({initial=null,rev=0,delay=0,verifiedEmail='gazan@knopik.local',authorizePlay}={})=>{
 let id=A,net=true,sub,serial=0,verify=0;
 const users=new Map([[A,{revision:rev,save:initial}],[B,{revision:0,save:null}]]);
 const receipts=new Map(),swaps=new Map(),wire=[],events=new Map(),wallets=new Map([[A,9],[B,6]]);
 const coin=state=>JSON.parse(state.save?.branches?.campaign?.['go2.journal.1']||'{}').loot?.['Дублон']??0;
 let hook=null,after=null,authHook=null;
 const host={navigator:{get onLine(){return net}},addEventListener(n,f){events.set(n,f)},removeEventListener(n){events.delete(n)}};
 const auth={
   async getSession(){if(authHook)await authHook();return {data:{session:id?session(id):null}}},
   async getUser(token){verify++;const user=decodeToken(token);return {data:{user:{id:user,email:verifiedEmail}}}},
   onAuthStateChange(fn){sub=fn;return{data:{subscription:{unsubscribe(){sub=null}}}}}
 };
 function decodeToken(token){return JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).sub}
 const read=()=>id?JSON.stringify(session(id)):null;
 const storage={getItem(key){assert.equal(key,config.storageKey);return read()},setItem(){throw Error('progress persistence forbidden')},removeItem(){throw Error('progress persistence forbidden')}};
 const fetcher=async(url,init)=>{
   assert.equal(init.cache,'no-store');const clientId=decodeToken(init.headers.Authorization.slice(7));
   assert.equal(init.headers.apikey,config.key);assert.equal(new URL(url).origin,'https://blue.example');
   const name=url.split('/').at(-1),args=JSON.parse(init.body);wire.push({name,clientId,args});
   if(hook)await hook({name,clientId,args});
   let row;
   const state=users.get(clientId);
   if(name==='blue_go2_load')row=structuredClone(state);
   else if(name==='blue_go2_save'){
     const key=clientId+':'+args.p_request_id;
     if(receipts.has(key)){const old=receipts.get(key);assert.deepEqual(old.payload,args);row={...structuredClone(old.row),fresh:false}}
     else if(state.revision!==args.p_expected_revision)row={status:'conflict',...structuredClone(state)};
     else{state.revision++;state.save=structuredClone(args.p_save);row={status:'applied',fresh:true,...structuredClone(state)};receipts.set(key,{payload:structuredClone(args),row:structuredClone(row)})}
   }else if(name==='get_go2_exchange_status')row={rate:10,doubloons:coin(state),aura:wallets.get(clientId),revision:state.revision,mode:state.save?.mode??null,valid:true};
   else if(name==='exchange_go2_doubloons'){
     const key=clientId+':'+args.p_request_id;
     const snapshot=()=>({...structuredClone(state),doubloons:coin(state),aura:wallets.get(clientId),rate:10,exchange_id:args.p_request_id});
     if(swaps.has(key)){const prior=swaps.get(key);assert.deepEqual(prior.args,args);row={...prior.effect,...snapshot(),fresh:false}}
     else if(state.revision!==args.p_expected_revision)row={status:'conflict',delta:0,spent:0,...snapshot()};
     else{
       let effect={status:'applied',delta:args.p_units,spent:10*args.p_units};
       if(state.save?.mode!=='campaign')effect={status:'not_campaign',delta:0,spent:0};
       else if(coin(state)<effect.spent)effect={status:'insufficient',delta:0,spent:0};
       else{
         const next=structuredClone(state.save),journal=JSON.parse(next.branches.campaign['go2.journal.1']);journal.loot['Дублон']-=effect.spent;
         next.branches.campaign['go2.journal.1']=JSON.stringify(journal);next.revision=(next.revision||0)+1;
         state.revision++;state.save=next;wallets.set(clientId,wallets.get(clientId)+effect.delta);effect.applied_revision=state.revision;
       }
       swaps.set(key,{args:structuredClone(args),effect});row={...effect,...snapshot(),fresh:true};
     }
   }else throw Error(name);
   if(delay)await new Promise(r=>setTimeout(r,delay));
   if(after)await after({name,clientId,args,row});
   return {ok:true,status:200,json:async()=>structuredClone(row)};
 };
 let cloud=create({config,client:{auth},storage,host,fetch:fetcher,uuid:()=>String(++serial),debounce:100000,timeout:5000,authorizePlay});
 const controls={cloud,users,wire,events,wallets,get swapCount(){return swaps.size},get verify(){return verify},get receiptCount(){return receipts.size},setHook(fn){hook=fn},setAfter(fn){after=fn},setAuthHook(fn){authHook=fn},
  changeId(next,event=true){id=next;if(event){sub?.(id?'SIGNED_IN':'SIGNED_OUT',id?session(id):null);events.get('storage')?.({key:config.storageKey})}},
  offline(){net=false;events.get('offline')?.()},online(){net=true},close(){cloud.close()}};
 return controls;
};
test('cold launch validates account on server and pulls authoritative save, no local progress reads or writes',async()=>{const f=fixture({initial:save(7),rev:9});try{const result=await f.cloud.ready();assert.deepEqual(result,{userId:A,revision:9,envelope:save(7)});assert.equal(f.verify,1);assert.equal(f.wire.length,1);assert.equal(f.wire[0].clientId,A);assert.equal(f.cloud.status.canWrite,true)}finally{f.close()}});
test('no BLUE auth fails closed without issuing RPC',async()=>{const f=fixture();try{f.changeId(null);await assert.rejects(f.cloud.ready(),{code:'signedout'});assert.equal(f.wire.length,0);assert.equal(f.cloud.status.state,'signedout');assert.equal(f.cloud.status.userId,null)}finally{f.close()}});
test('local edits coalesce; in-flight edit preserves latest snapshot, CAS never skips revision',async()=>{const f=fixture();try{
 await f.cloud.ready();const first=defer(),started=defer();f.setHook(async({name,args})=>{if(name==='blue_go2_save'&&args.p_expected_revision===0){started.resolve();await first.promise}});
 f.cloud.enqueue(save(1));f.cloud.enqueue(save(2));const flushing=f.cloud.flush();await started.promise;f.cloud.enqueue(save(3));f.cloud.enqueue(save(4));first.resolve();
 const result=await flushing;assert.deepEqual(result.envelope,save(4));assert.equal(result.revision,2);assert.equal(f.receiptCount,2);assert.equal(f.users.get(A).revision,2);assert.deepEqual(f.wire.filter(q=>q.name==='blue_go2_save').map(q=>q.args.p_save),[save(2),save(4)]);
 }finally{f.close()}});
test('lost response after commit retries identical request id, then drains newer pending edits',async()=>{const f=fixture();try{
 await f.cloud.ready();let dropped=false;f.setAfter(({name})=>{if(!dropped&&name==='blue_go2_save'){dropped=true;throw Error('connection lost')}});
 f.cloud.enqueue(save(8));assert.equal((await f.cloud.flush()).ok,false);assert.equal(f.cloud.status.state,'error');assert.equal(f.users.get(A).revision,1);
 f.cloud.enqueue(save(9));const result=await f.cloud.flush();assert.equal(result.ok,true);assert.equal(result.revision,2);assert.deepEqual(result.envelope,save(9));
 const writes=f.wire.filter(q=>q.name==='blue_go2_save');assert.equal(writes.length,3);assert.deepEqual(writes[1].args,writes[0].args);assert.equal(f.receiptCount,2);
 }finally{f.close()}});
test('offline progression cannot be reported saved and recoverable queue stays only in memory',async()=>{const f=fixture();try{
 await f.cloud.ready();f.offline();assert.equal(f.cloud.status.canWrite,false);f.cloud.enqueue(save(6));assert.equal((await f.cloud.flush()).ok,false);assert.equal(f.wire.length,1);f.online();
 const reply=await f.cloud.flush();assert.ok(reply.ok);assert.deepEqual(reply.envelope,save(6))
 }finally{f.close()}});
test('another device changes CAS version: stop instead of overwriting newer progress',async()=>{const f=fixture({initial:save(5),rev:1});try{
 await f.cloud.ready();f.users.set(A,{save:save(12),revision:2});f.cloud.enqueue(save(6));assert.equal((await f.cloud.flush()).ok,false);
 assert.equal(f.cloud.status.state,'readonly');assert.equal(f.cloud.status.canWrite,false);assert.deepEqual(f.users.get(A).save,save(12));assert.throws(()=>f.cloud.enqueue(save(20)),{code:'readonly'});
 }finally{f.close()}});
test('silent account replacement before any request never submits old envelope using new bearer',async()=>{const f=fixture();try{
 await f.cloud.ready();f.cloud.enqueue(save(5));f.changeId(B,false);assert.equal((await f.cloud.flush()).ok,false);assert.equal(f.wire.length,1);assert.deepEqual(f.users.get(B),{revision:0,save:null});assert.equal(f.cloud.status.userId,null);
 }finally{f.close()}});
test('account switch while getSession is pending: no write to either account',async()=>{const f=fixture();try{
 await f.cloud.ready();const gate=defer(),entered=defer();f.setAuthHook(async()=>{entered.resolve();await gate.promise});
 f.cloud.enqueue(save(8));const task=f.cloud.flush();await entered.promise;f.changeId(B);gate.resolve();assert.equal((await task).ok,false);assert.equal(f.wire.length,1);assert.deepEqual(f.users.get(B),{revision:0,save:null});assert.equal(f.cloud.status.state,'signedout');
 }finally{f.close()}});
test('account change during network write pins old JWT and discards stale response; never exposes old draft',async()=>{const f=fixture();try{
 await f.cloud.ready();const gate=defer(),entered=defer();f.setAfter(async({name})=>{if(name==='blue_go2_save'){entered.resolve();await gate.promise}});
 f.cloud.enqueue(save(3));const task=f.cloud.flush();await entered.promise;f.changeId(B);gate.resolve();
 const reply=await task;assert.equal(reply.ok,false);assert.equal(reply.userId,null);assert.equal(reply.envelope,null);assert.equal(f.wire.at(-1).clientId,A);assert.deepEqual(f.users.get(B),{revision:0,save:null});await assert.rejects(f.cloud.ready(),{code:'signedout'});
 }finally{f.close()}});
test('retry without dirty changes checks server before telling play to resume',async()=>{const f=fixture();try{
 await f.cloud.ready();f.offline();assert.equal(f.cloud.status.state,'offline');f.online();
 f.setHook(({name})=>{if(name==='blue_go2_load')throw Error('server still offline')});assert.equal((await f.cloud.flush()).ok,false);
 assert.equal(f.cloud.status.canWrite,false);f.setHook(null);assert.ok((await f.cloud.flush()).ok);assert.equal(f.cloud.status.canWrite,true)
 }finally{f.close()}});
test('a replayed save receipt does not revive stale progress after another device advances',async()=>{const f=fixture();try{
 await f.cloud.ready();let dropped=false;f.setAfter(({name})=>{if(!dropped&&name==='blue_go2_save'){dropped=true;throw Error('network')}});
 f.cloud.enqueue(save(5));assert.equal((await f.cloud.flush()).ok,false);
 f.users.set(A,{save:save(60),revision:2});assert.equal((await f.cloud.flush()).ok,false);
 assert.equal(f.cloud.status.state,'readonly');assert.equal(f.cloud.status.canWrite,false);assert.deepEqual(f.users.get(A),{save:save(60),revision:2})
 }finally{f.close()}});

test('pending debounce is marked unconfirmed before the first network write',async()=>{const f=fixture();try{
 await f.cloud.ready();f.cloud.enqueue(save(5));assert.equal(f.cloud.status.state,'saving');assert.equal(f.cloud.status.canWrite,true);assert.equal(f.wire.length,1);
 await f.cloud.flush();assert.equal(f.cloud.status.state,'ok');assert.equal(f.wire.length,2);
 }finally{f.close()}});
test('exchange status flushes prior campaign earnings, shows server-derived ledger and revision',async()=>{const f=fixture({initial:save(30),rev:7});try{
 await f.cloud.ready();f.cloud.enqueue(save(47));const r=await f.cloud.exchangeStatus();assert.deepEqual(r,{rate:10,doubloons:47,aura:9,revision:8,mode:'campaign',valid:true,available:true});
 assert.deepEqual(f.wire.map(x=>x.name),['blue_go2_load','blue_go2_save','get_go2_exchange_status']);
 }finally{f.close()}});
test('exchange is an atomic save-CAS fence: no old enqueue/flush/refresh until synchronous adoption',async()=>{const f=fixture({initial:save(37),rev:1});try{
 await f.cloud.ready();f.cloud.enqueue(save(42));const gate=defer(),entered=defer();f.setHook(async({name})=>{if(name==='exchange_go2_doubloons'){entered.resolve();await gate.promise}});
 let adopted=0,live=42;const states=[];const unsub=f.cloud.subscribe(s=>states.push(s));
 const task=f.cloud.exchange(2,r=>{assert.equal(f.cloud.status.canWrite,false);assert.equal(f.cloud.status.state,'exchanging');assert.throws(()=>f.cloud.enqueue(save(live)),{code:'pending'});live=r.doubloons;adopted++;return true});
 await entered.promise;assert.equal(f.cloud.pendingExchange,2);assert.equal(f.cloud.status.canWrite,false);
 assert.throws(()=>f.cloud.enqueue(save(42)),{code:'pending'});assert.equal((await f.cloud.flush()).envelope,null);assert.equal((await f.cloud.refresh()).ok,false);
 assert.equal(f.cloud.exchange(2,()=>assert.fail('duplicate adoption')),task);await assert.rejects(f.cloud.exchange(1,()=>{}),{code:'pending'});
 gate.resolve();const result=await task;assert.equal(result.ok,true);assert.equal(result.status,'applied');assert.equal(result.revision,3);assert.equal(result.applied_revision,3);assert.equal(live,22);assert.equal(adopted,1);
 assert.equal(f.cloud.status.canWrite,true);assert.equal(f.cloud.pendingExchange,null);assert.equal(f.wallets.get(A),11);
 const op=f.wire.find(x=>x.name==='exchange_go2_doubloons');assert.deepEqual(Object.keys(op.args).sort(),['p_expected_revision','p_request_id','p_units']);assert.equal(op.args.p_expected_revision,2);
 f.cloud.enqueue(save(live+1));const saved=await f.cloud.flush();assert.equal(saved.revision,4);assert.equal(JSON.parse(saved.envelope.branches.campaign['go2.journal.1']).loot['Дублон'],23);
 unsub();assert.ok(states.some(s=>s.state==='exchanging'&&!s.canWrite))
 }finally{f.close()}});
test('lost exchange ACK locks ordinary save/refresh, retry exact UUID/revision and original adoption only',async()=>{const f=fixture({initial:save(37),rev:2});try{
 await f.cloud.ready();let dropped=false,adopted=0;
 f.setAfter(({name})=>{if(!dropped&&name==='exchange_go2_doubloons'){dropped=true;throw Error('network')}});
 await assert.rejects(f.cloud.exchange(2,()=>{adopted++}),{code:'network'});
 assert.equal(f.cloud.status.canWrite,false);assert.equal(f.cloud.pendingExchange,2);assert.equal(f.wallets.get(A),11);
 f.offline();f.online();f.events.get('online')?.();
 const count=f.wire.length;assert.equal((await f.cloud.refresh()).ok,false);assert.equal(f.wire.length,count);
 assert.throws(()=>f.cloud.enqueue(save(37)),{code:'pending'});assert.equal((await f.cloud.flush()).ok,false);await assert.rejects(f.cloud.exchange(1,()=>{}),{code:'pending'});
 const result=await f.cloud.exchange(2,()=>assert.fail('must keep original live callback'));
 assert.equal(result.fresh,false);assert.equal(result.doubloons,17);assert.equal(adopted,1);assert.equal(f.swapCount,1);assert.equal(f.wallets.get(A),11);
 const writes=f.wire.filter(q=>q.name==='exchange_go2_doubloons');assert.deepEqual(writes[1].args,writes[0].args);assert.ok(f.cloud.status.canWrite);
 }finally{f.close()}});
test('receipt that already exchanged before a newer-device save must not adopt a newer world into the running game',async()=>{const f=fixture({initial:save(37),rev:2});try{
 await f.cloud.ready();let dropped=false;
 f.setAfter(({name})=>{if(!dropped&&name==='exchange_go2_doubloons'){dropped=true;throw Error('lost ACK')}});
 await assert.rejects(f.cloud.exchange(2,()=>assert.fail('adopted before ACK')));
 f.users.set(A,{save:save(99),revision:4});
 const result=await f.cloud.exchange(2,()=>assert.fail('stale callback'));assert.equal(result.ok,false);assert.equal(result.status,'conflict');assert.equal(result.transactionApplied,true);assert.equal(result.envelope,null);assert.equal(f.wallets.get(A),11);assert.equal(f.swapCount,1);assert.equal(f.cloud.status.state,'readonly');
 }finally{f.close()}});
test('CAS conflict before exchange prevents debit; creative/replay refused by server; insufficient releases without adoption',async()=>{for(const scenario of ['other','creative','replay','insufficient']){
 const initial=save(scenario==='insufficient'?8:47);if(scenario==='creative'||scenario==='replay')initial.mode=scenario;
 const f=fixture({initial,rev:1});try{
 await f.cloud.ready();if(scenario==='other')f.setHook(({name})=>{if(name==='exchange_go2_doubloons')f.users.set(A,{save:save(99),revision:2})});
 const result=await f.cloud.exchange(2,()=>assert.fail('no applied transaction'));
 if(scenario==='other'){assert.equal(result.status,'conflict');assert.equal(f.cloud.status.state,'readonly')}
 else{assert.equal(result.status,scenario==='insufficient'?'insufficient':'not_campaign');assert.equal(result.ok,true);assert.equal(f.cloud.status.canWrite,true)}
 assert.equal(f.wallets.get(A),9);
 }finally{f.close()}
}});
test('if live mirror callback fails, transaction remains committed but stale game freezes readonly; no second transaction',async()=>{const f=fixture({initial:save(37),rev:2});try{
 await f.cloud.ready();const r=await f.cloud.exchange(1,()=>{throw Error('live closure changed')});
 assert.equal(r.status,'conflict');assert.equal(r.transactionApplied,true);assert.equal(f.cloud.status.canWrite,false);assert.equal(f.cloud.status.state,'readonly');assert.equal(f.wallets.get(A),10);
 await assert.rejects(f.cloud.exchange(1,()=>{}),{code:'readonly'});assert.equal(f.swapCount,1);
 }finally{f.close()}});
test('account replacement during pending currency request never applies response/live closure to new account',async()=>{const f=fixture({initial:save(47),rev:2});try{
 await f.cloud.ready();const gate=defer(),entered=defer();
 f.setAfter(async({name})=>{if(name==='exchange_go2_doubloons'){entered.resolve();await gate.promise}});
 const task=f.cloud.exchange(1,()=>assert.fail('cannot adopt on new account'));await entered.promise;f.changeId(B);gate.resolve();
 await assert.rejects(task,{code:'signedout'});assert.equal(f.cloud.status.userId,null);assert.equal(f.cloud.status.state,'signedout');assert.equal(f.wallets.get(B),6);assert.equal(f.users.get(B).revision,0);assert.equal(f.wire.at(-1).clientId,A);
 }finally{f.close()}});
test('failed save CAS blocks exchange before any wallet request and readonly remains sticky',async()=>{const f=fixture({initial:save(37),rev:2});try{
 await f.cloud.ready();f.cloud.enqueue(save(45));f.users.set(A,{save:save(99),revision:3});
 await assert.rejects(f.cloud.exchange(1,()=>{}));assert.equal(f.cloud.status.state,'readonly');assert.equal(f.cloud.status.canWrite,false);
 assert.equal(f.wire.filter(q=>q.name==='exchange_go2_doubloons').length,0);assert.equal(f.wallets.get(A),9)
 }finally{f.close()}});
test('fresh exchange receipt is checked against current head before live adoption',async()=>{const f=fixture({initial:save(37),rev:2});try{
 await f.cloud.ready();f.setAfter(({name})=>{if(name==='exchange_go2_doubloons')f.users.set(A,{save:save(52),revision:4})});
 const result=await f.cloud.exchange(1,()=>assert.fail('fresh ack was stale in transit'));
 assert.equal(result.status,'conflict');assert.equal(result.transactionApplied,true);assert.equal(f.cloud.status.state,'readonly');assert.equal(f.wallets.get(A),10);await assert.rejects(f.cloud.ready(),{code:'readonly'});
 }finally{f.close()}});

test('preload permits download but denies verified non-reviewer before fetching or writing any save',async()=>{
 const source=require('node:fs').readFileSync(require.resolve('../../launcher/go2-access.js'),'utf8');
 const access=require('node:vm').runInNewContext(source.replace(/const audience='[^']+';/,"const audience='preload';")+';BlueGo2Access',{});
 const f=fixture({initial:save(7),rev:9,verifiedEmail:'ordinary@example.test',authorizePlay:access.canPlay});
 try{
   assert.equal(access.canInstall({id:A,email:'ordinary@example.test'}),true);
   assert.equal(access.canPlay({id:A,email:'ordinary@example.test'}),false);
   // The fake browser session claims to be Gazan, but getUser() verifies
   // another account email. Local session metadata never grants access.
   await assert.rejects(f.cloud.ready(),{code:'prelaunch'});
   assert.equal(f.verify,1);assert.equal(f.wire.length,0);
   assert.equal(f.cloud.status.canWrite,false);
   assert.throws(()=>f.cloud.enqueue(save(999)),{code:'readonly'});
   assert.deepEqual(f.users.get(A),{save:save(7),revision:9});
 }finally{f.close()}
});
test('verified reviewer can enter during preload; blocked/missing policy never hydrates',async()=>{
 const source=require('node:fs').readFileSync(require.resolve('../../launcher/go2-access.js'),'utf8');
 const access=require('node:vm').runInNewContext(source.replace(/const audience='[^']+';/,"const audience='preload';")+';BlueGo2Access',{});
 const reviewer=fixture({verifiedEmail:'GAZAN@KNOPIK.LOCAL',authorizePlay:access.canPlay});
 try{await reviewer.cloud.ready();assert.equal(reviewer.wire.length,1);assert.equal(reviewer.cloud.status.canWrite,true)}
 finally{reviewer.close()}
 const missing=fixture({authorizePlay:async()=>{throw Object.assign(Error('Missing policy'),{code:'policy'})}});
 try{await assert.rejects(missing.cloud.ready(),{code:'policy'});assert.equal(missing.wire.length,0);assert.equal(missing.cloud.status.canWrite,false)}
 finally{missing.close()}
});
test('identity change while fresh release policy is pending cannot load another account',async()=>{
 const when=defer(),started=defer();
 const f=fixture({authorizePlay:async()=>{started.resolve();await when.promise;return true}});
 try{const task=f.cloud.ready();await started.promise;f.changeId(B);when.resolve();await assert.rejects(task,{code:'signedout'});assert.equal(f.wire.length,0);}
 finally{f.close()}
});
