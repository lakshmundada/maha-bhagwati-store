# Admin UI integration

Run `npm.cmd run dev -- --hostname 127.0.0.1` and open `/admin-preview` for the dashboard or `/admin-preview/login` for the sign-in preview. The preview route checks Next.js development mode on the server. The production `/admin` routes are intentionally absent.

For MP-03, connect the login form to a real server action using a request-scoped Supabase client. Validate credentials server-side, handle pending and safe error states, and verify both identity and administrator membership before redirecting. Enforce membership again in protected reads, mutations, and RLS.

For MP-04B, mount the shell and individual views under the protected admin route. Replace the preview navigation destinations and header status with production routes and verified session UI. Supply server-fetched dashboard metrics through the existing presentation props. Add loading, empty, and error states as each real data flow is connected. Keep preview-only copy, unavailable actions, and routes separate from production modules.

## Product management

- Open `/admin-preview/products` for the disconnected catalog, `/admin-preview/products/new` for a blank draft, or `/admin-preview/products/examples` for labeled synthetic rows and their editors.
- Pass authorized catalog rows and separate variant summaries into `ProductManager`. The view accepts loading, error, unavailable, and ready states. Confirm currency units and category values before connecting live records.
- Pass existing product values into `ProductForm` for an editor. Preview validation covers field syntax and lengths. For connected use, add a server mutation that repeats authorization and validation, normalizes inputs, enforces database uniqueness, and relies on RLS. Activation should follow the same authorization path.
- Image files are previewed through temporary browser object URLs. The 5 MiB limit and formats are provisional. The connected uploader must validate files server-side and use approved Storage policies before assigning the stored URL.
- The product editor links to inventory scoped to that product ID. Pack sizes, SKU, prices, MRP, and stock stay on the variant contract.

## Inventory

- Open `/admin-preview/inventory` for the disconnected manager or `/admin-preview/inventory/examples` for the synthetic variants and loading, empty, and error previews. The product editor and scoped inventory use the same example product IDs.
- The manager accepts an inventory read state, rows, and a configurable low-stock threshold. The development threshold is five units. The form accepts typed initial variants and locks their parent product. All draft changes are temporary.
- Preview prices follow the storefront INR display convention. Confirm database units and precision before adding authoritative server-side monetary validation and SKU uniqueness enforcement.
- Use authenticated Supabase requests, administrator membership checks, and RLS for writes. Preserve stable product and variant IDs. Checkout must revalidate product activation, stock and current prices, handle stale cart entries, and reserve or deduct stock transactionally. Verify storefront freshness after price, MRP, and stock changes and invalidate catalog caches if caching is introduced.

## Commerce integration

- Review the live catalog and policies before drafting migrations. First add restricted administrator membership and catalog and Storage policies. Then add approved shipping rules, orders and item snapshots, payment attempts, and webhook event deduplication. Record an inventory reservation only if required by the approved payment flow. Test migrations in isolation before requesting shared-database approval.
- Connect the request-scoped Supabase Auth helpers to a restricted user-ID membership check and a verified session-refresh proxy. Mount operational routes only after membership and RLS are tested. Keep preview data out of operational routes.
- Checkout and tracking use the storefront layout. Checkout reads the hydrated CartProvider for display. Pass only variant IDs, quantities, and delivery details to the future order boundary. Treat displayed amounts as estimates and verify storage units before converting persisted prices.
- Under one PostgreSQL transaction, claim the checkout idempotency key, lock variant rows in stable order, recheck activation and stock, and persist the repriced order and snapshots with stock reservations. Reuse the same order on a matching retry, reject a changed payload for the same key, and release expired reservations exactly once.
- For tracking, store only the code digest. Use a rate-limited POST lookup with a uniform invalid response, and return only the order reference, status, and courier information after verification. Keep the response uncached.
- Create Razorpay orders from a committed payment attempt. Reconcile ambiguous provider timeouts before retrying. Verify checkout signatures against the stored gateway order ID, verify webhook signatures on raw bytes, and deduplicate event IDs transactionally while checking amount, currency, and capture status. Only then finalize payment and inventory.
