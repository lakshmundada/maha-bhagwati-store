# Evidence index

Generated 2026-12-01T14:26:44+05:30 · branch4 · d5bab017ee773aeb48c9233943062fc22bbd1548

Raw evidence is stored unmodified. The approximate execution windows below use evidence file creation and last-write timestamps. Checks sharing a log are mapped by case ID; actual expected/observed results are also in the case CSVs.

## EV-01 · [logs/automated-tests.txt](logs/automated-tests.txt)

- Window 2026-12-01T14:13:56+05:30 to 2026-12-01T14:13:56+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment Node unit runner. Operation: node --test tests/backend-validation.test.mjs.
- SHA-256 66c1d40921b09c9a95aa675bdcaade66925b3ec55c7edc704d45d52fd2599fda.
- QA-F02 / RQ-CAT · Pass. Expected: Unlinked variant removed, prices sorted and flags normalized. Observed: Pure mapping assertion passed.
- QA-B01 / RQ-CART · Pass. Expected: Malformed values and duplicates rejected. Observed: Parser assertions passed.
- QA-B02 / RQ-CART · Pass. Expected: Equal allowed; exceeding and missing reported unavailable. Observed: Availability assertions passed.

## EV-02 · [logs/database-tests.txt](logs/database-tests.txt)

- Window 2026-12-01T14:14:17+05:30 to 2026-12-01T14:15:32+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment PGlite 0.6.1 in-memory fixture. Operation: node --test tests/supabase-migrations.test.mjs.
- SHA-256 4116439bd4dd7ced6a79a13904ef37950d7854e35ef52b41e91055d6f45f1ac4.
- QA-F05 / RQ-COD · Pass. Expected: One PENDING_APPROVAL order, stock unchanged. Observed: Hosted-rule and lifecycle SQL assertions passed.
- QA-F09 / RQ-SHIP · Pass. Expected: Authoritative quote/submit honors rule. Observed: Disabled rule blocked checkout and changed rate affected total.
- QA-F10 / RQ-LIFE · Pass. Expected: Allowed transitions and payment state, stock movement only where intended. Observed: Managed lifecycle SQL assertions passed.
- QA-F11 / RQ-LOOK · Pass. Expected: All five statuses with narrow fields. Observed: Lifecycle SQL assertions passed.
- QA-I02 / RQ-AUTH · Pass. Expected: Membership distinguishes authorized writes. Observed: Stubbed role and JWT claims; does not test Supabase Auth provider.
- QA-I04 / RQ-COD · Pass. Expected: Pending state and shipping fee persisted. Observed: SQL query asserted order and stock.
- QA-I05 / RQ-LIFE · Pass. Expected: Stock 1 to 0; confirmed. Observed: Both state and inventory asserted.
- QA-I06 / RQ-LIFE · Pass. Expected: Stock restored once. Observed: Both state and inventory asserted.
- QA-D01 / RQ-MIG · Fail. Expected: SQL file parses and preflight returns metadata. Observed: SQLSTATE 42601 near Get; defect QA-D01.
- QA-D02 / RQ-MIG · Pass. Expected: Schema, ACLs and business routines load and run. Observed: Three migration fixtures passed; preflight separately failed.
- QA-D06 / RQ-LIFE · Pass. Expected: Stock changes at most once. Observed: Managed lifecycle assertions passed.
- QA-D08 / RQ-LIFE · Pass. Expected: Second acceptance is rejected with zero stock. Observed: Competing order remained pending.
- QA-D09 / RQ-VAR · Pass. Expected: Stale expected value returns false. Observed: Stale predicate tested sequentially; simultaneous edits separately blocked.
- QA-D12 / RQ-COD · Pass. Expected: Same order returned with no duplicate row. Observed: Replay checks passed sequentially.
- QA-S01 / RQ-ACL · Pass. Expected: Mutation, direct private read and lifecycle RPC denied. Observed: SQLSTATE 42501 and policy assertions passed.
- QA-S03 / RQ-LOOK · Pass. Expected: No rows for invalid pair; first ten allowed, eleventh denied. Observed: SQL fixture assertions passed.
- QA-S04 / RQ-COD · Pass. Expected: Recheck detects mismatch and rejects submission. Observed: Price changed and total changed asserted.
- QA-B03 / RQ-COD · Pass. Expected: Request rejected and no new order. Observed: Invalid checkout and expiry assertions passed.
- QA-B04 / RQ-LOOK · Pass. Expected: No eligible record returned. Observed: Empty, malformed and mismatched guest inputs asserted.

