# Maha Bhagwati storefront

Branch 3 contains the Next.js and Supabase storefront, live inventory, COD checkout and administrator order approvals.

- For storefront browsing, set the public Supabase URL and publishable or anon key for the intended project, then run `npm run dev`.
- For the full local COD workflow, use the [isolated Supabase setup](supabase/README.md). Keep privileged keys and the checkout signing secret in an ignored local file or the shell environment.
- See the [developer handoff](DEVELOPER_HANDOFF.md) for order behavior, release gates and acceptance checks.
