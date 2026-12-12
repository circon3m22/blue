-- Cosmetic achievements belong exclusively to the authenticated BLUE account.
-- A client-reported achievement never grants AURA, inventory, or public ranking.
create table public.blue_one_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id text not null,
  achievement_id text not null,
  earned_at timestamptz,
  primary key (user_id, game_id, achievement_id),
  constraint blue_one_known_achievement check (
    (game_id = 'irbis-game' and achievement_id in ('base-1', 'base-10', 'base-20', 'base-complete', 'lite-complete', 'hard-complete')) or
    (game_id = 'blue-game' and achievement_id in ('first-arena', 'stealth-arenas', 'all-arenas')) or
    (game_id = 'knopik-tap' and achievement_id in ('thousand-taps', 'streak-25', 'level-10', 'upgrade-3')) or
    (game_id = 'knopik-go' and achievement_id in ('thousand-taps', 'first-dungeon', 'runner-1000', 'abyss-5')) or
    (game_id = 'ottisk' and achievement_id in ('first-chapter', 'first-act', 'second-act', 'all-chapters'))
  ),
  constraint blue_one_valid_earned_at check
    (earned_at is null or earned_at >= '2000-01-01'::timestamptz and earned_at < '2100-01-01'::timestamptz)
);

alter table public.blue_one_achievements enable row level security;
revoke all on table public.blue_one_achievements from public, anon, authenticated;
grant select on table public.blue_one_achievements to authenticated;
grant insert on table public.blue_one_achievements to authenticated;

create policy blue_one_read_own on public.blue_one_achievements
  for select to authenticated using ((select auth.uid()) = user_id);
create policy blue_one_insert_own on public.blue_one_achievements
  for insert to authenticated with check ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
