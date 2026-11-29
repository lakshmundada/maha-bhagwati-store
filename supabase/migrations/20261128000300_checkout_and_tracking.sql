BEGIN;

ALTER TABLE public.orders
  ADD COLUMN customer_email text,
  ADD COLUMN checkout_key uuid UNIQUE,
  ADD COLUMN checkout_fingerprint bytea,
  ADD COLUMN tracking_code_digest text;
ALTER TABLE public.shipping_rules ADD COLUMN enabled boolean NOT NULL DEFAULT true;
GRANT SELECT (customer_email) ON public.orders TO authenticated;

ALTER TABLE public.product_variants
  ADD CONSTRAINT mb_variant_stock CHECK (stock_qty >= 0) NOT VALID,
  ADD CONSTRAINT mb_variant_prices CHECK (price BETWEEN 0 AND 99999999.99
    AND mrp BETWEEN price AND 99999999.99 AND round(price, 2) = price AND round(mrp, 2) = mrp) NOT VALID;
ALTER TABLE public.shipping_rules
  ADD CONSTRAINT mb_shipping_amounts CHECK (flat_rate BETWEEN 0 AND 99999999.99
    AND free_shipping_above BETWEEN 0 AND 99999999.99
    AND round(flat_rate, 2) = flat_rate AND round(free_shipping_above, 2) = free_shipping_above) NOT VALID;
ALTER TABLE public.order_items ADD CONSTRAINT mb_order_item_quantity CHECK (quantity > 0) NOT VALID;
ALTER TABLE public.product_variants VALIDATE CONSTRAINT mb_variant_stock;
ALTER TABLE public.product_variants VALIDATE CONSTRAINT mb_variant_prices;
ALTER TABLE public.shipping_rules VALIDATE CONSTRAINT mb_shipping_amounts;
ALTER TABLE public.order_items VALIDATE CONSTRAINT mb_order_item_quantity;

-- Intentionally empty. An owner must approve coverage and currency units before adding mappings.
CREATE TABLE mb_private.delivery_pincodes (
  pincode text PRIMARY KEY CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  rule_id uuid NOT NULL REFERENCES public.shipping_rules(id)
);
ALTER TABLE mb_private.delivery_pincodes ENABLE ROW LEVEL SECURITY;

CREATE TABLE mb_private.tracking_budget (
  bucket text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  attempts integer NOT NULL
);
ALTER TABLE mb_private.tracking_budget ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON mb_private.delivery_pincodes, mb_private.tracking_budget FROM PUBLIC, anon, authenticated;
GRANT UPDATE (enabled) ON public.shipping_rules TO authenticated;

