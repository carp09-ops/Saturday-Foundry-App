-- Mid-game scores read from coach streams. Display only: never a result, never read by standings.
create table public.stream_live_scores (
 game_id uuid primary key references public.games(id) on delete cascade,
 dynasty_id uuid not null references public.dynasties(id) on delete cascade,
 season_id uuid not null references public.seasons(id) on delete cascade,
 person_id uuid not null references public.people(id) on delete cascade,
 week_number integer not null,
 home_score integer not null check(home_score between 0 and 250),
 away_score integer not null check(away_score between 0 and 250),
 period text check(period in ('Q1','Q2','HALF','Q3','Q4','OT')),
 clock text check(clock ~ '^\d{1,2}:\d{2}$'),
 captured_at timestamptz not null default now()
);
create index stream_live_scores_dynasty on public.stream_live_scores(dynasty_id);
alter table public.stream_live_scores enable row level security;
revoke all on public.stream_live_scores from public,anon,authenticated;
grant select on public.stream_live_scores to authenticated;
grant all on public.stream_live_scores to service_role;
create policy stream_live_scores_member_read on public.stream_live_scores for select to authenticated
 using(private.is_dynasty_member(dynasty_id));
