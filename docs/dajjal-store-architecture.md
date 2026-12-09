# DV FAMILY STORE — Architecture & Rollout

## Product decision
- Business model: first-party digital products published for DV FAMILY STORE.
- Public storefront: https://store.dajjalfamily.com
- Application: existing tebayoll97/dajjal-family Next.js app and Vercel project.
- Data: existing Supabase project dajjal-family (kdcetzubnjtjcedusxav).
- Payments: Midtrans Snap; sandbox first, production after merchant activation and credential configuration.
- Fulfillment: private Supabase Storage bucket; short-lived signed download URL issued only after verified payment.

## Request flow
1. Storefront server-renders active products through the server-only Supabase service client.
2. Checkout API re-reads the active product and price from the database. Client-supplied prices are never accepted.
3. The server creates a pending order and immutable order-item snapshot.
4. The server requests a Midtrans Snap transaction using the server key, then the browser embeds the returned Snap token inside the Store order-review panel using the public Client Key.
5. Midtrans posts a notification to /api/store/notifications/midtrans.
6. The notification handler validates SHA-512 using MIDTRANS_SIGNATURE_SECRET_KEY, checks amount and optional merchant ID, then updates the order idempotently.
7. The order page checks status. A paid order can request a 120-second signed URL after matching the checkout email.

## Environment variables
- NEXT_PUBLIC_SUPABASE_URL — existing project URL.
- SUPABASE_SERVICE_ROLE_KEY — server-only; never expose with a NEXT_PUBLIC_ prefix.
- MIDTRANS_SERVER_KEY — server-only Snap API credential.
- MIDTRANS_SIGNATURE_SECRET_KEY — server-only notification verification credential; current Midtrans docs distinguish this from the Server Key.
- MIDTRANS_IS_PRODUCTION — false for sandbox, true only after production onboarding.
- MIDTRANS_MERCHANT_ID — optional additional merchant identity check.
- STORE_PUBLIC_URL — https://store.dajjalfamily.com.

## Initial database
Migration creates df_store_products, df_store_orders, df_store_order_items and private Storage bucket df-store-products.
All tables have RLS enabled and no direct anon/authenticated table grants. Public reads and payment writes are mediated by server routes.

## Launch checklist
- Configure store.dajjalfamily.com on the existing Vercel project and confirm DNS.
- Configure Midtrans sandbox credentials as Vercel environment variables.
- Set Midtrans Payment Notification URL to https://store.dajjalfamily.com/api/store/notifications/midtrans.
- Add a real digital product, cover image, and PDF file to the private bucket.
- Test pending, settlement, duplicate webhook, invalid signature, wrong amount, expired payment, wrong buyer email, and signed URL expiry.
- Complete Midtrans merchant onboarding and activate payment methods before switching to production.
- Publish terms, privacy, refund, and digital-delivery policy before public payments.

## Not yet included
- Admin product CRUD and secure product upload UI.
- Automated email receipt and download link delivery.
- Coupons, bundles, analytics attribution, abandoned checkout, and affiliate program.
- Initial checkout does not pretend email delivery is available.


## Guest checkout and account order history

- Guest checkout remains accountless: no customer registration, password, OTP, or email-link session.
- Guest checkout continues to create server-side orders and immutable order-item snapshots in Supabase. IndexedDB may retain a local checkout snapshot for same-browser convenience, but it is not the source of payment truth.
- The public `/orders` page is account-only for history discovery. Signed-out visitors see the Google sign-in invitation; signed-in visitors see their account identity and orders selected through the verified Supabase Auth user ID.
- Guest order search has been removed from `/orders`. Guest transactions remain in the database and available to authorized Admin transaction views; the customer order-history page does not search or enumerate them.
- All cart contents (guest and signed-in users) are stored locally in browser IndexedDB (`dajjal-store-local`, object store `cart`). Cart operations do not call Supabase or a server cart API. The cart is device/browser-local and does not sync across devices or merge on Google login. Checkout sends selected product IDs to the server, which revalidates active products and current prices before creating the order.
- Cancellation and paid downloads for account orders require a valid bearer session and server-side ownership checks. Guest checkout routes retain their own order-code/contact authorization rules; they are not used by the account-history list.
- Payment is considered successful only after a verified Midtrans notification. Snap frontend callbacks are display feedback only and do not update the authoritative payment status.
- Admin transaction logs remain available at `/api/admin/store/orders`, protected by `verifyAdmin`.

## Public route and brand isolation — 2026-12-02

