alter table public.df_store_products
  add column if not exists language text null;

alter table public.df_store_products
  drop constraint if exists df_store_products_language_check;

alter table public.df_store_products
  add constraint df_store_products_language_check
  check (language is null or language in ('id', 'en', 'id_en', 'other'));
