// Synthetic local database only: no production credentials, users, network or RPC writes.
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
const repo=new URL('../migrations/',import.meta.url);
const db=new PGlite();
await db.waitReady;
const q=async(s,p=[])=> (await db.query(s,p)).rows;
const exec=async(s)=>db.exec(s);
await exec(`
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create function auth.jwt() returns jsonb language sql stable as $$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$$;
grant usage on schema auth to anon,authenticated,service_role;
grant execute on function auth.uid(),auth.jwt() to anon,authenticated,service_role;
insert into auth.users values ('11111111-1111-4111-8111-111111111111'),('22222222-2222-4222-8222-222222222222');
alter default privileges grant execute on functions to anon,authenticated,service_role;
alter default privileges grant all on tables to anon,authenticated,service_role;
`);
for (const migration of ['20261212040600_blue_cloud_aura.sql','20261231033904_blue_go2_cloud.sql','20261231035032_blue_go2_campaign_exchange.sql']) {
  await exec(await readFile(new URL(migration,repo),'utf8'));
  console.log('applied synthetic', migration);
}
console.log(await q('select version()'));
let seq=0,passed=0;
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const id=()=> ('00000000-0000-4000-8000-'+(++seq).toString().padStart(12,'0'));
const J=(n)=>JSON.stringify({tiles:[1,2],loot:{'Дублон':n,'Перо':4},flag:[7,8]});
const slot=(n,place)=>JSON.stringify({schema:2,p:[1,2,3],date:123,place,state:['15',null,J(n)],storyJournal:'{}'});
const save={format:'KNOPIK-GO2-SAVE',version:2,revision:17,mode:'campaign',
  branches:{campaign:{'go2.journal.1':J(35),'go2.save.auto':slot(60,'auto'),'go2.save.manual':slot(5,'manual'),
    'go2.save.previous':slot(100,'previous'),'go2.ident.v5.seen':'1'},creative:{'go2.journal.1':J(9999)},replay:{'go2.journal.1':J(8888)}},savedAt:1,writer:'test'};
