-- Extend the same per-account, per-device counter used by sync_blue_playtime.
alter table public.blue_playtime
  drop constraint blue_playtime_game_id_check,
  add constraint blue_playtime_game_id_check
    check (game_id in ('knopik-go','knopik-tap','irbis-game','ottisk','blue-game','go2'));
