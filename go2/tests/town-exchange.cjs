const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(__dirname+'/../town-exchange.js','utf8');
const sandbox={};vm.runInNewContext(code,sandbox);
const T=sandbox.TownExchange;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const mock=()=>{const nodes=new Map();return {nodes,innerHTML:'',querySelector(key){if(!nodes.has(key))nodes.set(key,{textContent:'',disabled:false,onclick:null});return nodes.get(key)}};};
const state=(id='a',s='ok')=>({userId:id,state:s,canWrite:s==='ok'});
function ledger(doubloons=30,aura=2){
  let listener,active=state(),calls=[],checks=0,rejected=false,unsent=false,pending=0,live=doubloons,network=true;
  const cloud={calls,get checks(){return checks},get pendingExchange(){return pending},get live(){return live},
    state(s){active=s;listener?.(s)},setNetwork(n){network=n},
    rejectOnce(){rejected=true},rejectBeforeSend(){unsent=true},setPending(n){pending=n},
    subscribe(fn){listener=fn;fn(active);return ()=>{listener=null}},
    async exchangeStatus(){checks++;return {doubloons,aura,rate:10,valid:true,mode:'campaign',revision:4}},
    async exchange(count){calls.push(count);if(unsent){unsent=false;throw Error('not sent')}
      if(rejected){rejected=false;pending=count;throw Error('response lost')}
      pending=0;
      if(doubloons<10*count)return {ok:true,status:'insufficient',rate:10,doubloons,aura};
      doubloons-=10*count;aura+=count;live=doubloons;return {ok:true,status:'applied',rate:10,doubloons,aura,delta:count,spent:count*10}
    },
    options(extra={}){return {mode:()=> 'campaign',cloud,status:()=>cloud.exchangeStatus(),transfer:n=>cloud.exchange(n),online:()=>network,...extra}}
  };
  return cloud;
}
const btn=(r,k)=>r.querySelector('[data-'+k+']'),text=(r,k)=>btn(r,k).textContent,note=r=>r.querySelector('.exchange-status').textContent;
test('the municipal cashier is reachable on the actual ground floor only',()=>{
  const hall={i:25,name:'Ратуша',level:0,base:17.78,ruin:false},p={y:17.895};
  assert(T.near(hall,p,0,-1.49));assert(!T.near(hall,p,0,2));assert(!T.near(hall,p,0,-2.61));
  assert(!T.near({...hall,level:3},{y:20.895},0,-1.49));assert(!T.near({...hall,i:24},p,0,-1.49));assert(!T.near(null,p,0,-1.49));assert(!T.near(hall,{y:20},0,-1.49));
  const html=fs.readFileSync(__dirname+'/../index.html','utf8');
  assert.match(html,/TownExchange\.near\(h,p,\.\.\.Harbour\.local\(h,\.\.\.Nf\(p.x,p.z\)\)\)/);
  assert.match(html,/if\(e.code==="KeyE"&&!exchangeButton.hidden&&townExchangeAct\(\)\)/);
  assert.match(html,/TouchPlay.button\(exchangeButton,townExchangeAct\)/);
  assert.match(html,/transfer:n=>Go2Storage.exchange\(n,applyExchange\)/);
  assert.match(html,/if\(coins!==result.doubloons\)throw Error/);
  assert.match(html,/loot.Дублон=coins;return true/);
});
test('refuse invalid server DTO, absent backend and noncampaign modes without displaying local money',async()=>{
  for(const dto of [{doubloons:20,aura:1,rate:9},{doubloons:20.1,aura:1,rate:10},{doubloons:20,aura:-1,rate:10},{doubloons:999,aura:1,rate:10,valid:false}])assert.equal(T.balance(dto),null);
  const r=mock();T.mount(r,{mode:()=> 'campaign',cloud:null});
  assert.equal(btn(r,'confirm').disabled,true);assert.match(note(r),/не подключён/);assert.equal(text(r,'doubloons'),'—');
  const a=mock(),cloud=ledger(30);T.mount(a,cloud.options({mode:()=> 'creative'}));await tick();
  assert.equal(cloud.checks,0);assert(btn(a,'confirm').disabled);assert.match(note(a),/кампании/);
  const replay=mock();T.mount(replay,cloud.options({mode:()=> 'replay'}));await tick();assert(btn(replay,'confirm').disabled);
  const b=mock(),zero=ledger(0);T.mount(b,zero.options());await tick();
  assert(btn(b,'confirm').disabled);assert.equal(text(b,'doubloons'),'0');assert.match(note(b),/Нет 10/);
});
test('server reply adopted by application controls the only balance and AURA, no optimistic debit',async()=>{
  const cloud=ledger(30,2),r=mock(),panel=T.mount(r,cloud.options());
  await tick();assert.equal(text(r,'doubloons'),'30');assert.equal(text(r,'aura'),'2');
  btn(r,'inc').onclick();assert.equal(text(r,'spent'),'20 ◈');
  const pending=btn(r,'confirm').onclick();assert(btn(r,'confirm').disabled);assert.equal(panel.canClose(),false);await btn(r,'confirm').onclick();await pending;
  assert.deepEqual(cloud.calls,[2]);assert.equal(text(r,'doubloons'),'10');assert.equal(text(r,'aura'),'4');assert.equal(cloud.live,10);
  assert.match(note(r),/Подтверждено: −20 ◈ · \+2 AURA/);assert(btn(r,'inc').disabled);assert(panel.canClose());panel.dispose();
});
test('uncertain response is not a debit; close locked and only same quantity may retry when online',async()=>{
  const cloud=ledger(40),r=mock(),panel=T.mount(r,cloud.options());
  await tick();btn(r,'inc').onclick();cloud.rejectOnce();await btn(r,'confirm').onclick();
  assert.match(note(r),/не подтвердил итог/);assert(btn(r,'inc').disabled&&btn(r,'dec').disabled);assert.equal(text(r,'aura'),'2');assert(!panel.canClose());
  cloud.setNetwork(false);cloud.state(state('a','offline'));assert(btn(r,'confirm').disabled);assert.equal(text(r,'aura'),'2');
  cloud.setNetwork(true);cloud.state(state('a','error'));assert.equal(btn(r,'confirm').disabled,false);await btn(r,'confirm').onclick();
  assert.deepEqual(cloud.calls,[2,2]);assert.equal(text(r,'doubloons'),'20');assert.equal(text(r,'aura'),'4');assert(panel.canClose());
});
test('preflight failure before submission is not an uncertain debit and can close safely',async()=>{
  const cloud=ledger(30),r=mock(),panel=T.mount(r,cloud.options());await tick();
  cloud.rejectBeforeSend();await btn(r,'confirm').onclick();assert(panel.canClose());assert.equal(text(r,'doubloons'),'—');assert(!btn(r,'refresh').disabled);
});
test('a late response from an old account cannot show balances or confirm a different account',async()=>{
  const cloud=ledger(40),r=mock();let finish;
  cloud.exchangeStatus=()=>new Promise(resolve=>{finish=resolve});T.mount(r,cloud.options());
  const old=finish;cloud.state(state('b'));const current=finish;
  old({doubloons:1000,aura:500,rate:10,mode:'campaign'});await tick();assert.equal(text(r,'doubloons'),'—');assert(btn(r,'confirm').disabled);
  current({doubloons:10,aura:0,rate:10,mode:'campaign'});await tick();assert.equal(text(r,'doubloons'),'10');assert.equal(text(r,'aura'),'0');assert(!btn(r,'confirm').disabled);
});
test('reopened panel adopts unresolved quantity from account-bound transport',async()=>{
  const cloud=ledger(60,0),r=mock();cloud.setPending(3);const panel=T.mount(r,cloud.options());await tick();
  assert(btn(r,'inc').disabled&&btn(r,'dec').disabled);assert.equal(text(r,'count'),'3');assert(!btn(r,'confirm').disabled);assert.match(note(r),/прошлого обмена/);assert(!panel.canClose());
  await btn(r,'confirm').onclick();assert.deepEqual(cloud.calls,[3]);assert.equal(text(r,'doubloons'),'30');assert(panel.canClose());
});
test('refusal shows canonical balance, cap matches backend, conflict suspends further exchange',async()=>{
  const cloud=ledger(20000000,5),r=mock();T.mount(r,cloud.options());await tick();
  btn(r,'max').onclick();assert.equal(Number(text(r,'count').replace(/\s/g,'')),1000000);assert(btn(r,'inc').disabled);
  cloud.exchange=async count=>({ok:true,status:'insufficient',rate:10,doubloons:8,aura:5});
  await btn(r,'confirm').onclick();assert.equal(text(r,'doubloons'),'8');assert.equal(text(r,'aura'),'5');assert(btn(r,'confirm').disabled);assert.match(note(r),/Недостаточно/);
  cloud.exchangeStatus=async()=>({doubloons:40,aura:5,rate:10,mode:'campaign'});await btn(r,'refresh').onclick();
  cloud.exchange=async()=>({ok:false,status:'conflict',rate:10,doubloons:22,aura:9});
  await btn(r,'confirm').onclick();assert.equal(text(r,'doubloons'),'—');assert(btn(r,'confirm').disabled);assert.match(note(r),/другом устройстве/);
});

test('outer cloud gate recovery clears the old retry action without issuing a second debit',async()=>{
  const cloud=ledger(41,2),r=mock(),panel=T.mount(r,cloud.options());await tick();
  btn(r,'inc').onclick();
  // Wrapper failure is a resolved ok:false DTO, not necessarily a throw.
  const real=cloud.exchange;cloud.exchange=async n=>{cloud.setPending(n);return {ok:false,status:'error'}};
  await btn(r,'confirm').onclick();assert(!panel.canClose());assert.equal(btn(r,'confirm').textContent,'Повторить обмен');
  cloud.exchange=real;await cloud.exchange(2); // same outstanding operation resolved by outer gate
  cloud.state(state());await tick();
  assert(panel.canClose());assert.equal(btn(r,'confirm').textContent,'Обменять');
  assert.equal(text(r,'doubloons'),'21');assert.equal(text(r,'aura'),'4');assert.deepEqual(cloud.calls,[2]);
});
