-- GO2 progress is user data, NOT evidence of economic activity.
-- Standalone additive progress-only migration: no wallet functions or balances.
begin;
create schema blue_go2_private;
revoke all on schema blue_go2_private from public, anon, authenticated, service_role;
grant usage on schema blue_go2_private to authenticated, service_role;

create table blue_go2_private.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision between 0 and 9007199254740991),
  save jsonb,
  updated_at timestamptz,
  check ((revision = 0 and save is null and updated_at is null)
      or (revision > 0 and save is not null and updated_at is not null))
);
create table blue_go2_private.save_receipts (
  user_id uuid not null references blue_go2_private.saves(user_id) on delete cascade,
  request_id uuid not null,
  expected_revision bigint not null,
  revision bigint not null check (revision = expected_revision + 1),
  payload_sha256 bytea not null check (octet_length(payload_sha256) = 32),
  updated_at timestamptz not null,
  primary key(user_id, request_id),
  unique (user_id, revision)
);
alter table blue_go2_private.saves enable row level security;
alter table blue_go2_private.save_receipts enable row level security;
revoke all on blue_go2_private.saves,blue_go2_private.save_receipts from public, anon, authenticated, service_role;

create function blue_go2_private.require_user()
returns uuid language plpgsql stable security invoker set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or (auth.jwt()->>'is_anonymous') = 'true' then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  return uid;
end;
$$;

create function blue_go2_private.validate_save(p_save jsonb)
returns void language plpgsql immutable security invoker set search_path = '' as $$
declare branch record; entry record;
begin
  if p_save is null or pg_catalog.octet_length(p_save::text) > 4194304
    or pg_catalog.jsonb_typeof(p_save) is distinct from 'object'
    or p_save->>'format' is distinct from 'KNOPIK-GO2-SAVE'
    or p_save->'version' is distinct from '2'::jsonb
    or pg_catalog.jsonb_typeof(p_save->'revision') is distinct from 'number'
    or pg_catalog.jsonb_typeof(p_save->'branches') is distinct from 'object'
    or coalesce(p_save->>'mode', '') not in ('campaign','replay','creative')
    or not (p_save->'branches' ? 'campaign')
    or not (p_save->'branches' ? (p_save->>'mode')) then
    raise exception 'Invalid GO2 save envelope' using errcode = '22023';
  end if;
  if (p_save->>'revision')::numeric not between 0 and 9007199254740991
    or pg_catalog.trunc((p_save->>'revision')::numeric) <> (p_save->>'revision')::numeric
    or exists (
      select 1 from pg_catalog.jsonb_object_keys(p_save) as k(key)
      where k.key not in ('format','version','revision','mode','branches','savedAt','writer')
    ) then
    raise exception 'Invalid GO2 save envelope metadata' using errcode = '22023';
  end if;
  if p_save ? 'writer' and (pg_catalog.jsonb_typeof(p_save->'writer') is distinct from 'string' or pg_catalog.length(p_save->>'writer')>256) then
    raise exception 'Invalid GO2 save writer' using errcode = '22023';
  end if;
  if p_save ? 'savedAt' then
    if pg_catalog.jsonb_typeof(p_save->'savedAt') is distinct from 'number' then
      raise exception 'Invalid GO2 save date' using errcode = '22023';
    end if;
    if (p_save->>'savedAt')::numeric not between 0 and 8640000000000000 then
      raise exception 'Invalid GO2 save date' using errcode = '22023';
    end if;
  end if;
  for branch in select * from pg_catalog.jsonb_each(p_save->'branches') loop
    if branch.key not in ('campaign','replay','creative') or pg_catalog.jsonb_typeof(branch.value) is distinct from 'object' then
      raise exception 'Invalid GO2 save branch' using errcode = '22023';
    end if;
    if (select count(*) from pg_catalog.jsonb_object_keys(branch.value)) > 512 then
      raise exception 'Too many GO2 progress keys' using errcode = '22023';
    end if;
    for entry in select * from pg_catalog.jsonb_each(branch.value) loop
      -- Future GO2-only progress keys can be preserved by older servers.
      if entry.key !~ '^go2\.[a-zA-Z0-9._:-]{1,124}$'
        or entry.key in ('go2.save.store.v2','go2.save.backup.v2','go2.save.writer.v2','go2.save.damaged.v2')
        or pg_catalog.jsonb_typeof(entry.value) is distinct from 'string' then
        raise exception 'Invalid GO2 progress key/value' using errcode = '22023';
      end if;
    end loop;
  end loop;
