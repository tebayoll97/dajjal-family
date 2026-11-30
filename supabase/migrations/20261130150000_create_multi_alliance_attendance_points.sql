begin;

create table if not exists public.df_game_servers (
  id uuid primary key default gen_random_uuid(),
  game_key text not null,
  server_number integer not null check (server_number between 1 and 99999),
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (game_key, server_number)
);

create table if not exists public.df_alliances (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.df_game_servers(id) on delete restrict,
  slug text not null unique,
  name text not null,
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.df_alliance_members (
  id uuid primary key default gen_random_uuid(),
  alliance_id uuid not null references public.df_alliances(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  game_uid text,
  alliance_rank text not null default 'R1' check (alliance_rank in ('R1','R2','R3','R4','R5')),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (alliance_id, nickname),
  unique (alliance_id, game_uid)
);

create index if not exists df_alliance_members_rank_points_idx
  on public.df_alliance_members (alliance_id, alliance_rank, nickname)
  where status = 'active';

create table if not exists public.df_alliance_events (
  id uuid primary key default gen_random_uuid(),
  alliance_id uuid not null references public.df_alliances(id) on delete cascade,
  event_key text not null,
  title text not null,
  default_points integer not null default 0 check (default_points between 0 and 100000),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 1440),
  recurrence text not null default 'none' check (recurrence in ('none','weekly','biweekly','every_3_days')),
  is_active boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (alliance_id, event_key)
);

create table if not exists public.df_event_occurrences (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.df_alliance_events(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled','open','closed','cancelled')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  check (ends_at is null or ends_at >= starts_at),
  unique (event_id, starts_at)
);

create table if not exists public.df_event_attendance (
  id uuid primary key default gen_random_uuid(),
  occurrence_id uuid not null references public.df_event_occurrences(id) on delete cascade,
  member_id uuid not null references public.df_alliance_members(id) on delete cascade,
  attendance_status text not null default 'present' check (attendance_status in ('present','absent')),
  points_awarded integer not null default 0 check (points_awarded between 0 and 100000),
  marked_by uuid references auth.users(id) on delete set null,
  marked_at timestamptz not null default now(),
  unique (occurrence_id, member_id)
);

create table if not exists public.df_member_point_transactions (
  id uuid primary key default gen_random_uuid(),
  alliance_id uuid not null references public.df_alliances(id) on delete cascade,
  member_id uuid not null references public.df_alliance_members(id) on delete cascade,
  attendance_id uuid unique references public.df_event_attendance(id) on delete cascade,
  points_delta integer not null check (points_delta between -100000 and 100000),
  reason text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists df_event_occurrences_event_starts_idx
  on public.df_event_occurrences (event_id, starts_at desc);
create index if not exists df_event_attendance_member_idx
  on public.df_event_attendance (member_id, marked_at desc);
create index if not exists df_member_point_transactions_member_idx
  on public.df_member_point_transactions (member_id, created_at desc);
create index if not exists df_member_point_transactions_alliance_idx
  on public.df_member_point_transactions (alliance_id, member_id);

alter table public.df_game_servers enable row level security;
alter table public.df_alliances enable row level security;
alter table public.df_alliance_members enable row level security;
alter table public.df_alliance_events enable row level security;
alter table public.df_event_occurrences enable row level security;
alter table public.df_event_attendance enable row level security;
alter table public.df_member_point_transactions enable row level security;

revoke all on public.df_game_servers, public.df_alliances, public.df_alliance_members,
  public.df_alliance_events, public.df_event_occurrences, public.df_event_attendance,
  public.df_member_point_transactions from public, anon, authenticated;
grant select, insert, update, delete on public.df_game_servers, public.df_alliances,
  public.df_alliance_members, public.df_alliance_events, public.df_event_occurrences,
  public.df_event_attendance, public.df_member_point_transactions to service_role;

insert into public.df_game_servers (game_key, server_number, display_name)
values ('darkwar_survival', 278, 'Server 278')
on conflict (game_key, server_number) do nothing;

insert into public.df_alliances (server_id, slug, name)
select id, 'ids', 'IDS'
from public.df_game_servers
where game_key = 'darkwar_survival' and server_number = 278
on conflict (slug) do nothing;

insert into public.df_alliance_events
  (alliance_id, event_key, title, default_points, duration_minutes, recurrence, config)
select a.id, v.event_key, v.title, v.points, v.duration, v.recurrence, v.config
from public.df_alliances a
cross join (values
  ('zombie_siege_r1','Zombie Siege Round 1',0,null::integer,'biweekly','{}'::jsonb),
  ('zombie_siege_r2','Zombie Siege Round 2',0,null::integer,'biweekly','{}'::jsonb),
  ('frankenstein_r1','Frankenstein Round 1',0,30,'every_3_days','{}'::jsonb),
  ('frankenstein_r2','Frankenstein Round 2',0,30,'every_3_days','{}'::jsonb),
  ('bgb','Black Gold Battle',0,null::integer,'biweekly',
    '{"voting_days":["monday","tuesday"],"voting_server_times":["02:00","10:00","19:00"],"registration_days":["wednesday","thursday"],"registration_closes":"friday","event_day":"sunday","team_capacity":{"main":20,"reserve":10}}'::jsonb),
  ('capital_war','Capital War',0,null::integer,'none','{}'::jsonb),
  ('svs','SvS',0,null::integer,'none','{}'::jsonb)
) as v(event_key,title,points,duration,recurrence,config)
where a.slug = 'ids'
on conflict (alliance_id, event_key) do nothing;

create or replace function public.df_set_event_attendance(
  p_occurrence_id uuid,
  p_member_id uuid,
  p_present boolean,
  p_points integer,
  p_actor uuid
)
returns table(attendance_id uuid, attendance_status text, points_delta integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attendance_id uuid;
  v_alliance_id uuid;
  v_status text;
  v_delta integer;
begin
  if p_points < 0 or p_points > 100000 then
    raise exception 'Invalid point amount';
  end if;

  select a.id into v_alliance_id
  from public.df_event_occurrences o
  join public.df_alliance_events e on e.id = o.event_id
  join public.df_alliances a on a.id = e.alliance_id
  join public.df_alliance_members m on m.alliance_id = a.id and m.id = p_member_id
  where o.id = p_occurrence_id;

  if v_alliance_id is null then
    raise exception 'Occurrence/member mismatch';
  end if;

  insert into public.df_event_attendance
    (occurrence_id, member_id, attendance_status, points_awarded, marked_by, marked_at)
  values
    (p_occurrence_id, p_member_id, case when p_present then 'present' else 'absent' end,
     case when p_present then p_points else 0 end, p_actor, now())
  on conflict (occurrence_id, member_id) do update
    set attendance_status = excluded.attendance_status,
        points_awarded = excluded.points_awarded,
        marked_by = excluded.marked_by,
        marked_at = now()
  returning id, df_event_attendance.attendance_status into v_attendance_id, v_status;

  v_delta := case when p_present then p_points else 0 end;

  if p_present and p_points > 0 then
    insert into public.df_member_point_transactions
      (alliance_id, member_id, attendance_id, points_delta, reason, created_by)
    values (v_alliance_id, p_member_id, v_attendance_id, p_points, 'Event attendance', p_actor)
    on conflict (attendance_id) do update
      set points_delta = excluded.points_delta,
          reason = excluded.reason,
          created_by = excluded.created_by;
  else
    delete from public.df_member_point_transactions
    where attendance_id = v_attendance_id;
  end if;

  return query select v_attendance_id, v_status, v_delta;
end;
$$;

revoke all on function public.df_set_event_attendance(uuid,uuid,boolean,integer,uuid) from public, anon, authenticated;
grant execute on function public.df_set_event_attendance(uuid,uuid,boolean,integer,uuid) to service_role;

comment on table public.df_alliances is 'Multi-tenant alliance registry. Every alliance is scoped to one game server.';
comment on table public.df_alliance_members is 'Alliance roster. Member rank is the in-game R1-R5 role; points are derived from the ledger.';
comment on table public.df_event_attendance is 'Quick attendance marks; one row per member per event occurrence.';
comment on table public.df_member_point_transactions is 'Append-oriented points ledger; attendance_id prevents duplicate event points.';
comment on function public.df_set_event_attendance(uuid,uuid,boolean,integer,uuid) is 'Atomic idempotent attendance and point-ledger update; callable only by service_role.';

commit;