## EV-03 · [database-evidence/isolated-observations.txt](database-evidence/isolated-observations.txt)

- Window 2026-12-01T14:15:25+05:30 to 2026-12-01T14:15:30+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment PGlite plus image validator fixture. Operation: node --test .netlify/qa-supplement.mjs.
- SHA-256 6fed342ec620d5a1d6d79f0448df8b44ec22eeaede2d977c4b3fec7216b9f506.
- QA-D03 / RQ-DBI · Pass. Expected: SQLSTATE 23505 for duplicates, 23503 for invalid FK. Observed: Observed SQLSTATE values logged.
- QA-D04 / RQ-VAR · Pass. Expected: SQLSTATE 23514. Observed: Three rejections logged.
- QA-D05 / RQ-LIFE · Pass. Expected: Order, stock and event count return to baseline. Observed: Pending/1/0 to Confirmed/0/1 to Pending/1/0.
- QA-B05 / RQ-SHIP · Pass. Expected: Fees ₹50, ₹0, ₹0. Observed: Exact observed fees logged.
- QA-B06 / RQ-MEDIA · Pass. Expected: Signature validator accepts first two and rejects third. Observed: 5242879 and 5242880 accepted; 5242881 rejected; HTTP transport not covered.
- QA-D14 / RQ-PERF · Pass. Expected: Record samples without a latency SLA. Observed: Twelve individual observations logged.

## EV-04 · [database-evidence/authorized-writes.txt](database-evidence/authorized-writes.txt)

- Window 2026-12-01T14:19:02+05:30 to 2026-12-01T14:19:03+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment PGlite authorized synthetic writes. Operation: node --test --test-name-pattern QA-F07 .netlify/qa-supplement.mjs.
- SHA-256 32d9f57079a2515fde7be674128312e107c59e1ef85e1292cba9b7033016056b.
- QA-F07 / RQ-ADMIN · Pass. Expected: Only administrator can persist valid changes. Observed: Administrative create/update persisted in SQL; nonmember denial separately tested.
- QA-B08 / RQ-COD · Pass. Expected: Invalid contact rejected. Observed: Invalid mobile rejected and order count remained zero.

## EV-05 · [logs/browser-loopback.txt](logs/browser-loopback.txt)

- Window 2026-12-01T14:21:34+05:30 to 2026-12-01T14:24:20+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment Headless Chrome on loopback. Operation: node .netlify/qa-browser.cjs and node .netlify/qa-page-time.cjs.
- SHA-256 c62fcadecd61d308bd5b2a2b1bd381849d39a3e8528f82e83fdbcdfc7885109f.
- QA-F01 / RQ-CAT · Pass. Expected: Catalogue and selected product are correct. Observed: Synthetic title rendered and an unmatched filter hid it. Captured the resulting view..
- QA-F03 / RQ-CART · Pass. Expected: Cart totals and quantities update. Observed: The 250 g fixture pack loaded. Add created quantity 1, increase reached 2 and removal returned to an empty cart..
- QA-F04 / RQ-CAT · Pass. Expected: Price, stock and selection match the variant. Observed: The 250 g fixture pack loaded. Add created quantity 1, increase reached 2 and removal returned to an empty cart..
- QA-I01 / RQ-WEB · Pass. Expected: Form receives validation response via POST with private cache control. Observed: Chrome fit 320, 390 and 1280 px widths; malformed data returned a visible validation message via POST 200 with no-store. URL query stayed empty..
- QA-S02 / RQ-ACL · Pass. Expected: Access denied or redirected to login. Observed: GET initially returned streamed HTTP 200 with private/no-store. Chrome navigated to /admin/login and displayed the login form..
- QA-I11 / RQ-WEB · Pass. Expected: Navigation visible and no horizontal overflow. Observed: Chrome fit 320, 390 and 1280 px widths; malformed data returned a visible validation message via POST 200 with no-store. URL query stayed empty..
- QA-I13 / RQ-PERF · Pass. Expected: Record sample timings; no SLA assumed. Observed: Ten sequential and four low-concurrency local responses returned 200. Individual timings are in the browser log..