const D=(s)=>JSON.parse(s.branches.campaign['go2.journal.1']).loot['Дублон'];
const slotD=(s,k)=>JSON.parse(JSON.parse(s.branches.campaign[k]).state[2]).loot['Дублон'];
const keys=['go2.save.auto','go2.save.manual','go2.save.previous'];
const expect=(name,condition)=>{if(!condition)throw Error('FAILED '+name); console.log('PASS',name);passed++};
const deny=async(name,sql,params=[],code='42501')=>{let e;try{await q(sql,params)}catch(ex){e=ex};expect(name,e?.code===code)};
const value=async(sql,params=[])=> (await q(sql,params))[0]?.value;
const login=async(role,uid='',claims={})=>{await exec('reset role');await q('select set_config(\'request.jwt.claim.sub\',$1,false)',[uid]);await q('select set_config(\'request.jwt.claims\',$1,false)',[JSON.stringify(claims)]);await exec('set role '+role)};
const load=()=>value('select public.blue_go2_load() as value');
const write=(rev,rid,payload=save)=>value('select public.blue_go2_save($1,$2,$3::jsonb) as value',[rev,rid,JSON.stringify(payload)]);
const status=()=>value('select public.get_go2_exchange_status() as value');
const exchange=(units,rid,rev)=>value('select public.exchange_go2_doubloons($1,$2,$3) as value',[units,rid,rev]);
const aura=(uid)=>value('select public.blue_aura_wallet($1) as value',[uid]);
await login('anon');
await deny('anon cannot read exchange status','select public.get_go2_exchange_status()');
await deny('anon cannot exchange','select public.exchange_go2_doubloons(1,$1,0)',[id()]);
await login('authenticated','','');
await deny('auth role without identity blocked','select public.get_go2_exchange_status()');
await login('authenticated',A,{is_anonymous:true});
await deny('anonymous auth user blocked','select public.exchange_go2_doubloons(1,$1,0)',[id()]);
await login('authenticated',A);
expect('no save cannot exchange',(await exchange(1,id(),0)).status==='invalid_save');
expect('no existing wallet/grant',(await aura(A))===0);
const first=id(); let result=await write(0,first);
expect('campaign progress saved with 35 doubloons',D(result.save)===35&&result.revision===1);
result=await status();expect('reads canonical balance and wallet',result.doubloons===35&&result.aura===0&&result.revision===1&&result.mode==='campaign'&&result.valid);
await deny('old save request UUID cannot become exchange','select public.exchange_go2_doubloons(1,$1,1)',[first],'22023');
await deny('invalid negative units denied','select public.exchange_go2_doubloons(-1,$1,1)',[id()],'22023');
const tooMuch=id();
expect('insufficient rejects without debit', (await exchange(4,tooMuch,1)).status==='insufficient'&&(await load()).revision===1&&(await aura(A))===0);
const stale=id();
expect('stale device cannot convert', (await exchange(2,stale,0)).status==='conflict'&&(await status()).doubloons===35);
const x=id(), paid=await exchange(2,x,1);
expect('atomic 10:1 debit and credit', paid.status==='applied'&&paid.aura===2&&paid.delta===2&&paid.spent===20&&paid.doubloons===15&&paid.revision===2&&paid.applied_revision===2&&paid.fresh);
expect('current canonical cloud journal debited',D((await load()).save)===15);
expect('all three campaign snapshots have same remaining D',keys.every(k=>slotD(paid.save,k)===15));
expect('slot and journal unrelated data preserved',keys.every((k)=>JSON.parse(paid.save.branches.campaign[k]).place===JSON.parse(save.branches.campaign[k]).place&&JSON.parse(JSON.parse(paid.save.branches.campaign[k]).state[2]).loot['Перо']===4)&&JSON.parse(paid.save.branches.campaign['go2.journal.1']).loot['Перо']===4);
expect('creative/replay branches unchanged',JSON.stringify(paid.save.branches.creative)===JSON.stringify(save.branches.creative)&&JSON.stringify(paid.save.branches.replay)===JSON.stringify(save.branches.replay));
let retry=await exchange(2,x,1);
expect('lost ACK same request replays without new debit',retry.fresh===false&&retry.applied_revision===2&&retry.revision===2&&retry.doubloons===15&&retry.aura===2&&retry.delta===2);
await deny('replay changed units blocked','select public.exchange_go2_doubloons(1,$1,1)',[x],'22023');
await deny('replay changed expected revision blocked','select public.exchange_go2_doubloons(2,$1,2)',[x],'22023');
await deny('legacy generic RPC cannot mint GO2 action',"select public.blue_aura_apply($1,$2,'go2_exchange','',1)",[A,id()],'22023');
await deny('legacy generic operation cannot reuse exchange UUID',"select public.blue_aura_apply($1,$2,'go_exchange','',1)",[A,x],'22023');
const legacyID=id(); await value("select public.blue_aura_apply($1,$2,'go_exchange','',1) as value",[A,legacyID]);
await deny('exchange cannot reuse legacy generic UUID','select public.exchange_go2_doubloons(1,$1,2)',[legacyID],'22023');
expect('old cloud save CAS rejected', (await write(1,id(),save)).status==='conflict'&&D((await load()).save)===15);
const restored={...paid.save,branches:{...paid.save.branches,campaign:{...paid.save.branches.campaign,'go2.journal.1':JSON.parse(paid.save.branches.campaign['go2.save.manual']).state[2]}}};
expect('normal old manual slot restore cannot resurrect redeemed D',(await write(2,id(),restored)).status==='applied'&&D((await load()).save)===15);
retry=await exchange(2,x,1);
expect('late ACK includes current head and original debit revision',retry.fresh===false&&retry.applied_revision===2&&retry.revision===3&&retry.aura===3&&retry.doubloons===15&&retry.delta===2);
const compete1=id(),compete2=id();
const raced=await Promise.all([exchange(1,compete1,3),exchange(1,compete2,3)]);
expect('two-device same revision: only one debit accepted',raced.filter(r=>r.status==='applied').length===1&&raced.filter(r=>r.status==='conflict').length===1&&(await status()).doubloons===5&&(await aura(A))===4);
expect('failed original insufficient request stays insufficient on replay',(await exchange(4,tooMuch,1)).status==='insufficient');
let head=await load();
const winter={winter:'intro:approach',date:456,place:'Old winter'};
const setFunds=(s,n)=>({...s,branches:{...s.branches,campaign:{...s.branches.campaign,'go2.journal.1':J(n)}}});
const winterSave=setFunds({...head.save,branches:{...head.save.branches,campaign:{...head.save.branches.campaign,'go2.save.manual':JSON.stringify(winter),'go2.save.previous':JSON.stringify({p:[1,2,3],state:['15',null,null],date:1})}}},20);
result=await write(head.revision,id(),winterSave);
const winPay=await exchange(1,id(),result.revision);
expect('winter snapshot preserved and missing island journal normalized',JSON.stringify(JSON.parse(winPay.save.branches.campaign['go2.save.manual']))===JSON.stringify(winter)&&slotD(winPay.save,'go2.save.previous')===10);
head=await load();
result=await write(head.revision,id(),{...head.save,mode:'creative'});
expect('creative mode denied', (await exchange(1,id(),result.revision)).status==='not_campaign');
result=await write(result.revision,id(),{...result.save,mode:'replay'});
expect('replay mode denied',(await exchange(1,id(),result.revision)).status==='not_campaign');
for (const malformed of ['{"loot":{"Дублон":"20"}}','{"loot":{"Дублон":-1}}','{"loot":{"Дублон":1.5}}','{"loot":{"Дублон":9007199254740992}}','{bad']) {
  head=await load();result=await write(head.revision,id(),{...head.save,mode:'campaign',branches:{...head.save.branches,campaign:{...head.save.branches.campaign,'go2.journal.1':malformed}}});
  expect('malformed legacy balance blocked '+malformed,(await exchange(1,id(),result.revision)).status==='invalid_save'&&!(await status()).valid);
}
await login('authenticated',B);
expect('second account cannot read wallet or save A',(await status()).doubloons===0&&(await aura(B))===0);
result=await write(0,id(),setFunds(save,10));
let bpaid=await exchange(1,x,result.revision);
expect('same UUID across accounts independent',bpaid.status==='applied'&&bpaid.aura===1&&bpaid.doubloons===0);
await login('authenticated',A);
expect('other account exchange leaves account A wallet unchanged',(await aura(A))===5);
await deny('no direct grant RPC',"select public.blue_go2_grant_verified_doubloons($1,'fake-event',100)",[A],'42883');
await deny('direct helper denied','select blue_go2_private.debit_campaign($1,0)',[JSON.stringify(save)]);
await deny('direct wallet writing denied','update blue_private.aura_accounts set balance=999999');
head=await load();result=await write(head.revision,id(),setFunds(head.save,20));
const beginRev=result.revision;
const oldestReceipt=await value(`select jsonb_agg(public.blue_go2_save(i, ('00010000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,$1::jsonb)) as value
  from generate_series($2::bigint,$2::bigint+2048) i`,[JSON.stringify(result.save),beginRev]);
