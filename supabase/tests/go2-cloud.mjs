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
for (const migration of ['20261212040600_blue_cloud_aura.sql','20261231033904_blue_go2_cloud.sql']) {
  await exec(await readFile(new URL(migration,repo),'utf8'));
  console.log('applied synthetic', migration);
}
console.log(await q('select version()'));
let seq=0,passed=0;
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const id=()=> ('00000000-0000-4000-8000-'+(++seq).toString().padStart(12,'0'));
const save={format:'KNOPIK-GO2-SAVE',version:2,revision:17,mode:'creative',branches:{campaign:{'go2.journal.1':'{"loot":{"Дублон":999999999}}','go2.ident.v5.seen':'1'},creative:{'go2.journal.1':'{"loot":{"Дублон":999999999}}'},replay:{'go2.future.thing':'x'}},savedAt:1,writer:'test'};
const expect=(name,condition)=>{if(!condition)throw Error('FAILED '+name); console.log('PASS',name);passed++};
const deny=async(name,sql,params=[],code='42501')=>{let e;try{await q(sql,params)}catch(ex){e=ex};expect(name,e?.code===code)};
const value=async(sql,params=[])=> (await q(sql,params))[0]?.value;
const login=async(role,uid='',claims={})=>{await exec('reset role');await q('select set_config(\'request.jwt.claim.sub\',$1,false)',[uid]);await q('select set_config(\'request.jwt.claims\',$1,false)',[JSON.stringify(claims)]);await exec('set role '+role)};
const load=()=>value('select public.blue_go2_load() as value');
const write=(rev,rid,payload=save)=>value('select public.blue_go2_save($1,$2,$3::jsonb) as value',[rev,rid,JSON.stringify(payload)]);
await login('anon');
await deny('anon cannot read progress','select public.blue_go2_load()');
await login('authenticated','','');
await deny('auth role without authenticated identity','select public.blue_go2_load()');
await login('authenticated',A,{is_anonymous:true});
await deny('anonymous auth user blocked','select public.blue_go2_load()');
await login('authenticated',A);
expect('new save is absent',(await load()).save===null && (await load()).revision===0);
const first=id(); let result=await write(0,first);
expect('legacy first CAS writes once',result.revision===1&&result.status==='applied'&&result.fresh===true);
expect('all three branches and future GO2 keys preserved',JSON.stringify(result.save.branches)===JSON.stringify((await load()).save.branches)&&result.save.branches.replay['go2.future.thing']==='x');
expect('modified client JSON cannot create AURA',(await value('select public.blue_aura_wallet($1) as value',[A]))===0);
expect('duplicate same CAS request idempotent', (await write(0,first)).fresh===false);
await deny('reused save id with new expected rev','select public.blue_go2_save(1,$1,$2)',[first,JSON.stringify(save)],'22023');
await deny('reused save id with changed payload','select public.blue_go2_save(0,$1,$2)',[first,JSON.stringify({...save,writer:'changed'})],'22023');
expect('stale device cannot overwrite existing save',(await write(0,id(),{...save,writer:'old device'})).status==='conflict');
const second=id();await write(1,second,{...save,writer:'newer'});
expect('replayed first ack preserves later committed data',(await write(0,first)).revision===1&&(await load()).save.writer==='newer'&&(await load()).revision===2);
await deny('non-GO2 progression key rejected','select public.blue_go2_save(2,$1,$2)',[id(),JSON.stringify({...save,branches:{campaign:{foreign:'bad'}} ,mode:'campaign'})],'22023');
await deny('oversize payload rejected','select public.blue_go2_save(2,$1,$2)',[id(),JSON.stringify({...save,branches:{campaign:{'go2.x':'a'.repeat(4194304)}},mode:'campaign'})],'22023');
await deny('malformed branch value rejected','select public.blue_go2_save(2,$1,$2)',[id(),JSON.stringify({...save,branches:{campaign:{'go2.x':{}}},mode:'campaign'})],'22023');
await deny('direct table reads denied','select * from blue_go2_private.saves');
await login('authenticated',B);
expect('second account gets own empty progress',(await load()).save===null);
expect('same request uuid independent in different account',(await write(0,first)).revision===1);
await login('authenticated',A);
expect('first account unaffected by second',(await load()).revision===2);
await deny('cloud-only migration exposes no GO2 earning RPC',"select public.blue_go2_grant_verified_doubloons($1,'fake-event',100)",[A],'42883');
await deny('cloud-only migration exposes no exchange RPC','select public.exchange_go2_doubloons(1,$1)',[id()],'42883');
expect('cloud save does not credit shared wallet',(await value('select public.blue_aura_wallet($1) as value',[A]))===0);
const start=performance.now();
const burst=await value(`select jsonb_agg(public.blue_go2_save(i, ('00010000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,
  jsonb_set($1::jsonb,'{writer}',to_jsonb('burst-'||i)))) as value from generate_series(2,2055) i`,[JSON.stringify(save)]);
expect('2054 further revisions applied without loss',burst.length===2054&&burst.every(x=>x.status==='applied')&&(await load()).revision===2056);
console.log('2048-receipt load test ms',Math.round(performance.now()-start));
expect('older pruned retry cannot reapply or overwrite',(await write(0,first)).status==='conflict'&&(await load()).revision===2056&&(await load()).save.writer==='burst-2055');
const newest='00010000-0000-4000-8000-000000002055';
expect('newest receipt remains exact',(await write(2055,newest,{...save,writer:'burst-2055'})).fresh===false&&(await load()).revision===2056);
await deny('newest receipt cannot be reused with changed payload','select public.blue_go2_save(2055,$1,$2)',[newest,JSON.stringify({...save,writer:'different'})],'22023');
await exec('reset role');
expect('receipt retention exactly 2048 for account A, other account untouched',(await q('select user_id,count(*)::int as n,min(revision)::int as first,max(revision)::int as last from blue_go2_private.save_receipts group by user_id order by user_id')).every((r,i)=>i===0?r.n===2048&&r.first===9&&r.last===2056:r.n===1));
expect('all new tables have RLS enabled',(await q("select rowsecurity from pg_tables where schemaname='blue_go2_private'")).every(t=>t.rowsecurity));
expect('no shared AURA balance or receipts were created',(await q('select * from blue_private.aura_accounts')).length===0&&(await q('select * from blue_private.aura_operations')).length===0);
console.log('RESULT',passed,'passed');
await db.close();