## EV-06 · [logs/eslint-output.txt](logs/eslint-output.txt)

- Window 2026-12-01T14:14:20+05:30 to 2026-12-01T14:26:36+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment Windows local Node. Operation: npm run lint.
- SHA-256 a038fc6fcb502bb414692e52ea2806c36397fda4a345fde7eda8fa04bfe8f4ca.
- QA-I09 / RQ-QUAL · Pass. Expected: Exit 0. Observed: Lint exit code: 0.

## EV-07 · [logs/typescript-validation.txt](logs/typescript-validation.txt)

- Window 2026-12-01T14:19:49+05:30 to 2026-12-01T14:19:49+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment Windows local Node. Operation: node node_modules/typescript/bin/tsc --noEmit --incremental false.
- SHA-256 2eb965ec4b1e55205554114720788330d64fa4cc8349db458a0c00ebfb91f4a0.
- QA-I08 / RQ-QUAL · Pass. Expected: Exit 0. Observed: TypeScript exit code: 0.

## EV-08 · [logs/production-build.txt](logs/production-build.txt)

- Window 2026-12-01T14:16:52+05:30 to 2026-12-01T14:26:05+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment Windows offline Netlify, loopback fixture configuration. Operation: netlify build --offline --context production.
- SHA-256 335102a5f4ee483433f7d0464b12c4fd80d4c68a1bf56a7a107d2829ec924352.
- QA-I10 / RQ-QUAL · Pass. Expected: Build success and server/edge bundles. Observed: Build exit code: 0.

## EV-09 · [logs/client-artifact-scan.txt](logs/client-artifact-scan.txt)

- Window 2026-12-01T14:21:45+05:30 to 2026-12-01T14:21:45+05:30, branch4 at d5bab017ee773aeb48c9233943062fc22bbd1548.
- Environment Local generated public JavaScript. Operation: Scan public Next static output for privileged key-shaped tokens without exposing values.
- SHA-256 edcafa26010ba1daa18828a2267aee3c3f31ab90f771a611776a235e79eb08b0.
- QA-S07 / RQ-ACL · Pass. Expected: No configured secret value repeated in client output. Observed: Scan exit code: 0. Narrow public JavaScript pattern check only..

## Browser captures

Each capture was produced through Chrome DevTools Protocol on loopback, with no live customer data. The browser/network/console evidence is [logs/browser-loopback.txt](logs/browser-loopback.txt).

- EV-S01 [administrator-login-signed-out.png](screenshots/administrator-login-signed-out.png) · QA-S02/RQ-ACL · Pass.
- EV-S02 [cart-fixture-desktop.png](screenshots/cart-fixture-desktop.png) · QA-F03/RQ-CART, QA-F04/RQ-CAT · Pass.
- EV-S03 [catalogue-search-empty.png](screenshots/catalogue-search-empty.png) · QA-F01/RQ-CAT · Pass.
- EV-S04 [guest-status-malformed.png](screenshots/guest-status-malformed.png) · QA-I01/RQ-WEB, QA-I11/RQ-WEB · Pass.
- EV-S05 [guest-status-mobile.png](screenshots/guest-status-mobile.png) · QA-I01/RQ-WEB, QA-I11/RQ-WEB · Pass.

No production database writes, hosted load, or private hosted screenshots were used.
