# Important test results to present

- Shipping at ₹998.99, ₹999 and ₹999.01 returned ₹50, ₹0 and ₹0 respectively in the synthetic fixture.
- A failed transaction restored the original pending order, stock 1 and zero events after an in-transaction confirmed order with stock 0 and one event.
- Sequential replay guards rejected duplicate transitions and preserved stock, and guest lookup denied the eleventh rate budget attempt.
- The full fixture runner reported SQLSTATE 42601 in the release preflight. Its output is preserved alongside passing builds and tests where observed.
- Live browser operation and independent PostgreSQL concurrency need their own evidence. A synthetic fixture pass does not substitute for client approval.
