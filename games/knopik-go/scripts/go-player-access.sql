-- Access only; never create/reset users or copy TAP/another player's progress.
-- Authorize pinned profile UUIDs, never usernames or user-editable metadata.
-- Abort if a verified ID no longer belongs to its expected login.
do $go_players$
declare player_ids uuid[]; table_name text;
begin
  select array_agg(v.id order by v.id) into player_ids
    from (values
      ('14b063d8-1790-451b-a354-1f7dcaa41f13'::uuid, 'foma'),
      ('f53a06e6-f782-4969-935a-124a0ea9abe5'::uuid, 'proclick'),
      ('bf214a80-2673-440b-9dfe-bd14c93f9ca0'::uuid, 'gazan'),
      ('fe41c821-bc46-4e4c-a495-4bb16d3498fb'::uuid, 'proclicker')
    ) as v(id, login)
    join public.profiles p on p.id = v.id and lower(p.username) = v.login;
  if coalesce(cardinality(player_ids),0) <> 4 then
    raise exception 'Unexpected Knopik GO player identities';
  end if;
  execute format($helper$
    create or replace function private.require_knopik_go_access()
    returns void language plpgsql security invoker set search_path = '' as $body$
    begin
      if auth.uid() is null or not (auth.uid() = any (%L::uuid[])) then
        raise exception using errcode = '42501', message = 'Нет доступа к Knopik GO.';
      end if;
    end;
    $body$;
  $helper$, player_ids);
  revoke all on function private.require_knopik_go_access() from public, anon;
  grant execute on function private.require_knopik_go_access() to authenticated;
  foreach table_name in array array['knopik_go_saves','knopik_go_config','knopik_go_promo_codes','knopik_go_daily_cases'] loop
    execute format('drop policy if exists go_foma_only on public.%I',table_name);
    execute format('drop policy if exists go_verified_players on public.%I',table_name);
    execute format('create policy go_verified_players on public.%I as restrictive for all to authenticated using ((select auth.uid()) = any (%L::uuid[])) with check ((select auth.uid()) = any (%L::uuid[]))',table_name,player_ids,player_ids);
  end loop;
end;
$go_players$;
