# Backend migration review

The shared project was left unchanged. Run these migrations in order against an approved isolated copy of the verified schema before using them on the shared project:

1. `20261128000100_catalog_visibility.sql` narrows grants and exposes active products and their variants. Existing catalog records and the Supabase-managed `rls_auto_enable()` function are preserved.
2. `20261128000200_admin_and_storage.sql` installs restricted administrator membership, catalog permissions, compare-and-set variant edits, and product-image Storage.
3. `20261128000300_checkout_and_tracking.sql` validates existing data and adds transactional COD, private tracking, and forward-only fulfillment. Checkout has no serviceable pincodes until an owner approves and adds exact mappings.
4. `20261128000400_payment_event_ledger.sql` adds the optional capture ledger and duplicate protection. It leaves Razorpay charging, paid-state changes, and online inventory reservations disabled.

## Administrator provisioning

1. Confirm the approved administrator identity with both developers. In **Authentication → Users**, identify the existing verified Supabase Auth user and copy its UUID. Creating or inviting an account requires separate authorization.
2. After migration 2, the project owner runs the following in **SQL Editor** with the real approved UUID in place of the placeholder. This is an administrative write.

```sql
INSERT INTO mb_private.administrators (user_id)
VALUES ('<approved-auth-user-uuid>'::uuid)
ON CONFLICT (user_id) DO NOTHING;
```

3. In isolation, verify that a non-member cannot sign in to admin or mutate catalog rows directly, the member can, and removing membership denies the next access check. Test expiry and logout. Set server-only `MB_ADMIN_ENABLED=true` only after these checks pass. Remove the membership row to revoke access.

## Enablement and rollback

- Confirm that catalog and shipping amounts represent INR rupees, that the existing ₹50 rule applies in the approved areas, and that free shipping starts inclusively at ₹999. Set `MB_INR_UNITS_CONFIRMED=true` only after confirming units. Insert only approved exact pincode-to-rule mappings into `mb_private.delivery_pincodes`. Approve COD separately.
- For Vercel checkout and tracking, configure `SUPABASE_SERVICE_ROLE_KEY` and a long random `MB_COMMERCE_SECRET` server-side. Keep them out of public variables and source control. Verify the trusted client-IP header on the target deployment. Set `MB_COD_ENABLED` and `MB_TRACKING_ENABLED` individually after isolated order and privacy tests. Keep the commerce secret stable while retryable attempts exist.
- Test matching retries, changed input with the same key, simultaneous last-unit purchases, insufficient stock, invalid transitions, empty/unapproved pincodes, and incorrect tracking codes. Verify that anonymous and non-member roles cannot write orders, call restricted RPCs, or access private Storage writes. Set an owner-only retention job for expired rate-limit buckets.
- Disable the feature flags first if application rollback is needed. Migration transactions roll back on failure. After successful writes, preserve customer orders, snapshots, and stock history. Restore grants and policies from the captured pre-migration state only after review, and use a forward corrective migration for populated tables. Keep previous images until an authorized cleanup verifies they are unreferenced.
- Before enabling online payments, approve reservation duration, release and cancellation rules, COD and online revenue recognition, and signed event reconciliation. The capture ledger does not mark an order paid.
