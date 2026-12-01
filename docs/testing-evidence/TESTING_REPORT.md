# Maha Bhagwati testing report

This guide summarizes the 1 December 2026 run on branch4 at revision `d5bab017ee773aeb48c9233943062fc22bbd1548`. It groups the existing cases by what they check. The [case sheet](TEST_CASES.csv) identifies where each case ran, so a business rule tested in SQL can be distinguished from a browser workflow.

## Unit Testing

Unit tests check a small function by giving it a known input and comparing the return value with an expected result. We used Node.js and its built-in test runner to check storefront rules quickly without starting the website or connecting to a database.

1. Run [backend-validation.test.mjs](../../tests/backend-validation.test.mjs).
2. Pass synthetic cart lines or catalogue rows to the validation or mapping function.
3. Compare the return value with the expected one. The supplemental runner used the same approach for exact image size limits.

Examples:

- The cart parser rejected zero, negative, fractional, excessive and duplicate quantities.
- With one unit in stock, a request for one was available and a request for two was unavailable. The helper kept the original requested quantity.
- The image validator accepted a PNG-signature buffer exactly at 5 MiB and rejected one byte over the limit.

These tests check function behavior. The exact image-size test did not send an authenticated upload over HTTP. [Unit runner log](logs/automated-tests.txt) · [Supplemental image results](database-evidence/isolated-observations.txt)

## Functional Testing

Functional tests check whether a feature does what the user or business expects. We used headless Chrome for visible storefront behavior and isolated PGlite fixtures for selected COD, shipping and administration rules.

1. Start the local Next.js application against synthetic catalogue responses.
2. In Chrome, search the catalogue, open a fixture product, and add, increase and remove the cart item. Compare the visible listing and quantities at each step.
3. In the SQL fixtures, submit a guest COD order, check its status and stock, then run allowed order transitions and query the results.

Examples:

- An unmatched search hid the synthetic product. The cart went from one to two units and then back to empty after removal.
- An eligible checkout created a pending order and left available stock unchanged.
- Subtotals of ₹998.99, ₹999 and ₹999.01 returned shipping fees of ₹50, ₹0 and ₹0 in the fixture.

The browser used a synthetic catalogue with one available pack in the product tested. SQL results establish the behavior of the tested routines. Signed-in admin workflows on the hosted site and client approval remain outstanding. [Browser log](logs/browser-loopback.txt) · [Cart screenshot](screenshots/cart-fixture-desktop.png) · [Migration test file](../../tests/supabase-migrations.test.mjs) · [Shipping observations](database-evidence/isolated-observations.txt)

## Integration Testing

Integration tests check whether two parts exchange data and work together. Maha Bhagwati uses this kind of testing for browser-to-server requests and for operations that touch both order and inventory records.

1. Submit a malformed guest status form in loopback Chrome.
2. Observe the browser request and visible result. Check that the form receives an error response and that the input does not appear in the URL.
3. In [supabase-migrations.test.mjs](../../tests/supabase-migrations.test.mjs), call the checkout and lifecycle routines and read the related order, item or stock rows. Separately run the local release quality checks.

Examples:

- Malformed lookup input received an HTTP 200 form response with a validation error and a no-store cache header. HTTP 200 represented a successful response from the form handler, with the submission itself rejected.
- Checkout persisted a pending order with the expected shipping fee. Acceptance reduced stock from one to zero, and eligible cancellation restored it once.
- TypeScript, ESLint and the complete offline Netlify adapter build passed as release checks.

The loopback server used a mock catalogue, and PGlite used stubbed Auth and Storage roles. These checks leave real provider integration, authorized Storage upload, cross-browser coverage and private hosted smoke tests open. [Browser requests](logs/browser-loopback.txt) · [Malformed form screenshot](screenshots/guest-status-malformed.png) · [Database runner](logs/database-tests.txt) · [Build log](logs/production-build.txt)

## Database Testing

Database tests check that data stays valid when SQL routines and constraints act on it. We ran the baseline and applicable migrations against disposable in-memory PGlite databases, using synthetic products, orders and users.

1. Initialize the fixture and load the baseline and migration files used by the test.
2. Try invalid writes, such as a duplicate SKU or a variant pointing to a missing product, and check the PostgreSQL error codes.
3. Run lifecycle operations in sequence. In a separate rollback check, accept a pending fixture order inside a transaction, induce an arithmetic error and roll it back. Compare the order, stock and event count before, during and after.

Examples:

- Duplicate SKU and primary key writes returned SQLSTATE `23505`. The missing product reference returned `23503`.
- A second acceptance could not spend the last unit again. A duplicate cancellation did not restore stock twice. Both tests used sequential requests.
- Rollback restored **Pending / stock 1 / zero events** from the temporary **Confirmed / stock 0 / one event** state.

The existing database suite had three passing runner cases and one failure. The migration 001 test hit an invalid statement in the separate release preflight script. Independent sessions were unavailable, so simultaneous acceptance, cancellation, checkout retries and stock edits remain unverified. [Executable database tests](../../tests/supabase-migrations.test.mjs) · [Database runner output](logs/database-tests.txt) · [Rollback observations](database-evidence/isolated-observations.txt)

