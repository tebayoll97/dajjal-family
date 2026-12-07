-- Durable application-level rate limits for sensitive DV Store API routes.
create schema if not exists private;

create table if not exists private.store_api_rate_limits (
  scope text not null,
  ip_hash text not null,
  window_started_at timestamptz not null,
  request_count integer not null default 0,
  primary key (scope, ip_hash, window_started_at)
);

create table if not exists private.store_api_rate_limit_config (
  id boolean primary key default true check (id),
  hash_salt text not null
);

insert into private.store_api_rate_limit_config (id, hash_salt)
values (true, encode(gen_random_bytes(32), 'hex'))
on conflict (id) do nothing;

alter table private.store_api_rate_limits enable row level security;
alter table private.store_api_rate_limit_config enable row level security;
revoke all on schema private from public, anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated, service_role;

create or replace function public.consume_store_api_rate_limit(
  p_scope text,
  p_client_ip inet
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_claims jsonb;
  v_role text;
  v_salt text;
  v_ip_hash text;
  v_window timestamptz;
  v_count integer;
  v_limit integer;
begin
  v_claims := coalesce(
    nullif(pg_catalog.current_setting('request.jwt.claims', true), ''),
    nullif(pg_catalog.current_setting('request.jwt', true), ''),
    '{}'
  )::jsonb;

  v_role := coalesce(
    v_claims ->> 'role',
    pg_catalog.current_setting('request.jwt.claim.role', true),
    ''
  );

  if v_role <> 'service_role' then
    raise insufficient_privilege using
      message = 'Only trusted server requests may consume this rate limit.';
  end if;

  if p_client_ip is null then
    raise invalid_parameter_value using message = 'A valid client IP is required.';
  end if;

  v_limit := case p_scope
    when 'checkout' then 5
    when 'product_access' then 60
    when 'guest_claim' then 10
    when 'download' then 20
    else null
  end;

  if v_limit is null then
    raise invalid_parameter_value using message = 'Invalid store API rate-limit scope.';
  end if;

  select c.hash_salt into v_salt
  from private.store_api_rate_limit_config as c
  where c.id = true;

  if v_salt is null then
    raise sqlstate '55000'
      using message = 'Store API rate limiter is not configured.';
  end if;

  v_ip_hash := pg_catalog.encode(
    pg_catalog.sha256(
      pg_catalog.convert_to(v_salt || ':' || pg_catalog.host(p_client_ip), 'UTF8')
    ),
    'hex'
  );

  v_window := pg_catalog.to_timestamp(
    pg_catalog.floor(extract(epoch from pg_catalog.clock_timestamp()) / 600) * 600
  );

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('store:' || p_scope || ':' || v_ip_hash, 0)
  );

  insert into private.store_api_rate_limits (
    scope, ip_hash, window_started_at, request_count
  )
  values (p_scope, v_ip_hash, v_window, 1)
  on conflict (scope, ip_hash, window_started_at)
  do update set request_count = private.store_api_rate_limits.request_count + 1
  returning request_count into v_count;

  delete from private.store_api_rate_limits
  where window_started_at < v_window - interval '1 day';

  return v_count <= v_limit;
end;
$function$;

revoke all on function public.consume_store_api_rate_limit(text, inet)
  from public, anon, authenticated;
grant execute on function public.consume_store_api_rate_limit(text, inet)
  to service_role;
