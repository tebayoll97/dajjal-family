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
4. The server requests a Midtrans Snap transaction using the server key and redirects the buyer to hosted checkout.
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


## Guest order history — IndexedDB
- Guest checkout remains accountless: no customer registration, password, OTP, or email-link session.
- After checkout API returns a Snap URL, the browser stores a local order snapshot in IndexedDB database `dajjal-store-local`, object store `orders`. Snapshot includes order code, customer name/email, amount, product snapshot, local creation time, payment status, and pending Snap URL.
- `/orders` on the Store host reads only the current browser's IndexedDB. A different browser/device or cleared browser data starts with an empty history by design; this is disclosed to buyers. WhatsApp and Telegram remain manual support channels.
- IndexedDB is a convenience/history cache, never the payment authority. The order status endpoint refreshes the local status from Supabase. Payment is considered successful only after a verified Midtrans notification.
- Pending orders can be resumed or cancelled. Cancellation calls Midtrans cancel first and only updates the server order if it is still pending; a concurrent paid notification wins and must not be overwritten.
- Paid orders expose a download action. The download API continues to require the order code, matching checkout email, and server-verified `paid` state before issuing short-lived signed URLs.
- Admin transaction logs are available at `/api/admin/store/orders`, protected by `verifyAdmin`, and separated into Paid, Failed (including expired), Pending, and Cancelled tabs. Cards show order code, product, buyer, amount, and timestamp.
- No database schema migration is required; the existing order and immutable item tables already support this workflow.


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
