# Supabase setup for isolated COD testing

Use a disposable local Supabase stack. The shared project has migrations 001–004 historically recorded. This change prepares 005 for review and does not apply it there. The clean baseline is based on the repository's commerce schema and is tested with synthetic data. Review the actual hosted schema and existing status/stock values before a hosted migration.

## Start a fresh stack

1. Install Docker Desktop, the Supabase CLI and the PostgreSQL `psql` client. Start Docker. From a new empty directory **outside this checkout**, run `supabase init`. Create a loopback-only Docker network with `docker network create -o "com.docker.network.bridge.host_binding_ipv4=127.0.0.1" mb-cod-local` and start the stack with `supabase start --network-id mb-cod-local`. Keep the service ports on loopback and use the default API port 54321 and database port 54322. [Supabase local development guide](https://supabase.com/docs/guides/local-development)
2. Run `supabase status` in that directory. Confirm its API and database URLs are local. Keep those local keys private. From the application checkout, load the schema into that empty local database using PowerShell.

```powershell
$localDb = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
psql $localDb -X -v ON_ERROR_STOP=1 -f supabase/baseline.sql
if ($LASTEXITCODE -ne 0) { throw 'Local baseline failed' }
Get-ChildItem supabase/migrations/*.sql | Sort-Object Name | ForEach-Object {
  psql $localDb -X -v ON_ERROR_STOP=1 -f $_.FullName
  if ($LASTEXITCODE -ne 0) { throw "Local migration failed: $($_.Name)" }
}
psql $localDb -X -v ON_ERROR_STOP=1 -c "NOTIFY pgrst, 'reload schema'"
```

3. In local Studio at `http://127.0.0.1:54323`, create a synthetic email/password user under **Authentication → Users** and copy its UUID. Use the local SQL editor to grant membership. Use a second synthetic user without membership to verify denial.

```sql
INSERT INTO mb_private.administrators (user_id)
VALUES ('<local-test-user-uuid>'::uuid);
```

4. Configure these values in a dedicated PowerShell session or a local environment file for the disposable target. The public and service keys come from the local stack. Generate a stable random signing secret, for example with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`, and store it privately.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-publishable-or-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<local-secret-or-service-role-key>
MB_COMMERCE_SECRET=<stable-random-secret-at-least-32-characters>
MB_ADMIN_ENABLED=true
MB_INR_UNITS_CONFIRMED=true
MB_COD_ENABLED=true
MB_LOCAL_COD_TEST=true
```

5. Run `npm run dev -- --hostname 127.0.0.1 --port 3000` and open `http://127.0.0.1:3000`. If the Turbopack CSS worker fails on Windows, add `--webpack` to that command. Use this exact URL in the browser for local COD actions and a browser that supports Web Locks. The mode is opt-in, only available under development, checks the local API URL plus the exact request Host and Origin, and uses a fixed loopback rate-limit bucket. Do not expose or forward either local port. There is no delivery mapping or shipping rule to seed in this mode. Any correctly formatted Indian pincode is eligible for submission at ₹50 shipping, with free shipping on a subtotal of ₹999 or more.

## Verify with local data

1. Sign in at `/admin/login`. Create an active product and variants priced in INR rupees, including a zero-stock variant and a one-unit variant. Verify that the product page and cart restrict quantities, repeated adds and increases. Reduce stock from the admin while a cart is open, then reopen the cart and confirm checkout explains the resulting shortage.
2. Place two separate pending orders for one unit of the same variant, dismissing the first receipt before the second order. Use synthetic contact details. Confirm the cart clears after receipt, the pending queue shows both, and inventory remains at one. Accept one order and verify inventory drops to zero and the payment remains pending. Accepting the other should report the item shortage. Reject that pending order and confirm stock does not change.
3. Cancel the confirmed order after verifying it has not been dispatched. Confirm stock is restored once. Place and accept another order, complete it after attesting delivery and cash collection, and check that stock is not deducted again. Check the storefront after each stock change.
4. Use prices just below ₹999 and exactly ₹999 to verify the shipping boundary. Try an invalid pincode and quantity. Verify sign-out, non-member denial and membership revocation. Open `/orders` and check that the retired payment endpoint is absent.
5. In a browser test that discards the placement response after server commit, reload the same origin and verify that the saved attempt recovers the original order reference. Check the queue has one order. Repeat with two browser tabs. To test simultaneous acceptance, use separate requests or database connections and verify that only one order can consume the last unit.

For local SQL fixture tests, point `MB_PGLITE_MODULE` at the PGlite 0.6.1 ESM entry point and run `node --test tests/*.test.mjs`. This suite uses stubbed Auth and Storage roles. Use the local Supabase stack for browser, hosted Auth and Storage integration behavior.

## Hosted migration review

Run only the read-only [preflight](activation-preflight.sql) against the approved hosted target before requesting migration approval. Inspect baseline differences, column types and nullability, monetary values, order status constraints, RLS, grants and existing variant stock. Legacy orders and their prior stock deductions require no status rewrite. Reconcile migration 005 history against its verified database effects before applying migration 006. With migration 006, hosted checkout uses the enabled, COD-enabled Standard India Shipping rule (ID `85a358a3-c3bb-4961-a677-af998e996ae6`) for any correctly formatted six-digit Indian pincode. The pincode mapping table can remain empty. Verify the rule and trusted Vercel request IP before enabling hosted COD. Administrators review delivery feasibility before acceptance.
