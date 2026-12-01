# Client acceptance test plan

Run on an approved disposable test environment or a specifically approved protected deployment. Use synthetic customers and authorized test inventory. Client signs each result with date and decision.

| Scenario | Client verifies |
|---|---|
| UAT-01 Catalogue | Active products only, SKU/pack size/prices correct, mobile cart quantity behavior |
| UAT-02 Checkout | Valid delivery contacts, no payment collection at checkout, authoritative COD delivery fee |
| UAT-03 Shipping | ₹50 below ₹999, free from ₹999 inclusive, valid Indian PIN format and staff delivery review |
| UAT-04 Admin | Approved operator signs in and out; ordinary authenticated member cannot administer |
| UAT-05 Order acceptance | Pending leaves stock unchanged, approval deducts one unit, oversell is prevented |
| UAT-06 Reject/cancel | Rejection leaves stock unchanged; eligible cancellation restores once with recorded reason |
| UAT-07 Completion/status | Deliver and confirm cash in test, order shows Completed/Paid; registered mobile retrieves status without private staff data |
| UAT-08 Launch acceptance | Review product and food disclosures, support, terms, privacy, shipping and cancellation policies before approval |

**Acceptance status:** Client sign-off not received for this QA run. Internal SQL checks are evidence inputs for client acceptance.
