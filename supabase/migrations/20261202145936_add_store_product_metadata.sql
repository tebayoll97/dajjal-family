-- Add optional product metadata consumed by the Store product detail page.
-- Existing product rows remain valid; metadata is nullable/defaulted and additive.
alter table public.df_store_products
  add column if not exists tags text[] not null default '{}'::text[],
  add column if not exists category_tags text[] not null default '{}'::text[],
  add column if not exists page_count integer,
  add column if not exists pages integer;

alter table public.df_store_products
  add constraint df_store_products_page_count_nonnegative
    check (page_count is null or page_count >= 0),
  add constraint df_store_products_pages_nonnegative
    check (pages is null or pages >= 0);