## Security Testing

Security tests check whether the application rejects actions or disclosures that a caller is not allowed to perform. We used headless Chrome for the signed-out route check, PGlite for database role and rate-limit assertions, and a local scan of generated public JavaScript.

1. Open the administrator orders route in Chrome without a session and observe where the browser lands.
2. In [supabase-migrations.test.mjs](../../tests/supabase-migrations.test.mjs), use anonymous, nonmember and authorized fixture roles to attempt the same sensitive operations.
3. Try mismatched guest lookup inputs and exercise the rate budget. Scan generated public JavaScript for recognized privileged-key patterns without displaying key values.

Examples:

- The signed-out browser reached the administrator login page. Anonymous and nonmember database operations were separately denied in the fixture.
- Wrong order details returned no eligible record. The isolated rate budget allowed the first ten requests and denied the eleventh.
- Checkout rejected a manipulated expected price or total when it disagreed with the current database values.

The checks cover specific permissions and inputs. They leave real login/session refresh and revocation, dynamic SQL injection and script handling, and authenticated hosted behavior open. The JavaScript scan checked known credential shapes only. [Signed-out screenshot](screenshots/administrator-login-signed-out.png) · [Role and lookup tests](logs/database-tests.txt) · [Client scan log](logs/client-artifact-scan.txt)

## Faculty demonstration guide

### Recommended viewing order

1. Open [TEST_EXECUTION_SUMMARY.md](TEST_EXECUTION_SUMMARY.md) for the results and known failure.
2. Open [TEST_CASES.csv](TEST_CASES.csv), filter by testing type, and find `QA-I05` for stock deduction, `QA-D05` for rollback and `QA-D01` for the failure.
3. Show the [cart screenshot](screenshots/cart-fixture-desktop.png) and the [rollback log](database-evidence/isolated-observations.txt).

### Two-minute explanation

> We tested Maha Bhagwati at five levels. For unit testing we passed known values to small functions, including the function that rejects invalid cart quantities. Functional testing let us see the catalogue and cart work in Chrome on localhost. Integration testing checked that a form reached the server and displayed its validation response, and that checkout and order actions updated the right database records.
>
> For database testing, we used an isolated PostgreSQL-compatible fixture called PGlite. A pending COD order left stock unchanged. Acceptance used the last unit, and a competing order could not use that unit in the next request. We also forced a transaction error after accepting an order. After rollback, the order was pending again, stock was back at one and the event was gone. These were sequential and rollback checks. We still need an experiment with two independent database sessions to demonstrate simultaneous requests.
>
> In security testing, we confirmed that a signed-out browser reached the login screen, that unauthorized database roles could not change stock, and that the guest lookup rate budget denied the eleventh attempt. We recorded 40 passes and one failure out of 41 executed cases. The failure was in a release preflight SQL utility, which contained a stray PowerShell command. We kept the original error log and listed the hosted workflows and client approval still to be verified.

### Ten viva questions

1. **What is a unit test?** It tests one small function with controlled inputs and expected outputs.
2. **Give a functional test example.** Add a fixture pack to the cart, increase it to two, remove it, and confirm the cart is empty.
3. **How does integration testing differ?** It checks a connection between parts, such as the browser sending the lookup form and showing the server's response.
4. **Why use PGlite?** It runs PostgreSQL-style SQL locally against synthetic data, so we can verify transactions and constraints without touching live orders.
5. **What is a boundary value?** An input at or near a limit. We tested ₹998.99, ₹999 and ₹999.01 around free shipping.
6. **What did the rollback test prove?** The observed transaction reversed the order status, inventory deduction and event together after an error.
7. **Did you test two administrators accepting simultaneously?** No. The recorded acceptance and cancellation replays were sequential. The independent-session cases are blocked.
8. **What security result can you demonstrate?** The fixture denied private database operations to unauthorized roles and denied the eleventh rate-budget attempt.
9. **What failed?** The release preflight utility failed to parse because its first line contained a stray PowerShell command.
10. **Why is 97.6% the pass rate?** It is 40 passes divided by 41 executed cases. Blocked and untested cases stay in the report and are excluded from that denominator.

### Commands from the recorded run

```powershell
node --test tests/backend-validation.test.mjs
node --test tests/supabase-migrations.test.mjs
node --test .netlify/qa-supplement.mjs
node --test --test-name-pattern QA-F07 .netlify/qa-supplement.mjs
node .netlify/qa-browser.cjs
node .netlify/qa-page-time.cjs
npm run lint
node node_modules/typescript/bin/tsc --noEmit --incremental false
netlify build --offline --context production
```

The database runners used the existing PGlite 0.6.1 fixture through the process-local `MB_PGLITE_MODULE` setting. The `.netlify/qa-*` commands were temporary local harnesses from the original run. The committed test files are the two `tests/*.test.mjs` paths shown above. The Netlify command was invoked through the installed CLI and ran locally without deploying. The public JavaScript scan was an inline Node check whose output is in the [scan log](logs/client-artifact-scan.txt). This documentation reorganization did not rerun the tests.
