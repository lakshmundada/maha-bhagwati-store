BEGIN;

-- Preparation only. This does not enable Razorpay order creation, capture,
-- or inventory reservations for online orders.
CREATE UNIQUE INDEX mb_orders_razorpay_order_unique
  ON public.orders (razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;

CREATE TABLE mb_private.payment_captures (
  event_id text PRIMARY KEY CHECK (length(event_id) BETWEEN 1 AND 128),
  provider_payment_id text NOT NULL UNIQUE CHECK (provider_payment_id ~ '^pay_[A-Za-z0-9]+$'),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id),
  amount_paise bigint NOT NULL CHECK (amount_paise > 0),
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE mb_private.payment_captures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON mb_private.payment_captures FROM PUBLIC, anon, authenticated;

-- Call only after raw-body webhook signature verification. A ledger entry
-- alone does not establish that inventory can be fulfilled.
CREATE FUNCTION public.mb_record_payment_capture(
  p_event text, p_payment text, p_provider_order text, p_amount_paise bigint
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_order uuid;
BEGIN
  IF p_event IS NULL OR length(p_event) NOT BETWEEN 1 AND 128
     OR p_payment IS NULL OR p_payment !~ '^pay_[A-Za-z0-9]+$'
     OR p_provider_order IS NULL OR p_provider_order !~ '^order_[A-Za-z0-9]+$'
     OR p_amount_paise IS NULL OR p_amount_paise < 1 THEN RETURN false; END IF;
  SELECT id INTO v_order FROM public.orders
    WHERE razorpay_order_id = p_provider_order AND payment_method = 'RAZORPAY'
      AND total_amount * 100 = p_amount_paise FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO mb_private.payment_captures (event_id, provider_payment_id, order_id, amount_paise)
    VALUES (p_event, p_payment, v_order, p_amount_paise) ON CONFLICT DO NOTHING;
  IF FOUND THEN RETURN true; END IF;
  RETURN EXISTS (
    SELECT 1 FROM mb_private.payment_captures
    WHERE order_id = v_order AND provider_payment_id = p_payment AND amount_paise = p_amount_paise
      AND NOT EXISTS (SELECT 1 FROM mb_private.payment_captures WHERE event_id = p_event AND provider_payment_id <> p_payment)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.mb_record_payment_capture(text, text, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_record_payment_capture(text, text, text, bigint) TO service_role;

COMMIT;
