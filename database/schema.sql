-- Run once in Supabase SQL Editor. No direct public access to the table.
create table if not exists public.apex_time_trial (
  player_id uuid not null,
  player_name text not null check (char_length(player_name) between 1 and 24),
  track text not null check (track in ('oval','panjang','mandalika','jerez','qatar','velocity_oval','apex_grand','titan_ridge')),
  mode text not null check (mode in ('OFF','V','VA')),
  lap_ms integer not null check (lap_ms between 1000 and 3600000),
  off_count integer not null check (off_count between 0 and 10000),
  off_ms integer not null check (off_ms between 0 and lap_ms),
  game_version text not null check (game_version = '1.0.0'),
  achieved_at timestamptz not null default now(),
  primary key (player_id,track,mode,game_version)
);
create index if not exists apex_rank_idx on public.apex_time_trial (track,mode,game_version,lap_ms,achieved_at);
alter table public.apex_time_trial enable row level security;
revoke all on table public.apex_time_trial from anon, authenticated;
grant select, insert, update on public.apex_time_trial to service_role;
create or replace function public.apex_submit_record(
 p_player_id uuid,p_player_name text,p_track text,p_mode text,
 p_lap_ms integer,p_off_count integer,p_off_ms integer,p_game_version text
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
 insert into public.apex_time_trial as old (player_id,player_name,track,mode,lap_ms,off_count,off_ms,game_version)
 values (p_player_id,p_player_name,p_track,p_mode,p_lap_ms,p_off_count,p_off_ms,p_game_version)
 on conflict (player_id,track,mode,game_version) do update set
 player_name=excluded.player_name,lap_ms=excluded.lap_ms,off_count=excluded.off_count,
 off_ms=excluded.off_ms,achieved_at=now()
 where excluded.lap_ms<old.lap_ms;
 get diagnostics changed = row_count;
 return changed>0;
end;
$$;
revoke all on function public.apex_submit_record(uuid,text,text,text,integer,integer,integer,text) from public, anon, authenticated;
grant execute on function public.apex_submit_record(uuid,text,text,text,integer,integer,integer,text) to service_role;
notify pgrst, 'reload schema';

-- Existing installations: expand the original constraint without deleting records.
alter table public.apex_time_trial
  drop constraint if exists apex_time_trial_track_check;
alter table public.apex_time_trial
  add constraint apex_time_trial_track_check
  check (track in ('oval','panjang','mandalika','jerez','qatar','velocity_oval','apex_grand','titan_ridge'));
