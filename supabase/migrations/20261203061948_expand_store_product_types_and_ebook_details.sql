-- Product-type expansion and normalized ebook-specific attributes.
-- Existing products and orders are preserved; legacy "download" remains readable.
alter table public.df_store_products
  drop constraint if exists df_store_products_product_type_check;

alter table public.df_store_products
  add constraint df_store_products_product_type_check
  check (product_type = any (array['ebook','download','template','license','gaming']::text[]));

create table if not exists public.df_store_ebook_details (
  product_id uuid primary key references public.df_store_products(id) on delete cascade,
  author text,
  publisher text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint df_store_ebook_details_author_length check (author is null or char_length(author) <= 180),
  constraint df_store_ebook_details_publisher_length check (publisher is null or char_length(publisher) <= 180)
);

alter table public.df_store_ebook_details enable row level security;
revoke all on public.df_store_ebook_details from anon, authenticated;
grant all on public.df_store_ebook_details to service_role;
