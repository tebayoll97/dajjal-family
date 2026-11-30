begin;

create table if not exists public.df_ids_event_schedules (
  id uuid primary key default gen_random_uuid(),
  event_type text not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz,
  recurrence text not null default 'none',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  constraint df_ids_event_schedules_type_check check (
    event_type in (
      'frankenstein_r1',
      'frankenstein_r2',
      'zombie_siege_r1',
      'zombie_siege_r2',
      'bgb',
      'capital_war',
      'svs',
      'mutant_beast'
    )
  ),
  constraint df_ids_event_schedules_recurrence_check check (
    recurrence in ('none', 'weekly', 'biweekly', 'every3days')
  ),
  constraint df_ids_event_schedules_dates_check check (
    ends_at is null or ends_at >= starts_at
  )
);

create index if not exists df_ids_event_schedules_starts_at_idx
  on public.df_ids_event_schedules (starts_at);

alter table public.df_ids_event_schedules enable row level security;
revoke all on table public.df_ids_event_schedules from public, anon, authenticated;
grant select, insert, update, delete on table public.df_ids_event_schedules to service_role;

comment on table public.df_ids_event_schedules is
  'IDS alliance weekly event schedule. All access is mediated by server routes; browser roles have no direct table privileges.';

commit;