- The public host `store.dajjalfamily.com` exposes clean paths (`/`, `/orders`, `/order/[orderCode]`). Internal Next.js routes remain under `/store/*` and are reached only through middleware rewrites.
- Legacy public paths beginning `/store` on the Store host redirect with HTTP 307 to the equivalent clean path. Store-host middleware must never prepend `/store` to a path that already contains that prefix.
- Store navigation uses root-relative public paths (`/`, `/orders`, `/order/[orderCode]`); API paths remain `/api/store/*` and are not rewritten.
- Customer-facing brand, page metadata, Open Graph identity, and favicon use **DV FAMILY STORE** with the `DV` mark. Internal database/table names and API namespaces remain implementation identifiers and are not public brand copy.


## Simplified buyer journey and digital delivery — 2026-12-02

- Product catalog cards navigate to a dedicated product detail route. The catalog does not expose a direct purchase button.
- Product detail offers two actions: direct purchase (one selected product) or add to cart.
- Cart is stored locally in IndexedDB. Digital products have no buyer-editable quantity; a product can appear only once in a cart.
- Checkout resolves product IDs and current prices from Supabase on the server. The browser never determines the final amount. Multi-product orders create one order and one immutable order-item snapshot per selected product.
- Buyer name and email are stored in IndexedDB and prefilled at checkout. Editing either field updates the local profile. The same values are copied into each Supabase order as the immutable buyer details for that transaction.
- Supabase remains the source of truth for buyers' transaction records, payment status, amounts, and order items. Admin transaction logs continue to read from Supabase.
- No additional email/OTP verification is required in the initial low-friction flow. The high-entropy order code is treated as a bearer access secret for order detail and paid downloads; keep it private.
- /orders continues to use local IndexedDB to discover orders on the current browser. Cross-device history is not available without a customer login or another recovery method; all transactions nevertheless remain in Supabase and are searchable by admins.
- After a verified paid status, /orders displays each purchased product and its delivery files in one grouped panel. The order confirmation page uses the same delivery behavior.
- df_store_product_files supports multiple delivery items per product from private Supabase Storage, Google Drive, or another HTTPS URL. Supabase files are delivered through short-lived signed URLs. External links are revealed only after the server confirms a paid order; public external links can still be shared by their host and are not equivalent to private signed files.
- Migration source: supabase/migrations/20261202150000_add_store_product_files.sql. It is additive and backfills each existing product's legacy private Storage file. Production application of this migration is a separate approval-gated operation.


## Store information architecture and customer-facing privacy — 2026-12-02

- Store homepage is the digital-product hub. It links to category directories rather than treating every product as one undifferentiated ebook catalog.
- Public Ebook directory: `/ebook`, internally `/store/ebook` on the Store host. Initial tabs are All and Osho. Osho matching currently checks product title, tagline, summary and description; this is a temporary content-based grouping because the current product schema has no structured collection field.
- Additional category entry points `/video` and `/template` are available as clearly marked preparation pages; no product types or admin taxonomy have been added for them yet.
- Store host middleware continues to map clean public paths to internal `/store/*` App Router routes. No database schema change is included in this release.
- Shared StoreChrome provides fixed three-item bottom navigation (Categories, Cart, My Orders), an upward category menu, a scroll-aware icon-only back-to-top control and a four-second toast host.
- Store UI actions dispatch typed feedback through the shared toast utility. Internal implementation details (IndexedDB, database, server and storage mechanics) must not be exposed in public copy. Operational payment/delivery guidance remains allowed.
- Contact links use WhatsApp and Telegram only. Customer-facing icons use the shared SvgIcon library.
- Existing guest history remains browser-specific by design; customer copy no longer discloses the underlying local storage/database implementation.
- Category taxonomy is currently presentation-level. A future additive database migration may add structured categories/collections and admin management, but requires explicit owner approval under database governance.


## Store UX refinement — 2026-12-02

- Removed the Video and Template category links and their preparation routes. The only active Store category directory remains Ebook.
- StoreChrome now renders one shared footer with the contact block (WhatsApp and Telegram). Individual Store pages no longer render duplicate contact footers.
- The fixed bottom dock remains visible, but the global footer includes reserved bottom spacing so footer text/links can be reached without being covered by the dock.
- All Store cart actions use the shared trolley icon `shopping-cart`.
- Order history card typography and status tabs are compact on mobile; horizontal tab scrollbar is visually hidden while horizontal scrolling remains available.
- Product detail separates `Pesan langsung` (primary semantic action) from `Tambah ke keranjang` (raised secondary surface), both with shared SVG icons.
- No database schema or payment behavior was changed.

 
## Store Black Crimson theme, horizontal catalog and four-item navigation — 2026-12-02

