-- GO1-style trust model: server CAS makes spending atomic, not gameplay
-- provenance authoritative. Browser-submitted campaign progress can be forged,
-- just as in other BLUE games. No direct reward/amount grant is introduced.
-- Requires blue_go2_cloud (20261231033904) and blue_cloud_aura.
begin;

create function blue_go2_private.parse_journal(p_text text)
returns jsonb language plpgsql immutable security invoker set search_path = '' as $$
begin
  if p_text is null then return null; end if;
  return p_text::jsonb;
exception when data_exception then
  return null;
end;
$$;

create function blue_go2_private.journal_doubloons(p_journal jsonb)
returns bigint language plpgsql immutable security invoker set search_path = '' as $$
declare coins jsonb; amount numeric;
begin
  if pg_catalog.jsonb_typeof(p_journal) is distinct from 'object' then return null; end if;
  if not (p_journal ? 'loot') or p_journal->'loot'='null'::jsonb then return 0; end if;
  if pg_catalog.jsonb_typeof(p_journal->'loot') is distinct from 'object' then return null; end if;
  coins:=p_journal#>'{loot,Дублон}';
  if coins is null then return 0; end if;
  if pg_catalog.jsonb_typeof(coins) is distinct from 'number' then return null; end if;
  amount:=(coins::text)::numeric;
  if amount not between 0 and 9007199254740991 or pg_catalog.trunc(amount)<>amount then return null; end if;
  return amount::bigint;
end;
$$;

create function blue_go2_private.campaign_doubloons(p_save jsonb)
returns bigint language plpgsql immutable security invoker set search_path = '' as $$
declare journal_text text := p_save#>>'{branches,campaign,go2.journal.1}';
begin
  if p_save is null then return null; end if;
  if journal_text is null then return 0; end if;
  return blue_go2_private.journal_doubloons(blue_go2_private.parse_journal(journal_text));
end;
$$;

create function blue_go2_private.journal_set_doubloons(p_journal jsonb,p_amount bigint)
returns jsonb language sql immutable security invoker set search_path = '' as $$
  select pg_catalog.jsonb_set(p_journal,'{loot}',
    (case when pg_catalog.jsonb_typeof(p_journal->'loot')='object' then p_journal->'loot' else '{}'::jsonb end)
      || pg_catalog.jsonb_build_object('Дублон',p_amount),true)
$$;

