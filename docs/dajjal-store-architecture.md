# DAJJAL STORE — Architecture & Rollout

## Product decision
- Business model: first-party DAJJAL FAMILY digital products only.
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
