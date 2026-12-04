-- Add a single semantic label for DV FAMILY STORE catalog products.
-- Preserve legacy Featured products and keep the existing featured flag synchronized by the API.
alter table public.df_store_products
  add column if not exists catalog_label text not null default 'none';

update public.df_store_products
set catalog_label = case when featured then 'featured' else 'none' end
where catalog_label is null or catalog_label = 'none';

alter table public.df_store_products
  drop constraint if exists df_store_products_catalog_label_check;

alter table public.df_store_products
  add constraint df_store_products_catalog_label_check
  check (catalog_label = any (array['none','featured','promo','limited','bundle']::text[]));

create index if not exists idx_df_store_products_catalog_label
  on public.df_store_products (catalog_label, status, sort_order);
