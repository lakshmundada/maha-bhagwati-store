-- Read-only catalog comparison. Function hashes ignore CRLF line endings.
WITH expected(version, signature, expected_role, expected_definer, expected_hash) AS (
  VALUES
    ('005', 'mb_private.local_cod_delivery_terms()', 'none', false, 'a83b6ae83550ef848ba357212414a1cc'),
    ('005', 'public.mb_quote_local_cod(jsonb,text)', 'service_role', true, 'd7655cd10370f614ee8a8808c21b917d'),
    ('005', 'public.mb_submit_pending_cod(uuid,jsonb,jsonb,jsonb,timestamptz,numeric,boolean)', 'service_role', true, '1b0e9a94be4f6d1e8d4b05a7ea33df9d'),
    ('005', 'public.mb_recover_cod_receipt(uuid,timestamptz)', 'service_role', true, 'fa2910d68ef284b26f880042fad7b2e0'),
    ('005', 'public.mb_manage_cod_order(uuid,text,text,boolean)', 'authenticated', true, '7a275f5a4ca3e0774326fc48c92156eb'),
    ('006', 'public.mb_quote_cod(jsonb,text)', 'service_role', true, '915a646404d1e4137c3e3e5f97391cf1'),
    ('006', 'public.mb_submit_pending_cod(uuid,jsonb,jsonb,jsonb,timestamptz,numeric,boolean)', 'service_role', true, '0f7057cff80849a4227a447f5cbffdda')
), functions AS (
  SELECT e.version, e.signature, p.oid IS NOT NULL AS present,
    md5(replace(p.prosrc, chr(13), '')) = e.expected_hash AS body_matches,
    p.prosecdef = e.expected_definer AS security_mode_matches,
    coalesce(array_to_string(p.proconfig, ',') = 'search_path=""', false) AS empty_search_path,
    NOT EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE') AS public_execute_revoked,
    has_function_privilege('anon', p.oid, 'EXECUTE') = false AS anon_denied,
    has_function_privilege('authenticated', p.oid, 'EXECUTE') = (e.expected_role = 'authenticated') AS authenticated_matches,
    has_function_privilege('service_role', p.oid, 'EXECUTE') = (e.expected_role = 'service_role') AS service_role_matches
  FROM expected e LEFT JOIN pg_proc p ON p.oid = to_regprocedure(e.signature)
)
SELECT jsonb_build_object(
  'history', (SELECT jsonb_agg(version ORDER BY version) FROM supabase_migrations.schema_migrations),
  'functions', (SELECT jsonb_agg(to_jsonb(f) ORDER BY version, signature) FROM functions f),
  'retired_rpc_denied', jsonb_build_object(
    'old_placement', NOT has_function_privilege('service_role', to_regprocedure('public.mb_place_cod_order(uuid,jsonb,jsonb,jsonb,text,numeric)'), 'EXECUTE'),
    'old_lookup', NOT has_function_privilege('service_role', to_regprocedure('public.mb_track_order(text,text,text)'), 'EXECUTE'),
    'old_capture', NOT has_function_privilege('service_role', to_regprocedure('public.mb_record_payment_capture(text,text,text,bigint)'), 'EXECUTE'),
    'old_fulfillment', NOT has_function_privilege('authenticated', to_regprocedure('public.mb_advance_order(uuid,text,text,text,text)'), 'EXECUTE')),
  'columns', (SELECT jsonb_agg(jsonb_build_object('table', attrelid::regclass::text, 'column', attname,
      'type', format_type(atttypid, atttypmod), 'not_null', attnotnull, 'default', pg_get_expr(d.adbin,d.adrelid), 'identity', attidentity)
      ORDER BY attrelid::regclass::text, attnum)
    FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
    WHERE NOT attisdropped AND attnum > 0 AND (
      (attrelid = 'public.orders'::regclass AND attname = 'managed_cod')
      OR (attrelid = 'public.product_variants'::regclass AND attname = 'stock_qty')
      OR attrelid = to_regclass('mb_private.cod_order_events'))),
  'constraints', (SELECT jsonb_agg(jsonb_build_object('name', conname, 'validated', convalidated,
      'definition', pg_get_constraintdef(oid)) ORDER BY conname)
    FROM pg_constraint WHERE conrelid = to_regclass('mb_private.cod_order_events')
      OR (conrelid = 'public.orders'::regclass AND conname = 'mb_managed_cod_state')),
  'queue_index', (SELECT jsonb_build_object('definition', pg_get_indexdef(indexrelid), 'valid', indisvalid)
    FROM pg_index WHERE indexrelid = to_regclass('public.mb_order_queue_idx') AND indrelid = 'public.orders'::regclass),
  'events_access', (SELECT jsonb_build_object('rls', c.relrowsecurity, 'acl', c.relacl,
    'public_grants', EXISTS (SELECT 1 FROM aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a WHERE a.grantee = 0),
    'anon_select', has_table_privilege('anon', c.oid, 'SELECT'),
    'authenticated_select', has_table_privilege('authenticated', c.oid, 'SELECT'))
    FROM pg_class c WHERE c.oid = to_regclass('mb_private.cod_order_events')),
  'authenticated_order_columns', (SELECT jsonb_object_agg(attname, has_column_privilege('authenticated', attrelid, attnum, 'SELECT'))
    FROM pg_attribute WHERE attrelid = 'public.orders'::regclass
      AND attname IN ('managed_cod', 'customer_email', 'courier_name', 'tracking_id', 'razorpay_order_id')),
  'approved_shipping_rule', (SELECT jsonb_build_object('zone', zone_name, 'flat_rate', flat_rate,
    'free_shipping_above', free_shipping_above, 'cod_enabled', cod_enabled, 'enabled', enabled)
    FROM public.shipping_rules WHERE id = '85a358a3-c3bb-4961-a677-af998e996ae6'),
  'counts', jsonb_build_object('products', (SELECT count(*) FROM public.products),
    'variants', (SELECT count(*) FROM public.product_variants), 'invalid_stock', (SELECT count(*) FROM public.product_variants WHERE stock_qty IS NULL OR stock_qty < 0),
    'shipping_rules', (SELECT count(*) FROM public.shipping_rules), 'administrators', (SELECT count(*) FROM mb_private.administrators),
    'orders', (SELECT count(*) FROM public.orders), 'pincode_mappings', (SELECT count(*) FROM mb_private.delivery_pincodes))
) AS reconciliation;
