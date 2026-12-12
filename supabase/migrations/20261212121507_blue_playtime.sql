-- Per-browser high-water marks. A retry or stale tab cannot add time twice.
-- These private statistics never grant currency or achievements.
create table public.blue_playtime (
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null,
  game_id text not null check (game_id in ('knopik-go','knopik-tap','irbis-game','ottisk','blue-game')),
  played_ms bigint not null check (played_ms between 1 and 3155760000000),
  primary key(user_id,device_id,game_id)
);
alter table public.blue_playtime enable row level security;
revoke all on public.blue_playtime from public, anon, authenticated;
grant select, insert, update(played_ms) on public.blue_playtime to authenticated;
create policy read_my_time on public.blue_playtime for select to authenticated
  using (user_id = (select auth.uid()));
create policy add_my_time on public.blue_playtime for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy sync_my_time on public.blue_playtime for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create function public.sync_blue_playtime(p_account uuid, p_device uuid, p_counters jsonb)
returns table (game text, own_ms bigint, other_ms bigint)
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or p_account is distinct from auth.uid() or p_device is null then
    raise exception 'Wrong BLUE account' using errcode = '42501';
  end if;
  if jsonb_typeof(p_counters) is distinct from 'object' or pg_column_size(p_counters) > 1024 then
    raise exception 'Invalid counters';
  end if;
  insert into public.blue_playtime as t (user_id,device_id,game_id,played_ms)
    select p_account,p_device,key,value::bigint from jsonb_each_text(p_counters)
    order by key
    on conflict (user_id,device_id,game_id) do update
      set played_ms = excluded.played_ms where excluded.played_ms > t.played_ms;
  return query
    select t.game_id,
      coalesce(max(t.played_ms) filter(where t.device_id=p_device),0),
      coalesce(sum(t.played_ms) filter(where t.device_id<>p_device),0)::bigint
    from public.blue_playtime t where t.user_id=p_account group by t.game_id;
end;
$$;
revoke all on function public.sync_blue_playtime(uuid,uuid,jsonb) from public, anon;
grant execute on function public.sync_blue_playtime(uuid,uuid,jsonb) to authenticated;
notify pgrst, 'reload schema';
