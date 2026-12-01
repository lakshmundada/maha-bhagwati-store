# Concurrency and transaction evidence

Generated 2026-12-01T14:26:44+05:30 · branch4 · d5bab017ee773aeb48c9233943062fc22bbd1548

| Check | Observed result |
|---|---|
| Sequential duplicate acceptance and cancellation | Second transition refused, no duplicate debit or restoration |
| Sequential orders competing for last unit | First acceptance consumed the only unit. The competing order stayed pending |
| Sequential checkout attempt replay | Same order result returned without a duplicate order |
| Stale inventory edit | Expected-stock comparison returned false after stock changed |
| Forced rollback in an isolated transaction | Pending / stock 1 / zero events → Confirmed / stock 0 / one event → SQLSTATE 22012 and rollback → Pending / stock 1 / zero events |

Evidence is in [database runner](logs/database-tests.txt) and [isolated observations](database-evidence/isolated-observations.txt). Row locking is present in the SQL. Two independent database sessions were unavailable. Same-order acceptance, competing last-stock orders, checkout retries, duplicate cancellations and concurrent inventory edits still require a barrier-synchronized multi-session run. This report does not claim simultaneous execution.
