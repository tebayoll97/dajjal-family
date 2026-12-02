create table if not exists public.df_store_products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  tagline text,
  description text not null default '',
  content_summary text,
  product_type text not null default 'ebook' check (product_type in ('ebook', 'download', 'template')),
  price integer not null check (price >= 0),
  compare_at_price integer check (compare_at_price is null or compare_at_price >= price),
  cover_image_url text,
  file_path text not null,
  status text not null default 'draft' check (status in ('draft', 'active', 'archived')),
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.df_store_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_name text not null,
  customer_email text not null,
  amount integer not null check (amount >= 0),
  currency text not null default 'IDR' check (currency = 'IDR'),
  payment_provider text not null default 'midtrans',
  provider_order_id text not null unique,
  provider_transaction_id text,
  payment_type text,
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'expired', 'cancelled')),
  snap_token text,
  snap_redirect_url text,
  paid_at timestamptz,
  provider_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.df_store_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.df_store_orders(id) on delete cascade,
  product_id uuid references public.df_store_products(id) on delete set null,
  product_slug text not null,
  product_title text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null default 1 check (quantity > 0),
  line_total integer not null check (line_total >= 0),
  file_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists df_store_products_public_idx on public.df_store_products (status, featured desc, sort_order, created_at desc);
create index if not exists df_store_orders_status_created_idx on public.df_store_orders (payment_status, created_at desc);
create index if not exists df_store_order_items_order_idx on public.df_store_order_items (order_id);
alter table public.df_store_products enable row level security;
alter table public.df_store_orders enable row level security;
alter table public.df_store_order_items enable row level security;
revoke all on public.df_store_products from anon, authenticated;
revoke all on public.df_store_orders from anon, authenticated;
revoke all on public.df_store_order_items from anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('df-store-products', 'df-store-products', false, 52428800,
  array['application/pdf', 'application/epub+zip', 'application/zip', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
comment on table public.df_store_products is 'DAJJAL FAMILY Store digital products. Public reads are mediated by server routes.';
comment on table public.df_store_orders is 'Guest checkout orders and verified payment state.';
comment on table public.df_store_order_items is 'Immutable purchase snapshots used for digital fulfillment.';
