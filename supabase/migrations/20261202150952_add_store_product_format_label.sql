-- DV FAMILY STORE: optional free-text product format/contents label.
-- page_count remains a nullable integer; unknown page counts are stored as NULL.
alter table public.df_store_products
  add column if not exists format_label text;

comment on column public.df_store_products.format_label is
  'Optional free-text product format or contents label shown on DV FAMILY STORE product detail.';
