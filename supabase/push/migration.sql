-- Saturday Foundry — push notifications (10.1.72). Additive: new objects only.
-- Applied to production on 2026-12-21 as migration "push_notifications". The sender function is
-- supabase/push/functions/push-notify (deployed with JWT verification off; it checks callers itself).
--
--   public.push_subscriptions   one row per device a coach turned alerts on for. No direct client
--                               access: coaches use push_subscribe / push_unsubscribe below.
--   private.push_keys           the signing key pair the sender function creates on first use.
--   private.push_events         one row per alert already sent, so nothing is sent twice.
--   private.push_config         a secret generated here, used only by the database to poke the sender.
--   push_internal_*             service-role-only helpers for the sender function.
--   push_live_poke trigger      pokes the sender when a coach goes live. It can never fail a write.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|mozilla\.com|notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  alerts jsonb not null default '{"score":true,"week":true,"live":true}'::jsonb,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions(user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;

create table if not exists private.push_keys (id smallint primary key default 1 check (id = 1), public_key text not null, private_jwk jsonb not null, created_at timestamptz not null default now());
create table if not exists private.push_events (key text primary key, created_at timestamptz not null default now());
create table if not exists private.push_config (id smallint primary key default 1 check (id = 1), secret text not null, url text not null);
insert into private.push_config (id, secret, url)
values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'https://byenidxnyuqzrcrbwihm.supabase.co/functions/v1/push-notify')
on conflict (id) do nothing;

create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_alerts jsonb default null, p_user_agent text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_alerts jsonb;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  v_alerts := jsonb_build_object(
    'score', coalesce((p_alerts->>'score')::boolean, true),
    'week',  coalesce((p_alerts->>'week')::boolean, true),
    'live',  coalesce((p_alerts->>'live')::boolean, true));
  delete from public.push_subscriptions s where s.endpoint = p_endpoint and s.user_id <> v_user;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, alerts, user_agent)
  values (v_user, p_endpoint, p_p256dh, p_auth, v_alerts, left(p_user_agent, 200))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, alerts = excluded.alerts, user_agent = excluded.user_agent, updated_at = now();
  delete from public.push_subscriptions s where s.user_id = v_user and s.id not in (select k.id from public.push_subscriptions k where k.user_id = v_user order by k.updated_at desc limit 8);
  return jsonb_build_object('ok', true, 'alerts', v_alerts);
end $$;

