# Maha Bhagwati storefront

Next.js and Supabase storefront for masalas and chutneys. Developer 1 owns the customer catalog, product details, and cart. Developer 2 owns admin, checkout, order fulfillment, and tracking. Use the `feature/admin-order-flow` branch for the integrated handover.

## Local setup

1. Clone the repository and check out `feature/admin-order-flow`.
2. From the repository root, run `npm ci`.
3. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and put the approved Supabase publishable key or legacy anon key in `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Run `npm run dev` and open <http://localhost:3000>. The catalog and product details read from the configured Supabase project.

The default flags allow storefront browsing and cart testing. Enable restricted workflows only after the approvals and tests in [Developer handover](DEVELOPER_HANDOFF.md). Keep server-side secrets in a private environment and leave `.env.local` out of Git.

See [Supabase migration and recovery notes](supabase/README.md) for database setup and reconciliation. The shared project's migration history already includes 001–004.