- Every Store route uses the fixed Black Crimson visual identity, isolated in the Store root shell. The Store does not follow the global theme preset or dark/light switcher; global site theme changes must not affect Store.
- Storefront and category catalog cards use a compact horizontal layout: 3:4 portrait cover on the left; current and compare-at prices below the cover; title and description in the right column; product-type label at the upper-right.
- Details and Add to cart actions are aligned side by side beneath the card content, use the shared eye and shopping-cart SVG icons, and have distinct visual treatments.
- Fixed bottom navigation has four edge-flush destinations in this order: STORE (/), Pesanan (/orders), Keranjang (/cart), Kontak Kami. Contact opens an upward dropdown containing WhatsApp and Telegram with the same shared SVG icons as the footer.
- Navigation has no floating dock, raised/notched item, or rounded top/bottom corners. Safe-area and content clearance are preserved.
- No database, order, checkout, or payment behavior is changed by this presentation refinement.


## Store responsive navigation drawer and crimson catalog — 2026-12-02

- Replaced the former four-item fixed bottom dock with a shared Store navigation drawer.
- Desktop uses a persistent left sidebar; mobile uses a square-corner off-canvas drawer opened by a modern hamburger control positioned to the left of the DV brand.
- Drawer groups: Menu Utama (Beranda, Pesanan saya, Keranjang) and Kontak Kami (WhatsApp, Telegram). Shared SvgIcon is used for every icon.
- Removed bottom-dock clearance from the Store content and footer. Back to Top remains fixed at the lower-right with safe edge spacing.
- Store hero/header panels now use a visibly crimson radial treatment inspired by the public Music page header, scoped only to the Store shell's Black Crimson identity.
- Store catalog uses two columns on desktop and one column on mobile. Product cards remain horizontal with a 3:4 cover, price below the cover, copy on the right, clamped description with ellipsis, and aligned Details/Add to cart actions.
- No order, checkout, payment, or database behavior is changed by this presentation update.


## DV FAMILY STORE — multi-file delivery update (2026-12-02)

- Admin product creation now accepts a primary delivery file source: Google Drive HTTPS URL, another HTTPS URL, or private Supabase Storage upload. Admin can add further files through the existing product file manager.
- `df_store_product_files` stores multiple delivery records per product. Google Drive URLs are restricted to the supported Drive hosts; external URLs require HTTPS.
- `/api/store/download` checks the authoritative order payment status on the server before revealing external URLs or creating short-lived Supabase signed URLs. External Drive links remain shareable according to Drive permissions; they are not private signed downloads.
- Pesanan Saya shows a portrait product cover beside title, item price, and per-file download actions. Order item cover URLs are resolved server-side from product records.
- Migration `20261202150000_add_store_product_files.sql` was applied to Supabase Production on 2026-12-02. It is additive, enables RLS, revokes anon/authenticated access, and backfills legacy private Storage files.
- Browser QA, payment-to-download end-to-end verification, and production deployment verification remain pending until actually run.

## Buyer accounts, email-first checkout, and synced Store cart — 2026-12-05

- Store buyer authentication reuses the existing Supabase Auth project and Google provider. Store login is hosted on the Store origin so the browser session is available to Store routes; the Supabase Auth user identity remains the same ecosystem account. No second buyer-auth system or buyer-profile identity table is created.
- `df_store_orders.user_id` is nullable and references `auth.users(id)`. A non-null owner is required for account order access. Guest orders retain `user_id = NULL`.
- Checkout uses email as the buyer contact. Guest buyers provide a name and email; the backend trims and validates the email. Signed-in buyers use the email from the server-validated Supabase session and their profile name is prefilled from auth metadata.
- New orders store `customer_email` and leave `customer_phone` null. The legacy `customer_phone` column and historical values remain untouched; legacy phone-based access remains only as a compatibility fallback for old guest orders.
- `df_store_carts` is a private server-managed Store cart keyed by `(user_id, product_id)`. RLS is enabled and browser-role privileges are revoked. Server APIs verify the Supabase access token before cart operations.
- Guest cart remains in IndexedDB. On account login, local product IDs are merged into the account cart without duplicates, then the local cart is cleared. Product price and active status are always re-read server-side at checkout.
- `/orders` loads account-owned orders from Supabase for logged-in buyers. Guest history remains discoverable from the current browser's local order list and is verified using checkout email together with the high-entropy order code. Historical phone-only guest orders retain a compatibility fallback.
- Order detail, retry, claim, and download endpoints use matching email for new guest orders and authenticated account ownership for account orders. Legacy phone-based access remains a fallback only for historical phone-only orders. Paid status is still checked server-side before any delivery URL is returned.
- Migration `20261202180000_store_buyer_accounts_and_carts.sql` was approved by the owner and applied to Supabase Production. It adds nullable ownership/contact fields and the private cart table; existing order rows are preserved.
- Verification still required: run application build/lint, inspect exact-HEAD Vercel deployment, exercise Google OAuth on the Store host, test guest phone checkout, account checkout, cross-device cart/history, merge behavior, order ownership denial, cancellation, and paid downloads. Do not treat the migration alone as end-to-end verification.


