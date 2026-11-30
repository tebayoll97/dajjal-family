begin;

alter table public.df_alliance_members
  add column if not exists gender text check (gender in ('male','female')),
  add column if not exists hq_level integer check (hq_level between 1 and 50),
  add column if not exists avatar_url text;

create table if not exists public.df_alliance_position_assignments (
  id uuid primary key default gen_random_uuid(),
  alliance_id uuid not null references public.df_alliances(id) on delete cascade,
  member_id uuid not null references public.df_alliance_members(id) on delete cascade,
  position_key text not null check (position_key in ('war','recruiter','muse','butler')),
  assignment_type text not null check (assignment_type in ('lead','assistant')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (alliance_id, position_key, assignment_type),
  unique (alliance_id, member_id)
);

create index if not exists df_alliance_position_assignments_member_idx
  on public.df_alliance_position_assignments(member_id);

alter table public.df_alliance_position_assignments enable row level security;
revoke all on public.df_alliance_position_assignments from public, anon, authenticated;
grant select, insert, update, delete on public.df_alliance_position_assignments to service_role;

comment on column public.df_alliance_members.gender is 'Optional player gender for roster icon presentation.';
comment on column public.df_alliance_members.hq_level is 'Optional in-game headquarters level.';
comment on column public.df_alliance_members.avatar_url is 'Avatar URL; hosted in the centralized IDS Google Drive folder when Drive integration is enabled.';
comment on table public.df_alliance_position_assignments is 'IDS four special positions, each with one lead and one assistant.';
commit;