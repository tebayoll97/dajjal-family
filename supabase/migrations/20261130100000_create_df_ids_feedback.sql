begin;

create table if not exists public.df_ids_feedback (
  id uuid primary key default gen_random_uuid(),
  name varchar(16) not null,
  server_number smallint not null,
  message varchar(1000) not null,
  created_at timestamptz not null default now(),
  constraint df_ids_feedback_name_check check (char_length(btrim(name)) between 1 and 16),
  constraint df_ids_feedback_server_check check (server_number between 1 and 999),
  constraint df_ids_feedback_message_check check (char_length(btrim(message)) between 1 and 1000)
);

create index if not exists df_ids_feedback_created_idx
  on public.df_ids_feedback (created_at desc, id desc);

create index if not exists df_ids_feedback_sender_rate_idx
  on public.df_ids_feedback (lower(name), server_number, created_at desc);

alter table public.df_ids_feedback enable row level security;
revoke all on table public.df_ids_feedback from public, anon, authenticated;
grant select, insert, delete on table public.df_ids_feedback to service_role;

comment on table public.df_ids_feedback is
  'Public IDS alliance feedback. All reads/writes are mediated by server routes; browser roles have no table privileges.';

create or replace function public.create_df_ids_feedback(
  p_name text,
  p_server_number integer,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_name text := pg_catalog.btrim(p_name);
  v_message text := pg_catalog.btrim(p_message);
  v_last_created_at timestamptz;
  v_id uuid;
begin
  if v_name is null or pg_catalog.char_length(v_name) < 1 or pg_catalog.char_length(v_name) > 16 then
    raise exception using errcode = '22023', message = 'IDS_FEEDBACK_INVALID_NAME';
  end if;

  if p_server_number is null or p_server_number < 1 or p_server_number > 999 then
    raise exception using errcode = '22023', message = 'IDS_FEEDBACK_INVALID_SERVER';
  end if;

  if v_message is null or pg_catalog.char_length(v_message) < 1 or pg_catalog.char_length(v_message) > 1000 then
    raise exception using errcode = '22023', message = 'IDS_FEEDBACK_INVALID_MESSAGE';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(pg_catalog.lower(v_name) || ':' || p_server_number::text, 0)
  );

  select f.created_at
    into v_last_created_at
    from public.df_ids_feedback as f
   where pg_catalog.lower(f.name) = pg_catalog.lower(v_name)
     and f.server_number = p_server_number
   order by f.created_at desc
   limit 1;

  if v_last_created_at is not null and v_last_created_at > pg_catalog.now() - interval '60 seconds' then
    raise exception using errcode = 'P0001', message = 'IDS_FEEDBACK_RATE_LIMITED';
  end if;

  insert into public.df_ids_feedback (name, server_number, message)
  values (v_name, p_server_number, v_message)
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.create_df_ids_feedback(text, integer, text) from public, anon, authenticated;
grant execute on function public.create_df_ids_feedback(text, integer, text) to service_role;

commit;
