# Regression report

Generated 2026-12-01T14:26:44+05:30 · branch4 · d5bab017ee773aeb48c9233943062fc22bbd1548

The unit runner executed four cases. The complete baseline/migration runner executed four fixtures, reporting three passes and one failure. The migration 001 fixture fails when it tries to execute the malformed activation preflight, after running earlier policy assertions. This is **DEF-001**, not evidence that deployed migration 001 itself failed. The supplemental tests cover exact currency and image boundaries, constraint errors and rollback. Consult the CSV cases and raw logs for the additional authorized-write fixture and build checks.

The runtime release includes the original catalogue, admin and Netlify integration. Verification scope follows the test layers. The offline adapter build uses loopback substitutes and cannot establish hosted function/edge routing, real Supabase Auth or browser data paths beyond recorded loopback checks. No prior test report was substituted for missing current-run evidence.
