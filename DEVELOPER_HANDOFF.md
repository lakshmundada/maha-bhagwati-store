# COD developer handoff

Developer 1 owns the storefront, cart and checkout experience. Developer 2 owns Supabase, administrator authorization, inventory and order operations.

- `stock_qty` is available sellable inventory. The product and cart read live stock. Checkout checks authoritative stock, prices, shipping and totals and stores item snapshots. Pending orders do not reserve stock.
- An administrator can accept or reject a pending order. Acceptance locks the order and variants and deducts all required quantities together. Rejection leaves stock unchanged. The order stays pending if acceptance cannot fulfill every variant.
- Cancellation requires a reason and an operator attestation that the order has not been dispatched and the stock is available to restore. Completion requires confirmation of delivery and COD collection. Only completion marks the COD payment paid. There is no post-dispatch return workflow. Events record the administrator, time, status and reason where applicable.
- The default order queue shows pending orders. Filter by status, search for an exact reference, or select **Legacy orders** to read historical records. Legacy stock deductions are preserved and legacy orders are read-only in the new workflow.
- Checkout stores a signed attempt token in browser storage. Web Locks coordinate submissions between tabs. An uncommitted attempt expires after 24 hours. A committed receipt is recoverable through the saved token even after that window, while the signing secret remains stable. Dismissing the receipt forgets the saved token. Browser storage contains no contact or address fields.
- Local testing accepts any correctly formatted six-digit Indian pincode, charges ₹50 below ₹999, and ships free at ₹999 or above. The administrator reviews delivery feasibility before acceptance. After migration 006, hosted checkout accepts requests for any correctly formatted six-digit Indian pincode using the approved Standard India Shipping rule. Delivery feasibility is reviewed before administrator acceptance.

## Before production

Reconcile the shared schema and historical statuses against `supabase/activation-preflight.sql`, review existing numeric values and constraints, and approve the forward migration separately. Existing migrations 001–004 are historical. Migration 005 revokes obsolete RPC execution while preserving rows and objects. Apply the app and database changes together during the approved rollout. Disable COD during rollout, since old and new app versions use different order entry points.

Run the [isolated workflow](supabase/README.md) first. Verify real Supabase sign-in, refresh, logout, non-member denial and membership revocation. Before hosted checkout activation, verify platform-controlled request attribution, production delivery rules, browser receipt recovery, and the approved dispatch/cancellation procedure. Keep the checkout signing secret stable across the rollout.
