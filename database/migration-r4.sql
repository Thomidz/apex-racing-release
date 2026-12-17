-- Run in Supabase SQL Editor before deploying Revision 4.
-- All historical records are retained under their original track identifiers.
begin;
alter table public.apex_time_trial
    drop constraint if exists apex_time_trial_track_check;
alter table public.apex_time_trial
    add constraint apex_time_trial_track_check
    check (track in ('oval','panjang','mandalika','jerez','qatar','velocity_oval','apex_grand','titan_ridge'));
commit;
notify pgrst, 'reload schema';
