BEGIN;

-- A replay after administrator grants exist would revoke privileges added by later migrations.
DO $$
BEGIN
  IF to_regnamespace('mb_private') IS NOT NULL
     OR to_regprocedure('public.mb_is_admin()') IS NOT NULL
     OR EXISTS (SELECT 1 FROM pg_catalog.pg_policies
       WHERE schemaname = 'public' AND left(policyname, 9) = 'mb_admin_') THEN
    RAISE EXCEPTION 'Later backend objects exist. Reconcile migration history before proceeding.';
  END IF;
END;
$$;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.products, public.product_variants, public.shipping_rules,
  public.orders, public.order_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.products, public.product_variants TO anon, authenticated;

-- Build the expected policies under temporary names so PostgreSQL can compare
-- their parsed definitions with any pre-existing policies on the same tables.
CREATE POLICY mb_001_expected_products ON public.products FOR SELECT
  TO anon, authenticated USING (is_active IS TRUE);
CREATE POLICY mb_001_expected_variants ON public.product_variants FOR SELECT
  TO anon, authenticated USING (EXISTS (
    SELECT 1 FROM public.products p WHERE p.id = product_id AND p.is_active IS TRUE
  ));

DO $$
DECLARE
  target record;
  existing_policy pg_catalog.pg_policy%ROWTYPE;
  expected_policy pg_catalog.pg_policy%ROWTYPE;
BEGIN
  FOR target IN SELECT * FROM (VALUES
    ('public.products'::regclass, 'storefront_active_products', 'mb_001_expected_products'),
    ('public.product_variants'::regclass, 'storefront_active_variants', 'mb_001_expected_variants')
  ) AS targets(relation, policy_name, expected_name)
  LOOP
    SELECT * INTO existing_policy FROM pg_catalog.pg_policy
    WHERE polrelid = target.relation AND polname = target.policy_name;
    IF NOT FOUND THEN
      EXECUTE format('ALTER POLICY %I ON %s RENAME TO %I', target.expected_name, target.relation, target.policy_name);
      CONTINUE;
    END IF;
    SELECT * INTO STRICT expected_policy FROM pg_catalog.pg_policy
    WHERE polrelid = target.relation AND polname = target.expected_name;
    IF existing_policy.polcmd IS DISTINCT FROM expected_policy.polcmd
       OR existing_policy.polpermissive IS DISTINCT FROM expected_policy.polpermissive
       OR ARRAY(SELECT unnest(existing_policy.polroles) ORDER BY 1)
            IS DISTINCT FROM ARRAY(SELECT unnest(expected_policy.polroles) ORDER BY 1)
       OR pg_catalog.pg_get_expr(existing_policy.polqual, target.relation)
            IS DISTINCT FROM pg_catalog.pg_get_expr(expected_policy.polqual, target.relation)
       OR pg_catalog.pg_get_expr(existing_policy.polwithcheck, target.relation)
            IS DISTINCT FROM pg_catalog.pg_get_expr(expected_policy.polwithcheck, target.relation) THEN
      RAISE EXCEPTION 'Existing policy differs: % on %. Review it before changing access.',
        target.policy_name, target.relation;
    END IF;
    EXECUTE format('DROP POLICY %I ON %s', target.expected_name, target.relation);
  END LOOP;
END;
$$;

CREATE INDEX IF NOT EXISTS product_variants_product_id_idx ON public.product_variants (product_id);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);

-- Supabase-managed rls_auto_enable() is outside this migration.
COMMIT;
