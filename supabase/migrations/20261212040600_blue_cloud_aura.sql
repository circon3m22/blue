-- New wallet starts empty. No browser balances are imported.
create schema if not exists blue_private;
revoke all on schema blue_private from public, anon, authenticated;
create table blue_private.aura_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance bigint not null default 0 check (balance between 0 and 9007199254740991)
);
create table blue_private.aura_operations (
  user_id uuid not null references blue_private.aura_accounts(user_id) on delete cascade,
  operation_id uuid not null,
  action text not null,
  reward_key text not null,
  units integer not null,
  delta integer not null,
  status text not null,
  primary key (user_id, operation_id)
);
create index aura_operations_reward on blue_private.aura_operations(user_id, action, reward_key)
  where status = 'applied';
alter table blue_private.aura_accounts enable row level security;
alter table blue_private.aura_operations enable row level security;
revoke all on blue_private.aura_accounts, blue_private.aura_operations from public, anon, authenticated;

create function public.blue_aura_wallet(p_account uuid)
returns bigint language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_account then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  return coalesce((select balance from blue_private.aura_accounts where user_id = p_account), 0);
end;
$$;

create function public.blue_aura_apply(p_account uuid, p_id uuid, p_action text, p_key text, p_units integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_balance bigint;
  prior blue_private.aura_operations%rowtype;
  delta integer := 0;
  result text := 'applied';
  cap integer;
begin
  if auth.uid() is null or auth.uid() is distinct from p_account then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_id is null or p_action is null or p_key is null or p_units is null then
    raise exception 'Invalid AURA operation' using errcode = '22023';
  end if;

  case p_action
    when 'tap_exchange', 'go_exchange', 'go_adventure', 'go_case' then
      if p_units = 1 and p_key = '' then delta := 1; end if;
    when 'blue_level' then
      if p_units = 1 and p_key ~ '^level:[0-9]$' then delta := 1; end if;
    when 'ottisk_chapter' then
      if p_units = 1 and p_key ~ '^chapter:(1|2|3|7|9|10|11|12|13|15|16)$' then delta := 1; end if;
    when 'irbis_level' then
      cap := case split_part(p_key, ':', 1) when 'base' then 4 when 'lite' then 1 when 'hard' then 15 else 0 end;
      if p_key ~ '^(base|lite|hard):([1-9]|1[0-9]|2[0-5])$' and p_units between 1 and cap then delta := p_units; end if;
    when 'go_skin' then
      if p_units = 0 then
        delta := case p_key when 'shiba-white' then -49 when 'shiba-black' then -49
          when 'explorer' then -69 when 'hunter' then -79 when 'glacier' then -89 else 0 end;
      end if;
    else null;
  end case;
  if delta = 0 then raise exception 'Invalid AURA operation' using errcode = '22023'; end if;

  insert into blue_private.aura_accounts(user_id) values (p_account) on conflict do nothing;
  select a.balance into current_balance from blue_private.aura_accounts a where a.user_id = p_account for update;
  select * into prior from blue_private.aura_operations where user_id = p_account and operation_id = p_id;
  if found then
    if (prior.action, prior.reward_key, prior.units) is distinct from (p_action, p_key, p_units) then
      raise exception 'AURA operation already used' using errcode = '22023';
    end if;
    return jsonb_build_object('balance', current_balance, 'delta', prior.delta, 'status', prior.status, 'fresh', false);
  end if;

  if p_action = 'go_skin' and exists (
    select from blue_private.aura_operations where user_id = p_account and action = p_action and reward_key = p_key and status = 'applied'
  ) then
    result := 'owned';
  elsif p_action in ('irbis_level','blue_level','ottisk_chapter') and (
    select count(*) from blue_private.aura_operations where user_id = p_account and action = p_action and reward_key = p_key and status = 'applied'
  ) >= (case when p_action = 'irbis_level' then 3 else 1 end) then
    result := 'limit';
  elsif current_balance + delta < 0 then
    result := 'insufficient';
  elsif current_balance + delta > 9007199254740991 then
    result := 'limit';
  end if;
  if result <> 'applied' then delta := 0; end if;
  current_balance := current_balance + delta;
  update blue_private.aura_accounts set balance = current_balance where user_id = p_account;
  insert into blue_private.aura_operations values (p_account, p_id, p_action, p_key, p_units, delta, result);
  return jsonb_build_object('balance', current_balance, 'delta', delta, 'status', result, 'fresh', true);
end;
$$;
revoke all on function public.blue_aura_wallet(uuid) from public, anon, authenticated;
revoke all on function public.blue_aura_apply(uuid, uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.blue_aura_wallet(uuid) to authenticated;
grant execute on function public.blue_aura_apply(uuid,uuid,text,text,integer) to authenticated;