end;
$$;

create function blue_go2_private.load_progress()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := blue_go2_private.require_user(); current_save blue_go2_private.saves%rowtype;
begin
  select * into current_save from blue_go2_private.saves s where s.user_id = uid;
  return pg_catalog.jsonb_build_object('revision',coalesce(current_save.revision,0),
    'save',current_save.save,'updated_at',current_save.updated_at);
end;
$$;

create function blue_go2_private.save_progress(p_expected_revision bigint,p_request_id uuid,p_save jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := blue_go2_private.require_user(); current_save blue_go2_private.saves%rowtype;
  prior blue_go2_private.save_receipts%rowtype; digest bytea;
begin
  if p_request_id is null or p_expected_revision is null or p_expected_revision not between 0 and 9007199254740990 then
    raise exception 'Invalid GO2 save request' using errcode = '22023';
  end if;
  perform blue_go2_private.validate_save(p_save);
  digest := pg_catalog.sha256(pg_catalog.convert_to(p_save::text,'UTF8'));
  insert into blue_go2_private.saves(user_id) values(uid) on conflict do nothing;
  select * into current_save from blue_go2_private.saves s where s.user_id = uid for update;
  select * into prior from blue_go2_private.save_receipts r where r.user_id=uid and r.request_id=p_request_id;
  if found then
    if (prior.expected_revision,prior.payload_sha256) is distinct from (p_expected_revision,digest) then
      raise exception 'GO2 save request already used' using errcode = '22023';
    end if;
    -- The retry's payload is exactly the accepted canonical JSON. A later
    -- update never changes this receipt or risks overwriting a newer save.
    return pg_catalog.jsonb_build_object('status','applied','revision',prior.revision,
      'save',p_save,'updated_at',prior.updated_at,'fresh',false);
  end if;
  if current_save.revision <> p_expected_revision then
    return pg_catalog.jsonb_build_object('status','conflict','revision',current_save.revision,
      'save',current_save.save,'updated_at',current_save.updated_at,'fresh',false);
  end if;
  update blue_go2_private.saves s set revision=s.revision+1,save=p_save,updated_at=pg_catalog.clock_timestamp()
    where s.user_id=uid returning * into current_save;
  insert into blue_go2_private.save_receipts(user_id,request_id,expected_revision,revision,payload_sha256,updated_at)
    values(uid,p_request_id,p_expected_revision,current_save.revision,digest,current_save.updated_at);
  -- Bound the receipt ledger to the newest 2048 applied revisions.
  -- Same-user writers hold the save-row lock; the revision index makes this
  -- prune a bounded lookup. Stale requests older than the receipt window
  -- still cannot apply because their expected revision no longer matches.
  if current_save.revision > 2048 then
    delete from blue_go2_private.save_receipts r
      where r.user_id=uid and r.revision <= current_save.revision-2048;
  end if;
  return pg_catalog.jsonb_build_object('status','applied','revision',current_save.revision,
    'save',current_save.save,'updated_at',current_save.updated_at,'fresh',true);
end;
$$;

-- Only invoker RPC gateways are exposed; privileged code is private.
create function public.blue_go2_load()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select blue_go2_private.load_progress()
$$;
create function public.blue_go2_save(p_expected_revision bigint,p_request_id uuid,p_save jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select blue_go2_private.save_progress(p_expected_revision,p_request_id,p_save)
$$;
revoke all on all functions in schema blue_go2_private from public, anon, authenticated, service_role;
revoke all on function public.blue_go2_load(),public.blue_go2_save(bigint,uuid,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function blue_go2_private.load_progress(),blue_go2_private.save_progress(bigint,uuid,jsonb) to authenticated;
grant execute on function public.blue_go2_load(),public.blue_go2_save(bigint,uuid,jsonb) to authenticated;
commit;
