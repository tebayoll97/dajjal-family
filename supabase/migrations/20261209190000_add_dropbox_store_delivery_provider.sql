-- DV FAMILY STORE: allow Dropbox as an additional delivery provider.
-- Keep legacy provider values in the constraint so existing rows remain intact.
alter table public.df_store_product_files
  drop constraint if exists df_store_product_files_provider_check;
alter table public.df_store_product_files
  drop constraint if exists df_store_product_files_source_check;

alter table public.df_store_product_files
  add constraint df_store_product_files_provider_check
  check (provider in ('supabase', 'google_drive', 'dropbox', 'external_url'));

alter table public.df_store_product_files
  add constraint df_store_product_files_source_check
  check (
    (provider = 'supabase' and storage_path is not null and external_url is null)
    or (provider in ('google_drive', 'dropbox', 'external_url') and external_url ~ '^https://')
  );

comment on column public.df_store_product_files.provider is
  'Delivery provider. Admin UI currently supports Google Drive and Dropbox; legacy provider rows are preserved.';
