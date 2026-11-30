BEGIN;

CREATE FUNCTION public.mb_guest_order_status(p_reference text, p_mobile text)
RETURNS TABLE (
  order_number text, created_at timestamptz, updated_at timestamptz, items jsonb,
  total_amount numeric, order_status text, payment_status text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT o.order_number, o.created_at, coalesce(e.changed_at, o.created_at),
    coalesce((
      SELECT jsonb_agg(jsonb_build_object('title', i.product_title, 'quantity', i.quantity)
        ORDER BY i.product_title, i.id)
      FROM public.order_items i WHERE i.order_id = o.id
    ), '[]'::jsonb),
    o.total_amount, o.order_status, o.payment_status
  FROM public.orders o
  LEFT JOIN mb_private.cod_order_events e ON e.order_id = o.id AND e.status = o.order_status
  WHERE p_reference ~ '^MB-[A-F0-9]{32}$' AND p_mobile ~ '^[6-9][0-9]{9}$'
    AND o.order_number = p_reference
    AND o.customer_phone IN (p_mobile, '+91' || p_mobile)
    AND o.managed_cod IS TRUE;
$$;

REVOKE ALL ON FUNCTION public.mb_guest_order_status(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_guest_order_status(text, text) TO service_role;

COMMIT;
