# Testing execution summary

Recorded run: 1 December 2026, branch4, revision `d5bab017ee773aeb48c9233943062fc22bbd1548`.

| Outcome | Cases |
|---|---:|
| Total recorded | 55 |
| Executed | 41 |
| Passed | 40 |
| Failed | 1 |
| Blocked | 9 |
| Skipped | 0 |
| Not tested | 5 |

The executed-case pass rate was **97.6% (40 of 41)**. At least one case ran for **16 of 17 requirements (94.1%)**. This does not imply full verification of all 16 requirements. The totals refer to case IDs in the [consolidated sheet](TEST_CASES.csv), not the number of runner entries.

## Tools actually used

- Node.js and `node:test` for automated unit checks.
- PGlite 0.6.1 for in-memory SQL fixtures with synthetic data.
- Headless Chrome and Chrome DevTools Protocol for browser checks, screenshots, request details and loopback timings.
- TypeScript, ESLint and the full offline Netlify Next.js adapter build for release checks.

## Important results

Chrome verified catalogue filtering, cart changes, the signed-out administrator redirect and guest status form validation. Database fixtures verified pending stock behavior, acceptance and cancellation, exact shipping thresholds, guest lookup permissions and rate limiting. A forced error rolled back order status, inventory and the lifecycle event together. TypeScript, ESLint and the offline adapter build passed.

**Open defect DEF-001 (QA-D01).** The release preflight SQL failed with SQLSTATE `42601` because a PowerShell `Get-Content` command was prepended to its first line. This is a failure of the separate preflight utility exercised by the migration 001 test. The other three cases in that database runner passed. The defect remains unfixed. [Original failure log](logs/database-tests.txt)

## Outstanding verification

Independent database-session concurrency, signed-in hosted checks, real Auth session lifecycle, authenticated Storage uploads, cross-browser checks and client acceptance remain open. Dynamic SQL injection and script handling were not tested. The release recommendation remains **not ready for public release**.

[Faculty testing guide](TESTING_REPORT.md)
