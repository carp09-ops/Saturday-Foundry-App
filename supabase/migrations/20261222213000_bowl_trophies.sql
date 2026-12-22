-- Bowl wins now earn a trophy automatically, the way conference and national titles already did.
-- A CFP game counts as a bowl win only when it is played as a named bowl (Cotton, Peach, Rose...).
create or replace function private.bowl_award_name(p_event text, p_week_label text)
returns text language sql immutable set search_path to '' as $f$
  with e as (select trim(regexp_replace(coalesce(p_event,''),'\s*[—–-]\s*CFP.*$','','i')) ev, trim(coalesce(p_week_label,'')) wl)
  select case
    when lower(ev) in ('','bowl game','bowl') then case when wl ~* '\mbowl\M' and wl !~* '^bowl' then wl else 'Bowl Game' end
    when ev !~* '\mbowl\M' then ev||' Bowl'
    else ev end from e
$f$;
revoke all on function private.bowl_award_name(text,text) from public, anon, authenticated;

create or replace function private.sync_championship_award_from_game(p_game_id uuid)
 returns void language plpgsql security definer set search_path to ''
as $function$
declare
  v_game public.games%rowtype;
  v_winner public.game_participants%rowtype;
  v_person_name text;
  v_team_name text;
  v_conference text;
  v_award_type public.award_type;
  v_award_name text;
begin
  if p_game_id is null then return; end if;

  select * into v_game
  from public.games
  where id = p_game_id;

  -- Always clear any award previously generated from this exact game. If a result
  -- or classification is corrected, the hardware ledger will be rebuilt below.
  delete from public.awards
  where metadata->>'source' = 'auto_from_game'
    and metadata->>'game_id' = p_game_id::text;

  if not found and v_game.id is null then return; end if;
  if v_game.status <> 'completed'::public.game_status then return; end if;

  if v_game.game_type = 'conference_championship'::public.game_type then
    v_award_type := 'conference_championship'::public.award_type;
  elsif v_game.game_type = 'national_championship'::public.game_type
     or (v_game.game_type = 'playoff'::public.game_type and lower(coalesce(v_game.event_name,'')) like '%national championship%') then
    v_award_type := 'national_championship'::public.award_type;
  elsif v_game.game_type = 'bowl'::public.game_type
     or (v_game.game_type = 'playoff'::public.game_type and coalesce(v_game.event_name,'') ~* '\mbowl\M') then
    v_award_type := 'bowl_championship'::public.award_type;
  else
    return;
  end if;

  select gp.* into v_winner
  from public.game_participants gp
  where gp.game_id = p_game_id
    and gp.result = 'W'
    and gp.person_id is not null
    and gp.season_program_id is not null
  order by gp.is_primary desc, gp.created_at
  limit 1;

  if v_winner.id is null then return; end if;

  select p.display_name into v_person_name
  from public.people p
  where p.id = v_winner.person_id;

  select t.name, t.conference into v_team_name, v_conference
  from public.teams t
  where t.id = v_winner.team_id;

  if v_award_type = 'national_championship'::public.award_type then
    v_award_name := case
      when nullif(trim(v_game.event_name),'') is not null then trim(v_game.event_name)
      else 'National Championship'
    end;
  elsif v_award_type = 'bowl_championship'::public.award_type then
    v_award_name := private.bowl_award_name(v_game.event_name, v_game.week_label);
  else
    v_award_name := case
      when nullif(trim(v_game.event_name),'') is not null
       and lower(trim(v_game.event_name)) not in ('conference championship','conference championship game')
        then trim(v_game.event_name)
      when nullif(trim(v_conference),'') is not null
        then trim(v_conference) || ' Championship'
      else 'Conference Championship'
    end;
  end if;

  -- Historical/manual awards remain authoritative. Only create hardware when
  -- this coach/season/type is not already represented in the ledger. A coach can
  -- win more than one bowl in a season (CFP), so bowls are matched by name too.
  if not exists (
    select 1
    from public.awards a
    where a.dynasty_id = v_game.dynasty_id
      and a.season_id = v_game.season_id
      and a.person_id = v_winner.person_id
      and a.type = v_award_type
      and (v_award_type <> 'bowl_championship'::public.award_type
           or lower(regexp_replace(a.name,'[^a-zA-Z0-9]','','g')) = lower(regexp_replace(v_award_name,'[^a-zA-Z0-9]','','g')))
  ) then
    insert into public.awards(
      dynasty_id, season_id, type, name, program_id, person_id, recipient_name, metadata
    ) values (
      v_game.dynasty_id,
      v_game.season_id,
      v_award_type,
      v_award_name,
      v_winner.season_program_id,
      v_winner.person_id,
      v_person_name,
      jsonb_build_object(
        'source','auto_from_game',
        'game_id',p_game_id,
        'team_name',v_team_name,
        'synced_at',now()
      )
    );
  end if;
end;
$function$;

-- Bowls already played. Conference and national titles are left exactly as they are.
do $b$ declare g uuid; begin
  for g in select id from public.games where status='completed' and (game_type='bowl' or (game_type='playoff' and coalesce(event_name,'') ~* '\mbowl\M' and lower(event_name) not like '%national championship%')) order by created_at loop
    perform private.sync_championship_award_from_game(g);
  end loop;
end $b$;