create or replace function public.push_unsubscribe(p_endpoint text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  delete from public.push_subscriptions s where s.endpoint = p_endpoint and s.user_id = auth.uid();
  return found;
end $$;

create or replace function public.push_internal_keys()
returns jsonb language sql security definer set search_path = '' as $$
  select to_jsonb(k) from private.push_keys k where k.id = 1
$$;

create or replace function public.push_internal_keys_init(p_public text, p_jwk jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  insert into private.push_keys (id, public_key, private_jwk) values (1, p_public, p_jwk) on conflict (id) do nothing;
  select to_jsonb(k) into v from private.push_keys k where k.id = 1;
  return v;
end $$;

create or replace function public.push_internal_secret_ok(p_secret text)
returns boolean language sql security definer set search_path = '' as $$
  select exists (select 1 from private.push_config c where c.id = 1 and c.secret = p_secret)
$$;

-- Decides which alerts are due for one league and records each so it is only sent once.
-- p_actor is the signed-in member who poked (null when the database poked).
create or replace function public.push_internal_collect(p_dynasty uuid, p_actor uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_name text; v_season uuid; v_week integer; v_key text; v_first boolean; v_n integer;
  v_everyone uuid[]; v_out jsonb := '[]'::jsonb; r record;
begin
  if p_actor is not null and not exists (select 1 from public.dynasty_members dm where dm.dynasty_id = p_dynasty and dm.user_id = p_actor and dm.active) then
    return '[]'::jsonb;
  end if;
  select coalesce(nullif(d.short_name, ''), d.name) into v_name from public.dynasties d where d.id = p_dynasty;
  if v_name is null then return '[]'::jsonb; end if;
  select coalesce(array_agg(dm.user_id), '{}') into v_everyone from public.dynasty_members dm
   where dm.dynasty_id = p_dynasty and dm.active and dm.role::text in ('commissioner', 'member');
  select s.id into v_season from public.seasons s where s.dynasty_id = p_dynasty and s.status::text = 'active' order by s.season_number desc limit 1;

  -- 1. The league moved to a new week. The first time a league is seen its week is only recorded.
  select nullif(ds.settings->>'active_week', '')::integer into v_week from public.dynasty_settings ds where ds.dynasty_id = p_dynasty;
  if v_week is not null and v_season is not null then
    v_first := not exists (select 1 from private.push_events e where e.key like 'week:' || p_dynasty || ':%');
    v_key := 'week:' || p_dynasty || ':' || v_season || ':' || v_week;
    insert into private.push_events (key) values (v_key) on conflict do nothing;
    get diagnostics v_n = row_count;
    if v_n = 1 and not v_first then
      v_out := v_out || jsonb_build_object('kind', 'week', 'tag', v_key, 'title', v_name, 'body', 'The league moved to week ' || v_week || '.',
        'users', to_jsonb(array(select u from unnest(v_everyone) u where u is distinct from p_actor)));
    end if;
  end if;

  -- 2. An opponent reported a final that is waiting for the other coach.
  for r in
    select h.game_id, h.version, h.home_score, h.away_score, sp.display_name as submitter, op.auth_user_id as opponent_user,
      (select t.name from public.game_participants gp join public.teams t on t.id = gp.team_id where gp.game_id = h.game_id and gp.side::text = 'home' limit 1) as home_name,
      (select t.name from public.game_participants gp join public.teams t on t.id = gp.team_id where gp.game_id = h.game_id and gp.side::text = 'away' limit 1) as away_name
    from private.h2h_results h join public.games g on g.id = h.game_id
    left join public.people sp on sp.id = h.submitted_by left join public.people op on op.id = h.opponent_person
    where g.dynasty_id = p_dynasty and h.status = 'pending' and h.updated_at > now() - interval '30 minutes'
  loop
    v_key := 'h2h:' || r.game_id || ':' || r.version;
    insert into private.push_events (key) values (v_key) on conflict do nothing;
    get diagnostics v_n = row_count;
    if v_n = 1 and r.opponent_user is not null then
      v_out := v_out || jsonb_build_object('kind', 'score', 'tag', v_key, 'title', v_name,
        'body', coalesce(r.submitter, 'Your opponent') || ' reported ' || coalesce(r.away_name, 'Away') || ' ' || r.away_score || ', ' || coalesce(r.home_name, 'Home') || ' ' || r.home_score || '. Open the app to confirm.',
        'users', jsonb_build_array(r.opponent_user));
    end if;
  end loop;

  -- 3. A coach started streaming.
  for r in
    select c.person_id, c.live_title, c.started_at, p.display_name, p.auth_user_id
    from public.coach_live_status c join public.people p on p.id = c.person_id
    where c.dynasty_id = p_dynasty and c.is_live and c.started_at > now() - interval '20 minutes'
  loop
    v_key := 'live:' || p_dynasty || ':' || r.person_id || ':' || floor(extract(epoch from r.started_at))::bigint;
    insert into private.push_events (key) values (v_key) on conflict do nothing;
    get diagnostics v_n = row_count;
    if v_n = 1 then
      v_out := v_out || jsonb_build_object('kind', 'live', 'tag', v_key, 'title', v_name,
        'body', r.display_name || ' is live' || coalesce(': ' || nullif(left(r.live_title, 80), ''), '') || '.',
        'users', to_jsonb(array(select u from unnest(v_everyone) u where u is distinct from r.auth_user_id)));
    end if;
  end loop;
  return v_out;
end $$;

revoke all on function public.push_subscribe(text, text, text, jsonb, text) from public, anon;
revoke all on function public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_subscribe(text, text, text, jsonb, text) to authenticated;
grant execute on function public.push_unsubscribe(text) to authenticated;
revoke all on function public.push_internal_keys() from public, anon, authenticated;
revoke all on function public.push_internal_keys_init(text, jsonb) from public, anon, authenticated;
revoke all on function public.push_internal_secret_ok(text) from public, anon, authenticated;
revoke all on function public.push_internal_collect(uuid, uuid) from public, anon, authenticated;
grant execute on function public.push_internal_keys() to service_role;
grant execute on function public.push_internal_keys_init(text, jsonb) to service_role;
grant execute on function public.push_internal_secret_ok(text) to service_role;
grant execute on function public.push_internal_collect(uuid, uuid) to service_role;

create or replace function private.push_live_poke()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_secret text; v_url text;
begin
  if new.is_live and (tg_op = 'INSERT' or old.is_live is distinct from true) then
    select c.secret, c.url into v_secret, v_url from private.push_config c where c.id = 1;
    if v_secret is not null then
      perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '2500');
      perform extensions.http(('POST', v_url, array[extensions.http_header('x-push-secret', v_secret)], 'application/json', jsonb_build_object('dynasty_id', new.dynasty_id)::text)::extensions.http_request);
    end if;
  end if;
  return null;
exception when others then
  return null;
end $$;
create or replace trigger push_live_poke after insert or update of is_live on public.coach_live_status
for each row execute function private.push_live_poke();
