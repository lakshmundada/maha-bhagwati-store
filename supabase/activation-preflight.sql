Get-Content supabase/activation-preflight.sql-- A single read-only result for CLI-based reconciliation. No customer rows or credentials.
WITH relations AS (
  SELECT c.oid, c.relname, c.relrowsecurity, c.relforcerowsecurity
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname IN
    ('products', 'product_variants', 'shipping_rules', 'orders', 'order_items')
), role_names AS (
  SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role')
)
SELECT jsonb_build_object(
  'tables', (SELECT jsonb_agg(to_jsonb(r) - 'oid' ORDER BY r.relname) FROM relations r),
  'columns', (SELECT jsonb_agg(jsonb_build_object('table', r.relname, 'column', a.attname,
        'type', format_type(a.atttypid, a.atttypmod), 'required', a.attnotnull,
        'default', pg_get_expr(d.adbin, d.adrelid)) ORDER BY r.relname, a.attnum)
    FROM relations r JOIN pg_attribute a ON a.attrelid = r.oid
    LEFT JOIN pg_attrdef d ON d.adrelid = r.oid AND d.adnum = a.attnum
    WHERE a.attnum > 0 AND NOT a.attisdropped),
  'policies', (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.schemaname, p.tablename, p.policyname)
    FROM pg_policies p WHERE p.schemaname IN ('public', 'storage')),
  'effective_table_grants', (SELECT jsonb_agg(jsonb_build_object('table', r.relname, 'role', rn.rolname,
    'privilege', v.privilege, 'granted', has_table_privilege(rn.rolname, r.oid, v.privilege))
    ORDER BY r.relname, rn.rolname, v.privilege)
    FROM relations r CROSS JOIN role_names rn CROSS JOIN
      (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) v(privilege)),
  'column_acl', (SELECT jsonb_agg(jsonb_build_object('table', r.relname, 'column', a.attname, 'acl', a.attacl))
    FROM relations r JOIN pg_attribute a ON a.attrelid = r.oid
    WHERE a.attnum > 0 AND NOT a.attisdropped AND a.attacl IS NOT NULL),
  'constraints', (SELECT jsonb_agg(jsonb_build_object('table', r.relname, 'name', c.conname,
    'validated', c.convalidated, 'definition', pg_get_constraintdef(c.oid)) ORDER BY r.relname, c.conname)
    FROM relations r JOIN pg_constraint c ON c.conrelid = r.oid),
  'indexes', (SELECT jsonb_agg(to_jsonb(i) ORDER BY i.tablename, i.indexname) FROM pg_indexes i
    WHERE i.schemaname IN ('public', 'mb_private') AND (i.schemaname = 'mb_private' OR i.tablename IN (SELECT relname FROM relations))),
  'functions', (SELECT jsonb_agg(jsonb_build_object('name', p.oid::regprocedure::text,
    'security_definer', p.prosecdef, 'acl', p.proacl) ORDER BY p.oid::regprocedure::text)
    FROM pg_proc p JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public' AND (left(p.proname, 3) = 'mb_' OR p.proname = 'rls_auto_enable')),
  'markers', jsonb_build_object(
    'migration_history', to_regclass('supabase_migrations.schema_migrations') IS NOT NULL,
    'administrators', to_regclass('mb_private.administrators') IS NOT NULL,
    'delivery_pincodes', to_regclass('mb_private.delivery_pincodes') IS NOT NULL,
    'tracking_budget', to_regclass('mb_private.tracking_budget') IS NOT NULL,
    'payment_captures', to_regclass('mb_private.payment_captures') IS NOT NULL),
  'buckets', (SELECT jsonb_agg(jsonb_build_object('id', id, 'public', public,
      'file_size_limit', file_size_limit, 'allowed_mime_types', allowed_mime_types) ORDER BY id)
    FROM storage.buckets),
  'order_status_counts', (SELECT jsonb_agg(to_jsonb(status_counts))
    FROM (SELECT order_status, payment_method, payment_status, count(*) AS records
          FROM public.orders GROUP BY order_status, payment_method, payment_status) status_counts),
  'inventory_review', (SELECT jsonb_build_object(
    'null_stock', count(*) FILTER (WHERE stock_qty IS NULL),
    'negative_stock', count(*) FILTER (WHERE stock_qty < 0),
    'min_price', min(price), 'max_price', max(price))
    FROM public.product_variants),
  'record_counts', jsonb_build_object(
    'products', (SELECT count(*) FROM public.products),
    'active_products', (SELECT count(*) FROM public.products WHERE is_active IS TRUE),
    'variants', (SELECT count(*) FROM public.product_variants),
    'shipping_rules', (SELECT count(*) FROM public.shipping_rules),
    'orders', (SELECT count(*) FROM public.orders),
    'order_items', (SELECT count(*) FROM public.order_items))
) AS activation_preflight;