## Google-account order history and Snap Embedded — owner decision 2026-12-02

- Guest checkout remains available and does not require a customer account.
- The public `/orders` page no longer searches or lists guest orders. When signed out, it shows the Google sign-in invitation; when signed in, it shows the Google account identity (avatar, email, connected status, and sign-out action) and fetches orders through the authenticated account-order API.
- Cross-device purchase history is available to signed-in buyers through the verified Supabase Auth user ID on `df_store_orders.user_id`. Guest orders remain stored as guest transactions but are not discoverable through the `/orders` page.
- Signed-in cart synchronization remains server-backed through `df_store_carts`; local guest cart items merge into the account cart after successful Google sign-in.
- Midtrans checkout uses Snap Embedded inside the order-review panel. The backend creates the transaction using `MIDTRANS_SERVER_KEY`; the frontend loads Snap JS with the public `MIDTRANS_CLIENT_KEY` and embeds the returned Snap token. Keep the Server Key and notification Signature Secret server-only. `MIDTRANS_IS_PRODUCTION=false` remains the sandbox mode until merchant production onboarding is complete.
- Product detail metadata supports optional `tags`, `category_tags`, `page_count`, and `pages`. Production migration `20261202145936_add_store_product_metadata` adds these columns without changing existing product rows.
- The order page continues to rely on the server-authenticated account-order endpoint; guest order detail and guest checkout routes remain separate from account history.


## Optional ebook metadata — 2026-12-02

- `df_store_products.format_label` is optional free text for a product's format or contents label (for example `PDF`, `PDF + Bonus`, or `Banyak File`). An empty value is stored as `NULL` and hidden from the public product detail.
- `page_count` remains an optional integer. Admins may leave it blank when the number of pages is unknown; blank is stored as `NULL`, and the public detail omits the page row. The legacy `pages` field is kept in sync with `page_count` during admin create/edit for backward compatibility.
- Admin product creation and metadata editing expose both fields. Server routes validate page counts as whole numbers from 1 to 100,000 or `NULL`; format labels are trimmed and capped at 120 characters.
- Google Drive directory URLs remain managed through the existing multi-file delivery manager. Use the folder URL as one delivery entry, give it a clear title such as `Folder materi ebook`, and ensure Drive sharing permissions allow intended buyers to open it.

## DV FAMILY STORE — Dropbox delivery provider — 2026-12-09

- Admin Store now offers Google Drive and Dropbox as the only selectable delivery providers for new product files and additional file entries.
- Dropbox accepts HTTPS share/file links from `dropbox.com`, `www.dropbox.com`, and `dl.dropboxusercontent.com`; Google Drive accepts HTTPS links from `drive.google.com` and `docs.google.com`.
- `/api/store/download` continues to authorize the buyer and verify `payment_status = paid` from Supabase before returning active Google Drive or Dropbox links. The public order UI consumes the same `downloads` response shape, so multiple providers render through the existing per-file download actions.
- Migration source: `supabase/migrations/20261209190000_add_dropbox_store_delivery_provider.sql`. It preserves legacy provider values and existing file rows while adding `dropbox` to the allowed provider constraint. Production application remains approval-gated.
- This change does not alter checkout, Midtrans, order ownership, or payment reconciliation.


## Email-first checkout update — 2026-12-05

- Guest checkout requires buyer name and a trimmed, lowercased, frontend- and backend-validated email. No phone field is shown or sent for new orders.
- Signed-in checkout derives the email from the server-validated Supabase Auth session and prefills the name from Auth profile metadata. The account email is displayed read-only below the name field.
- Midtrans Snap `customer_details` now sends `first_name` and `email`. The existing transaction amount, item snapshots, callback destination, expiry, Server Key, and notification Signature Secret configuration are unchanged.
- No database migration was needed: `customer_email` already exists and accepts guest email; `customer_phone` remains for historical rows and is null on new transactions.
- Midtrans notification signature verification and status mapping were not changed.
- Automated build, browser, and live Midtrans sandbox/production transaction tests remain pending before deployment approval.
