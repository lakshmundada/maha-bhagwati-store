# Developer 2 handover

## Implemented

- Supabase Auth and administrator membership checks for protected admin routes. The admin UI covers the dashboard, catalog and image management, variants, pricing, inventory, shipping rules, and order fulfillment.
- Checkout uses the shared cart. The database validates prices, stock, and exact pincode coverage, computes shipping, and creates COD orders and deducts stock in one transaction. An idempotency key handles retries.
- Admin order fulfillment has guarded forward transitions and courier tracking fields. Customer tracking requires the order reference and a private tracking code.

## Supabase

Shared project `hfynmturlovczwgbtkfr` has RLS enabled on the five existing commerce tables. The public schema contains `products`, `product_variants`, `shipping_rules`, `orders`, and `order_items`. The private schema `mb_private` contains `administrators`, `delivery_pincodes`, `tracking_budget`, and `payment_captures`. The `product-images` Storage bucket has public reads and administrator-only writes.

| Migration | Shared project status |
| --- | --- |
| 001 Catalog visibility | Existing policies, grants, RLS, and indexes verified. Recorded as applied. |
| 002 Admin and Storage | Applied. Adds membership, catalog authorization, and image Storage. |
| 003 Checkout and tracking | Applied. Adds exact pincode mappings, COD, fulfillment, and private tracking. |
| 004 Payment event ledger | Applied. Adds durable capture deduplication. |

Post-migration checks confirmed two public products, three variants, preserved shipping values, and denial of anonymous order reads.

## Configuration before release

1. Approve an existing verified Supabase Auth user by email or UUID. Confirm the UUID under **Authentication → Users**. An authorized operator can then insert that UUID into `mb_private.administrators (user_id)` with `ON CONFLICT (user_id) DO NOTHING`. Access can be revoked by removing the membership. Verify member and non-member access and revocation before setting `MB_ADMIN_ENABLED=true`.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for the storefront. Configure `SUPABASE_SERVICE_ROLE_KEY` and a long, stable random `MB_COMMERCE_SECRET` in the server environment for commerce actions. Keep them private. Verify the trusted `x-vercel-forwarded-for` header on the eventual deployment.
3. Confirm INR rupee units, the existing ₹50 standard charge, free shipping from ₹999 inclusive, and the exact approved COD pincodes. The existing rule permits COD. Add only approved pincode-to-rule mappings. Set `MB_INR_UNITS_CONFIRMED`, `MB_COD_ENABLED`, and `MB_TRACKING_ENABLED` individually after approval and verification.
4. Defer Razorpay until requested by the client. Keep `MB_RAZORPAY_TEST_WEBHOOK_ENABLED=false` and the Razorpay variables blank. Client and server payment checkout, reconciliation, and inventory reservation, expiry, and release remain pending.

## Final joint verification

Lint, TypeScript, production build, five targeted fixture tests, and desktop/mobile cart-to-checkout smoke tests passed. Before deployment, both developers should verify:

- Hosted Auth sign-in, sign-out, expiry, membership revocation, and denial for non-members. Exercise dashboard, catalog and variant edits, pricing, inventory, shipping, and Storage uploads with approved test accounts.
- Simultaneous last-unit checkout with independent database connections, order retries, shipping boundary and unapproved pincodes, fulfillment, and tracking privacy using isolated records.
- Desktop and mobile catalog, product variants, cart persistence, checkout, and tracking on the agreed release revision. Reconcile the ZIP-based storefront baseline with Developer 1’s GitHub history before signing off. Schedule Vercel deployment after Developer 1 completes his remaining work and both developers approve the release.
