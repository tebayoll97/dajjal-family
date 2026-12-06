-- Secure guest-order access with a high-entropy browser-held token.
-- Existing orders remain readable through the legacy compatibility path until their owners migrate.
alter table public.df_store_orders
  add column if not exists guest_access_token_hash text;

create index if not exists df_store_orders_guest_token_hash_idx
  on public.df_store_orders (guest_access_token_hash)
  where guest_access_token_hash is not null;