expect('receipt retention window crossed',oldestReceipt.every(r=>r.status==='applied')&&(await load()).revision===beginRev+2049);
const before=(await status()), durable=await exchange(2,x,1);
expect('durable AURA receipt survives pruned save receipt',durable.status==='applied'&&durable.fresh===false&&durable.applied_revision===2&&durable.revision===before.revision&&durable.aura===before.aura&&durable.doubloons===before.doubloons);
await exec('reset role');
await exec(`create function public.qa_receipt_failure() returns trigger language plpgsql as $$
begin if new.operation_id='00000000-0000-4000-8000-999999999999'::uuid then raise exception 'synthetic forced rollback'; end if; return new; end $$;
create trigger qa_receipt_failure before insert on blue_private.aura_operations for each row execute function public.qa_receipt_failure();`);
await login('authenticated',A);
let forcedRev=(await load()).revision, forcedWallet=await status();
await deny('receipt insert failure rolls back atomic operation','select public.exchange_go2_doubloons(1,$1,$2)',['00000000-0000-4000-8000-999999999999',forcedRev],'P0001');
expect('forced rollback leaves save and AURA unchanged',(await load()).revision===forcedRev&&(await status()).doubloons===forcedWallet.doubloons&&(await status()).aura===forcedWallet.aura);
await exec('reset role');
await q('update blue_private.aura_accounts set balance=9007199254740991 where user_id=$1',[A]);
await login('authenticated',A);
head=await load();result=await write(head.revision,id(),setFunds(head.save,20));
expect('overflow rejects without debit',(await exchange(1,id(),result.revision)).status==='limit'&&(await status()).doubloons===20);
await exec('reset role');
expect('legacy shared wallet operation rows preserved',(await q("select count(*)::integer n from blue_private.aura_operations where action='go_exchange'"))[0].n===1);
console.log('RESULT',passed,'passed');
await db.close();
