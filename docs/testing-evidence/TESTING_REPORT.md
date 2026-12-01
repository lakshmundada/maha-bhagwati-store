# Maha Bhagwati testing report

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

### Test code and recorded output

Excerpt from `tests/backend-validation.test.mjs:9-15`.

~~~js
test("cart checks reject invalid and duplicate variant quantities", () => {
  assert.deepEqual(parseCartCheckLines([{ variantId, quantity: 1 }]), [{ variantId, quantity: 1 }]);
  for (const quantity of [0, -1, 1.5, Infinity, "1", 10000]) {
    assert.equal(parseCartCheckLines([{ variantId, quantity }]), null);
  }
  assert.equal(parseCartCheckLines([{ variantId, quantity: 1 }, { variantId: variantId.toUpperCase(), quantity: 1 }]), null);
});
~~~

Recorded output. [Original log](logs/automated-tests.txt)

~~~text
✔ cart checks reject invalid and duplicate variant quantities (14.321ms)
~~~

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

### Test code and recorded output

Excerpt from `.netlify/qa-browser.cjs:54-62` (local-only harness).

~~~js
 await run("variant-and-cart",async()=>{
  await go("/products/qa-fixture-chutney");await has("250 g");
  const click=async literal=>evalJS("Array.from(document.querySelectorAll('button')).find(e=>e.textContent.trim()==="+JSON.stringify(literal)+")?.click()");
  await click("Add to Cart");await has("Your Cart");
  await until(()=>evalJS("!!document.querySelector('[aria-label=\"Quantity: 1\"]')"));
  await evalJS("document.querySelector('[aria-label^=\"Increase QA\"]')?.click()");await until(()=>evalJS("!!document.querySelector('[aria-label=\"Quantity: 2\"]')"));
  await screenshot("cart-fixture-desktop");
  await evalJS("document.querySelector('[aria-label^=\"Remove QA\"]')?.click()");await has("Your cart is empty");
 });
~~~

Recorded output. [Original log](logs/browser-loopback.txt)

~~~text
{"name":"variant-and-cart","status":"Pass"}
~~~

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

### Test code and recorded output

Excerpt from `.netlify/qa-browser.cjs:71-75` (local-only harness).

~~~js
  await evalJS("document.querySelector('[name=reference]').value='invalid';document.querySelector('[name=mobile]').value='123';document.querySelector('form').requestSubmit()");
  await has("Enter a valid order reference and Indian mobile number.");
  const post=response.find(r=>r.method==="POST"&&r.path==="/order-status");
  assert.ok(post&&/private|no-store/.test(post.cache??""));
  assert.equal(await evalJS("location.search"),"");
~~~

Recorded output. [Original log](logs/browser-loopback.txt)

~~~text
{"name":"guest-layout-and-post","status":"Pass"}
~~~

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

### Test code and recorded output

Excerpt from `.netlify/qa-supplement.mjs:103-112` (local-only harness).

~~~js
  assert.equal((await db.query("SELECT public.mb_manage_cod_order($1,'accept','',false) AS result",[before.id])).rows[0].result,null);
  const within=await state();
  assert.equal(within.stock_qty,0);
  assert.equal(within.order_status,"CONFIRMED");
  await assert.rejects(db.query("SELECT 1 / 0"),{code:"22012"});
  await db.exec("ROLLBACK");
  const after=await state();
  assert.deepEqual(after,before);
  const publicState=({order_status,stock_qty,events})=>({order_status,stock_qty,events});
  console.log(JSON.stringify({before:publicState(before),within:publicState(within),after:publicState(after),forcedFailure:"22012"}));
~~~

Recorded output. [Original log](database-evidence/isolated-observations.txt)

~~~text
{"before":{"order_status":"PENDING_APPROVAL","stock_qty":1,"events":0},"within":{"order_status":"CONFIRMED","stock_qty":0,"events":1},"after":{"order_status":"PENDING_APPROVAL","stock_qty":1,"events":0},"forcedFailure":"22012"}
~~~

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

### Test code and recorded output

Excerpt from `tests/supabase-migrations.test.mjs:230-236`.

~~~js
  const lookupBucket = "b".repeat(64);
  for (let attempt = 1; attempt <= 11; attempt++) {
    const { rows: [{ allowed }] } = await db.query(
      "SELECT public.mb_consume_commerce_budget($1) AS allowed", [lookupBucket],
    );
    assert.equal(allowed, attempt <= 10);
  }
~~~

Recorded output. The runner reports the result of the enclosing test case. [Original log](logs/database-tests.txt)

~~~text
✔ COD approval migration preserves legacy stock and enforces the managed lifecycle (27215.9337ms)
~~~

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
