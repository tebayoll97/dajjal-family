-- Allow products whose primary delivery source is an external HTTPS URL.
-- Existing private Storage paths remain unchanged; delivery authorization is mediated by df_store_product_files.
alter table public.df_store_products alter column file_path drop not null;
