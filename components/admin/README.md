# Administrator UI

Use the connected `/admin` portal for live catalogue, images, variants, stock, shipping rules and orders. The server verifies Supabase Auth identity and private administrator membership before renders and mutations. Database authorization is enforced with RLS and restricted RPCs.

The order queue defaults to pending approvals. It supports exact reference search, status filtering and server-side pagination. New COD orders can be accepted or rejected. Confirmed COD orders can be cancelled with a reason and pre-dispatch attestation, or completed with verified delivery and cash collection. Legacy order history is read-only.

Use `/admin-preview` in development for synthetic product and inventory UI examples. See the [isolated setup](../../supabase/README.md) for the connected workflow.
