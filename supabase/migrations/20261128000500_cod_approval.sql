BEGIN;

-- Legacy orders retain their original state and are excluded from managed COD mutations.
ALTER TABLE public.orders ADD COLUMN managed_cod boolean NOT NULL DEFAULT false;
ALTER TABLE public.orders ADD CONSTRAINT mb_managed_cod_state CHECK (NOT managed_cod OR (
  payment_method IS NOT DISTINCT FROM 'COD' AND order_status IS NOT NULL AND payment_status IS NOT NULL AND
  ((order_status = 'COMPLETED' AND payment_status = 'PAID') OR
   (order_status IN ('PENDING_APPROVAL', 'CONFIRMED', 'REJECTED', 'CANCELLED') AND payment_status = 'PENDING'))
));
ALTER TABLE public.product_variants ALTER COLUMN stock_qty SET NOT NULL;
GRANT SELECT (managed_cod) ON public.orders TO authenticated;
REVOKE SELECT (customer_email, courier_name, tracking_id, razorpay_order_id) ON public.orders FROM authenticated;
CREATE INDEX mb_order_queue_idx ON public.orders (order_status, created_at DESC, id);

CREATE TABLE mb_private.cod_order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id),
  actor_id uuid NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  status text NOT NULL,
  reason text,
  UNIQUE (order_id, status)
);
ALTER TABLE mb_private.cod_order_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON mb_private.cod_order_events FROM PUBLIC, anon, authenticated;

-- Keep historical objects and records while retiring their execution paths.
REVOKE EXECUTE ON FUNCTION public.mb_place_cod_order(uuid,jsonb,jsonb,jsonb,text,numeric) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.mb_track_order(text,text,text) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.mb_record_payment_capture(text,text,text,bigint) FROM service_role;
REVOKE EXECUTE ON FUNCTION public.mb_advance_order(uuid,text,text,text,text) FROM authenticated;

-- Called only by the server's explicitly enabled loopback development path.
CREATE FUNCTION mb_private.local_cod_delivery_terms()
RETURNS TABLE (flat_rate numeric, free_shipping_above numeric)
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$ SELECT 50::numeric, 999::numeric $$;
REVOKE ALL ON FUNCTION mb_private.local_cod_delivery_terms() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.mb_quote_local_cod(p_lines jsonb, p_pincode text)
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
  FROM priced CROSS JOIN mb_private.local_cod_delivery_terms() s
  CROSS JOIN LATERAL (SELECT CASE WHEN priced.amount >= s.free_shipping_above THEN 0 ELSE s.flat_rate END AS amount) fee
  WHERE p_pincode ~ '^[1-9][0-9]{5}$'
    AND priced.amount + fee.amount <= 99999999.99;
