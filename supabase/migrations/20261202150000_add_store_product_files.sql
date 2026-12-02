-- DV FAMILY STORE: multiple files and external delivery providers per digital product.
create table if not exists public.df_store_product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.df_store_products(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  provider text not null check (provider in ('supabase', 'google_drive', 'external_url')),
  storage_path text,
  external_url text,
  file_name text,
  mime_type text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint df_store_product_files_source_check check (
    (provider = 'supabase' and storage_path is not null and external_url is null)
    or (provider in ('google_drive','external_url') and external_url ~ '^https://')
  )
);
create index if not exists df_store_product_files_product_idx
  on public.df_store_product_files(product_id, is_active, sort_order, created_at);
alter table public.df_store_product_files enable row level security;
revoke all on public.df_store_product_files from anon, authenticated;
-- Preserve every existing product's current private Storage file as its first delivery item.
insert into public.df_store_product_files(product_id, title, provider, storage_path, file_name, mime_type, sort_order)
select id, title, 'supabase', file_path, regexp_replace(file_path, '^.*/', ''), 'application/octet-stream', 0
from public.df_store_products
where file_path is not null and btrim(file_path) <> ''
  and not exists (select 1 from public.df_store_product_files f where f.product_id = df_store_products.id);
comment on table public.df_store_product_files is 'DV FAMILY STORE digital product delivery files. Access is mediated by server routes after a paid order.';