create function blue_go2_private.debit_campaign(p_save jsonb,p_remaining bigint)
returns jsonb language plpgsql immutable security invoker set search_path = '' as $$
declare journal jsonb; slot jsonb; slot_journal jsonb; slot_key text; slot_path text[];
begin
  journal:=blue_go2_private.parse_journal(p_save#>>'{branches,campaign,go2.journal.1}');
  p_save:=pg_catalog.jsonb_set(p_save,'{branches,campaign,go2.journal.1}',
    pg_catalog.to_jsonb(blue_go2_private.journal_set_doubloons(journal,p_remaining)::text),false);
  -- The wallet is a campaign-wide balance, not a rewindable checkpoint.
  -- Give every existing valid island snapshot the exact post-debit balance;
  -- preserve every other mission/item/location field and all other branches.
  -- Winter slots have no journal state. Corrupt slots which cannot be loaded
  -- remain untouched rather than being silently deleted.
  foreach slot_key in array array['go2.save.auto','go2.save.manual','go2.save.previous'] loop
    slot_path:=array['branches','campaign',slot_key];
    slot:=blue_go2_private.parse_journal(p_save#>>slot_path);
    if pg_catalog.jsonb_typeof(slot) is distinct from 'object'
      or pg_catalog.jsonb_typeof(slot->'state') is distinct from 'array' then continue; end if;
    if pg_catalog.jsonb_array_length(slot->'state')<>3 then continue; end if;
    if slot#>'{state,2}'='null'::jsonb then
      slot_journal:='{}'::jsonb;
    elsif pg_catalog.jsonb_typeof(slot#>'{state,2}')='string' then
      slot_journal:=blue_go2_private.parse_journal(slot#>>'{state,2}');
      if slot_journal='null'::jsonb then slot_journal:='{}'::jsonb; end if;
    else continue; end if;
    if pg_catalog.jsonb_typeof(slot_journal) is distinct from 'object' then continue; end if;
    slot:=pg_catalog.jsonb_set(slot,'{state,2}',pg_catalog.to_jsonb(blue_go2_private.journal_set_doubloons(slot_journal,p_remaining)::text),false);
    p_save:=pg_catalog.jsonb_set(p_save,slot_path,pg_catalog.to_jsonb(slot::text),false);
  end loop;
  return p_save;
end;
$$;

create function blue_go2_private.campaign_exchange_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid:=blue_go2_private.require_user(); current_save blue_go2_private.saves%rowtype;
  funds bigint; aura_balance bigint;
begin
  select * into current_save from blue_go2_private.saves s where s.user_id=uid;
  funds:=blue_go2_private.campaign_doubloons(current_save.save);
  select a.balance into aura_balance from blue_private.aura_accounts a where a.user_id=uid;
  return pg_catalog.jsonb_build_object('rate',10,'doubloons',coalesce(funds,0),
    'aura',coalesce(aura_balance,0),'revision',coalesce(current_save.revision,0),
    'mode',current_save.save->>'mode','valid',funds is not null);
end;
$$;

create function blue_go2_private.campaign_exchange(
  p_units integer,p_request_id uuid,p_expected_revision bigint
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=blue_go2_private.require_user();
  current_save blue_go2_private.saves%rowtype;
  prior blue_private.aura_operations%rowtype;
  funds bigint; aura_balance bigint; next_save jsonb; required bigint;
  key text; delta integer:=0; spent bigint:=0; applied_revision bigint:=null;
  outcome text:='conflict'; fresh boolean:=false;
begin
  if p_request_id is null or p_units is null or p_units not between 1 and 1000000
    or p_expected_revision is null or p_expected_revision not between 0 and 9007199254740990 then
    raise exception 'Invalid GO2 exchange request' using errcode='22023';
  end if;
  required:=10::bigint*p_units;
  key:='revision:'||p_expected_revision::text;
  -- Both ordinary CAS and exchange lock this account's cloud save first.
  -- Other BLUE economy RPCs take only the wallet lock (never the save lock).
  select * into current_save from blue_go2_private.saves s where s.user_id=uid for update;
  funds:=blue_go2_private.campaign_doubloons(current_save.save);
  if current_save.save is null then
    select a.balance into aura_balance from blue_private.aura_accounts a where a.user_id=uid;
    return pg_catalog.jsonb_build_object('status','invalid_save','fresh',false,'revision',coalesce(current_save.revision,0),
      'save',current_save.save,'updated_at',current_save.updated_at,'doubloons',0,'aura',coalesce(aura_balance,0),
      'rate',10,'delta',0,'spent',0,'applied_revision',null,'exchange_id',p_request_id,'mode',null,'valid',false);
  end if;
  insert into blue_private.aura_accounts(user_id) values(uid) on conflict do nothing;
  select a.balance into aura_balance from blue_private.aura_accounts a where a.user_id=uid for update;
  select * into prior from blue_private.aura_operations a where a.user_id=uid and a.operation_id=p_request_id;
  if found then
    if (prior.action,prior.reward_key,prior.units) is distinct from ('go2_exchange'::text,key,p_units) then
      raise exception 'AURA operation already used' using errcode='22023';
    end if;
    -- Durable economy receipt is retained even after save receipts expire.
    -- Return the original effect and current canonical head, not an outdated
    -- save that might overwrite progress made after a lost response.
    outcome:=prior.status;delta:=prior.delta;spent:=10::bigint*prior.delta;
    if outcome='applied' then applied_revision:=p_expected_revision+1; end if;
  elsif current_save.revision<>p_expected_revision then
    outcome:='conflict';
  elsif current_save.save->>'mode' is distinct from 'campaign' then
    outcome:='not_campaign';
  elsif funds is null then
    outcome:='invalid_save';
  else
    if exists(select 1 from blue_go2_private.save_receipts r where r.user_id=uid and r.request_id=p_request_id) then
      raise exception 'GO2 save request already used' using errcode='22023';
    end if;
    if funds<required then
      outcome:='insufficient';fresh:=true;
    elsif aura_balance>9007199254740991-p_units then
      outcome:='limit';fresh:=true;
    else
      next_save:=blue_go2_private.debit_campaign(current_save.save,funds-required);
      -- JSON round-tripping can enlarge a pathological legacy envelope. Do
      -- not accept the debit unless the mutated save still meets cloud limits.
      begin
        perform blue_go2_private.validate_save(next_save);
      exception when data_exception then
        return pg_catalog.jsonb_build_object('status','invalid_save','fresh',false,'revision',current_save.revision,
          'save',current_save.save,'updated_at',current_save.updated_at,'doubloons',funds,'aura',aura_balance,
          'rate',10,'delta',0,'spent',0,'applied_revision',null,'exchange_id',p_request_id,'mode','campaign','valid',false);
      end;
      outcome:='applied';fresh:=true;delta:=p_units;spent:=required;
      funds:=funds-spent;aura_balance:=aura_balance+delta;
      update blue_go2_private.saves s set revision=s.revision+1,save=next_save,updated_at=pg_catalog.clock_timestamp()
        where s.user_id=uid returning * into current_save;
      applied_revision:=current_save.revision;
      insert into blue_go2_private.save_receipts(user_id,request_id,expected_revision,revision,payload_sha256,updated_at)
        values(uid,p_request_id,p_expected_revision,applied_revision,pg_catalog.sha256(pg_catalog.convert_to(next_save::text,'UTF8')),current_save.updated_at);
      if current_save.revision>2048 then
        delete from blue_go2_private.save_receipts r where r.user_id=uid and r.revision<=current_save.revision-2048;
      end if;
      update blue_private.aura_accounts set balance=aura_balance where user_id=uid;
    end if;
    -- Both sides of the exchange (or a final rejected request) and the
    -- economy receipt are committed atomically. No direct reward grant.
    insert into blue_private.aura_operations(user_id,operation_id,action,reward_key,units,delta,status)
      values(uid,p_request_id,'go2_exchange',key,p_units,delta,outcome);
  end if;
  return pg_catalog.jsonb_build_object('status',outcome,'fresh',fresh,'revision',current_save.revision,
    'save',current_save.save,'updated_at',current_save.updated_at,'doubloons',coalesce(funds,0),'aura',aura_balance,
    'rate',10,'delta',delta,'spent',spent,'applied_revision',applied_revision,'exchange_id',p_request_id,
    'mode',current_save.save->>'mode','valid',funds is not null);
end;
$$;

create function public.get_go2_exchange_status()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select blue_go2_private.campaign_exchange_status()
$$;
create function public.exchange_go2_doubloons(p_units integer,p_request_id uuid,p_expected_revision bigint)
returns jsonb language sql security invoker set search_path = '' as $$
  select blue_go2_private.campaign_exchange(p_units,p_request_id,p_expected_revision)
$$;

-- No direct helper, reward grant, or table privileges are given to clients.
revoke all on function blue_go2_private.parse_journal(text),blue_go2_private.journal_doubloons(jsonb),
  blue_go2_private.campaign_doubloons(jsonb),blue_go2_private.journal_set_doubloons(jsonb,bigint),
  blue_go2_private.debit_campaign(jsonb,bigint),blue_go2_private.campaign_exchange_status(),
  blue_go2_private.campaign_exchange(integer,uuid,bigint),public.get_go2_exchange_status(),
  public.exchange_go2_doubloons(integer,uuid,bigint)
  from public, anon, authenticated, service_role;
grant execute on function blue_go2_private.campaign_exchange_status(),blue_go2_private.campaign_exchange(integer,uuid,bigint),
  public.get_go2_exchange_status(),public.exchange_go2_doubloons(integer,uuid,bigint) to authenticated;
commit;