$$;
REVOKE ALL ON FUNCTION public.mb_quote_local_cod(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_quote_local_cod(jsonb, text) TO service_role;

CREATE FUNCTION public.mb_submit_pending_cod(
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
    SELECT s.* INTO v_shipping FROM mb_private.delivery_pincodes d
      JOIN public.shipping_rules s ON s.id = d.rule_id
      WHERE d.pincode = p_address->>'pincode' AND s.cod_enabled IS TRUE AND s.enabled IS TRUE
      FOR SHARE OF d, s;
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


CREATE FUNCTION public.mb_recover_cod_receipt(p_key uuid, p_expires timestamptz)
RETURNS TABLE (status text, reference text, cart jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_key::text, 0));
  RETURN QUERY SELECT 'placed'::text, o.order_number,
    (SELECT jsonb_agg(jsonb_build_array(i.variant_id, i.quantity, i.unit_price) ORDER BY i.variant_id)
     FROM public.order_items i WHERE i.order_id = o.id)
    FROM public.orders o
    WHERE o.checkout_key = p_key AND o.managed_cod;
  IF NOT FOUND THEN
    RETURN QUERY SELECT CASE WHEN clock_timestamp() >= p_expires THEN 'expired' ELSE 'missing' END, NULL::text, NULL::jsonb;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_recover_cod_receipt(uuid,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_recover_cod_receipt(uuid,timestamptz) TO service_role;

CREATE FUNCTION public.mb_manage_cod_order(p_order uuid, p_operation text, p_reason text, p_attested boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_next text;
  v_item record;
  v_reason text := nullif(btrim(p_reason), '');
BEGIN
  IF NOT public.mb_is_admin() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF p_operation IS NULL OR p_operation NOT IN ('accept','reject','cancel','complete')
     OR length(coalesce(v_reason, '')) > 500
     OR (p_operation IN ('reject','cancel') AND v_reason IS NULL)
     OR (p_operation IN ('cancel','complete') AND p_attested IS DISTINCT FROM true) THEN
    RETURN 'Invalid order action.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND OR NOT v_order.managed_cod THEN RETURN 'This order is unavailable for COD changes.'; END IF;
  IF p_operation IN ('accept','reject') AND v_order.order_status <> 'PENDING_APPROVAL'
     OR p_operation IN ('cancel','complete') AND v_order.order_status <> 'CONFIRMED' THEN
    RETURN 'Order status changed. Refresh the queue.';
  END IF;

  IF p_operation IN ('accept','cancel') THEN
    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = p_order) THEN
      RETURN 'The order has no item snapshots.';
    END IF;
    PERFORM p.id FROM public.products p WHERE p.id IN
      (SELECT i.product_id FROM public.order_items i WHERE i.order_id = p_order)
      ORDER BY p.id FOR SHARE;
    PERFORM v.id FROM public.product_variants v WHERE v.id IN
      (SELECT i.variant_id FROM public.order_items i WHERE i.order_id = p_order)
      ORDER BY v.id FOR UPDATE;

    FOR v_item IN
      SELECT i.variant_id, min(i.product_title || ' (' || i.weight_label || ')') AS label,
        sum(i.quantity) AS required, max(v.stock_qty) AS stock,
        bool_and(coalesce(v.product_id = i.product_id, false)) AS linked,
        bool_and(coalesce(p.is_active, false)) AS active
      FROM public.order_items i
      LEFT JOIN public.product_variants v ON v.id = i.variant_id
      LEFT JOIN public.products p ON p.id = i.product_id
      WHERE i.order_id = p_order GROUP BY i.variant_id ORDER BY i.variant_id
    LOOP
      IF NOT v_item.linked OR v_item.stock IS NULL OR v_item.required <= 0 THEN
        RETURN 'Inventory record unavailable for ' || v_item.label || '.';
      END IF;
      IF p_operation = 'accept' AND NOT v_item.active THEN RETURN v_item.label || ' is inactive.'; END IF;
      IF p_operation = 'accept' AND v_item.stock < v_item.required THEN
        RETURN 'Insufficient inventory for ' || v_item.label || ' (available: ' || v_item.stock ||
          ', required: ' || v_item.required || ').';
      END IF;
      IF p_operation = 'cancel' AND v_item.stock + v_item.required > 2147483647 THEN
        RETURN 'Restoring stock would exceed the inventory limit for ' || v_item.label || '.';
      END IF;
    END LOOP;

    UPDATE public.product_variants v
      SET stock_qty = (v.stock_qty + CASE WHEN p_operation = 'accept' THEN -q.required ELSE q.required END)::integer
      FROM (SELECT variant_id, sum(quantity) AS required FROM public.order_items
            WHERE order_id = p_order GROUP BY variant_id) q
      WHERE v.id = q.variant_id;
  END IF;

  v_next := CASE p_operation WHEN 'accept' THEN 'CONFIRMED' WHEN 'reject' THEN 'REJECTED'
                            WHEN 'cancel' THEN 'CANCELLED' ELSE 'COMPLETED' END;
  UPDATE public.orders SET order_status = v_next,
    payment_status = CASE WHEN v_next = 'COMPLETED' THEN 'PAID' ELSE payment_status END
    WHERE id = p_order;
  INSERT INTO mb_private.cod_order_events (order_id, actor_id, status, reason)
    VALUES (p_order, auth.uid(), v_next, v_reason);
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_manage_cod_order(uuid,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_manage_cod_order(uuid,text,text,boolean) TO authenticated;

COMMIT;
