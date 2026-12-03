alter table public.df_store_products
  add column if not exists cover_google_drive_file_id text;

create index if not exists df_store_products_cover_drive_file_idx
  on public.df_store_products (cover_google_drive_file_id)
  where cover_google_drive_file_id is not null;
