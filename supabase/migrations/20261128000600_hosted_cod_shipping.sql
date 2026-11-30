BEGIN;

-- Hosted COD uses the approved Standard India Shipping row for all valid pincodes.
-- Keep quote and placement pinned to the same row. Placement locks it before pricing.
-- Administrators review delivery feasibility before accepting a pending order.

CREATE OR REPLACE FUNCTION public.mb_quote_cod(p_lines jsonb, p_pincode text)
RETURNS TABLE (subtotal numeric, shipping_fee numeric, total_amount numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH requested AS (
    SELECT * FROM jsonb_to_recordset(p_lines) AS x(variant_id uuid, quantity integer, expected_price numeric)
  ), priced AS (
    SELECT sum(v.price * x.quantity) AS amount
    FROM requested x JOIN public.product_variants v ON v.id = x.variant_id
    JOIN public.products p ON p.id = v.product_id AND p.is_active IS TRUE
    WHERE x.quantity BETWEEN 1 AND 9999 AND v.stock_qty >= x.quantity AND v.price = x.expected_price
    HAVING count(*) BETWEEN 1 AND 100 AND count(*) = (SELECT count(*) FROM requested)
      AND count(DISTINCT v.id) = count(*)
  )
  SELECT priced.amount, fee.amount, priced.amount + fee.amount
  FROM priced CROSS JOIN public.shipping_rules s
  CROSS JOIN LATERAL (SELECT CASE WHEN priced.amount >= s.free_shipping_above THEN 0 ELSE s.flat_rate END AS amount) fee
  WHERE p_pincode ~ '^[1-9][0-9]{5}$'
    AND s.id = '85a358a3-c3bb-4961-a677-af998e996ae6'::uuid
    AND s.enabled IS TRUE AND s.cod_enabled IS TRUE
    AND priced.amount + fee.amount <= 99999999.99;
$$;
REVOKE ALL ON FUNCTION public.mb_quote_cod(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_quote_cod(jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION public.mb_submit_pending_cod(
  p_key uuid, p_lines jsonb, p_contact jsonb, p_address jsonb, p_expires timestamptz, p_expected_total numeric, p_local_delivery boolean
) RETURNS TABLE (order_number text, total_amount numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_fingerprint bytea;
  v_existing public.orders%ROWTYPE;
  v_shipping public.shipping_rules%ROWTYPE;
  v_line record;
  v_parts jsonb;
  v_count integer := 0;
  v_subtotal numeric := 0;
  v_fee numeric;
  v_id uuid;
  v_number text;
BEGIN
  IF p_key IS NULL OR p_expected_total IS NULL OR p_expected_total NOT BETWEEN 0 AND 99999999.99
     OR p_expires IS NULL
     OR jsonb_typeof(p_lines) IS DISTINCT FROM 'array'
     OR jsonb_typeof(p_contact) IS DISTINCT FROM 'object'
     OR jsonb_typeof(p_address) IS DISTINCT FROM 'object'
     OR octet_length(p_lines::text) > 16384
     OR octet_length(p_contact::text) > 2048 OR octet_length(p_address::text) > 4096
     OR length(btrim(coalesce(p_contact->>'name', ''))) NOT BETWEEN 1 AND 120
     OR coalesce(p_contact->>'phone', '') !~ '^(\+91)?[6-9][0-9]{9}$'
     OR length(btrim(coalesce(p_address->>'line1', ''))) NOT BETWEEN 1 AND 160
     OR length(btrim(coalesce(p_address->>'line2', ''))) > 160
     OR length(btrim(coalesce(p_address->>'city', ''))) NOT BETWEEN 1 AND 80
     OR length(btrim(coalesce(p_address->>'state', ''))) NOT BETWEEN 1 AND 80
     OR coalesce(p_address->>'pincode', '') !~ '^[1-9][0-9]{5}$' THEN
    RAISE EXCEPTION 'invalid checkout' USING ERRCODE = '22023';
  END IF;
  IF jsonb_array_length(p_lines) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'invalid cart' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_lines) AS e(line)
    WHERE jsonb_typeof(line) IS DISTINCT FROM 'object'
       OR coalesce(line->>'variant_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       OR coalesce(line->>'quantity', '') !~ '^[1-9][0-9]{0,3}$'
       OR coalesce(line->>'expected_price', '') !~ '^[0-9]{1,8}(\.[0-9]{1,2})?$') THEN
    RAISE EXCEPTION 'invalid cart' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(DISTINCT (line->>'variant_id')::uuid) FROM jsonb_array_elements(p_lines) AS e(line))
     <> jsonb_array_length(p_lines) THEN
    RAISE EXCEPTION 'duplicate variant' USING ERRCODE = '22023';
  END IF;

  SELECT jsonb_agg(jsonb_build_object('variant_id', (line->>'variant_id')::uuid, 'quantity', (line->>'quantity')::integer,
                   'expected_price', (line->>'expected_price')::numeric)
                   ORDER BY (line->>'variant_id')::uuid)
  INTO v_parts FROM jsonb_array_elements(p_lines) AS e(line);
  v_fingerprint := sha256(convert_to(jsonb_build_array(v_parts, p_contact, p_address, p_expected_total)::text, 'UTF8'));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  SELECT o.* INTO v_existing FROM public.orders o WHERE o.checkout_key = p_key;
  IF FOUND THEN
    IF v_existing.checkout_fingerprint IS DISTINCT FROM v_fingerprint THEN
      RAISE EXCEPTION 'checkout key already used' USING ERRCODE = '23505';
    END IF;
    RETURN QUERY SELECT v_existing.order_number, v_existing.total_amount;
    RETURN;
  END IF;

  IF clock_timestamp() >= p_expires THEN RAISE EXCEPTION 'checkout expired' USING ERRCODE = '22023'; END IF;

  IF p_local_delivery IS TRUE THEN
    SELECT flat_rate, free_shipping_above INTO v_shipping.flat_rate, v_shipping.free_shipping_above
      FROM mb_private.local_cod_delivery_terms();
  ELSE
    SELECT s.* INTO v_shipping FROM public.shipping_rules s
      WHERE s.id = '85a358a3-c3bb-4961-a677-af998e996ae6'::uuid
        AND s.cod_enabled IS TRUE AND s.enabled IS TRUE
      FOR SHARE OF s;
    IF NOT FOUND THEN RAISE EXCEPTION 'delivery not available' USING ERRCODE = 'P0001'; END IF;
  END IF;

  -- Parent products are locked before variants so activation cannot change during checkout.
  PERFORM p.id FROM public.products p
  WHERE p.id IN (SELECT v.product_id FROM public.product_variants v
    JOIN jsonb_to_recordset(v_parts) AS x(variant_id uuid, quantity integer) ON x.variant_id = v.id)
  ORDER BY p.id FOR SHARE;
  v_id := gen_random_uuid();
  v_number := 'MB-' || upper(replace(gen_random_uuid()::text, '-', ''));

  FOR v_line IN
    SELECT v.id, v.product_id, v.weight_label, v.price, v.stock_qty, p.title, p.is_active, x.quantity, x.expected_price
    FROM jsonb_to_recordset(v_parts) AS x(variant_id uuid, quantity integer, expected_price numeric)
    JOIN public.product_variants v ON v.id = x.variant_id
    JOIN public.products p ON p.id = v.product_id
    ORDER BY v.id FOR UPDATE OF v
  LOOP
    IF v_line.is_active IS DISTINCT FROM true OR v_line.stock_qty < v_line.quantity THEN
      RAISE EXCEPTION 'item unavailable' USING ERRCODE = 'P0001';
    END IF;
    IF v_line.price <> v_line.expected_price THEN
      RAISE EXCEPTION 'price changed' USING ERRCODE = 'P0001';
    END IF;
    v_subtotal := v_subtotal + v_line.price * v_line.quantity;
    v_count := v_count + 1;
  END LOOP;
  IF v_count <> jsonb_array_length(v_parts) THEN RAISE EXCEPTION 'item unavailable' USING ERRCODE = 'P0001'; END IF;
  v_fee := CASE WHEN v_subtotal >= v_shipping.free_shipping_above THEN 0 ELSE v_shipping.flat_rate END;
  IF v_subtotal + v_fee <> p_expected_total THEN RAISE EXCEPTION 'total changed' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.orders (id, order_number, customer_name, customer_email, customer_phone,
    shipping_address, subtotal, shipping_fee, total_amount, payment_method, payment_status,
    order_status, checkout_key, checkout_fingerprint, managed_cod)
  VALUES (v_id, v_number, btrim(p_contact->>'name'), NULL, p_contact->>'phone',
    jsonb_build_object('line1', btrim(p_address->>'line1'), 'line2', btrim(p_address->>'line2'),
      'city', btrim(p_address->>'city'), 'state', btrim(p_address->>'state'), 'pincode', p_address->>'pincode'),
    v_subtotal, v_fee, v_subtotal + v_fee, 'COD', 'PENDING',
    'PENDING_APPROVAL', p_key, v_fingerprint, true);
  INSERT INTO public.order_items (id, order_id, product_id, variant_id, product_title, weight_label, unit_price, quantity)
    SELECT gen_random_uuid(), v_id, p.id, v.id, p.title, v.weight_label, v.price, x.quantity
    FROM jsonb_to_recordset(v_parts) AS x(variant_id uuid, quantity integer)
    JOIN public.product_variants v ON v.id = x.variant_id JOIN public.products p ON p.id = v.product_id;
  RETURN QUERY SELECT v_number, v_subtotal + v_fee;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_submit_pending_cod(uuid, jsonb, jsonb, jsonb, timestamptz, numeric, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_submit_pending_cod(uuid, jsonb, jsonb, jsonb, timestamptz, numeric, boolean) TO service_role;

COMMIT;
