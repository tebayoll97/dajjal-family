-- Secure guest-order access with a high-entropy browser-held token.
-- Existing guest orders remain readable through the legacy compatibility path until their owners migrate.
alter table public.df_store_orders
  add column if not exists guest_access_token_hash text;

create index if not exists df_store_orders_guest_token_hash_idx
  on public.df_store_orders (guest_access_token_hash)
  where guest_access_token_hash is not null;

-- One active or paid ownership reservation per buyer and digital product.
create table if not exists public.df_store_purchase_reservations (
  id uuid primary key default gen_random_uuid(),
  owner_key text not null,
  product_id uuid not null references public.df_store_products(id) on delete restrict,
  order_id uuid not null references public.df_store_orders(id) on delete cascade,
  reservation_status text not null default 'pending'
    check (reservation_status in ('pending','paid','released')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint df_store_purchase_reservations_owner_product_key unique(owner_key, product_id)
);

create index if not exists df_store_purchase_reservations_order_idx
  on public.df_store_purchase_reservations(order_id);

-- Backfill the latest paid order in preference to pending orders for historical buyers.
with candidates as (
  select
    case
      when o.user_id is not null then 'account:' || o.user_id::text
      else 'guest:' || md5(lower(trim(coalesce(o.customer_email,''))))
    end as owner_key,
    i.product_id,
    o.id as order_id,
    o.payment_status,
    o.created_at,
    row_number() over (
      partition by
        case
          when o.user_id is not null then 'account:' || o.user_id::text
          else 'guest:' || md5(lower(trim(coalesce(o.customer_email,''))))
        end,
        i.product_id
      order by (o.payment_status = 'paid') desc, o.created_at desc, o.id
    ) as rn
  from public.df_store_orders o
  join public.df_store_order_items i on i.order_id = o.id
  where o.payment_status in ('paid','pending')
    and i.product_id is not null
)
insert into public.df_store_purchase_reservations
  (owner_key, product_id, order_id, reservation_status)
select owner_key, product_id, order_id,
  case when payment_status = 'paid' then 'paid' else 'pending' end
from candidates
where rn = 1
on conflict (owner_key, product_id) do nothing;

alter table public.df_store_purchase_reservations enable row level security;
revoke all on public.df_store_purchase_reservations from anon, authenticated;
grant select, insert, update, delete on public.df_store_purchase_reservations to service_role;
