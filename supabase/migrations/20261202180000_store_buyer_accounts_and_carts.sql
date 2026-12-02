alter table public.df_store_orders
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists customer_phone text;

alter table public.df_store_orders
  alter column customer_email drop not null;

create index if not exists df_store_orders_user_created_idx
  on public.df_store_orders (user_id, created_at desc)
  where user_id is not null;

create table if not exists public.df_store_carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.df_store_products(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create index if not exists df_store_carts_user_idx on public.df_store_carts(user_id);
alter table public.df_store_carts enable row level security;
revoke all on public.df_store_carts from anon, authenticated;