CREATE FUNCTION public.mb_place_cod_order(
  p_key uuid, p_lines jsonb, p_contact jsonb, p_address jsonb, p_tracking_digest text, p_expected_total numeric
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
     OR p_tracking_digest IS NULL OR p_tracking_digest !~ '^[0-9a-f]{64}$'
     OR jsonb_typeof(p_lines) IS DISTINCT FROM 'array'
     OR jsonb_typeof(p_contact) IS DISTINCT FROM 'object'
     OR jsonb_typeof(p_address) IS DISTINCT FROM 'object'
     OR octet_length(p_lines::text) > 16384
     OR octet_length(p_contact::text) > 2048 OR octet_length(p_address::text) > 4096
     OR length(btrim(coalesce(p_contact->>'name', ''))) NOT BETWEEN 1 AND 120
     OR coalesce(p_contact->>'phone', '') !~ '^(\+91)?[6-9][0-9]{9}$'
     OR length(coalesce(p_contact->>'email', '')) NOT BETWEEN 3 AND 254
     OR coalesce(p_contact->>'email', '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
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
  v_fingerprint := sha256(convert_to(jsonb_build_array(v_parts, p_contact, p_address, p_tracking_digest, p_expected_total)::text, 'UTF8'));
  PERFORM pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  SELECT o.* INTO v_existing FROM public.orders o WHERE o.checkout_key = p_key;
  IF FOUND THEN
    IF v_existing.checkout_fingerprint IS DISTINCT FROM v_fingerprint THEN
      RAISE EXCEPTION 'checkout key already used' USING ERRCODE = '23505';
    END IF;
    RETURN QUERY SELECT v_existing.order_number, v_existing.total_amount;
    RETURN;
  END IF;

  SELECT s.* INTO v_shipping FROM mb_private.delivery_pincodes d
    JOIN public.shipping_rules s ON s.id = d.rule_id
    WHERE d.pincode = p_address->>'pincode' AND s.cod_enabled IS TRUE AND s.enabled IS TRUE
    FOR SHARE OF d, s;
  IF NOT FOUND THEN RAISE EXCEPTION 'delivery not available' USING ERRCODE = 'P0001'; END IF;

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
    order_status, checkout_key, checkout_fingerprint, tracking_code_digest)
  VALUES (v_id, v_number, btrim(p_contact->>'name'), btrim(p_contact->>'email'), p_contact->>'phone',
    jsonb_build_object('line1', btrim(p_address->>'line1'), 'line2', btrim(p_address->>'line2'),
      'city', btrim(p_address->>'city'), 'state', btrim(p_address->>'state'), 'pincode', p_address->>'pincode'),
    v_subtotal, v_fee, v_subtotal + v_fee, 'COD', 'PENDING',
    'PLACED', p_key, v_fingerprint, p_tracking_digest);
  INSERT INTO public.order_items (id, order_id, product_id, variant_id, product_title, weight_label, unit_price, quantity)
    SELECT gen_random_uuid(), v_id, p.id, v.id, p.title, v.weight_label, v.price, x.quantity
    FROM jsonb_to_recordset(v_parts) AS x(variant_id uuid, quantity integer)
    JOIN public.product_variants v ON v.id = x.variant_id JOIN public.products p ON p.id = v.product_id;
  UPDATE public.product_variants v SET stock_qty = v.stock_qty - x.quantity
    FROM jsonb_to_recordset(v_parts) AS x(variant_id uuid, quantity integer) WHERE v.id = x.variant_id;
  RETURN QUERY SELECT v_number, v_subtotal + v_fee;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_place_cod_order(uuid, jsonb, jsonb, jsonb, text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_place_cod_order(uuid, jsonb, jsonb, jsonb, text, numeric) TO service_role;

CREATE FUNCTION public.mb_quote_cod(p_lines jsonb, p_pincode text)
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
  FROM priced CROSS JOIN mb_private.delivery_pincodes d
  JOIN public.shipping_rules s ON s.id = d.rule_id
  CROSS JOIN LATERAL (SELECT CASE WHEN priced.amount >= s.free_shipping_above THEN 0 ELSE s.flat_rate END AS amount) fee
  WHERE d.pincode = p_pincode AND s.enabled IS TRUE AND s.cod_enabled IS TRUE
    AND priced.amount + fee.amount <= 99999999.99;
$$;
REVOKE ALL ON FUNCTION public.mb_quote_cod(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_quote_cod(jsonb, text) TO service_role;

CREATE FUNCTION public.mb_advance_order(p_order uuid, p_expected text, p_next text, p_courier text, p_tracking text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.mb_is_admin() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF NOT coalesce((p_expected, p_next) IN (('PLACED','PACKED'),('PACKED','SHIPPED'),('SHIPPED','DELIVERED')), false) THEN
    RAISE EXCEPTION 'invalid transition' USING ERRCODE = '22023';
  END IF;
  IF p_next = 'SHIPPED' AND (length(btrim(coalesce(p_courier, ''))) NOT BETWEEN 1 AND 80
       OR length(btrim(coalesce(p_tracking, ''))) NOT BETWEEN 1 AND 100) THEN
    RAISE EXCEPTION 'courier and tracking required' USING ERRCODE = '22023';
  END IF;
  UPDATE public.orders o SET order_status = p_next,
    courier_name = CASE WHEN p_next = 'SHIPPED' THEN btrim(p_courier) ELSE o.courier_name END,
    tracking_id = CASE WHEN p_next = 'SHIPPED' THEN btrim(p_tracking) ELSE o.tracking_id END
  WHERE o.id = p_order AND o.order_status = p_expected
    AND (o.payment_method = 'COD' OR o.payment_status = 'PAID');
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_advance_order(uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_advance_order(uuid, text, text, text, text) TO authenticated;

CREATE FUNCTION public.mb_consume_commerce_budget(p_bucket text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_attempts integer;
  v_now timestamptz := clock_timestamp();
BEGIN
  IF p_bucket IS NULL OR p_bucket !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
  INSERT INTO mb_private.tracking_budget AS b (bucket, window_start, attempts)
    VALUES (p_bucket, v_now, 1)
    ON CONFLICT (bucket) DO UPDATE SET
      attempts = CASE WHEN b.window_start < v_now - interval '15 minutes' THEN 1 ELSE least(b.attempts + 1, 11) END,
      window_start = CASE WHEN b.window_start < v_now - interval '15 minutes' THEN v_now ELSE b.window_start END
    RETURNING attempts INTO v_attempts;
  RETURN v_attempts <= 10;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_consume_commerce_budget(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_consume_commerce_budget(text) TO service_role;

CREATE FUNCTION public.mb_track_order(p_number text, p_digest text, p_bucket text)
RETURNS TABLE (order_number text, order_status text, courier_name text, tracking_id text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.mb_consume_commerce_budget(p_bucket)
     OR p_number IS NULL OR p_number !~ '^MB-[0-9A-F]{32}$'
     OR p_digest IS NULL OR p_digest !~ '^[0-9a-f]{64}$' THEN RETURN; END IF;
  RETURN QUERY SELECT o.order_number, o.order_status, o.courier_name, o.tracking_id
    FROM public.orders o WHERE o.order_number = p_number AND o.tracking_code_digest = p_digest;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_track_order(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_track_order(text, text, text) TO service_role;

COMMIT;
