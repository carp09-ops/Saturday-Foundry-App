-- Applied to production 2026-12-22. League views were readable without signing in, and v_coach_live was editable.
do $m$
declare v text; d text; f text;
begin
 perform set_config('lock_timeout','5s',true);
 foreach v in array array['v_season_programs','v_program_standings','v_my_programs','v_stream_channels','v_coach_live'] loop
  execute format('alter view public.%I set (security_invoker=true)',v);
 end loop;
 -- The two large views keep their output and speed; they gain a members-only filter.
 f:='(coalesce((select auth.role()),'''') not in (''anon'',''authenticated'') or g.dynasty_id = any (array(select dm.dynasty_id from public.dynasty_members dm where dm.user_id = (select auth.uid()) and dm.active)))';
 d:=rtrim(rtrim(pg_get_viewdef('public.v_schedule_entries'::regclass)),';');
 execute 'create or replace view public.v_schedule_entries as '||d||' where '||f;
 d:=rtrim(rtrim(pg_get_viewdef('public.v_game_entries'::regclass)),';');
 execute 'create or replace view public.v_game_entries as '||d||' and '||f;
 drop policy "members read live status" on public.coach_live_status;
 create policy "members read live status" on public.coach_live_status for select to authenticated using (private.is_dynasty_member(dynasty_id));
 foreach v in array array['v_season_programs','v_program_standings','v_schedule_entries','v_game_entries','v_my_programs','v_stream_channels','v_coach_live','coach_live_status'] loop
  execute format('revoke all on public.%I from anon',v);
  execute format('revoke insert,update,delete,truncate,references,trigger on public.%I from authenticated',v);
 end loop;
end $m$;
